#pragma once
#include "user-raycast-menu-svg-stroke-clip.h"
#include "user-raycast-menu-svg-stroke-join.h"

namespace UserRaycastMenuSVGStrokeArcs {
using Point=UserRaycastMenuSVGStrokeClip::Point;
using Endpoint=UserRaycastMenuSVGStrokeEndpoint::Endpoint;
struct Join { UserRaycastMenuSVGStrokeClip::Contour contour{}; std::array<double,4> radii{}; };
inline bool withinBounds(const UserRaycastMenuSVGStrokeClip::Edge& item) {
  if (!item.curved) return true;
  // The conic denominator is positive. Each signed coordinate stays below
  // the limit iff its numerator minus limit*denominator stays nonpositive.
  // With nonpositive endpoint coefficients and a positive middle coefficient,
  // that quadratic's maximum has the sign of f1^2-f0*f2.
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
inline bool valid(Endpoint value) {
  return UserRaycastMenuSVGStrokeClip::finite(value.tangent) && std::isfinite(value.bend) && std::abs(value.bend)<=1;
}
inline double dot(Point a, Point b) { return a[0]*b[0]+a[1]*b[1]; }
inline Point subtract(Point a, Point b) { return {a[0]-b[0],a[1]-b[1]}; }
inline std::optional<double> minorSweep(Point tangent, Point chord) {
  double scale=std::max(std::abs(chord[0]),std::abs(chord[1]));
  if (!scale || !std::isfinite(scale)) return {};
  chord={chord[0]/scale,chord[1]/scale};
  double progress=dot(tangent,chord); if (progress<0) return {};
  auto turn=UserRaycastMenuSVGStrokeEndpoint::scaledCross(tangent,chord);
  return 2*std::atan2(std::scalbn(turn.value,turn.exponent),progress);
}
struct Intersection { Point at{}; bool found=false; };
inline std::optional<Intersection> intersection(Point v, double k1, double k2) {
  Point axis{k1*v[1],std::fma(-k1,v[0],k2)};
  auto direction=UserRaycastMenuSVGStrokeEndpoint::direction(axis);
  if (!direction) {
    if (axis[0] || axis[1]) return {};
    return Intersection{}; // Concentric circles need radius adjustment.
  }
  double distance=((k1-k2)/direction->scale)/direction->length;
  Point base{distance*direction->tangent[0],distance*direction->tangent[1]},d{-direction->tangent[1],direction->tangent[0]};
  if (!UserRaycastMenuSVGStrokeClip::finite(base)) return {};
  double extent=std::max({1.0,std::abs(base[0]),std::abs(base[1])});
  Point scaled{base[0]/extent,base[1]/extent},n=k1 ? Point{0,1} : Point{-v[1],v[0]};
  double k=k1 ? k1 : k2,a=k*extent,b=2*std::fma(a,dot(scaled,d),-dot(n,d));
  double c=std::fma(a,dot(scaled,scaled),-2*dot(n,scaled)-(2+k)/extent);
  if (!std::isfinite(a) || !std::isfinite(b) || !std::isfinite(c)) return {};
  double coefficientScale=std::max({std::abs(a),std::abs(b),std::abs(c)}),oldA=a;
  a/=coefficientScale; b/=coefficientScale; c/=coefficientScale;
  if (!a && oldA) return {};
  double ac=4*a*c,disc=std::fma(b,b,-ac)-std::fma(4*a,c,-ac);
  if (disc && std::abs(disc)<=16*std::numeric_limits<double>::epsilon()*(b*b+std::abs(ac))) return {};
  if (disc<0) return Intersection{};
  std::array<double,2> roots{}; size_t count=1;
  if (!disc) roots[0]=-b/(2*a);
  else {
    double q=-.5*(b+std::copysign(std::sqrt(disc),b));
    roots={q/a,c/q}; count=2;
  }
  Intersection result; double nearest=std::numeric_limits<double>::infinity();
  Point aPoint{0,-1},bPoint{v[1],-v[0]},backward{-v[0],-v[1]};
  for (size_t i=0;i<count;++i) {
    double root=roots[i]; if (!std::isfinite(root)) continue;
    Point point{extent*std::fma(root,d[0],scaled[0]),extent*std::fma(root,d[1],scaled[1])};
    if (!UserRaycastMenuSVGStrokeClip::finite(point) || !minorSweep({1,0},subtract(point,aPoint)) || !minorSweep(backward,subtract(point,bPoint))) continue;
    if (!result.found || std::abs(root)<nearest || (std::abs(root)==nearest && point[0]>result.at[0])) {
      result={point,true}; nearest=std::abs(root);
    }
  }
  return result;
}
inline std::optional<double> physicalRadius(double h, double k) {
  if (!k) return 0;
  auto numerator=UserRaycastMenuSVGStrokeEndpoint::scaledProduct(h,1+k);
  int exponent=0; double denominator=std::frexp(std::abs(k),&exponent);
  double radius=std::scalbn((numerator.value+numerator.error)/denominator,numerator.exponent-exponent);
  if (!(radius>0) || !std::isfinite(radius)) return {};
  return radius;
}
struct Adjusted { Point at{}; std::array<double,2> radii{}; bool rectangle=false; };
inline std::optional<Adjusted> adjusted(Point v, double k1, double k2) {
  if (!v[1] && v[0]<0 && k1<=0 && k2<=0) return Adjusted{{},{},true};
  auto r1=physicalRadius(1,k1),r2=physicalRadius(1,k2); if (!r1 || !r2) return {};
  Point a{0,-1},b{v[1],-v[0]},n1{0,1},n2{-v[1],v[0]};
  if (!k1 || !k2) {
    if ((k1 ? k1 : k2)>=0) return {};
    if (!v[1] && v[0]<0) return Adjusted{{},{},true};
    double ratio=v[0]>=0 ? v[1]/(1+v[0]) : (1-v[0])/v[1],radius=ratio*ratio;
    if (!(radius>(k1 ? *r1 : *r2)) || !std::isfinite(radius)) return {};
    Point center=k1 ? Point{0,-1-radius} : Point{b[0]-n2[0]*radius,b[1]-n2[1]*radius};
    Point normal=k1 ? n2 : n1;
    double distance=dot(normal,center)+1;
    Point point{std::fma(-normal[0],distance,center[0]),std::fma(-normal[1],distance,center[1])};
    if (!UserRaycastMenuSVGStrokeClip::finite(point)) return {};
    return Adjusted{point,k1 ? std::array<double,2>{radius,0} : std::array<double,2>{0,radius}};
  }
  std::array<Point,2> q{Point{0,std::copysign(1.0,k1)},Point{std::copysign(1.0,k2)*n2[0],std::copysign(1.0,k2)*n2[1]}};
  std::array<double,2> radii{*r1,*r2};
  auto centers=[&]() { return std::array<Point,2>{Point{a[0]+q[0][0]*radii[0],a[1]+q[0][1]*radii[0]},Point{b[0]+q[1][0]*radii[1],b[1]+q[1][1]*radii[1]}}; };
  auto center=centers(); double scale=std::max({1.0,radii[0],radii[1]});
  Point d{center[1][0]/scale-center[0][0]/scale,center[1][1]/scale-center[0][1]/scale};
  double length=std::hypot(d[0],d[1]),sum=radii[0]/scale+radii[1]/scale,difference=std::abs(radii[0]-radii[1])/scale;
  bool external=length>sum,internal=length<difference;
  if (!external && !internal) return {}; // Intersections outside the forward arcs are unsupported.
  double boundary=external ? sum : difference;
  if (std::abs(length-boundary)<=32*std::numeric_limits<double>::epsilon()*(length+boundary)) return {};
  size_t big=radii[0]>radii[1] ? 0 : 1,small=1-big;
  Point w{},axis{};
  if (external) {
    w=subtract(q[1],q[0]); axis={q[0][0]+q[1][0],q[0][1]+q[1][1]};
  } else {
    if (big==1) d={-d[0],-d[1]};
    w={q[small][0]+q[big][0],q[small][1]+q[big][1]}; axis=subtract(q[small],q[big]);
  }
  double norm=std::hypot(axis[0],axis[1]),aa=-norm*norm;
  if (norm && !aa) return {};
  double bb=2*dot(d,w)+(external ? -4*sum : 4*difference),rr=external ? sum : difference;
  double cc=std::fma(d[0],d[0],std::fma(d[1],d[1],-rr*rr));
  if ((external && !(cc>0)) || (internal && !(cc<0))) return {};
  if (!aa && external && bb>=0) {
    if (!v[1] && v[0]<0 && k1<0 && k2<0) return Adjusted{{},{},true};
    return {};
  }
  double ac=4*aa*cc,disc=std::fma(bb,bb,-ac)-std::fma(4*aa,cc,-ac);
  if (disc<0 || (disc && disc<=16*std::numeric_limits<double>::epsilon()*(bb*bb+std::abs(ac)))) return {};
  double root=std::sqrt(disc),delta=0;
  if (internal) delta=-2*cc/(bb+root);
  else if (!aa) delta=-cc/bb;
  else if (bb>=0) delta=(-bb-root)/(2*aa);
  else delta=2*cc/(-bb+root);
  if (!(delta>0) || !std::isfinite(delta) || (internal && delta>difference*.5)) return {};
  delta*=scale;
  if (!std::isfinite(delta)) return {};
  if (external) { radii[0]+=delta; radii[1]+=delta; }
  else { radii[big]-=delta; radii[small]+=delta; if (!(radii[big]>1)) return {}; }
  if (!(radii[0]>0 && radii[1]>0) || !std::isfinite(radii[0]) || !std::isfinite(radii[1])) return {};
  center=centers(); Point point{};
  if (external) {
    double scale=std::max(radii[0],radii[1]),fraction=(radii[0]/scale)/(radii[0]/scale+radii[1]/scale);
    point={std::fma(fraction,center[1][0],(1-fraction)*center[0][0]),std::fma(fraction,center[1][1],(1-fraction)*center[0][1])};
  } else {
    Point difference{center[small][0]/scale-center[big][0]/scale,center[small][1]/scale-center[big][1]/scale};
    auto direction=UserRaycastMenuSVGStrokeEndpoint::direction(difference); if (!direction) return {};
    point={std::fma(direction->tangent[0],radii[big],center[big][0]),std::fma(direction->tangent[1],radii[big],center[big][1])};
  }
  if (!UserRaycastMenuSVGStrokeClip::finite(point)) return {};
  return Adjusted{point,radii};
}
struct Reference { UserRaycastMenuSVGStrokeClip::Plane plane{}; bool cut=false; };
inline std::optional<Reference> reference(Point point, double c, double s, double limit) {
  auto bisector=UserRaycastMenuSVGStrokeEndpoint::direction(c>=0 ? Point{s,-1-c} : Point{1-c,-s});
  if (!bisector) return {};
  Point e=bisector->tangent,n{-e[1],e[0]};
  double along=dot(e,point),across=dot(n,point),radius=std::hypot(point[0],point[1]);
  if (along<0 || !radius || !std::isfinite(radius)) return {};
  double angle=std::atan2(across,along),factor=angle ? angle/std::sin(angle) : 1;
  if (radius<=limit/factor) return Reference{};
  // The reference circle passes through the vertex, tangent to the outer
  // bisector. Evaluate its tangent and normal distance at arc length limit.
  double curvature=2*(across/radius)/radius;
  if (across && !curvature) return {};
  double sweep=curvature*limit,sine=std::sin(sweep),cosine=std::cos(sweep);
  double distance=limit*(sweep ? sine/sweep : 1);
  Point normal{std::fma(e[0],cosine,n[0]*sine),std::fma(e[1],cosine,n[1]*sine)};
  if (!UserRaycastMenuSVGStrokeClip::finite(normal) || !std::isfinite(distance) || distance<0) return {};
  return Reference{{normal,distance},true};
}
template<class Reserve> std::optional<Join> joined(Point at, Endpoint incoming, Endpoint outgoing, double width, double limit, Reserve& reserve) {
  using namespace UserRaycastMenuSVGStrokeClip;
  if (!reserve(28) || !UserRaycastMenuSVGStrokeJoin::bounded(at) || !UserRaycastMenuSVGStrokeJoin::metrics(width,limit) || !valid(incoming) || !valid(outgoing)) return {};
  auto first=UserRaycastMenuSVGStrokeEndpoint::direction(incoming.tangent),last=UserRaycastMenuSVGStrokeEndpoint::direction(outgoing.tangent);
  double h=width/2; if (!first || !last || !h) return {};
  Point u=first->tangent,v=last->tangent;
  auto determinant=UserRaycastMenuSVGStrokeEndpoint::scaledCross(u,v);
  double turn=std::scalbn(determinant.value,determinant.exponent),alignment=std::clamp(dot(u,v),-1.0,1.0);
  if (!turn && alignment>0) return Join{};
  double orientation=turn<0 ? -1 : 1,unit=std::hypot(alignment,turn),c=alignment/unit,s=std::abs(turn)/unit;
  Point a{0,-1},b{s,-c}; Join result;
  auto append=[&](Point start,Point end,double sweep,int source) {
    auto item=edge(start,end,sweep);
    if (!item || result.contour.count==result.contour.edges.size()) return false;
    item->source=source; result.contour.edges[result.contour.count++]=*item; return true;
  };
  // Complete corner bases include the vertex-to-offset radial boundaries.
  if (!incoming.bend && !outgoing.bend) {
    if (!s && c<0) {
      std::array<Point,4> points{a,Point{limit,-1},Point{limit,1},b};
      for (size_t i=0;i<4;++i) if (!append(points[i],points[(i+1)%4],0,-1)) return {};
    } else {
      auto polygon=UserRaycastMenuSVGStrokeJoin::clipped({0,0},{1,0},{c,s},2,limit);
      if (!polygon || polygon->count<3 || polygon->count>4) return {};
      std::array<Point,5> points{}; size_t count=polygon->count+1;
      for (size_t i=0;i<polygon->count;++i) points[i+1]=polygon->points[polygon->count-1-i];
      std::array<int,5> sources=count==4 ? std::array<int,5>{0,1,2,3,0} : std::array<int,5>{0,1,-1,2,3};
      for (size_t i=0;i<count;++i) if (!append(points[i],points[(i+1)%count],0,sources[i])) return {};
    }
  } else if (std::abs(incoming.bend)==1 || std::abs(outgoing.bend)==1) {
    if (!append({0,0},a,0,0) || !append(a,b,std::atan2(s,c),1) || !append(b,{0,0},0,2)) return {};
    result.radii[1]=h;
  } else {
    double k1=orientation*incoming.bend,k2=orientation*outgoing.bend;
    auto meeting=intersection({c,s},k1,k2); if (!meeting) return {};
    std::optional<Adjusted> adjustment;
    if (!meeting->found) { adjustment=adjusted({c,s},k1,k2); if (!adjustment) return {}; }
    if (adjustment && adjustment->rectangle) {
      std::array<Point,4> points{a,Point{limit,-1},Point{limit,1},b};
      for (size_t i=0;i<4;++i) if (!append(points[i],points[(i+1)%4],0,-1)) return {};
    } else {
      Point point=adjustment ? adjustment->at : meeting->at;
      auto firstSweep=minorSweep({1,0},subtract(point,a)),lastSweep=minorSweep({-c,-s},subtract(point,b));
      if (!firstSweep || !lastSweep || (k1 && (!*firstSweep || std::signbit(*firstSweep)!=std::signbit(k1)))
        || (k2 && (!*lastSweep || std::signbit(-*lastSweep)!=std::signbit(k2)))) return {};
      auto boundary=reference(point,c,s,limit); if (!boundary) return {};
      if (!append({0,0},a,0,0) || !append(a,point,k1 ? *firstSweep : 0,1)
        || !append(point,b,k2 ? -*lastSweep : 0,2) || !append(b,{0,0},0,3)) return {};
      auto scaledRadius=[&](double radius)->std::optional<double> {
        if (!radius) return 0;
        auto product=UserRaycastMenuSVGStrokeEndpoint::scaledProduct(h,radius);
        double value=std::scalbn(product.value+product.error,product.exponent);
        if (!(value>0) || !std::isfinite(value)) return {};
        return value;
      };
      auto firstRadius=adjustment ? scaledRadius(adjustment->radii[0]) : physicalRadius(h,k1);
      auto lastRadius=adjustment ? scaledRadius(adjustment->radii[1]) : physicalRadius(h,k2);
      if (!firstRadius || !lastRadius) return {};
      result.radii[1]=*firstRadius; result.radii[2]=*lastRadius;
      if (boundary->cut) {
        Corner corner; corner.count=result.contour.count;
        std::copy_n(result.contour.edges.begin(),corner.count,corner.edges.begin());
        // The outer reserve(28) already admitted four source and24 output slots.
        auto admitted=[](size_t amount) { return amount==24; };
        auto contour=clipped(corner,boundary->plane,admitted); if (!contour) return {};
        result.contour=*contour;
      }
    }
  }
  // The canonical left-turn outline is counterclockwise. Reflection changes
  // its sign, so reverse only for a positive-orientation physical frame.
  if (orientation>0) {
    std::reverse(result.contour.edges.begin(),result.contour.edges.begin()+result.contour.count);
    for (size_t i=0;i<result.contour.count;++i) std::swap(result.contour.edges[i].points[0],result.contour.edges[i].points[2]);
  }
  Point n{-u[1],u[0]};
  for (size_t i=0;i<result.contour.count;++i) {
    for (Hom& p:result.contour.edges[i].points) {
      double x=h*p[0],y=orientation*h*p[1];
      p={std::fma(x,u[0],std::fma(y,n[0],at[0]*p[2])),std::fma(x,u[1],std::fma(y,n[1],at[1]*p[2])),p[2]};
      if (!UserRaycastMenuSVGGeometry::bounded(p[0]) || !UserRaycastMenuSVGGeometry::bounded(p[1])) return {};
    }
    if (!withinBounds(result.contour.edges[i])) return {};
  }
  return result;
}
}
