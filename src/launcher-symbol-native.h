#pragma once
#include <node_api.h>
#import <AppKit/AppKit.h>
#include <algorithm>
#include <array>
#include <cmath>
#include <cstring>
#include <memory>
#include <string>
#include <vector>

namespace TockTeamLauncherSymbol {
static constexpr size_t Canvas = 80, MaxPending = 8, MaxPNGBytes = 65536;
enum class JobState { Preparing, Submitted, CancelRequested };
struct Job {
  explicit Job(napi_env environment) : env(environment) {}
  ~Job() { retire(); }
  Job(const Job &) = delete;
  Job &operator=(const Job &) = delete;
  void retire() {
    if (slot) { *slot = nullptr; slot = nullptr; }
    if (work) { napi_delete_async_work(env, work); work = nullptr; }
    if (promise) { napi_delete_reference(env, promise); promise = nullptr; }
  }
  const napi_env env;
  Job **slot = nullptr;
  napi_ref promise = nullptr;
  napi_deferred deferred = nullptr;
  napi_async_work work = nullptr;
  JobState state = JobState::Preparing;
  std::string name, color;
  std::vector<unsigned char> input, png;
  size_t width = 0, height = 0;
  bool artwork = false;
  bool success = false;
};
static std::array<Job *, MaxPending> pending{}; // Admission, cancellation and completion run on Desktop Main only.
struct Surface {
  CGContextRef value = nullptr;
  explicit Surface(size_t width = Canvas, size_t height = Canvas) {
    if (!width || !height || width > 1024 || height > 1024) return;
    CGColorSpaceRef space = CGColorSpaceCreateWithName(kCGColorSpaceSRGB);
    if (space) {
      const size_t rowBytes = ((width * 4 + 15) / 16) * 16;
      value = CGBitmapContextCreate(nullptr, width, height, 8, rowBytes, space,
        kCGImageAlphaPremultipliedLast | kCGBitmapByteOrder32Big);
      CGColorSpaceRelease(space);
    }
    if (value) CGContextClearRect(value, CGRectMake(0, 0, width, height));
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
static constexpr const char *DrawFailed = "The extension icon could not be drawn.";
static void reject(napi_env env, napi_deferred deferred, const char *text = DrawFailed) {
  napi_value message, error;
  if (napi_create_string_utf8(env, text, NAPI_AUTO_LENGTH, &message) == napi_ok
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
static bool encode(Job &job, CGContextRef context) {
  CGContextFlush(context);
  Image result(context);
  if (!result.value) return false;
  NSBitmapImageRep *rep = [[NSBitmapImageRep alloc] initWithCGImage:result.value];
  NSData *png = [rep representationUsingType:NSBitmapImageFileTypePNG properties:@{}];
  if (!png || !png.length || png.length > MaxPNGBytes) return false;
  const auto *bytes = static_cast<const unsigned char *>(png.bytes);
  job.png.assign(bytes, bytes + png.length);
  return true;
}
static bool rasterizeArtwork(Job &job) {
  NSData *input = [NSData dataWithBytes:job.input.data() length:job.input.size()];
  // CGImage is borrowed from this rep; keep its owner alive through the draw.
  __attribute__((objc_precise_lifetime)) NSBitmapImageRep *decoded = [[NSBitmapImageRep alloc] initWithData:input];
  if (!decoded || decoded.pixelsWide != static_cast<NSInteger>(job.width)
    || decoded.pixelsHigh != static_cast<NSInteger>(job.height)) return false;
  CGImageRef image = decoded.CGImage;
  if (!image || CGImageGetWidth(image) != job.width || CGImageGetHeight(image) != job.height) return false;
  Surface source(job.width, job.height), bitmap;
  if (!source.value || !bitmap.value) return false;
  CGContextDrawImage(source.value, CGRectMake(0, 0, job.width, job.height), image);
  CGContextFlush(source.value);
  const auto *pixels = static_cast<const unsigned char *>(CGBitmapContextGetData(source.value));
  const size_t stride = CGBitmapContextGetBytesPerRow(source.value);
  if (!pixels || stride < job.width * 4) return false;
  size_t left = job.width, top = job.height, right = 0, bottom = 0;
  bool painted = false;
  for (size_t y = 0; y < job.height; ++y) for (size_t x = 0; x < job.width; ++x) {
    if (!pixels[y * stride + x * 4 + 3]) continue;
    painted = true;
    left = std::min(left, x); right = std::max(right, x);
    top = std::min(top, y); bottom = std::max(bottom, y);
  }
  if (!painted) return encode(job, bitmap.value);
  const size_t width = right - left + 1, height = bottom - top + 1;
  Surface cropped(width, height);
  if (!cropped.value) return false;
  auto *output = static_cast<unsigned char *>(CGBitmapContextGetData(cropped.value));
  const size_t outputStride = CGBitmapContextGetBytesPerRow(cropped.value);
  if (!output || outputStride < width * 4) return false;
  // Copy rows in the same bitmap layout so trimming introduces no axis flip.
  for (size_t y = 0; y < height; ++y) std::memcpy(output + y * outputStride, pixels + (top + y) * stride + left * 4, width * 4);
  Image content(cropped.value);
  if (!content.value) return false;
  const CGFloat scale = (Canvas * 0.76) / std::max(width, height);
  const CGFloat drawnWidth = width * scale, drawnHeight = height * scale;
  CGContextSetInterpolationQuality(bitmap.value, kCGInterpolationHigh);
  CGContextDrawImage(bitmap.value, CGRectMake((Canvas - drawnWidth) / 2, (Canvas - drawnHeight) / 2, drawnWidth, drawnHeight), content.value);
  return encode(job, bitmap.value);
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
  return encode(job, bitmap.value);
}
static void execute(napi_env, void *data) {
  Job &job = *static_cast<Job *>(data);
  // No view, window, application, event, input observer or shared drawing state.
  try {
    @autoreleasepool { @try { job.success = job.artwork ? rasterizeArtwork(job) : rasterize(job); } @catch (NSException *) { job.success = false; } }
  } catch (...) { job.success = false; }
}
static void complete(napi_env env, napi_status status, void *data) {
  std::unique_ptr<Job> job(static_cast<Job *>(data));
  job->retire();
  napi_value bytes;
  if (status == napi_ok && job->success && !job->png.empty()
    && napi_create_buffer_copy(env, job->png.size(), job->png.data(), nullptr, &bytes) == napi_ok) napi_resolve_deferred(env, job->deferred, bytes);
  else reject(env, job->deferred, status == napi_cancelled ? "The extension icon drawing was canceled." : DrawFailed);
}
static napi_value queue(napi_env env, std::unique_ptr<Job> job, Job *&slot) {
  // Reserve before Promise and async work initialization can invoke JavaScript hooks.
  job->slot = &slot;
  slot = job.get();
  napi_value promise, resource;
  if (napi_create_promise(env, &job->deferred, &promise) != napi_ok) return fail(env, "Extension icons are unavailable.");
  if (napi_create_reference(env, promise, 1, &job->promise) != napi_ok
    || napi_create_string_utf8(env, "TockTeam Launcher Icon", NAPI_AUTO_LENGTH, &resource) != napi_ok
    || napi_create_async_work(env, nullptr, resource, execute, complete, job.get(), &job->work) != napi_ok
    || napi_queue_async_work(env, job->work) != napi_ok) {
    job->retire();
    reject(env, job->deferred);
    return promise;
  }
  job->state = JobState::Submitted;
  job.release();
  return promise;
}
static napi_value cancel(napi_env env, napi_callback_info info) {
  if (!NSThread.isMainThread || !NSApp) return fail(env, "Extension icons require an existing Desktop application.");
  size_t count = 2;
  napi_value args[2], result;
  bool isPromise = false, canceled = false;
  if (napi_get_cb_info(env, info, &count, args, nullptr, nullptr) != napi_ok || count != 1
    || napi_is_promise(env, args[0], &isPromise) != napi_ok || !isPromise) return fail(env, "Invalid extension icon job.");
  for (Job *job : pending) {
    if (!job || job->env != env || job->state != JobState::Submitted) continue;
    napi_value promise;
    bool matches = false;
    if (napi_get_reference_value(env, job->promise, &promise) != napi_ok
      || napi_strict_equals(env, promise, args[0], &matches) != napi_ok || !matches) continue;
    canceled = napi_cancel_async_work(env, job->work) == napi_ok;
    if (canceled) job->state = JobState::CancelRequested;
    break;
  }
  return napi_get_boolean(env, canceled, &result) == napi_ok ? result : fail(env, "Extension icon cancellation is unavailable.");
}
static napi_value render(napi_env env, napi_callback_info info) {
  try { @autoreleasepool { @try {
    if (!NSThread.isMainThread || !NSApp) return fail(env, "Extension symbols require an existing Desktop application.");
    auto slot = std::find(pending.begin(), pending.end(), nullptr);
    if (slot == pending.end()) return fail(env, "Extension symbol rendering is busy.");
    size_t count = 3; napi_value args[3];
    auto job = std::make_unique<Job>(env);
    if (napi_get_cb_info(env, info, &count, args, nullptr, nullptr) != napi_ok || count != 2
      || !string(env, args[0], 128, job->name) || !string(env, args[1], 7, job->color)) return fail(env, "Invalid extension symbol.");
    if (!validName(job->name) || !validColor(job->color)) return fail(env, "Invalid extension symbol.");
    return queue(env, std::move(job), *slot);
  } @catch (NSException *) { return fail(env, "Extension symbols are unavailable."); } } }
  catch (...) { return fail(env, "Extension symbols are unavailable."); }
}
static size_t pngDimension(const unsigned char *bytes) {
  return (static_cast<size_t>(bytes[0]) << 24) | (static_cast<size_t>(bytes[1]) << 16)
    | (static_cast<size_t>(bytes[2]) << 8) | bytes[3];
}
static napi_value renderArtwork(napi_env env, napi_callback_info info) {
  try { @autoreleasepool { @try {
    if (!NSThread.isMainThread || !NSApp) return fail(env, "Extension icons require an existing Desktop application.");
    auto slot = std::find(pending.begin(), pending.end(), nullptr);
    if (slot == pending.end()) return fail(env, "Extension icon rendering is busy.");
    size_t count = 2; napi_value args[2];
    bool buffer = false; void *data = nullptr; size_t length = 0;
    if (napi_get_cb_info(env, info, &count, args, nullptr, nullptr) != napi_ok || count != 1
      || napi_is_buffer(env, args[0], &buffer) != napi_ok || !buffer
      || napi_get_buffer_info(env, args[0], &data, &length) != napi_ok || !data || length < 45 || length > MaxPNGBytes) return fail(env, "Invalid extension artwork.");
    const auto *bytes = static_cast<const unsigned char *>(data);
    static constexpr unsigned char signature[] = {137, 80, 78, 71, 13, 10, 26, 10};
    if (std::memcmp(bytes, signature, sizeof(signature)) || pngDimension(bytes + 8) != 13
      || std::memcmp(bytes + 12, "IHDR", 4)) return fail(env, "Invalid extension artwork.");
    auto job = std::make_unique<Job>(env);
    job->width = pngDimension(bytes + 16); job->height = pngDimension(bytes + 20);
    if (!job->width || !job->height || job->width > 1024 || job->height > 1024) return fail(env, "Invalid extension artwork.");
    job->artwork = true; job->input.assign(bytes, bytes + length);
    return queue(env, std::move(job), *slot);
  } @catch (NSException *) { return fail(env, "Extension artwork is unavailable."); } } }
  catch (...) { return fail(env, "Extension artwork is unavailable."); }
}
static bool install(napi_env env, napi_value exports) {
  napi_value factory, version;
  return napi_create_function(env, "renderLauncherSymbol", NAPI_AUTO_LENGTH, render, nullptr, &factory) == napi_ok
    && napi_set_named_property(env, exports, "renderLauncherSymbol", factory) == napi_ok
    && napi_create_int32(env, 1, &version) == napi_ok && napi_set_named_property(env, exports, "launcherSymbolAbiVersion", version) == napi_ok
    && napi_create_function(env, "renderLauncherArtwork", NAPI_AUTO_LENGTH, renderArtwork, nullptr, &factory) == napi_ok
    && napi_set_named_property(env, exports, "renderLauncherArtwork", factory) == napi_ok
    && napi_create_int32(env, 1, &version) == napi_ok && napi_set_named_property(env, exports, "launcherArtworkAbiVersion", version) == napi_ok
    && napi_create_function(env, "cancelLauncherIconJob", NAPI_AUTO_LENGTH, cancel, nullptr, &factory) == napi_ok
    && napi_set_named_property(env, exports, "cancelLauncherIconJob", factory) == napi_ok;
}
}
