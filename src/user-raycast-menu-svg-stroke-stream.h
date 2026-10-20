#pragma once
#include "user-raycast-menu-svg-stroke-emit.h"
#include "user-raycast-menu-svg-stroke-arcs.h"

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
using Command=UserRaycastMenuSVGStrokeJoin::Command;
struct Strip { Point start{}; std::array<Point,3> points{}; size_t count=0; };
struct Stream {
  using End=UserRaycastMenuSVGStrokeEndpoint::Endpoint;
  double width,limit;
  int capCode;
  bool valid,finished=false,positioned=false,open=false,drawn=false,hadSegment=false;
  Point current{},start{};
  End first{},last{};
  Stream(double w,double l,int c)
    :width(w),limit(l),capCode(c),valid(UserRaycastMenuSVGStrokeJoin::metrics(w,l) && w/2>0 && c>=0 && c<=2) {}
private:
  // Sinks synchronously copy into a private builder. The caller publishes
  // only after successful finish, discarding all prior output on failure.
  template<class SupplementSink>
  bool put(const std::optional<UserRaycastMenuSVGStrokeEmit::Plan>& plan,SupplementSink& sink) {
    return plan && (!plan->count || sink(*plan));
  }
  template<class Reserve,class SupplementSink>
  bool corner(Point at,End incoming,End outgoing,Reserve& reserve,SupplementSink& sink) {
    auto join=UserRaycastMenuSVGStrokeArcs::joined(at,incoming,outgoing,width,limit,reserve);
    return join && put(UserRaycastMenuSVGStrokeEmit::prepare(join->contour,join->radii,reserve),sink);
  }
  template<class Reserve,class SupplementSink>
  bool endCap(Point at,Point outward,bool point,Reserve& reserve,SupplementSink& sink) {
    return !capCode || put(cap(at,outward,width,capCode,point,reserve),sink);
  }
  template<class Reserve,class SupplementSink>
  bool flush(Reserve& reserve,SupplementSink& sink) {
    if (!open) return true;
    if (drawn) {
      if (!endCap(start,{-first.tangent[0],-first.tangent[1]},false,reserve,sink)
        || !endCap(current,last.tangent,false,reserve,sink)) return false;
    } else if (hadSegment && !endCap(start,{0,0},true,reserve,sink)) return false;
    open=drawn=hadSegment=false; first=last={}; return true;
  }
  template<class Reserve,class StripSink,class SupplementSink>
  bool segment(const Point *points,size_t count,Reserve& reserve,StripSink& strip,SupplementSink& sink) {
    if (!positioned) return false;
    if (!open) { start=current; open=true; drawn=hadSegment=false; first=last={}; }
    auto geometry=UserRaycastMenuSVGStrokeEndpoint::endpoints(current,points,count,width/2);
    if (!geometry) return false;
    hadSegment=true;
    if (!geometry->drawn) { current=points[count-1]; return true; }
    if (drawn && !corner(current,last,geometry->first,reserve,sink)) return false;
    Strip item; item.start=current; item.count=count;
    std::copy_n(points,count,item.points.begin());
    if (!reserve(2) || !strip(item)) return false;
    if (!drawn) first=geometry->first;
    last=geometry->last; current=points[count-1]; drawn=true; return true;
  }
  // As in the existing native collector, the caller reserves each input
  // before reading its ephemeral points. This helper admits derived output.
public:
  template<class Reserve,class StripSink,class SupplementSink>
  bool accept(Command kind,const Point *points,size_t count,Reserve& reserve,StripSink& strip,SupplementSink& sink) {
    if (!valid || finished) return valid=false;
    try {
      size_t expected=0;
      switch (kind) {
        case Command::Move: case Command::Line: expected=1; break;
        case Command::Quadratic: expected=2; break;
        case Command::Cubic: expected=3; break;
        case Command::Close: break;
        default: return valid=false;
      }
      if (count!=expected || (count && !points)) return valid=false;
      for (size_t i=0;i<count;++i) if (!UserRaycastMenuSVGStrokeEndpoint::bounded(points[i])) return valid=false;
      if (kind==Command::Move) {
        if (!flush(reserve,sink)) return valid=false;
        current=start=points[0]; positioned=open=true; drawn=hadSegment=false; first=last={}; return true;
      }
      if (kind!=Command::Close) return valid=segment(points,count,reserve,strip,sink);
      if (!positioned) return valid=false;
      if (!open) return true;
      hadSegment=true; // An explicit zero Close is drawable, unlike Move-only.
      if (current!=start && !segment(&start,1,reserve,strip,sink)) return valid=false;
      if (drawn) {
        if (!corner(start,last,first,reserve,sink)) return valid=false;
      } else if (!endCap(start,{0,0},true,reserve,sink)) return valid=false;
      current=start; open=drawn=hadSegment=false; first=last={}; return true;
    } catch (...) { return valid=false; }
  }
  template<class Reserve,class SupplementSink>
  bool finish(Reserve& reserve,SupplementSink& sink) {
    if (!valid) return false;
    if (finished) return true;
    try {
      if (!flush(reserve,sink)) return valid=false;
      finished=true; return true;
    } catch (...) { return valid=false; }
  }
};
}
