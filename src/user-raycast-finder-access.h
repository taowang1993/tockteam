#pragma once
#import <Foundation/Foundation.h>
#import <CoreServices/CoreServices.h>

typedef OSStatus (^TockTeamFinderAuthorize)(const AEAddressDesc *, AEEventClass, AEEventID, Boolean);

// Used only by the Desktop menu. No event is sent and no selection is requested.
static NSString *TockTeamRequestFinderAccess(NSAppleEventDescriptor *finder, BOOL (^current)(void),
  TockTeamFinderAuthorize authorize) {
  if (!finder || finder.descriptorType != typeProcessSerialNumber || finder.data.length != sizeof(ProcessSerialNumber)
    || !finder.aeDesc || !current()) return @"unavailable";
  OSStatus status = authorize(finder.aeDesc, kAECoreSuite, kAEGetData, false);
  if (!current()) return @"unavailable";
  if (status == errAEEventWouldRequireUserConsent) {
    status = authorize(finder.aeDesc, kAECoreSuite, kAEGetData, true);
    if (!current()) return @"unavailable";
  }
  if (status == noErr) return @"granted";
  return status == errAEEventNotPermitted ? @"denied" : @"unavailable";
}
