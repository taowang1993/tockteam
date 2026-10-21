#pragma once
#import <AppKit/AppKit.h>
#import <CoreText/CoreText.h>
#include "user-raycast-menu-svg-font-face.h"
#include "user-raycast-menu-svg-font-provider.h"
#include <algorithm>
#include <memory>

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
struct Base {
  Owned<CTFontRef> font;
  Owned<CGFontRef> graphics;
  std::vector<Axis> axes;
  std::optional<StyledFace> face;
};
inline id attribute(CTFontDescriptorRef descriptor, CFStringRef key) {
  return CFBridgingRelease(CTFontDescriptorCopyAttribute(descriptor,key));
}
inline bool flag(id value, bool fallback) {
  return [value isKindOfClass:NSNumber.class] ? [value boolValue] : fallback;
}
inline std::optional<double> numeric(id value) {
  if (![value isKindOfClass:NSNumber.class] || CFGetTypeID((__bridge CFTypeRef)value)==CFBooleanGetTypeID()) return {};
  double result=[value doubleValue]; return std::isfinite(result) ? std::optional<double>(result) : std::nullopt;
}
class Context {
  // No platform lookup happens at construction or module initialization.
  // This context and every retained font die with one render.
  std::vector<std::shared_ptr<Base>> current;
  NSDictionary *currentFamily=nil;
  Owned<CTFontRef> measuredFont;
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
      if (!reserve(3)) return {};
      NSDictionary *attributes=@{(__bridge NSString *)kCTFontFamilyNameAttribute:family[@"name"]};
      Owned<CTFontDescriptorRef> requested(CTFontDescriptorCreateWithAttributes((__bridge CFDictionaryRef)attributes));
      if (!requested.value) return {};
      const void *key=kCTFontFamilyNameAttribute;
      Owned<CFSetRef> required(CFSetCreate(kCFAllocatorDefault,&key,1,&kCFTypeSetCallBacks));
      if (!required.value) return {};
      // Normal macOS matching is explicitly allowed. Requiring the family
      // avoids turning an absent named family into an unrelated best match;
      // the existing provider then advances to the next CSS family/default.
      Owned<CFArrayRef> matches(CTFontDescriptorCreateMatchingFontDescriptors(requested.value,required.value));
      CFIndex count=matches.value ? CFArrayGetCount(matches.value) : 0;
      if (count<0 || count>256 || !reserve(size_t(count))) return {};
      for (CFIndex i=0;i<count;++i) {
        auto raw=CFArrayGetValueAtIndex(matches.value,i);
        if (!raw || CFGetTypeID(raw)!=CTFontDescriptorGetTypeID() || !reserve(2)) return {};
        auto descriptor=static_cast<CTFontDescriptorRef>(raw);
        if (!flag(attribute(descriptor,kCTFontEnabledAttribute),true)) continue;
        auto base=std::make_shared<Base>();
        base->font=Owned<CTFontRef>(CTFontCreateWithFontDescriptor(descriptor,1,&CGAffineTransformIdentity));
        if (!base->font.value) return {};
        id expected=attribute(descriptor,kCTFontNameAttribute);
        NSString *actual=CFBridgingRelease(CTFontCopyPostScriptName(base->font.value));
        if (![expected isKindOfClass:NSString.class] || ![actual isEqual:expected]) return {};
        base->graphics=Owned<CGFontRef>(CTFontCopyGraphicsFont(base->font.value,nullptr));
        if (!base->graphics.value || !prepare(*base,reserve)) return {};
        current.push_back(std::move(base));
      }
    }
    UserRaycastMenuSVGFontProvider::Faces result; result.reserve(current.size());
    for (const auto& base:current) result.push_back(*base->face);
    return result;
  }
  std::optional<UserRaycastMenuSVGFontProvider::Metrics> measure(NSDictionary *family, const StyledSelected& selected,
      const UserRaycastMenuSVGFont::Request& request, const Reserve& reserve) {
    measuredFont=Owned<CTFontRef>();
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
    measuredFont=Owned<CTFontRef>((CTFontRef)CFRetain(font));
    return UserRaycastMenuSVGFontProvider::Metrics{covered,metric};
  }
  Owned<CTFontRef> copyFont(const UserRaycastMenuSVGFont::Request& request,const Reserve& reserve) {
    measuredFont=Owned<CTFontRef>();
    auto metrics=UserRaycastMenuSVGFontProvider::provider(
      [this](NSDictionary *family,const Reserve& allowance) { return lookup(family,allowance); },
      [this](NSDictionary *family,const StyledSelected& selected,const UserRaycastMenuSVGFont::Request& font,const Reserve& allowance) {
        return measure(family,selected,font,allowance);
      });
    if (!metrics(request,reserve) || !measuredFont.value || !reserve(1)) return Owned<CTFontRef>();
    // Use exactly the selected/varied face used by ex metrics. CoreText may
    // subsequently choose fallback run fonts under normal macOS matching.
    return Owned<CTFontRef>(CTFontCreateCopyWithAttributes(measuredFont.value,request.size,&CGAffineTransformIdentity,nullptr));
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
