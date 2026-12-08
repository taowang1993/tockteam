
#import <Foundation/Foundation.h>
#import <AppKit/AppKit.h>
#import <ApplicationServices/ApplicationServices.h>
#include <errno.h>
#include <fcntl.h>
#include <sys/stat.h>
#include <unistd.h>
#import "user-raycast-process-target.h"
#import "user-raycast-finder-selection.h"

static void report(NSDictionary *value) {
  NSData *data = [NSJSONSerialization dataWithJSONObject:value options:0 error:NULL];
  if (!data || fwrite(data.bytes, 1, data.length, stdout) != data.length || fputc('\n', stdout) == EOF || fflush(stdout) != 0) exit(8);
}

int main(int argc, const char *argv[]) {
  @autoreleasepool {
    if (getppid() != 1 || argc != 2) return 2;
    int exchange = open(argv[1], O_RDONLY | O_DIRECTORY | O_NOFOLLOW | O_CLOEXEC);
    struct stat directory = {};
    if (exchange < 0 || fstat(exchange, &directory) != 0 || !S_ISDIR(directory.st_mode)
        || directory.st_uid != getuid() || (directory.st_mode & 0777) != 0700) return 7;
    NSArray<NSRunningApplication *> *finders = [NSRunningApplication runningApplicationsWithBundleIdentifier:@"com.apple.finder"];
    NSDictionary *target = finders.count == 1 ? TockTeamSelectionTarget(finders.firstObject) : nil;
    if (!target || ![target[@"bundleId"] isEqualToString:@"com.apple.finder"]
        || ![target[@"path"] isEqualToString:@"/System/Library/CoreServices/Finder.app"]
        || !TockTeamCurrentSelectionTarget(target)) {
      report(@{@"targetAvailable": @NO, @"permissionCalls": @0, @"sendAttemptsTrapped": @0});
      return 0;
    }

    report(@{@"phase": @"ready", @"target": target});
    int request = -1;
    const NSTimeInterval deadline = NSProcessInfo.processInfo.systemUptime + 32;
    while (NSProcessInfo.processInfo.systemUptime < deadline) {
      request = openat(exchange, "permission-request.json", O_RDONLY | O_NOFOLLOW | O_NONBLOCK | O_CLOEXEC);
      if (request >= 0) break;
      if (errno != ENOENT) return 8;
      usleep(20000);
    }
    struct stat info = {};
    char buffer[1024] = {};
    if (request < 0 || fstat(request, &info) != 0 || !S_ISREG(info.st_mode) || info.st_nlink != 1
        || info.st_uid != getuid() || (info.st_mode & 0777) != 0600 || info.st_size < 1
        || info.st_size > (off_t)sizeof(buffer) || read(request, buffer, info.st_size) != info.st_size) return 9;
    close(request);
    close(exchange);
    NSData *wire = [NSData dataWithBytes:buffer length:info.st_size];
    id saved = [NSJSONSerialization JSONObjectWithData:wire options:0 error:NULL];
    if (!TockTeamValidSelectionTarget(saved) || ![target isEqualToDictionary:saved]
        || !TockTeamCurrentSelectionTarget(target)) return 10;
    __block NSUInteger permissionCalls = 0, trappedCalls = 0;
    __block OSStatus lastPermission = noErr;
    TockTeamFinderAddress address = ^NSAppleEventDescriptor *(pid_t pid) {
      ProcessSerialNumber serial = {};
#pragma clang diagnostic push
#pragma clang diagnostic ignored "-Wdeprecated-declarations"
      OSStatus status = GetProcessForPID(pid, &serial);
#pragma clang diagnostic pop
      if (status != noErr || (!serial.highLongOfPSN && !serial.lowLongOfPSN)) return nil;
      return [NSAppleEventDescriptor descriptorWithDescriptorType:typeProcessSerialNumber bytes:&serial length:sizeof serial];
    };
    TockTeamFinderPermission permission = ^OSStatus(const AEAddressDesc *descriptor) {
      permissionCalls += 1;
      lastPermission = AEDeterminePermissionToAutomateTarget(descriptor, kAECoreSuite, kAEGetData, false);
      return lastPermission;
    };
    TockTeamFinderSend trap = ^OSStatus(NSAppleEventDescriptor *event, AESendMode mode, SInt32 ticks, NSAppleEventDescriptor **reply) {
      trappedCalls += 1;
      return errAEEventNotHandled;
    };
    NSTimeInterval (^now)(void) = ^NSTimeInterval { return NSProcessInfo.processInfo.systemUptime; };
    NSMutableDictionary *stale = target.mutableCopy;
    stale[@"startedAt"] = @1;
    id control = TockTeamReadFinderSelection([target[@"pid"] intValue], ^BOOL {
      return TockTeamCurrentSelectionTarget(stale);
    }, address, permission, trap, now);
    if (![control isEqual:@{@"unavailable": @"target"}] || permissionCalls != 0 || trappedCalls != 0) return 3;
    id result = TockTeamReadFinderSelection([target[@"pid"] intValue], ^BOOL {
      return TockTeamCurrentSelectionTarget(target);
    }, address, permission, trap, now);
    if (![result isKindOfClass:NSDictionary.class] || !result[@"unavailable"]) return 4;
    NSString *classification = lastPermission == errAEEventWouldRequireUserConsent ? @"would-require-consent" :
      lastPermission == errAEEventNotPermitted ? @"not-permitted" : lastPermission == noErr ? @"allowed" : @"unavailable";
    report(@{@"phase": @"result", @"targetAvailable": @YES, @"sameFinderProcess": @(TockTeamCurrentSelectionTarget(target)),
      @"staleIdentityRefusedBeforePermission": @YES, @"permissionCalls": @(permissionCalls),
      @"systemStatus": @(lastPermission), @"classification": classification,
      @"finderReaderStatus": result[@"unavailable"], @"sendAttemptsTrapped": @(trappedCalls), @"askUserIfNeeded": @NO});
    return 0;
  }
}
