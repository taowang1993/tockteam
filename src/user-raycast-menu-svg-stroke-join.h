#pragma once
#include "user-raycast-menu-svg-geometry.h"
#include <cstddef>

namespace UserRaycastMenuSVGStrokeJoin {
using Point=std::array<double,2>;
struct Polygon { std::array<Point,4> points{}; size_t count=0; };
inline Point subtract(Point a, Point b) { return {a[0]-b[0],a[1]-b[1]}; }
inline double dot(Point a, Point b) { return a[0]*b[0]+a[1]*b[1]; }
inline double cross(Point a, Point b) { return a[0]*b[1]-a[1]*b[0]; }
inline std::optional<Point> unit(Point value) {
  double length=std::hypot(value[0],value[1]);
  if (!std::isfinite(length) || !length) return {};
  return Point{value[0]/length,value[1]/length};
}
inline bool bounded(Point value) {
  return UserRaycastMenuSVGGeometry::bounded(value[0]) && UserRaycastMenuSVGGeometry::bounded(value[1]);
}
inline bool metrics(double width, double limit) {
  return UserRaycastMenuSVGGeometry::bounded(width) && width>0
    && UserRaycastMenuSVGGeometry::bounded(limit) && limit>=1;
}
// Only the region outside the bevel is added. SVG's clipping plane is h*limit
// from the vertex, h=width/2. No curve flattening or miter-tip extrapolation is
// needed: endpoint tangents define this join, including the reversal limit.
// The draft leaves exact reversal's parallel intersection undefined; this
// Host deliberately uses the continuous clipped-rectangle limit there.
inline std::optional<Polygon> clipped(Point at, Point incoming, Point outgoing, double width, double limit) {
  if (!bounded(at) || !metrics(width,limit)) return {};
  auto first=unit(incoming),second=unit(outgoing); if (!first || !second) return {};
  Point u=*first,v=*second; double turn=cross(u,v),alignment=dot(u,v);
  if (!turn && alignment>0) return Polygon{};
  double side=turn>=0 ? -1 : 1;
  Point a{-side*u[1],side*u[0]},b{-side*v[1],side*v[0]};
  // Normal sums are stable near straight; tangent differences near reversal.
  auto bisector=unit(alignment>=0 ? Point{a[0]+b[0],a[1]+b[1]} : subtract(u,v));
  if (!bisector) return {};
  Point e=*bisector; double cosine=std::clamp(dot(e,a),0.0,1.0),h=width/2;
  Polygon result;
  result.points[0]={h*a[0],h*a[1]};
  if (cosine*limit>=1) {
    result.count=3; result.points[1]={h*e[0]/cosine,h*e[1]/cosine};
  } else {
    double da=dot(e,u),db=-dot(e,v),distance=h*limit;
    if (!(da>0 && db>0)) return {};
    double ta=(distance-h*dot(e,a))/da,tb=(distance-h*dot(e,b))/db;
    if (!std::isfinite(ta) || !std::isfinite(tb) || ta<0 || tb<0) return {};
    result.count=4;
    result.points[1]={h*a[0]+ta*u[0],h*a[1]+ta*u[1]};
    result.points[2]={h*b[0]-tb*v[0],h*b[1]-tb*v[1]};
  }
  result.points[result.count-1]={h*b[0],h*b[1]};
  for (size_t i=0;i<result.count;++i) {
    result.points[i][0]+=at[0]; result.points[i][1]+=at[1];
    if (!bounded(result.points[i])) return {};
  }
  // Normalize the actual stored vertices. Translate and scale before the area
  // calculation, so large origins and very small widths do not dominate it.
  std::array<Point,4> relative{}; double extent=0,area=0;
  for (size_t i=1;i<result.count;++i) {
    relative[i]=subtract(result.points[i],result.points[0]);
    extent=std::max({extent,std::abs(relative[i][0]),std::abs(relative[i][1])});
  }
  if (!extent) return Polygon{};
  for (size_t i=1;i<result.count;++i) { relative[i][0]/=extent; relative[i][1]/=extent; }
  for (size_t i=1;i+1<result.count;++i) area+=cross(relative[i],relative[i+1]);
  if (!area) return Polygon{};
  if (area>0) std::reverse(result.points.begin(),result.points.begin()+result.count);
  return result;
}
enum class Command { Move, Line, Quadratic, Cubic, Close };
// One native centerline stream, after optional projection/dashing. Moves stay
// boundaries even at coincident positions. The caller reserves each input
// before reading it; this class reserves every polygon before Emit may grow.
struct Stream {
  double width,limit;
  bool valid,positioned=false,open=false,drawn=false;
  Point current{},start{},first{},last{};
  Stream(double w, double l):width(w),limit(l),valid(metrics(w,l)) {}
  template<class Reserve,class Emit> bool corner(Point at, Point incoming, Point outgoing, Reserve& reserve, Emit& emit) {
    auto polygon=clipped(at,incoming,outgoing,width,limit); if (!polygon) return false;
    return !polygon->count || (reserve(polygon->count+1) && emit(*polygon));
  }
  template<class Reserve,class Emit> bool segment(const Point *points, size_t count, Reserve& reserve, Emit& emit) {
    if (!positioned) return false;
    if (!open) { start=current; open=true; drawn=false; }
    std::optional<Point> begin,end;
    for (size_t i=0;i<count && !begin;++i) begin=unit(subtract(points[i],current));
    if (!begin) { current=points[count-1]; return true; }
    Point target=points[count-1];
    for (size_t i=count;i>0 && !end;--i) end=unit(subtract(target,i==1 ? current : points[i-2]));
    if (!end || (drawn && !corner(current,last,*begin,reserve,emit))) return false;
    if (!drawn) first=*begin;
    last=*end; current=target; drawn=true; return true;
  }
  template<class Reserve,class Emit> bool accept(Command kind, const Point *points, size_t count, Reserve&& reserve, Emit&& emit) {
    if (!valid) return false;
    size_t expected;
    switch (kind) {
      case Command::Move: case Command::Line: expected=1; break;
      case Command::Quadratic: expected=2; break;
      case Command::Cubic: expected=3; break;
      case Command::Close: expected=0; break;
      default: valid=false; return false;
    }
    if (count!=expected || (count && !points)) { valid=false; return false; }
    for (size_t i=0;i<count;++i) if (!bounded(points[i])) { valid=false; return false; }
    if (kind==Command::Move) {
      current=start=points[0]; positioned=open=true; drawn=false; return true;
    }
    if (kind!=Command::Close) return valid=segment(points,count,reserve,emit);
    if (!positioned) return valid=false;
    if (!open) return true;
    if (current!=start && !segment(&start,1,reserve,emit)) return valid=false;
    if (drawn && !corner(start,last,first,reserve,emit)) return valid=false;
    current=start; open=drawn=false; return true;
  }
};
}
