#pragma once
#include "user-raycast-menu-svg-primitives.h"
#include "user-raycast-menu-svg-paint.h"

namespace UserRaycastMenuSVGWork {
struct Range { NSUInteger begin, end; double x, y; bool prepend; };
struct PathParts {
  std::vector<std::array<double,2>> points;
  std::vector<Range> nonzero;
  bool changed=false;
};
// Reserve path.count before the complete scan and bounded range/point growth.
// Close ends a subpath. Subsequent drawing starts another at the closed point.
inline std::optional<PathParts> pathParts(const UserRaycastMenuSVGPrimitives::Primitive& primitive) {
  using UserRaycastMenuSVGPrimitives::Kind;
  if (primitive.kind!=Kind::Path || !primitive.path.count) return {};
  PathParts result;
  double x=0,y=0,sx=0,sy=0; NSUInteger begin=0;
  bool started=false,open=false,drawable=false,nonzero=false,prepend=false;
  auto finish=[&](NSUInteger end) {
    if (!open) return;
    if (nonzero) result.nonzero.push_back({begin,end,sx,sy,prepend});
    else { if (drawable) result.points.push_back({sx,sy}); result.changed=true; }
    open=false;
  };
  for (NSUInteger i=0;i<primitive.path.count;++i) {
    NSArray *command=primitive.path[i];
    NSUInteger kind=[command[0] unsignedIntegerValue];
    if (kind==0 && command.count==3) {
      finish(i); x=sx=[command[1] doubleValue]; y=sy=[command[2] doubleValue]; begin=i;
      started=open=true; drawable=nonzero=prepend=false; continue;
    }
    if (!started) return {};
    if (!open) {
      open=true; sx=x; sy=y; begin=i; prepend=true;
      drawable=nonzero=false; result.changed=true;
    }
    if (kind==3 && command.count==1) {
      drawable=true; nonzero=nonzero || x!=sx || y!=sy;
      x=sx; y=sy; finish(i+1); continue;
    }
    if (!((kind==1 && command.count==3) || (kind==2 && command.count==7))) return {};
    bool constant=true;
    for (NSUInteger coordinate=1;coordinate<command.count;coordinate+=2)
      constant=constant && [command[coordinate] doubleValue]==x && [command[coordinate+1] doubleValue]==y;
    result.changed=result.changed || constant; nonzero=nonzero || !constant; drawable=true;
    x=[command[command.count-2] doubleValue]; y=[command.lastObject doubleValue];
  }
  finish(primitive.path.count); return result;
}
// The caller reserves path.count+nonzero.size() before this second scan and
// Objective-C array/synthetic-Move growth. Original fill and bounds stay intact.
inline NSArray *centerPath(const UserRaycastMenuSVGPrimitives::Primitive& primitive, const PathParts& parts) {
  NSMutableArray *result=[NSMutableArray array];
  for (const auto& range:parts.nonzero) {
    double x=range.x,y=range.y;
    if (range.prepend) [result addObject:@[@0,@(x),@(y)]];
    for (NSUInteger i=range.begin;i<range.end;++i) {
      NSArray *command=primitive.path[i]; NSUInteger kind=[command[0] unsignedIntegerValue];
      bool constant=kind==1 || kind==2;
      if (constant) for (NSUInteger k=1;k<command.count;k+=2)
        constant=constant && [command[k] doubleValue]==x && [command[k+1] doubleValue]==y;
      if (!constant) [result addObject:command];
      if (kind==0 || kind==1 || kind==2) { x=[command[command.count-2] doubleValue]; y=[command.lastObject doubleValue]; }
    }
  }
  return result;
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
