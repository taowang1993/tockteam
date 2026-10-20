#pragma once
#include "user-raycast-menu-svg-paint.h"
#include "user-raycast-menu-svg-style.h"
#include "user-raycast-menu-svg-primitives.h"
#include "user-raycast-menu-svg-font.h"
#include <memory>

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
// Ephemeral use-shadow scopes; the serialized model and source indices stay
// immutable. Inherited references retain the scope of their declaration.
struct Scope;
struct References { Scope *fill=nullptr, *stroke=nullptr, *clip=nullptr, *mask=nullptr; };
struct Scope {
  NSUInteger root;
  NSDictionary *style;
  Scope *parent;
  NSMutableDictionary *computed=nil;
  NSMutableDictionary *geometryComputed=nil;
  References refs{};
  std::optional<double> ex={};
};
inline References references(NSDictionary *specified, References inherited, Scope *scope) {
  for (NSString *key in @[@"fill",@"stroke"]) {
    id value=specified[key];
    bool inherit=!value || [@[@"inherit",@"unset",@"revert",@"revert-layer"] containsObject:value];
    if (!inherit) ([key isEqual:@"fill"] ? inherited.fill : inherited.stroke)=scope;
  }
  // Clipping and masking are noninherited: only an explicit inherit keeps the
  // parent's declaration scope. Their other defaulting values resolve here.
  if (![specified[@"clip-path"] isEqual:@"inherit"]) inherited.clip=scope;
  if (![specified[@"mask"] isEqual:@"inherit"]) inherited.mask=scope;
  return inherited;
}
struct Resources {
  NSArray *nodes;
  std::array<NSInteger,512> parents{};
  std::array<NSUInteger,512> ends{};
  NSMutableArray *computed;
  NSMutableArray *geometryComputed;
  size_t work=0, styles=0;
  UserRaycastMenuSVGFont::Resolver fonts;
  std::function<size_t()> workLimit;
  explicit Resources(const UserRaycastMenuSVG::Model& model, UserRaycastMenuSVGFont::Provider provider={}) : nodes(model.value[@"nodes"]), computed([NSMutableArray arrayWithCapacity:nodes.count]), geometryComputed([NSMutableArray arrayWithCapacity:nodes.count]) {
    if (provider) fonts.query=[this,provider](const UserRaycastMenuSVGFont::Request& font) -> std::optional<double> {
      if (!charge(1)) return {};
      struct Lease { Resources *owner; bool failed; };
      auto lease=std::make_shared<Lease>(Lease{this,false});
      UserRaycastMenuSVGFont::Reserve reserve=[weak=std::weak_ptr<Lease>(lease)](size_t count) {
        auto active=weak.lock();
        if (!active || active->failed) return false;
        if (!active->owner->charge(count)) { active->failed=true; return false; }
        return true;
      };
      // Metadata consumes the same dynamic allowance as geometry. A provider
      // cannot publish a measurement after ignoring a failed reservation.
      // Only weak copies can escape; the last owning lease ends on return,
      // including exception unwinding, before Resources can be destroyed.
      auto value=provider(font,reserve);
      return lease->failed ? std::nullopt : value;
    };
    parents.fill(-1);
    for (NSUInteger i=0;i<nodes.count;++i) {
      [computed addObject:NSNull.null];
      [geometryComputed addObject:NSNull.null];
      ends[i]=i+1;
      for (id child in nodes[i][@"children"]) if ([child isKindOfClass:NSNumber.class]) parents[[child unsignedIntegerValue]]=NSInteger(i);
    }
    for (NSUInteger i=nodes.count;i>0;--i) if (parents[i-1]>=0) ends[NSUInteger(parents[i-1])]=std::max(ends[NSUInteger(parents[i-1])],ends[i-1]);
  }
  Resources(const Resources&)=delete;
  Resources& operator=(const Resources&)=delete;
  Resources(Resources&&)=delete;
  Resources& operator=(Resources&&)=delete;
  bool charge(size_t count) {
    size_t limit=std::min(size_t(8192),workLimit ? workLimit() : size_t(8192));
    if (work>limit || count>limit-work) return false;
    work+=count; return true;
  }
  Scope *scopeAt(NSUInteger index, Scope *scope) {
    while (scope && !(scope->root<=index && index<ends[scope->root])) scope=scope->parent;
    return scope;
  }
  std::optional<References> referencesAt(NSUInteger index, Scope *scope=nullptr, size_t depth=0, size_t workLimit=8192) {
    if (index>=nodes.count || depth>32 || work>=workLimit || !charge(1)) return {};
    scope=scopeAt(index,scope);
    if (scope && index==scope->root) return scope->refs;
    References parent;
    if (parents[index]>=0) {
      auto inherited=referencesAt(NSUInteger(parents[index]),scope,depth+1,workLimit);
      if (!inherited) return {}; parent=*inherited;
    }
    return references(nodes[index][@"style"] ?: @{},parent,scope);
  }
  std::optional<UserRaycastMenuSVGFont::Context> contextAt(NSUInteger index, Scope *scope=nullptr, size_t depth=0,
                        UserRaycastMenuSVGPrimitives::Purpose purpose=UserRaycastMenuSVGPrimitives::Purpose::Paint) {
    if (index>=nodes.count || depth>32) return {};
    scope=scopeAt(index,scope);
    if (scope && index==scope->root) return UserRaycastMenuSVGFont::Context{scope->style,scope->ex};
    bool geometry=purpose==UserRaycastMenuSVGPrimitives::Purpose::Geometry;
    NSMutableArray *cache=geometry ? geometryComputed : computed;
    NSMutableDictionary *scopeCache=scope ? (geometry ? scope->geometryComputed : scope->computed) : nil;
    id cached=scope ? scopeCache[@(index)] : cache[index];
    if (cached && cached!=NSNull.null)
      return UserRaycastMenuSVGFont::Context{cached[@"style"],cached[@"ex"]==NSNull.null ? std::nullopt : std::optional<double>([cached[@"ex"] doubleValue])};
    if (++styles>8192) return {};
    auto parent=parents[index]<0 ? std::optional<UserRaycastMenuSVGFont::Context>(UserRaycastMenuSVGFont::Context{UserRaycastMenuSVGStyle::initial(),{}}) : contextAt(NSUInteger(parents[index]),scope,depth+1,purpose);
    if (!parent) return {};
    auto context=fonts.resolve(nodes[index],*parent,purpose);
    if (!context) return {};
    NSDictionary *entry=@{@"style":context->style,@"ex":context->ex ? @(*context->ex) : NSNull.null};
    if (scope) {
      if (!scopeCache) {
        scopeCache=[NSMutableDictionary dictionary];
        if (geometry) scope->geometryComputed=scopeCache;
        else scope->computed=scopeCache;
      }
      scopeCache[@(index)]=entry;
    } else cache[index]=entry;
    return context;
  }
  NSDictionary *styleAt(NSUInteger index, Scope *scope=nullptr, size_t depth=0,
                        UserRaycastMenuSVGPrimitives::Purpose purpose=UserRaycastMenuSVGPrimitives::Purpose::Paint) {
    auto context=contextAt(index,scope,depth,purpose);
    return context ? context->style : nil;
  }
};
inline Paint flat(const UserRaycastMenuSVGPaint::Solid& color) {
  Paint result; result.kind=color.none ? Kind::None : Kind::Solid; result.color=color; return result;
}
inline std::array<double,4> sample(const Paint& paint, double at) {
  if (!std::isfinite(at) || paint.kind==Kind::None) return {};
  if (paint.kind==Kind::Solid) return paint.color.rgba;
  const auto& stops=paint.stops; if (stops.empty()) return {};
  // upper_bound makes the later of coincident stops win at the boundary.
  auto end=std::upper_bound(stops.begin(),stops.end(),at,[](double value,const Stop& stop) { return value<stop.offset; });
  if (end==stops.begin()) return end->rgba;
  if (end==stops.end()) return stops.back().rgba;
  const auto& start=*(end-1); double ratio=(at-start.offset)/(end->offset-start.offset);
  std::array<double,4> color{};
  // SVG interpolates RGB and opacity independently, without premultiplication.
  for (size_t i=0;i<4;++i) color[i]=start.rgba[i]+ratio*(end->rgba[i]-start.rgba[i]);
  return color;
}
inline bool mappedPoint(const Matrix& matrix, double x, double y) {
  using UserRaycastMenuSVGGeometry::bounded;
  return bounded(x) && bounded(y) && bounded(matrix[0]*x+matrix[2]*y+matrix[4]) && bounded(matrix[1]*x+matrix[3]*y+matrix[5]);
}
inline std::optional<Paint> resolve(Resources& resources, id value, NSString *currentColor, double opacity,
                                    const Box& box, double width, double height, Scope *scope=nullptr) {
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
  if (!resources.charge(1)) return {};
  bool object=[node[@"units"] isEqual:@"objectBoundingBox"];
  if (object && (!box.width || !box.height)) return Paint{};
  Paint result; result.kind=radial ? Kind::Radial : Kind::Linear;
  scope=resources.scopeAt(reference,scope);
  auto context=resources.contextAt(reference,scope); if (!context) return {};
  NSDictionary *style=context->style;
  double previous=0;
  for (NSNumber *child in node[@"children"]) {
    NSDictionary *stop=resources.nodes[child.unsignedIntegerValue]; if (![stop[@"kind"] isEqual:@"stop"]) continue;
    if (!resources.charge(1)) return {};
    NSDictionary *stopStyle=resources.styleAt(child.unsignedIntegerValue,scope); if (!stopStyle) return {};
    auto color=UserRaycastMenuSVGPaint::solid(stopStyle[@"stop-color"],stopStyle[@"color"],[stopStyle[@"stop-opacity"] doubleValue]*opacity);
    if (!color || color->none) return {};
    previous=std::max(previous,[stop[@"offset"] doubleValue]); result.stops.push_back(Stop{previous,color->rgba});
  }
  if (result.stops.empty()) return Paint{};
  double w=object ? 1 : width, h=object ? 1 : height, em=[style[@"font-size"][0] doubleValue];
  bool present=false;
  auto metric=[&](NSString *key,double basis,double fallback,double& target,bool nonnegative=false) {
    return UserRaycastMenuSVGPrimitives::detail::axisLength(node,key,basis,em,context->ex.value_or(0),fallback,target,present,nonnegative);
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
