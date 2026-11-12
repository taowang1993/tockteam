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

inline bool mapPoint(const UserRaycastMenuSVGGeometry::Matrix& matrix, double& x, double& y) {
  const double nextX=matrix[0]*x+matrix[2]*y+matrix[4], nextY=matrix[1]*x+matrix[3]*y+matrix[5];
  if (!bounded(nextX) || !bounded(nextY)) return false;
  x=nextX; y=nextY; return true;
}

inline bool pathBounds(NSArray *path, Accumulator& bounds,
                        const UserRaycastMenuSVGGeometry::Matrix& matrix={1,0,0,1,0,0}) {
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
      if (!mapPoint(matrix,values[1],values[2])) return false;
      std::array<double, 2> next{values[1], values[2]};
      if (kind == 0) { current = start = next; hasCurrent = true; continue; }
      if (!hasCurrent || !bounds.add(current[0], current[1]) || !bounds.add(next[0], next[1])) return false;
      current = next;
      continue;
    }
    if (kind == 2) {
      double values[7]{};
      if (!pointArray(rawCommand, 7, values) || !hasCurrent) return false;
      for (size_t i=1;i<7;i+=2) if (!mapPoint(matrix,values[i],values[i+1])) return false;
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
inline bool glyphBounds(const std::vector<UserRaycastMenuSVGTextGlyph::Glyph>& glyphs,Accumulator& bounds,
                        const UserRaycastMenuSVGGeometry::Matrix& matrix={1,0,0,1,0,0}) {
  if (glyphs.size()>4096) return false;
  for (const auto& glyph:glyphs) {
    if (!UserRaycastMenuSVGTextGlyph::valid(glyph)) return false;
    const auto& b=glyph.box;
    for (double x:{b.x,b.x+b.width}) for (double y:{b.y,b.y+b.height}) {
      double mappedX=x,mappedY=y;
      if (!mapPoint(matrix,mappedX,mappedY) || !bounds.add(mappedX,mappedY)) return false;
    }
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
    case Kind::Text:
      if (!detail::glyphBounds(primitive.glyphs,bounds)) return {};
      [[fallthrough]];
    case Kind::Path:
      if (!detail::pathBounds(primitive.path, bounds)) return std::nullopt;
      return bounds.finish();
  }
  return std::nullopt;
}
inline std::optional<Bounds> resolve(const UserRaycastMenuSVGPrimitives::Primitive& primitive,
                                     const UserRaycastMenuSVGGeometry::Matrix& matrix) {
  using UserRaycastMenuSVGPrimitives::Kind;
  for (double value:matrix) if (!detail::bounded(value)) return {};
  detail::Accumulator bounds;
  if (primitive.kind==Kind::Empty) return Bounds{};
  if (primitive.kind==Kind::Path || primitive.kind==Kind::Text) {
    if (primitive.kind==Kind::Text && !detail::glyphBounds(primitive.glyphs,bounds,matrix)) return {};
    return detail::pathBounds(primitive.path,bounds,matrix) ? bounds.finish() : std::nullopt;
  }
  const auto& v=primitive.values;
  for (double value:v) if (!detail::bounded(value)) return {};
  if (primitive.kind==Kind::Line) {
    double x=v[0],y=v[1],endX=v[2],endY=v[3];
    if (!detail::mapPoint(matrix,x,y) || !detail::mapPoint(matrix,endX,endY)
      || !bounds.add(x,y) || !bounds.add(endX,endY)) return {};
    return bounds.finish();
  }
  double x=v[0],y=v[1],rx=v[2],ry=v[3],coreX=0,coreY=0;
  if (primitive.kind==Kind::Rectangle) {
    if (v[2]<0 || v[3]<0 || v[4]<0 || v[5]<0 || v[4]>v[2]/2 || v[5]>v[3]/2) return {};
    x+=v[2]/2; y+=v[3]/2;
    rx=v[4] && v[5] ? v[4] : 0; ry=rx ? v[5] : 0;
    coreX=v[2]/2-rx; coreY=v[3]/2-ry;
  } else if (primitive.kind!=Kind::Ellipse || rx<0 || ry<0) return {};
  if (!detail::mapPoint(matrix,x,y)) return {};
  // A rounded rectangle is its inner rectangle plus an elliptical disk.
  // Support extents add under an affine map; an ellipse's exact axis radius
  // is hypot of the corresponding transformed radius components.
  const double reachX=std::abs(matrix[0])*coreX+std::abs(matrix[2])*coreY+std::hypot(matrix[0]*rx,matrix[2]*ry);
  const double reachY=std::abs(matrix[1])*coreX+std::abs(matrix[3])*coreY+std::hypot(matrix[1]*rx,matrix[3]*ry);
  if (!bounds.add(x-reachX,y-reachY) || !bounds.add(x+reachX,y+reachY)) return {};
  return bounds.finish();
}
}
