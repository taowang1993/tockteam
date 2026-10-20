#pragma once

#include <array>
#include <algorithm>
#include <cmath>
#include <optional>
#include <string_view>

namespace UserRaycastMenuSVGGeometry {
using Matrix = std::array<double, 6>;
struct Box { double x, y, width, height; };

inline constexpr double coordinateLimit=1e9;
inline bool bounded(double value) { return std::isfinite(value) && std::abs(value) <= coordinateLimit; }

inline std::optional<Matrix> multiply(const Matrix& a, const Matrix& b) {
  for (double value : a) if (!bounded(value)) return std::nullopt;
  for (double value : b) if (!bounded(value)) return std::nullopt;
  Matrix result{
    a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1],
    a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3],
    a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5],
  };
  for (double value : result) if (!bounded(value)) return std::nullopt;
  for (double& value : result) if (value == 0) value = 0;
  return result;
}

inline std::optional<Matrix> viewport(std::optional<Box> box, double width, double height,
                                       double alignX = .5, double alignY = .5, unsigned fit = 0) {
  constexpr double maxPixels = 8.0 * 1024 * 1024;
  if (!bounded(width) || !bounded(height) || width <= 0 || height <= 0 || width > 4096 || height > 4096 || width * height > maxPixels) return std::nullopt;
  if ((alignX != 0 && alignX != .5 && alignX != 1) || (alignY != 0 && alignY != .5 && alignY != 1) || fit > 2) return std::nullopt;
  if (!box) return Matrix{1, 0, 0, 1, 0, 0};
  if (!bounded(box->x) || !bounded(box->y) || !bounded(box->width) || !bounded(box->height) ||
      box->width <= 0 || box->height <= 0 || box->width > 4096 || box->height > 4096 || box->width * box->height > maxPixels) return std::nullopt;

  double sx = width / box->width, sy = height / box->height, dx = 0, dy = 0;
  if (fit != 2) {
    sx = sy = fit == 1 ? std::max(sx, sy) : std::min(sx, sy);
    dx = (width - sx * box->width) * alignX;
    dy = (height - sy * box->height) * alignY;
  }
  Matrix result{sx, 0, 0, sy, dx - box->x * sx, dy - box->y * sy};
  for (double value : result) if (!bounded(value)) return std::nullopt;
  for (double& value : result) if (value == 0) value = 0;
  return result;
}

inline std::optional<double> length(double value, std::string_view unit, double percentBasis, double em, double ex) {
  if (!bounded(value) || !bounded(percentBasis) || !bounded(em) || !bounded(ex) || percentBasis < 0 || em < 0 || ex < 0) return std::nullopt;
  double result = 0;
  if (unit == "px") result = value;
  else if (unit == "%") result = value * percentBasis / 100;
  else if (unit == "em") result = value * em;
  else if (unit == "ex") result = value * ex;
  else return std::nullopt;
  if (!bounded(result)) return std::nullopt;
  return result == 0 ? 0 : result;
}
}
