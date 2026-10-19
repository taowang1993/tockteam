#pragma once
#include "user-raycast-menu-svg.h"
#include "user-raycast-menu-svg-primitives.h"
#include "user-raycast-menu-svg-paint.h"
#include "user-raycast-menu-svg-style.h"
#include "user-raycast-menu-svg-bounds.h"
#include "user-raycast-menu-svg-gradient.h"
#include "user-raycast-menu-svg-work.h"
#include "user-raycast-menu-svg-image.h"

// Walk the already validated model directly. The sink is either the native
// drawing context or a data-only test observer; no second scene is serialized.
namespace UserRaycastMenuSVGWalk {
using UserRaycastMenuSVGGeometry::Matrix;
using UserRaycastMenuSVGGeometry::Box;
struct Clip { Box box; Matrix matrix; };
inline bool point(const Matrix& matrix, double x, double y, double reach = 0) {
  using UserRaycastMenuSVGGeometry::bounded;
  double px = matrix[0]*x + matrix[2]*y + matrix[4], py = matrix[1]*x + matrix[3]*y + matrix[5];
  double dx = reach*(std::abs(matrix[0])+std::abs(matrix[2])), dy = reach*(std::abs(matrix[1])+std::abs(matrix[3]));
  return bounded(px-dx) && bounded(px+dx) && bounded(py-dy) && bounded(py+dy);
}
inline bool boundary(const Clip& clip) {
  const auto& b = clip.box;
  return point(clip.matrix,b.x,b.y) && point(clip.matrix,b.x+b.width,b.y)
    && point(clip.matrix,b.x,b.y+b.height) && point(clip.matrix,b.x+b.width,b.y+b.height);
}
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
struct InstanceSize { std::optional<double> width, height; };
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
    double em = [style[@"font-size"][0] doubleValue], opacity = [style[@"opacity"] doubleValue];
    if (opacity==0) return true;
    if (![style[@"clip-path"] isEqual:@"none"] || ![style[@"mask"] isEqual:@"none"]) return false;
    Matrix local{1,0,0,1,0,0};
    if (node[@"transform"]) for (NSUInteger i=0; i<6; ++i) local[i]=[node[@"transform"][i] doubleValue];
    std::optional<Clip> clip;
    bool viewportNode=[kind isEqual:@"svg"] || ([kind isEqual:@"symbol"] && instanced);
    if (viewportNode) {
      double x=0,y=0,w=width,h=height; bool hasWidth=false,hasHeight=false,unused=false;
      std::optional<Box> box;
      if (node[@"viewBox"]) { NSArray *b=node[@"viewBox"]; box=Box{[b[0] doubleValue],[b[1] doubleValue],[b[2] doubleValue],[b[3] doubleValue]}; }
      // The image viewport is32px. Intrinsic dimensions determine its aspect;
      // absent dimensions use the viewBox ratio or this fixed image viewport.
      if (index==0 && box) { w=box->width; h=box->height; }
      if (overrideSize.width) { w=*overrideSize.width; hasWidth=true; }
      else if (!UserRaycastMenuSVGPrimitives::detail::axisLength(node,@"width",width,em,0,w,w,hasWidth,true)) return false;
      if (overrideSize.height) { h=*overrideSize.height; hasHeight=true; }
      else if (!UserRaycastMenuSVGPrimitives::detail::axisLength(node,@"height",height,em,0,h,h,hasHeight,true)) return false;
      if (index==0 && box) {
        if (hasWidth && !hasHeight) h=w*box->height/box->width;
        else if (hasHeight && !hasWidth) w=h*box->width/box->height;
      }
      if (!bounded(w)||!bounded(h)||w<0||h<0||w>4096||h>4096||w*h>8*1024*1024) return false;
      if (!w || !h) return true;
      if (index==0) {
        double scale=std::min(32/w,32/h);
        auto fit=multiply(matrix,Matrix{scale,0,0,scale,(32-w*scale)/2,(32-h*scale)/2}); if (!fit) return false; matrix=*fit;
      } else {
        if (!UserRaycastMenuSVGPrimitives::detail::axisLength(node,@"x",width,em,0,0,x,unused)
          || !UserRaycastMenuSVGPrimitives::detail::axisLength(node,@"y",height,em,0,0,y,unused)) return false;
      }
      auto transformed=multiply(matrix,local); if (!transformed) return false;
      auto positioned=multiply(*transformed,Matrix{1,0,0,1,x,y}); if (!positioned) return false;
      clip=Clip{Box{0,0,w,h},*positioned}; if (!boundary(*clip)) return false;
      NSArray *aspect=node[@"aspect"];
      auto mapping=viewport(box,w,h,[aspect[0] doubleValue],[aspect[1] doubleValue],[aspect[2] unsignedIntValue]); if (!mapping) return false;
      auto mapped=multiply(*positioned,*mapping); if (!mapped) return false; matrix=*mapped;
      width=box ? box->width : w; height=box ? box->height : h;
    } else {
      auto transformed=multiply(matrix,local); if (!transformed) return false; matrix=*transformed;
    }
    // A singular transform paints no area and must never reach CGContext's CTM.
    if (matrix[0]*matrix[3]-matrix[1]*matrix[2]==0) return true;
    bool instance=[kind isEqual:@"use"];
    NSInteger target=instance ? [node[@"link"] integerValue] : -1;
    InstanceSize instanceSize;
    if (instance) {
      if (target<0) return true;
      double x=0,y=0; bool unused=false;
      if (!UserRaycastMenuSVGPrimitives::detail::axisLength(node,@"x",width,em,0,0,x,unused)
        || !UserRaycastMenuSVGPrimitives::detail::axisLength(node,@"y",height,em,0,0,y,unused)) return false;
      auto positioned=multiply(matrix,Matrix{1,0,0,1,x,y}); if (!positioned) return false; matrix=*positioned;
      if (UserRaycastMenuSVG::one(nodes[NSUInteger(target)][@"kind"],@[@"svg",@"symbol"])) {
        double w=0,h=0; bool hasWidth=false,hasHeight=false;
        if (!UserRaycastMenuSVGPrimitives::detail::axisLength(node,@"width",width,em,0,0,w,hasWidth,true)
          || !UserRaycastMenuSVGPrimitives::detail::axisLength(node,@"height",height,em,0,0,h,hasHeight,true)) return false;
        if (hasWidth) instanceSize.width=w;
        if (hasHeight) instanceSize.height=h;
      }
    }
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
