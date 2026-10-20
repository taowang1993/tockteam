#pragma once
#include "user-raycast-menu-svg.h"
#include "user-raycast-menu-svg-geometry.h"
#include "user-raycast-menu-svg-primitives.h"

namespace UserRaycastMenuSVGLayout {
using UserRaycastMenuSVGGeometry::Box;
using UserRaycastMenuSVGGeometry::Matrix;
struct Clip { Box box; Matrix matrix; };
struct InstanceSize { std::optional<double> width, height; };
struct Frame {
  Matrix matrix;
  std::optional<Clip> clip;
  double width, height;
  bool viewportNode;
  bool instance;
  bool empty;
  NSInteger target;
  InstanceSize instanceSize;
  std::optional<Matrix> rootOutput{};
};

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

inline std::optional<Frame> resolve(NSArray *nodes, NSUInteger index, Matrix matrix, double width, double height, double em,
                                    bool instanced=false, InstanceSize overrideSize={},
                                    UserRaycastMenuSVGPrimitives::Purpose purpose=UserRaycastMenuSVGPrimitives::Purpose::Paint, double ex=0) {
  using namespace UserRaycastMenuSVGGeometry;
  NSDictionary *node = nodes[index]; NSString *kind = node[@"kind"];
  Matrix local{1,0,0,1,0,0};
  if (node[@"transform"]) for (NSUInteger i=0; i<6; ++i) local[i]=[node[@"transform"][i] doubleValue];
  std::optional<Clip> clip;
  std::optional<Matrix> rootOutput;
  bool viewportNode=[kind isEqual:@"svg"] || ([kind isEqual:@"symbol"] && instanced);
  if (viewportNode) {
    double x=0,y=0,w=width,h=height; bool hasWidth=false,hasHeight=false,unused=false;
    std::optional<Box> box;
    if (node[@"viewBox"]) { NSArray *b=node[@"viewBox"]; box=Box{[b[0] doubleValue],[b[1] doubleValue],[b[2] doubleValue],[b[3] doubleValue]}; }
    // The image viewport is32px. Intrinsic dimensions determine its aspect;
    // absent dimensions use the viewBox ratio or this fixed image viewport.
    if (index==0 && box) { w=box->width; h=box->height; }
    if (overrideSize.width) { w=*overrideSize.width; hasWidth=true; }
    else if (!UserRaycastMenuSVGPrimitives::detail::axisLength(node,@"width",width,em,ex,w,w,hasWidth,true)) return std::nullopt;
    if (overrideSize.height) { h=*overrideSize.height; hasHeight=true; }
    else if (!UserRaycastMenuSVGPrimitives::detail::axisLength(node,@"height",height,em,ex,h,h,hasHeight,true)) return std::nullopt;
    if (index==0 && box) {
      if (hasWidth && !hasHeight) h=w*box->height/box->width;
      else if (hasHeight && !hasWidth) w=h*box->width/box->height;
    }
    if (!bounded(w)||!bounded(h)||w<0||h<0||w>4096||h>4096||w*h>8*1024*1024) return std::nullopt;
    if (!w || !h) return Frame{matrix,clip,w,h,viewportNode,false,true,-1,{}};
    if (index==0) {
      double scale=std::min(32/w,32/h);
      auto fit=multiply(matrix,Matrix{scale,0,0,scale,(32-w*scale)/2,(32-h*scale)/2}); if (!fit) return std::nullopt; matrix=*fit;
      rootOutput=matrix;
    } else {
      if (!UserRaycastMenuSVGPrimitives::detail::axisLength(node,@"x",width,em,ex,0,x,unused)
        || !UserRaycastMenuSVGPrimitives::detail::axisLength(node,@"y",height,em,ex,0,y,unused)) return std::nullopt;
    }
    auto transformed=multiply(matrix,local); if (!transformed) return std::nullopt;
    auto positioned=multiply(*transformed,Matrix{1,0,0,1,x,y}); if (!positioned) return std::nullopt;
    clip=Clip{Box{0,0,w,h},*positioned}; if (!boundary(*clip)) return std::nullopt;
    NSArray *aspect=node[@"aspect"];
    auto mapping=viewport(box,w,h,[aspect[0] doubleValue],[aspect[1] doubleValue],[aspect[2] unsignedIntValue]); if (!mapping) return std::nullopt;
    auto mapped=multiply(*positioned,*mapping); if (!mapped) return std::nullopt; matrix=*mapped;
    width=box ? box->width : w; height=box ? box->height : h;
  } else {
    auto transformed=multiply(matrix,local); if (!transformed) return std::nullopt; matrix=*transformed;
  }
  // A singular transform paints no area and must never reach CGContext's CTM.
  if (purpose==UserRaycastMenuSVGPrimitives::Purpose::Paint && matrix[0]*matrix[3]-matrix[1]*matrix[2]==0)
    return Frame{matrix,clip,width,height,viewportNode,false,true,-1,{}};
  bool instance=[kind isEqual:@"use"];
  NSInteger target=instance ? [node[@"link"] integerValue] : -1;
  InstanceSize instanceSize;
  if (instance) {
    if (target<0 && purpose==UserRaycastMenuSVGPrimitives::Purpose::Paint)
      return Frame{matrix,clip,width,height,viewportNode,true,true,target,{}};
    double x=0,y=0; bool unused=false;
    if (!UserRaycastMenuSVGPrimitives::detail::axisLength(node,@"x",width,em,ex,0,x,unused)
      || !UserRaycastMenuSVGPrimitives::detail::axisLength(node,@"y",height,em,ex,0,y,unused)) return std::nullopt;
    auto positioned=multiply(matrix,Matrix{1,0,0,1,x,y}); if (!positioned) return std::nullopt; matrix=*positioned;
    if (target>=0 && UserRaycastMenuSVG::one(nodes[NSUInteger(target)][@"kind"],@[@"svg",@"symbol"])) {
      double w=0,h=0; bool hasWidth=false,hasHeight=false;
      if (!UserRaycastMenuSVGPrimitives::detail::axisLength(node,@"width",width,em,ex,0,w,hasWidth,true)
        || !UserRaycastMenuSVGPrimitives::detail::axisLength(node,@"height",height,em,ex,0,h,hasHeight,true)) return std::nullopt;
      if (hasWidth) instanceSize.width=w;
      if (hasHeight) instanceSize.height=h;
    }
  }
  return Frame{matrix,clip,width,height,viewportNode,instance,false,target,instanceSize,rootOutput};
}
}
