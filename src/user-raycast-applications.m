#import <AppKit/AppKit.h>
#import <Foundation/Foundation.h>
#import <ApplicationServices/ApplicationServices.h>
#import "user-raycast-finder-selection.h"
#import "user-raycast-finder-access.h"
#import "user-raycast-process-target.h"
#include <fcntl.h>
#include <sys/stat.h>
#include <unistd.h>
#include <errno.h>
#include <limits.h>
#include <libproc.h>
#include <sys/proc_info.h>
#include <string.h>

static const NSUInteger ByteLimit = 65536;
// App plists may contain large document-type tables; wire messages remain limited to 64 KiB.
static const off_t PlistByteLimit = 1024 * 1024;
static void fail(int code) {
  fputs("Application lookup failed\n", stderr);
  exit(code);
}
static NSData *resultJSON(id value) {
  return [NSJSONSerialization dataWithJSONObject:value options:NSJSONWritingFragmentsAllowed | NSJSONWritingWithoutEscapingSlashes error:NULL];
}
static BOOL text(id value, NSUInteger limit) {
  if (![value isKindOfClass:NSString.class] || [value length] == 0) return NO;
  NSData *bytes = [value dataUsingEncoding:NSUTF8StringEncoding allowLossyConversion:NO];
  return bytes && bytes.length <= limit && [value rangeOfCharacterFromSet:NSCharacterSet.controlCharacterSet].location == NSNotFound;
}
static BOOL filePath(id value) {
  if (![value isKindOfClass:NSString.class] || ![value hasPrefix:@"/"]
    || [value rangeOfString:[NSString stringWithFormat:@"%C", (unichar)0]].location != NSNotFound
    || [value dataUsingEncoding:NSUTF8StringEncoding allowLossyConversion:NO] == nil
    || [value lengthOfBytesUsingEncoding:NSUTF8StringEncoding] > 4096) return NO;
  if ([value isEqualToString:@"/"]) return YES;
  // Match the SDK's lexical rules; Foundation standardization also rewrites valid /private aliases.
  NSArray<NSString *> *parts = [value componentsSeparatedByString:@"/"];
  for (NSUInteger index = 1; index < parts.count; index++) {
    if (parts[index].length == 0 || [parts[index] isEqualToString:@"."] || [parts[index] isEqualToString:@".."]) return NO;
  }
  return YES;
}
static BOOL keys(NSDictionary *value, NSArray<NSString *> *expected) {
  return [[NSSet setWithArray:value.allKeys] isEqualToSet:[NSSet setWithArray:expected]];
}
static NSURL *applicationLookupURL(id value) {
  if (!text(value, 4096) || [value rangeOfCharacterFromSet:NSCharacterSet.whitespaceAndNewlineCharacterSet].location != NSNotFound
    || [value rangeOfString:@"\\"].location != NSNotFound) return nil;
  NSURLComponents *parts = [NSURLComponents componentsWithString:value];
  if ((![parts.scheme isEqualToString:@"http"] && ![parts.scheme isEqualToString:@"https"])
    || !parts.host.length || parts.percentEncodedUser || parts.percentEncodedPassword
    || ![parts.percentEncodedPath hasPrefix:@"/"] || parts.port.longLongValue > 65535 || parts.port.longLongValue < 0) return nil;
  NSURL *target = parts.URL;
  return [target.absoluteString isEqualToString:value] ? target : nil;
}
static NSDictionary *iconPNG(NSImage *icon) {
  if (!icon || !icon.valid) fail(4);
  const NSInteger pixels = 64;
  NSBitmapImageRep *bitmap = [[NSBitmapImageRep alloc] initWithBitmapDataPlanes:NULL pixelsWide:pixels pixelsHigh:pixels
    bitsPerSample:8 samplesPerPixel:4 hasAlpha:YES isPlanar:NO colorSpaceName:NSDeviceRGBColorSpace bytesPerRow:pixels * 4 bitsPerPixel:32];
  if (!bitmap || !bitmap.bitmapData) fail(4);
  memset(bitmap.bitmapData, 0, (size_t)(bitmap.bytesPerRow * bitmap.pixelsHigh));
  bitmap.size = NSMakeSize(pixels, pixels);
  NSGraphicsContext *context = [NSGraphicsContext graphicsContextWithBitmapImageRep:bitmap];
  if (!context) fail(4);
  [NSGraphicsContext saveGraphicsState];
  @try {
    NSGraphicsContext.currentContext = context;
    [icon drawInRect:NSMakeRect(0, 0, pixels, pixels) fromRect:NSZeroRect operation:NSCompositingOperationCopy fraction:1.0 respectFlipped:NO hints:nil];
  } @finally { [NSGraphicsContext restoreGraphicsState]; }
  NSData *png = [bitmap representationUsingType:NSBitmapImageFileTypePNG properties:@{}];
  if (!png || !png.length || png.length > 32768) fail(3);
  return @{ @"source": [@"data:image/png;base64," stringByAppendingString:[png base64EncodedStringWithOptions:0]] };
}
// Finder artwork is metadata from NSWorkspace, not the contents of the named file.
static NSDictionary *fileIcon(NSString *path) {
  return iconPNG([NSWorkspace.sharedWorkspace iconForFile:path]);
}
static NSData *boundedFile(int fd, BOOL systemResource) {
  if (fd < 0) fail(4);
  struct stat before, after;
  if (fstat(fd, &before) != 0 || !S_ISREG(before.st_mode) || before.st_size < 0 || before.st_size > PlistByteLimit
    || (systemResource && (before.st_uid != 0 || (before.st_mode & 0022)))) { close(fd); fail(3); }
  NSMutableData *data = [NSMutableData dataWithLength:(NSUInteger)before.st_size];
  size_t offset = 0;
  while (offset < data.length) {
    ssize_t count = read(fd, (char *)data.mutableBytes + offset, data.length - offset);
    if (count < 0 && errno == EINTR) continue;
    if (count <= 0) { close(fd); fail(4); }
    offset += (size_t)count;
  }
  char extra;
  BOOL unchanged = read(fd, &extra, 1) == 0 && fstat(fd, &after) == 0
    && before.st_dev == after.st_dev && before.st_ino == after.st_ino && before.st_size == after.st_size
    && before.st_mtimespec.tv_sec == after.st_mtimespec.tv_sec && before.st_mtimespec.tv_nsec == after.st_mtimespec.tv_nsec
    && before.st_ctimespec.tv_sec == after.st_ctimespec.tv_sec && before.st_ctimespec.tv_nsec == after.st_ctimespec.tv_nsec;
  close(fd);
  if (!unchanged) fail(4);
  return data;
}
static NSData *boundedPlist(NSString *path) {
  return boundedFile(open(path.fileSystemRepresentation, O_RDONLY | O_NOFOLLOW | O_NONBLOCK | O_CLOEXEC), NO);
}
static NSDictionary *systemIcon(NSString *path) {
  NSString *root = @"/System/Library/CoreServices/CoreTypes.bundle/Contents/Resources/";
  if (!filePath(path) || ![path hasPrefix:root]) fail(2);
  NSString *name = [path substringFromIndex:root.length];
  if (![name hasSuffix:@".icns"] || name.length < 6 || name.length > 133) fail(2);
  NSString *stem = [name substringToIndex:name.length - 5];
  NSCharacterSet *first = [NSCharacterSet characterSetWithCharactersInString:@"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789"];
  NSCharacterSet *allowed = [NSCharacterSet characterSetWithCharactersInString:@"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789 ._-"];
  if (![first characterIsMember:[stem characterAtIndex:0]] || [stem rangeOfCharacterFromSet:allowed.invertedSet].location != NSNotFound) fail(2);
  // Walk only the fixed root using directory FDs; no alias or writable directory
  // can turn this public artwork read into arbitrary file decoding.
  int directory = open("/", O_RDONLY | O_DIRECTORY | O_NOFOLLOW | O_CLOEXEC);
  NSArray<NSString *> *parts = @[@"System", @"Library", @"CoreServices", @"CoreTypes.bundle", @"Contents", @"Resources"];
  for (NSUInteger index = 0; ; index++) {
    struct stat entry;
    if (directory < 0 || fstat(directory, &entry) != 0 || !S_ISDIR(entry.st_mode) || entry.st_uid != 0 || (entry.st_mode & 0022)) { if (directory >= 0) close(directory); fail(4); }
    if (index == parts.count) break;
    int next = openat(directory, parts[index].fileSystemRepresentation, O_RDONLY | O_DIRECTORY | O_NOFOLLOW | O_CLOEXEC);
    close(directory); directory = next;
  }
  int fd = openat(directory, name.fileSystemRepresentation, O_RDONLY | O_NOFOLLOW | O_NONBLOCK | O_CLOEXEC);
  close(directory);
  NSData *data = boundedFile(fd, YES);
  if (data.length < 8 || memcmp(data.bytes, "icns", 4) != 0) fail(4);
  return iconPNG([[NSImage alloc] initWithData:data]);
}
static NSDictionary *application(NSURL *url) {
  NSString *path = url.path;
  if (!url.isFileURL || !filePath(path) || ![path hasSuffix:@".app"]) fail(4);
  NSData *data = boundedPlist([path stringByAppendingPathComponent:@"Contents/Info.plist"]);
  id info = [NSPropertyListSerialization propertyListWithData:data options:NSPropertyListImmutable format:NULL error:NULL];
  if (![info isKindOfClass:NSDictionary.class]) fail(4);
  NSString *name = info[@"CFBundleName"] ?: info[@"CFBundleDisplayName"];
  if (!text(name, 256)) fail(4);
  NSMutableDictionary *result = [@{ @"name": name, @"path": path } mutableCopy];
  for (NSString *key in @[@"CFBundleIdentifier", @"CFBundleDisplayName"]) {
    id value = info[key];
    if (value) {
      if (!text(value, 256)) fail(4);
      result[[key isEqualToString:@"CFBundleIdentifier"] ? @"bundleId" : @"localizedName"] = value;
    }
  }
  return result;
}
static void applicationEntries(NSString *path, struct stat entries[5]) {
  NSString *contents = [path stringByAppendingPathComponent:@"Contents"];
  NSString *plist = [contents stringByAppendingPathComponent:@"Info.plist"];
  // Keep stable aliases usable while detecting replacement of their entries or resolved directories.
  if (lstat(path.fileSystemRepresentation, &entries[0]) != 0 || stat(path.fileSystemRepresentation, &entries[1]) != 0 || !S_ISDIR(entries[1].st_mode)
    || lstat(contents.fileSystemRepresentation, &entries[2]) != 0 || stat(contents.fileSystemRepresentation, &entries[3]) != 0 || !S_ISDIR(entries[3].st_mode)
    || lstat(plist.fileSystemRepresentation, &entries[4]) != 0 || !S_ISREG(entries[4].st_mode)) fail(4);
}
static BOOL sameEntry(const struct stat *before, const struct stat *after) {
  return before->st_dev == after->st_dev && before->st_ino == after->st_ino && before->st_mode == after->st_mode && before->st_size == after->st_size
    && before->st_mtimespec.tv_sec == after->st_mtimespec.tv_sec && before->st_mtimespec.tv_nsec == after->st_mtimespec.tv_nsec
    && before->st_ctimespec.tv_sec == after->st_ctimespec.tv_sec && before->st_ctimespec.tv_nsec == after->st_ctimespec.tv_nsec;
}
static NSArray *allApplications(NSArray *roots) {
  if (![roots isKindOfClass:NSArray.class] || roots.count > 16) fail(2);
  NSMutableSet<NSString *> *paths = [NSMutableSet set];
  NSFileManager *files = NSFileManager.defaultManager;
  NSUInteger visits = 0;
  for (id root in roots) {
    if (!filePath(root)) fail(2);
    BOOL directory = NO;
    if (![files fileExistsAtPath:root isDirectory:&directory]) continue;
    if (!directory) fail(2);
    NSURL *base = [NSURL fileURLWithPath:root isDirectory:YES];
    if ([base.path hasSuffix:@".app"]) { [paths addObject:base.path]; continue; }
    __block BOOL failed = NO;
    NSDirectoryEnumerator<NSURL *> *entries = [files enumeratorAtURL:base includingPropertiesForKeys:@[NSURLIsDirectoryKey]
      options:NSDirectoryEnumerationSkipsHiddenFiles | NSDirectoryEnumerationSkipsPackageDescendants
      errorHandler:^BOOL(__unused NSURL *url, __unused NSError *error) { failed = YES; return NO; }];
    if (!entries) fail(4);
    for (NSURL *entry in entries) {
      if (++visits > 20000) fail(3);
      NSNumber *isDirectory = nil;
      if (![entry getResourceValue:&isDirectory forKey:NSURLIsDirectoryKey error:NULL]) fail(4);
      if (isDirectory.boolValue && [entry.path hasSuffix:@".app"]) {
        [paths addObject:entry.path];
        [entries skipDescendants];
        if (paths.count > 1024) fail(3);
      }
    }
    if (failed) fail(4);
  }
  if (paths.count > 1024) fail(3);
  NSMutableArray *result = [NSMutableArray array];
  for (NSString *path in [[paths allObjects] sortedArrayUsingSelector:@selector(compare:)]) {
    @autoreleasepool { [result addObject:application([NSURL fileURLWithPath:path])]; }
  }
  return result;
}
// Capture only the field reference while its application is still focused.
// Text is requested later, through the same owned process and original AX object.
static BOOL systemFinder(NSDictionary *target) {
  return [target[@"bundleId"] isEqualToString:@"com.apple.finder"]
    && [target[@"path"] isEqualToString:@"/System/Library/CoreServices/Finder.app"];
}

static NSAppleEventDescriptor *finderAddress(pid_t pid) {
  ProcessSerialNumber serial = {};
  // A process-serial address remains tied to this launch even if its numeric PID is later reused.
#pragma clang diagnostic push
#pragma clang diagnostic ignored "-Wdeprecated-declarations"
  OSStatus status = GetProcessForPID(pid, &serial);
#pragma clang diagnostic pop
  if (status != noErr || (!serial.highLongOfPSN && !serial.lowLongOfPSN)) return nil;
  return [NSAppleEventDescriptor descriptorWithDescriptorType:typeProcessSerialNumber bytes:&serial length:sizeof serial];
}

static AXUIElementRef selectedField(NSDictionary *target, NSString **unavailable) {
  *unavailable = @"unavailable";
  if (!AXIsProcessTrusted()) { *unavailable = @"permission"; return NULL; }
  if (!TockTeamCurrentSelectionTarget(target)) { *unavailable = @"target"; return NULL; }
  pid_t pid = [target[@"pid"] intValue], focusedPID = 0;
  AXUIElementRef application = AXUIElementCreateApplication(pid);
  CFTypeRef focused = NULL;
  @try {
    if (!application || AXUIElementSetMessagingTimeout(application, 2) != kAXErrorSuccess
      || AXUIElementCopyAttributeValue(application, kAXFocusedUIElementAttribute, &focused) != kAXErrorSuccess || !focused
      || CFGetTypeID(focused) != AXUIElementGetTypeID()) return NULL;
    if (AXUIElementGetPid((AXUIElementRef)focused, &focusedPID) != kAXErrorSuccess || focusedPID != pid
      || !TockTeamCurrentSelectionTarget(target)) { *unavailable = @"target"; return NULL; }
    if (AXUIElementSetMessagingTimeout((AXUIElementRef)focused, 2) != kAXErrorSuccess) return NULL;
    AXUIElementRef result = (AXUIElementRef)focused; focused = NULL;
    return result;
  } @finally { if (focused) CFRelease(focused); if (application) CFRelease(application); }
}
static id selectedTextInField(NSDictionary *target, AXUIElementRef focused) {
  if (!AXIsProcessTrusted()) return @{@"unavailable": @"permission"};
  if (!TockTeamCurrentSelectionTarget(target)) return @{@"unavailable": @"target"};
  pid_t focusedPID = 0;
  if (!focused || AXUIElementGetPid(focused, &focusedPID) != kAXErrorSuccess || focusedPID != [target[@"pid"] intValue]) return @{@"unavailable": @"target"};
  CFTypeRef value = NULL;
  @try {
    AXError status = AXUIElementCopyAttributeValue((AXUIElementRef)focused, kAXSelectedTextAttribute, &value);
    if (!AXIsProcessTrusted()) return @{@"unavailable": @"permission"};
    if (!TockTeamCurrentSelectionTarget(target) || AXUIElementGetPid(focused, &focusedPID) != kAXErrorSuccess
      || focusedPID != [target[@"pid"] intValue]) return @{@"unavailable": @"target"};
    if (status == kAXErrorNoValue || status == kAXErrorAttributeUnsupported) return @{@"unavailable": @"no-selection"};
    if (status != kAXErrorSuccess || !value || CFGetTypeID(value) != CFStringGetTypeID()) return @{@"unavailable": @"unavailable"};
    NSString *result = [(__bridge NSString *)value copy];
    if (!result.length) return @{@"unavailable": @"no-selection"};
    NSData *bytes = [result dataUsingEncoding:NSUTF8StringEncoding allowLossyConversion:NO];
    if (!bytes || bytes.length > ByteLimit) return @{@"unavailable": @"unavailable"};
    // The JSON-encoded selection must fit, or writing it would close the helper's stream.
    NSData *payload = resultJSON(result);
    return payload && payload.length <= ByteLimit ? result : @{@"unavailable": @"unavailable"};
  } @finally { if (value) CFRelease(value); }
}
static id selectedText(NSDictionary *target) {
  NSString *unavailable = nil;
  AXUIElementRef focused = selectedField(target, &unavailable);
  @try { return focused ? selectedTextInField(target, focused) : @{@"unavailable": unavailable}; }
  @finally { if (focused) CFRelease(focused); }
}
static id selectedFinderItems(NSDictionary *target) {
  if (!systemFinder(target)) return @{@"unavailable": @"target"};
  return TockTeamReadFinderSelection([target[@"pid"] intValue], ^BOOL { return TockTeamCurrentSelectionTarget(target); }, ^NSAppleEventDescriptor *(pid_t pid) {
    return finderAddress(pid);
  }, ^OSStatus(const AEAddressDesc *address) {
    return AEDeterminePermissionToAutomateTarget(address, kAECoreSuite, kAEGetData, false);
  }, ^OSStatus(NSAppleEventDescriptor *event, AESendMode mode, SInt32 ticks, NSAppleEventDescriptor **output) {
    AppleEvent reply = { typeNull, NULL };
    OSStatus status = AESendMessage(event.aeDesc, &reply, mode, ticks);
    if (status == noErr) *output = [[NSAppleEventDescriptor alloc] initWithAEDescNoCopy:&reply];
    else AEDisposeDesc(&reply);
    return status;
  }, ^NSTimeInterval { return NSProcessInfo.processInfo.systemUptime; });
}
// Permission operations belong to the enclosing Desktop app, never a lookup or SDK frame.
static BOOL desktopHelperOwner(pid_t parent) {
  if (parent <= 1 || getppid() != parent) return NO;
  NSRunningApplication *app = [NSRunningApplication runningApplicationWithProcessIdentifier:parent];
  if (![app.bundleIdentifier isEqualToString:@"ai.deepseek.tockteam-desktop"] || app.isTerminated || !app.bundleURL.isFileURL) return NO;
  if (![app.executableURL.path isEqualToString:[app.bundleURL.path stringByAppendingPathComponent:
    @"Contents/MacOS/TockTeam Desktop"]]) return NO;
  NSString *expected = [app.bundleURL.path stringByAppendingPathComponent:
    @"Contents/Resources/app.asar.unpacked/dist/user-raycast/applications-helper"];
  char executable[PROC_PIDPATHINFO_MAXSIZE] = {};
  return proc_pidpath(getpid(), executable, sizeof executable) > 0
    && [expected isEqualToString:[NSString stringWithUTF8String:executable]];
}

static NSString *requestFinderAccess(pid_t parent) {
  NSArray<NSRunningApplication *> *running = [NSRunningApplication runningApplicationsWithBundleIdentifier:@"com.apple.finder"];
  if (running.count != 1) return @"unavailable";
  NSDictionary *target = TockTeamSelectionTarget(running.firstObject);
  if (!systemFinder(target) || !TockTeamCurrentSelectionTarget(target)) return @"unavailable";
  NSAppleEventDescriptor *address = finderAddress([target[@"pid"] intValue]);
  return TockTeamRequestFinderAccess(address, ^BOOL {
    return desktopHelperOwner(parent) && TockTeamCurrentSelectionTarget(target);
  }, ^OSStatus(const AEAddressDesc *recipient, AEEventClass suite, AEEventID event, Boolean ask) {
    return AEDeterminePermissionToAutomateTarget(recipient, suite, event, ask);
  });
}

static id lookup(NSDictionary *request) {
  NSString *kind = request[@"kind"];
  if ([kind isEqualToString:@"system-icon"]) {
    if (!keys(request, @[@"kind", @"path"])) fail(2);
    return systemIcon(request[@"path"]);
  }
  if ([kind isEqualToString:@"file-icon"]) {
    if (!keys(request, @[@"kind", @"path"]) || !filePath(request[@"path"])) fail(2);
    return fileIcon(request[@"path"]);
  }
  if ([kind isEqualToString:@"selection-target"]) {
    if (!keys(request, @[@"kind", @"excludeProcessId"]) || !TockTeamProcessID(request[@"excludeProcessId"])) fail(2);
    NSRunningApplication *app = NSWorkspace.sharedWorkspace.frontmostApplication;
    if (!app || app.processIdentifier == [request[@"excludeProcessId"] intValue]) return NSNull.null;
    NSDictionary *target = TockTeamSelectionTarget(app);
    NSRunningApplication *again = NSWorkspace.sharedWorkspace.frontmostApplication;
    if (!target || again.processIdentifier != app.processIdentifier || !TockTeamCurrentSelectionTarget(target)) return NSNull.null;
    return target;
  }
  if ([kind isEqualToString:@"selected-text"]) {
    if (!keys(request, @[@"kind", @"target"]) || !TockTeamValidSelectionTarget(request[@"target"])) fail(2);
    return selectedText(request[@"target"]);
  }
  if ([kind isEqualToString:@"selected-finder-items"]) {
    if (!keys(request, @[@"kind", @"target"]) || !TockTeamValidSelectionTarget(request[@"target"])) fail(2);
    return selectedFinderItems(request[@"target"]);
  }
  if ([kind isEqualToString:@"info"]) {
    if (!keys(request, @[@"kind", @"path"]) || !filePath(request[@"path"]) || ![request[@"path"] hasSuffix:@".app"]) fail(2);
    struct stat before[5], after[5];
    applicationEntries(request[@"path"], before);
    NSMutableDictionary *result = [application([NSURL fileURLWithPath:request[@"path"]]) mutableCopy];
    applicationEntries(request[@"path"], after);
    for (NSUInteger index = 0; index < 5; index++) if (!sameEntry(&before[index], &after[index])) fail(4);
    // Keep the exact admitted spelling; Foundation may normalize an APFS filename.
    result[@"path"] = request[@"path"];
    return result;
  }
  if ([kind isEqualToString:@"all"]) {
    if (!keys(request, @[@"kind", @"roots"])) fail(2);
    return allApplications(request[@"roots"]);
  }
  if ([kind isEqualToString:@"suitable"] || [kind isEqualToString:@"default"]) {
    NSURL *target = nil;
    if (keys(request, @[@"kind", @"path"]) && filePath(request[@"path"])) target = [NSURL fileURLWithPath:request[@"path"]];
    else if (keys(request, @[@"kind", @"url"])) target = applicationLookupURL(request[@"url"]);
    if (!target) fail(2);
    if ([kind isEqualToString:@"default"]) {
      NSURL *url = [NSWorkspace.sharedWorkspace URLForApplicationToOpenURL:target];
      return url ? application(url) : NSNull.null;
    }
    NSArray<NSURL *> *urls = [NSWorkspace.sharedWorkspace URLsForApplicationsToOpenURL:target];
    if (urls.count > 1024) fail(3);
    NSMutableArray *result = [NSMutableArray array];
    for (NSURL *url in urls) {
      @autoreleasepool { [result addObject:application(url)]; }
    }
    return result;
  }
  if ([kind isEqualToString:@"frontmost"]) {
    id excluded = request[@"excludeProcessId"];
    if (!keys(request, excluded ? @[@"kind", @"excludeProcessId"] : @[@"kind"])) fail(2);
    if (excluded && (![excluded isKindOfClass:NSNumber.class] || CFGetTypeID((__bridge CFTypeRef)excluded) == CFBooleanGetTypeID()
      || [excluded longLongValue] < 1 || [excluded longLongValue] > INT_MAX || [excluded doubleValue] != [excluded longLongValue])) fail(2);
    NSRunningApplication *frontmost = NSWorkspace.sharedWorkspace.frontmostApplication;
    if (!frontmost || !frontmost.bundleURL || (excluded && frontmost.processIdentifier == [excluded intValue])) return NSNull.null;
    return application(frontmost.bundleURL);
  }
  fail(2);
  return nil;
}
static void writeBoundedResult(id result, NSUInteger limit) {
  NSData *output = resultJSON(result);
  if (!output || output.length > limit) fail(3);
  if (fwrite(output.bytes, 1, output.length, stdout) != output.length || fputc('\n', stdout) == EOF || fflush(stdout) != 0) fail(4);
}
static void writeResult(id result) { writeBoundedResult(result, ByteLimit); }
static void writeSelectionResult(uint64_t sequence, id value) {
  NSData *payload = resultJSON(value);
  if (!payload || payload.length > ByteLimit) fail(3);
  writeBoundedResult(@{@"sequence": @(sequence), @"value": value}, ByteLimit + 128);
}
static NSDictionary *selectionFrame(void) {
  NSMutableData *input = [NSMutableData data];
  for (;;) {
    int next = fgetc(stdin);
    if (next == EOF) { if (ferror(stdin) || input.length) fail(2); return nil; }
    if (next == '\n') break;
    if (input.length >= ByteLimit) fail(3);
    unsigned char byte = (unsigned char)next; [input appendBytes:&byte length:1];
  }
  id frame = [NSJSONSerialization JSONObjectWithData:input options:0 error:NULL];
  if (![frame isKindOfClass:NSDictionary.class]) fail(2);
  return frame;
}
static int selectionSession(void) {
  NSDictionary *capture = selectionFrame();
  if (!capture || !keys(capture, @[@"sequence", @"kind", @"excludeProcessId"]) || ![capture[@"kind"] isEqual:@"capture"]
    || !TockTeamProcessID(capture[@"excludeProcessId"]) || ![capture[@"sequence"] isEqual:@1]
    || CFGetTypeID((__bridge CFTypeRef)capture[@"sequence"]) == CFBooleanGetTypeID()) fail(2);
  id target = lookup(@{@"kind": @"selection-target", @"excludeProcessId": capture[@"excludeProcessId"]});
  AXUIElementRef focused = NULL; NSString *unavailable = @"target";
  @try {
    if ([target isKindOfClass:NSDictionary.class]) {
      focused = selectedField(target, &unavailable);
      if (NSWorkspace.sharedWorkspace.frontmostApplication.processIdentifier != [target[@"pid"] intValue]
        || !TockTeamCurrentSelectionTarget(target)) { if (focused) CFRelease(focused); focused = NULL; target = NSNull.null; unavailable = @"target"; }
    }
    writeSelectionResult(1, target);
    uint64_t sequence = 1;
    for (;;) {
      @autoreleasepool {
        NSDictionary *frame = selectionFrame();
        if (!frame) return 0;
        if (++sequence > 9007199254740991ULL || !keys(frame, @[@"sequence", @"kind"]) || ![frame[@"kind"] isEqual:@"read"]
          || ![frame[@"sequence"] isKindOfClass:NSNumber.class] || CFGetTypeID((__bridge CFTypeRef)frame[@"sequence"]) == CFBooleanGetTypeID()
          || [frame[@"sequence"] doubleValue] != (double)sequence) fail(2);
        id value = focused ? selectedTextInField(target, focused) : @{@"unavailable": unavailable};
        writeSelectionResult(sequence, value);
      }
    }
  } @finally { if (focused) CFRelease(focused); }
}
int main(int argc, const char *argv[]) {
  @autoreleasepool {
    @try {
      if (argc == 2 && strcmp(argv[1], "--selection-session") == 0) return selectionSession();
      if (argc == 2 && (strcmp(argv[1], "--check-selection-access") == 0 || strcmp(argv[1], "--request-finder-access") == 0)) {
        pid_t parent = getppid();
        char extra;
        if (!desktopHelperOwner(parent) || read(STDIN_FILENO, &extra, 1) != 0 || getppid() != parent) fail(2);
        if (strcmp(argv[1], "--check-selection-access") == 0) {
          writeResult(AXIsProcessTrusted() ? @YES : @NO);
        } else {
          writeResult(requestFinderAccess(parent));
        }
        return 0;
      }
      if (argc != 1) fail(2);
      NSMutableData *input = [NSMutableData data];
      char buffer[4096];
      ssize_t count;
      while ((count = read(STDIN_FILENO, buffer, sizeof buffer)) != 0) {
        if (count < 0 && errno == EINTR) continue;
        if (count < 0) fail(2);
        if (input.length + (NSUInteger)count > ByteLimit) fail(3);
        [input appendBytes:buffer length:(NSUInteger)count];
      }
      id request = [NSJSONSerialization JSONObjectWithData:input options:0 error:NULL];
      if (![request isKindOfClass:NSDictionary.class] || ![request[@"kind"] isKindOfClass:NSString.class]) fail(2);
      id result = lookup(request);
      writeResult(result);
      return 0;
    } @catch (NSException *error) { fail(4); }
  }
}
