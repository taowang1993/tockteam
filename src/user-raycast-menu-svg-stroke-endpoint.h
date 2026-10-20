#pragma once
#include "user-raycast-menu-svg-geometry.h"
#include <cstddef>

namespace UserRaycastMenuSVGStrokeEndpoint {
using Point=std::array<double,2>;
struct Endpoint { Point tangent{}; double bend=0; };
struct Segment { Endpoint first{},last{}; bool drawn=false; };
// Bend is signed centerline curvature times half-width, saturated at +/-1.
// Only supplied coordinates are inspected; no native path or font APIs run.
inline Point subtract(Point a, Point b) { return {a[0]-b[0],a[1]-b[1]}; }
inline bool bounded(Point p) {
  return UserRaycastMenuSVGGeometry::bounded(p[0]) && UserRaycastMenuSVGGeometry::bounded(p[1]);
}
struct Direction { Point tangent,chord; double scale,length; };
inline std::optional<Direction> direction(Point edge) {
  double scale=std::max(std::abs(edge[0]),std::abs(edge[1]));
  if (!scale) return {};
  Point scaled{edge[0]/scale,edge[1]/scale};
  // A nonzero component that cannot survive normalization is unsupported;
  // dropping it could turn a real corner into an apparently straight join.
  if ((edge[0] && !scaled[0]) || (edge[1] && !scaled[1])) return {};
  double length=std::hypot(scaled[0],scaled[1]);
  return Direction{{scaled[0]/length,scaled[1]/length},edge,scale,length};
}
struct Product { double value=0,error=0; int exponent=0; };
inline Product scaledProduct(double a, double b) {
  if (!a || !b) return {};
  int ae=0,be=0;
  double am=std::frexp(a,&ae),bm=std::frexp(b,&be),value=am*bm;
  return {value,std::fma(am,bm,-value),ae+be};
}
inline Product scaledCross(Point a, Point b) {
  auto p=scaledProduct(a[0],b[1]),q=scaledProduct(a[1],b[0]);
  if (!p.value && !q.value) return {};
  int exponent=!p.value ? q.exponent : !q.value ? p.exponent : std::max(p.exponent,q.exponent);
  double pv=std::scalbn(p.value,p.exponent-exponent),qv=std::scalbn(q.value,q.exponent-exponent);
  double pe=std::scalbn(p.error,p.exponent-exponent),qe=std::scalbn(q.error,q.exponent-exponent);
  return {(pv-qv)+(pe-qe),0,exponent};
}
inline double bend(const Direction& edge, Point other, double halfWidth, double factor) {
  // Cross the original chords: rounded unit tangents can introduce curvature
  // into exactly collinear controls. Keep each product's power of two separate
  // so neither a tiny transverse component nor a cancellation is lost early.
  auto determinant=scaledCross(edge.chord,other);
  if (!determinant.value) return 0;
  // k*h = factor*cross(edge,other)*h/|edge|^3. Raw curvature can
  // overflow even when this width-normalized bend is .5.
  int de=0,he=0,se=0,adjustment=0;
  double dm=std::frexp(determinant.value,&de),hm=std::frexp(halfWidth,&he),sm=std::frexp(edge.scale,&se);
  double length=sm*edge.length;
  double mantissa=factor*dm*hm/(length*length*length);
  mantissa=std::frexp(mantissa,&adjustment);
  int exponent=determinant.exponent+de+he-3*se+adjustment;
  if (exponent>=1) return std::signbit(mantissa) ? -1 : 1;
  double result=std::scalbn(mantissa,exponent);
  return result==0 ? 0 : result;
}
inline std::optional<Segment> endpoints(Point start, const Point *points, size_t count, double halfWidth) {
  if (!count || count>3 || !points || !bounded(start)
    || !UserRaycastMenuSVGGeometry::bounded(halfWidth) || halfWidth<=0) return {};
  std::array<Point,4> controls{}; controls[0]=start;
  for (size_t i=0;i<count;++i) {
    if (!bounded(points[i])) return {};
    controls[i+1]=points[i];
  }
  std::optional<Direction> first,last;
  for (size_t i=1;i<=count && !first;++i) {
    Point chord=subtract(controls[i],start); first=direction(chord);
    if (!first && (chord[0] || chord[1])) return {};
  }
  if (!first) return Segment{};
  for (size_t i=count;i>0 && !last;--i) {
    Point chord=subtract(controls[count],controls[i-1]); last=direction(chord);
    if (!last && (chord[0] || chord[1])) return {};
  }
  Segment result{{first->tangent,0},{last->tangent,0},true};
  if (count==1) return result;
  double factor=count==2 ? .5 : 2.0/3.0;
  auto begin=direction(subtract(controls[1],start));
  auto end=direction(subtract(controls[count],controls[count-1]));
  // A zero endpoint derivative borrows its limiting control-chord tangent.
  // Its zero join bend is an explicit construction policy, not a differential
  // curvature claim about the original singular curve.
  if (begin) result.first.bend=bend(*begin,subtract(controls[2],controls[1]),halfWidth,factor);
  if (end) result.last.bend=bend(*end,subtract(controls[count-2],controls[count-1]),halfWidth,factor);
  return result;
}
}
