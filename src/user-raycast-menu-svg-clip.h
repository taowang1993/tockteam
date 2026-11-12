#pragma once
#include "user-raycast-menu-svg-gradient.h"
#include "user-raycast-menu-svg-container.h"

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
  std::optional<double> ex={};
};
struct Reference { id value; bool object; };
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
  auto context=resources.contextAt(index,scope,0,resources.geometryPurpose(index)); if (!context) return {};
  NSDictionary *style=context->style;
  Region result; result.kind=Kind::Resource; result.index=index; result.matrix=*matrix;
  // clipPath changes coordinates but creates no viewport. Child percentages
  // retain the nearest SVG viewport even in object-bounding-box units.
  result.width=width; result.height=height; result.style=style; result.scope=scope; result.ex=context->ex;
  return result;
}
inline bool shapeKind(NSString *kind) {
  return UserRaycastMenuSVG::one(kind,@[@"path",@"rect",@"circle",@"ellipse",@"line",@"polyline",@"polygon",@"text"]);
}
template<class Sink> struct Saved {
  Sink& sink;
  ~Saved() { sink.pop(false); }
};
// Walk the admitted source tree directly. A sink intersects a newly drawn
// monochrome silhouette with its current coverage; sibling white fills union.
// This same walk runs against a Foundation-only observer in the data fixtures.
template<class Budget> struct Traversal {
  UserRaycastMenuSVGGradient::Resources& resources;
  UserRaycastMenuSVGImage::Resources& images;
  Budget& budget;
  bool (*validate)(const UserRaycastMenuSVGPrimitives::Primitive&,const Matrix&);
  std::array<bool,512> active{};
  bool charge() {
    if (resources.work>8192 || budget.nodes>=8192-resources.work) return false;
    ++budget.nodes; return true;
  }
  std::optional<bool> valid(NSUInteger index) {
    for (NSNumber *child in resources.nodes[index][@"children"]) {
      if (!charge()) return {};
      NSDictionary *node=resources.nodes[child.unsignedIntegerValue]; NSString *kind=node[@"kind"];
      if (UserRaycastMenuSVG::one(kind,@[@"title",@"desc"]) || shapeKind(kind)) continue;
      if (![kind isEqual:@"use"]) return false;
      NSInteger target=[node[@"link"] integerValue];
      if (target>=0 && !shapeKind(resources.nodes[NSUInteger(target)][@"kind"])) return false;
    }
    return true;
  }
  std::optional<Reference> admit(id value) {
    if ([value isEqual:@"none"]) return Reference{@"none",false};
    if (!UserRaycastMenuSVG::fields(value,@[@"ref"])
      || !UserRaycastMenuSVG::integer(value[@"ref"],-1,double(resources.nodes.count)-1)) return {};
    NSInteger index=[value[@"ref"] integerValue];
    if (index<0) return Reference{@"none",false};
    NSDictionary *node=resources.nodes[NSUInteger(index)];
    if (![node[@"kind"] isEqual:@"clipPath"]) return {};
    auto admitted=valid(NSUInteger(index)); if (!admitted) return {};
    // Validate the whole resource before its style, bounds or transform can
    // hide content. Invalid clip content is ignored even for a singular CTM.
    if (!*admitted) return Reference{@"none",false};
    return Reference{value,bool([node[@"units"] isEqual:@"objectBoundingBox"])};
  }
  template<class Sink> bool apply(const Reference& reference, const Box& box, const Matrix& matrix, double width, double height,
                                  UserRaycastMenuSVGGradient::Scope *scope, Sink& sink, size_t depth) {
    id value=reference.value;
    if ([value isEqual:@"none"]) return true;
    if (depth>64 || resources.work>8192 || budget.nodes>=8192-resources.work) return false;
    auto region=resolve(resources,value,box,width,height,scope);
    if (!region || resources.work>8192 || budget.nodes>8192-resources.work) return false;
    if (region->kind==Kind::None) return true;
    if (region->kind==Kind::Empty) return sink.empty();
    if (active[region->index] || !charge() || !budget.layer()) return false;
    active[region->index]=true;
    UserRaycastMenuSVGContainer::Active visiting{active,region->index};
    auto mapped=UserRaycastMenuSVGGeometry::multiply(matrix,region->matrix); if (!mapped) return false;
    auto refs=resources.referencesAt(region->index,region->scope,0,8192-budget.nodes);
    if (!refs || budget.nodes>8192-resources.work) return false;
    return sink.intersect([&](auto& coverage) {
      if (![region->style[@"clip-path"] isEqual:@"none"]) {
        auto nested=admit(region->style[@"clip-path"]); if (!nested) return false;
        UserRaycastMenuSVGContainer::Collector<Budget> collector{resources.nodes,budget,resources,images,{}};
        UserRaycastMenuSVGBounds::detail::Accumulator unionBox;
        if (nested->object) for (NSNumber *child in resources.nodes[region->index][@"children"])
          if (!collector.visit(child.unsignedIntegerValue,region->style,Matrix{1,0,0,1,0,0},width,height,depth+1,unionBox,true,false,{},region->ex)) return false;
        auto measured=unionBox.finish(); if (!measured) return false;
        if (!apply(*nested,measured->box,*mapped,width,height,refs->clip,coverage,depth+1)) return false;
      }
      for (NSNumber *child in resources.nodes[region->index][@"children"])
        if (!visit(child.unsignedIntegerValue,region->style,*mapped,width,height,region->scope,*refs,coverage,depth+1,false,region->ex)) return false;
      return true;
    });
  }
  template<class Sink> bool visit(NSUInteger index, NSDictionary *parent, const Matrix& matrix, double width, double height,
                                  UserRaycastMenuSVGGradient::Scope *tree, UserRaycastMenuSVGGradient::References inherited,
                                  Sink& sink, size_t depth, bool instanced=false, std::optional<double> parentEx={}) {
    NSDictionary *node=resources.nodes[index]; NSString *kind=node[@"kind"];
    if (UserRaycastMenuSVG::one(kind,@[@"title",@"desc"])) return true;
    if (depth>64 || active[index] || !charge()) return false;
    active[index]=true; UserRaycastMenuSVGContainer::Active visiting{active,index};
    auto context=resources.fonts.resolve(node,{parent,parentEx},resources.geometryPurpose(index));
    if (!context) return false;
    NSDictionary *style=context->style;
    UserRaycastMenuSVGGradient::Scope clone{index,style,tree}; clone.ex=context->ex; if (instanced) tree=&clone;
    auto refs=UserRaycastMenuSVGGradient::references(node[@"style"] ?: @{},inherited,tree); clone.refs=refs;
    double em=[style[@"font-size"][0] doubleValue],ex=context->ex.value_or(0);
    auto frame=UserRaycastMenuSVGLayout::resolve(resources.nodes,index,matrix,width,height,em,instanced,{},UserRaycastMenuSVGPrimitives::Purpose::Paint,ex);
    if (!frame) return false;
    if (frame->empty) return true;
    std::optional<UserRaycastMenuSVGPrimitives::Primitive> primitive;
    if (!frame->instance) {
      primitive=resources.primitive(index,*context,width,height,UserRaycastMenuSVGPrimitives::Purpose::Paint,true); if (!primitive) return false;
      using UserRaycastMenuSVGPrimitives::Kind;
      if (primitive->kind==Kind::Empty) return true;
      size_t commands=primitive->kind==Kind::Text ? primitive->path.count+4*primitive->glyphs.size()
        : primitive->kind==Kind::Path ? primitive->path.count : primitive->kind==Kind::Rectangle ? 10 : primitive->kind==Kind::Ellipse ? 6 : 2;
      if (!budget.shape(commands) || !validate(*primitive,frame->matrix)) return false;
      if (primitive->kind==Kind::Text) {
        if constexpr (UserRaycastMenuSVGTextGlyph::Receiver<Sink>::value) {
          for (const auto& glyph:primitive->glyphs) if (!sink.glyphReady(glyph)) return false;
        } else return false;
        // Color coverage needs a fixed RGBA surface and an alpha-only copy.
        // Reserve both before the silhouette sink allocates either surface.
        if (!budget.layer() || !budget.layer()) return false;
      }
    }
    if (!sink.push({},1)) return false;
    Saved<Sink> saved{sink};
    if (![style[@"clip-path"] isEqual:@"none"]) {
      auto nested=admit(style[@"clip-path"]); if (!nested) return false;
      std::optional<UserRaycastMenuSVGBounds::Bounds> measured=UserRaycastMenuSVGBounds::Bounds{};
      if (nested->object && frame->instance) {
        UserRaycastMenuSVGContainer::Collector<Budget> collector{resources.nodes,budget,resources,images,{}};
        measured=collector.content(index,style,*frame,depth,context->ex);
      } else if (nested->object) measured=UserRaycastMenuSVGBounds::resolve(*primitive);
      if (!measured || !apply(*nested,measured->box,frame->matrix,width,height,refs.clip,sink,depth+1)) return false;
    }
    if (frame->instance) return visit(NSUInteger(frame->target),style,frame->matrix,width,height,tree,refs,sink,depth+1,true,context->ex);
    return sink.silhouette(*primitive,frame->matrix,[style[@"clip-rule"] isEqual:@"evenodd"]);
  }
};
}
