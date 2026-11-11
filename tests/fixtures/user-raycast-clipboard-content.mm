#define NAPI_VERSION 8
#include <node_api.h>
#include "../../src/user-raycast-clipboard-content.h"
#include "../../src/user-raycast-clipboard-preparation.h"
#import <ImageIO/ImageIO.h>
#import <CoreGraphics/CGPDFContext.h>
#include <condition_variable>
#include <chrono>
#include <mutex>
#include <string>

static napi_value json(napi_env env, id value) {
  NSData *bytes = [NSJSONSerialization dataWithJSONObject:value options:0 error:NULL];
  napi_value result;
  if (!bytes || napi_create_string_utf8(env, (const char *)bytes.bytes, bytes.length, &result) != napi_ok) return nullptr;
  return result;
}
static napi_value fixtureImageTypes(napi_env env, napi_callback_info) {
  @autoreleasepool {
    CFArrayRef identifiers = CGImageSourceCopyTypeIdentifiers();
    if (!identifiers) { napi_throw_error(env, nullptr, "ImageIO type identifier query unavailable"); return nullptr; }
    NSArray *types = CFBridgingRelease(identifiers);
    return json(env, types);
  }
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
      if ((width == 2 && height == 1) || (width == 1 && height == 2)) {
        unsigned char pixels[8] = {};
        CGColorSpaceRef color = CGColorSpaceCreateDeviceRGB();
        CGContextRef context = color ? CGBitmapContextCreate(pixels, width, height, 8, width * 4, color, kCGImageAlphaPremultipliedLast | kCGBitmapByteOrder32Big) : nullptr;
        if (color) CGColorSpaceRelease(color);
        if (context) {
          CGContextDrawImage(context, CGRectMake(0, 0, width, height), image); CGContextRelease(context);
          NSMutableArray *rgba = [NSMutableArray new]; for (size_t i = 0; i < width * height * 4; i++) [rgba addObject:@(pixels[i])];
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
static napi_value fixtureEncryptedPDF(napi_env env, napi_callback_info) {
  @autoreleasepool {
    NSMutableData *data = [NSMutableData new];
    CGDataConsumerRef consumer = CGDataConsumerCreateWithCFData((__bridge CFMutableDataRef)data);
    if (!consumer) return nullptr;
    CGRect mediaBox = CGRectMake(0, 0, 2, 1);
    NSDictionary *options = @{
      (__bridge NSString *)kCGPDFContextUserPassword: @"fixture-user-password",
      (__bridge NSString *)kCGPDFContextOwnerPassword: @"fixture-owner-password",
    };
    CGContextRef context = CGPDFContextCreate(consumer, &mediaBox, (__bridge CFDictionaryRef)options);
    CFRelease(consumer);
    if (!context) return nullptr;
    @try {
      CGPDFContextBeginPage(context, nullptr);
      CGContextSetRGBFillColor(context, 1, 0, 0, 1); CGContextFillRect(context, CGRectMake(0, 0, 1, 1));
      CGContextSetRGBFillColor(context, 0, 1, 0, 1); CGContextFillRect(context, CGRectMake(1, 0, 1, 1));
      CGPDFContextEndPage(context);
    } @finally {
      CGPDFContextClose(context);
      CGContextRelease(context);
    }
    napi_value result;
    NSString *encoded = [data base64EncodedStringWithOptions:0];
    if (napi_create_string_utf8(env, encoded.UTF8String, NAPI_AUTO_LENGTH, &result) != napi_ok) return nullptr;
    return result;
  }
}
// The fixture gates the exact production worker/receipt code without any pasteboard function.
static std::mutex GateMutex;
static std::condition_variable GateChanged;
static bool GateOpen = false;
static std::atomic<unsigned> WorkersStarted{0};
static std::atomic<bool> WorkerOnMain{false};
static NSDictionary<NSString *, NSData *> *gatedContent(NSString *wire, BOOL *clear) {
  WorkerOnMain = NSThread.isMainThread;
  ++WorkersStarted;
  std::unique_lock<std::mutex> lock(GateMutex);
  if (!GateChanged.wait_for(lock, std::chrono::seconds(5), [] { return GateOpen; })) return nil;
  lock.unlock(); return UserRaycastClipboard::prepare(wire, clear);
}
static napi_value prepareAsync(napi_env env, napi_callback_info info) { return UserRaycastClipboardPreparation::prepare(env, info); }
static napi_value prepareReference(napi_env env, napi_callback_info info) { return UserRaycastClipboardPreparation::prepare(env, info, UserRaycastClipboard::prepareReference); }
static napi_value prepareGated(napi_env env, napi_callback_info info) { return UserRaycastClipboardPreparation::prepare(env, info, gatedContent); }
static napi_value openGate(napi_env env, napi_callback_info) {
  { std::lock_guard<std::mutex> lock(GateMutex); GateOpen = true; } GateChanged.notify_all();
  napi_value value; return napi_get_undefined(env, &value) == napi_ok ? value : nullptr;
}
static napi_value workerState(napi_env env, napi_callback_info) {
  return json(env, @{@"started": @(WorkersStarted.load()), @"onMain": @(WorkerOnMain.load()), @"hasApplication": @(NSApp != nil)});
}
static napi_value consumePrepared(napi_env env, napi_callback_info info) {
  @autoreleasepool {
    auto receipt = UserRaycastClipboardPreparation::handle(env, info);
    if (!receipt) return nullptr;
    @try {
      BOOL clear = NO;
      NSDictionary *values = UserRaycastClipboardPreparation::take(env, info, &clear);
      if (!values) return nullptr;
      NSMutableDictionary *types = [NSMutableDictionary new];
      for (NSString *type in values) types[type] = [values[type] base64EncodedStringWithOptions:0];
      return json(env, @{@"clear": @(clear), @"types": types, @"hasApplication": @(NSApp != nil)});
    } @finally { receipt->discard(); }
  }
}
NAPI_MODULE_INIT() {
  napi_value operation, jpeg, encryptedPDF;
  if (napi_create_function(env, "prepare", NAPI_AUTO_LENGTH, prepare, nullptr, &operation) != napi_ok
    || napi_set_named_property(env, exports, "prepare", operation) != napi_ok
    || napi_create_function(env, "fixtureJPEG", NAPI_AUTO_LENGTH, fixtureJPEG, nullptr, &jpeg) != napi_ok
    || napi_set_named_property(env, exports, "fixtureJPEG", jpeg) != napi_ok
    || napi_create_function(env, "fixtureEncryptedPDF", NAPI_AUTO_LENGTH, fixtureEncryptedPDF, nullptr, &encryptedPDF) != napi_ok
    || napi_set_named_property(env, exports, "fixtureEncryptedPDF", encryptedPDF) != napi_ok) return nullptr;
  struct Operation { const char *name; napi_callback callback; };
  for (const Operation &operation : {Operation{"prepareAsync", prepareAsync}, {"prepareGated", prepareGated}, {"openGate", openGate}, {"workerState", workerState},
    {"consumePrepared", consumePrepared}, {"prepareReference", prepareReference}, {"attachPreparedImage", UserRaycastClipboardPreparation::attachPreparedImage}, {"discard", UserRaycastClipboardPreparation::discard},
    {"fixtureImageTypes", fixtureImageTypes}}) {
    napi_value function;
    if (napi_create_function(env, operation.name, NAPI_AUTO_LENGTH, operation.callback, nullptr, &function) != napi_ok
      || napi_set_named_property(env, exports, operation.name, function) != napi_ok) return nullptr;
  }
  return exports;
}
