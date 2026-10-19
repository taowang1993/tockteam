#pragma once
#include "user-raycast-menu-svg-gradient.h"

namespace UserRaycastMenuSVGClip {
using UserRaycastMenuSVGGeometry::Matrix;
using UserRaycastMenuSVGGeometry::Box;
enum class Kind { None, Empty, Resource };
struct Region {
  Kind kind=Kind::None;
  NSUInteger index=0;
  Matrix matrix{1,0,0,1,0,0};
  double width=0,height=0;
  NSDictionary *style=nil;
  UserRaycastMenuSVGGradient::Scope *scope=nullptr;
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
  if ([value[@"ref"] integerValue]<0) return Region{};
  NSUInteger index=[value[@"ref"] unsignedIntegerValue]; NSDictionary *node=resources.nodes[index];
  if (![node[@"kind"] isEqual:@"clipPath"] || !resources.charge(1)) return {};
  bool object=[node[@"units"] isEqual:@"objectBoundingBox"];
  // SVG2 ignores an object-bounding-box effect when either extent is zero.
  if (object && (!box.width || !box.height)) return Region{};
  Matrix additional{1,0,0,1,0,0};
  if (node[@"transform"]) for (NSUInteger i=0;i<6;++i) additional[i]=[node[@"transform"][i] doubleValue];
  auto matrix=multiply(object ? Matrix{box.width,0,0,box.height,box.x,box.y} : Matrix{1,0,0,1,0,0},additional);
  if (!matrix) return {};
  if ((*matrix)[0]*(*matrix)[3]-(*matrix)[1]*(*matrix)[2]==0) { Region empty; empty.kind=Kind::Empty; return empty; }
  scope=resources.scopeAt(index,scope);
  NSDictionary *style=resources.styleAt(index,scope,0,UserRaycastMenuSVGPrimitives::Purpose::Geometry); if (!style) return {};
  Region result; result.kind=Kind::Resource; result.index=index; result.matrix=*matrix;
  // clipPath changes coordinates but creates no viewport. Child percentages
  // retain the nearest SVG viewport even in object-bounding-box units.
  result.width=width; result.height=height; result.style=style; result.scope=scope;
  return result;
}
}
