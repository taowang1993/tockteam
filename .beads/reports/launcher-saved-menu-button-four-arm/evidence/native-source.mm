#define NAPI_VERSION 8
#include <node_api.h>
#import <AppKit/AppKit.h>
#include <string>
#include <cstring>
#include <memory>
#include "user-raycast-menu-raster.h"
#include "user-raycast-menu-artwork.h"
#include "user-raycast-menu-svg-draw.h"
#include "user-raycast-menu-reconcile.h"
#include "user-raycast-menu-bundle-native.h"
#include "launcher-symbol-native.h"

static const size_t WireBytes = 2 * 1024 * 1024;
static BOOL exact(id value, NSArray<NSString *> *keys) {
  return [value isKindOfClass:NSDictionary.class] && [[NSSet setWithArray:[value allKeys]] isEqualToSet:[NSSet setWithArray:keys]];
}
static BOOL boolean(id value) { return [value isKindOfClass:NSNumber.class] && CFGetTypeID((__bridge CFTypeRef)value) == CFBooleanGetTypeID(); }
static BOOL text(id value, NSUInteger limit, NSUInteger *total) {
  if (![value isKindOfClass:NSString.class]) return NO;
  NSData *bytes = [value dataUsingEncoding:NSUTF8StringEncoding allowLossyConversion:NO];
  if (!bytes || bytes.length > limit || [value rangeOfString:[NSString stringWithFormat:@"%C", (unichar)0]].location != NSNotFound) return NO;
  // Private symbol names may be longer than public enum tokens; the source tree keeps its 64 KiB gate.
  if (total && (*total += bytes.length) > 131072) return NO;
  return YES;
}
static BOOL match(NSString *value, NSString *pattern) { return [value rangeOfString:pattern options:NSRegularExpressionSearch].location != NSNotFound; }
static uint32_t word(const unsigned char *p) { uint32_t value; memcpy(&value, p, 4); return CFSwapInt32BigToHost(value); }
// Only canonical static PNG chunks reach AppKit; bound dimensions before decompression.
static NSData *artworkPNG(NSString *encoded, NSUInteger *pixels) {
  if (!text(encoded, 87384, NULL)) return nil;
  NSData *data = [[NSData alloc] initWithBase64EncodedString:encoded options:0];
  if (!data || data.length < 45 || data.length > 65536 || ![[data base64EncodedStringWithOptions:0] isEqualToString:encoded]) return nil;
  const unsigned char *p = (const unsigned char *)data.bytes;
  const unsigned char signature[8] = {137,80,78,71,13,10,26,10};
  if (memcmp(p, signature, 8) || memcmp(p + 12, "IHDR", 4) || !word(p + 16) || !word(p + 20) || word(p + 16) > 256 || word(p + 20) > 256) return nil;
  BOOL sawData = NO, palette = NO, transparency = NO; NSUInteger dataBytes = 0, colors = 0;
  for (NSUInteger offset = 8; offset + 12 <= data.length;) {
    NSUInteger size = word(p + offset), end = offset + size + 12;
    if (end > data.length) return nil;
    uint32_t crc = 0xffffffff;
    for (NSUInteger i = offset + 4; i < end - 4; i++) { crc ^= p[i]; for (int bit = 0; bit < 8; bit++) crc = (crc >> 1) ^ (0xedb88320U & (0U - (crc & 1U))); }
    if ((crc ^ 0xffffffff) != word(p + end - 4)) return nil;
    const unsigned char *kind = p + offset + 4;
    if (!memcmp(kind, "IHDR", 4)) {
      if (offset != 8 || size != 13 || p[26] || p[27] || p[28] > 1) return nil;
      unsigned depth = p[24], color = p[25];
      if (!((color == 0 && (depth == 1 || depth == 2 || depth == 4 || depth == 8 || depth == 16))
        || (color == 3 && (depth == 1 || depth == 2 || depth == 4 || depth == 8))
        || ((color == 2 || color == 4 || color == 6) && (depth == 8 || depth == 16)))) return nil;
    } else if (!memcmp(kind, "PLTE", 4)) {
      if (palette || sawData || !size || size % 3 || size > 768 || p[25] == 0 || p[25] == 4 || (p[25] == 3 && size / 3 > (1U << p[24]))) return nil;
      palette = YES; colors = size / 3;
    } else if (!memcmp(kind, "tRNS", 4)) {
      if (transparency || sawData || !((p[25] == 0 && size == 2) || (p[25] == 2 && size == 6) || (p[25] == 3 && size && size <= colors))) return nil;
      transparency = YES;
    } else if (!memcmp(kind, "IDAT", 4)) { if (p[25] == 3 && !palette) return nil; sawData = YES; dataBytes += size; }
    else if (!memcmp(kind, "IEND", 4)) { if (size || !dataBytes || end != data.length) return nil; *pixels = word(p + 16) * word(p + 20); return data; }
    else return nil;
    offset = end;
  }
  return nil;
}
static NSData *artworkRaster(NSString *source, NSUInteger *pixels, NSUInteger *width = nullptr, NSUInteger *height = nullptr, NSUInteger *frames = nullptr, NSString **type = nullptr) {
  if (!text(source, 87416, NULL)) return nil;
  for (NSString *mime in @[@"image/png", @"image/jpeg", @"image/gif", @"image/webp"]) {
    NSString *prefix = [NSString stringWithFormat:@"data:%@;base64,", mime]; if (![source hasPrefix:prefix]) continue;
    NSString *encoded = [source substringFromIndex:prefix.length];
    if ([mime isEqualToString:@"image/png"]) {
      NSData *data = artworkPNG(encoded, pixels); if (!data) return nil;
      const auto *p = static_cast<const uint8_t *>(data.bytes);
      if (width) *width = word(p + 16); if (height) *height = word(p + 20); if (frames) *frames = 1; if (type) *type = @"public.png";
      return data;
    }
    NSData *data = [[NSData alloc] initWithBase64EncodedString:encoded options:0];
    if (!data || ![[data base64EncodedStringWithOptions:0] isEqualToString:encoded]) return nil;
    auto image = UserRaycastMenuRaster::read({static_cast<const uint8_t *>(data.bytes), data.length}, mime.UTF8String);
    if (!image) return nil;
    *pixels = image->width * image->height * image->frames;
    if (width) *width = image->width; if (height) *height = image->height; if (frames) *frames = image->frames;
    if (type) *type = [mime isEqualToString:@"image/jpeg"] ? @"public.jpeg" : [mime isEqualToString:@"image/gif"] ? @"com.compuserve.gif" : @"org.webmproject.webp";
    return [NSData dataWithBytes:image->bytes.data() length:image->bytes.size()];
  }
  return nil;
}
static BOOL rows(id value, NSUInteger depth, NSUInteger nesting, NSUInteger *count, NSUInteger *items, NSUInteger *bytes, NSUInteger *imageBytes, NSUInteger *pixels, NSMutableSet *handles) {
  if (![value isKindOfClass:NSArray.class] || [value count] > 512 || depth > 16) return NO;
  for (id row in value) {
    if (!exact(row, @[@"kind", @"title", @"subtitle", @"tooltip", @"symbol", @"artwork", @"alternate", @"key", @"modifiers", @"eventId", @"children"]) || ++*count > 512 || !UserRaycastMenuArtwork::validate(row[@"artwork"], imageBytes, pixels)) return NO;
    NSString *kind = row[@"kind"];
    if (![@[@"item", @"heading", @"separator", @"submenu"] containsObject:kind] || !boolean(row[@"alternate"])) return NO;
    for (NSString *key in @[@"title", @"subtitle", @"tooltip", @"symbol", @"key", @"eventId"]) {
      if (!text(row[key], [key isEqualToString:@"tooltip"] ? 4096 : 512, bytes)) return NO;
    }
    NSNumber *modifiers = row[@"modifiers"];
    if (![modifiers isKindOfClass:NSNumber.class] || boolean(modifiers) || modifiers.doubleValue != modifiers.intValue || modifiers.intValue < 0 || modifiers.intValue > 15) return NO;
    if ([row[@"symbol"] length] && !match(row[@"symbol"], @"^[a-z0-9.]{1,128}$")) return NO;
    NSString *event = row[@"eventId"];
    if (event.length && (!match(event, @"^action-(0|[1-9][0-9]{0,15})$") || [handles containsObject:event])) return NO;
    if (event.length) [handles addObject:event];
    if ([kind isEqualToString:@"item"]) { if (++*items > 256) return NO; }
    else if (event.length || [row[@"alternate"] boolValue] || [row[@"key"] length] || modifiers.intValue) return NO;
    NSUInteger next = nesting + ([kind isEqualToString:@"submenu"] ? 1 : 0);
    if (next > 8 || !rows(row[@"children"], depth + 1, next, count, items, bytes, imageBytes, pixels, handles)) return NO;
    if (![kind isEqualToString:@"submenu"] && [row[@"children"] count]) return NO;
    NSString *key = row[@"key"];
    if (key.length && !(key.length == 1 && [@"abcdefghijklmnopqrstuvwxyz0123456789.,;=+-[]{}«»()/\\'`§^@$ " containsString:key])
      && ![@[@"enter", @"backspace", @"delete", @"tab", @"arrowup", @"arrowdown", @"arrowleft", @"arrowright", @"pageup", @"pagedown", @"home", @"end", @"escape"] containsObject:key]) return NO;
  }
  return YES;
}
static NSDictionary *decode(NSString *wire) {
  NSData *data = [wire dataUsingEncoding:NSUTF8StringEncoding allowLossyConversion:NO];
  if (!data || data.length > WireBytes) return nil;
  id snapshot = [NSJSONSerialization JSONObjectWithData:data options:0 error:NULL];
  if (!exact(snapshot, @[@"generation", @"title", @"tooltip", @"symbol", @"artwork", @"image", @"loading", @"busy", @"placeholder", @"rows"])) return nil;
  NSUInteger count = 0, items = 0, bytes = 0, imageBytes = 0, pixels = 0;
  if (!UserRaycastMenuArtwork::validate(snapshot[@"artwork"], &imageBytes, &pixels)) return nil;
  if (!text(snapshot[@"generation"], 128, NULL) || !match(snapshot[@"generation"], @"^[a-f0-9-]{36}$") || !boolean(snapshot[@"loading"]) || !boolean(snapshot[@"busy"]) || !boolean(snapshot[@"placeholder"])) return nil;
  for (NSString *key in @[@"title", @"tooltip", @"symbol"]) if (!text(snapshot[key], [key isEqualToString:@"tooltip"] ? 4096 : 512, &bytes)) return nil;
  if ([snapshot[@"symbol"] length] && !match(snapshot[@"symbol"], @"^[a-z0-9.]{1,128}$")) return nil;
  if (!text(snapshot[@"image"], 1398104, NULL) || !rows(snapshot[@"rows"], 0, 0, &count, &items, &bytes, &imageBytes, &pixels, [NSMutableSet set])) return nil;
  return snapshot;
}
static NSEventModifierFlags modifiers(NSUInteger flags) {
  return (flags & 1 ? NSEventModifierFlagCommand : 0) | (flags & 2 ? NSEventModifierFlagControl : 0)
    | (flags & 4 ? NSEventModifierFlagOption : 0) | (flags & 8 ? NSEventModifierFlagShift : 0);
}
static NSString *equivalent(NSString *key) {
  NSDictionary *keys = @{@"enter": @"\r", @"backspace": @"\x08", @"delete": @"\x7f", @"tab": @"\t", @"escape": @"\x1b",
    @"arrowup": @"\uf700", @"arrowdown": @"\uf701", @"arrowleft": @"\uf702", @"arrowright": @"\uf703", @"home": @"\uf729", @"end": @"\uf72b", @"pageup": @"\uf72c", @"pagedown": @"\uf72d"};
  return keys[key] ?: key;
}
static NSImage *symbol(NSString *name) {
  if (!name.length) return nil;
  NSImage *image = [NSImage imageWithSystemSymbolName:name accessibilityDescription:nil];
  if (!image) @throw [NSException exceptionWithName:@"UnsupportedSymbol" reason:@"Unsupported menu symbol" userInfo:nil];
  image.size = NSMakeSize(16, 16);
  return image;
}
static NSImage *png(NSString *encoded) {
  NSData *bytes = [[NSData alloc] initWithBase64EncodedString:encoded options:0];
  if (!bytes || bytes.length < 24 || bytes.length > 1024 * 1024) return nil;
  const unsigned char *p = (const unsigned char *)bytes.bytes;
  const unsigned char signature[8] = {137,80,78,71,13,10,26,10};
  uint32_t width = 0, height = 0; memcpy(&width, p + 16, 4); memcpy(&height, p + 20, 4); width = CFSwapInt32BigToHost(width); height = CFSwapInt32BigToHost(height);
  if (memcmp(p, signature, 8) || !width || !height || width > 1024 || height > 1024) return nil;
  NSImage *image = [[NSImage alloc] initWithData:bytes];
  if (image) image.size = NSMakeSize(18, 18);
  return image;
}

static NSColor *artworkColor(NSString *value) {
  if (!value.length) return NSColor.labelColor;
  unsigned int rgba = 0; [[NSScanner scannerWithString:[value substringFromIndex:1]] scanHexInt:&rgba];
  return [NSColor colorWithSRGBRed:((rgba >> 24) & 255) / 255.0 green:((rgba >> 16) & 255) / 255.0 blue:((rgba >> 8) & 255) / 255.0 alpha:(rgba & 255) / 255.0];
}
static NSImage *orientedImage(NSImage *source, unsigned orientation) {
  if (orientation == 1) return source;
  CGFloat w = source.size.width, h = source.size.height;
  auto transform = UserRaycastMenuRaster::orientationTransform((size_t)w, (size_t)h, orientation); if (!transform) return nil;
  NSAffineTransformStruct matrix = {transform->a, transform->b, transform->c, transform->d, transform->tx, transform->ty}; NSSize size = NSMakeSize(transform->width, transform->height);
  NSImage *result = [NSImage imageWithSize:size flipped:NO drawingHandler:^BOOL(NSRect bounds) {
    [NSGraphicsContext saveGraphicsState];
    @try {
      NSAffineTransform *target = [NSAffineTransform transform]; [target translateXBy:bounds.origin.x yBy:bounds.origin.y]; [target scaleXBy:bounds.size.width / size.width yBy:bounds.size.height / size.height]; [target concat];
      NSAffineTransform *transform = [NSAffineTransform transform]; transform.transformStruct = matrix; [transform concat];
      [source drawInRect:NSMakeRect(0, 0, w, h) fromRect:NSZeroRect operation:NSCompositingOperationSourceOver fraction:1 respectFlipped:NO hints:nil];
    } @finally { [NSGraphicsContext restoreGraphicsState]; }
    return YES;
  }];
  result.cacheMode = NSImageCacheNever; return result;
}
static NSImage *artworkImage(id raw, NSImage *fallback) {
  if (raw == NSNull.null) return nil;
  NSDictionary *value = raw;
  NSMutableDictionary<NSString *, NSImage *> *decoded = [NSMutableDictionary dictionary];
  NSDictionary *orientations = @{@"light": @"orientationLight", @"dark": @"orientationDark", @"fallbackLight": @"fallbackOrientationLight", @"fallbackDark": @"fallbackOrientationDark"};
  for (NSString *key in @[@"light", @"dark", @"fallbackLight", @"fallbackDark"]) {
    if (![value[key] length]) continue;
    if ([value[key] hasPrefix:UserRaycastMenuSVG::ArtworkPrefix]) {
      NSImage *image = UserRaycastMenuSVGDraw::render(value[key]);
      if (image) decoded[key] = orientedImage(image, [value[orientations[key]] unsignedIntValue]);
      continue;
    }
    NSUInteger area = 0, width = 0, height = 0, frames = 0; NSString *type = nil;
    NSData *bytes = artworkRaster(value[key], &area, &width, &height, &frames, &type);
    // The class's direct list excludes user-installed image filter services.
    if (!bytes || ![NSBitmapImageRep.imageUnfilteredTypes containsObject:type]) continue;
    NSBitmapImageRep *rep = bytes ? [[NSBitmapImageRep alloc] initWithData:bytes] : nil;
    // Decoder failure is optional artwork failure, never loss of menu text or actions.
    if (!rep || rep.pixelsWide != (NSInteger)width || rep.pixelsHigh != (NSInteger)height) continue;
    NSNumber *frameCount = [rep valueForProperty:NSImageFrameCount];
    if (frameCount && (![frameCount isKindOfClass:NSNumber.class] || frameCount.doubleValue < 1 || frameCount.doubleValue > frames || frameCount.doubleValue != frameCount.unsignedIntegerValue)) continue;
    if (frameCount) [rep setProperty:NSImageCurrentFrame withValue:@0];
    NSImage *image = [[NSImage alloc] initWithSize:NSMakeSize(rep.pixelsWide, rep.pixelsHigh)];
    [image addRepresentation:rep];
    decoded[key] = orientedImage(image, [value[orientations[key]] unsignedIntValue]);
  }
  if (!decoded.count) return nil;
  NSDictionary<NSString *, NSImage *> *images = decoded.copy;
  // Read the appearance at drawing time; immutable captures may be drawn on any thread.
  NSImage *result = [NSImage imageWithSize:NSMakeSize(16, 16) flipped:NO drawingHandler:^BOOL(NSRect destination) {
    @autoreleasepool {
      NSString *appearance = [NSAppearance.currentDrawingAppearance bestMatchFromAppearancesWithNames:@[NSAppearanceNameAqua, NSAppearanceNameDarkAqua]];
      BOOL dark = [appearance isEqualToString:NSAppearanceNameDarkAqua];
      NSString *key = dark ? @"dark" : @"light", *templateKey = dark ? @"templateDark" : @"templateLight";
      if (!images[key]) { key = dark ? @"fallbackDark" : @"fallbackLight"; templateKey = dark ? @"fallbackTemplateDark" : @"fallbackTemplateLight"; }
      NSImage *source = images[key]; BOOL custom = source != nil; source = source ?: fallback; if (!source) return YES;
      NSBitmapImageRep *bitmap = [[NSBitmapImageRep alloc] initWithBitmapDataPlanes:NULL pixelsWide:32 pixelsHigh:32 bitsPerSample:8 samplesPerPixel:4 hasAlpha:YES isPlanar:NO colorSpaceName:NSCalibratedRGBColorSpace bytesPerRow:0 bitsPerPixel:0];
      // Tag the empty destination before drawing so source and tint colors stay in sRGB.
      bitmap = [bitmap bitmapImageRepByRetaggingWithColorSpace:NSColorSpace.sRGBColorSpace];
      NSGraphicsContext *context = bitmap ? [NSGraphicsContext graphicsContextWithBitmapImageRep:bitmap] : nil;
      if (!context) return NO;
      NSString *tint = value[dark ? @"tintDark" : @"tintLight"];
      NSColor *color = artworkColor(tint);
      [NSGraphicsContext saveGraphicsState];
      @try {
        NSGraphicsContext.currentContext = context;
        NSRect bounds = NSMakeRect(0, 0, 32, 32);
        // Clear only this owned bitmap; compositing never touches the menu's background.
        [NSColor.clearColor setFill]; NSRectFillUsingOperation(bounds, NSCompositingOperationCopy);
        if (custom && [value[@"mask"] isEqualToString:@"circle"]) [[NSBezierPath bezierPathWithOvalInRect:bounds] addClip];
        else if (custom && [value[@"mask"] isEqualToString:@"roundedRectangle"]) [[NSBezierPath bezierPathWithRoundedRect:bounds xRadius:3.84 yRadius:3.84] addClip];
        CGFloat ratio = MIN(32 / source.size.width, 32 / source.size.height);
        NSSize size = NSMakeSize(source.size.width * ratio, source.size.height * ratio);
        [source drawInRect:NSMakeRect((32 - size.width) / 2, (32 - size.height) / 2, size.width, size.height) fromRect:NSZeroRect operation:NSCompositingOperationSourceOver fraction:1 respectFlipped:NO hints:nil];
        if (custom && (tint.length || [value[templateKey] boolValue])) { [color setFill]; NSRectFillUsingOperation(bounds, NSCompositingOperationSourceIn); }
      } @finally { [NSGraphicsContext restoreGraphicsState]; }
      NSImage *paint = [[NSImage alloc] initWithSize:NSMakeSize(16, 16)]; bitmap.size = paint.size; [paint addRepresentation:bitmap];
      [paint drawInRect:destination fromRect:NSZeroRect operation:NSCompositingOperationSourceOver fraction:1 respectFlipped:NO hints:nil];
      return YES;
    }
  }];
  result.cacheMode = NSImageCacheNever;
  return result;
}

struct Click { std::string generation, event, type; };
static void deliver(napi_env env, napi_value callback, void *, void *data) {
  std::unique_ptr<Click> click(static_cast<Click *>(data));
  if (!env || !callback) return;
  napi_value args[3], receiver;
  if (napi_get_undefined(env, &receiver) != napi_ok
    || napi_create_string_utf8(env, click->generation.c_str(), click->generation.size(), &args[0]) != napi_ok
    || napi_create_string_utf8(env, click->event.c_str(), click->event.size(), &args[1]) != napi_ok
    || napi_create_string_utf8(env, click->type.c_str(), click->type.size(), &args[2]) != napi_ok) return;
  napi_call_function(env, receiver, callback, 3, args, nullptr);
}

static NSString *statusButtonTitle(NSDictionary *snapshot) {
  NSString *title = snapshot[@"title"];
  return [snapshot[@"loading"] boolValue] ? [title stringByAppendingString:@" …"] : title;
}

static CGFloat statusButtonLength(NSString *title) {
  CGFloat width = [title sizeWithAttributes:@{NSFontAttributeName: [NSFont menuBarFontOfSize:0]}].width + 32;
  return MIN(240, MAX(24, width));
}

@interface TockTeamExtensionMenu : NSObject <NSMenuDelegate>
@property(nonatomic, strong) NSStatusItem *status;
@property(nonatomic, strong) NSDictionary *snapshot;
@property(nonatomic, strong) NSDictionary *deferred;
@property(nonatomic, strong) NSImage *image;
@property(nonatomic, copy) NSString *imageBytes;
@property(nonatomic) napi_threadsafe_function dispatch;
@property(nonatomic) napi_threadsafe_function trackingDispatch;
@property(nonatomic) BOOL trackingQueued;
@property(nonatomic) BOOL tracking;
@property(nonatomic) BOOL closed;
- (void)update:(NSDictionary *)snapshot;
- (void)close;
@end

static void deliverTracking(napi_env env, napi_value callback, void *, void *data) {
  TockTeamExtensionMenu *owner = (__bridge_transfer TockTeamExtensionMenu *)data;
  owner.trackingQueued = NO;
  if (!env || !callback || owner.closed) return;
  napi_value open, receiver;
  if (napi_get_undefined(env, &receiver) != napi_ok || napi_get_boolean(env, owner.tracking, &open) != napi_ok) return;
  napi_call_function(env, receiver, callback, 1, &open, nullptr);
}

static void revokeMenuItem(NSMenuItem *item) {
  item.enabled = NO; item.target = nil; item.action = NULL; item.representedObject = nil;
  for (NSMenuItem *child in item.submenu.itemArray) revokeMenuItem(child);
}
static void reconcileMenu(NSMenu *menu, NSMenu *prepared);
struct NativeMenuReconciliation {
  __strong NSMenu *menu;
  __strong NSArray<NSMenuItem *> *previous;
  __strong NSArray<NSMenuItem *> *next;
  size_t previousCount() const { return previous.count; }
  size_t nextCount() const { return next.count; }
  bool same(size_t prior, size_t index) const {
    NSString *key = previous[prior].representedObject[@"rowIdentity"];
    return key && [key isEqual:next[index].representedObject[@"rowIdentity"]];
  }
  void put(size_t index, size_t match) {
    NSMenuItem *desired = next[index], *item = match < previous.count ? previous[match] : desired;
    if (item != desired) {
      item.title = desired.title; item.attributedTitle = desired.attributedTitle; item.toolTip = desired.toolTip; item.image = desired.image;
      item.keyEquivalent = desired.keyEquivalent; item.keyEquivalentModifierMask = desired.keyEquivalentModifierMask; item.alternate = desired.alternate;
      item.target = desired.target; item.action = desired.action; item.representedObject = desired.representedObject; item.enabled = desired.enabled;
      if (item.submenu && desired.submenu) reconcileMenu(item.submenu, desired.submenu);
      else { for (NSMenuItem *child in item.submenu.itemArray) revokeMenuItem(child); item.submenu = desired.submenu; }
    }
    if (index < (size_t)menu.numberOfItems && [menu itemAtIndex:index] == item) return;
    if (item.menu) [item.menu removeItem:item];
    [menu insertItem:item atIndex:index];
  }
  void finish() {
    while ((size_t)menu.numberOfItems > next.count) {
      NSMenuItem *item = menu.itemArray.lastObject; revokeMenuItem(item); [menu removeItem:item];
    }
  }
};
static void reconcileMenu(NSMenu *menu, NSMenu *prepared) {
  NativeMenuReconciliation port{menu, menu.itemArray.copy, prepared.itemArray.copy};
  UserRaycastMenuReconcile::reconcile(port);
}

@implementation TockTeamExtensionMenu
- (void)publishTracking {
  if (self.closed || !self.trackingDispatch || self.trackingQueued) return;
  // One coalesced lifecycle slot is independent of the bounded action queue, so a full
  // click queue cannot drop closure and leave an expired action exempt indefinitely.
  self.trackingQueued = YES;
  void *data = (__bridge_retained void *)self;
  if (napi_call_threadsafe_function(self.trackingDispatch, data, napi_tsfn_nonblocking) != napi_ok) {
    self.trackingQueued = NO; CFBridgingRelease(data);
  }
}
- (void)invoke:(NSMenuItem *)item {
  if (self.closed || !self.dispatch || [self.snapshot[@"busy"] boolValue]) return;
  NSDictionary *identity = item.representedObject;
  if (![identity isKindOfClass:NSDictionary.class] || ![identity[@"generation"] isEqual:self.snapshot[@"generation"]] || ![identity[@"eventId"] length]) return;
  NSEvent *event = NSApp.currentEvent;
  BOOL right = event && (event.type == NSEventTypeRightMouseDown || event.type == NSEventTypeRightMouseUp || (event.type == NSEventTypeOtherMouseUp && event.buttonNumber == 1));
  auto click = std::make_unique<Click>(Click{[identity[@"generation"] UTF8String], [identity[@"eventId"] UTF8String], right ? "right-click" : "left-click"});
  if (napi_call_threadsafe_function(self.dispatch, click.get(), napi_tsfn_nonblocking) == napi_ok) click.release();
}
- (NSMenu *)menu:(NSArray *)rows snapshot:(NSDictionary *)snapshot {
  NSMenu *menu = [[NSMenu alloc] initWithTitle:@""]; menu.autoenablesItems = NO; menu.delegate = self;
  for (NSUInteger index = 0; index < rows.count; index++) {
    NSDictionary *row = rows[index];
    NSString *kind = row[@"kind"];
    NSString *rowIdentity = [row[@"eventId"] length] ? [@"action:" stringByAppendingString:row[@"eventId"]] : [NSString stringWithFormat:@"%@:%lu", kind, (unsigned long)index];
    if ([kind isEqualToString:@"separator"]) { NSMenuItem *item = NSMenuItem.separatorItem; item.representedObject = @{@"rowIdentity": rowIdentity}; [menu addItem:item]; continue; }
    NSString *title = row[@"title"], *subtitle = row[@"subtitle"];
    NSString *combined = subtitle.length ? [NSString stringWithFormat:@"%@  %@", title, subtitle] : title;
    NSMenuItem *item = [[NSMenuItem alloc] initWithTitle:combined action:nil keyEquivalent:equivalent(row[@"key"])];
    item.representedObject = @{@"rowIdentity": rowIdentity};
    NSImage *fallback = symbol(row[@"symbol"]);
    item.toolTip = row[@"tooltip"]; item.image = artworkImage(row[@"artwork"], fallback) ?: fallback;
    // Keep the image column reserved while optional artwork loads or is unavailable.
    if (!item.image && row[@"artwork"] != NSNull.null) item.image = [[NSImage alloc] initWithSize:NSMakeSize(16, 16)];
    if (subtitle.length) {
      NSMutableAttributedString *label = [[NSMutableAttributedString alloc] initWithString:combined attributes:@{NSFontAttributeName: [NSFont menuFontOfSize:0]}];
      [label addAttribute:NSForegroundColorAttributeName value:NSColor.secondaryLabelColor range:NSMakeRange(title.length + 2, subtitle.length)]; item.attributedTitle = label;
    }
    item.keyEquivalentModifierMask = modifiers([row[@"modifiers"] unsignedIntegerValue]);
    if ([row[@"alternate"] boolValue]) { item.alternate = YES; item.keyEquivalentModifierMask |= NSEventModifierFlagOption; }
    if ([kind isEqualToString:@"submenu"]) { item.submenu = [self menu:row[@"children"] snapshot:snapshot]; item.enabled = [row[@"children"] count] > 0 && ![snapshot[@"busy"] boolValue]; }
    else {
      item.enabled = [kind isEqualToString:@"item"] && [row[@"eventId"] length] > 0 && ![snapshot[@"busy"] boolValue];
      if ([kind isEqualToString:@"item"] && [row[@"eventId"] length]) { item.target = self; item.action = @selector(invoke:); item.representedObject = @{@"rowIdentity": rowIdentity, @"generation": snapshot[@"generation"], @"eventId": row[@"eventId"]}; }
    }
    [menu addItem:item];
  }
  if (!rows.count) { NSMenuItem *empty = [[NSMenuItem alloc] initWithTitle:[snapshot[@"loading"] boolValue] ? @"Loading…" : @"No Actions" action:nil keyEquivalent:@""]; empty.enabled = NO; empty.representedObject = @{@"rowIdentity": @"empty"}; [menu addItem:empty]; }
  return menu;
}
- (void)button:(NSDictionary *)snapshot widthAlreadySet:(BOOL)widthAlreadySet {
  NSString *title = statusButtonTitle(snapshot);
#if TT_PROBE_OMIT_TITLE
  self.status.button.title = widthAlreadySet ? @"" : title;
#else
  self.status.button.title = title;
#endif
  self.status.button.toolTip = snapshot[@"tooltip"];
  NSImage *fallback = [snapshot[@"symbol"] length] ? symbol(snapshot[@"symbol"]) : self.image;
  NSImage *preparedImage = artworkImage(snapshot[@"artwork"], fallback) ?: fallback;
#if TT_PROBE_OMIT_IMAGE
  self.status.button.image = widthAlreadySet ? nil : preparedImage;
#else
  self.status.button.image = preparedImage;
#endif
  self.status.button.imagePosition = NSImageLeft;
  self.status.button.cell.lineBreakMode = NSLineBreakByTruncatingTail;
  if (!widthAlreadySet) self.status.length = statusButtonLength(title);
}
- (void)update:(NSDictionary *)snapshot {
  if (self.closed) @throw [NSException exceptionWithName:@"ClosedMenu" reason:@"Native menu is closed" userInfo:nil];
  NSImage *image = [self.imageBytes isEqualToString:snapshot[@"image"]] ? self.image : png(snapshot[@"image"]);
  if (!image) @throw [NSException exceptionWithName:@"InvalidImage" reason:@"Invalid menu image" userInfo:nil];
  if ([snapshot[@"symbol"] length]) symbol(snapshot[@"symbol"]);
  NSMenu *prepared = [self menu:snapshot[@"rows"] snapshot:snapshot];
  self.image = image; self.imageBytes = snapshot[@"image"];
  const BOOL setInitialWidth = !self.status && [snapshot[@"placeholder"] boolValue];
  if (!self.status) {
    CGFloat length = setInitialWidth ? statusButtonLength(statusButtonTitle(snapshot)) : NSVariableStatusItemLength;
    self.status = [NSStatusBar.systemStatusBar statusItemWithLength:length];
  }
  if (!self.status || !self.status.button) @throw [NSException exceptionWithName:@"UnavailableMenu" reason:@"Native menu is unavailable" userInfo:nil];
  if (self.status.menu) reconcileMenu(self.status.menu, prepared); else self.status.menu = prepared;
  self.snapshot = snapshot;
  // Rows are current immediately. Only the status button waits, keeping its anchor fixed.
  if (self.tracking) self.deferred = snapshot;
  else { self.deferred = nil; [self button:snapshot widthAlreadySet:setInitialWidth]; }
}
- (void)menuWillOpen:(NSMenu *)menu { if (menu == self.status.menu) { self.tracking = YES; [self publishTracking]; } }
- (void)menuDidClose:(NSMenu *)menu {
  if (menu != self.status.menu) return;
  self.tracking = NO;
  [self publishTracking];
  if (!self.closed && self.deferred) {
    NSDictionary *next = self.deferred; self.deferred = nil; [self button:next widthAlreadySet:NO];
  }
}
- (void)close {
  self.closed = YES;
  @try { [self.status.menu cancelTrackingWithoutAnimation]; if (self.status) [NSStatusBar.systemStatusBar removeStatusItem:self.status]; self.status = nil; }
  @finally {
    self.snapshot = nil; self.deferred = nil;
    if (self.dispatch) { napi_release_threadsafe_function(self.dispatch, napi_tsfn_abort); self.dispatch = nullptr; }
    if (self.trackingDispatch) { napi_release_threadsafe_function(self.trackingDispatch, napi_tsfn_abort); self.trackingDispatch = nullptr; }
  }
}
@end

struct State { __strong TockTeamExtensionMenu *owner; napi_env env; bool hook; };
static void cleanup(void *data) { auto state = static_cast<State *>(data); state->hook = false; @try { [state->owner close]; } @catch (NSException *) {} }
static void finalize(napi_env env, void *data, void *) {
  auto state = static_cast<State *>(data); if (state->hook) napi_remove_env_cleanup_hook(env, cleanup, state);
  @try { [state->owner close]; } @catch (NSException *) {} delete state;
}
static napi_value error(napi_env env, const char *message) { napi_throw_error(env, nullptr, message); return nullptr; }
static napi_value update(napi_env env, napi_callback_info info) {
  @autoreleasepool { @try {
    size_t count = 1; napi_value args[1], self; State *state = nullptr;
    if (napi_get_cb_info(env, info, &count, args, &self, nullptr) != napi_ok || napi_unwrap(env, self, (void **)&state) != napi_ok || !state || !NSThread.isMainThread || !NSApp) return error(env, "Native menu requires Desktop Main");
    napi_valuetype type; size_t size = 0;
    if (count != 1 || napi_typeof(env, args[0], &type) != napi_ok || type != napi_string || napi_get_value_string_utf8(env, args[0], nullptr, 0, &size) != napi_ok || size > WireBytes) return error(env, "Invalid native menu snapshot");
    std::string bytes(size + 1, '\0'); if (napi_get_value_string_utf8(env, args[0], bytes.data(), bytes.size(), &size) != napi_ok) return error(env, "Invalid native menu snapshot");
    NSString *wire = [[NSString alloc] initWithBytes:bytes.data() length:size encoding:NSUTF8StringEncoding]; NSDictionary *snapshot = decode(wire);
    if (!snapshot) return error(env, "Invalid native menu snapshot");
    [state->owner update:snapshot]; napi_value result; napi_get_undefined(env, &result); return result;
  } @catch (NSException *) { return error(env, "Native menu update failed"); } }
}
static napi_value close(napi_env env, napi_callback_info info) {
  @autoreleasepool { @try {
    napi_value self; State *state = nullptr;
    if (napi_get_cb_info(env, info, nullptr, nullptr, &self, nullptr) != napi_ok || napi_unwrap(env, self, (void **)&state) != napi_ok || !state || !NSThread.isMainThread) return error(env, "Native menu requires Desktop Main");
    [state->owner close]; napi_value result; napi_get_undefined(env, &result); return result;
  } @catch (NSException *) { return error(env, "Native menu cleanup failed"); } }
}
static napi_value inspectColdStatusItem(napi_env env, napi_callback_info info) {
  @autoreleasepool { @try {
    size_t count = 1;
    napi_value args[1], self, result;
    State *state = nullptr;
    if (napi_get_cb_info(env, info, &count, args, &self, nullptr) != napi_ok || count != 0
      || napi_unwrap(env, self, (void **)&state) != napi_ok || !state || !NSThread.isMainThread || !NSApp)
      return error(env, "Native status readback requires the owned Main");
    TockTeamExtensionMenu *owner = state->owner;
    NSDictionary *fields;
    if (owner.closed) {
      fields = @{@"closed": @YES, @"released": @(!owner.status && !owner.snapshot && !owner.deferred
        && !owner.dispatch && !owner.trackingDispatch)};
    } else {
      NSStatusItem *status = owner.status;
      NSStatusBarButton *button = status.button;
      NSMenu *menu = status.menu;
      NSImage *image = button.image;
      if (!status || !button || !menu || menu.itemArray.count > 1)
        return error(env, "Require an owned cold menu button");
      NSMutableArray *rows = [NSMutableArray arrayWithCapacity:menu.itemArray.count];
      for (NSMenuItem *item in menu.itemArray) {
        [rows addObject:@[item.title, @(item.enabled), @(item.alternate), item.keyEquivalent, @(item.hasSubmenu)]];
      }
      fields = @{@"closed": @NO, @"length": @(status.length),
        @"title": button.title, @"tooltip": button.toolTip ?: @"", @"enabled": @(button.enabled),
        @"image": image ? @[@(image.size.width), @(image.size.height), @(image.isTemplate)] : [NSNull null],
        @"imagePosition": @(button.imagePosition), @"lineBreak": @(button.cell.lineBreakMode), @"rows": rows};
    }
    NSData *bytes = [NSJSONSerialization dataWithJSONObject:fields options:0 error:nil];
    if (!bytes || bytes.length > 4096 || napi_create_string_utf8(env, (const char *)bytes.bytes, bytes.length, &result) != napi_ok)
      return error(env, "Cold status readback failed");
    return result;
  } @catch (NSException *) { return error(env, "Cold status readback failed"); } }
}

static napi_value create(napi_env env, napi_callback_info info) {
  @autoreleasepool { @try {
    // Loading this module never creates NSApplication, an icon, a window or an input observer.
    if (!NSThread.isMainThread || !NSApp) return error(env, "Native menu requires an existing Desktop application");
    size_t count = 2; napi_value args[2]; napi_valuetype type;
    if (napi_get_cb_info(env, info, &count, args, nullptr, nullptr) != napi_ok || count != 2) return error(env, "Invalid native menu callbacks");
    for (napi_value callback : args) if (napi_typeof(env, callback, &type) != napi_ok || type != napi_function) return error(env, "Invalid native menu callback");
    napi_value object, name; if (napi_create_object(env, &object) != napi_ok || napi_create_string_utf8(env, "TockTeam Extension Menu", NAPI_AUTO_LENGTH, &name) != napi_ok) return error(env, "Native menu is unavailable");
    auto state = std::make_unique<State>(State{[TockTeamExtensionMenu new], env, false});
    napi_threadsafe_function dispatch;
    if (napi_create_threadsafe_function(env, args[0], nullptr, name, 32, 1, nullptr, nullptr, nullptr, deliver, &dispatch) != napi_ok) return error(env, "Native menu is unavailable");
    state->owner.dispatch = dispatch; napi_unref_threadsafe_function(env, dispatch);
    napi_threadsafe_function trackingDispatch;
    if (napi_create_threadsafe_function(env, args[1], nullptr, name, 1, 1, nullptr, nullptr, nullptr, deliverTracking, &trackingDispatch) != napi_ok) { [state->owner close]; return error(env, "Native menu tracking is unavailable"); }
    state->owner.trackingDispatch = trackingDispatch; napi_unref_threadsafe_function(env, trackingDispatch);
    napi_property_descriptor methods[] = {{"update", nullptr, update, nullptr, nullptr, nullptr, napi_default, nullptr}, {"close", nullptr, close, nullptr, nullptr, nullptr, napi_default, nullptr},
      {"inspectColdStatusItem", nullptr, inspectColdStatusItem, nullptr, nullptr, nullptr, napi_default, nullptr}};
    if (napi_define_properties(env, object, sizeof(methods) / sizeof(methods[0]), methods) != napi_ok || napi_wrap(env, object, state.get(), finalize, nullptr, nullptr) != napi_ok) { [state->owner close]; return error(env, "Native menu is unavailable"); }
    State *owned = state.release();
    if (napi_add_env_cleanup_hook(env, cleanup, owned) != napi_ok) { [owned->owner close]; return error(env, "Native menu is unavailable"); }
    owned->hook = true; return object;
  } @catch (NSException *) { return error(env, "Native menu is unavailable"); } }
}
NAPI_MODULE_INIT() {
  napi_value factory, version;
  if (napi_create_function(env, "create", NAPI_AUTO_LENGTH, create, nullptr, &factory) != napi_ok || napi_set_named_property(env, exports, "create", factory) != napi_ok
    || napi_create_int32(env, 6, &version) != napi_ok || napi_set_named_property(env, exports, "abiVersion", version) != napi_ok
    || !TockTeamLauncherSymbol::install(env, exports)
    || !TockTeamSavedMenuBundle::install(env, exports)) return nullptr;
  return exports;
}
