#pragma once
#include "user-raycast-menu-svg-geometry.h"

namespace UserRaycastMenuSVGStrokeSpace {
using UserRaycastMenuSVGGeometry::Matrix;
struct Space {
  Matrix path{1,0,0,1,0,0};
  Matrix output{1,0,0,1,0,0};
};
// An undashed zero-length line has no segment direction. Its round or square
// cap is centered at this point in outline space (the +X fallback for square).
inline std::optional<UserRaycastMenuSVGGeometry::Box> capDot(const Space& space, double x, double y, double width) {
  using namespace UserRaycastMenuSVGGeometry;
  if (!bounded(x)||!bounded(y)||!bounded(width)||width<=0) return {};
  const auto& m=space.path;
  double cx=m[0]*x+m[2]*y+m[4],cy=m[1]*x+m[3]*y+m[5],radius=width/2;
  if (!bounded(cx-radius)||!bounded(cx+radius)||!bounded(cy-radius)||!bounded(cy+radius)) return {};
  return Box{cx-radius,cy-radius,width,width};
}
// F maps current user coordinates to the32-sample image. S is the existing
// external fit of the root SVG viewport into that image, before root transform
// and viewBox mapping. NSImage subsequently displays the image at16points.
// Fixed-width strokes are outlined in the root viewport: F = S * H. Keeping
// S also preserves the existing intrinsic-size policy, rather than assuming
// every SVG has a16-unit viewport or dropping the path's translation.
inline std::optional<Space> resolve(const Matrix& full, const Matrix& output, bool nonScaling) {
  using namespace UserRaycastMenuSVGGeometry;
  for (double value:full) if (!bounded(value)) return {};
  if (!nonScaling) return Space{Matrix{1,0,0,1,0,0},full};
  for (double value:output) if (!bounded(value)) return {};
  double determinant=output[0]*output[3]-output[1]*output[2];
  if (!std::isfinite(determinant) || !determinant) return {};
  Matrix inverse{output[3]/determinant,-output[1]/determinant,-output[2]/determinant,output[0]/determinant,
    (output[2]*output[5]-output[3]*output[4])/determinant,(output[1]*output[4]-output[0]*output[5])/determinant};
  auto path=multiply(inverse,full); if (!path) return {};
  return Space{*path,output};
}
}
