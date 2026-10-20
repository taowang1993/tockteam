#pragma once
#include "user-raycast-menu-svg-primitives.h"
#include "user-raycast-menu-svg-paint.h"

namespace UserRaycastMenuSVGWork {
// Already validated canonical commands: one Move plus coincident Line/Cubic
// segments, optionally one final Close. Move-only paths have no stroke. Keep
// multi-subpath and mixed/nonconstant paths with the ordinary admission path.
// The caller reserves path.count before this bounded classification scan.
inline std::optional<std::array<double,2>> pointSubpath(const UserRaycastMenuSVGPrimitives::Primitive& primitive) {
  using UserRaycastMenuSVGPrimitives::Kind;
  const auto& v=primitive.values;
  if (primitive.kind==Kind::Line) {
    if (v[0]!=v[2] || v[1]!=v[3]) return {};
    return std::array<double,2>{v[0],v[1]};
  }
  if (primitive.kind!=Kind::Path || primitive.path.count<2) return {};
  NSArray *start=primitive.path[0];
  if (start.count!=3 || [start[0] unsignedIntegerValue]!=0) return {};
  double x=[start[1] doubleValue],y=[start[2] doubleValue];
  for (NSUInteger index=1;index<primitive.path.count;++index) {
    NSArray *command=primitive.path[index]; NSUInteger kind=[command[0] unsignedIntegerValue];
    if (kind==3 && command.count==1 && index+1==primitive.path.count) continue;
    if (!((kind==1 && command.count==3) || (kind==2 && command.count==7))) return {};
    for (NSUInteger coordinate=1;coordinate<command.count;coordinate+=2)
      if ([command[coordinate] doubleValue]!=x || [command[coordinate+1] doubleValue]!=y) return {};
  }
  return std::array<double,2>{x,y};
}
inline std::optional<double> dashCycle(const UserRaycastMenuSVGPaint::Stroke& stroke) {
  double cycle=0;
  for (double value:stroke.dashes) {
    if (!std::isfinite(value) || value<0) return {};
    cycle+=value;
  }
  if (!std::isfinite(cycle) || cycle>1e9) return {};
  return cycle;
}
inline std::optional<double> dashPhase(const UserRaycastMenuSVGPaint::Stroke& stroke) {
  if (!std::isfinite(stroke.phase)) return {};
  auto cycle=dashCycle(stroke); if (!cycle) return {};
  if (!*cycle) return 0;
  double phase=std::fmod(stroke.phase,*cycle);
  if (phase<0) phase+=*cycle;
  return phase==0 || phase==*cycle ? 0 : phase;
}
struct PointCoverage { bool painted; double phase; };
// The caller supplies the validated, even-length computed dash list and
// reserves 2*N+1 work units before either linear scan. SVG's zero-length
// dash-position algorithm selects the first cumulative prefix >= phase;
// an exact boundary therefore belongs to the preceding entry, including 0.
inline std::optional<PointCoverage> pointCoverage(const UserRaycastMenuSVGPaint::Stroke& stroke) {
  auto phase=dashPhase(stroke); if (!phase) return {};
  if (stroke.dashes.empty()) return PointCoverage{true,*phase};
  double end=0;
  for (size_t i=0;i<stroke.dashes.size();++i) {
    end+=stroke.dashes[i];
    if (end>=*phase) return PointCoverage{i%2==0,*phase};
  }
  return {};
}
inline std::optional<size_t> dashCommands(const UserRaycastMenuSVGPrimitives::Primitive& primitive,
                                          const UserRaycastMenuSVGPaint::Stroke& stroke,
                                          const UserRaycastMenuSVGGeometry::Matrix& matrix={1,0,0,1,0,0}) {
  using UserRaycastMenuSVGPrimitives::Kind;
  for (double value:matrix) if (!UserRaycastMenuSVGGeometry::bounded(value)) return {};
  if (stroke.dashes.empty() || !stroke.width || primitive.kind==Kind::Empty) return size_t(0);
  auto cycle=dashCycle(stroke); if (!cycle || !*cycle) return {};
  double length=0; size_t subpaths=1, segments=1;
  auto edge=[&](double x,double y) { return std::hypot(matrix[0]*x+matrix[2]*y,matrix[1]*x+matrix[3]*y); };
  const auto& v=primitive.values;
  if (primitive.kind==Kind::Line) length=edge(v[2]-v[0],v[3]-v[1]);
  else if (primitive.kind==Kind::Rectangle) { length=2*(edge(v[2],0)+edge(0,v[3])); segments=10; }
  // This also bounds Quartz's cubic approximation to the ellipse, without
  // asking CoreGraphics for native path data or measuring a rendered path.
  else if (primitive.kind==Kind::Ellipse) {
    // sqrt(||M||1 * ||M||inf) bounds affine stretch and is exactly1 for I.
    double norm1=std::max(std::abs(matrix[0])+std::abs(matrix[1]),std::abs(matrix[2])+std::abs(matrix[3]));
    double normInf=std::max(std::abs(matrix[0])+std::abs(matrix[2]),std::abs(matrix[1])+std::abs(matrix[3]));
    length=16*std::max(v[2],v[3])*std::sqrt(norm1*normInf); segments=6;
  }
  else if (primitive.kind==Kind::Path) {
    double x=0,y=0,startX=0,startY=0; bool closed=false; subpaths=0; segments=0;
    for (NSArray *command in primitive.path) {
      NSUInteger kind=[command[0] unsignedIntegerValue];
      if (kind==0) { x=startX=[command[1] doubleValue]; y=startY=[command[2] doubleValue]; ++subpaths; closed=false; }
      else if (kind==3) { length+=edge(startX-x,startY-y); x=startX; y=startY; ++segments; closed=true; }
      else {
        if (closed) { ++subpaths; startX=x; startY=y; closed=false; }
        // A cubic's control polygon bounds its arc length. Counting every
        // polygon edge is deliberately conservative for straight cubics too.
        for (NSUInteger i=1;i<command.count;i+=2) {
          double nextX=[command[i] doubleValue],nextY=[command[i+1] doubleValue];
          length+=edge(nextX-x,nextY-y); x=nextX; y=nextY;
        }
        ++segments;
      }
    }
  }
  // Admission estimate, not a claim about an exact native point count:
  // each subpath resets the dash cycle, and each boundary/input segment gets
  // four units for splits and the later standard cap/join stroke outline.
  double count=4*((std::ceil(length/ *cycle)+double(subpaths))*double(stroke.dashes.size())+double(segments));
  if (!std::isfinite(count) || count<0 || count>32768) return {};
  return size_t(count);
}
}
