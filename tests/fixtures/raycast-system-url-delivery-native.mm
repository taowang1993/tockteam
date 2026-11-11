#import <Foundation/Foundation.h>
#import <CoreServices/CoreServices.h>
#include "../../scripts/raycast-system-url-delivery-native.h"
#include <stdio.h>
#include <initializer_list>
#include <unistd.h>

static NSUInteger failures = 0;
static NSUInteger cases = 0;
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

static void ExpectNoNativeCallbacks(TockTeamSystemURLResult result,
  TockTeamSystemURLResult expected, const FakeState &state) {
  CHECK(result == expected);
  CHECK(state.addressCalls == 0);
  CHECK(state.permissionCalls == 0);
  CHECK(state.sendCalls == 0);
}

int main(void) {
  @autoreleasepool {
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
