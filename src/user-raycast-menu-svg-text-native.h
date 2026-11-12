#pragma once
#include "user-raycast-menu-svg-font-native.h"
#include "user-raycast-menu-svg-text-outline.h"

namespace UserRaycastMenuSVGTextNative {
using UserRaycastMenuSVGFontNative::Owned;
using UserRaycastMenuSVGFont::Reserve;
// These retained characters have no ink in an unbroken positioned line.
// They still participate in shaping and keep their original source indices.
inline bool shapingControl(uint32_t scalar) {
  return scalar==0x00ad || UserRaycastMenuSVGTextSpace::bidiControl(scalar);
}
struct GlyphData final : UserRaycastMenuSVGTextGlyph::Data {
  Owned<CTFontRef> font;
  CGGlyph glyph;
  GlyphData(CTFontRef value,CGGlyph index):font(static_cast<CTFontRef>(CFRetain(value))),glyph(index) {}
};
// Some COLR fonts have an empty monochrome base. CoreText then reports an
// empty base rectangle even though drawing its color layers produces ink.
// Read the bounded v0 layer directory only when that native rectangle is empty;
// all layer geometry still comes from the same actual font's public API.
struct ColorBounds {
  CTFontRef font;
  const Reserve& reserve;
  Owned<CFDataRef> table;
  const uint8_t *bytes=nullptr;
  size_t length=0,bases=0,layers=0,baseOffset=0,layerOffset=0,v1Bases=0,v1Offset=0;
  bool loaded=false,valid=false;
  ColorBounds(CTFontRef value,const Reserve& allowance):font(value),reserve(allowance) {}
  uint16_t word(size_t at) const { return uint16_t((uint16_t(bytes[at])<<8)|bytes[at+1]); }
  uint32_t offset(size_t at) const { return (uint32_t(word(at))<<16)|word(at+2); }
  bool range(size_t at,size_t count) const { return at<=length && count<=length-at; }
  bool load() {
    if (loaded) return valid;
    loaded=true;
    if (!reserve(1)) return false;
    table=Owned<CFDataRef>(CTFontCopyTable(font,CTFontTableTag(0x434f4c52),kCTFontTableOptionNoOptions)); // COLR
    if (!table.value) return valid=true;
    CFIndex size=CFDataGetLength(table.value);
    if (size<14 || size>65536) return false;
    length=size_t(size); bytes=CFDataGetBytePtr(table.value); if (!bytes) return false;
    uint16_t version=word(0);
    if (version>1) { bytes=nullptr; return valid=true; }
    if (version==1 && length<34) return false;
    bases=word(2); baseOffset=offset(4); layerOffset=offset(8); layers=word(12);
    size_t header=version==1 ? 34 : 14;
    if ((bases && baseOffset<header) || (layers && layerOffset<header)
      || !range(baseOffset,6*bases) || !range(layerOffset,4*layers)
      || (bases && layers && baseOffset<layerOffset+4*layers && layerOffset<baseOffset+6*bases)
      || !reserve(bases+layers+1)) return false;
    CFIndex glyphCount=CTFontGetGlyphCount(font); if (glyphCount<=0) return false;
    for (size_t i=0;i<bases;++i) {
      size_t at=baseOffset+6*i,first=word(at+2),count=word(at+4);
      if ((i && word(at)<=word(at-6)) || word(at)>=glyphCount || first>layers || count>layers-first) return false;
    }
    for (size_t i=0;i<layers;++i) if (word(layerOffset+4*i)>=glyphCount) return false;
    if (version==1 && offset(14)) {
      size_t list=offset(14);
      if (list<header || !range(list,4)) return false;
      v1Bases=offset(list); v1Offset=list+4;
      if (!range(v1Offset,6*v1Bases) || !reserve(v1Bases)
        || (bases && list<baseOffset+6*bases && baseOffset<v1Offset+6*v1Bases)
        || (layers && list<layerOffset+4*layers && layerOffset<v1Offset+6*v1Bases)) return false;
      for (size_t i=0;i<v1Bases;++i) {
        size_t at=v1Offset+6*i,paint=list+offset(at+2);
        if ((i && word(at)<=word(at-6)) || word(at)>=glyphCount
          || paint<v1Offset+6*v1Bases || !range(paint,1)) return false;
      }
    }
    return valid=true;
  }
  std::optional<size_t> find(size_t start,size_t count,CGGlyph glyph) {
    size_t low=0,high=count;
    while (low<high) {
      if (!reserve(1)) return {};
      size_t middle=low+(high-low)/2;
      if (word(start+6*middle)<glyph) low=middle+1; else high=middle;
    }
    return low<count && word(start+6*low)==glyph ? low : count;
  }
  std::optional<CGRect> resolve(CGGlyph glyph,CGRect native) {
    if (!CGRectIsEmpty(native)) return native;
    if (!load()) return {};
    if (!bytes) return native;
    auto replacement=find(v1Offset,v1Bases,glyph);
    // A version-1 replacement requires its own paint-graph bounds.
    if (!replacement || *replacement<v1Bases) return {};
    auto legacy=find(baseOffset,bases,glyph); if (!legacy) return {};
    if (*legacy==bases) return native;
    size_t at=baseOffset+6*(*legacy),first=word(at+2),count=word(at+4);
    if (!reserve(2*count)) return {};
    CGRect result=CGRectNull;
    for (size_t i=0;i<count;++i) {
      CGGlyph layer=word(layerOffset+4*(first+i));
      CGRect box=CTFontGetBoundingRectsForGlyphs(font,kCTFontOrientationHorizontal,&layer,nullptr,1);
      if (CGRectIsEmpty(box)) continue;
      using UserRaycastMenuSVGGeometry::bounded;
      if (!bounded(box.origin.x) || !bounded(box.origin.y) || !bounded(box.size.width) || !bounded(box.size.height)
        || !bounded(CGRectGetMaxX(box)) || !bounded(CGRectGetMaxY(box))) return {};
      result=CGRectIsNull(result) ? box : CGRectUnion(result,box);
    }
    return CGRectIsNull(result) ? CGRectZero : result;
  }
};
inline CFStringRef baselineClass(UserRaycastMenuSVGTextBaseline::Kind kind) {
  using Kind=UserRaycastMenuSVGTextBaseline::Kind;
  switch (kind) {
    case Kind::Alphabetic: return nullptr;
    case Kind::Middle: case Kind::Before: case Kind::After: return kCTBaselineClassRoman;
    case Kind::Central: return kCTBaselineClassIdeographicCentered;
    case Kind::Ideographic: return kCTBaselineClassIdeographicLow;
    case Kind::Hanging: return kCTBaselineClassHanging;
    case Kind::Mathematical: return kCTBaselineClassMath;
  }
  return nullptr;
}
struct Outline {
  NSMutableArray *commands=[NSMutableArray array];
  const Reserve& reserve;
  CGPoint origin{},previous{},start{};
  bool valid=true,positioned=false;
};
inline void append(void *pointer,const CGPathElement *element) {
  auto& out=*static_cast<Outline *>(pointer);
  if (!out.valid) return;
  try {
    if (!element || !out.reserve(1)) { out.valid=false; return; }
    auto point=[&](CGPoint p) -> NSArray * {
      double x=out.origin.x+p.x,y=-out.origin.y-p.y;
      if (!UserRaycastMenuSVGGeometry::bounded(x) || !UserRaycastMenuSVGGeometry::bounded(y)) { out.valid=false; return nil; }
      return @[@(x),@(y)];
    };
    NSUInteger kind=0; std::vector<CGPoint> points;
    switch (element->type) {
      case kCGPathElementMoveToPoint:
        kind=0; out.start=element->points[0]; out.positioned=true; points={element->points[0]}; break;
      case kCGPathElementAddLineToPoint: kind=1; points={element->points[0]}; break;
      case kCGPathElementAddQuadCurveToPoint: {
        kind=2; CGPoint control=element->points[0],end=element->points[1];
        points={{out.previous.x+2*(control.x-out.previous.x)/3,out.previous.y+2*(control.y-out.previous.y)/3},
          {end.x+2*(control.x-end.x)/3,end.y+2*(control.y-end.y)/3},end}; break;
      }
      case kCGPathElementAddCurveToPoint: kind=2; points={element->points[0],element->points[1],element->points[2]}; break;
      case kCGPathElementCloseSubpath: kind=3; break;
      default: out.valid=false; return;
    }
    if (!out.positioned) { out.valid=false; return; }
    NSMutableArray *command=[NSMutableArray arrayWithObject:@(kind)];
    for (CGPoint value:points) { NSArray *pair=point(value); if (!pair) return; [command addObjectsFromArray:pair]; }
    if (!out.valid) return;
    [out.commands addObject:command.copy];
    out.previous=kind==3 ? out.start : points.back();
  } catch (...) { out.valid=false; }
}
inline UserRaycastMenuSVGTextOutline::Shaper provider(std::shared_ptr<UserRaycastMenuSVGFontNative::Context> fonts) {
  return [fonts](NSString *text,const std::vector<UserRaycastMenuSVGTextOutline::Run>& styles,const Reserve& reserve)
      -> std::optional<UserRaycastMenuSVGTextOutline::Shaped> {
    using UserRaycastMenuSVGGeometry::bounded;
    if (!fonts || !text || text.length>65536 || styles.size()>512 || !reserve || !reserve(1+text.length+styles.size())) return {};
    NSUInteger covered=0; bool zero=false,visible=false;
    for (const auto& style:styles) {
      if (!style.range.length || style.range.location!=covered || style.range.length>text.length-covered || !bounded(style.spacing)) return {};
      covered+=style.range.length;
      // Never pass zero size to CoreText, which substitutes a default size.
      // Mixed zero/nonzero text is unavailable until its shaping is modeled.
      if (style.font.size==0) zero=true; else visible=true;
      if (covered<text.length) { unichar next=[text characterAtIndex:covered]; if (next>=0xdc00 && next<=0xdfff) return {}; }
    }
    if (covered!=text.length || (zero && visible)) return {};
    if (!text.length || zero) return UserRaycastMenuSVGTextOutline::Shaped{@[],0};
    CTWritingDirection direction=kCTWritingDirectionLeftToRight;
    CTParagraphStyleSetting setting{kCTParagraphStyleSpecifierBaseWritingDirection,sizeof(direction),&direction};
    Owned<CTParagraphStyleRef> paragraph(CTParagraphStyleCreate(&setting,1)); if (!paragraph.value) return {};
    NSMutableAttributedString *string=[[NSMutableAttributedString alloc] initWithString:text
      attributes:@{(__bridge NSString *)kCTParagraphStyleAttributeName:(__bridge id)paragraph.value}];
    for (const auto& style:styles) {
      auto font=fonts->copyFont(style.font,reserve); if (!font.value || !reserve(4)) return {};
      [string addAttribute:(__bridge NSString *)kCTFontAttributeName value:(__bridge id)font.value range:style.range];
      // Distinct DOM text nodes cannot share a ligature. Keep their identity
      // in the attributed line, including nodes with identical font styles.
      [string addAttribute:@"TockTeamSVGTextChunk" value:@(style.source) range:style.range];
      if (style.spacing) [string addAttribute:(__bridge NSString *)kCTKernAttributeName value:@(style.spacing) range:style.range];
      if (CFStringRef baseline=baselineClass(style.baseline)) {
        if (!reserve(3)) return {};
        [string addAttribute:(__bridge NSString *)kCTBaselineClassAttributeName value:(__bridge id)baseline range:style.range];
        [string addAttribute:(__bridge NSString *)kCTBaselineReferenceInfoAttributeName
          value:@{(__bridge NSString *)baseline:@0} range:style.range];
      }
    }
    // One attributed line preserves bidi ordering and shaping across spans;
    // the caller applies text-anchor once to this line's aggregate advance.
    Owned<CTLineRef> line(CTLineCreateWithAttributedString((__bridge CFAttributedStringRef)string)); if (!line.value) return {};
    CFIndex count=CTLineGetGlyphCount(line.value);
    if (count<0 || count>4096 || !reserve(size_t(count))) return {};
    double advance=CTLineGetTypographicBounds(line.value,nullptr,nullptr,nullptr);
    if (!bounded(advance) || advance<0) return {};
    CFArrayRef runs=CTLineGetGlyphRuns(line.value);
    if (!runs || CFArrayGetCount(runs)>4096 || !reserve(size_t(CFArrayGetCount(runs)))) return {};
    Outline outline{{},reserve}; outline.commands=[NSMutableArray array];
    std::vector<UserRaycastMenuSVGTextOutline::Glyph> ownership;
    size_t remaining=size_t(count);
    for (CFIndex r=0;r<CFArrayGetCount(runs);++r) {
      auto run=static_cast<CTRunRef>(CFArrayGetValueAtIndex(runs,r));
      CFIndex length=CTRunGetGlyphCount(run);
      if (length<0 || size_t(length)>remaining || !CGAffineTransformIsIdentity(CTRunGetTextMatrix(run))
        || !reserve(3*size_t(length))) return {};
      remaining-=size_t(length);
      if (!length) continue;
      NSDictionary *runAttributes=(__bridge NSDictionary *)CTRunGetAttributes(run);
      CFRange source=CTRunGetStringRange(run);
      if (source.location<0 || source.length<0 || source.location>=CFIndex(text.length) || source.length>CFIndex(text.length)-source.location) return {};
      // CoreText may attach adjacent invisible controls to this run despite
      // their different source attributes. Only its visible source envelope
      // must belong to one DOM node; controls themselves must never paint.
      NSUInteger first=NSUInteger(source.location),end=first+NSUInteger(source.length);
      while (first<end) {
        if (!reserve(1)) return {};
        if (!shapingControl([text characterAtIndex:first])) break;
        ++first;
      }
      while (first<end) {
        if (!reserve(1)) return {};
        if (!shapingControl([text characterAtIndex:end-1])) break;
        --end;
      }
      const UserRaycastMenuSVGTextOutline::Run *owner=nullptr;
      if (first<end) {
        auto found=std::upper_bound(styles.begin(),styles.end(),first,[](NSUInteger offset,const UserRaycastMenuSVGTextOutline::Run& style) { return offset<style.range.location; });
        if (found==styles.begin()) return {}; --found;
        if (end-found->range.location>found->range.length
          || ![runAttributes[@"TockTeamSVGTextChunk"] isEqual:@(found->source)]) return {};
        owner=&*found;
      }
      CTFontRef actual=(__bridge CTFontRef)runAttributes[(__bridge NSString *)kCTFontAttributeName];
      if (!actual || CFGetTypeID(actual)!=CTFontGetTypeID()) return {};
      if (!reserve(1)) return {};
      const bool color=(CTFontGetSymbolicTraits(actual)&kCTFontTraitColorGlyphs)!=0;
      ColorBounds colorBounds{actual,reserve};
      double baseline=0;
      using Baseline=UserRaycastMenuSVGTextBaseline::Kind;
      if (owner && (owner->baseline==Baseline::Middle || owner->baseline==Baseline::Before || owner->baseline==Baseline::After)) {
        if (!reserve(2)) return {};
        double metric=owner->baseline==Baseline::Middle ? CTFontGetXHeight(actual)
          : owner->baseline==Baseline::Before ? CTFontGetAscent(actual) : CTFontGetDescent(actual);
        if (!bounded(metric) || metric<0) return {};
        if (owner->baseline==Baseline::Middle && !metric) {
          double size=CTFontGetSize(actual); if (!bounded(size) || size<=0) return {};
          metric=size*.5;
        }
        baseline=owner->baseline==Baseline::Middle ? metric*.5 : owner->baseline==Baseline::After ? -metric : metric;
      }
      std::vector<CGGlyph> glyphs(size_t(length),0);
      std::vector<CGPoint> positions(size_t(length),CGPointZero);
      std::vector<CFIndex> indices(size_t(length),0);
      CTRunGetGlyphs(run,CFRangeMake(0,length),glyphs.data());
      CTRunGetPositions(run,CFRangeMake(0,length),positions.data());
      CTRunGetStringIndices(run,CFRangeMake(0,length),indices.data());
      for (size_t i=0;i<size_t(length);++i) {
        if (indices[i]<source.location || indices[i]>=source.location+source.length || !bounded(positions[i].x) || !bounded(positions[i].y) || !reserve(1)) return {};
        if (color) {
          if (!reserve(3)) return {};
          auto measured=colorBounds.resolve(glyphs[i],CTFontGetBoundingRectsForGlyphs(actual,kCTFontOrientationHorizontal,&glyphs[i],nullptr,1));
          if (!measured) return {};
          CGRect box=*measured;
          if (CGRectIsEmpty(box)) continue;
          if (!owner || NSUInteger(indices[i])<owner->range.location || NSUInteger(indices[i])-owner->range.location>=owner->range.length
            || shapingControl([text characterAtIndex:NSUInteger(indices[i])])) return {};
          double x=positions[i].x,y=-positions[i].y+baseline;
          UserRaycastMenuSVGTextGlyph::Glyph ink{std::make_shared<GlyphData>(actual,glyphs[i]),
            {x+box.origin.x,y-box.origin.y-box.size.height,box.size.width,box.size.height},x,y};
          if (!UserRaycastMenuSVGTextGlyph::valid(ink)) return {};
          ownership.push_back({NSMakeRange(outline.commands.count,0),NSUInteger(indices[i]),std::move(ink)});
          continue;
        }
        Owned<CGPathRef> path(CTFontCreatePathForGlyph(actual,glyphs[i],nullptr));
        if (!path.value) {
          CGRect box=CTFontGetBoundingRectsForGlyphs(actual,kCTFontOrientationHorizontal,&glyphs[i],nullptr,1);
          // Space/control glyphs may have no ink. A color/bitmap glyph with
          // visible bounds cannot be silently discarded by an outline route.
          if (!CGRectIsEmpty(box)) return {};
          continue;
        }
        NSUInteger start=outline.commands.count;
        outline.origin=positions[i]; outline.origin.y-=baseline; outline.positioned=false;
        CGPathApply(path.value,&outline,append);
        if (!outline.valid) return {};
        if (outline.commands.count>start) {
          if (!owner || NSUInteger(indices[i])<owner->range.location || NSUInteger(indices[i])-owner->range.location>=owner->range.length
            || shapingControl([text characterAtIndex:NSUInteger(indices[i])])) return {};
          ownership.push_back({NSMakeRange(start,outline.commands.count-start),NSUInteger(indices[i])});
        }
      }
    }
    if (remaining || !reserve(outline.commands.count)) return {};
    return UserRaycastMenuSVGTextOutline::Shaped{outline.commands.copy,advance,std::move(ownership)};
  };
}
struct Services {
  UserRaycastMenuSVGFont::Provider metrics;
  UserRaycastMenuSVGTextOutline::Shaper text;
};
inline Services services() {
  auto context=std::make_shared<UserRaycastMenuSVGFontNative::Context>();
  auto metrics=UserRaycastMenuSVGFontProvider::provider(
    [context](NSDictionary *family,const Reserve& reserve) { return context->lookup(family,reserve); },
    [context](NSDictionary *family,const UserRaycastMenuSVGFontFace::StyledSelected& face,const UserRaycastMenuSVGFont::Request& font,const Reserve& reserve) {
      return context->measure(family,face,font,reserve);
    });
  return {std::move(metrics),provider(context)};
}
}
