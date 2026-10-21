#pragma once
#import <Foundation/Foundation.h>
#include <optional>
#include "user-raycast-menu-svg-geometry.h"

namespace UserRaycastMenuSVGStyle {
// Inputs have already passed UserRaycastMenuSVG::style. Parent values are
// computed: inherited em/ex lengths must not be re-evaluated in a child font.
inline NSDictionary *initial() {
  static NSDictionary *const value = @{
    @"fill": @"#000000ff", @"fill-opacity": @1, @"fill-rule": @"nonzero",
    @"stroke": @"none", @"stroke-opacity": @1, @"stroke-width": @[@1, @"px"],
    @"stroke-linecap": @"butt", @"stroke-linejoin": @"miter", @"stroke-miterlimit": @4,
    @"stroke-dasharray": @[], @"stroke-dashoffset": @[@0, @"px"],
    @"clip-path": @"none", @"clip-rule": @"nonzero", @"mask": @"none", @"opacity": @1,
    @"color": @"#000000ff", @"stop-color": @"#000000ff", @"stop-opacity": @1, @"vector-effect": @"none",
    @"text-anchor": @"start", @"dominant-baseline": @"auto", @"font-family": @[@{@"kind": @"generic", @"name": @"serif"}],
    @"font-size": @[@16, @"px"], @"font-weight": @400, @"letter-spacing": @"normal",
  };
  return value;
}
inline bool inherited(NSString *key) {
  return ![@[@"clip-path", @"mask", @"opacity", @"stop-color", @"stop-opacity", @"vector-effect"] containsObject:key];
}
inline NSDictionary *cascade(NSDictionary *specified, NSDictionary *parent) {
  NSMutableDictionary *result = [NSMutableDictionary dictionaryWithCapacity:25];
  for (NSString *key in initial()) {
    id value = specified[key], base = initial()[key], previous = parent[key] ?: base;
    if ([value isEqual:@"inherit"]) value = previous;
    else if ([value isEqual:@"initial"]) value = base;
    else if (!value || [@[@"unset", @"revert", @"revert-layer"] containsObject:value]) value = inherited(key) ? previous : base;
    if ([key isEqual:@"color"] && [value isEqual:@"currentColor"]) value = previous;
    result[key] = value;
  }
  return result.copy;
}
inline NSDictionary *geometryContext(NSDictionary *cascaded,bool text=false) {
  // Stroke and text spacing do not affect the supported basic shapes. Their
  // relative units must not require font queries or overflow shape bounds.
  NSMutableDictionary *result=cascaded.mutableCopy;
  for (NSString *key in @[@"stroke-width",@"stroke-dashoffset",@"stroke-dasharray"])
    result[key]=initial()[key];
  if (!text) result[@"letter-spacing"]=initial()[@"letter-spacing"];
  return result.copy;
}
inline bool exLength(id value) {
  return [value isKindOfClass:NSArray.class] && [value count] == 2 && [value[1] isEqual:@"ex"];
}
inline bool needsFontQuery(NSDictionary *node, NSDictionary *cascaded) {
  for (NSString *key in node[@"lengths"]) for (id value in node[@"lengths"][key]) if (exLength(value)) return true;
  for (NSString *key in @[@"font-size", @"stroke-width", @"stroke-dashoffset", @"letter-spacing"]) if (exLength(cascaded[key])) return true;
  for (id value in cascaded[@"stroke-dasharray"]) if (exLength(value)) return true;
  return false;
}
inline std::optional<double> fontSize(id value, double parentEm, double parentEx) {
  using namespace UserRaycastMenuSVGGeometry;
  if (!bounded(parentEm) || !bounded(parentEx) || parentEm < 0 || parentEx < 0) return {};
  if ([value isKindOfClass:NSArray.class]) return length([value[0] doubleValue], [value[1] UTF8String], parentEm, parentEm, parentEx);
  // A fixed16px medium and CSS Fonts4's suggested scaling table. Relative
  // keywords use the permitted1.2 ratio; these are our UA choices, not font pixels.
  NSDictionary *sizes = @{@"xx-small": @9.6, @"x-small": @12, @"small": @(16.0 * 8 / 9), @"medium": @16,
    @"large": @19.2, @"x-large": @24, @"xx-large": @32, @"xxx-large": @48};
  if (sizes[value]) return [sizes[value] doubleValue];
  double result = [value isEqual:@"smaller"] ? parentEm / 1.2 : [value isEqual:@"larger"] ? parentEm * 1.2 : -1;
  return result >= 0 && bounded(result) ? std::optional<double>(result) : std::nullopt;
}
inline double fontWeight(id value, double parent) {
  if ([value isEqual:@"normal"]) return 400;
  if ([value isEqual:@"bold"]) return 700;
  if ([value isEqual:@"bolder"]) return parent < 350 ? 400 : parent < 550 ? 700 : parent < 900 ? 900 : parent;
  if ([value isEqual:@"lighter"]) return parent < 100 ? parent : parent < 550 ? 100 : parent < 750 ? 400 : 700;
  return [value doubleValue];
}
inline std::optional<NSDictionary *> compute(NSDictionary *cascaded, double parentEm, double parentEx, double parentWeight, double currentEx) {
  using namespace UserRaycastMenuSVGGeometry;
  if (!bounded(currentEx) || currentEx < 0 || !bounded(parentWeight) || parentWeight < 1 || parentWeight > 1000) return {};
  auto em = fontSize(cascaded[@"font-size"], parentEm, parentEx); if (!em || *em < 0) return {};
  NSMutableDictionary *result = cascaded.mutableCopy;
  result[@"font-size"] = @[@(*em), @"px"];
  result[@"font-weight"] = @(fontWeight(cascaded[@"font-weight"], parentWeight));
  auto relative = [&](id value) -> id {
    if (![value isKindOfClass:NSArray.class] || ![@[@"em", @"ex"] containsObject:value[1]]) return value;
    auto px = length([value[0] doubleValue], [value[1] UTF8String], 0, *em, currentEx);
    return px ? @[@(*px), @"px"] : nil;
  };
  for (NSString *key in @[@"stroke-width", @"stroke-dashoffset", @"letter-spacing"]) {
    id value = relative(cascaded[key]); if (!value) return {}; result[key] = value;
  }
  NSMutableArray *dashes = [NSMutableArray array];
  for (id value in cascaded[@"stroke-dasharray"]) { id px = relative(value); if (!px) return {}; [dashes addObject:px]; }
  result[@"stroke-dasharray"] = dashes.copy;
  return result.copy;
}
}
