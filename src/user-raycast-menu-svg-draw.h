#pragma once
#import <AppKit/AppKit.h>
#import <CoreGraphics/CoreGraphics.h>
#include "user-raycast-menu-svg-walk.h"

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
struct Sink {
  CGContextRef context;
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
  bool paint(const UserRaycastMenuSVGPrimitives::Primitive& primitive,
             const UserRaycastMenuSVGGeometry::Matrix& matrix,
             const UserRaycastMenuSVGPaint::Solid& fill,
             const UserRaycastMenuSVGPaint::Solid& stroke,
             const UserRaycastMenuSVGPaint::Stroke& metrics, bool evenodd) {
    Owned<CGMutablePathRef> shape(path(primitive)); if (!shape.value) return false;
    CGContextSaveGState(context);
    CGContextConcatCTM(context, transform(matrix));
    const auto& f = fill.rgba; const auto& s = stroke.rgba;
    CGContextSetRGBFillColor(context, f[0], f[1], f[2], f[3]);
    CGContextSetRGBStrokeColor(context, s[0], s[1], s[2], s[3]);
    CGContextSetLineWidth(context, metrics.width);
    const CGLineCap caps[] = {kCGLineCapButt, kCGLineCapRound, kCGLineCapSquare};
    const CGLineJoin joins[] = {kCGLineJoinMiter, kCGLineJoinRound, kCGLineJoinBevel};
    CGContextSetLineCap(context, caps[metrics.cap]); CGContextSetLineJoin(context, joins[metrics.join]);
    CGContextSetMiterLimit(context, metrics.miter);
    CGContextSetLineDash(context, metrics.phase, metrics.dashes.data(), metrics.dashes.size());
    bool paintFill = !fill.none, paintStroke = !stroke.none && metrics.width > 0;
    // The current path is not part of Quartz's saved graphics state.
    CGContextBeginPath(context); CGContextAddPath(context, shape.value);
    if (paintFill && paintStroke) CGContextDrawPath(context, evenodd ? kCGPathEOFillStroke : kCGPathFillStroke);
    else if (paintFill) CGContextDrawPath(context, evenodd ? kCGPathEOFill : kCGPathFill);
    else if (paintStroke) CGContextDrawPath(context, kCGPathStroke);
    else CGContextBeginPath(context);
    CGContextRestoreGState(context);
    return true;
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
    Sink sink{context.value}; if (!UserRaycastMenuSVGWalk::walk(*model, sink)) return nil;
    Owned<CGImageRef> image(CGBitmapContextCreateImage(context.value)); if (!image.value) return nil;
    return [[NSImage alloc] initWithCGImage:image.value size:NSMakeSize(16, 16)];
  } @catch (NSException *) { return nil; }
  } catch (...) { return nil; }
}
}
