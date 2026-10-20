#pragma once
#import <Foundation/Foundation.h>
#include <cmath>
#include <functional>
#include <optional>
#include <vector>
#include "user-raycast-menu-raster.h"
#include "user-raycast-menu-svg-text-index.h"

// Typed private drawing data only. This layer never queries fonts, creates an
// application, decodes compressed pixels, or invokes a drawing framework.
namespace UserRaycastMenuSVG {
struct Model { NSDictionary *value; };

inline bool one(id value, NSArray *choices) { return [value isKindOfClass:NSString.class] && [choices containsObject:value]; }
inline bool fields(id value, NSArray *required, NSArray *optional = @[]) {
  if (![value isKindOfClass:NSDictionary.class]) return false;
  for (id key in required) if (!value[key]) return false;
  for (id key in value) if (![required containsObject:key] && ![optional containsObject:key]) return false;
  return true;
}
inline bool number(id value, double low = -1e9, double high = 1e9) {
  return [value isKindOfClass:NSNumber.class] && CFGetTypeID((__bridge CFTypeRef)value) != CFBooleanGetTypeID()
    && std::isfinite([value doubleValue]) && [value doubleValue] >= low && [value doubleValue] <= high;
}
inline bool integer(id value, double low, double high) { return number(value, low, high) && std::floor([value doubleValue]) == [value doubleValue]; }
inline bool array(id value, NSUInteger limit) { return [value isKindOfClass:NSArray.class] && [value count] <= limit; }
inline bool text(id value, NSUInteger limit, bool family = false) {
  if (![value isKindOfClass:NSString.class]) return false;
  NSData *bytes = [value dataUsingEncoding:NSUTF8StringEncoding allowLossyConversion:NO];
  if (!bytes || bytes.length > limit) return false;
  for (NSUInteger i = 0; i < [value length]; i++) {
    unichar c = [value characterAtIndex:i];
    if ((c < 32 && (family || (c != 9 && c != 10 && c != 13))) || (c >= 127 && c <= 159)) return false;
  }
  return true;
}
inline bool tuple(id value, NSUInteger count, double low = -1e9, double high = 1e9) {
  if (!array(value, count) || [value count] != count) return false;
  for (id item in value) if (!number(item, low, high)) return false;
  return true;
}
inline bool length(id value, bool nonnegative = false) {
  return array(value, 2) && [value count] == 2 && number(value[0], nonnegative ? 0 : -1e9) && one(value[1], @[@"px", @"%", @"em", @"ex"]);
}
inline bool global(id value) { return one(value, @[@"inherit", @"initial", @"unset", @"revert", @"revert-layer"]); }
inline bool solid(id value, bool none = true) {
  if (one(value, none ? @[@"none", @"currentColor"] : @[@"currentColor"])) return true;
  if (![value isKindOfClass:NSString.class] || [value length] != 9 || [value characterAtIndex:0] != '#') return false;
  for (NSUInteger i = 1; i < 9; i++) { unichar c = [value characterAtIndex:i]; if (!((c >= '0' && c <= '9') || (c >= 'a' && c <= 'f'))) return false; }
  return true;
}
inline bool reference(id value, NSArray *nodes, NSArray *kinds) {
  if (!integer(value, -1, double(nodes.count) - 1)) return false;
  return [value integerValue] == -1 || one(nodes[[value unsignedIntegerValue]][@"kind"], kinds);
}
inline bool paint(id value, NSArray *nodes) {
  return solid(value) || (fields(value, @[@"ref", @"fallback"]) && reference(value[@"ref"], nodes, @[@"linearGradient", @"radialGradient"])
    && (value[@"fallback"] == NSNull.null || solid(value[@"fallback"])));
}
inline bool fontFamily(id value) {
  if (!array(value, 16) || ![value count]) return false;
  for (id entry in value) {
    if (!fields(entry, @[@"kind", @"name"])) return false;
    if ([entry[@"kind"] isEqual:@"family"]) { if (!text(entry[@"name"], 256, true)) return false; }
    else if (![entry[@"kind"] isEqual:@"generic"] || !one(entry[@"name"], @[@"serif", @"sans-serif", @"monospace", @"cursive", @"fantasy", @"system-ui", @"ui-serif", @"ui-sans-serif", @"ui-monospace", @"ui-rounded", @"math"])) return false;
  }
  return true;
}
inline bool style(id value, NSArray *nodes) {
  if (!fields(value, @[], @[@"fill", @"fill-opacity", @"fill-rule", @"stroke", @"stroke-opacity", @"stroke-width", @"stroke-linecap", @"stroke-linejoin", @"stroke-miterlimit", @"stroke-dasharray", @"stroke-dashoffset", @"clip-path", @"clip-rule", @"mask", @"opacity", @"color", @"stop-color", @"stop-opacity", @"vector-effect", @"text-anchor", @"dominant-baseline", @"font-family", @"font-size", @"font-weight", @"letter-spacing"])) return false;
  for (NSString *key in value) {
    id item = value[key]; if (global(item)) continue;
    if (one(key, @[@"fill", @"stroke"])) { if (!paint(item, nodes)) return false; }
    else if (one(key, @[@"fill-opacity", @"stroke-opacity", @"opacity", @"stop-opacity"])) { if (!number(item, 0, 1)) return false; }
    else if (one(key, @[@"fill-rule", @"clip-rule"])) { if (!one(item, @[@"nonzero", @"evenodd"])) return false; }
    else if ([key isEqual:@"stroke-width"]) { if (!length(item, true)) return false; }
    else if ([key isEqual:@"stroke-linecap"]) { if (!one(item, @[@"butt", @"round", @"square"])) return false; }
    else if ([key isEqual:@"stroke-linejoin"]) { if (!one(item, @[@"miter", @"round", @"bevel", @"miter-clip", @"arcs"])) return false; }
    else if ([key isEqual:@"stroke-miterlimit"]) { if (!number(item, 1)) return false; }
    else if ([key isEqual:@"stroke-dasharray"]) {
      if (!array(item, 512)) return false; bool positive = [item count] == 0;
      for (id dash in item) { if (!length(dash, true)) return false; positive = positive || [dash[0] doubleValue] > 0; }
      if (!positive || [item count] % 2) return false;
    } else if ([key isEqual:@"stroke-dashoffset"]) { if (!length(item)) return false; }
    else if (one(key, @[@"clip-path", @"mask"])) {
      if (![item isEqual:@"none"] && !(fields(item, @[@"ref"]) && reference(item[@"ref"], nodes, [key isEqual:@"mask"] ? @[@"mask"] : @[@"clipPath"]))) return false;
    } else if (one(key, @[@"color", @"stop-color"])) { if (!solid(item, false)) return false; }
    else if ([key isEqual:@"vector-effect"]) { if (!one(item, @[@"none", @"non-scaling-stroke"])) return false; }
    else if ([key isEqual:@"text-anchor"]) { if (!one(item, @[@"start", @"middle", @"end"])) return false; }
    else if ([key isEqual:@"dominant-baseline"]) { if (!one(item, @[@"auto", @"use-script", @"no-change", @"reset-size", @"ideographic", @"alphabetic", @"hanging", @"mathematical", @"central", @"middle", @"text-after-edge", @"text-before-edge"])) return false; }
    else if ([key isEqual:@"font-family"]) { if (!fontFamily(item)) return false; }
    else if ([key isEqual:@"font-size"]) { if (!length(item, true) && !one(item, @[@"xx-small", @"x-small", @"small", @"medium", @"large", @"x-large", @"xx-large", @"xxx-large", @"smaller", @"larger"])) return false; }
    else if ([key isEqual:@"font-weight"]) { if (!number(item, 1, 1000) && !one(item, @[@"normal", @"bold", @"bolder", @"lighter"])) return false; }
    else if ([key isEqual:@"letter-spacing"]) { if (![item isEqual:@"normal"] && !(length(item) && ![item[1] isEqual:@"%"])) return false; }
    else return false;
  }
  return true;
}

// Canonical embedded PNG metadata only; no compressed pixel decoder is called.
inline std::optional<UserRaycastMenuRaster::Image> png(UserRaycastMenuRaster::View v) {
  using namespace UserRaycastMenuRaster;
  const uint8_t signature[] = {137,80,78,71,13,10,26,10};
  if (v.n < 45 || v.n > 65536 || memcmp(v.p, signature, 8) || !v.is(12, "IHDR")) return {};
  size_t width = be(v, 16, 4), height = be(v, 20, 4);
  if (!width || !height || width > 4096 || height > 4096) return {};
  bool data = false, palette = false, transparency = false; size_t dataBytes = 0, colors = 0;
  for (size_t at = 8; v.has(at, 12);) {
    size_t size = be(v, at, 4); if (!v.has(at + 12, size)) return {}; size_t end = at + 12 + size;
    uint32_t crc = 0xffffffff;
    for (size_t i = at + 4; i < end - 4; i++) { crc ^= v[i]; for (int bit = 0; bit < 8; bit++) crc = (crc >> 1) ^ (0xedb88320U & (0U - (crc & 1U))); }
    if ((crc ^ 0xffffffff) != be(v, end - 4, 4)) return {};
    if (v.is(at + 4, "IHDR")) {
      if (at != 8 || size != 13 || v[26] || v[27] || v[28] > 1) return {};
      unsigned depth = v[24], color = v[25];
      if (!((color == 0 && (depth == 1 || depth == 2 || depth == 4 || depth == 8 || depth == 16)) || (color == 3 && (depth == 1 || depth == 2 || depth == 4 || depth == 8)) || ((color == 2 || color == 4 || color == 6) && (depth == 8 || depth == 16)))) return {};
    } else if (v.is(at + 4, "PLTE")) {
      if (palette || data || !size || size % 3 || size > 768 || v[25] == 0 || v[25] == 4 || (v[25] == 3 && size / 3 > (1U << v[24]))) return {};
      palette = true; colors = size / 3;
    } else if (v.is(at + 4, "tRNS")) {
      if (transparency || data || !((v[25] == 0 && size == 2) || (v[25] == 2 && size == 6) || (v[25] == 3 && size && size <= colors))) return {};
      transparency = true;
    } else if (v.is(at + 4, "IDAT")) { if (v[25] == 3 && !palette) return {}; data = true; dataBytes += size; }
    else if (v.is(at + 4, "IEND")) { if (size || !dataBytes || end != v.n) return {}; return Image{Bytes(v.p, v.p + v.n), width, height, 1, 1}; }
    else return {};
    at = end;
  }
  return {};
}
inline std::optional<UserRaycastMenuRaster::Image> raster(NSString *source) {
  if (!text(source, 87500)) return {};
  for (NSString *mime in @[@"image/png", @"image/jpeg", @"image/gif", @"image/webp"]) {
    NSString *prefix = [NSString stringWithFormat:@"data:%@;base64,", mime]; if (![source hasPrefix:prefix]) continue;
    NSString *encoded = [source substringFromIndex:prefix.length];
    NSData *bytes = [[NSData alloc] initWithBase64EncodedString:encoded options:0];
    if (!bytes || bytes.length > 65536 || ![[bytes base64EncodedStringWithOptions:0] isEqualToString:encoded]) return {};
    UserRaycastMenuRaster::View view{static_cast<const uint8_t *>(bytes.bytes), bytes.length};
    return [mime isEqual:@"image/png"] ? png(view) : UserRaycastMenuRaster::read(view, mime.UTF8String, 4096);
  }
  return {};
}

inline NSArray *geometry(NSString *kind) {
  if (one(kind, @[@"svg", @"symbol", @"use", @"image", @"mask"])) return @[@"x", @"y", @"width", @"height"];
  if ([kind isEqual:@"rect"]) return @[@"x", @"y", @"width", @"height", @"rx", @"ry"];
  if ([kind isEqual:@"circle"]) return @[@"cx", @"cy", @"r"];
  if ([kind isEqual:@"ellipse"]) return @[@"cx", @"cy", @"rx", @"ry"];
  if (one(kind, @[@"line", @"linearGradient"])) return @[@"x1", @"y1", @"x2", @"y2"];
  if ([kind isEqual:@"radialGradient"]) return @[@"cx", @"cy", @"r"];
  return one(kind, @[@"text", @"tspan"]) ? @[@"x", @"y"] : @[];
}
inline NSArray *graphics() { return @[@"svg", @"g", @"path", @"rect", @"circle", @"ellipse", @"line", @"polyline", @"polygon", @"use", @"image", @"text", @"tspan", @"symbol"]; }
inline bool node(id value, NSArray *nodes) {
  NSString *kind = value[@"kind"];
  if (!one(kind, @[@"svg", @"g", @"defs", @"path", @"rect", @"circle", @"ellipse", @"line", @"polyline", @"polygon", @"linearGradient", @"radialGradient", @"stop", @"clipPath", @"mask", @"use", @"image", @"text", @"tspan", @"title", @"desc", @"symbol"])) return false;
  NSMutableArray *required = [@[@"kind", @"children"] mutableCopy], *optional = [@[@"style", @"transform"] mutableCopy];
  if ([geometry(kind) count]) [optional addObject:@"lengths"];
  if (one(kind, @[@"svg", @"symbol"])) { [optional addObject:@"viewBox"]; [required addObject:@"aspect"]; }
  if ([kind isEqual:@"image"]) { [required addObject:@"aspect"]; [optional addObject:@"image"]; }
  if (one(kind, @[@"path", @"polyline", @"polygon"])) [required addObject:@"path"];
  if (one(kind, @[@"linearGradient", @"radialGradient", @"clipPath", @"mask"])) [required addObject:@"units"];
  if (one(kind, @[@"linearGradient", @"radialGradient"])) [optional addObject:@"gradientTransform"];
  if ([kind isEqual:@"mask"]) [required addObject:@"contentUnits"];
  if ([kind isEqual:@"stop"]) [required addObject:@"offset"];
  if ([kind isEqual:@"use"]) [required addObject:@"link"];
  if (!fields(value, required, optional) || !array(value[@"children"], 512)) return false;
  for (id child in value[@"children"]) {
    if ([child isKindOfClass:NSString.class]) { if (!one(kind, @[@"text", @"tspan"]) || !text(child, 65536)) return false; }
    else if (!integer(child, 0, double(nodes.count) - 1)) return false;
  }
  if (value[@"style"] && !style(value[@"style"], nodes)) return false;
  for (NSString *key in @[@"transform", @"gradientTransform"]) if (value[key] && !tuple(value[key], 6)) return false;
  if (value[@"lengths"]) {
    if (!fields(value[@"lengths"], @[], geometry(kind))) return false;
    for (NSString *key in value[@"lengths"]) {
      id list = value[@"lengths"][key];
      if (!array(list, one(kind, @[@"text", @"tspan"]) ? 256 : 1) || ![list count]) return false;
      for (id item in list) if (!length(item, one(key, @[@"width", @"height", @"rx", @"ry", @"r"]))) return false;
    }
  }
  if (value[@"viewBox"]) {
    id box = value[@"viewBox"];
    if (!tuple(box, 4) || !number(box[2], 0, 4096) || !number(box[3], 0, 4096) || [box[2] doubleValue] == 0 || [box[3] doubleValue] == 0 || [box[2] doubleValue] * [box[3] doubleValue] > 8 * 1024 * 1024) return false;
  }
  if (value[@"aspect"]) {
    id aspect = value[@"aspect"];
    if (!array(aspect, 3) || [aspect count] != 3 || !integer(aspect[2], 0, 2)) return false;
    for (NSUInteger i = 0; i < 2; i++) if (!number(aspect[i], 0, 1) || ([aspect[i] doubleValue] != 0 && [aspect[i] doubleValue] != .5 && [aspect[i] doubleValue] != 1)) return false;
  }
  if (value[@"path"]) {
    if (!array(value[@"path"], 4096)) return false;
    NSUInteger index = 0;
    for (id command in value[@"path"]) {
      if (!array(command, 7) || ![command count] || !integer(command[0], 0, 3)) return false;
      int kind = [command[0] intValue]; if (index++ == 0 && kind != 0) return false;
      NSUInteger size = kind == 2 ? 7 : kind == 3 ? 1 : 3;
      if (!tuple(command, size)) return false;
    }
  }
  for (NSString *key in @[@"units", @"contentUnits"]) if (value[key] && !one(value[key], @[@"userSpaceOnUse", @"objectBoundingBox"])) return false;
  if (value[@"offset"] && !number(value[@"offset"], 0, 1)) return false;
  if (value[@"link"] && !reference(value[@"link"], nodes, graphics())) return false;
  if (value[@"image"]) {
    id image = value[@"image"];
    if (!fields(image, @[@"encoded", @"pixels", @"orientation"]) || !integer(image[@"orientation"], 1, 8)) return false;
    auto decoded = raster(image[@"encoded"]);
    if (!decoded || !integer(image[@"pixels"], 1, 1024 * 1024) || [image[@"pixels"] unsignedIntegerValue] != decoded->width * decoded->height * decoded->frames) return false;
  }
  return true;
}

struct State { int fill = -1, stroke = -1, clip = -1, mask = -1; double opacity = 1; };
inline State state(NSDictionary *node, State parent) {
  State result; NSDictionary *style = node[@"style"];
  auto ref = [&](NSString *key, bool inherited, int previous) -> int {
    id value = style[key];
    if ([value isEqual:@"inherit"] || (inherited && (!value || (global(value) && ![value isEqual:@"initial"])))) return previous;
    return [value isKindOfClass:NSDictionary.class] ? [value[@"ref"] intValue] : -1;
  };
  result.fill = ref(@"fill", true, parent.fill); result.stroke = ref(@"stroke", true, parent.stroke);
  result.clip = ref(@"clip-path", false, parent.clip); result.mask = ref(@"mask", false, parent.mask);
  id opacity = style[@"opacity"]; result.opacity = [opacity isEqual:@"inherit"] ? parent.opacity : number(opacity, 0, 1) ? [opacity doubleValue] : 1;
  return result;
}
inline bool work(NSArray *nodes, NSDictionary *claimed) {
  NSArray *keys = @[@"nodes", @"commands", @"text", @"offscreen", @"pixels"];
  if (!fields(claimed, keys)) return false;
  const size_t limits[] = {8192, 32768, 65536, 128, 1024 * 1024}; size_t totals[] = {0,0,0,0,1024};
  for (NSUInteger i = 0; i < keys.count; i++) if (!integer(claimed[keys[i]], 0, limits[i])) return false;
  std::vector<State> parents(nodes.count); size_t expected = 0, sourceNodes = 0;
  std::function<bool(size_t, State, size_t)> tree = [&](size_t index, State parent, size_t depth) -> bool {
    if (depth > 32 || index != expected++ || ++sourceNodes > 512) return false;
    parents[index] = parent; State current = state(nodes[index], parent);
    for (id child in nodes[index][@"children"]) {
      if ([child isKindOfClass:NSString.class]) { if (++sourceNodes > 512) return false; }
      else if (!tree([child unsignedIntegerValue], current, depth + 1)) return false;
    }
    return true;
  };
  if (!tree(0, State{}, 0) || expected != nodes.count) return false;
  auto charge = [&](size_t key, size_t value) -> bool { if (value > limits[key] - totals[key]) return false; totals[key] += value; return true; };
  auto surface = [&](size_t count) -> bool { return charge(3, count) && charge(4, count * 1024); };
  std::vector<bool> active(nodes.count, false);
  std::function<bool(size_t, State, size_t, bool)> visit = [&](size_t index, State parent, size_t depth, bool referenced) -> bool {
    NSDictionary *node = nodes[index]; NSString *kind = node[@"kind"];
    if (!referenced && one(kind, @[@"defs", @"title", @"desc", @"symbol", @"mask", @"clipPath", @"linearGradient", @"radialGradient", @"stop"])) return true;
    if (depth > 64 || active[index] || !charge(0, 1) || !charge(1, [node[@"path"] count])) return false;
    active[index] = true; State current = state(node, parent);
    auto resource = [&](int target) -> bool { return target < 0 || visit(size_t(target), parents[size_t(target)], depth + 1, true); };
    if (one(kind, graphics()) || one(kind, @[@"mask", @"clipPath"])) {
      if (current.opacity < 1 && !surface(1)) return false;
      if (current.clip >= 0 && (!surface(1) || !resource(current.clip))) return false;
      if (current.mask >= 0 && (!surface(2) || !resource(current.mask))) return false;
    }
    if (one(kind, @[@"path", @"rect", @"circle", @"ellipse", @"line", @"polyline", @"polygon", @"text", @"tspan"]) && (!resource(current.fill) || !resource(current.stroke))) return false;
    if (node[@"image"] && !charge(4, [node[@"image"][@"pixels"] unsignedIntegerValue])) return false;
    if ([kind isEqual:@"use"]) { int link = [node[@"link"] intValue]; if (link >= 0 && !visit(size_t(link), current, depth + 1, true)) return false; }
    else if (one(kind, @[@"linearGradient", @"radialGradient"])) {
      for (id child in node[@"children"]) if (![child isKindOfClass:NSString.class] && [nodes[[child unsignedIntegerValue]][@"kind"] isEqual:@"stop"] && !visit([child unsignedIntegerValue], current, depth + 1, true)) return false;
    } else if (one(kind, @[@"svg", @"g", @"symbol", @"mask", @"clipPath", @"text", @"tspan"])) {
      for (id child in node[@"children"]) {
        if ([child isKindOfClass:NSString.class]) { if (!charge(2, [child lengthOfBytesUsingEncoding:NSUTF8StringEncoding])) return false; }
        else if ((!one(kind, @[@"text", @"tspan"]) || [nodes[[child unsignedIntegerValue]][@"kind"] isEqual:@"tspan"]) && !visit([child unsignedIntegerValue], current, depth + 1, false)) return false;
      }
    }
    active[index] = false; return true;
  };
  if (!visit(0, State{}, 0, false)) return false;
  for (NSUInteger i = 0; i < keys.count; i++) if ([claimed[keys[i]] unsignedIntegerValue] != totals[i]) return false;
  return true;
}
// V2 is a private wire escape for leading-FEFF text children. Reconstruct the
// original strings before the existing closed node/schema/work validation;
// no consumer receives a second drawing model or a transport marker.
inline std::optional<NSArray *> restoreTextUnits(NSArray *nodes) {
  NSMutableArray *restored=[nodes mutableCopy]; size_t total=0; bool found=false;
  for (NSUInteger index=0;index<nodes.count;++index) {
    NSDictionary *node=nodes[index]; NSArray *children=node[@"children"];
    if (!array(children,512)) return {};
    NSMutableArray *next=nil;
    for (NSUInteger child=0;child<children.count;++child) {
      id entry=children[child]; if (![entry isKindOfClass:NSDictionary.class]) continue;
      if (!one(node[@"kind"],@[@"text",@"tspan"]) || !fields(entry,@[@"utf16"]) || !array(entry[@"utf16"],65536)) return {};
      NSArray *raw=entry[@"utf16"];
      if (!raw.count || raw.count>65536-total || !integer(raw[0],0xfeff,0xfeff)) return {};
      total+=raw.count; std::vector<uint16_t> units; units.reserve(raw.count);
      for (id value in raw) {
        if (!integer(value,0,65535)) return {};
        uint16_t unit=[value unsignedIntegerValue];
        if ((unit<32 && unit!=9 && unit!=10 && unit!=13) || (unit>=127 && unit<=159)) return {};
        units.push_back(unit);
      }
      // The aggregate unit ceiling is checked before these bounded buffers.
      if (!UserRaycastMenuSVGTextIndex::characters(units.data(),units.size(),[](size_t) { return true; })) return {};
      NSString *string=[[NSString alloc] initWithCharacters:units.data() length:units.size()];
      if (!text(string,65536)) return {};
      if (!next) next=[children mutableCopy]; next[child]=string; found=true;
    }
    if (next) { NSMutableDictionary *copy=[node mutableCopy]; copy[@"children"]=next; restored[index]=copy; }
  }
  return found ? std::optional<NSArray *>(restored) : std::nullopt;
}
inline std::optional<Model> read(NSData *source) {
  if (![source isKindOfClass:NSData.class] || source.length > 65536) return {};
  NSError *error = nil; id value = [NSJSONSerialization JSONObjectWithData:source options:0 error:&error];
  if (error || !fields(value, @[@"version", @"nodes", @"work"]) || !integer(value[@"version"], 1, 2) || !array(value[@"nodes"], 512) || ![value[@"nodes"] count]) return {};
  NSArray *nodes = value[@"nodes"];
  for (id item in nodes) if (![item isKindOfClass:NSDictionary.class] || ![item[@"kind"] isKindOfClass:NSString.class]) return {};
  if ([value[@"version"] integerValue]==2) {
    auto decoded=restoreTextUnits(nodes); if (!decoded) return {}; nodes=*decoded;
    value=@{@"version":@1,@"nodes":nodes,@"work":value[@"work"]};
  }
  if (![nodes[0][@"kind"] isEqual:@"svg"]) return {};
  for (id item in nodes) if (!node(item, nodes)) return {};
  if (!work(nodes, value[@"work"])) return {};
  return Model{value};
}
inline NSString *const ArtworkPrefix = @"data:application/vnd.tockteam.svg+json;base64,";
inline std::optional<Model> readArtwork(NSString *source) {
  if (![source isKindOfClass:NSString.class] || source.length > ArtworkPrefix.length + 87384 || ![source hasPrefix:ArtworkPrefix]) return {};
  NSString *encoded = [source substringFromIndex:ArtworkPrefix.length];
  NSData *data = [[NSData alloc] initWithBase64EncodedString:encoded options:0];
  if (!data || data.length > 65536 || ![[data base64EncodedStringWithOptions:0] isEqualToString:encoded]) return {};
  return read(data);
}
}
