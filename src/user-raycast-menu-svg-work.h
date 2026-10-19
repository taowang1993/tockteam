#pragma once
#include "user-raycast-menu-svg-primitives.h"
#include "user-raycast-menu-svg-paint.h"

namespace UserRaycastMenuSVGWork {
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
inline std::optional<size_t> dashCommands(const UserRaycastMenuSVGPrimitives::Primitive& primitive,
                                          const UserRaycastMenuSVGPaint::Stroke& stroke) {
  using UserRaycastMenuSVGPrimitives::Kind;
  if (stroke.dashes.empty() || !stroke.width || primitive.kind==Kind::Empty) return size_t(0);
  auto cycle=dashCycle(stroke); if (!cycle || !*cycle) return {};
  double length=0; size_t subpaths=1, segments=1;
  const auto& v=primitive.values;
  if (primitive.kind==Kind::Line) length=std::hypot(v[2]-v[0],v[3]-v[1]);
  else if (primitive.kind==Kind::Rectangle) { length=2*(v[2]+v[3]); segments=10; }
  // This also bounds Quartz's cubic approximation to the ellipse, without
  // asking CoreGraphics for native path data or measuring a rendered path.
  else if (primitive.kind==Kind::Ellipse) { length=16*std::max(v[2],v[3]); segments=6; }
  else if (primitive.kind==Kind::Path) {
    double x=0,y=0,startX=0,startY=0; bool closed=false; subpaths=0; segments=0;
    for (NSArray *command in primitive.path) {
      NSUInteger kind=[command[0] unsignedIntegerValue];
      if (kind==0) { x=startX=[command[1] doubleValue]; y=startY=[command[2] doubleValue]; ++subpaths; closed=false; }
      else if (kind==3) { length+=std::hypot(startX-x,startY-y); x=startX; y=startY; ++segments; closed=true; }
      else {
        if (closed) { ++subpaths; startX=x; startY=y; closed=false; }
        // A cubic's control polygon bounds its arc length. Counting every
        // polygon edge is deliberately conservative for straight cubics too.
        for (NSUInteger i=1;i<command.count;i+=2) {
          double nextX=[command[i] doubleValue],nextY=[command[i+1] doubleValue];
          length+=std::hypot(nextX-x,nextY-y); x=nextX; y=nextY;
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
