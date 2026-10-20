#pragma once
#include "user-raycast-menu-svg-stroke-endpoint.h"
#include <cstddef>
#include <limits>

namespace UserRaycastMenuSVGStrokeClip {
using Point=std::array<double,2>;
using Hom=std::array<double,3>;
struct Edge { std::array<Hom,3> points{}; bool curved=false; int source=-1; };
struct Corner { std::array<Edge,4> edges{}; size_t count=0; };
struct Contour { std::array<Edge,24> edges{}; size_t count=0; };
struct Plane { Point normal{}; double distance=0; };
inline double halfSum(double a, double b) {
  // Sum first when safe, preserving tiny same-sign values. Halve first only
  // when the sum could overflow; opposite signs cannot overflow their sum.
  if (std::signbit(a)!=std::signbit(b) || std::max(std::abs(a),std::abs(b))<=0x1.fffffffffffffp+1022)
    return (a+b)*.5;
  return a*.5+b*.5;
}
inline bool finite(Point p) { return std::isfinite(p[0]) && std::isfinite(p[1]); }
inline std::optional<Edge> edge(Point start, Point end, double sweep) {
  const double pi=std::acos(-1.0);
  if (!finite(start) || !finite(end) || !std::isfinite(sweep) || std::abs(sweep)>pi || (sweep && start==end)) return {};
  double w=1,s=0;
  if (sweep) {
    w=std::abs(sweep)==pi ? 0 : std::cos(sweep*.5);
    s=std::abs(sweep)==pi ? std::copysign(1.0,sweep) : std::sin(sweep*.5);
    if (!s) return {};
  }
  Point middle{halfSum(start[0],end[0]),halfSum(start[1],end[1])};
  Point halfChord{halfSum(end[0],-start[0]),halfSum(end[1],-start[1])};
  Point control{std::fma(s,halfChord[1],w*middle[0]),std::fma(-s,halfChord[0],w*middle[1])};
  if (!finite(control)) return {};
  return Edge{{Hom{start[0],start[1],1},Hom{control[0],control[1],w},Hom{end[0],end[1],1}},sweep!=0,-1};
}
// A complete corner has at most four edges, including at most two minor arcs.
// Homogeneous subdivision keeps the conic; no polygon approximation is used.
using Product=UserRaycastMenuSVGStrokeEndpoint::Product;
inline Product sum(Product a, Product b) {
  if (!a.value) return b;
  if (!b.value) return a;
  int exponent=std::max(a.exponent,b.exponent);
  double x=std::scalbn(a.value,a.exponent-exponent),y=std::scalbn(b.value,b.exponent-exponent);
  double total=x+y,z=total-x;
  double error=(x-(total-z))+(y-z)+std::scalbn(a.error,a.exponent-exponent)+std::scalbn(b.error,b.exponent-exponent);
  double value=total+error,residual=error-(value-total);
  if (!value) { value=residual; residual=0; }
  if (!value) return {};
  int shift=0; value=std::frexp(value,&shift);
  return {value,std::scalbn(residual,-shift),exponent+shift};
}
inline Product evaluate(Plane plane, Hom p) {
  using UserRaycastMenuSVGStrokeEndpoint::scaledProduct;
  std::array<Product,3> terms{scaledProduct(plane.normal[0],p[0]),scaledProduct(plane.normal[1],p[1]),scaledProduct(-plane.distance,p[2])};
  std::sort(terms.begin(),terms.end(),[](Product a,Product b) {
    if (!a.value || !b.value) return bool(a.value)>bool(b.value);
    return a.exponent>b.exponent;
  });
  // Cancel the largest terms before aligning a potentially tiny third term.
  return sum(sum(terms[0],terms[1]),terms[2]);
}
inline std::optional<std::array<double,3>> coefficients(const Edge& item, Plane plane) {
  std::array<Product,3> values{}; int exponent=std::numeric_limits<int>::min();
  for (size_t i=0;i<3;++i) {
    if (!item.curved && i==1) continue; // A line is defined by its endpoints.
    values[i]=evaluate(plane,item.points[i]);
    if (values[i].value) exponent=std::max(exponent,values[i].exponent);
  }
  std::array<double,3> result{};
  if (exponent==std::numeric_limits<int>::min()) return result;
  for (size_t i=0;i<3;++i) if (values[i].value) {
    result[i]=std::scalbn(values[i].value+values[i].error,values[i].exponent-exponent);
    if (!result[i]) return {}; // A meaningful coefficient cannot be represented on this scale.
  }
  return result;
}
struct Cuts { std::array<double,4> values{0,1,0,0}; size_t count=2; };
inline std::optional<Cuts> cuts(const std::array<double,3>& f, bool curved) {
  Cuts result;
  auto add=[&](double root) {
    if (!std::isfinite(root)) return false;
    if (root>0 && root<1) result.values[result.count++]=root;
    return true;
  };
  double a=curved ? (f[0]-f[1])+(f[2]-f[1]) : 0,b=curved ? 2*(f[1]-f[0]) : f[2]-f[0],c=f[0];
  if (!a) {
    if (b && !add(-c/b)) return {};
  } else {
    double ac=4*a*c,disc=std::fma(b,b,-ac)-std::fma(4*a,c,-ac);
    double uncertainty=16*std::numeric_limits<double>::epsilon()*(b*b+std::abs(ac));
    // Reject detected near-tangencies. This finite-precision guard is not an
    // exact predicate certificate for every possible binary64 input.
    if (disc && std::abs(disc)<=uncertainty) return {};
    if (disc==0) { if (!add(-b/(2*a))) return {}; }
    else if (disc>0) {
      double q=-.5*(b+std::copysign(std::sqrt(disc),b));
      if (!add(q/a) || !add(c/q)) return {};
    }
  }
  std::sort(result.values.begin(),result.values.begin()+result.count);
  result.count=size_t(std::unique(result.values.begin(),result.values.begin()+result.count)-result.values.begin());
  return result;
}
inline std::optional<bool> inside(const std::array<double,3>& f, bool curved, double t) {
  if (!f[0] && !f[2] && (!curved || !f[1])) return true; // Retain coincident boundary edges.
  double u=1-t,a=f[0]*u,b=curved ? 2*u*t*f[1] : 0,c=f[2]*t;
  double value=curved ? std::fma(u,a,std::fma(t,c,b)) : a+c;
  double magnitude=curved ? std::abs(u*a)+std::abs(b)+std::abs(t*c) : std::abs(a)+std::abs(c);
  if (std::abs(value)<=32*std::numeric_limits<double>::epsilon()*magnitude) return {};
  return value<0;
}
inline Hom interpolate(Hom a, Hom b, double t) {
  Hom result{};
  for (size_t i=0;i<3;++i) result[i]=std::fma(t,b[i],(1-t)*a[i]);
  return result;
}
inline std::array<Edge,2> split(const Edge& item, double t) {
  Hom a=interpolate(item.points[0],item.points[1],t),b=interpolate(item.points[1],item.points[2],t),middle=interpolate(a,b,t);
  return {Edge{{item.points[0],a,middle},item.curved,item.source},Edge{{middle,b,item.points[2]},item.curved,item.source}};
}
inline Point endpoint(const Edge& item, size_t i) { return {item.points[i][0],item.points[i][1]}; }
inline std::optional<Edge> normalized(Edge item) {
  double first=item.points[0][2],last=item.points[2][2];
  if (!(first>0 && last>0)) return {};
  double middle=std::sqrt(first)*std::sqrt(last);
  std::array<double,3> divisors{first,middle,last};
  for (size_t i=0;i<3;++i) for (size_t axis=0;axis<3;++axis) {
    item.points[i][axis]/=divisors[i];
    if (!std::isfinite(item.points[i][axis])) return {};
  }
  item.points[0][2]=item.points[2][2]=1;
  if (!item.curved) {
    auto line=edge(endpoint(item,0),endpoint(item,2),0);
    if (!line) return {};
    line->source=item.source; return line;
  }
  if (endpoint(item,0)==endpoint(item,2)) return {};
  return item;
}
inline bool valid(const Edge& item) {
  for (const Hom& p:item.points) for (double value:p) if (!std::isfinite(value)) return false;
  if (item.points[0][2]!=1 || item.points[2][2]!=1 || item.points[1][2]<0 || item.points[1][2]>1) return false;
  if (item.curved) return endpoint(item,0)!=endpoint(item,2);
  auto line=edge(endpoint(item,0),endpoint(item,2),0);
  return line && line->points==item.points;
}
inline bool withinBounds(const Edge& item) {
  if (!item.curved) return true;
  // For a valid conic the denominator is positive. A signed coordinate is
  // bounded iff numerator-limit*denominator stays nonpositive. With negative
  // endpoint coefficients and a positive middle one, its maximum has the
  // sign of f1^2-f0*f2. Equality retains an exact boundary tangency.
  for (size_t axis=0;axis<2;++axis) for (double sign:{-1.0,1.0}) {
    std::array<double,3> f{};
    for (size_t i=0;i<3;++i) f[i]=std::fma(-UserRaycastMenuSVGGeometry::coordinateLimit,item.points[i][2],sign*item.points[i][axis]);
    if (f[0]>0 || f[2]>0) return false;
    if (f[1]<=0) continue;
    auto determinant=UserRaycastMenuSVGStrokeEndpoint::scaledCross({f[1],f[0]},{f[2],f[1]});
    if (determinant.value>0) return false;
  }
  return true;
}
template<class Reserve> std::optional<Contour> clipped(const Corner& corner, Plane plane, Reserve& reserve) {
  // Reserve the entire fixed output before inspecting/subdividing inputs.
  // Four edges and six cuts give at most ten intervals and ten connectors.
  // This is local admission accounting, not a native-output or CPU-time bound.
  if (!reserve(24) || corner.count>4 || !finite(plane.normal) || (!plane.normal[0] && !plane.normal[1]) || !std::isfinite(plane.distance)) return {};
  size_t curves=0;
  for (size_t i=0;i<corner.count;++i) {
    const Edge& item=corner.edges[i];
    if (!valid(item) || endpoint(item,2)!=endpoint(corner.edges[(i+1)%corner.count],0)) return {};
    curves+=item.curved;
  }
  if (curves>2) return {};
  Contour result;
  auto append=[&](const Edge& item) {
    if (!item.curved && endpoint(item,0)==endpoint(item,2)) return true;
    if (result.count==result.edges.size()) return false;
    result.edges[result.count++]=item; return true;
  };
  auto retain=[&](const Edge& item) {
    if (result.count && endpoint(result.edges[result.count-1],2)!=endpoint(item,0)) {
      auto connector=edge(endpoint(result.edges[result.count-1],2),endpoint(item,0),0);
      if (!connector || !append(*connector)) return false;
    }
    return append(item);
  };
  for (size_t i=0;i<corner.count;++i) {
    Edge remaining=corner.edges[i]; remaining.source=int(i);
    auto f=coefficients(remaining,plane); if (!f) return {};
    auto partitions=cuts(*f,remaining.curved); if (!partitions) return {};
    double previous=0;
    for (size_t j=1;j<partitions->count;++j) {
      double end=partitions->values[j],mid=halfSum(previous,end);
      if (!(mid>previous && mid<end)) return {};
      auto keep=inside(*f,remaining.curved,mid); if (!keep) return {};
      Edge part=remaining;
      if (end<1) {
        double local=(end-previous)/(1-previous);
        if (!(local>0 && local<1)) return {};
        auto pieces=split(remaining,local); part=pieces[0]; remaining=pieces[1];
      }
      if (*keep) {
        auto item=normalized(part);
        if (!item || !retain(*item)) return {};
      }
      previous=end;
    }
  }
  if (result.count && endpoint(result.edges[result.count-1],2)!=endpoint(result.edges[0],0)) {
    auto connector=edge(endpoint(result.edges[result.count-1],2),endpoint(result.edges[0],0),0);
    if (!connector || !append(*connector)) return {};
  }
  // Removed chains are replaced in traversal order. Overlapping/retraced
  // connectors on the clipping line cancel by winding, including separate
  // kept components. Boundary rasterization remains the native caller's job.
  return result;
}
}
