#import <Foundation/Foundation.h>
#import <CoreServices/CoreServices.h>
#include "../../scripts/raycast-system-url-delivery-native.h"
#include <stdio.h>
#include <initializer_list>
#include <unistd.h>

static NSUInteger failures = 0;
static NSUInteger cases = 0;
static NSUInteger permissionCases = 0;
static NSUInteger fakeSends = 0;

#define CHECK(condition) do { if (!(condition)) { \
  failures++; fprintf(stderr, "offline fixture assertion failed at line %d\n", __LINE__); \
} } while (0)

struct FakeState {
  BOOL current = YES;
  BOOL invalidateOnAddress = NO;
  BOOL invalidateOnPermission = NO;
  NSInteger badAddress = 0;
  OSStatus permissionStatus = noErr;
  OSStatus sendStatus = noErr;
  NSUInteger currentChecks = 0;
  NSUInteger addressCalls = 0;
  NSUInteger permissionCalls = 0;
  NSUInteger sendCalls = 0;
  ProcessSerialNumber serial = { 7, 41 };
};

static NSString *AppPath(void) {
  return @"/Users/taowang/projects/tockteam/.cache/raycast-installed-proof.noindex-A1b2C3/transition.noindex/Applications/TockTeam Desktop.app";
}

static NSDictionary *Target(void) {
  NSString *path = AppPath();
  return @{
    @"pid": @123,
    @"startedAt": @1700000000000000ULL,
    @"bundleId": @"ai.deepseek.tockteam-desktop",
    @"path": path,
    @"uid": @(getuid()),
    @"parentPid": @(getppid()),
    @"parentStartedAt": @1699999999000000ULL,
    @"group": @123,
    @"executablePath": [path stringByAppendingString:@"/Contents/MacOS/TockTeam Desktop"],
  };
}

static NSAppleEventDescriptor *AddressFor(FakeState *state) {
  return [NSAppleEventDescriptor descriptorWithDescriptorType:typeProcessSerialNumber
    bytes:&state->serial length:sizeof(state->serial)];
}

static TockTeamSystemURLResult Run(FakeState *state, id approved,
  NSDictionary *target, id url) {
  TockTeamSystemURLCurrent current = ^BOOL(NSDictionary *candidate) {
    state->currentChecks++;
    CHECK([candidate isEqualToDictionary:target]);
    return state->current;
  };
  TockTeamSystemURLAddress address = ^NSAppleEventDescriptor *(pid_t pid) {
    state->addressCalls++;
    CHECK(pid == [target[@"pid"] intValue]);
    if (state->invalidateOnAddress) state->current = NO;
    if (state->badAddress == 1) return [NSAppleEventDescriptor descriptorWithProcessIdentifier:123];
    if (state->badAddress == 2) return [NSAppleEventDescriptor descriptorWithDescriptorType:typeProcessSerialNumber
      bytes:&state->serial length:1];
    if (state->badAddress == 3) return nil;
    if (state->badAddress == 4) {
      ProcessSerialNumber empty = {};
      return [NSAppleEventDescriptor descriptorWithDescriptorType:typeProcessSerialNumber
        bytes:&empty length:sizeof(empty)];
    }
    return AddressFor(state);
  };
  TockTeamSystemURLPermission permission = ^OSStatus(const AEAddressDesc *addressValue,
    AEEventClass eventClass, AEEventID eventID, Boolean askUserIfNeeded) {
    state->permissionCalls++;
    CHECK(addressValue && addressValue->descriptorType == typeProcessSerialNumber);
    CHECK(addressValue && AEGetDescDataSize(addressValue) == sizeof(ProcessSerialNumber));
    CHECK(eventClass == kInternetEventClass && eventID == kAEGetURL);
    CHECK(askUserIfNeeded == false);
    if (state->invalidateOnPermission) state->current = NO;
    return state->permissionStatus;
  };
  TockTeamSystemURLSend send = ^OSStatus(NSAppleEventDescriptor *event,
    AESendMode mode, long timeoutTicks) {
    state->sendCalls++;
    fakeSends++;
    CHECK(event && event.descriptorType == typeAppleEvent);
    CHECK(event.eventClass == kInternetEventClass && event.eventID == kAEGetURL);
    CHECK(mode == TockTeamSystemURLSendMode);
    CHECK(timeoutTicks == TockTeamSystemURLTimeoutTicks);
    NSAppleEventDescriptor *targetAddress = [event attributeDescriptorForKeyword:keyAddressAttr];
    NSAppleEventDescriptor *directObject = [event paramDescriptorForKeyword:keyDirectObject];
    CHECK(targetAddress.descriptorType == typeProcessSerialNumber);
    CHECK([targetAddress.data isEqualToData:AddressFor(state).data]);
    CHECK(directObject.descriptorType == typeUTF8Text);
    CHECK([directObject.stringValue isEqualToString:TockTeamSystemURLFixture]);
    return state->sendStatus;
  };
  return TockTeamDeliverFixtureURL(approved, target, url, current, address, permission, send);
}

static TockTeamSystemURLPermissionOutcome RunPermission(FakeState *state, id approved,
  id target, BOOL omitCurrent = NO, BOOL omitAddress = NO, BOOL omitPermission = NO) {
  TockTeamSystemURLCurrent current = nil;
  TockTeamSystemURLAddress address = nil;
  TockTeamSystemURLPermission permission = nil;
  if (!omitCurrent) current = ^BOOL(NSDictionary *candidate) {
    state->currentChecks++;
    CHECK([candidate isEqual:target]);
    return state->current;
  };
  if (!omitAddress) address = ^NSAppleEventDescriptor *(pid_t pid) {
    state->addressCalls++;
    CHECK(pid == [target[@"pid"] intValue]);
    if (state->invalidateOnAddress) state->current = NO;
    if (state->badAddress == 1) return [NSAppleEventDescriptor descriptorWithProcessIdentifier:123];
    if (state->badAddress == 2) return [NSAppleEventDescriptor descriptorWithDescriptorType:typeProcessSerialNumber
      bytes:&state->serial length:1];
    if (state->badAddress == 3) return nil;
    if (state->badAddress == 4) {
      ProcessSerialNumber empty = {};
      return [NSAppleEventDescriptor descriptorWithDescriptorType:typeProcessSerialNumber
        bytes:&empty length:sizeof(empty)];
    }
    return AddressFor(state);
  };
  if (!omitPermission) permission = ^OSStatus(const AEAddressDesc *addressValue,
    AEEventClass eventClass, AEEventID eventID, Boolean askUserIfNeeded) {
    state->permissionCalls++;
    CHECK(addressValue && addressValue->descriptorType == typeProcessSerialNumber);
    CHECK(addressValue && AEGetDescDataSize(addressValue) == sizeof(ProcessSerialNumber));
    CHECK(eventClass == kInternetEventClass && eventID == kAEGetURL);
    CHECK(askUserIfNeeded == true);
    if (state->invalidateOnPermission) state->current = NO;
    return state->permissionStatus;
  };
  return TockTeamRequestSystemURLPermission(approved, target, current, address, permission);
}

static void CheckPermissionOutcome(TockTeamSystemURLPermissionOutcome actual,
  TockTeamSystemURLPermissionResult result, BOOL called, OSStatus status,
  const FakeState &state) {
  CHECK(actual.result == result);
  CHECK(actual.permissionCalled == called);
  CHECK(actual.osStatus == status);
  CHECK(state.permissionCalls == (called ? 1u : 0u));
  CHECK(state.sendCalls == 0);
  permissionCases++;
}

static void ExpectNoNativeCallbacks(TockTeamSystemURLResult result,
  TockTeamSystemURLResult expected, const FakeState &state) {
  CHECK(result == expected);
  CHECK(state.addressCalls == 0);
  CHECK(state.permissionCalls == 0);
  CHECK(state.sendCalls == 0);
}

int main(void) {
  @autoreleasepool {
    NSDictionary *permissionTarget = Target();
    FakeState promptApproved;
    CheckPermissionOutcome(RunPermission(&promptApproved, @YES, permissionTarget),
      TockTeamSystemURLPermissionChecked, YES, noErr, promptApproved);
    CHECK(promptApproved.currentChecks == 3 && promptApproved.addressCalls == 1);
    CHECK(promptApproved.permissionCalls == 1);

    for (id approval : @[NSNull.null, @NO, @1, @"yes"]) {
      FakeState refused;
      CheckPermissionOutcome(RunPermission(&refused, approval, permissionTarget),
        TockTeamSystemURLPermissionRefused, NO, noErr, refused);
      CHECK(refused.currentChecks == 0 && refused.addressCalls == 0);
    }

    FakeState missingApproval;
    CheckPermissionOutcome(RunPermission(&missingApproval, nil, permissionTarget),
      TockTeamSystemURLPermissionRefused, NO, noErr, missingApproval);
    CHECK(missingApproval.currentChecks == 0 && missingApproval.addressCalls == 0);
    FakeState missingTarget;
    CheckPermissionOutcome(RunPermission(&missingTarget, @YES, nil),
      TockTeamSystemURLPermissionTargetBefore, NO, noErr, missingTarget);
    CHECK(missingTarget.currentChecks == 0 && missingTarget.addressCalls == 0);

    NSMutableArray *invalidTargets = [NSMutableArray array];
    [invalidTargets addObject:NSNull.null];
    [invalidTargets addObject:@"not a target"];
    for (NSDictionary *change in @[
      @{ @"bundleId": @"com.example.other" },
      @{ @"path": @"/Applications/TockTeam Desktop.app" },
      @{ @"unexpected": @1 },
      @{ @"pid": [NSNull null] },
      @{ @"pid": @YES },
      @{ @"pid": @1.5 },
      @{ @"uid": @YES },
      @{ @"uid": @(getuid() + 1) },
      @{ @"parentPid": @(getppid() + 1) },
      @{ @"parentPid": @YES },
      @{ @"parentStartedAt": @NO },
      @{ @"group": @124 },
      @{ @"executablePath": @"/tmp/unexpected-helper" },
      @{ @"startedAt": @NO },
      @{ @"startedAt": @1.5 },
    ]) {
      NSMutableDictionary *invalid = [Target() mutableCopy];
      [invalid addEntriesFromDictionary:change];
      [invalidTargets addObject:invalid];
    }
    NSMutableDictionary *missingKey = [Target() mutableCopy];
    [missingKey removeObjectForKey:@"group"];
    [invalidTargets addObject:missingKey];
    for (id invalid in invalidTargets) {
      FakeState badTarget;
      CheckPermissionOutcome(RunPermission(&badTarget, @YES, invalid),
        TockTeamSystemURLPermissionTargetBefore, NO, noErr, badTarget);
      CHECK(badTarget.currentChecks == 0 && badTarget.addressCalls == 0);
    }

    FakeState staleBefore;
    staleBefore.current = NO;
    CheckPermissionOutcome(RunPermission(&staleBefore, @YES, permissionTarget),
      TockTeamSystemURLPermissionTargetBefore, NO, noErr, staleBefore);
    CHECK(staleBefore.currentChecks == 1 && staleBefore.addressCalls == 0);

    for (NSInteger kind = 1; kind <= 4; kind++) {
      FakeState badAddress;
      badAddress.badAddress = kind;
      CheckPermissionOutcome(RunPermission(&badAddress, @YES, permissionTarget),
        TockTeamSystemURLPermissionTargetBefore, NO, noErr, badAddress);
      CHECK(badAddress.currentChecks == 1 && badAddress.addressCalls == 1);
    }

    FakeState staleAtAddress;
    staleAtAddress.invalidateOnAddress = YES;
    CheckPermissionOutcome(RunPermission(&staleAtAddress, @YES, permissionTarget),
      TockTeamSystemURLPermissionTargetBefore, NO, noErr, staleAtAddress);
    CHECK(staleAtAddress.currentChecks == 2 && staleAtAddress.addressCalls == 1);

    for (OSStatus status : { (OSStatus)noErr, (OSStatus)errAEEventNotPermitted,
      (OSStatus)errAEEventWouldRequireUserConsent, (OSStatus)procNotFound, (OSStatus)paramErr }) {
      FakeState checked;
      checked.permissionStatus = status;
      CheckPermissionOutcome(RunPermission(&checked, @YES, permissionTarget),
        TockTeamSystemURLPermissionChecked, YES, status, checked);
      CHECK(checked.currentChecks == 3 && checked.addressCalls == 1);
    }

    for (OSStatus status : { (OSStatus)noErr, (OSStatus)errAEEventNotPermitted }) {
      FakeState staleAfter;
      staleAfter.invalidateOnPermission = YES;
      staleAfter.permissionStatus = status;
      CheckPermissionOutcome(RunPermission(&staleAfter, @YES, permissionTarget),
        TockTeamSystemURLPermissionTargetAfter, YES, status, staleAfter);
      CHECK(staleAfter.currentChecks == 3 && staleAfter.addressCalls == 1);
    }

    for (int missing = 0; missing < 3; missing++) {
      FakeState unavailable;
      CheckPermissionOutcome(RunPermission(&unavailable, @YES, permissionTarget,
        missing == 0, missing == 1, missing == 2),
        TockTeamSystemURLPermissionUnavailable, NO, noErr, unavailable);
      CHECK(unavailable.currentChecks == 0 && unavailable.addressCalls == 0);
    }

    FakeState normal;
    CHECK(Run(&normal, @YES, Target(), TockTeamSystemURLFixture) == TockTeamSystemURLResultSent);
    CHECK(normal.currentChecks == 4 && normal.addressCalls == 1);
    CHECK(normal.permissionCalls == 1 && normal.sendCalls == 1); cases++;

    FakeState unapproved;
    ExpectNoNativeCallbacks(Run(&unapproved, @NO, Target(), TockTeamSystemURLFixture),
      TockTeamSystemURLResultRefused, unapproved); cases++;

    FakeState numericApproval;
    ExpectNoNativeCallbacks(Run(&numericApproval, @1, Target(), TockTeamSystemURLFixture),
      TockTeamSystemURLResultRefused, numericApproval); cases++;

    FakeState wrongURL;
    ExpectNoNativeCallbacks(Run(&wrongURL, @YES, Target(), [TockTeamSystemURLFixture stringByAppendingString:@"x"]),
      TockTeamSystemURLResultRefused, wrongURL); cases++;

    FakeState wrongURLType;
    ExpectNoNativeCallbacks(Run(&wrongURLType, @YES, Target(), @42),
      TockTeamSystemURLResultRefused, wrongURLType); cases++;

    NSMutableDictionary *wrongBundle = [Target() mutableCopy];
    wrongBundle[@"bundleId"] = @"com.example.other";
    FakeState wrongTarget;
    ExpectNoNativeCallbacks(Run(&wrongTarget, @YES, wrongBundle, TockTeamSystemURLFixture),
      TockTeamSystemURLResultTarget, wrongTarget); cases++;

    for (NSDictionary *change in @[
      @{ @"path": @"/Applications/TockTeam Desktop.app" },
      @{ @"uid": @YES },
      @{ @"uid": @(getuid() + 1) },
      @{ @"parentPid": @(getppid() + 1) },
      @{ @"parentStartedAt": @NO },
      @{ @"group": @124 },
      @{ @"executablePath": @"/tmp/unexpected-helper" },
      @{ @"unexpected": @1 },
    ]) {
      NSMutableDictionary *invalid = [Target() mutableCopy];
      [invalid addEntriesFromDictionary:change];
      FakeState invalidTarget;
      ExpectNoNativeCallbacks(Run(&invalidTarget, @YES, invalid, TockTeamSystemURLFixture),
        TockTeamSystemURLResultTarget, invalidTarget); cases++;
    }

    for (NSInteger kind = 1; kind <= 4; kind++) {
      FakeState badAddress;
      badAddress.badAddress = kind;
      TockTeamSystemURLResult result = Run(&badAddress, @YES, Target(), TockTeamSystemURLFixture);
      CHECK(result == TockTeamSystemURLResultTarget);
      CHECK(badAddress.addressCalls == 1 && badAddress.permissionCalls == 0 && badAddress.sendCalls == 0);
      cases++;
    }

    FakeState notCurrent;
    notCurrent.current = NO;
    ExpectNoNativeCallbacks(Run(&notCurrent, @YES, Target(), TockTeamSystemURLFixture),
      TockTeamSystemURLResultTarget, notCurrent); cases++;

    FakeState changedAtAddress;
    changedAtAddress.invalidateOnAddress = YES;
    TockTeamSystemURLResult changedAddress = Run(&changedAtAddress, @YES, Target(), TockTeamSystemURLFixture);
    CHECK(changedAddress == TockTeamSystemURLResultTarget);
    CHECK(changedAtAddress.addressCalls == 1 && changedAtAddress.permissionCalls == 0 && changedAtAddress.sendCalls == 0);
    cases++;

    for (OSStatus status : { (OSStatus)errAEEventNotPermitted, (OSStatus)errAEEventWouldRequireUserConsent }) {
      FakeState denied;
      denied.permissionStatus = status;
      TockTeamSystemURLResult result = Run(&denied, @YES, Target(), TockTeamSystemURLFixture);
      CHECK(result == TockTeamSystemURLResultPermission);
      CHECK(denied.addressCalls == 1 && denied.permissionCalls == 1 && denied.sendCalls == 0);
      cases++;
    }

    FakeState permissionUnavailable;
    permissionUnavailable.permissionStatus = procNotFound;
    CHECK(Run(&permissionUnavailable, @YES, Target(), TockTeamSystemURLFixture)
      == TockTeamSystemURLResultUnavailable);
    CHECK(permissionUnavailable.addressCalls == 1 && permissionUnavailable.permissionCalls == 1
      && permissionUnavailable.sendCalls == 0); cases++;

    FakeState changedAtPermission;
    changedAtPermission.invalidateOnPermission = YES;
    TockTeamSystemURLResult changedPermission = Run(&changedAtPermission, @YES, Target(), TockTeamSystemURLFixture);
    CHECK(changedPermission == TockTeamSystemURLResultTarget);
    CHECK(changedAtPermission.addressCalls == 1 && changedAtPermission.permissionCalls == 1 && changedAtPermission.sendCalls == 0);
    cases++;

    for (OSStatus status : { (OSStatus)noErr, (OSStatus)procNotFound, (OSStatus)errAEEventNotPermitted }) {
      FakeState sent;
      sent.sendStatus = status;
      TockTeamSystemURLResult result = Run(&sent, @YES, Target(), TockTeamSystemURLFixture);
      CHECK(sent.addressCalls == 1 && sent.permissionCalls == 1 && sent.sendCalls == 1);
      CHECK(sent.sendCalls <= 1);
      CHECK(result == (status == noErr ? TockTeamSystemURLResultSent
        : status == errAEEventNotPermitted ? TockTeamSystemURLResultPermission : TockTeamSystemURLResultUnavailable));
      cases++;
    }

    FakeState sendWouldPrompt;
    sendWouldPrompt.sendStatus = errAEEventWouldRequireUserConsent;
    CHECK(Run(&sendWouldPrompt, @YES, Target(), TockTeamSystemURLFixture)
      == TockTeamSystemURLResultPermission);
    CHECK(sendWouldPrompt.sendCalls == 1); cases++;

    FakeState missingCallbacks;
    CHECK(TockTeamDeliverFixtureURL(@YES, Target(), TockTeamSystemURLFixture,
      nil, nil, nil, nil) == TockTeamSystemURLResultUnavailable); cases++;

    NSDictionary *report = @{
      @"passed": @(failures == 0),
      @"cases": @(cases),
      @"permissionCases": @(permissionCases),
      @"failures": @(failures),
      @"fakeSendCallbacks": @(fakeSends),
      @"nativeEffects": @0,
    };
    NSData *json = [NSJSONSerialization dataWithJSONObject:report options:0 error:NULL];
    CHECK(json != nil && fwrite(json.bytes, 1, json.length, stdout) == json.length);
    fputc('\n', stdout);
  }
  return failures == 0 ? 0 : 1;
}
