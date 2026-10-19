#define NAPI_VERSION 8
#include <node_api.h>
#include "../../src/user-raycast-clipboard-content.h"
#import <ImageIO/ImageIO.h>
#include <string>

static napi_value json(napi_env env, id value) {
  NSData *bytes = [NSJSONSerialization dataWithJSONObject:value options:0 error:NULL];
  napi_value result;
  if (!bytes || napi_create_string_utf8(env, (const char *)bytes.bytes, bytes.length, &result) != napi_ok) return nullptr;
  return result;
}
static napi_value prepare(napi_env env, napi_callback_info info) {
  @autoreleasepool { @try {
    size_t count = 1, size = 0; napi_value arg;
    if (napi_get_cb_info(env, info, &count, &arg, nullptr, nullptr) != napi_ok || count != 1
      || napi_get_value_string_utf8(env, arg, nullptr, 0, &size) != napi_ok || size > UserRaycastClipboard::WireBytes) {
      napi_throw_error(env, nullptr, "Invalid fixture input"); return nullptr;
    }
    std::string bytes(size + 1, '\0');
    if (napi_get_value_string_utf8(env, arg, bytes.data(), bytes.size(), &size) != napi_ok) return nullptr;
    BOOL clear = NO;
    NSDictionary *values = UserRaycastClipboard::prepare([[NSString alloc] initWithBytes:bytes.data() length:size encoding:NSUTF8StringEncoding], &clear);
    if (!values) { napi_throw_error(env, nullptr, "Invalid Clipboard content"); return nullptr; }
    NSMutableDictionary *types = [NSMutableDictionary new], *images = [NSMutableDictionary new];
    for (NSString *type in values) {
      NSData *data = values[type]; types[type] = [data base64EncodedStringWithOptions:0];
      if (![type isEqual:NSPasteboardTypeTIFF]) continue;
      CGImageSourceRef source = CGImageSourceCreateWithData((__bridge CFDataRef)data, nullptr);
      if (!source) continue;
      CGImageRef image = CGImageSourceCreateImageAtIndex(source, 0, nullptr); CFRelease(source);
      if (!image) continue;
      size_t width = CGImageGetWidth(image), height = CGImageGetHeight(image);
      NSMutableDictionary *description = [@{@"width": @(width), @"height": @(height)} mutableCopy];
      if (width == 2 && height == 1) {
        unsigned char pixels[8] = {};
        CGColorSpaceRef color = CGColorSpaceCreateDeviceRGB();
        CGContextRef context = CGBitmapContextCreate(pixels, 2, 1, 8, 8, color, kCGImageAlphaPremultipliedLast | kCGBitmapByteOrder32Big);
        CGColorSpaceRelease(color);
        if (context) {
          CGContextDrawImage(context, CGRectMake(0, 0, 2, 1), image); CGContextRelease(context);
          NSMutableArray *rgba = [NSMutableArray new]; for (int i = 0; i < 8; i++) [rgba addObject:@(pixels[i])];
          description[@"rgba"] = rgba;
        }
      }
      CGImageRelease(image); images[type] = description;
    }
    return json(env, @{@"clear": @(clear), @"types": types, @"images": images, @"hasApplication": @(NSApp != nil)});
  } @catch (NSException *) { napi_throw_error(env, nullptr, "Fixture preparation failed"); return nullptr; } }
}
static napi_value fixtureJPEG(napi_env env, napi_callback_info) {
  @autoreleasepool {
    unsigned char pixels[8] = {255, 0, 0, 255, 0, 255, 0, 255};
    CGColorSpaceRef color = CGColorSpaceCreateDeviceRGB();
    CGContextRef context = CGBitmapContextCreate(pixels, 2, 1, 8, 8, color, kCGImageAlphaPremultipliedLast | kCGBitmapByteOrder32Big);
    CGColorSpaceRelease(color);
    CGImageRef image = context ? CGBitmapContextCreateImage(context) : nullptr;
    if (context) CGContextRelease(context);
    NSMutableData *data = [NSMutableData new];
    CGImageDestinationRef destination = CGImageDestinationCreateWithData((__bridge CFMutableDataRef)data, CFSTR("public.jpeg"), 1, nullptr);
    BOOL accepted = NO;
    if (image && destination) { CGImageDestinationAddImage(destination, image, nullptr); accepted = CGImageDestinationFinalize(destination); }
    if (image) CGImageRelease(image); if (destination) CFRelease(destination);
    napi_value result;
    if (!accepted || napi_create_string_utf8(env, [data base64EncodedStringWithOptions:0].UTF8String, NAPI_AUTO_LENGTH, &result) != napi_ok) return nullptr;
    return result;
  }
}
NAPI_MODULE_INIT() {
  napi_value operation, jpeg;
  if (napi_create_function(env, "prepare", NAPI_AUTO_LENGTH, prepare, nullptr, &operation) != napi_ok
    || napi_set_named_property(env, exports, "prepare", operation) != napi_ok
    || napi_create_function(env, "fixtureJPEG", NAPI_AUTO_LENGTH, fixtureJPEG, nullptr, &jpeg) != napi_ok
    || napi_set_named_property(env, exports, "fixtureJPEG", jpeg) != napi_ok) return nullptr;
  return exports;
}
