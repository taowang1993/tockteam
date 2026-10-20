#pragma once
#include "user-raycast-menu-svg-stroke-clip.h"

namespace UserRaycastMenuSVGStrokeEmit {
using Point=UserRaycastMenuSVGStrokeClip::Point;
using Contour=UserRaycastMenuSVGStrokeClip::Contour;
enum class Kind { Move, Line, Arc, Close };
struct Command { Kind kind=Kind::Line; Point end{},tangent{}; double radius=0; std::array<Point,2> controls{}; };
struct Plan { std::array<Command,98> commands{}; size_t count=0; };
inline std::optional<Command> arc(const UserRaycastMenuSVGStrokeClip::Edge& half, double radius) {
  namespace Clip=UserRaycastMenuSVGStrokeClip;
  namespace Endpoint=UserRaycastMenuSVGStrokeEndpoint;
  double weight=half.points[1][2];
  if (!(weight>0 && weight<=1)) return {};
  Point start=Clip::endpoint(half,0),end=Clip::endpoint(half,2);
  if (!Endpoint::bounded(start) || !Endpoint::bounded(end)) return {};
  Point tangent{half.points[1][0]/weight,half.points[1][1]/weight};
  // A quarter-turn tangent intersection can lie outside the curve's box.
  // Its leg is at most chord/sqrt(2), hence each coordinate stays within 3L.
  for (double value:tangent) if (!std::isfinite(value) || std::abs(value)>3*UserRaycastMenuSVGGeometry::coordinateLimit) return {};
  auto first=Endpoint::direction(Endpoint::subtract(tangent,start));
  auto last=Endpoint::direction(Endpoint::subtract(end,tangent));
  if (!first || !last) return {};
  auto determinant=Endpoint::scaledCross(first->tangent,last->tangent);
  double turn=std::abs(std::scalbn(determinant.value,determinant.exponent));
  double dot=std::fma(first->tangent[0],last->tangent[0],first->tangent[1]*last->tangent[1]);
  double epsilon=128*std::numeric_limits<double>::epsilon();
  if (!(turn>0) || dot < -epsilon || !(dot<=1+epsilon)) return {};
  double a=first->scale*first->length,b=last->scale*last->length;
  double chord=std::hypot(end[0]-start[0],end[1]-start[1]);
  double scale=std::max({std::abs(start[0]),std::abs(start[1]),std::abs(end[0]),std::abs(end[1]),std::abs(tangent[0]),std::abs(tangent[1]),radius,a,b,chord});
  double tolerance=std::max(epsilon*scale,128*std::numeric_limits<double>::denorm_min());
  // Reject unresolved features, inconsistent circles, and non-quarter arcs.
  // Weight may round to one for a shallow curve; tangent geometry still
  // retains its turn and checks the supplied radius without subtracting 1-w.
  double leg=(radius*turn)/(1+dot),span=(2*radius*turn)/std::sqrt(2*(1+dot));
  if (!(a>tolerance && b>tolerance && chord>tolerance && radius>tolerance)
    || std::abs(a-b)>tolerance || std::abs(a-leg)>tolerance
    || std::abs(chord-span)>tolerance || std::abs(std::fma(weight,weight,-(1+dot)*.5))>epsilon) return {};
  // Convert the validated <=90-degree circle span using its endpoint
  // tangents. The explicit cubic keeps the stored endpoint exactly, avoiding
  // native ArcToPoint connector/reconciliation reversals from rounding.
  double factor=4/(3*(1+std::hypot(1.0,a/radius)));
  Command result{Kind::Arc,end,tangent,radius};
  for (size_t i=0;i<2;++i) {
    result.controls[0][i]=std::fma(factor,tangent[i]-start[i],start[i]);
    result.controls[1][i]=std::fma(factor,tangent[i]-end[i],end[i]);
    if (!std::isfinite(result.controls[0][i]) || !std::isfinite(result.controls[1][i])) return {};
  }
  return result;
}
template<class Reserve> std::optional<Plan> prepare(const Contour& contour, const std::array<double,4>& radii, Reserve& reserve) {
  namespace Clip=UserRaycastMenuSVGStrokeClip;
  // Admission precedes input traversal; subdivision/storage has a second,
  // exact charge. A rejected plan never exposes a partial command stream.
  if (contour.count>contour.edges.size() || !reserve(contour.count)) return {};
  for (double radius:radii) if (!std::isfinite(radius) || radius<0) return {};
  size_t commands=contour.count ? 2 : 0;
  for (size_t i=0;i<contour.count;++i) {
    const auto& item=contour.edges[i];
    for (const auto& point:item.points) {
      for (double value:point) if (!std::isfinite(value)) return {};
      if (!UserRaycastMenuSVGGeometry::bounded(point[0]) || !UserRaycastMenuSVGGeometry::bounded(point[1])) return {};
    }
    if (item.points[0][2]!=1 || item.points[2][2]!=1 || item.points[1][2]<0 || item.points[1][2]>1
      || item.source < -1 || item.source>3 || Clip::endpoint(item,2)!=Clip::endpoint(contour.edges[(i+1)%contour.count],0)
      || !Clip::withinBounds(item)) return {};
    if (item.curved && (item.source<0 || !(radii[size_t(item.source)]>0) || radii[size_t(item.source)]>UserRaycastMenuSVGGeometry::coordinateLimit
      || Clip::endpoint(item,0)==Clip::endpoint(item,2))) return {};
    // Lines use only their endpoints. Recomputing a transformed midpoint for
    // exact equality would reject harmless differences from FMA rounding.
    commands+=item.curved ? 4 : 1;
  }
  if (!reserve(commands)) return {};
  Plan result;
  if (!contour.count) return result;
  result.commands[result.count++]={Kind::Move,Clip::endpoint(contour.edges[0],0),{},0};
  for (size_t i=0;i<contour.count;++i) {
    const auto& item=contour.edges[i];
    if (!item.curved) result.commands[result.count++]={Kind::Line,Clip::endpoint(item,2),{},0};
    else for (const auto& piece:Clip::split(item,.5)) {
      auto half=Clip::normalized(piece); if (!half) return {};
      auto command=arc(*half,radii[size_t(item.source)]); if (!command) return {};
      result.commands[result.count++]=*command;
      // Retain the admitted command layout. Explicit cubic emission already
      // ends here, so this Line is exactly zero length in the native path.
      result.commands[result.count++]={Kind::Line,command->end,{},0};
    }
  }
  result.commands[result.count++]={Kind::Close,{},{},0};
  return result;
}
}
