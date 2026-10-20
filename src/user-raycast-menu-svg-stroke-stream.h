#pragma once
#include "user-raycast-menu-svg-stroke-emit.h"

namespace UserRaycastMenuSVGStrokeStream {
using Point=UserRaycastMenuSVGStrokeEmit::Point;
template<class Reserve> std::optional<UserRaycastMenuSVGStrokeEmit::Plan> cap(Point at,Point outward,double width,int type,bool point,Reserve& reserve) {
  namespace Clip=UserRaycastMenuSVGStrokeClip;
  namespace Endpoint=UserRaycastMenuSVGStrokeEndpoint;
  // Four source slots cover every cap. The command planner owns the later
  // contour scan and exact command-storage reservations.
  if (!reserve(4) || type<0 || type>2 || !Endpoint::bounded(at) || !Clip::finite(outward)
    || !UserRaycastMenuSVGGeometry::bounded(width) || !(width>0)) return {};
  double h=width/2,scale=std::max({std::abs(at[0]),std::abs(at[1]),h});
  double tolerance=std::max(128*std::numeric_limits<double>::epsilon()*scale,128*std::numeric_limits<double>::denorm_min());
  if (!(h>tolerance)) return {};
  Clip::Contour contour;
  std::array<double,4> radii{};
  if (!type) return UserRaycastMenuSVGStrokeEmit::prepare(contour,radii,reserve);
  Point d{1,0};
  if (!point) {
    auto direction=Endpoint::direction(outward); if (!direction) return {};
    d=direction->tangent;
  }
  Point n{-d[1],d[0]};
  auto position=[&](Point local) { return Point{std::fma(h,local[0],at[0]),std::fma(h,local[1],at[1])}; };
  auto append=[&](Point start,Point end,double sweep,int source) {
    auto edge=Clip::edge(start,end,sweep);
    if (!edge || contour.count==4) return false;
    for (const auto& p:edge->points) if (!Endpoint::bounded({p[0],p[1]})) return false;
    if (!Clip::withinBounds(*edge)) return false;
    edge->source=source; contour.edges[contour.count++]=*edge; return true;
  };
  if (type==1) {
    // A terminal cap is the outward half-disc. A directionless drawable
    // point has a full disc with no invented orientation.
    Point start=position(point ? Point{1,0} : n),end=position(point ? Point{-1,0} : Point{-n[0],-n[1]});
    double sweep=-std::acos(-1.0);
    if (!append(start,end,sweep,0) || !append(end,start,point ? sweep : 0,point ? 1 : -1)) return {};
    radii[0]=h; if (point) radii[1]=h;
  } else {
    std::array<Point,4> vertices{};
    if (point) vertices={position({-1,-1}),position({-1,1}),position({1,1}),position({1,-1})};
    else vertices={position(n),position({n[0]+d[0],n[1]+d[1]}),position({d[0]-n[0],d[1]-n[1]}),position({-n[0],-n[1]})};
    for (Point vertex:vertices) if (!Endpoint::bounded(vertex)) return {};
    // Check the stored vertices, whose rounding can differ from the ideal
    // rectangle. Every turn must remain resolved, convex and clockwise.
    for (size_t i=0;i<4;++i) {
      auto a=Endpoint::subtract(vertices[(i+1)%4],vertices[i]),b=Endpoint::subtract(vertices[(i+2)%4],vertices[(i+1)%4]);
      if (!(Endpoint::scaledCross(a,b).value<0) || !append(vertices[i],vertices[(i+1)%4],0,-1)) return {};
    }
  }
  return UserRaycastMenuSVGStrokeEmit::prepare(contour,radii,reserve);
}
}
