#pragma once
#import <Foundation/Foundation.h>
#import <AppKit/AppKit.h>
#include <libproc.h>
#include <sys/proc_info.h>
#include <limits.h>

// One kernel-incarnation contract shared by read-only selection and explicit Paste.
static BOOL TockTeamProcessText(id value, NSUInteger limit) {
  return [value isKindOfClass:NSString.class] && [value length] > 0
    && [value dataUsingEncoding:NSUTF8StringEncoding allowLossyConversion:NO] != nil
    && [value lengthOfBytesUsingEncoding:NSUTF8StringEncoding] <= limit
    && [value rangeOfCharacterFromSet:NSCharacterSet.controlCharacterSet].location == NSNotFound;
}
static BOOL TockTeamProcessPath(id value) {
  if (![value isKindOfClass:NSString.class] || ![value hasPrefix:@"/"] || [value lengthOfBytesUsingEncoding:NSUTF8StringEncoding] > 4096
    || [value dataUsingEncoding:NSUTF8StringEncoding allowLossyConversion:NO] == nil
    || [value rangeOfString:[NSString stringWithFormat:@"%C", (unichar)0]].location != NSNotFound) return NO;
  NSArray<NSString *> *parts = [value componentsSeparatedByString:@"/"];
  for (NSUInteger index = 1; index < parts.count; index++) if (parts[index].length == 0 || [parts[index] isEqualToString:@"."] || [parts[index] isEqualToString:@".."]) return NO;
  return YES;
}
static BOOL TockTeamProcessKeys(NSDictionary *value, NSArray<NSString *> *expected) {
  return [[NSSet setWithArray:value.allKeys] isEqualToSet:[NSSet setWithArray:expected]];
}
static BOOL TockTeamProcessID(id value) {
  return [value isKindOfClass:NSNumber.class] && CFGetTypeID((__bridge CFTypeRef)value) != CFBooleanGetTypeID()
    && [value longLongValue] >= 1 && [value longLongValue] <= INT_MAX && [value doubleValue] == [value longLongValue];
}
static NSNumber *TockTeamProcessStart(pid_t pid) {
  struct proc_bsdinfo info = {};
  if (proc_pidinfo(pid, PROC_PIDTBSDINFO, 0, &info, sizeof info) != sizeof info || info.pbi_pid != (uint32_t)pid
    || info.pbi_start_tvusec >= 1000000 || info.pbi_start_tvsec > 9007199254740991ULL / 1000000) return nil;
  uint64_t start = info.pbi_start_tvsec * 1000000 + info.pbi_start_tvusec;
  return start > 0 && start <= 9007199254740991ULL ? @(start) : nil;
}
static NSDictionary *TockTeamSelectionTarget(NSRunningApplication *app) {
  if (!app || app.processIdentifier <= 0) return nil;
  NSNumber *startedAt = TockTeamProcessStart(app.processIdentifier);
  NSString *path = app.bundleURL.isFileURL ? app.bundleURL.path : nil, *bundleId = app.bundleIdentifier;
  if (!startedAt || !TockTeamProcessPath(path) || ![path hasSuffix:@".app"] || !TockTeamProcessText(bundleId, 256) || app.isTerminated
    || ![startedAt isEqual:TockTeamProcessStart(app.processIdentifier)]) return nil;
  return @{@"pid": @(app.processIdentifier), @"startedAt": startedAt, @"bundleId": bundleId, @"path": path};
}
static BOOL TockTeamValidSelectionTarget(id value) {
  if (![value isKindOfClass:NSDictionary.class] || !TockTeamProcessKeys(value, @[@"pid", @"startedAt", @"bundleId", @"path"])) return NO;
  id startedAt = value[@"startedAt"];
  return TockTeamProcessID(value[@"pid"]) && [startedAt isKindOfClass:NSNumber.class] && CFGetTypeID((__bridge CFTypeRef)startedAt) != CFBooleanGetTypeID()
    && [startedAt doubleValue] >= 1 && [startedAt doubleValue] <= 9007199254740991.0 && [startedAt doubleValue] == [startedAt unsignedLongLongValue]
    && TockTeamProcessText(value[@"bundleId"], 256) && TockTeamProcessPath(value[@"path"]) && [value[@"path"] hasSuffix:@".app"];
}
static BOOL TockTeamCurrentSelectionTarget(NSDictionary *target) {
  // AppKit properties may be cached after exit. The kernel incarnation is required on every check.
  if (![target[@"startedAt"] isEqual:TockTeamProcessStart([target[@"pid"] intValue])]) return NO;
  NSDictionary *current = TockTeamSelectionTarget([NSRunningApplication runningApplicationWithProcessIdentifier:[target[@"pid"] intValue]]);
  return current && [target isEqualToDictionary:current];
}
