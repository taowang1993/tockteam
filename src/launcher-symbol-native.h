#pragma once
#include <node_api.h>
#import <AppKit/AppKit.h>
#include <cmath>
#include <memory>
#include <string>
#include <vector>

namespace TockTeamLauncherSymbol {
static constexpr size_t Canvas = 80, MaxPending = 8, MaxPNGBytes = 65536;
static size_t pending = 0; // Admission and completion run on Desktop Main only.
struct Job {
  napi_deferred deferred = nullptr;
  napi_async_work work = nullptr;
  std::string name, color;
  std::vector<unsigned char> png;
  bool success = false;
};
struct Surface {
  CGContextRef value = nullptr;
  Surface() {
    CGColorSpaceRef space = CGColorSpaceCreateWithName(kCGColorSpaceSRGB);
    if (space) {
      value = CGBitmapContextCreate(nullptr, Canvas, Canvas, 8, Canvas * 4, space,
        kCGImageAlphaPremultipliedLast | kCGBitmapByteOrder32Big);
      CGColorSpaceRelease(space);
    }
    if (value) CGContextClearRect(value, CGRectMake(0, 0, Canvas, Canvas));
  }
  ~Surface() { if (value) CGContextRelease(value); }
  Surface(const Surface &) = delete;
  Surface &operator=(const Surface &) = delete;
};
struct Image {
  CGImageRef value;
  explicit Image(CGContextRef context) : value(CGBitmapContextCreateImage(context)) {}
  ~Image() { if (value) CGImageRelease(value); }
  Image(const Image &) = delete;
  Image &operator=(const Image &) = delete;
};
static napi_value fail(napi_env env, const char *message) {
  napi_throw_error(env, nullptr, message);
  return nullptr;
}
static void reject(napi_env env, napi_deferred deferred) {
  napi_value message, error;
  if (napi_create_string_utf8(env, "The extension symbol could not be drawn.", NAPI_AUTO_LENGTH, &message) == napi_ok
    && napi_create_error(env, nullptr, message, &error) == napi_ok) napi_reject_deferred(env, deferred, error);
  else {
    napi_value empty;
    if (napi_get_undefined(env, &empty) == napi_ok) napi_reject_deferred(env, deferred, empty);
  }
}
static bool string(napi_env env, napi_value value, size_t limit, std::string &output) {
  napi_valuetype type;
  size_t length = 0, copied = 0;
  if (napi_typeof(env, value, &type) != napi_ok || type != napi_string
    || napi_get_value_string_utf8(env, value, nullptr, 0, &length) != napi_ok || !length || length > limit) return false;
  std::vector<char> bytes(length + 1);
  if (napi_get_value_string_utf8(env, value, bytes.data(), bytes.size(), &copied) != napi_ok || copied != length) return false;
  output.assign(bytes.data(), length);
  return output.find('\0') == std::string::npos;
}
static bool validName(const std::string &value) {
  if (value.empty() || value.size() > 128) return false;
  for (size_t index = 0; index < value.size(); ++index) {
    const unsigned char c = value[index];
    if (!(c >= 'a' && c <= 'z') && !(c >= '0' && c <= '9') && !(index && c == '.')) return false;
  }
  return true;
}
static bool validColor(const std::string &value) {
  if (value.size() != 7 || value[0] != '#') return false;
  for (size_t index = 1; index < value.size(); ++index) {
    const unsigned char c = value[index];
    if (!(c >= 'a' && c <= 'f') && !(c >= '0' && c <= '9')) return false;
  }
  return true;
}
static bool rasterize(Job &job) {
  NSString *name = [[NSString alloc] initWithBytes:job.name.data() length:job.name.size() encoding:NSUTF8StringEncoding];
  NSString *color = [[NSString alloc] initWithBytes:job.color.data() length:job.color.size() encoding:NSUTF8StringEncoding];
  NSImage *original = [[NSImage imageWithSystemSymbolName:name accessibilityDescription:nil] copy];
  if (!original) return false;
  NSImage *symbol = [original imageWithSymbolConfiguration:[NSImageSymbolConfiguration configurationWithPointSize:32 weight:NSFontWeightMedium scale:NSImageSymbolScaleLarge]];
  if (!symbol) return false;
  const NSSize size = symbol.size;
  if (!std::isfinite(size.width) || !std::isfinite(size.height)
    || size.width <= 0 || size.height <= 0 || size.width > 1024 || size.height > 1024) return false;
  Surface mask, bitmap;
  if (!mask.value || !bitmap.value) return false;
  NSGraphicsContext *context = [NSGraphicsContext graphicsContextWithCGContext:mask.value flipped:NO];
  if (!context) return false;
  [NSGraphicsContext saveGraphicsState];
  @try {
    NSGraphicsContext.currentContext = context;
    const CGFloat scale = 40.0 / MAX(size.width, size.height);
    const CGFloat width = size.width * scale, height = size.height * scale;
    [symbol drawInRect:NSMakeRect((Canvas - width) / 2, (Canvas - height) / 2, width, height)
      fromRect:NSZeroRect operation:NSCompositingOperationSourceOver fraction:1 respectFlipped:NO hints:nil];
    [context flushGraphics];
  } @finally { [NSGraphicsContext restoreGraphicsState]; }
  Image stencil(mask.value);
  if (!stencil.value) return false;
  unsigned int rgb = 0;
  if (![[NSScanner scannerWithString:[color substringFromIndex:1]] scanHexInt:&rgb]) return false;
  CGContextSetRGBFillColor(bitmap.value, ((rgb >> 16) & 255) / 255.0, ((rgb >> 8) & 255) / 255.0, (rgb & 255) / 255.0, 1);
  // One fixed canvas: the tile occupies 0.83, with its glyph centered inside it.
  CGPathRef tile = CGPathCreateWithRoundedRect(CGRectMake(6.8, 6.8, 66.4, 66.4), 13, 13, nullptr);
  if (!tile) return false;
  CGContextAddPath(bitmap.value, tile); CGPathRelease(tile); CGContextFillPath(bitmap.value);
  CGContextSaveGState(bitmap.value);
  CGContextClipToMask(bitmap.value, CGRectMake(0, 0, Canvas, Canvas), stencil.value);
  CGContextSetRGBFillColor(bitmap.value, 1, 1, 1, 1);
  CGContextFillRect(bitmap.value, CGRectMake(0, 0, Canvas, Canvas));
  CGContextRestoreGState(bitmap.value);
  CGContextFlush(bitmap.value);
  Image result(bitmap.value);
  if (!result.value) return false;
  NSBitmapImageRep *rep = [[NSBitmapImageRep alloc] initWithCGImage:result.value];
  NSData *png = [rep representationUsingType:NSBitmapImageFileTypePNG properties:@{}];
  if (!png || !png.length || png.length > MaxPNGBytes) return false;
  const auto *bytes = static_cast<const unsigned char *>(png.bytes);
  job.png.assign(bytes, bytes + png.length);
  return true;
}
static void execute(napi_env, void *data) {
  Job &job = *static_cast<Job *>(data);
  // No view, window, application, event, input observer or shared drawing state.
  try {
    @autoreleasepool { @try { job.success = rasterize(job); } @catch (NSException *) { job.success = false; } }
  } catch (...) { job.success = false; }
}
static void complete(napi_env env, napi_status status, void *data) {
  std::unique_ptr<Job> job(static_cast<Job *>(data));
  if (pending) --pending;
  napi_delete_async_work(env, job->work);
  napi_value bytes;
  if (status == napi_ok && job->success && !job->png.empty()
    && napi_create_buffer_copy(env, job->png.size(), job->png.data(), nullptr, &bytes) == napi_ok) napi_resolve_deferred(env, job->deferred, bytes);
  else reject(env, job->deferred);
}
static napi_value render(napi_env env, napi_callback_info info) {
  try { @autoreleasepool { @try {
    if (!NSThread.isMainThread || !NSApp) return fail(env, "Extension symbols require an existing Desktop application.");
    if (pending >= MaxPending) return fail(env, "Extension symbol rendering is busy.");
    size_t count = 3; napi_value args[3];
    auto job = std::make_unique<Job>();
    if (napi_get_cb_info(env, info, &count, args, nullptr, nullptr) != napi_ok || count != 2
      || !string(env, args[0], 128, job->name) || !string(env, args[1], 7, job->color)) return fail(env, "Invalid extension symbol.");
    if (!validName(job->name) || !validColor(job->color)) return fail(env, "Invalid extension symbol.");
    napi_value promise, resource;
    if (napi_create_promise(env, &job->deferred, &promise) != napi_ok) return fail(env, "Extension symbols are unavailable.");
    if (napi_create_string_utf8(env, "TockTeam Launcher Symbol", NAPI_AUTO_LENGTH, &resource) != napi_ok) { reject(env, job->deferred); return promise; }
    if (napi_create_async_work(env, nullptr, resource, execute, complete, job.get(), &job->work) != napi_ok) { reject(env, job->deferred); return promise; }
    if (napi_queue_async_work(env, job->work) != napi_ok) { napi_delete_async_work(env, job->work); reject(env, job->deferred); return promise; }
    ++pending; job.release(); return promise;
  } @catch (NSException *) { return fail(env, "Extension symbols are unavailable."); } } }
  catch (...) { return fail(env, "Extension symbols are unavailable."); }
}
static bool install(napi_env env, napi_value exports) {
  napi_value factory, version;
  return napi_create_function(env, "renderLauncherSymbol", NAPI_AUTO_LENGTH, render, nullptr, &factory) == napi_ok
    && napi_set_named_property(env, exports, "renderLauncherSymbol", factory) == napi_ok
    && napi_create_int32(env, 1, &version) == napi_ok && napi_set_named_property(env, exports, "launcherSymbolAbiVersion", version) == napi_ok;
}
}
