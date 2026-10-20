#pragma once
#import <AppKit/AppKit.h>
#import <CoreText/CoreText.h>
#include "user-raycast-menu-svg-font-catalog.h"
#include "user-raycast-menu-svg-font-container.h"
#include "user-raycast-menu-svg-font-provider.h"
#include <algorithm>
#include <cerrno>
#include <fcntl.h>
#include <memory>
#include <sys/stat.h>
#include <unistd.h>

namespace UserRaycastMenuSVGFontNative {
using namespace UserRaycastMenuSVGFontFace;
using UserRaycastMenuSVGFont::Reserve;
template<class T> struct Owned {
  T value=nullptr;
  explicit Owned(T pointer=nullptr) : value(pointer) {}
  ~Owned() { if (value) CFRelease(value); }
  Owned(const Owned&)=delete;
  Owned& operator=(const Owned&)=delete;
  Owned(Owned&& other) noexcept : value(std::exchange(other.value,nullptr)) {}
  Owned& operator=(Owned&& other) noexcept {
    if (this!=&other) { if (value) CFRelease(value); value=std::exchange(other.value,nullptr); }
    return *this;
  }
};
struct DescriptorFile { NSString *path; Owned<CFDataRef> data; Owned<CFArrayRef> descriptors; };
struct Base {
  Owned<CTFontRef> font;
  Owned<CGFontRef> graphics;
  std::vector<Axis> axes;
  std::optional<StyledFace> face;
};
struct Entry {
  NSString *family,*postscript;
  NSURL *url;
  std::shared_ptr<Base> base;
};
inline id attribute(CTFontDescriptorRef descriptor, CFStringRef key) {
  return CFBridgingRelease(CTFontDescriptorCopyAttribute(descriptor,key));
}
inline bool flag(id value, bool fallback) {
  return [value isKindOfClass:NSNumber.class] ? [value boolValue] : fallback;
}
inline bool sameTime(const timespec& a, const timespec& b) { return a.tv_sec==b.tv_sec && a.tv_nsec==b.tv_nsec; }
inline std::optional<double> numeric(id value) {
  if (![value isKindOfClass:NSNumber.class] || CFGetTypeID((__bridge CFTypeRef)value)==CFBooleanGetTypeID()) return {};
  double result=[value doubleValue]; return std::isfinite(result) ? std::optional<double>(result) : std::nullopt;
}
class Context {
  // No platform lookup happens at construction or module initialization.
  // This context, its read-only snapshots, and every font die with one render.
  std::vector<DescriptorFile> files;
  size_t fileBytes=0;
  std::optional<std::vector<Entry>> roster;
  std::vector<std::shared_ptr<Base>> current;
  NSDictionary *currentFamily=nil;
  DescriptorFile *file(NSURL *url, const Reserve& reserve) {
    NSString *path=url.path;
    if (!url.isFileURL || !path.isAbsolutePath || !UserRaycastMenuSVG::text(path,16384,true)) return nullptr;
    for (auto& item:files) if ([item.path isEqualToString:path]) return &item;
    if (files.size()>=64 || !reserve(1)) return nullptr;
    const char *name=path.fileSystemRepresentation; if (!name) return nullptr;
    struct Descriptor { int value; ~Descriptor() { if (value>=0) close(value); } } fd{open(name,O_RDONLY|O_CLOEXEC|O_NOFOLLOW|O_NONBLOCK)};
    if (fd.value<0) return nullptr;
    struct stat before{},after{};
    if (fstat(fd.value,&before) || !S_ISREG(before.st_mode) || before.st_size<=0 || before.st_size>32*1024*1024) return nullptr;
    size_t size=size_t(before.st_size);
    if (size>64*1024*1024-fileBytes || !reserve((size+65535)/65536)) return nullptr;
    // One owned input buffer, capped cumulatively at 64 MiB. CoreText's
    // opaque font/descriptor allocations are separate from this byte cap.
    Owned<CFMutableDataRef> snapshot(CFDataCreateMutable(kCFAllocatorDefault,CFIndex(size)));
    if (!snapshot.value) return nullptr;
    CFDataSetLength(snapshot.value,CFIndex(size));
    uint8_t *bytes=CFDataGetMutableBytePtr(snapshot.value);
    size_t offset=0,attempts=0,maxAttempts=2*((size+65535)/65536)+16;
    while (offset<size) {
      if (++attempts>maxAttempts) return nullptr;
      ssize_t count=read(fd.value,bytes+offset,std::min(size_t(65536),size-offset));
      if (count<0 && errno==EINTR) continue;
      if (count<=0) return nullptr;
      offset+=size_t(count);
    }
    if (fstat(fd.value,&after) || before.st_dev!=after.st_dev || before.st_ino!=after.st_ino || before.st_size!=after.st_size
      || !sameTime(before.st_mtimespec,after.st_mtimespec) || !sameTime(before.st_ctimespec,after.st_ctimespec) || !reserve(1)) return nullptr;
    // Transfer the completed snapshot; it is never mutated after this point.
    Owned<CFDataRef> data(std::exchange(snapshot.value,nullptr));
    // Bound declared collection metadata before CoreText materializes it.
    if (!UserRaycastMenuSVGFontContainer::inspect(CFDataGetBytePtr(data.value),size,reserve)) return nullptr;
    // Descriptors from data include TTC/OTC members, without registration.
    Owned<CFArrayRef> descriptors(CTFontManagerCreateFontDescriptorsFromData(data.value));
    if (!descriptors.value || CFArrayGetCount(descriptors.value)<=0 || CFArrayGetCount(descriptors.value)>256) return nullptr;
    fileBytes+=size;
    files.push_back(DescriptorFile{path,std::move(data),std::move(descriptors)});
    return &files.back();
  }
  bool available(const Reserve& reserve) {
    if (roster) return true;
    if (!reserve(1)) return false;
    NSDictionary *options=@{(__bridge NSString *)kCTFontCollectionDisallowAutoActivationOption:@YES};
    Owned<CTFontCollectionRef> collection(CTFontCollectionCreateFromAvailableFonts((__bridge CFDictionaryRef)options));
    if (!collection.value) return false;
    Owned<CFArrayRef> descriptors(CTFontCollectionCreateMatchingFontDescriptors(collection.value));
    if (!descriptors.value || CFArrayGetCount(descriptors.value)>4096) return false;
    std::vector<Entry> entries;
    for (CFIndex i=0;i<CFArrayGetCount(descriptors.value);++i) {
      if (!reserve(1)) return false;
      auto raw=CFArrayGetValueAtIndex(descriptors.value,i);
      if (!raw || CFGetTypeID(raw)!=CTFontDescriptorGetTypeID()) return false;
      auto descriptor=static_cast<CTFontDescriptorRef>(raw);
      if (!flag(attribute(descriptor,kCTFontEnabledAttribute),true) || flag(attribute(descriptor,kCTFontDownloadableAttribute),false)) continue;
      id family=attribute(descriptor,kCTFontFamilyNameAttribute),name=attribute(descriptor,kCTFontNameAttribute),url=attribute(descriptor,kCTFontURLAttribute);
      if (![url isKindOfClass:NSURL.class] || ![url isFileURL]) continue;
      auto key=UserRaycastMenuSVGFontFamily::key(family);
      if (!key || key->empty() || !UserRaycastMenuSVG::text(name,1024,true) || ![name length]) return false;
      entries.push_back(Entry{family,name,url,{}});
    }
    roster=std::move(entries);
    return true;
  }
  std::shared_ptr<Base> load(Entry& entry, const Reserve& reserve) {
    if (entry.base) return entry.base;
    auto source=file(entry.url,reserve); if (!source) return {};
    CTFontDescriptorRef selected=nullptr;
    for (CFIndex i=0;i<CFArrayGetCount(source->descriptors.value);++i) {
      if (!reserve(1)) return {};
      auto raw=CFArrayGetValueAtIndex(source->descriptors.value,i);
      if (!raw || CFGetTypeID(raw)!=CTFontDescriptorGetTypeID()) return {};
      auto descriptor=static_cast<CTFontDescriptorRef>(raw);
      if ([attribute(descriptor,kCTFontNameAttribute) isEqual:entry.postscript]) {
        if (selected) return {}; // An ambiguous base identity is not a match.
        selected=descriptor;
      }
    }
    if (!selected || !reserve(2)) return {};
    CTFontOptions options=kCTFontOptionsPreventAutoActivation;
    if (@available(macOS 13.0,*)) options|=kCTFontOptionsPreventAutoDownload;
    auto base=std::make_shared<Base>();
    base->font=Owned<CTFontRef>(CTFontCreateWithFontDescriptorAndOptions(selected,1,&CGAffineTransformIdentity,options));
    if (!base->font.value) return {};
    NSString *name=CFBridgingRelease(CTFontCopyPostScriptName(base->font.value));
    NSString *family=CFBridgingRelease(CTFontCopyFamilyName(base->font.value));
    auto actual=UserRaycastMenuSVGFontFamily::key(family),expected=UserRaycastMenuSVGFontFamily::key(entry.family);
    if (![name isEqual:entry.postscript] || !actual || !expected || *actual!=*expected) return {};
    base->graphics=Owned<CGFontRef>(CTFontCopyGraphicsFont(base->font.value,nullptr));
    if (!base->graphics.value) return {};
    entry.base=base;
    return base;
  }
  Owned<CFDataRef> table(CTFontRef font, CTFontTableTag tag, const Reserve& reserve) {
    if (!reserve(1)) return Owned<CFDataRef>();
    Owned<CFDataRef> data(CTFontCopyTable(font,tag,kCTFontTableOptionNoOptions));
    if (!data.value || CFDataGetLength(data.value)>65536) return Owned<CFDataRef>();
    return data;
  }
  bool prepare(Base& base, const Reserve& reserve, std::optional<double> semanticWeight={}) {
    if (base.face) return true;
    if (!reserve(1)) return false;
    Owned<CFArrayRef> rawAxes(CTFontCopyVariationAxes(base.font.value));
    if (rawAxes.value && CFArrayGetCount(rawAxes.value)>32) return false;
    if (!reserve(1+(rawAxes.value ? size_t(CFArrayGetCount(rawAxes.value)) : 0))) return false;
    std::vector<Axis> axes;
    if (rawAxes.value) for (CFIndex i=0;i<CFArrayGetCount(rawAxes.value);++i) {
      id row=(__bridge id)CFArrayGetValueAtIndex(rawAxes.value,i);
      if (![row isKindOfClass:NSDictionary.class]) return false;
      auto tag=numeric(row[(__bridge NSString *)kCTFontVariationAxisIdentifierKey]);
      auto low=numeric(row[(__bridge NSString *)kCTFontVariationAxisMinimumValueKey]);
      auto high=numeric(row[(__bridge NSString *)kCTFontVariationAxisMaximumValueKey]);
      auto value=numeric(row[(__bridge NSString *)kCTFontVariationAxisDefaultValueKey]);
      if (!tag || *tag<0 || *tag>UINT32_MAX || std::floor(*tag)!=*tag || !low || !high || !value) return false;
      axes.push_back(Axis{uint32_t(*tag),{*low,*high},*value});
    }
    auto raw=table(base.font.value,kCTFontTableOS2,reserve); if (!raw.value) return false;
    const uint8_t *bytes=CFDataGetBytePtr(raw.value);
    auto traits=os2(bytes,size_t(CFDataGetLength(raw.value))); if (!traits) return false;
    // Version-0 labels 1–9 are ambiguous without an independent convention.
    // Do not guess legacy from a small number. Semantic factory roles use
    // the explicit returned-AppKit-class policy below for static faces.
    if (semanticWeight) traits->weight=*semanticWeight;
    else if (bytes[0]==0 && bytes[1]==0 && traits->weight<=9) return false;
    double angle=0;
    if (traits->oblique) {
      auto post=table(base.font.value,kCTFontTablePost,reserve);
      if (!post.value || CFDataGetLength(post.value)<8) return false;
      const uint8_t *p=CFDataGetBytePtr(post.value)+4;
      uint32_t bits=(uint32_t(p[0])<<24)|(uint32_t(p[1])<<16)|(uint32_t(p[2])<<8)|uint32_t(p[3]);
      int64_t signedValue=bits&0x80000000u ? int64_t(bits)-0x100000000ll : int64_t(bits);
      angle=-double(signedValue)/65536;
    }
    size_t work=0;
    auto face=canonical(*traits,WeightConvention::OpenType,axes,angle,work); if (!face) return false;
    base.axes=std::move(axes); base.face=*face;
    return true;
  }
  bool semantic(NSString *name, const Reserve& reserve) {
    bool mono=[name isEqual:@"monospace"] || [name isEqual:@"ui-monospace"];
    NSFontDescriptorSystemDesign design=nil;
    if ([name isEqual:@"serif"] || [name isEqual:@"ui-serif"]) design=NSFontDescriptorSystemDesignSerif;
    else if ([name isEqual:@"ui-rounded"]) design=NSFontDescriptorSystemDesignRounded;
    else if (name && !mono && ![name isEqual:@"sans-serif"] && ![name isEqual:@"system-ui"] && ![name isEqual:@"ui-sans-serif"]) return true;
    const std::pair<double,NSFontWeight> weights[]={{100,NSFontWeightUltraLight},{200,NSFontWeightThin},{300,NSFontWeightLight},
      {400,NSFontWeightRegular},{500,NSFontWeightMedium},{600,NSFontWeightSemibold},{700,NSFontWeightBold},{800,NSFontWeightHeavy},{900,NSFontWeightBlack}};
    for (const auto& weight:weights) {
      if (!reserve(2)) return false;
      NSFont *font=mono ? [NSFont monospacedSystemFontOfSize:1 weight:weight.second] : [NSFont systemFontOfSize:1 weight:weight.second];
      if (design) {
        NSFontDescriptor *descriptor=[font.fontDescriptor fontDescriptorWithDesign:design];
        if (!descriptor) return false;
        font=[NSFont fontWithDescriptor:descriptor size:1];
      }
      if (!font) return false;
      auto base=std::make_shared<Base>();
      base->font=Owned<CTFontRef>((CTFontRef)CFRetain((__bridge CTFontRef)font));
      base->graphics=Owned<CGFontRef>(CTFontCopyGraphicsFont(base->font.value,nullptr));
      if (!base->graphics.value || !reserve(1)) return false;
      Owned<CFDictionaryRef> traits(CTFontCopyTraits(base->font.value));
      id returned=traits.value ? (__bridge id)CFDictionaryGetValue(traits.value,kCTFontWeightTrait) : nil;
      auto normalized=numeric(returned);
      std::optional<double> actualWeight;
      // AppKit may return a neighboring available cut. These are platform
      // semantic classes, not universal OpenType weights. In particular,
      // normalized zero means regular or medium; this policy assigns 400.
      // Only recognize a returned public constant, never the request.
      if (normalized) for (const auto& known:weights) if (std::abs(*normalized-known.second)<=1e-6) {
        if (actualWeight) return false;
        actualWeight=known.first;
      }
      if (!actualWeight) continue;
      if (!prepare(*base,reserve,*actualWeight)) return false;
      current.push_back(std::move(base));
    }
    return true;
  }
public:
  std::optional<UserRaycastMenuSVGFontProvider::Faces> lookup(NSDictionary *family, const Reserve& reserve) {
    current.clear(); currentFamily=family;
    if (!family || [family[@"kind"] isEqual:@"generic"]) {
      if (!semantic(family[@"name"],reserve)) return {};
    } else {
      if (!available(reserve)) return {};
      if (!reserve(roster->size())) return {};
      std::vector<UserRaycastMenuSVGFontCatalog::Member> members;
      members.reserve(roster->size());
      for (const auto& entry:*roster) members.push_back({entry.family,{}});
      size_t work=0;
      auto indices=UserRaycastMenuSVGFontCatalog::match(family[@"name"],members,work); if (!indices) return {};
      if (indices->empty()) {
        // Only a canonical miss pays for localized names. The entire bounded
        // catalog must be inspected before declaring a localized alias absent.
        for (size_t index=0;index<roster->size();++index) {
          auto& entry=(*roster)[index];
          auto base=load(entry,reserve); if (!base) return {};
          auto names=table(base->font.value,kCTFontTableName,reserve); if (!names.value) return {};
          // Inspect only the bounded header before reserving the exact record
          // count. The existing reader then validates every span and string.
          size_t size=size_t(CFDataGetLength(names.value));
          if (size<6) return {};
          const uint8_t *bytes=CFDataGetBytePtr(names.value);
          auto word=[&](size_t offset) { return (unsigned(bytes[offset])<<8)|unsigned(bytes[offset+1]); };
          size_t version=word(0),records=word(2),tags=0;
          if (version>1 || records>512 || records>(size-6)/12) return {};
          size_t end=6+records*12;
          if (version==1) {
            if (size-end<2) return {};
            tags=word(end);
            if (tags>128 || tags>(size-end-2)/4) return {};
          }
          if (!reserve(records+tags)) return {};
          size_t count=0;
          auto parsed=UserRaycastMenuSVGFontName::read(bytes,size,count);
          if (!parsed || count!=records+tags) return {};
          members[index].names=std::move(*parsed);
        }
        size_t cost=members.size(); for (const auto& member:members) cost+=member.names.size();
        if (!reserve(cost)) return {};
        work=0; indices=UserRaycastMenuSVGFontCatalog::match(family[@"name"],members,work); if (!indices) return {};
      }
      for (size_t index:*indices) {
        auto base=load((*roster)[index],reserve);
        if (!base || !prepare(*base,reserve)) return {};
        current.push_back(std::move(base));
      }
    }
    UserRaycastMenuSVGFontProvider::Faces result; result.reserve(current.size());
    for (const auto& base:current) result.push_back(*base->face);
    return result;
  }
  std::optional<UserRaycastMenuSVGFontProvider::Metrics> measure(NSDictionary *family, const StyledSelected& selected,
      const UserRaycastMenuSVGFont::Request& request, const Reserve& reserve) {
    if ((family!=currentFamily && ![family isEqual:currentFamily]) || selected.index>=current.size()) return {};
    const auto& base=*current[selected.index];
    if (!reserve(1+base.axes.size())) return {};
    size_t work=0;
    auto values=coordinates(base.axes,selected,request.size,work); if (!values || !reserve(2)) return {};
    Owned<CTFontRef> varied;
    CTFontRef font=base.font.value;
    if (!values->empty()) {
      NSMutableDictionary *variation=[NSMutableDictionary dictionary];
      for (const auto& value:*values) variation[@(value.first)]=@(value.second);
      NSDictionary *attributes=@{(__bridge NSString *)kCTFontVariationAttribute:variation};
      Owned<CTFontDescriptorRef> descriptor(CTFontDescriptorCreateWithAttributes((__bridge CFDictionaryRef)attributes));
      if (!descriptor.value) return {};
      // Derive from the retained verified base, not a name match. A varied
      // PostScript name may legitimately differ from the base identity.
      varied=Owned<CTFontRef>(CTFontCreateWithGraphicsFont(base.graphics.value,1,&CGAffineTransformIdentity,descriptor.value));
      if (!varied.value) return {};
      font=varied.value;
      Owned<CFDictionaryRef> returned(CTFontCopyVariation(font));
      NSDictionary *actual=(__bridge NSDictionary *)returned.value;
      if (actual && ![actual isKindOfClass:NSDictionary.class]) return {};
      for (size_t index=0;index<values->size();++index) {
        id raw=actual[@((*values)[index].first)];
        auto value=raw ? numeric(raw) : std::optional<double>(base.axes[index].defaultValue);
        // Accept one 16.16 design-coordinate unit. Scaling this tolerance by
        // an arbitrary axis span could accept an unapplied/default value.
        constexpr double tolerance=1.0/65536;
        if (!value || std::abs(*value-(*values)[index].second)>tolerance) return {};
      }
    }
    CGAffineTransform matrix=CTFontGetMatrix(font);
    if (!CGAffineTransformIsIdentity(matrix) || CTFontGetSize(font)!=1) return {};
    UniChar space=0x20; CGGlyph glyph=0;
    bool covered=CTFontGetGlyphsForCharacters(font,&space,&glyph,1) && glyph!=0;
    double height=CTFontGetXHeight(font)*request.size;
    std::optional<double> metric;
    // Treat a native zero as unavailable rather than as a reliable height;
    // the generic provider then applies its same-font half-em fallback.
    if (std::isfinite(height) && height>0 && height<=1e9) metric=height;
    return UserRaycastMenuSVGFontProvider::Metrics{covered,metric};
  }
};
inline UserRaycastMenuSVGFont::Provider provider() {
  auto context=std::make_shared<Context>();
  return UserRaycastMenuSVGFontProvider::provider(
    [context](NSDictionary *family,const Reserve& reserve) { return context->lookup(family,reserve); },
    [context](NSDictionary *family,const StyledSelected& selected,const UserRaycastMenuSVGFont::Request& request,const Reserve& reserve) {
      return context->measure(family,selected,request,reserve);
    });
}
}
