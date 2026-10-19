#pragma once
#include "user-raycast-menu-svg-bounds.h"
#include "user-raycast-menu-svg-gradient.h"
#include "user-raycast-menu-svg-image.h"
#include "user-raycast-menu-svg-layout.h"

namespace UserRaycastMenuSVGContainer {
struct Active {
  std::array<bool,512>& nodes; NSUInteger index;
  ~Active() { nodes[index]=false; }
};
template<class Budget> struct Collector {
  NSArray *nodes;
  Budget& budget;
  UserRaycastMenuSVGGradient::Resources& resources;
  UserRaycastMenuSVGImage::Resources& images;
  std::array<bool,512> active{};
  bool visit(NSUInteger index, NSDictionary *parent, UserRaycastMenuSVGGeometry::Matrix matrix,
             double width, double height, size_t depth, UserRaycastMenuSVGBounds::detail::Accumulator& bounds,
             bool descendant=false, bool instanced=false, UserRaycastMenuSVGLayout::InstanceSize overrideSize={}) {
    if (index>=nodes.count || index>=active.size()) return false;
    NSDictionary *node=nodes[index]; NSString *kind=node[@"kind"];
    if (([kind isEqual:@"symbol"] && !instanced) || UserRaycastMenuSVG::one(kind,@[@"defs",@"title",@"desc",@"linearGradient",@"radialGradient",@"stop",@"clipPath",@"mask"])) return true;
    if (depth>64 || active[index] || resources.work>8192 || budget.nodes>=8192-resources.work) return false;
    ++budget.nodes; active[index]=true; Active visiting{active,index};
    NSMutableDictionary *cascaded=UserRaycastMenuSVGStyle::cascade(node[@"style"] ?: @{},parent).mutableCopy;
    // Stroke and text spacing do not affect the supported basic shapes. Their
    // relative units must not require font queries or overflow shape bounds.
    for (NSString *key in @[@"stroke-width",@"stroke-dashoffset",@"stroke-dasharray",@"letter-spacing"])
      cascaded[key]=UserRaycastMenuSVGStyle::initial()[key];
    if (UserRaycastMenuSVGStyle::needsFontQuery(node,cascaded)) return false;
    auto computed=UserRaycastMenuSVGStyle::compute(cascaded,[parent[@"font-size"][0] doubleValue],0,[parent[@"font-weight"] doubleValue],0);
    if (!computed) return false;
    NSDictionary *style=*computed;
    double em=[style[@"font-size"][0] doubleValue];
    auto frame=UserRaycastMenuSVGLayout::resolve(nodes,index,matrix,width,height,em,instanced,overrideSize,UserRaycastMenuSVGPrimitives::Purpose::Geometry);
    if (!frame) return false;
    if (frame->empty) return true;
    if (frame->instance) {
      if (frame->target>=0) return visit(NSUInteger(frame->target),style,frame->matrix,frame->width,frame->height,depth+1,bounds,true,true,frame->instanceSize);
      double x=0,y=0;
      return budget.shape(1) && UserRaycastMenuSVGBounds::detail::mapPoint(frame->matrix,x,y) && bounds.add(x,y);
    }
    if (frame->viewportNode || [kind isEqual:@"g"]) {
      for (NSNumber *child in node[@"children"]) if (!visit(child.unsignedIntegerValue,style,frame->matrix,frame->width,frame->height,depth+1,bounds,true)) return false;
      return true;
    }
    if ([kind isEqual:@"image"]) {
      auto box=images.geometry(index,frame->width,frame->height,em,0); if (!box) return false;
      if (descendant && (!box->width || !box->height)) return true;
      if (!budget.shape(6)) return false;
      UserRaycastMenuSVGPrimitives::Primitive rectangle; rectangle.kind=UserRaycastMenuSVGPrimitives::Kind::Rectangle;
      rectangle.values={box->x,box->y,box->width,box->height,0,0};
      auto measured=UserRaycastMenuSVGBounds::resolve(rectangle,frame->matrix); if (!measured) return false;
      const auto& b=measured->box;
      return bounds.add(b.x,b.y) && bounds.add(b.x+b.width,b.y+b.height);
    }
    auto primitive=UserRaycastMenuSVGPrimitives::resolve(node,frame->width,frame->height,em,0,
      descendant ? UserRaycastMenuSVGPrimitives::Purpose::Paint : UserRaycastMenuSVGPrimitives::Purpose::Geometry);
    if (!primitive) return false;
    using UserRaycastMenuSVGPrimitives::Kind;
    if (primitive->kind==Kind::Empty) return true;
    const size_t commands=primitive->kind==Kind::Path ? primitive->path.count : primitive->kind==Kind::Rectangle ? 10 : primitive->kind==Kind::Ellipse ? 6 : 2;
    if (!budget.shape(commands)) return false;
    auto measured=UserRaycastMenuSVGBounds::resolve(*primitive,frame->matrix);
    if (!measured) return false;
    const auto& b=measured->box;
    return measured->empty || (bounds.add(b.x,b.y) && bounds.add(b.x+b.width,b.y+b.height));
  }
  std::optional<UserRaycastMenuSVGBounds::Bounds> subtree(NSUInteger index, NSDictionary *parent,
      UserRaycastMenuSVGGeometry::Matrix matrix, double width, double height, size_t depth=0) {
    UserRaycastMenuSVGBounds::detail::Accumulator bounds;
    return visit(index,parent,matrix,width,height,depth,bounds) ? bounds.finish() : std::nullopt;
  }
  // The caller already resolved this element's style and Frame. Measure its
  // contents before that Frame's matrix: use x/y and viewport fitting belong
  // to the outer effect matrix and must not be applied again here. This is
  // an internal effect-local box, not the public use getBBox coordinate basis.
  std::optional<UserRaycastMenuSVGBounds::Bounds> content(NSUInteger index, NSDictionary *style,
      const UserRaycastMenuSVGLayout::Frame& frame, size_t depth=0) {
    if (index>=nodes.count || index>=active.size() || depth>64 || active[index]
      || resources.work>8192 || budget.nodes>=8192-resources.work) return {};
    ++budget.nodes; active[index]=true; Active visiting{active,index};
    UserRaycastMenuSVGBounds::detail::Accumulator bounds;
    if (frame.empty) return bounds.finish();
    const UserRaycastMenuSVGGeometry::Matrix identity{1,0,0,1,0,0};
    if (frame.instance) {
      if (frame.target<0) return budget.shape(1) && bounds.add(0,0) ? bounds.finish() : std::nullopt;
      return visit(NSUInteger(frame.target),style,identity,frame.width,frame.height,depth+1,bounds,true,true,frame.instanceSize)
        ? bounds.finish() : std::nullopt;
    }
    NSDictionary *node=nodes[index];
    if (!frame.viewportNode && ![node[@"kind"] isEqual:@"g"]) return {};
    for (NSNumber *child in node[@"children"])
      if (!visit(child.unsignedIntegerValue,style,identity,frame.width,frame.height,depth+1,bounds,true)) return {};
    return bounds.finish();
  }
};
}
