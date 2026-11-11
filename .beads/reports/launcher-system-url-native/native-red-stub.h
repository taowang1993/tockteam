#pragma once

#import <Foundation/Foundation.h>
#import <CoreServices/CoreServices.h>
#include "user-raycast-process-target.h"

static NSString * const TockTeamSystemURLFixture =
  @"tockteam://extensions/Fixture%20Author/command-owner-proof/target?arguments=%7B%22query%22%3A%22%20%20Target%20%E6%9D%8E%20%20%22%7D&fallbackText=Fallback%20%E6%96%87&launchType=background";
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
  TockTeamSystemURLResultNotReady,
};

typedef BOOL (^TockTeamSystemURLCurrent)(NSDictionary *target);
typedef NSAppleEventDescriptor * (^TockTeamSystemURLAddress)(pid_t pid);
typedef OSStatus (^TockTeamSystemURLPermission)(const AEAddressDesc *address,
  AEEventClass eventClass, AEEventID eventID, Boolean askUserIfNeeded);
typedef OSStatus (^TockTeamSystemURLSend)(NSAppleEventDescriptor *event,
  AESendMode mode, long timeoutTicks);

// RED-stage refusal stub. It deliberately invokes no injected callback.
// Root will run the fake-only fixture against this stub before the GREEN implementation.
static TockTeamSystemURLResult TockTeamDeliverFixtureURL(id approvedDelivery,
  id target, id url, TockTeamSystemURLCurrent current,
  TockTeamSystemURLAddress address, TockTeamSystemURLPermission permission,
  TockTeamSystemURLSend send) {
  (void)approvedDelivery;
  (void)target;
  (void)url;
  (void)current;
  (void)address;
  (void)permission;
  (void)send;
  return TockTeamSystemURLResultNotReady;
}

static NSString *TockTeamSystemURLResultReason(TockTeamSystemURLResult result) {
  switch (result) {
    case TockTeamSystemURLResultSent: return @"sent";
    case TockTeamSystemURLResultRefused: return @"refused";
    case TockTeamSystemURLResultTarget: return @"target";
    case TockTeamSystemURLResultPermission: return @"permission";
    case TockTeamSystemURLResultUnavailable: return @"unavailable";
    case TockTeamSystemURLResultNotReady: return @"not-ready";
  }
  return @"unavailable";
}
