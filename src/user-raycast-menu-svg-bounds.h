#pragma once
#include "user-raycast-menu-svg-primitives.h"
#include <algorithm>
#include <array>
#include <cmath>
#include <limits>
#include <optional>

namespace UserRaycastMenuSVGBounds {
struct Bounds { bool empty = true; UserRaycastMenuSVGGeometry::Box box{}; };

namespace detail {
inline bool bounded(double value) { return UserRaycastMenuSVGGeometry::bounded(value); }

struct Accumulator {
  bool hasGeometry = false;
  double minX = 0, minY = 0, maxX = 0, maxY = 0;

  bool add(double x, double y) {
    if (!bounded(x) || !bounded(y)) return false;
    if (!hasGeometry) { minX = maxX = x; minY = maxY = y; hasGeometry = true; }
    else { minX = std::min(minX, x); minY = std::min(minY, y); maxX = std::max(maxX, x); maxY = std::max(maxY, y); }
    return true;
  }

  std::optional<Bounds> finish() const {
    if (!hasGeometry) return Bounds{};
    const double width = maxX - minX, height = maxY - minY;
    if (!bounded(width) || !bounded(height)) return std::nullopt;
    return Bounds{false, {minX, minY, width, height}};
  }
};

inline bool number(id value, double& result) {
  if (![value isKindOfClass:NSNumber.class] || CFGetTypeID((__bridge CFTypeRef)value) == CFBooleanGetTypeID()) return false;
  result = [value doubleValue];
  return bounded(result);
}

inline bool pointArray(NSArray *command, NSUInteger count, double *values) {
  if (![command isKindOfClass:NSArray.class] || command.count != count) return false;
  for (NSUInteger i = 0; i < count; i++) if (!number(command[i], values[i])) return false;
  return true;
}

inline double interpolate(double from, double to, double t) { return from + (to - from) * t; }

inline bool cubicCoordinate(double p0, double p1, double p2, double p3, double t, double& result) {
  const double p01 = interpolate(p0, p1, t), p12 = interpolate(p1, p2, t), p23 = interpolate(p2, p3, t);
  const double p012 = interpolate(p01, p12, t), p123 = interpolate(p12, p23, t);
  result = interpolate(p012, p123, t);
  return std::isfinite(result);
}

inline bool addRoot(double root, std::array<double, 2>& roots, size_t& count) {
  if (!std::isfinite(root) || root <= 0 || root >= 1) return true;
  for (size_t i = 0; i < count; i++) if (roots[i] == root) return true;
  if (count == roots.size()) return false;
  roots[count++] = root;
  return true;
}

inline bool derivativeRoots(double p0, double p1, double p2, double p3, std::array<double, 2>& roots, size_t& count) {
  const double a = -p0 + 3 * p1 - 3 * p2 + p3;
  const double b = 2 * (p0 - 2 * p1 + p2);
  const double c = p1 - p0;
  if (!std::isfinite(a) || !std::isfinite(b) || !std::isfinite(c)) return false;
  if (a == 0) {
    if (b == 0) return true;
    return addRoot(-c / b, roots, count);
  }
  const double discriminant = b * b - 4 * a * c;
  if (!std::isfinite(discriminant)) return false;
  if (discriminant < 0) return true;
  const double squareRoot = std::sqrt(discriminant);
  const double q = -0.5 * (b + std::copysign(squareRoot, b));
  if (q == 0) return addRoot(-b / (2 * a), roots, count);
  return addRoot(q / a, roots, count) && addRoot(c / q, roots, count);
}

inline bool addCubic(Accumulator& bounds, const std::array<double, 2>& from,
                     const std::array<double, 2>& c1, const std::array<double, 2>& c2,
                     const std::array<double, 2>& to) {
  if (!bounds.add(from[0], from[1]) || !bounds.add(to[0], to[1])) return false;
  std::array<double, 2> roots{}; size_t count = 0;
  if (!derivativeRoots(from[0], c1[0], c2[0], to[0], roots, count)) return false;
  for (size_t i = 0; i < count; i++) {
    double x = 0, y = 0;
    if (!cubicCoordinate(from[0], c1[0], c2[0], to[0], roots[i], x) ||
        !cubicCoordinate(from[1], c1[1], c2[1], to[1], roots[i], y) || !bounds.add(x, y)) return false;
  }
  roots = {}; count = 0;
  if (!derivativeRoots(from[1], c1[1], c2[1], to[1], roots, count)) return false;
  for (size_t i = 0; i < count; i++) {
    double x = 0, y = 0;
    if (!cubicCoordinate(from[0], c1[0], c2[0], to[0], roots[i], x) ||
        !cubicCoordinate(from[1], c1[1], c2[1], to[1], roots[i], y) || !bounds.add(x, y)) return false;
  }
  return true;
}

inline bool pathBounds(NSArray *path, Accumulator& bounds) {
  if (![path isKindOfClass:NSArray.class]) return false;
  std::array<double, 2> current{}, start{};
  bool hasCurrent = false, firstCommand = true;
  for (id rawCommand in path) {
    if (![rawCommand isKindOfClass:NSArray.class] || ![rawCommand count]) return false;
    double encodedKind = 0;
    if (!number(rawCommand[0], encodedKind) || std::floor(encodedKind) != encodedKind || encodedKind < 0 || encodedKind > 3) return false;
    const unsigned kind = static_cast<unsigned>(encodedKind);
    if (firstCommand && kind != 0) return false;
    firstCommand = false;
    if (kind == 0 || kind == 1) {
      double values[3]{};
      if (!pointArray(rawCommand, 3, values)) return false;
      std::array<double, 2> next{values[1], values[2]};
      if (kind == 0) { current = start = next; hasCurrent = true; continue; }
      if (!hasCurrent || !bounds.add(current[0], current[1]) || !bounds.add(next[0], next[1])) return false;
      current = next;
      continue;
    }
    if (kind == 2) {
      double values[7]{};
      if (!pointArray(rawCommand, 7, values) || !hasCurrent) return false;
      const std::array<double, 2> c1{values[1], values[2]}, c2{values[3], values[4]}, next{values[5], values[6]};
      if (!addCubic(bounds, current, c1, c2, next)) return false;
      current = next;
      continue;
    }
    if ([(NSArray *)rawCommand count] != 1 || !hasCurrent) return false;
    if (!bounds.add(current[0], current[1]) || !bounds.add(start[0], start[1])) return false;
    current = start;
  }
  return true;
}
}

inline std::optional<Bounds> resolve(const UserRaycastMenuSVGPrimitives::Primitive& primitive) {
  using UserRaycastMenuSVGPrimitives::Kind;
  using UserRaycastMenuSVGGeometry::Box;
  const auto& values = primitive.values;
  detail::Accumulator bounds;
  switch (primitive.kind) {
    case Kind::Empty:
      return Bounds{};
    case Kind::Rectangle: {
      for (double value : values) if (!detail::bounded(value)) return std::nullopt;
      const double x = values[0], y = values[1], width = values[2], height = values[3];
      if (width < 0 || height < 0 || !bounds.add(x, y) || !bounds.add(x + width, y + height)) return std::nullopt;
      return bounds.finish();
    }
    case Kind::Ellipse: {
      for (double value : values) if (!detail::bounded(value)) return std::nullopt;
      const double cx = values[0], cy = values[1], rx = values[2], ry = values[3];
      if (rx < 0 || ry < 0 || !bounds.add(cx - rx, cy - ry) || !bounds.add(cx + rx, cy + ry)) return std::nullopt;
      return bounds.finish();
    }
    case Kind::Line: {
      for (double value : values) if (!detail::bounded(value)) return std::nullopt;
      if (!bounds.add(values[0], values[1]) || !bounds.add(values[2], values[3])) return std::nullopt;
      return bounds.finish();
    }
    case Kind::Path:
      if (!detail::pathBounds(primitive.path, bounds)) return std::nullopt;
      return bounds.finish();
  }
  return std::nullopt;
}
}
