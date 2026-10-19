#pragma once
#import <AppKit/AppKit.h>
#import <CoreGraphics/CoreGraphics.h>
#import <ImageIO/ImageIO.h>
#include <cerrno>
#include <cmath>
#include <cstring>
#include <fcntl.h>
#include <sys/stat.h>
#include <unistd.h>

// Preparation owns only bytes. It never creates an application or accesses a pasteboard.
namespace UserRaycastClipboard {
static const size_t WireBytes = 131072;
static const size_t ImageInputBytes = 8 * 1024 * 1024, ImageOutputBytes = 32 * 1024 * 1024;
static const double ImagePixels = 4 * 1024 * 1024, ImageSide = 8192;

static NSData *fileImageBytes(NSString *path) {
  // Optional image data must never wait on a FIFO/device or follow a final symlink.
  int descriptor = open(path.fileSystemRepresentation, O_RDONLY | O_CLOEXEC | O_NONBLOCK | O_NOFOLLOW);
  if (descriptor < 0) return nil;
  @try {
    struct stat before = {}, after = {};
    if (fstat(descriptor, &before) || !S_ISREG(before.st_mode) || before.st_size <= 0 || (uint64_t)before.st_size > ImageInputBytes) return nil;
    NSMutableData *bytes = [NSMutableData dataWithLength:(NSUInteger)before.st_size];
    size_t offset = 0;
    while (offset < bytes.length) {
      ssize_t count = pread(descriptor, (char *)bytes.mutableBytes + offset, bytes.length - offset, (off_t)offset);
      if (count < 0 && errno == EINTR) continue;
      if (count <= 0) return nil;
      offset += (size_t)count;
    }
    if (fstat(descriptor, &after) || before.st_size != after.st_size || before.st_dev != after.st_dev || before.st_ino != after.st_ino
      || before.st_mtimespec.tv_sec != after.st_mtimespec.tv_sec || before.st_mtimespec.tv_nsec != after.st_mtimespec.tv_nsec
      || before.st_ctimespec.tv_sec != after.st_ctimespec.tv_sec || before.st_ctimespec.tv_nsec != after.st_ctimespec.tv_nsec) return nil;
    return bytes;
  } @finally { close(descriptor); }
}
static size_t appendImage(void *context, const void *bytes, size_t count) {
  NSMutableData *output = (__bridge NSMutableData *)context;
  if (count > ImageOutputBytes - output.length) return 0;
  [output appendBytes:bytes length:count]; return count;
}
static CGImageRef rasterImage(NSData *bytes, NSDictionary **properties) {
  NSDictionary *options = @{(__bridge NSString *)kCGImageSourceShouldCache: @NO, (__bridge NSString *)kCGImageSourceShouldAllowFloat: @NO};
  CGImageSourceRef source = CGImageSourceCreateWithData((__bridge CFDataRef)bytes, (__bridge CFDictionaryRef)options);
  if (!source) return nullptr;
  *properties = CFBridgingRelease(CGImageSourceCopyPropertiesAtIndex(source, 0, (__bridge CFDictionaryRef)options));
  id rawWidth = (*properties)[(__bridge NSString *)kCGImagePropertyPixelWidth], rawHeight = (*properties)[(__bridge NSString *)kCGImagePropertyPixelHeight];
  double width = [rawWidth isKindOfClass:NSNumber.class] ? [rawWidth doubleValue] : 0;
  double height = [rawHeight isKindOfClass:NSNumber.class] ? [rawHeight doubleValue] : 0;
  size_t frames = CGImageSourceGetCount(source);
  BOOL bounded = std::isfinite(width) && std::isfinite(height) && width >= 1 && height >= 1 && width <= ImageSide && height <= ImageSide
    && std::floor(width) == width && std::floor(height) == height && width * height <= ImagePixels
    && frames >= 1 && frames <= 128 && CGImageSourceGetStatusAtIndex(source, 0) == kCGImageStatusComplete;
  CGImageRef image = bounded ? CGImageSourceCreateImageAtIndex(source, 0, (__bridge CFDictionaryRef)options) : nullptr;
  CFRelease(source);
  if (!image) return nullptr;
  if (CGImageGetWidth(image) != width || CGImageGetHeight(image) != height || CGImageGetBytesPerRow(image) > ImageOutputBytes / CGImageGetHeight(image)) {
    CGImageRelease(image); return nullptr;
  }
  return image;
}
static BOOL finiteBox(CGRect box) {
  return !CGRectIsNull(box) && !CGRectIsInfinite(box) && std::isfinite(box.origin.x) && std::isfinite(box.origin.y)
    && std::isfinite(box.size.width) && std::isfinite(box.size.height) && box.size.width > 0 && box.size.height > 0;
}
static CGImageRef pdfImage(NSData *bytes) {
  // Use only captured bytes: no file/URL provider, document actions, password prompts or unlocking.
  CGDataProviderRef provider = CGDataProviderCreateWithCFData((__bridge CFDataRef)bytes);
  CGPDFDocumentRef document = provider ? CGPDFDocumentCreateWithProvider(provider) : nullptr;
  if (provider) CGDataProviderRelease(provider);
  if (!document) return nullptr;
  CGContextRef context = nullptr;
  @try {
    if (CGPDFDocumentIsEncrypted(document) || !CGPDFDocumentIsUnlocked(document)) return nullptr;
    size_t pages = CGPDFDocumentGetNumberOfPages(document);
    if (pages < 1 || pages > 128) return nullptr;
    CGPDFPageRef page = CGPDFDocumentGetPage(document, 1);
    if (!page) return nullptr;
    CGRect media = CGPDFPageGetBoxRect(page, kCGPDFMediaBox), crop = CGPDFPageGetBoxRect(page, kCGPDFCropBox);
    if (!finiteBox(media) || !finiteBox(crop)) return nullptr;
    CGRect effective = CGRectIntersection(media, crop);
    if (!finiteBox(effective)) return nullptr;
    int rotation = CGPDFPageGetRotationAngle(page) % 360;
    if (rotation < 0) rotation += 360;
    if (rotation % 90) return nullptr;
    BOOL sideways = rotation == 90 || rotation == 270;
    double width = std::ceil(sideways ? effective.size.height : effective.size.width);
    double height = std::ceil(sideways ? effective.size.width : effective.size.height);
    if (!std::isfinite(width) || !std::isfinite(height) || width < 1 || height < 1 || width > ImageSide || height > ImageSide
      || width * height > ImagePixels || width * height > ImageOutputBytes / 4) return nullptr;
    CGRect canvas = CGRectMake(0, 0, width, height);
    CGAffineTransform transform = CGPDFPageGetDrawingTransform(page, kCGPDFCropBox, canvas, 0, true);
    if (!std::isfinite(transform.a) || !std::isfinite(transform.b) || !std::isfinite(transform.c)
      || !std::isfinite(transform.d) || !std::isfinite(transform.tx) || !std::isfinite(transform.ty)) return nullptr;
    CGColorSpaceRef color = CGColorSpaceCreateDeviceRGB();
    context = color ? CGBitmapContextCreate(nullptr, (size_t)width, (size_t)height, 8, (size_t)width * 4, color,
      kCGImageAlphaPremultipliedLast | kCGBitmapByteOrder32Big) : nullptr;
    if (color) CGColorSpaceRelease(color);
    if (!context) return nullptr;
    CGContextClearRect(context, canvas);
    CGContextConcatCTM(context, transform);
    CGContextClipToRect(context, effective);
    CGContextDrawPDFPage(context, page);
    return CGBitmapContextCreateImage(context);
  } @finally { if (context) CGContextRelease(context); CGPDFDocumentRelease(document); }
}
static NSData *fileImageTIFF(NSString *path) {
  NSData *bytes = fileImageBytes(path);
  if (!bytes) return nil;
  NSDictionary *properties = nil;
  BOOL pdf = bytes.length >= 5 && std::memcmp(bytes.bytes, "%PDF-", 5) == 0;
  CGImageRef image = pdf ? pdfImage(bytes) : rasterImage(bytes, &properties);
  if (!image) return nil;
  NSMutableData *output = [NSMutableData new];
  CGDataConsumerCallbacks callbacks = {appendImage, nullptr};
  CGDataConsumerRef consumer = CGDataConsumerCreate((__bridge void *)output, &callbacks);
  CGImageDestinationRef destination = consumer ? CGImageDestinationCreateWithDataConsumer(consumer, CFSTR("public.tiff"), 1, nullptr) : nullptr;
  BOOL accepted = NO;
  if (destination) {
    // Keep orientation metadata so consumers present camera images in the original orientation.
    id orientation = properties[(__bridge NSString *)kCGImagePropertyOrientation];
    NSDictionary *metadata = [orientation isKindOfClass:NSNumber.class] && [orientation intValue] >= 1 && [orientation intValue] <= 8
      ? @{(__bridge NSString *)kCGImagePropertyOrientation: orientation} : @{};
    CGImageDestinationAddImage(destination, image, (__bridge CFDictionaryRef)metadata);
    accepted = CGImageDestinationFinalize(destination);
    CFRelease(destination);
  }
  if (consumer) CGDataConsumerRelease(consumer);
  CGImageRelease(image);
  return accepted && output.length > 0 && output.length <= ImageOutputBytes ? output : nil;
}
static BOOL exact(id value, NSArray<NSString *> *keys) {
  return [value isKindOfClass:NSDictionary.class] && [[NSSet setWithArray:[value allKeys]] isEqualToSet:[NSSet setWithArray:keys]];
}
static BOOL text(id value, NSUInteger limit) {
  if (![value isKindOfClass:NSString.class]) return NO;
  NSData *bytes = [value dataUsingEncoding:NSUTF8StringEncoding allowLossyConversion:NO];
  return bytes && bytes.length <= limit;
}
static NSDictionary *decode(NSString *wire) {
  NSData *bytes = [wire dataUsingEncoding:NSUTF8StringEncoding allowLossyConversion:NO];
  if (!bytes || bytes.length > WireBytes) return nil;
  id value = [NSJSONSerialization JSONObjectWithData:bytes options:0 error:NULL];
  if (exact(value, @[@"kind"]) && [value[@"kind"] isEqual:@"clear"]) return value;
  if (!exact(value, @[@"kind", @"content", @"concealed"]) || ![value[@"kind"] isEqual:@"copy"]
    || ![value[@"concealed"] isKindOfClass:NSNumber.class] || CFGetTypeID((__bridge CFTypeRef)value[@"concealed"]) != CFBooleanGetTypeID()) return nil;
  id content = value[@"content"];
  if (![content isKindOfClass:NSDictionary.class] || ![content count] || [content count] > 2) return nil;
  for (NSString *key in content) if (![@[@"text", @"html", @"file"] containsObject:key] || !text(content[key], WireBytes)) return nil;
  NSString *file = content[@"file"];
  if (file && ([content count] != 1 || ![file hasPrefix:@"/"] || !text(file, 4096)
    || [file rangeOfString:[NSString stringWithFormat:@"%C", (unichar)0]].location != NSNotFound)) return nil;
  return value;
}
static NSDictionary<NSString *, NSData *> *prepareContent(NSString *wire, BOOL *clear, bool includeImage) {
  NSDictionary *request = decode(wire);
  if (!request) return nil;
  *clear = [request[@"kind"] isEqual:@"clear"];
  NSMutableDictionary<NSString *, NSData *> *values = [NSMutableDictionary new];
  if (*clear) return values;
  NSDictionary *content = request[@"content"];
  if (content[@"text"]) values[NSPasteboardTypeString] = [content[@"text"] dataUsingEncoding:NSUTF8StringEncoding];
  // HTML stays inert bytes. Do not parse it or load any referenced resources.
  if (content[@"html"]) values[NSPasteboardTypeHTML] = [content[@"html"] dataUsingEncoding:NSUTF8StringEncoding];
  if (content[@"file"]) {
    NSURL *url = [NSURL fileURLWithPath:content[@"file"]];
    if (!url) return nil;
    values[NSPasteboardTypeFileURL] = [url.absoluteString dataUsingEncoding:NSUTF8StringEncoding];
    values[NSPasteboardTypeString] = [url.path dataUsingEncoding:NSUTF8StringEncoding];
    // ImageIO and the PDF renderer recognize captured contents; filename extensions grant no decoding authority.
    // Missing, unreadable, oversized or undecodable images still copy as ordinary files.
    NSData *image = includeImage ? fileImageTIFF(content[@"file"]) : nil;
    if (image) values[NSPasteboardTypeTIFF] = image;
  }
  if ([request[@"concealed"] boolValue]) values[@"org.nspasteboard.ConcealedType"] = [NSData data];
  return values;
}
static NSDictionary<NSString *, NSData *> *prepare(NSString *wire, BOOL *clear) { return prepareContent(wire, clear, true); }
static NSDictionary<NSString *, NSData *> *prepareReference(NSString *wire, BOOL *clear) { return prepareContent(wire, clear, false); }
}
