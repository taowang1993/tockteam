#pragma once
#include "user-raycast-menu-svg.h"
#include "user-raycast-menu-svg-geometry.h"
#include "user-raycast-menu-svg-stroke-space.h"
#include <array>

namespace UserRaycastMenuSVGPaint {
struct Solid { bool none; std::array<double,4> rgba; };
struct Stroke {
  double width, phase, miter; unsigned cap, join; std::vector<double> dashes;
  bool nonScaling=false;
  UserRaycastMenuSVGStrokeSpace::Space space{};
  std::vector<std::array<double,2>> capDots{};
  bool pointStroke=false;
  NSArray *centerPath=nil;
};
// Compare resolved input metrics before the walker derives space and coverage.
inline bool sameMetrics(const Stroke& a,const Stroke& b) {
  return a.width==b.width && a.phase==b.phase && a.miter==b.miter && a.cap==b.cap && a.join==b.join
    && a.dashes==b.dashes && a.nonScaling==b.nonScaling;
}
inline std::optional<Solid> solid(id value, NSString *currentColor, double opacity) {
  if (!std::isfinite(opacity) || opacity < 0 || opacity > 1) return {};
  if ([value isKindOfClass:NSDictionary.class]) {
    if (!UserRaycastMenuSVG::fields(value,@[@"ref",@"fallback"]) || !UserRaycastMenuSVG::integer(value[@"ref"],-1,1e9) || [value[@"ref"] integerValue] >= 0) return {};
    value = value[@"fallback"] == NSNull.null ? @"none" : value[@"fallback"];
  }
  if ([value isEqual:@"currentColor"]) value = currentColor;
  if ([value isEqual:@"none"]) return Solid{true,{0,0,0,0}};
  if (!UserRaycastMenuSVG::solid(value,false) || ![value hasPrefix:@"#"]) return {};
  auto nibble = [](unichar c) -> unsigned { return c <= '9' ? c - '0' : c - 'a' + 10; };
  Solid result{false,{}};
  for(NSUInteger i=0;i<4;i++) result.rgba[i]=(nibble([value characterAtIndex:1+i*2])*16+nibble([value characterAtIndex:2+i*2]))/255.0;
  result.rgba[3]*=opacity;
  return result;
}
// Standard cap/join numbers map explicitly to public CG constants in the
// consumer. Clipped miters and curvature arcs use adapter supplements.
// Metrics stay in the nearest viewport's units; the consumer chooses the space.
inline std::optional<Stroke> stroke(NSDictionary *style, double width, double height, double em, double ex, bool hasJoins=true) {
  using namespace UserRaycastMenuSVGGeometry;
  if (!bounded(width)||!bounded(height)||width<=0||height<=0||width>4096||height>4096||width*height>8*1024*1024
    ||!bounded(em)||!bounded(ex)||em<0||ex<0||!UserRaycastMenuSVG::one(style[@"vector-effect"],@[@"none",@"non-scaling-stroke"])) return {};
  const double basis=std::hypot(width,height)/std::sqrt(2.0);
  auto metric=[&](id value,bool nonnegative) -> std::optional<double> {
    if (!UserRaycastMenuSVG::length(value,nonnegative)) return {};
    return length([value[0] doubleValue],[value[1] UTF8String],basis,em,ex);
  };
  auto size=metric(style[@"stroke-width"],true), phase=metric(style[@"stroke-dashoffset"],false);
  if (!size||!phase||!UserRaycastMenuSVG::number(style[@"stroke-miterlimit"],1)) return {};
  NSArray *caps=@[@"butt",@"round",@"square"], *joins=@[@"miter",@"round",@"bevel"];
  NSUInteger cap=[caps indexOfObject:style[@"stroke-linecap"]], join=[joins indexOfObject:style[@"stroke-linejoin"]];
  // Lines, absent strokes and zero widths have no stroked junction. Keep only
  // the admitted special values inert; all other metrics still validate.
  if (join==NSNotFound && (!hasJoins || !*size) && UserRaycastMenuSVG::one(style[@"stroke-linejoin"],@[@"miter-clip",@"arcs"])) join=0;
  if (join==NSNotFound && [style[@"stroke-linejoin"] isEqual:@"miter-clip"]) join=3;
  if (join==NSNotFound && [style[@"stroke-linejoin"] isEqual:@"arcs"]) join=4;
  if (cap==NSNotFound||join==NSNotFound||!UserRaycastMenuSVG::array(style[@"stroke-dasharray"],512)||[style[@"stroke-dasharray"] count]%2) return {};
  Stroke result{*size,*phase,[style[@"stroke-miterlimit"] doubleValue],unsigned(cap),unsigned(join),{}};
  result.nonScaling=[style[@"vector-effect"] isEqual:@"non-scaling-stroke"];
  double total=0;
  for(id raw in style[@"stroke-dasharray"]) {
    auto dash=metric(raw,true);if(!dash||!bounded(total+*dash))return {};
    result.dashes.push_back(*dash);total+=*dash;
  }
  if(total==0)result.dashes.clear();
  return result;
}
}
