#pragma once
#include "user-raycast-menu-svg.h"
#include "user-raycast-menu-svg-primitives.h"
#include "user-raycast-menu-svg-paint.h"
#include "user-raycast-menu-svg-style.h"
#include "user-raycast-menu-svg-bounds.h"
#include "user-raycast-menu-svg-gradient.h"
#include "user-raycast-menu-svg-work.h"
#include "user-raycast-menu-svg-image.h"
#include "user-raycast-menu-svg-layout.h"
#include "user-raycast-menu-svg-clip.h"

// Walk the already validated model directly. The sink is either the native
// drawing context or a data-only test observer; no second scene is serialized.
namespace UserRaycastMenuSVGWalk {
using UserRaycastMenuSVGGeometry::Matrix;
using UserRaycastMenuSVGGeometry::Box;
using UserRaycastMenuSVGLayout::Clip;
using UserRaycastMenuSVGLayout::InstanceSize;
using UserRaycastMenuSVGLayout::boundary;
using UserRaycastMenuSVGLayout::point;
inline bool shapeBounds(const UserRaycastMenuSVGPrimitives::Primitive& primitive, const Matrix& matrix,
                        bool stroke, const UserRaycastMenuSVGPaint::Stroke& metrics) {
  using UserRaycastMenuSVGPrimitives::Kind;
  using UserRaycastMenuSVGGeometry::bounded;
  double reach = !stroke ? 0 : metrics.width*.5*std::max(2.0, metrics.miter);
  if (!bounded(reach)) return false;
  const auto& v = primitive.values;
  auto check = [&](double x, double y) { return point(matrix,x,y,reach); };
  if (primitive.kind == Kind::Rectangle) return check(v[0],v[1]) && check(v[0]+v[2],v[1]) && check(v[0],v[1]+v[3]) && check(v[0]+v[2],v[1]+v[3]);
  if (primitive.kind == Kind::Ellipse) return bounded(2*v[2]) && bounded(2*v[3]) && check(v[0]-v[2],v[1]-v[3]) && check(v[0]+v[2],v[1]-v[3]) && check(v[0]-v[2],v[1]+v[3]) && check(v[0]+v[2],v[1]+v[3]);
  if (primitive.kind == Kind::Line) {
    // Quartz's degenerate capped/dashed subpaths need a separate fidelity
    // check. Omit the whole optional SVG instead of silently losing a dot.
    if (stroke && metrics.width && metrics.cap && v[0]==v[2] && v[1]==v[3]) return false;
    return check(v[0],v[1]) && check(v[2],v[3]);
  }
  if (primitive.kind == Kind::Path) {
    double x = 0, y = 0, startX = 0, startY = 0; bool started = false, segment = false;
    bool capped = stroke && metrics.width && metrics.cap;
    for (NSArray *command in primitive.path) {
      NSUInteger kind = [command[0] unsignedIntegerValue];
      if (kind==0) {
        if (capped && started && !segment) return false;
        startX=[command[1] doubleValue]; startY=[command[2] doubleValue]; started=true; segment=false;
      }
      if (capped && (kind==1 || kind==2)) {
        bool degenerate = true;
        for (NSUInteger i=1; i<command.count; i+=2) degenerate = degenerate && [command[i] doubleValue]==x && [command[i+1] doubleValue]==y;
        if (degenerate) return false;
      }
      for (NSUInteger i=1; i<command.count; i+=2) if (!check([command[i] doubleValue],[command[i+1] doubleValue])) return false;
      if (kind==3) { if (capped && !segment) return false; x=startX; y=startY; }
      else { x=[command[command.count-2] doubleValue]; y=[command.lastObject doubleValue]; }
      if (kind==1 || kind==2) segment=true;
    }
    if (capped && started && !segment) return false;
  }
  return true;
}
inline bool paintBounds(const UserRaycastMenuSVGGradient::Paint& paint, const Matrix& matrix) {
  using namespace UserRaycastMenuSVGGradient;
  if (paint.kind==Kind::None || paint.kind==Kind::Solid) return true;
  auto mapped=UserRaycastMenuSVGGeometry::multiply(matrix,paint.matrix); if (!mapped) return false;
  const auto& v=paint.geometry;
  if (paint.kind==Kind::Linear) return mappedPoint(*mapped,v[0],v[1]) && mappedPoint(*mapped,v[2],v[3]);
  return mappedPoint(*mapped,v[0]-v[4],v[1]-v[4]) && mappedPoint(*mapped,v[0]+v[4],v[1]-v[4])
    && mappedPoint(*mapped,v[0]-v[4],v[1]+v[4]) && mappedPoint(*mapped,v[0]+v[4],v[1]+v[4]);
}
inline bool silhouetteBounds(const UserRaycastMenuSVGPrimitives::Primitive& primitive, const Matrix& matrix) {
  return shapeBounds(primitive,matrix,false,UserRaycastMenuSVGPaint::Stroke{});
}
struct Budget {
  size_t nodes=0, commands=0, offscreen=0, pixels=1024;
  bool shape(size_t count) { if (count>32768-commands) return false; commands+=count; return true; }
  bool image(size_t count) { if (count>1024*1024-pixels) return false; pixels+=count; return true; }
  bool layer() { if (offscreen>=128 || pixels>1024*1024-1024) return false; ++offscreen; pixels+=1024; return true; }
};
template<class Sink> struct Scope {
  Sink& sink; bool layer;
  ~Scope() { sink.pop(layer); }
};
struct Active {
  std::array<bool,512>& nodes; NSUInteger index;
  ~Active() { nodes[index]=false; }
};
template<class Sink> struct Walker {
  NSArray *nodes;
  Sink& sink;
  UserRaycastMenuSVGGradient::Resources& resources;
  UserRaycastMenuSVGImage::Resources& images;
  Budget budget;
  std::array<bool,512> active{};
  bool visit(NSUInteger index, NSDictionary *parent, Matrix matrix, double width, double height, size_t depth,
             bool instanced=false, InstanceSize overrideSize={}, UserRaycastMenuSVGGradient::Scope *tree=nullptr,
             UserRaycastMenuSVGGradient::References inheritedRefs={}) {
    using namespace UserRaycastMenuSVGGeometry;
    NSDictionary *node = nodes[index]; NSString *kind = node[@"kind"];
    if (([kind isEqual:@"symbol"] && !instanced) || UserRaycastMenuSVG::one(kind,@[@"defs",@"title",@"desc",@"linearGradient",@"radialGradient",@"stop",@"clipPath",@"mask"])) return true;
    if (depth>64 || active[index] || ++budget.nodes>8192-resources.work) return false;
    active[index]=true; Active visiting{active,index};
    NSDictionary *cascaded = UserRaycastMenuSVGStyle::cascade(node[@"style"] ?: @{},parent);
    // Actual x-height queries belong to the later font renderer slice.
    if (UserRaycastMenuSVGStyle::needsFontQuery(node,cascaded)) return false;
    auto computed = UserRaycastMenuSVGStyle::compute(cascaded,[parent[@"font-size"][0] doubleValue],0,[parent[@"font-weight"] doubleValue],0);
    if (!computed) return false;
    NSDictionary *style = *computed;
    UserRaycastMenuSVGGradient::Scope clone{index,style,tree};
    if (instanced) tree=&clone;
    auto refs=UserRaycastMenuSVGGradient::references(node[@"style"] ?: @{},inheritedRefs,tree);
    clone.refs=refs;
    double em = [style[@"font-size"][0] doubleValue], opacity = [style[@"opacity"] doubleValue];
    if (opacity==0) return true;
    if (![style[@"mask"] isEqual:@"none"]) return false;
    auto layout=UserRaycastMenuSVGLayout::resolve(nodes,index,matrix,width,height,em,instanced,overrideSize);
    if (!layout) return false;
    matrix=layout->matrix; auto clip=layout->clip; width=layout->width; height=layout->height;
    bool viewportNode=layout->viewportNode, instance=layout->instance;
    NSInteger target=layout->target; InstanceSize instanceSize=layout->instanceSize;
    if (layout->empty) return true;
    bool container=instance || viewportNode || [kind isEqual:@"g"];
    bool image=[kind isEqual:@"image"];
    std::optional<UserRaycastMenuSVGImage::Placement> picture;
    std::optional<UserRaycastMenuSVGPrimitives::Primitive> primitive;
    std::optional<UserRaycastMenuSVGGradient::Paint> fill,stroke;
    std::optional<UserRaycastMenuSVGPaint::Stroke> metrics;
    if (image) {
      picture=images.resolve(index,width,height,em,0); if (!picture) return false;
      if (picture->empty) return true;
      auto mapped=multiply(matrix,picture->matrix);
      if (!mapped || !boundary(Clip{picture->box,matrix})) return false;
      for (double x:{0.0,double(picture->raster->width)}) for (double y:{0.0,double(picture->raster->height)}) if (!point(*mapped,x,y)) return false;
      if (!budget.image(picture->raster->width*picture->raster->height*picture->raster->frames) || !budget.shape(6)) return false;
    } else if (!container) {
      primitive=UserRaycastMenuSVGPrimitives::resolve(node,width,height,em,0); if (!primitive) return false;
      if (primitive->kind==UserRaycastMenuSVGPrimitives::Kind::Empty) return true;
      auto bounds=UserRaycastMenuSVGBounds::resolve(*primitive); if (!bounds) return false;
      fill=UserRaycastMenuSVGGradient::resolve(resources,style[@"fill"],style[@"color"],[style[@"fill-opacity"] doubleValue],bounds->box,width,height,refs.fill);
      stroke=UserRaycastMenuSVGGradient::resolve(resources,style[@"stroke"],style[@"color"],[style[@"stroke-opacity"] doubleValue],bounds->box,width,height,refs.stroke);
      metrics=UserRaycastMenuSVGPaint::stroke(style,width,height,em,0);
      if (!fill||!stroke||!metrics || budget.nodes>8192-resources.work
        || !shapeBounds(*primitive,matrix,stroke->kind!=UserRaycastMenuSVGGradient::Kind::None,*metrics)
        || !paintBounds(*fill,matrix) || !paintBounds(*stroke,matrix)) return false;
      auto phase=UserRaycastMenuSVGWork::dashPhase(*metrics); if (!phase) return false; metrics->phase=*phase;
      if (stroke->kind!=UserRaycastMenuSVGGradient::Kind::None) {
        auto expanded=UserRaycastMenuSVGWork::dashCommands(*primitive,*metrics);
        if (!expanded || !budget.shape(*expanded)) return false;
      }
      size_t commands=primitive->kind==UserRaycastMenuSVGPrimitives::Kind::Path ? primitive->path.count : primitive->kind==UserRaycastMenuSVGPrimitives::Kind::Rectangle ? 10 : primitive->kind==UserRaycastMenuSVGPrimitives::Kind::Ellipse ? 6 : 2;
      if (!budget.shape(commands)) return false;
    }
    if (opacity<1 && !budget.layer()) return false;
    if (!sink.push(clip,opacity)) return false;
    Scope<Sink> scope{sink,opacity<1};
    if (![style[@"clip-path"] isEqual:@"none"]) {
      UserRaycastMenuSVGClip::Traversal<Budget> clips{resources,images,budget,silhouetteBounds,{}};
      auto reference=clips.admit(style[@"clip-path"]); if (!reference) return false;
      std::optional<UserRaycastMenuSVGBounds::Bounds> measured=UserRaycastMenuSVGBounds::Bounds{};
      if (reference->object && container) {
        UserRaycastMenuSVGContainer::Collector<Budget> collector{nodes,budget,resources,images,{}};
        measured=collector.content(index,style,*layout,depth);
      } else if (reference->object && image) measured=UserRaycastMenuSVGBounds::Bounds{false,picture->box};
      else if (reference->object) measured=UserRaycastMenuSVGBounds::resolve(*primitive);
      if (!measured || !clips.apply(*reference,measured->box,matrix,width,height,refs.clip,sink,depth)) return false;
    }
    if (instance) return visit(NSUInteger(target),style,matrix,width,height,depth+1,true,instanceSize,tree,refs);
    if (container) {
      for (NSNumber *child in node[@"children"]) if (!visit(child.unsignedIntegerValue,style,matrix,width,height,depth+1,false,{},tree,refs)) return false;
      return true;
    }
    if (image) return sink.image(*picture,matrix,node[@"image"][@"encoded"]);
    return sink.paint(*primitive,matrix,*fill,*stroke,*metrics,[style[@"fill-rule"] isEqual:@"evenodd"]);
  }
};
template<class Sink> bool walk(const UserRaycastMenuSVG::Model& model, Sink& sink) {
  // Only models returned by the strict reader may enter this function. Both
  // production and the data-only test fixture use that same admission gate.
  UserRaycastMenuSVGGradient::Resources resources(model);
  UserRaycastMenuSVGImage::Resources images(model);
  Walker<Sink> walker{model.value[@"nodes"],sink,resources,images,{}};
  return walker.visit(0,UserRaycastMenuSVGStyle::initial(),Matrix{1,0,0,-1,0,32},32,32,0);
}
}
