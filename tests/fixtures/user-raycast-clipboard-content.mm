#define NAPI_VERSION 8
#include <node_api.h>
#import <AppKit/AppKit.h>
#import <CoreGraphics/CoreGraphics.h>
#import <CoreGraphics/CGPDFContext.h>
#import <ImageIO/ImageIO.h>
#include <cerrno>
#include <cmath>
#include <cstring>
#include <cstdlib>
#include <fcntl.h>
#include <limits>
#include <limits.h>
#include <sys/stat.h>
#include <sys/types.h>
#include <unistd.h>
#include <condition_variable>
#include <chrono>
#include <atomic>
#include <mutex>
#include <string>
#include <vector>

static ssize_t fixturePread(int descriptor, void *buffer, size_t count, off_t offset);
#define pread fixturePread
#include "../../src/user-raycast-clipboard-content.h"
#undef pread
#include "../../src/user-raycast-clipboard-preparation.h"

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
struct MutationContext {
  int parentDescriptor = -1, writerDescriptor = -1;
  std::string basename;
  std::vector<unsigned char> replacement;
  dev_t device = 0;
  ino_t inode = 0;
  off_t fileSize = 0;
  struct timespec originalMtime = {}, originalCtime = {};
  bool targetMatched = false, mutationAttempted = false, mutationCompleted = false;
  bool sameSizeAndInode = false, changedMtime = false, writerClosed = false, allReadBytesMatched = true;
  size_t bytesRead = 0;
  int error = 0;
};
static thread_local MutationContext *ActiveMutation = nullptr;
static int boundedError(int value) { return value > 0 ? value : EIO; }
static void mutationError(MutationContext *context, int value) {
  if (context && !context->error) context->error = boundedError(value);
}
static bool sameMtime(const struct timespec &left, const struct timespec &right) {
  return left.tv_sec == right.tv_sec && left.tv_nsec == right.tv_nsec;
}
static bool sameTarget(const struct stat &value, const MutationContext &context) {
  return value.st_dev == context.device && value.st_ino == context.inode && value.st_size == context.fileSize;
}
static bool privateTarget(const struct stat &value) {
  return S_ISREG(value.st_mode) && value.st_uid == getuid() && (value.st_mode & 07777) == 0600
    && value.st_nlink == 1 && value.st_size > 0 && (uint64_t)value.st_size <= UserRaycastClipboard::ImageInputBytes;
}
static int verifyTargetPath(MutationContext *context, struct stat *result) {
  struct stat value = {};
  if (context->parentDescriptor < 0 || context->basename.empty()) return EINVAL;
  if (fstatat(context->parentDescriptor, context->basename.c_str(), &value, AT_SYMLINK_NOFOLLOW)) return boundedError(errno);
  if (!privateTarget(value) || !sameTarget(value, *context)) return EIO;
  if (result) *result = value;
  return 0;
}
static int openMutationTarget(NSString *path, MutationContext *context) {
  if (!path || !context || context->replacement.empty() || context->replacement.size() > UserRaycastClipboard::ImageInputBytes) return EINVAL;
  NSString *parent = [path stringByDeletingLastPathComponent];
  const char *parentPath = parent.fileSystemRepresentation;
  const char *leaf = path.lastPathComponent.fileSystemRepresentation;
  if (!parentPath || !leaf || !leaf[0] || strchr(leaf, '/') || !strcmp(leaf, ".") || !strcmp(leaf, "..")) return EINVAL;
  char canonical[PATH_MAX];
  if (!realpath(parentPath, canonical)) return boundedError(errno);
  if (strcmp(canonical, parentPath)) return EINVAL;
  context->parentDescriptor = open(parentPath, O_RDONLY | O_DIRECTORY | O_CLOEXEC | O_NOFOLLOW);
  if (context->parentDescriptor < 0) return boundedError(errno);
  struct stat parentStat = {}, parentPathStat = {};
  if (fstat(context->parentDescriptor, &parentStat) || lstat(parentPath, &parentPathStat)) return boundedError(errno);
  if (!S_ISDIR(parentStat.st_mode) || S_ISLNK(parentPathStat.st_mode) || parentStat.st_dev != parentPathStat.st_dev
    || parentStat.st_ino != parentPathStat.st_ino || parentStat.st_uid != getuid() || (parentStat.st_mode & 07777) != 0700) return EACCES;
  try { context->basename.assign(leaf); } catch (...) { return ENOMEM; }
  struct stat initial = {}, pathStat = {};
  if (fstatat(context->parentDescriptor, context->basename.c_str(), &initial, AT_SYMLINK_NOFOLLOW)) return boundedError(errno);
  if (!privateTarget(initial) || (size_t)initial.st_size != context->replacement.size()) return EINVAL;
  context->device = initial.st_dev; context->inode = initial.st_ino; context->fileSize = initial.st_size;
  context->originalMtime = initial.st_mtimespec; context->originalCtime = initial.st_ctimespec;
  context->writerDescriptor = openat(context->parentDescriptor, context->basename.c_str(), O_WRONLY | O_CLOEXEC | O_NOFOLLOW | O_NONBLOCK);
  if (context->writerDescriptor < 0) return boundedError(errno);
  struct stat opened = {};
  if (fstat(context->writerDescriptor, &opened)) return boundedError(errno);
  if (!privateTarget(opened) || !sameTarget(opened, *context)
    || opened.st_mtimespec.tv_sec != initial.st_mtimespec.tv_sec || opened.st_mtimespec.tv_nsec != initial.st_mtimespec.tv_nsec
    || opened.st_ctimespec.tv_sec != initial.st_ctimespec.tv_sec || opened.st_ctimespec.tv_nsec != initial.st_ctimespec.tv_nsec) return EIO;
  int pathError = verifyTargetPath(context, &pathStat);
  if (pathError) return pathError;
  if (pathStat.st_mtimespec.tv_sec != initial.st_mtimespec.tv_sec || pathStat.st_mtimespec.tv_nsec != initial.st_mtimespec.tv_nsec
    || pathStat.st_ctimespec.tv_sec != initial.st_ctimespec.tv_sec || pathStat.st_ctimespec.tv_nsec != initial.st_ctimespec.tv_nsec) return EIO;
  int reader = openat(context->parentDescriptor, context->basename.c_str(), O_RDONLY | O_CLOEXEC | O_NOFOLLOW | O_NONBLOCK);
  if (reader < 0) return boundedError(errno);
  int error = 0;
  try {
    std::vector<unsigned char> original((size_t)initial.st_size);
    struct stat readerBefore = {}, readerAfter = {}, writerAfter = {};
    if (fstat(reader, &readerBefore)) error = boundedError(errno);
    if (!error && (!privateTarget(readerBefore) || !sameTarget(readerBefore, *context))) error = EIO;
    size_t offset = 0;
    while (!error && offset < original.size()) {
      ssize_t count = ::pread(reader, original.data() + offset, original.size() - offset, (off_t)offset);
      if (count < 0 && errno == EINTR) continue;
      if (count <= 0) { error = count < 0 ? boundedError(errno) : EIO; break; }
      offset += (size_t)count;
    }
    if (!error && fstat(reader, &readerAfter)) error = boundedError(errno);
    if (!error && fstat(context->writerDescriptor, &writerAfter)) error = boundedError(errno);
    if (!error && (!sameTarget(readerAfter, *context) || !sameTarget(writerAfter, *context)
      || readerBefore.st_mtimespec.tv_sec != readerAfter.st_mtimespec.tv_sec || readerBefore.st_mtimespec.tv_nsec != readerAfter.st_mtimespec.tv_nsec
      || readerBefore.st_ctimespec.tv_sec != readerAfter.st_ctimespec.tv_sec || readerBefore.st_ctimespec.tv_nsec != readerAfter.st_ctimespec.tv_nsec)) error = EIO;
    if (!error && memcmp(original.data(), context->replacement.data(), original.size()) == 0) error = EINVAL;
  } catch (...) { error = ENOMEM; }
  int closeResult = close(reader), closeError = errno;
  if (!error && closeResult) error = boundedError(closeError);
  if (error) return error;
  pathError = verifyTargetPath(context, nullptr);
  return pathError;
}
static bool performMutation(MutationContext *context) {
  struct stat before = {}, pathBefore = {};
  if (fstat(context->writerDescriptor, &before)) { mutationError(context, errno); return false; }
  if (!privateTarget(before) || !sameTarget(before, *context)) { mutationError(context, EIO); return false; }
  int pathError = verifyTargetPath(context, &pathBefore);
  if (pathError) { mutationError(context, pathError); return false; }
  if (!sameMtime(before.st_mtimespec, context->originalMtime) || !sameMtime(before.st_ctimespec, context->originalCtime)
    || !sameMtime(pathBefore.st_mtimespec, context->originalMtime) || !sameMtime(pathBefore.st_ctimespec, context->originalCtime)) {
    mutationError(context, EIO); return false;
  }
  size_t offset = 0;
  while (offset < context->replacement.size()) {
    ssize_t count = pwrite(context->writerDescriptor, context->replacement.data() + offset, context->replacement.size() - offset, (off_t)offset);
    if (count < 0 && errno == EINTR) continue;
    if (count <= 0) { mutationError(context, count < 0 ? errno : EIO); return false; }
    offset += (size_t)count;
  }
  struct timespec times[2] = {{0, UTIME_OMIT}, context->originalMtime};
  if (context->originalMtime.tv_sec < std::numeric_limits<time_t>::max()) times[1].tv_sec++;
  else if (context->originalMtime.tv_sec > std::numeric_limits<time_t>::min()) times[1].tv_sec--;
  else { mutationError(context, EOVERFLOW); return false; }
  if (futimens(context->writerDescriptor, times)) { mutationError(context, errno); return false; }
  struct stat after = {}, pathAfter = {};
  if (fstat(context->writerDescriptor, &after)) { mutationError(context, errno); return false; }
  pathError = verifyTargetPath(context, &pathAfter);
  context->sameSizeAndInode = sameTarget(after, *context) && sameTarget(pathAfter, *context);
  context->changedMtime = !sameMtime(context->originalMtime, after.st_mtimespec);
  if (!context->sameSizeAndInode || !context->changedMtime) { mutationError(context, pathError ? pathError : EIO); return false; }
  context->mutationCompleted = true;
  return true;
}
static ssize_t fixturePread(int descriptor, void *buffer, size_t count, off_t offset) {
  MutationContext *context = ActiveMutation;
  if (!context) return ::pread(descriptor, buffer, count, offset);
  if (context->error) { errno = context->error; return -1; }
  struct stat value = {};
  if (fstat(descriptor, &value) || value.st_dev != context->device || value.st_ino != context->inode) return ::pread(descriptor, buffer, count, offset);
  context->targetMatched = true;
  if (!context->mutationAttempted) {
    context->mutationAttempted = true;
    if (!performMutation(context)) { errno = context->error; return -1; }
  }
  if (context->error) { errno = context->error; return -1; }
  ssize_t result = ::pread(descriptor, buffer, count, offset);
  if (result < 0) {
    if (errno != EINTR) mutationError(context, errno);
    return result;
  }
  if (!result) { mutationError(context, EIO); return result; }
  if (offset < 0 || (uint64_t)offset > context->replacement.size() || (size_t)result > context->replacement.size() - (size_t)offset
    || (size_t)result > SIZE_MAX - context->bytesRead) {
    mutationError(context, EIO); return -1;
  }
  if (memcmp(buffer, context->replacement.data() + (size_t)offset, (size_t)result) != 0) context->allReadBytesMatched = false;
  context->bytesRead += (size_t)result;
  if (!context->allReadBytesMatched) { mutationError(context, EIO); return -1; }
  return result;
}
static napi_value prepareMutatingFile(napi_env env, napi_callback_info info) {
  @autoreleasepool {
    size_t count = 2, wireLength = 0; napi_value args[2]; bool isBuffer = false; void *replacementBytes = nullptr; size_t replacementLength = 0;
    if (napi_get_cb_info(env, info, &count, args, nullptr, nullptr) != napi_ok || count != 2 || ActiveMutation
      || napi_get_value_string_utf8(env, args[0], nullptr, 0, &wireLength) != napi_ok || wireLength > UserRaycastClipboard::WireBytes
      || napi_is_buffer(env, args[1], &isBuffer) != napi_ok || !isBuffer
      || napi_get_buffer_info(env, args[1], &replacementBytes, &replacementLength) != napi_ok
      || !replacementLength || replacementLength > UserRaycastClipboard::ImageInputBytes) {
      napi_throw_error(env, nullptr, "Invalid mutation fixture input"); return nullptr;
    }
    std::string wireBytes;
    try { wireBytes.assign(wireLength + 1, '\0'); }
    catch (...) { napi_throw_error(env, nullptr, "Invalid mutation fixture input"); return nullptr; }
    if (napi_get_value_string_utf8(env, args[0], wireBytes.data(), wireBytes.size(), &wireLength) != napi_ok) {
      napi_throw_error(env, nullptr, "Invalid mutation fixture input"); return nullptr;
    }
    NSString *wire = [[NSString alloc] initWithBytes:wireBytes.data() length:wireLength encoding:NSUTF8StringEncoding];
    NSDictionary *request = wire ? UserRaycastClipboard::decode(wire) : nil;
    NSString *path = request[@"content"][@"file"];
    if (!path) { napi_throw_error(env, nullptr, "Mutation fixture requires file content"); return nullptr; }
    MutationContext context;
    int setupError = 0;
    try { context.replacement.assign((unsigned char *)replacementBytes, (unsigned char *)replacementBytes + replacementLength); }
    catch (...) { setupError = ENOMEM; }
    if (!setupError) setupError = openMutationTarget(path, &context);
    if (setupError) mutationError(&context, setupError);
    BOOL clear = NO;
    NSDictionary<NSString *, NSData *> *values = nil;
    @try {
      try {
        if (!setupError) ActiveMutation = &context;
        values = UserRaycastClipboard::prepare(wire, &clear);
      } catch (...) { mutationError(&context, ENOMEM); }
    } @catch (NSException *) { mutationError(&context, EIO); }
    @finally { ActiveMutation = nullptr; }
    if (!values && !context.error) mutationError(&context, EIO);
    if (setupError == 0 && (!context.targetMatched || !context.mutationCompleted || context.bytesRead != context.replacement.size()
      || !context.allReadBytesMatched)) mutationError(&context, EIO);
    if (context.writerDescriptor >= 0) {
      int descriptor = context.writerDescriptor; context.writerDescriptor = -1;
      if (close(descriptor) == 0) context.writerClosed = true;
      else mutationError(&context, errno);
    }
    if (context.parentDescriptor >= 0) {
      int descriptor = context.parentDescriptor; context.parentDescriptor = -1;
      if (close(descriptor)) mutationError(&context, errno);
    }
    NSMutableDictionary *types = [NSMutableDictionary new];
    if (values) for (NSString *type in values) types[type] = [values[type] base64EncodedStringWithOptions:0];
    id prepared = values ? (id)@{@"clear": @(clear), @"types": types, @"hasApplication": @(NSApp != nil)} : (id)[NSNull null];
    id error = context.error ? (id)@(context.error) : (id)[NSNull null];
    return json(env, @{@"prepared": prepared, @"mutation": @{
      @"targetMatched": @(context.targetMatched), @"mutationCompleted": @(context.mutationCompleted),
      @"sameSizeAndInode": @(context.sameSizeAndInode), @"changedMtime": @(context.changedMtime),
      @"bytesRead": @(context.bytesRead), @"replacementBytesMatched": @(context.mutationCompleted && context.bytesRead == context.replacement.size() && context.allReadBytesMatched),
      @"writerClosed": @(context.writerClosed), @"error": error,
    }});
  }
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
  for (const Operation &operation : {Operation{"prepareAsync", prepareAsync}, {"prepareMutatingFile", prepareMutatingFile}, {"prepareGated", prepareGated}, {"openGate", openGate}, {"workerState", workerState},
    {"consumePrepared", consumePrepared}, {"prepareReference", prepareReference}, {"attachPreparedImage", UserRaycastClipboardPreparation::attachPreparedImage}, {"discard", UserRaycastClipboardPreparation::discard},
    {"fixtureImageTypes", fixtureImageTypes}}) {
    napi_value function;
    if (napi_create_function(env, operation.name, NAPI_AUTO_LENGTH, operation.callback, nullptr, &function) != napi_ok
      || napi_set_named_property(env, exports, operation.name, function) != napi_ok) return nullptr;
  }
  return exports;
}
