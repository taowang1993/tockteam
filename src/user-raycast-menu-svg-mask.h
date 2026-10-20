#pragma once
#include "user-raycast-menu-svg-gradient.h"
#include "user-raycast-menu-svg-layout.h"
#include <cstdint>

namespace UserRaycastMenuSVGMask {
using UserRaycastMenuSVGGeometry::Matrix;
using UserRaycastMenuSVGGeometry::Box;
enum class Kind { None, Empty, Resource };
struct Region {
  Kind kind=Kind::None;
  NSUInteger index=0;
  Matrix content{1,0,0,1,0,0};
  std::optional<UserRaycastMenuSVGLayout::Clip> area;
  double width=0,height=0;
  NSDictionary *style=nil;
  UserRaycastMenuSVGGradient::Scope *scope=nullptr;
  std::optional<double> ex={};
};
inline std::optional<Region> resolve(UserRaycastMenuSVGGradient::Resources& resources, id value, const Box& box, double width, double height,
                                     UserRaycastMenuSVGGradient::Scope *scope=nullptr) {
  using namespace UserRaycastMenuSVGGeometry;
  if (!UserRaycastMenuSVGPrimitives::detail::finiteViewport(width,height)
    || !bounded(box.x) || !bounded(box.y) || !bounded(box.width) || !bounded(box.height)
    || box.width<0 || box.height<0 || !bounded(box.x+box.width) || !bounded(box.y+box.height)) return {};
  if ([value isEqual:@"none"]) return Region{};
  if (!UserRaycastMenuSVG::fields(value,@[@"ref"])
    || !UserRaycastMenuSVG::integer(value[@"ref"],-1,double(resources.nodes.count)-1)) return {};
  if ([value[@"ref"] integerValue]<0) { Region empty; empty.kind=Kind::Empty; return empty; }
  NSUInteger index=[value[@"ref"] unsignedIntegerValue]; NSDictionary *node=resources.nodes[index];
  if (![node[@"kind"] isEqual:@"mask"] || !resources.charge(1)) return {};
  bool object=[node[@"units"] isEqual:@"objectBoundingBox"], contentObject=[node[@"contentUnits"] isEqual:@"objectBoundingBox"];
  if ((object || contentObject) && (!box.width || !box.height)) return Region{};
  scope=resources.scopeAt(index,scope);
  auto context=resources.contextAt(index,scope); if (!context) return {};
  NSDictionary *style=context->style;
  Region result; result.kind=Kind::Resource; result.index=index; result.width=width; result.height=height;
  result.style=style; result.scope=scope; result.ex=context->ex;
  const Matrix objectMatrix{box.width,0,0,box.height,box.x,box.y};
  result.content=contentObject ? objectMatrix : Matrix{1,0,0,1,0,0};
  // A mask creates no SVG viewport. Region percentages use its units, while
  // child percentages keep the caller viewport. Unlike clipPath, a mask root
  // is not a transformable element; its admitted transform has no effect.
  if ([node[@"lengths"] count]) {
    double w=object ? 1 : width,h=object ? 1 : height,em=[style[@"font-size"][0] doubleValue];
    Box area{}; bool present=false;
    auto metric=[&](NSString *key,double basis,double fallback,double& output,bool nonnegative=false) {
      return UserRaycastMenuSVGPrimitives::detail::axisLength(node,key,basis,em,context->ex.value_or(0),fallback,output,present,nonnegative);
    };
    if (!metric(@"x",w,-w*.1,area.x) || !metric(@"y",h,-h*.1,area.y)
      || !metric(@"width",w,w*1.2,area.width,true) || !metric(@"height",h,h*1.2,area.height,true)) return {};
    if (!area.width || !area.height) { Region empty; empty.kind=Kind::Empty; return empty; }
    result.area=UserRaycastMenuSVGLayout::Clip{area,object ? objectMatrix : Matrix{1,0,0,1,0,0}};
    if (!UserRaycastMenuSVGLayout::boundary(*result.area)) return {};
  }
  return result;
}
inline std::optional<uint8_t> luminance(const std::array<uint8_t,4>& rgba) {
  if (rgba[0]>rgba[3] || rgba[1]>rgba[3] || rgba[2]>rgba[3]) return {};
  // Default sRGB luminance times alpha equals the same weighted sum of the
  // premultiplied channels. Integer coefficients sum to10000; round only once.
  return uint8_t((2126u*rgba[0]+7152u*rgba[1]+722u*rgba[2]+5000u)/10000u);
}
}
