#pragma once

#import <Foundation/Foundation.h>
#include "user-raycast-menu-svg-geometry.h"
#include "user-raycast-menu-svg-text-glyph.h"
#include <algorithm>
#include <array>
#include <cmath>
#include <optional>
#include <string_view>
#include <vector>

namespace UserRaycastMenuSVGPrimitives {
enum class Kind { Empty, Path, Rectangle, Ellipse, Line, Text };
// Bounds retain positioned zero-size geometry even when painting skips it.
enum class Purpose { Paint, Geometry, TextGeometry };
struct Primitive {
  Kind kind = Kind::Empty;
  std::array<double, 6> values{};
  NSArray *path = nil;
  std::vector<UserRaycastMenuSVGTextGlyph::Glyph> glyphs;
};

namespace detail {
inline bool bounded(double value) { return UserRaycastMenuSVGGeometry::bounded(value); }
inline bool finiteViewport(double width, double height) {
  return bounded(width) && bounded(height) && width > 0 && height > 0 && width <= 4096 && height <= 4096 && width * height <= 8.0 * 1024 * 1024;
}
inline bool endpoint(double value) { return bounded(value); }

inline bool length(NSDictionary *node, NSString *key, double basis, double em, double ex,
                   double defaultValue, double& result, bool& present) {
  NSDictionary *lengths = node[@"lengths"];
  id listValue = [lengths isKindOfClass:NSDictionary.class] ? lengths[key] : nil;
  if (!listValue) { result = defaultValue; present = false; return true; }
  if (![listValue isKindOfClass:NSArray.class] || [listValue count] != 1) return false;
  id tupleValue = [listValue objectAtIndex:0];
  if (![tupleValue isKindOfClass:NSArray.class] || [tupleValue count] != 2) return false;
  id number = [tupleValue objectAtIndex:0], unitValue = [tupleValue objectAtIndex:1];
  if (![number isKindOfClass:NSNumber.class] || CFGetTypeID((__bridge CFTypeRef)number) == CFBooleanGetTypeID() || ![unitValue isKindOfClass:NSString.class]) return false;
  std::string_view unit;
  if ([unitValue isEqualToString:@"px"]) unit = "px";
  else if ([unitValue isEqualToString:@"%"]) unit = "%";
  else if ([unitValue isEqualToString:@"em"]) unit = "em";
  else if ([unitValue isEqualToString:@"ex"]) unit = "ex";
  else return false;
  const double value = [number doubleValue];
  auto resolved = UserRaycastMenuSVGGeometry::length(value, unit, basis, em, ex);
  if (!resolved) return false;
  result = *resolved; present = true;
  return true;
}

inline bool axisLength(NSDictionary *node, NSString *key, double basis, double em, double ex,
                       double defaultValue, double& result, bool& present, bool nonnegative = false) {
  if (!length(node, key, basis, em, ex, defaultValue, result, present)) return false;
  return bounded(result) && (!nonnegative || result >= 0);
}

inline Primitive empty() { return Primitive{}; }
inline bool extrema(double center, double radius) { return endpoint(center - radius) && endpoint(center + radius); }
}

inline std::optional<Primitive> resolve(NSDictionary *node, double viewportWidth, double viewportHeight, double em, double ex,
                                       Purpose purpose=Purpose::Paint) {
  if (![node isKindOfClass:NSDictionary.class] || !detail::finiteViewport(viewportWidth, viewportHeight) ||
      !detail::bounded(em) || !detail::bounded(ex) || em < 0 || ex < 0) return std::nullopt;
  id kindValue = node[@"kind"];
  if (![kindValue isKindOfClass:NSString.class]) return std::nullopt;
  NSString *kind = kindValue;
  if ([kind isEqualToString:@"path"] || [kind isEqualToString:@"polyline"] || [kind isEqualToString:@"polygon"]) {
    id pathValue = node[@"path"];
    if (![pathValue isKindOfClass:NSArray.class]) return std::nullopt;
    NSArray *path = pathValue;
    if (![path count]) return detail::empty();
    Primitive result; result.kind = Kind::Path; result.path = path; return result;
  }

  double x = 0, y = 0, width = 0, height = 0, first = 0, second = 0;
  bool hasFirst = false, hasSecond = false, unused = false;
  if ([kind isEqualToString:@"rect"]) {
    if (!detail::axisLength(node, @"x", viewportWidth, em, ex, 0, x, unused) ||
        !detail::axisLength(node, @"y", viewportHeight, em, ex, 0, y, unused) ||
        !detail::axisLength(node, @"width", viewportWidth, em, ex, 0, width, unused, true) ||
        !detail::axisLength(node, @"height", viewportHeight, em, ex, 0, height, unused, true)) return std::nullopt;
    if ((!width || !height) && purpose==Purpose::Paint) return detail::empty();
    const double right = x + width, bottom = y + height;
    if (!detail::endpoint(x) || !detail::endpoint(y) || !detail::endpoint(right) || !detail::endpoint(bottom)) return std::nullopt;
    if (!detail::axisLength(node, @"rx", width, em, ex, 0, first, hasFirst, true) ||
        !detail::axisLength(node, @"ry", height, em, ex, 0, second, hasSecond, true)) return std::nullopt;
    if (!hasFirst && !hasSecond) first = second = 0;
    else if (!hasFirst) first = second;
    else if (!hasSecond) second = first;
    first = std::min(first, width / 2); second = std::min(second, height / 2);
    Primitive result; result.kind = Kind::Rectangle; result.values = {x, y, width, height, first, second}; return result;
  }

  if ([kind isEqualToString:@"circle"]) {
    if (!detail::axisLength(node, @"cx", viewportWidth, em, ex, 0, x, unused) ||
        !detail::axisLength(node, @"cy", viewportHeight, em, ex, 0, y, unused)) return std::nullopt;
    const double diagonal = std::sqrt((viewportWidth * viewportWidth + viewportHeight * viewportHeight) / 2);
    if (!detail::axisLength(node, @"r", diagonal, em, ex, 0, first, hasFirst, true)) return std::nullopt;
    if (!first && purpose==Purpose::Paint) return detail::empty();
    if (!detail::endpoint(x) || !detail::endpoint(y) || !detail::extrema(x, first) || !detail::extrema(y, first)) return std::nullopt;
    Primitive result; result.kind = Kind::Ellipse; result.values = {x, y, first, first, 0, 0}; return result;
  }

  if ([kind isEqualToString:@"ellipse"]) {
    if (!detail::axisLength(node, @"cx", viewportWidth, em, ex, 0, x, unused) ||
        !detail::axisLength(node, @"cy", viewportHeight, em, ex, 0, y, unused) ||
        !detail::axisLength(node, @"rx", viewportWidth, em, ex, 0, first, hasFirst, true) ||
        !detail::axisLength(node, @"ry", viewportHeight, em, ex, 0, second, hasSecond, true)) return std::nullopt;
    if (!hasFirst && !hasSecond && purpose==Purpose::Paint) return detail::empty();
    if (!hasFirst) first = second;
    else if (!hasSecond) second = first;
    if ((!first || !second) && purpose==Purpose::Paint) return detail::empty();
    if (!detail::endpoint(x) || !detail::endpoint(y) || !detail::extrema(x, first) || !detail::extrema(y, second)) return std::nullopt;
    Primitive result; result.kind = Kind::Ellipse; result.values = {x, y, first, second, 0, 0}; return result;
  }

  if ([kind isEqualToString:@"line"]) {
    if (!detail::axisLength(node, @"x1", viewportWidth, em, ex, 0, x, unused) ||
        !detail::axisLength(node, @"y1", viewportHeight, em, ex, 0, y, unused) ||
        !detail::axisLength(node, @"x2", viewportWidth, em, ex, 0, width, unused) ||
        !detail::axisLength(node, @"y2", viewportHeight, em, ex, 0, height, unused) ||
        !detail::endpoint(x) || !detail::endpoint(y) || !detail::endpoint(width) || !detail::endpoint(height)) return std::nullopt;
    Primitive result; result.kind = Kind::Line; result.values = {x, y, width, height, 0, 0}; return result;
  }
  return std::nullopt;
}
}
