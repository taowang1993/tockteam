#import <Foundation/Foundation.h>
#import <CoreFoundation/CoreFoundation.h>
#import <ApplicationServices/ApplicationServices.h>
#include "raycast-system-url-delivery-native.h"
#include <chrono>
#include <errno.h>
#include <limits.h>
#include <poll.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/stat.h>
#include <unistd.h>

static const NSUInteger kRequestLimit = 8192;
static const auto kReadWindow = std::chrono::seconds(2);

static BOOL HasExactKeys(NSDictionary *value, NSArray<NSString *> *keys) {
  return [value isKindOfClass:NSDictionary.class]
    && [[NSSet setWithArray:value.allKeys] isEqualToSet:[NSSet setWithArray:keys]];
}

static NSData *ReadBoundedRequest(void) {
  const auto deadline = std::chrono::steady_clock::now() + kReadWindow;
  NSMutableData *bytes = NSMutableData.data;
  for (;;) {
    const auto remaining = std::chrono::duration_cast<std::chrono::milliseconds>(
      deadline - std::chrono::steady_clock::now()).count();
    if (remaining <= 0) return nil;
    struct pollfd input = { STDIN_FILENO, POLLIN | POLLHUP, 0 };
    const int ready = poll(&input, 1, (int)remaining);
    if (ready < 0 && errno == EINTR) continue;
    if (ready <= 0 || !(input.revents & (POLLIN | POLLHUP))) return nil;
    unsigned char chunk[1024];
    const ssize_t count = read(STDIN_FILENO, chunk, sizeof chunk);
    if (count < 0 && errno == EINTR) continue;
    if (count < 0) return nil;
    if (count == 0) return bytes.length ? bytes : nil;
    if (bytes.length + (NSUInteger)count > kRequestLimit) return nil;
    [bytes appendBytes:chunk length:(NSUInteger)count];
  }
}

static int WriteJSON(NSDictionary *value, int exitCode) {
  NSData *json = [NSJSONSerialization dataWithJSONObject:value options:0 error:NULL];
  if (!json || fwrite(json.bytes, 1, json.length, stdout) != json.length
    || fputc('\n', stdout) == EOF || fflush(stdout) != 0) return 5;
  return exitCode;
}

static int Refuse(int reason, int exitCode) {
  return WriteJSON(@{@"status": @1, @"reason": @(reason)}, exitCode);
}

static BOOL IsCanonicalPath(NSString *path) {
  if (![path isKindOfClass:NSString.class] || !TockTeamProcessPath(path)) return NO;
  char resolved[PATH_MAX] = {};
  const char *filePath = path.fileSystemRepresentation;
  return filePath && realpath(filePath, resolved) && strcmp(filePath, resolved) == 0;
}

static BOOL OwnedDirectory(NSString *path, BOOL ownerOnly, BOOL exactPrivateMode) {
  if (!IsCanonicalPath(path)) return NO;
  struct stat info = {};
  if (lstat(path.fileSystemRepresentation, &info) != 0 || !S_ISDIR(info.st_mode)
    || S_ISLNK(info.st_mode) || info.st_uid != getuid()) return NO;
  mode_t mode = info.st_mode & 0777;
  if (ownerOnly && (mode & 0077) != 0) return NO;
  return !exactPrivateMode || mode == 0700;
}

static BOOL OwnedExecutable(NSString *path) {
  if (!IsCanonicalPath(path)) return NO;
  struct stat info = {};
  return lstat(path.fileSystemRepresentation, &info) == 0
    && S_ISREG(info.st_mode) && !S_ISLNK(info.st_mode)
    && info.st_uid == getuid() && (info.st_mode & 0100) != 0;
}

static BOOL OwnedPrivateBundleTree(NSString *path, NSString *executable) {
  if (!TockTeamSystemURLPrivateAppPath(path)) return NO;
  NSString *applications = [path stringByDeletingLastPathComponent];
  NSString *transition = [applications stringByDeletingLastPathComponent];
  NSString *outer = [transition stringByDeletingLastPathComponent];
  NSString *cache = [outer stringByDeletingLastPathComponent];
  NSString *repo = [cache stringByDeletingLastPathComponent];
  NSString *expectedExecutable = [path stringByAppendingString:@"/Contents/MacOS/TockTeam Desktop"];
  return [repo isEqualToString:TockTeamSystemURLRepoRoot]
    && OwnedDirectory(repo, NO, NO) && OwnedDirectory(cache, NO, NO)
    && OwnedDirectory(outer, YES, NO) && OwnedDirectory(transition, NO, YES)
    && OwnedDirectory(applications, NO, YES) && OwnedDirectory(path, NO, NO)
    && [executable isEqualToString:expectedExecutable]
    && OwnedExecutable(executable);
}

static BOOL ReadProcessInfo(pid_t pid, struct proc_bsdinfo *info) {
  if (pid <= 0 || !info) return NO;
  memset(info, 0, sizeof(*info));
  return proc_pidinfo(pid, PROC_PIDTBSDINFO, 0, info, sizeof(*info)) == sizeof(*info)
    && info->pbi_pid == (uint32_t)pid;
}

static NSString *ExecutablePath(pid_t pid) {
  char buffer[PROC_PIDPATHINFO_MAXSIZE] = {};
  int length = proc_pidpath(pid, buffer, sizeof buffer);
  if (length <= 0 || (size_t)length >= sizeof buffer) return nil;
  size_t actual = strnlen(buffer, sizeof buffer);
  if (actual == 0 || actual >= sizeof buffer) return nil;
  NSString *path = [NSString stringWithUTF8String:buffer];
  return TockTeamProcessPath(path) ? path : nil;
}

static NSDictionary *ReceiverSeedFromTarget(NSDictionary *target) {
  if (!TockTeamSystemURLTargetIsValid(target)) return nil;
  return @{
    @"pid": target[@"pid"], @"path": target[@"path"], @"uid": target[@"uid"],
    @"parentPid": target[@"parentPid"], @"group": target[@"group"],
    @"executablePath": target[@"executablePath"],
  };
}

// This caller-owned seed avoids app enumeration. The current proof worker must be
// the target's parent; the target itself must be the process-group leader.
static NSDictionary *BuildCurrentTarget(NSDictionary *seed) {
  NSArray<NSString *> *keys = @[@"pid", @"path", @"uid", @"parentPid", @"group", @"executablePath"];
  if (!HasExactKeys(seed, keys)
    || !TockTeamProcessID(seed[@"pid"])
    || !TockTeamSystemURLInteger(seed[@"uid"], UINT32_MAX, YES)
    || !TockTeamProcessID(seed[@"parentPid"])
    || !TockTeamProcessID(seed[@"group"])
    || !TockTeamSystemURLPrivateAppPath(seed[@"path"])
    || ![seed[@"uid"] isEqual:@(getuid())]
    || [seed[@"parentPid"] intValue] != getppid()
    || ![seed[@"group"] isEqual:seed[@"pid"]]
    || [seed[@"pid"] intValue] == getpid()) return nil;

  NSString *path = seed[@"path"];
  NSString *executable = seed[@"executablePath"];
  if (!TockTeamProcessPath(executable)
    || !OwnedPrivateBundleTree(path, executable)) return nil;

  pid_t pid = (pid_t)[seed[@"pid"] intValue];
  pid_t parentPid = (pid_t)[seed[@"parentPid"] intValue];
  pid_t group = (pid_t)[seed[@"group"] intValue];
  struct proc_bsdinfo info = {};
  if (!ReadProcessInfo(pid, &info)
    || info.pbi_uid != (uid_t)[seed[@"uid"] unsignedIntValue]
    || info.pbi_ppid != (uint32_t)parentPid
    || info.pbi_pgid != (uint32_t)group
    || (pid_t)info.pbi_pgid != pid
    || ![ExecutablePath(pid) isEqualToString:executable]) return nil;

  NSRunningApplication *app = [NSRunningApplication runningApplicationWithProcessIdentifier:pid];
  NSDictionary *identity = TockTeamSelectionTarget(app);
  if (!identity || ![identity[@"bundleId"] isEqualToString:TockTeamSystemURLBundleID]
    || ![identity[@"path"] isEqualToString:path]) return nil;

  NSNumber *parentStartedAt = TockTeamProcessStart(parentPid);
  if (!parentStartedAt || !TockTeamSystemURLInteger(parentStartedAt, 9007199254740991ULL, NO))
    return nil;
  NSDictionary *target = @{
    @"pid": identity[@"pid"], @"startedAt": identity[@"startedAt"],
    @"bundleId": identity[@"bundleId"], @"path": identity[@"path"],
    @"uid": seed[@"uid"], @"parentPid": seed[@"parentPid"],
    @"parentStartedAt": parentStartedAt, @"group": seed[@"group"],
    @"executablePath": executable,
  };
  if (!TockTeamSystemURLTargetIsValid(target)
    || !TockTeamCurrentSelectionTarget(identity)) return nil;
  NSNumber *currentParentStartedAt = TockTeamProcessStart(parentPid);
  if (![currentParentStartedAt isEqualToNumber:parentStartedAt]) return nil;
  return target;
}

static BOOL CurrentTargetMatches(NSDictionary *target) {
  NSDictionary *seed = ReceiverSeedFromTarget(target);
  NSDictionary *current = seed ? BuildCurrentTarget(seed) : nil;
  return current && [current isEqualToDictionary:target];
}

static OSStatus CaptureAddress(pid_t pid, NSAppleEventDescriptor **result) {
  if (!result || pid <= 0) return paramErr;
  *result = nil;
  ProcessSerialNumber serial = {};
#pragma clang diagnostic push
#pragma clang diagnostic ignored "-Wdeprecated-declarations"
  OSStatus status = GetProcessForPID(pid, &serial);
#pragma clang diagnostic pop
  if (status != noErr || (!serial.highLongOfPSN && !serial.lowLongOfPSN))
    return status == noErr ? procNotFound : status;
  NSAppleEventDescriptor *descriptor = [NSAppleEventDescriptor
    descriptorWithDescriptorType:typeProcessSerialNumber bytes:&serial length:sizeof serial];
  if (!TockTeamSystemURLAddressIsProcess(descriptor)) return paramErr;
  *result = descriptor;
  return noErr;
}

static OSStatus CheckPermission(const AEAddressDesc *address,
  AEEventClass eventClass, AEEventID eventID, Boolean askUserIfNeeded) {
  if (!address || askUserIfNeeded != false
    || eventClass != TockTeamGURLEventClass || eventID != TockTeamGURLEventID)
    return paramErr;
  return AEDeterminePermissionToAutomateTarget(address, eventClass, eventID, false);
}

static OSStatus SendEvent(NSAppleEventDescriptor *event, AESendMode mode,
  long timeoutTicks) {
  if (!event || !event.aeDesc || event.descriptorType != typeAppleEvent
    || mode != TockTeamSystemURLSendMode
    || timeoutTicks != TockTeamSystemURLTimeoutTicks) return paramErr;
  return AESendMessage(event.aeDesc, NULL, mode, timeoutTicks);
}

static int Deliver(NSDictionary *target) {
  if (!TockTeamSystemURLTargetIsValid(target)) return Refuse(TockTeamSystemURLResultTarget, 1);
  TockTeamSystemURLCurrent current = ^BOOL(NSDictionary *candidate) {
    return [candidate isEqualToDictionary:target] && CurrentTargetMatches(target);
  };
  TockTeamSystemURLAddress address = ^NSAppleEventDescriptor *(pid_t pid) {
    if (pid != [target[@"pid"] intValue]) return nil;
    NSAppleEventDescriptor *descriptor = nil;
    return CaptureAddress(pid, &descriptor) == noErr ? descriptor : nil;
  };
  TockTeamSystemURLPermission permission = ^OSStatus(const AEAddressDesc *addressValue,
    AEEventClass eventClass, AEEventID eventID, Boolean askUserIfNeeded) {
    return CheckPermission(addressValue, eventClass, eventID, askUserIfNeeded);
  };
  TockTeamSystemURLSend send = ^OSStatus(NSAppleEventDescriptor *event,
    AESendMode mode, long timeoutTicks) {
    return SendEvent(event, mode, timeoutTicks);
  };
  TockTeamSystemURLResult result = TockTeamDeliverFixtureURL(@YES, target,
    TockTeamSystemURLFixture, current, address, permission, send);
  if (result == TockTeamSystemURLResultSent)
    return WriteJSON(@{@"status": @0}, 0);
  return Refuse((int)result, 1);
}

static int Inspect(NSDictionary *seed) {
  NSDictionary *target = BuildCurrentTarget(seed);
  if (!target) return Refuse(TockTeamSystemURLResultTarget, 1);
  NSDictionary *confirmed = BuildCurrentTarget(seed);
  if (!confirmed || ![confirmed isEqualToDictionary:target])
    return Refuse(TockTeamSystemURLResultTarget, 1);
  return WriteJSON(@{@"status": @0, @"target": target}, 0);
}

static int RequestPermission(NSDictionary *target) {
  __block NSDictionary *lastTarget = nil;
  TockTeamSystemURLCurrent current = ^BOOL(NSDictionary *candidate) {
    NSDictionary *seed = ReceiverSeedFromTarget(candidate);
    lastTarget = seed ? BuildCurrentTarget(seed) : nil;
    NSRunningApplication *app = lastTarget
      ? [NSRunningApplication runningApplicationWithProcessIdentifier:[lastTarget[@"pid"] intValue]] : nil;
    return lastTarget && [candidate isEqualToDictionary:target]
      && [lastTarget isEqualToDictionary:target] && app && !app.isTerminated && !app.isActive;
  };
  TockTeamSystemURLAddress address = ^NSAppleEventDescriptor *(pid_t pid) {
    if (pid != [target[@"pid"] intValue]) return nil;
    NSAppleEventDescriptor *descriptor = nil;
    return CaptureAddress(pid, &descriptor) == noErr ? descriptor : nil;
  };
  TockTeamSystemURLPermission permission = ^OSStatus(const AEAddressDesc *value,
    AEEventClass eventClass, AEEventID eventID, Boolean askUserIfNeeded) {
    if (!value || value->descriptorType != typeProcessSerialNumber
      || AEGetDescDataSize(value) != sizeof(ProcessSerialNumber)
      || eventClass != TockTeamGURLEventClass || eventID != TockTeamGURLEventID
      || askUserIfNeeded != true) return paramErr;
    return AEDeterminePermissionToAutomateTarget(value,
      TockTeamGURLEventClass, TockTeamGURLEventID, true);
  };
  TockTeamSystemURLPermissionOutcome result = TockTeamRequestSystemURLPermission(
    @YES, target, current, address, permission);
  NSString *reason = @"unavailable";
  switch (result.result) {
    case TockTeamSystemURLPermissionRefused: reason = @"refused"; break;
    case TockTeamSystemURLPermissionTargetBefore: reason = @"target-before"; break;
    case TockTeamSystemURLPermissionUnavailable: reason = @"unavailable"; break;
    case TockTeamSystemURLPermissionChecked: reason = @"checked"; break;
    case TockTeamSystemURLPermissionTargetAfter: reason = @"target-after"; break;
  }
  BOOL checked = result.result == TockTeamSystemURLPermissionChecked;
  return WriteJSON(@{
    @"status": checked ? @0 : @1, @"reason": reason,
    @"permissionCalled": @(result.permissionCalled),
    @"osStatus": result.permissionCalled ? @(result.osStatus) : NSNull.null,
    @"authorized": @(checked && result.permissionCalled && result.osStatus == noErr),
    @"targetBefore": target ?: NSNull.null,
    @"targetAfter": result.permissionCalled && lastTarget ? lastTarget : NSNull.null,
  }, checked ? 0 : 1);
}

int main(int argc, char **argv) {
  @autoreleasepool {
    @try {
      if (argc != 1) return Refuse(1, 2);
      NSData *bytes = ReadBoundedRequest();
      id raw = bytes ? [NSJSONSerialization JSONObjectWithData:bytes options:0 error:NULL] : nil;
      if (![raw isKindOfClass:NSDictionary.class]) return Refuse(1, 2);
      NSDictionary *request = raw;
      id operation = request[@"operation"];
      if ([operation isEqual:@"inspect-permission"] || [operation isEqual:@"request-permission"]) {
        if (!TockTeamSystemURLIsApproved(request[@"approvedPermissionPrompt"]))
          return Refuse(TockTeamSystemURLResultRefused, 2);
        if ([operation isEqual:@"inspect-permission"]) {
          if (!HasExactKeys(request, @[@"operation", @"approvedPermissionPrompt", @"receiver"]))
            return Refuse(1, 2);
          return Inspect(request[@"receiver"]);
        }
        if (!HasExactKeys(request, @[@"operation", @"approvedPermissionPrompt", @"target"]))
          return Refuse(1, 2);
        return RequestPermission(request[@"target"]);
      }
      if (!TockTeamSystemURLIsApproved(request[@"approvedDelivery"]))
        return Refuse(TockTeamSystemURLResultRefused, 2);
      if (![request[@"url"] isKindOfClass:NSString.class]
        || ![request[@"url"] isEqualToString:TockTeamSystemURLFixture])
        return Refuse(TockTeamSystemURLResultRefused, 2);

      if ([operation isEqual:@"inspect"]) {
        if (!HasExactKeys(request, @[@"approvedDelivery", @"operation", @"receiver", @"url"]))
          return Refuse(1, 2);
        return Inspect(request[@"receiver"]);
      }
      if ([operation isEqual:@"deliver"]) {
        if (!HasExactKeys(request, @[@"approvedDelivery", @"operation", @"target", @"url"]))
          return Refuse(1, 2);
        return Deliver(request[@"target"]);
      }
      return Refuse(1, 2);
    } @catch (__unused NSException *exception) {
      return Refuse(TockTeamSystemURLResultUnavailable, 3);
    }
  }
}
