#pragma once
#include "user-raycast-menu-svg-paint.h"
#include "user-raycast-menu-svg-style.h"
#include "user-raycast-menu-svg-primitives.h"

namespace UserRaycastMenuSVGGradient {
using UserRaycastMenuSVGGeometry::Matrix;
using UserRaycastMenuSVGGeometry::Box;
enum class Kind { None, Solid, Linear, Radial };
struct Stop { double offset; std::array<double,4> rgba; };
struct Paint {
  Kind kind=Kind::None;
  UserRaycastMenuSVGPaint::Solid color{true,{0,0,0,0}};
  Matrix matrix{1,0,0,1,0,0};
  std::array<double,5> geometry{};
  std::vector<Stop> stops;
};
struct Resources {
  NSArray *nodes;
  std::array<NSInteger,512> parents{};
  NSMutableArray *computed;
  explicit Resources(const UserRaycastMenuSVG::Model& model) : nodes(model.value[@"nodes"]), computed([NSMutableArray arrayWithCapacity:nodes.count]) {
    parents.fill(-1);
    for (NSUInteger i=0;i<nodes.count;++i) {
      [computed addObject:NSNull.null];
      for (id child in nodes[i][@"children"]) if ([child isKindOfClass:NSNumber.class]) parents[[child unsignedIntegerValue]]=NSInteger(i);
    }
  }
  NSDictionary *styleAt(NSUInteger index, size_t depth=0) {
    if (index>=nodes.count || depth>32) return nil;
    if (computed[index]!=NSNull.null) return computed[index];
    NSDictionary *parent=parents[index]<0 ? UserRaycastMenuSVGStyle::initial() : styleAt(NSUInteger(parents[index]),depth+1);
    if (!parent) return nil;
    NSDictionary *node=nodes[index], *cascaded=UserRaycastMenuSVGStyle::cascade(node[@"style"] ?: @{},parent);
    if (UserRaycastMenuSVGStyle::needsFontQuery(node,cascaded)) return nil;
    auto style=UserRaycastMenuSVGStyle::compute(cascaded,[parent[@"font-size"][0] doubleValue],0,[parent[@"font-weight"] doubleValue],0);
    if (!style) return nil;
    computed[index]=*style; return *style;
  }
};
inline Paint flat(const UserRaycastMenuSVGPaint::Solid& color) {
  Paint result; result.kind=color.none ? Kind::None : Kind::Solid; result.color=color; return result;
}
inline bool mappedPoint(const Matrix& matrix, double x, double y) {
  using UserRaycastMenuSVGGeometry::bounded;
  return bounded(x) && bounded(y) && bounded(matrix[0]*x+matrix[2]*y+matrix[4]) && bounded(matrix[1]*x+matrix[3]*y+matrix[5]);
}
inline std::optional<Paint> resolve(Resources& resources, id value, NSString *currentColor, double opacity,
                                    const Box& box, double width, double height) {
  using namespace UserRaycastMenuSVGGeometry;
  if (!viewport({},width,height) || !bounded(opacity) || opacity<0 || opacity>1
    || !bounded(box.x) || !bounded(box.y) || !bounded(box.width) || !bounded(box.height) || box.width<0 || box.height<0
    || !bounded(box.x+box.width) || !bounded(box.y+box.height)) return {};
  if (![value isKindOfClass:NSDictionary.class] || [value[@"ref"] integerValue]<0) {
    auto color=UserRaycastMenuSVGPaint::solid(value,currentColor,opacity);
    return color ? std::optional<Paint>(flat(*color)) : std::nullopt;
  }
  if (!UserRaycastMenuSVG::fields(value,@[@"ref",@"fallback"])
    || !UserRaycastMenuSVG::integer(value[@"ref"],0,double(resources.nodes.count)-1)) return {};
  NSUInteger reference=[value[@"ref"] unsignedIntegerValue]; NSDictionary *node=resources.nodes[reference];
  bool radial=[node[@"kind"] isEqual:@"radialGradient"];
  if (!radial && ![node[@"kind"] isEqual:@"linearGradient"]) return {};
  bool object=[node[@"units"] isEqual:@"objectBoundingBox"];
  if (object && (!box.width || !box.height)) return Paint{};
  Paint result; result.kind=radial ? Kind::Radial : Kind::Linear;
  // A definition inherits from its original tree. A use instance supplies the
  // referencing viewport/bounds, but does not replace that style ancestry.
  NSDictionary *style=resources.styleAt(reference); if (!style) return {};
  double previous=0;
  for (NSNumber *child in node[@"children"]) {
    NSDictionary *stop=resources.nodes[child.unsignedIntegerValue]; if (![stop[@"kind"] isEqual:@"stop"]) continue;
    NSDictionary *stopStyle=resources.styleAt(child.unsignedIntegerValue); if (!stopStyle) return {};
    auto color=UserRaycastMenuSVGPaint::solid(stopStyle[@"stop-color"],stopStyle[@"color"],[stopStyle[@"stop-opacity"] doubleValue]*opacity);
    if (!color || color->none) return {};
    previous=std::max(previous,[stop[@"offset"] doubleValue]); result.stops.push_back(Stop{previous,color->rgba});
  }
  if (result.stops.empty()) return Paint{};
  double w=object ? 1 : width, h=object ? 1 : height, em=[style[@"font-size"][0] doubleValue];
  bool present=false;
  auto metric=[&](NSString *key,double basis,double fallback,double& target,bool nonnegative=false) {
    return UserRaycastMenuSVGPrimitives::detail::axisLength(node,key,basis,em,0,fallback,target,present,nonnegative);
  };
  auto& v=result.geometry;
  if (radial) {
    double diagonal=std::hypot(w,h)/std::sqrt(2.0);
    if (!metric(@"cx",w,w*.5,v[0]) || !metric(@"cy",h,h*.5,v[1]) || !metric(@"r",diagonal,diagonal*.5,v[4],true)) return {};
    v[2]=v[0]; v[3]=v[1];
  } else if (!metric(@"x1",w,0,v[0]) || !metric(@"y1",h,0,v[1]) || !metric(@"x2",w,w,v[2]) || !metric(@"y2",h,0,v[3])) return {};
  Matrix additional{1,0,0,1,0,0};
  if (node[@"gradientTransform"]) for (NSUInteger i=0;i<6;++i) additional[i]=[node[@"gradientTransform"][i] doubleValue];
  auto matrix=multiply(object ? Matrix{box.width,0,0,box.height,box.x,box.y} : Matrix{1,0,0,1,0,0},additional);
  if (!matrix) return {}; result.matrix=*matrix;
  if ((*matrix)[0]*(*matrix)[3]-(*matrix)[1]*(*matrix)[2]==0) return Paint{};
  if (radial) {
    // The admitted focal circle is concentric with fr=0. With r=0 the
    // start and end circles fully overlap, which paints nothing in SVG2.
    if (v[4]==0) return Paint{};
    if (!mappedPoint(*matrix,v[0]-v[4],v[1]-v[4]) || !mappedPoint(*matrix,v[0]+v[4],v[1]-v[4])
      || !mappedPoint(*matrix,v[0]-v[4],v[1]+v[4]) || !mappedPoint(*matrix,v[0]+v[4],v[1]+v[4])) return {};
  } else if (!mappedPoint(*matrix,v[0],v[1]) || !mappedPoint(*matrix,v[2],v[3])) return {};
  if (result.stops.size()==1 || (!radial && v[0]==v[2] && v[1]==v[3])) return flat(UserRaycastMenuSVGPaint::Solid{false,result.stops.back().rgba});
  return result;
}
}
