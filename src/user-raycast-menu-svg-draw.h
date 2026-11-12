#pragma once
#import <AppKit/AppKit.h>
#import <CoreGraphics/CoreGraphics.h>
#include "user-raycast-menu-svg-walk.h"
#include "user-raycast-menu-svg-font-native.h"
#include "user-raycast-menu-svg-text-native.h"
#include "user-raycast-menu-svg-stroke-union.h"
#include "user-raycast-menu-svg-stroke-join.h"
#include "user-raycast-menu-svg-stroke-stream.h"
#include <utility>

namespace UserRaycastMenuSVGDraw {
// All native resources belong to one optional, fixed-size artwork render.
// Nothing in this header runs during module initialization.
template<class T> struct Owned {
  T value;
  explicit Owned(T pointer) : value(pointer) {}
  ~Owned() { if (value) CFRelease(value); }
  Owned(const Owned&) = delete;
  Owned& operator=(const Owned&) = delete;
};
inline CGAffineTransform transform(const UserRaycastMenuSVGGeometry::Matrix& m) {
  return CGAffineTransformMake(m[0], m[1], m[2], m[3], m[4], m[5]);
}
inline CGMutablePathRef path(const UserRaycastMenuSVGPrimitives::Primitive& primitive) {
  using UserRaycastMenuSVGPrimitives::Kind;
  CGMutablePathRef result = CGPathCreateMutable();
  if (!result) return nullptr;
  const auto& v = primitive.values;
  switch (primitive.kind) {
    case Kind::Empty: break;
    case Kind::Text: CFRelease(result); return nullptr;
    case Kind::Rectangle:
      if (v[4] && v[5]) CGPathAddRoundedRect(result, nullptr, CGRectMake(v[0], v[1], v[2], v[3]), v[4], v[5]);
      else CGPathAddRect(result, nullptr, CGRectMake(v[0], v[1], v[2], v[3]));
      break;
    case Kind::Ellipse: CGPathAddEllipseInRect(result, nullptr, CGRectMake(v[0]-v[2], v[1]-v[3], 2*v[2], 2*v[3])); break;
    case Kind::Line:
      CGPathMoveToPoint(result, nullptr, v[0], v[1]); CGPathAddLineToPoint(result, nullptr, v[2], v[3]); break;
    case Kind::Path:
      for (NSArray *command in primitive.path) {
        switch ([command[0] unsignedIntegerValue]) {
          case 0: CGPathMoveToPoint(result, nullptr, [command[1] doubleValue], [command[2] doubleValue]); break;
          case 1: CGPathAddLineToPoint(result, nullptr, [command[1] doubleValue], [command[2] doubleValue]); break;
          case 2: CGPathAddCurveToPoint(result, nullptr, [command[1] doubleValue], [command[2] doubleValue], [command[3] doubleValue], [command[4] doubleValue], [command[5] doubleValue], [command[6] doubleValue]); break;
          case 3: CGPathCloseSubpath(result); break;
        }
      }
      break;
  }
  return result;
}
inline void appendCaps(CGMutablePathRef outline, const UserRaycastMenuSVGPaint::Stroke& metrics, size_t copies, bool clockwiseSquare=false) {
  for (const auto& center:metrics.capDots) {
    CGRect box=CGRectMake(center[0]-metrics.width/2,center[1]-metrics.width/2,metrics.width,metrics.width);
    for (size_t i=0;i<copies;++i) {
      if (metrics.cap==1) CGPathAddEllipseInRect(outline,nullptr,box);
      else if (clockwiseSquare) {
        CGPathMoveToPoint(outline,nullptr,box.origin.x,box.origin.y);
        CGPathAddLineToPoint(outline,nullptr,box.origin.x,box.origin.y+box.size.height);
        CGPathAddLineToPoint(outline,nullptr,box.origin.x+box.size.width,box.origin.y+box.size.height);
        CGPathAddLineToPoint(outline,nullptr,box.origin.x+box.size.width,box.origin.y);
        CGPathCloseSubpath(outline);
      } else CGPathAddRect(outline,nullptr,box);
    }
  }
}
struct OutlineCounter {
  UserRaycastMenuSVGStrokeUnion::Outline outline;
  UserRaycastMenuSVGWalk::Budget& budget;
  UserRaycastMenuSVGGeometry::Matrix output;
  bool positioned=false;
  OutlineCounter(UserRaycastMenuSVGWalk::Budget& shared,const UserRaycastMenuSVGGeometry::Matrix& mapped)
    :budget(shared),output(mapped) {
    for (double value:output) if (!UserRaycastMenuSVGGeometry::bounded(value)) outline.valid=false;
  }
};
inline void countOutline(void *info, const CGPathElement *element) {
  auto& counter=*static_cast<OutlineCounter *>(info);
  if (!counter.outline.valid) return;
  try {
    if (!counter.budget.shape(1) || !element) { counter.outline.valid=false; return; }
    unsigned degree=1; size_t count=0;
    auto type=element->type;
    switch (type) {
      case kCGPathElementMoveToPoint: case kCGPathElementAddLineToPoint: count=1; break;
      case kCGPathElementAddQuadCurveToPoint: degree=2; count=2; break;
      case kCGPathElementAddCurveToPoint: degree=3; count=3; break;
      case kCGPathElementCloseSubpath: break;
      default: counter.outline.valid=false; return;
    }
    if (type!=kCGPathElementMoveToPoint && !counter.positioned) { counter.outline.valid=false; return; }
    if (count && !element->points) { counter.outline.valid=false; return; }
    for (size_t i=0;i<count;++i) {
      double x=element->points[i].x,y=element->points[i].y;
      if (!UserRaycastMenuSVGGeometry::bounded(x) || !UserRaycastMenuSVGGeometry::bounded(y)
        || !UserRaycastMenuSVGLayout::point(counter.output,x,y)) {
        counter.outline.valid=false; return;
      }
    }
    if (counter.outline.record(degree) && type==kCGPathElementMoveToPoint) counter.positioned=true;
  } catch (...) { counter.outline.valid=false; }
}
template<class Draw> inline CGImageRef copyStrokeCoverage(
    const UserRaycastMenuSVGGeometry::Matrix& output, UserRaycastMenuSVGWalk::Budget& budget, Draw draw) {
  try {
    // Union binary samples before averaging. Antialiased source-over fills
    // would inflate coincident edges and leave seams between adjoining parts.
    auto scaled=UserRaycastMenuSVGGeometry::multiply({8,0,0,8,0,0},output);
    if (!scaled || !budget.layer() || !budget.layer() || !budget.image(65536-1024)) return nullptr;
    Owned<CGColorSpaceRef> gray(CGColorSpaceCreateDeviceGray()); if (!gray.value) return nullptr;
    Owned<CGContextRef> scratch(CGBitmapContextCreate(nullptr,256,256,8,256,gray.value,kCGImageAlphaNone));
    if (!scratch.value) return nullptr;
    CGContextSetAllowsAntialiasing(scratch.value,false); CGContextSetShouldAntialias(scratch.value,false);
    CGContextSetGrayFillColor(scratch.value,0,1); CGContextFillRect(scratch.value,CGRectMake(0,0,256,256));
    CGContextConcatCTM(scratch.value,transform(*scaled));
    CGContextSetGrayFillColor(scratch.value,1,1);
    bool valid=true;
    // One call is one nonzero-fill operand, including any internal holes.
    // Only separate calls are ORed; never split a native stroke's contours.
    auto add=[&](CGPathRef component) {
      if (!valid || !component) return valid=false;
      OutlineCounter count{budget,*scaled};
      CGPathApply(component,&count,countOutline);
      if (!count.outline.valid || !budget.shape(count.outline.elements)) return valid=false;
      CGContextBeginPath(scratch.value); CGContextAddPath(scratch.value,component); CGContextFillPath(scratch.value);
      return true;
    };
    // Failure stays private, even if a callback ignores an add rejection.
    if (!draw(add) || !valid) return nullptr;
    Owned<CGContextRef> reduced(CGBitmapContextCreate(nullptr,32,32,8,32,gray.value,kCGImageAlphaNone));
    auto format=[](CGContextRef context,size_t side) {
      CGColorSpaceRef space=CGBitmapContextGetColorSpace(context);
      return CGBitmapContextGetWidth(context)==side && CGBitmapContextGetHeight(context)==side
        && CGBitmapContextGetBytesPerRow(context)==side && CGBitmapContextGetBitsPerComponent(context)==8
        && CGBitmapContextGetBitsPerPixel(context)==8 && CGBitmapContextGetAlphaInfo(context)==kCGImageAlphaNone
        && space && CGColorSpaceGetModel(space)==kCGColorSpaceModelMonochrome;
    };
    if (!reduced.value || !format(scratch.value,256) || !format(reduced.value,32)) return nullptr;
    CGContextFlush(scratch.value);
    const auto *source=static_cast<const uint8_t *>(CGBitmapContextGetData(scratch.value));
    auto *target=static_cast<uint8_t *>(CGBitmapContextGetData(reduced.value));
    if (!source || !target) return nullptr;
    for (size_t y=0;y<32;++y) for (size_t x=0;x<32;++x) {
      unsigned covered=0;
      for (size_t dy=0;dy<8;++dy) for (size_t dx=0;dx<8;++dx) {
        uint8_t sample=source[(y*8+dy)*256+x*8+dx];
        if (sample!=0 && sample!=255) return nullptr;
        covered+=sample==255;
      }
      target[y*32+x]=uint8_t((255*covered+32)/64);
    }
    // The snapshot owns its storage after both bitmap contexts are released.
    return CGBitmapContextCreateImage(reduced.value);
  } catch (...) { return nullptr; }
}
// These two private paths never escape a failed stream or outline check.
struct ArcsBuilder {
  UserRaycastMenuSVGStrokeStream::Stream stream;
  UserRaycastMenuSVGWalk::Budget& budget;
  Owned<CGMutablePathRef> strips{nullptr},supplements{nullptr};
  bool hasStrips=false;
  ArcsBuilder(const UserRaycastMenuSVGPaint::Stroke& metrics,UserRaycastMenuSVGWalk::Budget& shared)
    :stream(metrics.width,metrics.miter,metrics.cap<=2 ? int(metrics.cap) : -1),budget(shared) {
    if (!stream.valid) return;
    for (double value:metrics.space.output) if (!UserRaycastMenuSVGGeometry::bounded(value)) { stream.valid=false; return; }
    strips.value=CGPathCreateMutable(); supplements.value=CGPathCreateMutable();
    if (!strips.value || !supplements.value) stream.valid=false;
  }
  bool strip(const UserRaycastMenuSVGStrokeStream::Strip& item) {
    if (!item.count || item.count>item.points.size()) return false;
    CGPathMoveToPoint(strips.value,nullptr,item.start[0],item.start[1]);
    const auto& p=item.points;
    switch (item.count) {
      case 1: CGPathAddLineToPoint(strips.value,nullptr,p[0][0],p[0][1]); break;
      case 2: CGPathAddQuadCurveToPoint(strips.value,nullptr,p[0][0],p[0][1],p[1][0],p[1][1]); break;
      case 3: CGPathAddCurveToPoint(strips.value,nullptr,p[0][0],p[0][1],p[1][0],p[1][1],p[2][0],p[2][1]); break;
    }
    hasStrips=true; return true;
  }
  bool supplement(const UserRaycastMenuSVGStrokeEmit::Plan& plan) {
    using UserRaycastMenuSVGStrokeEmit::Kind;
    if (plan.count>plan.commands.size()) return false;
    for (size_t i=0;i<plan.count;++i) {
      const auto& c=plan.commands[i];
      switch (c.kind) {
        case Kind::Move: CGPathMoveToPoint(supplements.value,nullptr,c.end[0],c.end[1]); break;
        case Kind::Line: CGPathAddLineToPoint(supplements.value,nullptr,c.end[0],c.end[1]); break;
        case Kind::Arc: CGPathAddCurveToPoint(supplements.value,nullptr,c.controls[0][0],c.controls[0][1],c.controls[1][0],c.controls[1][1],c.end[0],c.end[1]); break;
        case Kind::Close: CGPathCloseSubpath(supplements.value); break;
        default: return false;
      }
    }
    return true;
  }
  bool finish(const UserRaycastMenuSVGPaint::Stroke& metrics) {
    if (!stream.valid || stream.finished) return false;
    auto reserve=[&](size_t amount) { return budget.shape(amount); };
    auto extra=[&](const auto& plan) { return supplement(plan); };
    if (!stream.finish(reserve,extra)) return false;
    for (auto center:metrics.capDots) {
      auto plan=UserRaycastMenuSVGStrokeStream::cap(center,{0,0},metrics.width,int(metrics.cap),true,reserve);
      if (!plan || !supplement(*plan)) return stream.valid=false;
    }
    return true;
  }
};
inline void collectArcs(void *info,const CGPathElement *element) {
  auto& builder=*static_cast<ArcsBuilder *>(info);
  if (!builder.stream.valid) return;
  try {
    if (!builder.budget.shape(1) || !element) { builder.stream.valid=false; return; }
    using UserRaycastMenuSVGStrokeStream::Command;
    Command kind; size_t count;
    switch (element->type) {
      case kCGPathElementMoveToPoint: kind=Command::Move; count=1; break;
      case kCGPathElementAddLineToPoint: kind=Command::Line; count=1; break;
      case kCGPathElementAddQuadCurveToPoint: kind=Command::Quadratic; count=2; break;
      case kCGPathElementAddCurveToPoint: kind=Command::Cubic; count=3; break;
      case kCGPathElementCloseSubpath: kind=Command::Close; count=0; break;
      default: builder.stream.valid=false; return;
    }
    if (count && !element->points) { builder.stream.valid=false; return; }
    UserRaycastMenuSVGStrokeStream::Point points[3]{};
    for (size_t i=0;i<count;++i) points[i]={element->points[i].x,element->points[i].y};
    auto reserve=[&](size_t amount) { return builder.budget.shape(amount); };
    auto strip=[&](const auto& item) { return builder.strip(item); };
    auto supplement=[&](const auto& plan) { return builder.supplement(plan); };
    builder.stream.accept(kind,points,count,reserve,strip,supplement);
  } catch (...) { builder.stream.valid=false; }
}
// Historical geometry-fixture adapter only; Sink uses copyArcsCoverage below.
// This B+1 combination is not a general curved-contour winding certificate.
// Input is projected/dashed. Empty path is success; nullptr is failure.
inline CGPathRef copyArcsOutline(CGPathRef input,const UserRaycastMenuSVGPaint::Stroke& metrics,UserRaycastMenuSVGWalk::Budget& budget) {
  try {
    if (!input || metrics.join!=4) return nullptr;
    ArcsBuilder builder{metrics,budget}; if (!builder.stream.valid) return nullptr;
    CGPathApply(input,&builder,collectArcs);
    if (!builder.finish(metrics)) return nullptr;
    auto reserve=[&](size_t amount) { return budget.shape(amount); };
    Owned<CGPathRef> base(builder.hasStrips
      ? CGPathCreateCopyByStrokingPath(builder.strips.value,nullptr,metrics.width,kCGLineCapButt,kCGLineJoinBevel,metrics.miter)
      : CGPathCreateMutable());
    if (!base.value) return nullptr;
    OutlineCounter baseCount{budget,metrics.space.output},extraCount{budget,metrics.space.output};
    if (!baseCount.outline.valid || !extraCount.outline.valid) return nullptr;
    CGPathApply(base.value,&baseCount,countOutline);
    if (!baseCount.outline.valid) return nullptr;
    CGPathApply(builder.supplements.value,&extraCount,countOutline);
    if (!extraCount.outline.valid) return nullptr;
    if (!extraCount.outline.elements) return std::exchange(base.value,nullptr);
    // Count actual native output rather than assuming the source plan size.
    // B bounds the actual butt outline and S is the observed supplement size.
    auto plan=UserRaycastMenuSVGStrokeUnion::prepareCommands(baseCount.outline,extraCount.outline.elements,reserve);
    if (!plan) return nullptr;
    Owned<CGMutablePathRef> combined(CGPathCreateMutable()); if (!combined.value) return nullptr;
    CGPathAddPath(combined.value,nullptr,base.value);
    for (size_t i=0;i<plan->copies;++i) CGPathAddPath(combined.value,nullptr,builder.supplements.value);
    OutlineCounter finalCount{budget,metrics.space.output};
    if (!finalCount.outline.valid) return nullptr;
    CGPathApply(combined.value,&finalCount,countOutline);
    if (!finalCount.outline.valid || finalCount.outline.elements>plan->commands) return nullptr;
    return std::exchange(combined.value,nullptr);
  } catch (...) { return nullptr; }
}
// Only Emit plans have the one-Move/one-Close operand contract. Never use
// this splitter on a native stroked outline: its contours can encode holes.
template<class Add> inline bool addArcsSupplements(CGPathRef input,
    UserRaycastMenuSVGWalk::Budget& budget, Add& add) {
  struct Collector {
    UserRaycastMenuSVGWalk::Budget& budget;
    Add& add;
    Owned<CGMutablePathRef> part{nullptr};
    bool valid=true;
  } collector{budget,add};
  CGPathApply(input,&collector,[](void *info,const CGPathElement *element) {
    auto& c=*static_cast<Collector *>(info);
    if (!c.valid) return;
    try {
      // Charge both inspection and scratch copying before allocation/growth.
      if (!element || !c.budget.shape(2)) { c.valid=false; return; }
      size_t count=0;
      switch (element->type) {
        case kCGPathElementMoveToPoint: case kCGPathElementAddLineToPoint: count=1; break;
        case kCGPathElementAddCurveToPoint: count=3; break;
        case kCGPathElementCloseSubpath: break;
        default: c.valid=false; return;
      }
      if (count && !element->points) { c.valid=false; return; }
      const auto *p=element->points;
      for (size_t i=0;i<count;++i) if (!UserRaycastMenuSVGGeometry::bounded(p[i].x)
        || !UserRaycastMenuSVGGeometry::bounded(p[i].y)) { c.valid=false; return; }
      if (element->type==kCGPathElementMoveToPoint) {
        if (c.part.value) { c.valid=false; return; }
        c.part.value=CGPathCreateMutable();
        if (!c.part.value) { c.valid=false; return; }
        CGPathMoveToPoint(c.part.value,nullptr,p[0].x,p[0].y);
      } else {
        if (!c.part.value) { c.valid=false; return; }
        switch (element->type) {
          case kCGPathElementAddLineToPoint: CGPathAddLineToPoint(c.part.value,nullptr,p[0].x,p[0].y); break;
          case kCGPathElementAddCurveToPoint: CGPathAddCurveToPoint(c.part.value,nullptr,p[0].x,p[0].y,p[1].x,p[1].y,p[2].x,p[2].y); break;
          case kCGPathElementCloseSubpath:
            CGPathCloseSubpath(c.part.value);
            c.valid=c.add(c.part.value);
            CFRelease(std::exchange(c.part.value,nullptr));
            break;
          default: c.valid=false; break;
        }
      }
    } catch (...) { c.valid=false; }
  });
  return collector.valid && !collector.part.value;
}
// Input is projected/dashed in outline coordinates. Reserve fixed raster
// surfaces first; all intermediate paths and any partial coverage stay private.
inline CGImageRef copyArcsCoverage(CGPathRef input,const UserRaycastMenuSVGPaint::Stroke& metrics,
    UserRaycastMenuSVGWalk::Budget& budget) {
  if (!input || metrics.join!=4) return nullptr;
  return copyStrokeCoverage(metrics.space.output,budget,[&](auto add) {
    ArcsBuilder builder{metrics,budget}; if (!builder.stream.valid) return false;
    CGPathApply(input,&builder,collectArcs);
    if (!builder.finish(metrics)) return false;
    Owned<CGPathRef> base(builder.hasStrips
      ? CGPathCreateCopyByStrokingPath(builder.strips.value,nullptr,metrics.width,kCGLineCapButt,kCGLineJoinBevel,metrics.miter)
      : CGPathCreateMutable());
    if (!base.value || !add(base.value)) return false;
    return addArcsSupplements(builder.supplements.value,budget,add);
  });
}
struct JoinBuilder {
  UserRaycastMenuSVGStrokeJoin::Stream stream;
  std::vector<UserRaycastMenuSVGStrokeJoin::Polygon> polygons;
  size_t commands=0;
  UserRaycastMenuSVGWalk::Budget& budget;
  UserRaycastMenuSVGGeometry::Matrix output;
  JoinBuilder(const UserRaycastMenuSVGPaint::Stroke& metrics, UserRaycastMenuSVGWalk::Budget& shared)
    :stream(metrics.width,metrics.miter),budget(shared),output(metrics.space.output) {}
};
inline void collectJoins(void *info, const CGPathElement *element) {
  auto& builder=*static_cast<JoinBuilder *>(info);
  if (!builder.stream.valid) return;
  try {
    if (!builder.budget.shape(1) || !element) { builder.stream.valid=false; return; }
    using UserRaycastMenuSVGStrokeJoin::Command;
    Command kind; size_t count;
    switch (element->type) {
      case kCGPathElementMoveToPoint: kind=Command::Move; count=1; break;
      case kCGPathElementAddLineToPoint: kind=Command::Line; count=1; break;
      case kCGPathElementAddQuadCurveToPoint: kind=Command::Quadratic; count=2; break;
      case kCGPathElementAddCurveToPoint: kind=Command::Cubic; count=3; break;
      case kCGPathElementCloseSubpath: kind=Command::Close; count=0; break;
      default: builder.stream.valid=false; return;
    }
    if (count && !element->points) { builder.stream.valid=false; return; }
    UserRaycastMenuSVGStrokeJoin::Point points[3]{};
    for (size_t i=0;i<count;++i) points[i]={element->points[i].x,element->points[i].y};
    builder.stream.accept(kind,points,count,[&](size_t n) { return builder.budget.shape(n); },[&](const auto& polygon) {
      for (size_t i=0;i<polygon.count;++i)
        if (!UserRaycastMenuSVGLayout::point(builder.output,polygon.points[i][0],polygon.points[i][1])) return false;
      size_t cost=polygon.count+1;
      if (cost>32768-builder.commands) return false;
      builder.commands+=cost; builder.polygons.push_back(polygon); return true;
    });
  } catch (...) { builder.stream.valid=false; }
}
inline void appendJoins(CGMutablePathRef path, const JoinBuilder& builder, size_t copies) {
  for (const auto& polygon:builder.polygons) for (size_t copy=0;copy<copies;++copy) {
    CGPathMoveToPoint(path,nullptr,polygon.points[0][0],polygon.points[0][1]);
    for (size_t i=1;i<polygon.count;++i) CGPathAddLineToPoint(path,nullptr,polygon.points[i][0],polygon.points[i][1]);
    CGPathCloseSubpath(path);
  }
}
struct GlyphState {
  CGContextRef context;
  explicit GlyphState(CGContextRef value):context(value) { CGContextSaveGState(context); }
  ~GlyphState() { CGContextRestoreGState(context); }
};
struct ShadingPaint {
  const UserRaycastMenuSVGGradient::Paint& paint;
  bool foreground;
};
inline void evaluateShading(void *info,const CGFloat *input,CGFloat *output) {
  const auto& source=*static_cast<const ShadingPaint *>(info);
  auto color=UserRaycastMenuSVGGradient::sample(source.paint,input[0]);
  // The glyph's global alpha also affects intrinsic palette colors. Remove
  // that one multiplier from its foreground brush so it is applied once.
  if (source.foreground) color[3]=source.paint.opacity>0 ? std::clamp(color[3]/source.paint.opacity,0.0,1.0) : 0;
  for (size_t i=0;i<4;++i) output[i]=color[i];
}
inline bool shade(CGContextRef context,CGColorSpaceRef space,const UserRaycastMenuSVGGradient::Paint& paint,bool foreground=false) {
  // Both the function evaluation and shading draw finish within this call.
  ShadingPaint source{paint,foreground};
  const CGFloat domain[]={0,1},range[]={0,1,0,1,0,1,0,1};
  const CGFunctionCallbacks callbacks={0,evaluateShading,nullptr};
  Owned<CGFunctionRef> function(CGFunctionCreate(&source,1,domain,4,range,&callbacks));
  if (!function.value) return false;
  const auto& v=paint.geometry;
  Owned<CGShadingRef> shading(paint.kind==UserRaycastMenuSVGGradient::Kind::Linear
    ? CGShadingCreateAxial(space,CGPointMake(v[0],v[1]),CGPointMake(v[2],v[3]),function.value,true,true)
    : CGShadingCreateRadial(space,CGPointMake(v[0],v[1]),0,CGPointMake(v[2],v[3]),v[4],function.value,true,true));
  if (!shading.value) return false;
  GlyphState state(context); CGContextConcatCTM(context,transform(paint.matrix));
  CGContextDrawShading(context,shading.value); return true;
}
inline void drawForegroundPattern(void *info,CGContextRef context) {
  CGContextSetInterpolationQuality(context,kCGInterpolationNone);
  CGContextDrawImage(context,CGRectMake(0,0,32,32),static_cast<CGImageRef>(info));
}
inline void releaseForegroundPattern(void *info) { CFRelease(info); }
inline bool glyphReady(const UserRaycastMenuSVGTextGlyph::Glyph& ink) {
    auto data=std::dynamic_pointer_cast<const UserRaycastMenuSVGTextNative::GlyphData>(ink.data);
    return UserRaycastMenuSVGTextGlyph::valid(ink) && data && data->font.value;
  }
inline bool drawGlyph(CGContextRef context,const UserRaycastMenuSVGTextGlyph::Glyph& ink,const UserRaycastMenuSVGGeometry::Matrix& matrix,
      const UserRaycastMenuSVGGradient::Paint& paint,double alpha,CGPatternRef foreground=nullptr,CGColorSpaceRef patternSpace=nullptr) {
    using UserRaycastMenuSVGGradient::Kind;
    if (!glyphReady(ink) || !std::isfinite(alpha) || alpha<0 || alpha>1 || paint.kind==Kind::None) return false;
    if (!alpha) return true;
    if (paint.kind!=Kind::Solid && (!foreground || !patternSpace)) return false;
    auto data=std::static_pointer_cast<const UserRaycastMenuSVGTextNative::GlyphData>(ink.data);
    const auto textMatrix=CGContextGetTextMatrix(context); const auto textPosition=CGContextGetTextPosition(context);
    {
      GlyphState state(context);
      // Keep placement in CoreText's positions, rather than a translated CTM:
      // bitmap glyphs can snap those two equivalent inputs differently.
      CGAffineTransform linear=CGAffineTransformMake(matrix[0],matrix[1],-matrix[2],-matrix[3],0,0);
      double determinant=linear.a*linear.d-linear.b*linear.c;
      if (!std::isfinite(determinant)) return false;
      if (!determinant) return true;
      CGPoint origin=CGPointMake(matrix[0]*ink.x+matrix[2]*ink.y+matrix[4],matrix[1]*ink.x+matrix[3]*ink.y+matrix[5]);
      origin=CGPointApplyAffineTransform(origin,CGAffineTransformInvert(linear));
      if (!UserRaycastMenuSVGGeometry::bounded(origin.x) || !UserRaycastMenuSVGGeometry::bounded(origin.y)) {
        // A near-singular linear map can magnify its inverse origin. Keep
        // the original translation instead; the affine placement is the same
        // and every value passed to CoreText stays in the shared bounds.
        linear.tx=matrix[4]; linear.ty=matrix[5]; origin=CGPointMake(ink.x,-ink.y);
        if (!UserRaycastMenuSVGGeometry::bounded(origin.x) || !UserRaycastMenuSVGGeometry::bounded(origin.y)
          || !UserRaycastMenuSVGGeometry::bounded(linear.tx) || !UserRaycastMenuSVGGeometry::bounded(linear.ty)) return false;
      }
      CGContextConcatCTM(context,linear);
      CGContextSetTextMatrix(context,CGAffineTransformIdentity); CGContextSetTextPosition(context,0,0);
      CGContextSetAlpha(context,alpha); CGContextSetTextDrawingMode(context,kCGTextFill);
      if (paint.kind==Kind::Solid) {
        const auto& color=paint.color.rgba;
        double foregroundAlpha=paint.opacity>0 ? std::clamp(color[3]/paint.opacity,0.0,1.0) : 0;
        CGContextSetRGBFillColor(context,color[0],color[1],color[2],foregroundAlpha);
      } else {
        const CGFloat patternAlpha=1;
        CGContextSetFillColorSpace(context,patternSpace);
        CGContextSetPatternPhase(context,CGSizeZero);
        CGContextSetFillPattern(context,foreground,&patternAlpha);
      }
      CTFontDrawGlyphs(data->font.value,&data->glyph,&origin,1,context);
    }
    CGContextSetTextMatrix(context,textMatrix); CGContextSetTextPosition(context,textPosition.x,textPosition.y);
    return true;
  }

template<class Draw> bool intersectCoverage(CGContextRef context, Draw draw);
struct MaskSink {
  CGContextRef context;
  bool glyphReady(const UserRaycastMenuSVGTextGlyph::Glyph& ink) const { return UserRaycastMenuSVGDraw::glyphReady(ink); }
  bool push(const std::optional<UserRaycastMenuSVGWalk::Clip>&, double) { CGContextSaveGState(context); return true; }
  void pop(bool) { CGContextRestoreGState(context); }
  bool empty() { CGContextClipToRect(context,CGRectZero); return true; }
  template<class Draw> bool intersect(Draw draw) { return intersectCoverage(context,draw); }
  bool silhouette(const UserRaycastMenuSVGPrimitives::Primitive& primitive,
                  const UserRaycastMenuSVGGeometry::Matrix& matrix, bool evenodd) {
    if (primitive.kind==UserRaycastMenuSVGPrimitives::Kind::Text) {
      Owned<CGColorSpaceRef> space(CGColorSpaceCreateWithName(kCGColorSpaceSRGB)); if (!space.value) return false;
      Owned<CGContextRef> color(CGBitmapContextCreate(nullptr,32,32,8,128,space.value,kCGImageAlphaPremultipliedLast|kCGBitmapByteOrder32Big));
      if (!color.value) return false;
      CGContextClearRect(color.value,CGRectMake(0,0,32,32));
      UserRaycastMenuSVGPrimitives::Primitive outlines; outlines.kind=UserRaycastMenuSVGPrimitives::Kind::Path; outlines.path=primitive.path;
      MaskSink vectors{color.value}; if (!vectors.silhouette(outlines,matrix,evenodd)) return false;
      const auto white=UserRaycastMenuSVGGradient::flat(UserRaycastMenuSVGPaint::Solid{false,{1,1,1,1}});
      for (const auto& glyph:primitive.glyphs) if (!drawGlyph(color.value,glyph,matrix,white,1)) return false;
      Owned<CGColorSpaceRef> gray(CGColorSpaceCreateDeviceGray()); if (!gray.value) return false;
      Owned<CGContextRef> alpha(CGBitmapContextCreate(nullptr,32,32,8,32,gray.value,kCGImageAlphaNone));
      if (!alpha.value || CGBitmapContextGetBytesPerRow(color.value)!=128 || CGBitmapContextGetBytesPerRow(alpha.value)!=32) return false;
      const auto *rgba=static_cast<const uint8_t *>(CGBitmapContextGetData(color.value));
      auto *samples=static_cast<uint8_t *>(CGBitmapContextGetData(alpha.value));
      if (!rgba || !samples) return false;
      for (size_t i=0;i<1024;++i) samples[i]=rgba[4*i+3];
      Owned<CGImageRef> coverage(CGBitmapContextCreateImage(alpha.value)); if (!coverage.value) return false;
      GlyphState state(context);
      CGContextClipToMask(context,CGRectMake(0,0,32,32),coverage.value);
      CGContextSetGrayFillColor(context,1,1); CGContextFillRect(context,CGRectMake(0,0,32,32));
      return true;
    }
    Owned<CGMutablePathRef> shape(path(primitive)); if (!shape.value) return false;
    CGContextSaveGState(context);
    CGContextConcatCTM(context,transform(matrix));
    CGContextSetGrayFillColor(context,1,1);
    CGContextBeginPath(context); CGContextAddPath(context,shape.value);
    CGContextDrawPath(context,evenodd ? kCGPathEOFill : kCGPathFill);
    CGContextRestoreGState(context); return true;
  }
};
template<class Draw> bool intersectCoverage(CGContextRef context, Draw draw) {
  // ClipToMask requires a monochrome image without alpha. For an ordinary
  // grayscale image black hides and white preserves coverage (CGImageMask
  // instead uses inverse samples). Every context uses the same32px device
  // basis; the silhouette walk has already mapped all SVG coordinates there.
  Owned<CGColorSpaceRef> gray(CGColorSpaceCreateDeviceGray()); if (!gray.value) return false;
  Owned<CGContextRef> mask(CGBitmapContextCreate(nullptr,32,32,8,32,gray.value,kCGImageAlphaNone));
  if (!mask.value) return false;
  CGContextSetGrayFillColor(mask.value,0,1); CGContextFillRect(mask.value,CGRectMake(0,0,32,32));
  MaskSink sink{mask.value}; if (!draw(sink)) return false;
  Owned<CGImageRef> coverage(CGBitmapContextCreateImage(mask.value)); if (!coverage.value) return false;
  CGContextClipToMask(context,CGRectMake(0,0,32,32),coverage.value); return true;
}
struct Sink {
  CGContextRef context;
  CGColorSpaceRef space;
  NSMutableDictionary<NSString *, NSBitmapImageRep *> *images=[NSMutableDictionary dictionary];
  struct State {
    CGContextRef context;
    explicit State(CGContextRef value): context(value) { CGContextSaveGState(context); }
    ~State() { CGContextRestoreGState(context); }
  };
  bool glyphReady(const UserRaycastMenuSVGTextGlyph::Glyph& ink) const { return UserRaycastMenuSVGDraw::glyphReady(ink); }
  bool glyph(const UserRaycastMenuSVGTextGlyph::Glyph& ink,const UserRaycastMenuSVGGeometry::Matrix& matrix,
      const UserRaycastMenuSVGGradient::Paint& paint,double alpha) {
    if (paint.kind==UserRaycastMenuSVGGradient::Kind::Solid || !alpha) return drawGlyph(context,ink,matrix,paint,alpha);
    // The walker reserved this fixed surface before admitting any text paint.
    // Quartz pattern space maps to base user space independently of the CTM:
    // the device tile stays aligned while the font uses its own flipped CTM.
    Owned<CGContextRef> tile(CGBitmapContextCreate(nullptr,32,32,8,128,space,kCGImageAlphaPremultipliedLast|kCGBitmapByteOrder32Big));
    if (!tile.value) return false;
    CGContextClearRect(tile.value,CGRectMake(0,0,32,32));
    CGContextConcatCTM(tile.value,transform(matrix));
    if (!UserRaycastMenuSVGDraw::shade(tile.value,space,paint,true)) return false;
    Owned<CGImageRef> image(CGBitmapContextCreateImage(tile.value)); if (!image.value) return false;
    Owned<CGColorSpaceRef> patternSpace(CGColorSpaceCreatePattern(nullptr)); if (!patternSpace.value) return false;
    const CGPatternCallbacks callbacks={0,drawForegroundPattern,releaseForegroundPattern};
    Owned<CGPatternRef> pattern(CGPatternCreate(image.value,CGRectMake(0,0,32,32),CGAffineTransformIdentity,32,32,
      kCGPatternTilingConstantSpacingMinimalDistortion,true,&callbacks));
    if (!pattern.value) return false;
    image.value=nullptr; // The pattern's release callback now owns the image.
    return drawGlyph(context,ink,matrix,paint,alpha,pattern.value,patternSpace.value);
  }
  bool empty() { CGContextClipToRect(context,CGRectZero); return true; }
  template<class Draw> bool intersect(Draw draw) { return intersectCoverage(context,draw); }
  template<class Mask, class Target> bool masked(Mask mask, Target target) {
    // Both child sinks keep the device basis and share the one decoded-image
    // cache. The walker charged these three fixed surfaces before this call.
    Owned<CGContextRef> color(CGBitmapContextCreate(nullptr,32,32,8,128,space,kCGImageAlphaPremultipliedLast|kCGBitmapByteOrder32Big));
    if (!color.value) return false;
    CGContextClearRect(color.value,CGRectMake(0,0,32,32));
    Sink coverageSink{color.value,space,images}; if (!mask(coverageSink)) return false;
    Owned<CGColorSpaceRef> gray(CGColorSpaceCreateDeviceGray()); if (!gray.value) return false;
    Owned<CGContextRef> monochrome(CGBitmapContextCreate(nullptr,32,32,8,32,gray.value,kCGImageAlphaNone));
    if (!monochrome.value) return false;
    const auto *rgba=static_cast<const uint8_t *>(CGBitmapContextGetData(color.value));
    auto *samples=static_cast<uint8_t *>(CGBitmapContextGetData(monochrome.value));
    if (!rgba || !samples || CGBitmapContextGetBytesPerRow(color.value)!=128 || CGBitmapContextGetBytesPerRow(monochrome.value)!=32) return false;
    for (size_t i=0;i<1024;++i) {
      auto value=UserRaycastMenuSVGMask::luminance({rgba[4*i],rgba[4*i+1],rgba[4*i+2],rgba[4*i+3]});
      if (!value) return false;
      samples[i]=*value;
    }
    // Snapshots retain their CoreGraphics-owned storage. No provider refers
    // to a temporary stack/vector after this synchronous operation returns.
    Owned<CGImageRef> coverage(CGBitmapContextCreateImage(monochrome.value)); if (!coverage.value) return false;
    Owned<CGContextRef> isolated(CGBitmapContextCreate(nullptr,32,32,8,128,space,kCGImageAlphaPremultipliedLast|kCGBitmapByteOrder32Big));
    if (!isolated.value) return false;
    CGContextClearRect(isolated.value,CGRectMake(0,0,32,32));
    Sink targetSink{isolated.value,space,images}; if (!target(targetSink)) return false;
    Owned<CGImageRef> image(CGBitmapContextCreateImage(isolated.value)); if (!image.value) return false;
    State state(context);
    CGContextClipToMask(context,CGRectMake(0,0,32,32),coverage.value);
    CGContextDrawImage(context,CGRectMake(0,0,32,32),image.value);
    return true;
  }
  bool push(const std::optional<UserRaycastMenuSVGWalk::Clip>& clip, double opacity) {
    CGContextSaveGState(context);
    if (clip) {
      Owned<CGMutablePathRef> boundary(CGPathCreateMutable());
      if (!boundary.value) { CGContextRestoreGState(context); return false; }
      auto matrix = transform(clip->matrix);
      const auto& box = clip->box;
      CGPathAddRect(boundary.value, &matrix, CGRectMake(box.x, box.y, box.width, box.height));
      CGContextBeginPath(context); CGContextAddPath(context, boundary.value); CGContextClip(context);
    }
    if (opacity < 1) {
      // Quartz resets alpha inside the layer and applies this alpha once when
      // compositing it. Overlapping child shapes keep their group opacity.
      CGContextSetAlpha(context, opacity);
      CGContextBeginTransparencyLayerWithRect(context, CGRectMake(0, 0, 32, 32), nullptr);
    }
    return true;
  }
  void pop(bool layer) {
    if (layer) CGContextEndTransparencyLayer(context);
    CGContextRestoreGState(context);
  }
  bool image(const UserRaycastMenuSVGImage::Placement& placement,
             const UserRaycastMenuSVGGeometry::Matrix& matrix, NSString *source) {
    if (placement.empty) return true;
    if (!placement.raster) return false;
    const auto& raster=*placement.raster;
    NSBitmapImageRep *rep=images[source];
    if (!rep) {
      NSDictionary *types=@{@"image/png":@"public.png",@"image/jpeg":@"public.jpeg",@"image/gif":@"com.compuserve.gif",@"image/webp":@"org.webmproject.webp"};
      NSString *mime=nil;
      for (NSString *type in types) if ([source hasPrefix:[NSString stringWithFormat:@"data:%@;base64,",type]]) { mime=type; break; }
      // Match the existing menu decoder policy: use only a built-in direct
      // representation, never a user-installed image filter service.
      if (!mime || ![NSBitmapImageRep.imageUnfilteredTypes containsObject:types[mime]]) return false;
      NSData *bytes=[NSData dataWithBytes:raster.bytes.data() length:raster.bytes.size()];
      rep=[[NSBitmapImageRep alloc] initWithData:bytes];
      if (!rep || rep.pixelsWide!=NSInteger(raster.width) || rep.pixelsHigh!=NSInteger(raster.height)) return false;
      NSNumber *frames=[rep valueForProperty:NSImageFrameCount];
      if (frames && (![frames isKindOfClass:NSNumber.class] || frames.doubleValue<1 || frames.doubleValue>raster.frames
        || frames.doubleValue!=frames.unsignedIntegerValue)) return false;
      if (frames) [rep setProperty:NSImageCurrentFrame withValue:@0];
      images[source]=rep;
    }
    CGImageRef bitmap=rep.CGImage;
    if (!bitmap || CGImageGetWidth(bitmap)!=raster.width || CGImageGetHeight(bitmap)!=raster.height) return false;
    State state(context); CGContextConcatCTM(context,transform(matrix));
    const auto& b=placement.box;
    CGContextBeginPath(context); CGContextClipToRect(context,CGRectMake(b.x,b.y,b.width,b.height));
    CGContextConcatCTM(context,transform(placement.matrix));
    CGContextDrawImage(context,CGRectMake(0,0,raster.width,raster.height),bitmap);
    return true;
  }
  bool shade(const UserRaycastMenuSVGGradient::Paint& paint) {
    return UserRaycastMenuSVGDraw::shade(context,space,paint);
  }
  bool fillPath(CGPathRef path, const UserRaycastMenuSVGGradient::Paint& paint, bool evenodd,
                const UserRaycastMenuSVGGeometry::Matrix *paintPrefix=nullptr) {
    using UserRaycastMenuSVGGradient::Kind;
    if (paint.kind==Kind::None) return true;
    State state(context); CGContextBeginPath(context); CGContextAddPath(context,path);
    if (paint.kind==Kind::Solid) {
      const auto& c=paint.color.rgba; CGContextSetRGBFillColor(context,c[0],c[1],c[2],c[3]);
      CGContextDrawPath(context,evenodd ? kCGPathEOFill : kCGPathFill); return true;
    }
    if (evenodd) CGContextEOClip(context); else CGContextClip(context);
    // The clip is already in outline coordinates. The gradient still uses
    // the original shape's user space; apply H before its own paint matrix.
    if (paintPrefix) CGContextConcatCTM(context,transform(*paintPrefix));
    return shade(paint);
  }
  bool paint(const UserRaycastMenuSVGPrimitives::Primitive& primitive,
             const UserRaycastMenuSVGGeometry::Matrix& matrix,
             const UserRaycastMenuSVGGradient::Paint& fill,
             const UserRaycastMenuSVGGradient::Paint& stroke,
             const UserRaycastMenuSVGPaint::Stroke& metrics, bool evenodd, UserRaycastMenuSVGWalk::Budget& budget) {
    using UserRaycastMenuSVGGradient::Kind;
    Owned<CGMutablePathRef> shape(path(primitive)); if (!shape.value) return false;
    {
      State filled(context); CGContextConcatCTM(context,transform(matrix));
      if (!fillPath(shape.value,fill,evenodd)) return false;
    }
    if (stroke.kind==Kind::None || !metrics.width || (metrics.pointStroke && metrics.capDots.empty())) return true;
    if (metrics.pointStroke) {
      // All caps use one consistently wound outline and one fill, so overlap
      // does not apply stroke opacity more than once. The walker reserved all
      // outline work and admitted every center before entering this sink.
      Owned<CGMutablePathRef> outline(CGPathCreateMutable()); if (!outline.value) return false;
      appendCaps(outline.value,metrics,1);
      State state(context); CGContextConcatCTM(context,transform(metrics.space.output));
      return fillPath(outline.value,stroke,false,metrics.nonScaling ? &metrics.space.path : nullptr);
    }
    auto center=primitive; if (metrics.centerPath) center.path=metrics.centerPath;
    Owned<CGMutablePathRef> filtered(metrics.centerPath ? path(center) : nullptr);
    if (metrics.centerPath && !filtered.value) return false;
    CGPathRef input=filtered.value ?: shape.value;
    auto host=transform(metrics.space.path);
    Owned<CGPathRef> projected(metrics.nonScaling ? CGPathCreateCopyByTransformingPath(input,&host) : nullptr);
    if (metrics.nonScaling && !projected.value) return false;
    CGPathRef stroked=metrics.nonScaling ? projected.value : input;
    if (metrics.join==4) {
      Owned<CGPathRef> dashed(metrics.dashes.empty() ? nullptr : CGPathCreateCopyByDashingPath(stroked,nullptr,metrics.phase,metrics.dashes.data(),metrics.dashes.size()));
      if (!metrics.dashes.empty() && !dashed.value) return false;
      Owned<CGImageRef> coverage(copyArcsCoverage(dashed.value ?: stroked,metrics,budget));
      if (!coverage.value) return false;
      State state(context);
      // Coverage is already mapped to the32px device basis. Clip before any
      // stroke/paint transform, then apply stroke opacity once to the union.
      CGContextClipToMask(context,CGRectMake(0,0,32,32),coverage.value);
      if (stroke.kind==Kind::Solid) {
        const auto& s=stroke.color.rgba; CGContextSetRGBFillColor(context,s[0],s[1],s[2],s[3]);
        CGContextFillRect(context,CGRectMake(0,0,32,32)); return true;
      }
      CGContextConcatCTM(context,transform(metrics.space.output));
      if (metrics.nonScaling) CGContextConcatCTM(context,transform(metrics.space.path));
      return shade(stroke);
    }
    State state(context); CGContextConcatCTM(context,transform(metrics.space.output));
    CGContextSetLineWidth(context, metrics.width);
    const CGLineCap caps[] = {kCGLineCapButt, kCGLineCapRound, kCGLineCapSquare};
    const CGLineJoin joins[] = {kCGLineJoinMiter, kCGLineJoinRound, kCGLineJoinBevel};
    CGLineJoin join=metrics.join==3 ? kCGLineJoinBevel : joins[metrics.join];
    CGContextSetLineCap(context, caps[metrics.cap]); CGContextSetLineJoin(context, join);
    CGContextSetMiterLimit(context, metrics.miter);
    if (stroke.kind==Kind::Solid && metrics.capDots.empty() && metrics.join!=3) {
      const auto& s=stroke.color.rgba; CGContextSetRGBStrokeColor(context,s[0],s[1],s[2],s[3]);
      CGContextSetLineDash(context,metrics.phase,metrics.dashes.data(),metrics.dashes.size());
      CGContextBeginPath(context); CGContextAddPath(context,stroked); CGContextStrokePath(context); return true;
    }
    // Walker bounded dash expansion and projected outline reach before any
    // native path copy. Work is cumulative across all instances in the image.
    Owned<CGPathRef> dashed(metrics.dashes.empty() ? nullptr : CGPathCreateCopyByDashingPath(stroked,nullptr,metrics.phase,metrics.dashes.data(),metrics.dashes.size()));
    if (!metrics.dashes.empty() && !dashed.value) return false;
    JoinBuilder corners{metrics,budget};
    if (metrics.join==3) {
      // Preserve every returned Move/Close boundary. Native dash topology,
      // especially zero gaps and closed seams, still needs native acceptance.
      CGPathApply(dashed.value ?: stroked,&corners,collectJoins);
      if (!corners.stream.valid) return false;
    }
    Owned<CGPathRef> outline(CGPathCreateCopyByStrokingPath(dashed.value ?: stroked,nullptr,metrics.width,caps[metrics.cap],join,metrics.miter));
    if (!outline.value) return false;
    if (!metrics.capDots.empty() || !corners.polygons.empty()) {
      // Native outline generation/iteration is opaque, like the existing
      // stroke expansion. Apply has no early stop: overflow latches without
      // storing elements, and rejects before any extra copy/cap growth.
      OutlineCounter count{budget,metrics.space.output};
      if (!count.outline.valid) return false;
      CGPathApply(outline.value,&count,countOutline);
      if (!count.outline.valid) return false;
      size_t cost=metrics.cap==1 ? 6 : 10,supplements=corners.commands;
      if (metrics.capDots.size()>(32768-supplements)/cost) return false;
      supplements+=metrics.capDots.size()*cost;
      auto plan=UserRaycastMenuSVGStrokeUnion::prepareCommands(count.outline,supplements,
        [&](size_t commands) { return budget.shape(commands); });
      if (!plan) return false;
      Owned<CGMutablePathRef> combined(CGPathCreateMutable()); if (!combined.value) return false;
      CGPathAddPath(combined.value,nullptr,outline.value); appendJoins(combined.value,corners,plan->copies);
      // Ellipses are clockwise; explicit square vertices share that direction
      // with the normalized join polygons in this special-join union.
      appendCaps(combined.value,metrics,plan->copies,metrics.join==3);
      return fillPath(combined.value,stroke,false,metrics.nonScaling ? &metrics.space.path : nullptr);
    }
    return fillPath(outline.value,stroke,false,metrics.nonScaling ? &metrics.space.path : nullptr);
  }
};
inline NSImage *render(NSString *source) {
  try {
  @try {
    auto model = UserRaycastMenuSVG::readArtwork(source); if (!model) return nil;
    // The independently recounted model budgets have passed before any pixel
    // buffer or native path is allocated. The walk also charges derived work.
    Owned<CGColorSpaceRef> space(CGColorSpaceCreateWithName(kCGColorSpaceSRGB)); if (!space.value) return nil;
    Owned<CGContextRef> context(CGBitmapContextCreate(nullptr, 32, 32, 8, 128, space.value, kCGImageAlphaPremultipliedLast | kCGBitmapByteOrder32Big));
    if (!context.value) return nil;
    CGContextClearRect(context.value, CGRectMake(0, 0, 32, 32));
    Sink sink{context.value,space.value};
    auto fonts=UserRaycastMenuSVGTextNative::services();
    if (!UserRaycastMenuSVGWalk::walk(*model, sink,fonts.metrics,fonts.text)) return nil;
    Owned<CGImageRef> image(CGBitmapContextCreateImage(context.value)); if (!image.value) return nil;
    return [[NSImage alloc] initWithCGImage:image.value size:NSMakeSize(16, 16)];
  } @catch (NSException *) { return nil; }
  } catch (...) { return nil; }
}
}
