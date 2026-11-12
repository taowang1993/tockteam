#pragma once

#import <Foundation/Foundation.h>
#import <AppKit/AppKit.h>
#import <CoreServices/CoreServices.h>
#include "user-raycast-process-target.h"
#include <math.h>
#include <stdint.h>
#include <string.h>
#include <unistd.h>

static NSString * const TockTeamSystemURLFixture =
  @"tockteam://extensions/Fixture%20Author/command-owner-proof/target?arguments=%7B%22query%22%3A%22%20%20Target%20%E6%9D%8E%20%20%22%7D&fallbackText=Fallback%20%E6%96%87&launchType=background";
static NSString * const TockTeamSystemURLBundleID = @"ai.deepseek.tockteam-desktop";
static NSString * const TockTeamSystemURLRepoRoot = @"/Users/taowang/projects/tockteam";
static const AEEventClass TockTeamGURLEventClass = kInternetEventClass;
static const AEEventID TockTeamGURLEventID = kAEGetURL;
static const AESendMode TockTeamSystemURLSendMode =
  kAENoReply | kAENeverInteract | kAEDontRecord | kAEDoNotPromptForUserConsent;
static const long TockTeamSystemURLTimeoutTicks = 120;

typedef NS_ENUM(NSInteger, TockTeamSystemURLResult) {
  TockTeamSystemURLResultSent = 0,
  TockTeamSystemURLResultRefused,
  TockTeamSystemURLResultTarget,
  TockTeamSystemURLResultPermission,
  TockTeamSystemURLResultUnavailable,
};

typedef BOOL (^TockTeamSystemURLCurrent)(NSDictionary *target);
typedef NSAppleEventDescriptor * (^TockTeamSystemURLAddress)(pid_t pid);
typedef OSStatus (^TockTeamSystemURLPermission)(const AEAddressDesc *address,
  AEEventClass eventClass, AEEventID eventID, Boolean askUserIfNeeded);
typedef OSStatus (^TockTeamSystemURLSend)(NSAppleEventDescriptor *event,
  AESendMode mode, long timeoutTicks);

static BOOL TockTeamSystemURLInteger(id value, uint64_t maximum, BOOL allowZero) {
  if (![value isKindOfClass:NSNumber.class]
    || CFGetTypeID((__bridge CFTypeRef)value) == CFBooleanGetTypeID()) return NO;
  double number = [value doubleValue];
  if (!isfinite(number) || number < (allowZero ? 0.0 : 1.0) || number > (double)maximum) return NO;
  uint64_t integer = [value unsignedLongLongValue];
  return number == (double)integer && integer <= maximum && (allowZero || integer > 0);
}

static BOOL TockTeamSystemURLPrivateAppPath(id value) {
  if (!TockTeamProcessPath(value)) return NO;
  NSString *path = value;
  NSString *prefix = [TockTeamSystemURLRepoRoot stringByAppendingString:
    @"/.cache/raycast-installed-proof.noindex-"];
  NSString *suffix = @"/transition.noindex/Applications/TockTeam Desktop.app";
  if (![path hasPrefix:prefix] || ![path hasSuffix:suffix]) return NO;
  NSUInteger nonceStart = prefix.length, nonceEnd = path.length - suffix.length;
  if (nonceEnd <= nonceStart || nonceEnd - nonceStart > 96) return NO;
  NSString *nonce = [path substringWithRange:NSMakeRange(nonceStart, nonceEnd - nonceStart)];
  NSCharacterSet *allowed = [NSCharacterSet characterSetWithCharactersInString:
    @"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789"];
  for (NSUInteger index = 0; index < nonce.length; index++)
    if (![allowed characterIsMember:[nonce characterAtIndex:index]]) return NO;
  return YES;
}

static BOOL TockTeamSystemURLTargetIsValid(id value) {
  NSArray<NSString *> *keys = @[@"pid", @"startedAt", @"bundleId", @"path",
    @"uid", @"parentPid", @"parentStartedAt", @"group", @"executablePath"];
  if (![value isKindOfClass:NSDictionary.class]
    || !TockTeamProcessKeys(value, keys)) return NO;
  NSDictionary *target = value;
  NSDictionary *identity = @{
    @"pid": target[@"pid"] ?: NSNull.null,
    @"startedAt": target[@"startedAt"] ?: NSNull.null,
    @"bundleId": target[@"bundleId"] ?: NSNull.null,
    @"path": target[@"path"] ?: NSNull.null,
  };
  NSNumber *pid = target[@"pid"];
  NSNumber *parentPid = target[@"parentPid"];
  NSNumber *group = target[@"group"];
  NSString *path = target[@"path"];
  NSString *executable = target[@"executablePath"];
  NSString *expectedExecutable = [path isKindOfClass:NSString.class]
    ? [path stringByAppendingString:@"/Contents/MacOS/TockTeam Desktop"] : nil;
  return TockTeamValidSelectionTarget(identity)
    && [target[@"bundleId"] isEqualToString:TockTeamSystemURLBundleID]
    && TockTeamSystemURLPrivateAppPath(path)
    && TockTeamSystemURLInteger(target[@"uid"], UINT32_MAX, YES)
    && [target[@"uid"] isEqual:@(getuid())]
    && TockTeamSystemURLInteger(parentPid, INT_MAX, NO)
    && [parentPid intValue] == getppid()
    && TockTeamSystemURLInteger(target[@"parentStartedAt"], 9007199254740991ULL, NO)
    && TockTeamSystemURLInteger(group, INT_MAX, NO)
    && [group isEqual:pid] && ![parentPid isEqual:pid]
    && [pid intValue] != getpid()
    && TockTeamProcessPath(executable) && [executable isEqualToString:expectedExecutable];
}

static BOOL TockTeamSystemURLAddressIsProcess(NSAppleEventDescriptor *address) {
  if (!address || address.descriptorType != typeProcessSerialNumber
    || address.data.length != sizeof(ProcessSerialNumber) || !address.aeDesc) return NO;
  ProcessSerialNumber serial = {};
  memcpy(&serial, address.data.bytes, sizeof serial);
  return serial.highLongOfPSN != 0 || serial.lowLongOfPSN != 0;
}

static BOOL TockTeamSystemURLIsApproved(id approved) {
  return approved && CFGetTypeID((__bridge CFTypeRef)approved) == CFBooleanGetTypeID()
    && [approved boolValue];
}

typedef NS_ENUM(NSInteger, TockTeamSystemURLPermissionResult) {
  TockTeamSystemURLPermissionRefused,
  TockTeamSystemURLPermissionTargetBefore,
  TockTeamSystemURLPermissionUnavailable,
  TockTeamSystemURLPermissionChecked,
  TockTeamSystemURLPermissionTargetAfter,
};

struct TockTeamSystemURLPermissionOutcome {
  TockTeamSystemURLPermissionResult result;
  BOOL permissionCalled;
  OSStatus osStatus;
};

// Separate from URL construction and delivery: the caller supplies only identity
// and permission callbacks. No send callback is available to this operation.
static TockTeamSystemURLPermissionOutcome TockTeamRequestSystemURLPermission(
  id approvedPermissionPrompt, id target, TockTeamSystemURLCurrent current,
  TockTeamSystemURLAddress address, TockTeamSystemURLPermission permission) {
  TockTeamSystemURLPermissionOutcome outcome =
    {TockTeamSystemURLPermissionRefused, NO, noErr};
  if (!TockTeamSystemURLIsApproved(approvedPermissionPrompt)) return outcome;
  outcome.result = TockTeamSystemURLPermissionTargetBefore;
  if (!TockTeamSystemURLTargetIsValid(target)) return outcome;
  if (!current || !address || !permission) {
    outcome.result = TockTeamSystemURLPermissionUnavailable;
    return outcome;
  }
  if (!current(target)) return outcome;
  NSAppleEventDescriptor *targetAddress = address([target[@"pid"] intValue]);
  if (!TockTeamSystemURLAddressIsProcess(targetAddress) || !current(target))
    return outcome;
  outcome.osStatus = permission(targetAddress.aeDesc,
    TockTeamGURLEventClass, TockTeamGURLEventID, true);
  outcome.permissionCalled = YES;
  outcome.result = current(target) ? TockTeamSystemURLPermissionChecked
    : TockTeamSystemURLPermissionTargetAfter;
  return outcome;
}

// This synchronous dispatch core is callback-injected so offline fixtures never call
// Process Manager, TCC, or AESendMessage. ARC owns each descriptor for the full call.
static TockTeamSystemURLResult TockTeamDeliverFixtureURL(id approvedDelivery,
  id target, id url, TockTeamSystemURLCurrent current,
  TockTeamSystemURLAddress address, TockTeamSystemURLPermission permission,
  TockTeamSystemURLSend send) {
  if (!TockTeamSystemURLIsApproved(approvedDelivery)
    || ![url isKindOfClass:NSString.class]
    || ![url isEqualToString:TockTeamSystemURLFixture])
    return TockTeamSystemURLResultRefused;
  if (!TockTeamSystemURLTargetIsValid(target))
    return TockTeamSystemURLResultTarget;
  if (!current || !address || !permission || !send)
    return TockTeamSystemURLResultUnavailable;
  if (!current(target)) return TockTeamSystemURLResultTarget;

  NSAppleEventDescriptor *targetAddress = address([target[@"pid"] intValue]);
  if (!TockTeamSystemURLAddressIsProcess(targetAddress) || !current(target))
    return TockTeamSystemURLResultTarget;

  OSStatus permissionStatus = permission(targetAddress.aeDesc,
    TockTeamGURLEventClass, TockTeamGURLEventID, false);
  if (permissionStatus != noErr) {
    return permissionStatus == errAEEventNotPermitted
      || permissionStatus == errAEEventWouldRequireUserConsent
      ? TockTeamSystemURLResultPermission : TockTeamSystemURLResultUnavailable;
  }
  if (!current(target)) return TockTeamSystemURLResultTarget;

  NSAppleEventDescriptor *event = [NSAppleEventDescriptor
    appleEventWithEventClass:TockTeamGURLEventClass
    eventID:TockTeamGURLEventID targetDescriptor:targetAddress
    returnID:kAutoGenerateReturnID transactionID:kAnyTransactionID];
  NSData *urlBytes = [TockTeamSystemURLFixture dataUsingEncoding:NSUTF8StringEncoding];
  NSAppleEventDescriptor *directObject = urlBytes
    ? [NSAppleEventDescriptor descriptorWithDescriptorType:typeUTF8Text data:urlBytes] : nil;
  if (!event || !urlBytes || !directObject) return TockTeamSystemURLResultUnavailable;
  [event setParamDescriptor:directObject forKeyword:keyDirectObject];
  NSAppleEventDescriptor *eventAddress = [event attributeDescriptorForKeyword:keyAddressAttr];
  NSAppleEventDescriptor *eventURL = [event paramDescriptorForKeyword:keyDirectObject];
  if (event.descriptorType != typeAppleEvent
    || event.eventClass != TockTeamGURLEventClass || event.eventID != TockTeamGURLEventID
    || !TockTeamSystemURLAddressIsProcess(eventAddress)
    || ![eventAddress.data isEqualToData:targetAddress.data]
    || eventURL.descriptorType != typeUTF8Text
    || ![eventURL.data isEqualToData:urlBytes]
    || ![eventURL.stringValue isEqualToString:TockTeamSystemURLFixture])
    return TockTeamSystemURLResultUnavailable;
  if (!current(target)) return TockTeamSystemURLResultTarget;

  OSStatus sendStatus = send(event, TockTeamSystemURLSendMode,
    TockTeamSystemURLTimeoutTicks);
  if (sendStatus == noErr) return TockTeamSystemURLResultSent;
  return sendStatus == errAEEventNotPermitted
    || sendStatus == errAEEventWouldRequireUserConsent
    ? TockTeamSystemURLResultPermission : TockTeamSystemURLResultUnavailable;
}

static const char *TockTeamSystemURLResultReason(TockTeamSystemURLResult result) {
  switch (result) {
    case TockTeamSystemURLResultSent: return "sent";
    case TockTeamSystemURLResultRefused: return "refused";
    case TockTeamSystemURLResultTarget: return "target";
    case TockTeamSystemURLResultPermission: return "permission";
    case TockTeamSystemURLResultUnavailable: return "unavailable";
  }
  return "unavailable";
}
