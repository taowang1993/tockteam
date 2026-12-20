#pragma once
#import <ApplicationServices/ApplicationServices.h>
#import <CoreServices/CoreServices.h>
#include "user-raycast-process-target.h"
#include "user-raycast-paste-dispatch.h"

namespace UserRaycastPaste {
static std::atomic<unsigned> Outstanding{0};
static const napi_type_tag Tag = { 0x6b7a9e030248ac21ULL, 0x93ab7ed60541f408ULL };
static napi_value failure(napi_env env, const char *message) { napi_throw_error(env, nullptr, message); return nullptr; }
struct Target {
  napi_env owner;
  const void *origin = &Outstanding;
  NSDictionary *identity;
  NSRunningApplication *app;
  ProcessSerialNumber serial = {};
  CGEventRef down = nullptr, up = nullptr;
  NSTimeInterval deadline;
  bool counted = true, used = false;
  explicit Target(napi_env env) : owner(env) {}
  void discard() {
    identity = nil; app = nil; used = true;
    if (down) { CFRelease(down); down = nullptr; } if (up) { CFRelease(up); up = nullptr; }
    if (counted) { counted = false; --Outstanding; }
  }
  ~Target() { discard(); }
};
static void finalize(napi_env, void *data, void *) { delete static_cast<Target *>(data); }
static bool main() { return NSThread.isMainThread && NSApp; }
static bool permitted() { return AXIsProcessTrusted() && CGPreflightPostEventAccess(); }
static bool live(Target *target) {
  return target && !target->used && target->identity && target->app && target->down && target->up && main()
    && NSProcessInfo.processInfo.systemUptime < target->deadline && !target->app.isTerminated
    && TockTeamCurrentSelectionTarget(target->identity);
}
static bool ready(Target *target) { return live(target) && permitted() && NSWorkspace.sharedWorkspace.frontmostApplication.processIdentifier == target->app.processIdentifier; }
static Target *handle(napi_env env, napi_value value) {
  napi_valuetype type; bool tagged = false; void *pointer = nullptr;
  if (napi_typeof(env, value, &type) != napi_ok || type != napi_external
    || napi_check_object_type_tag(env, value, &Tag, &tagged) != napi_ok || !tagged
    || napi_get_value_external(env, value, &pointer) != napi_ok || !pointer) { failure(env, "Invalid Paste target"); return nullptr; }
  Target *target = static_cast<Target *>(pointer);
  if (target->owner != env || target->origin != &Outstanding) { failure(env, "Invalid Paste owner"); return nullptr; }
  return target;
}
static napi_value boolean(napi_env env, bool value) { napi_value result; return napi_get_boolean(env, value, &result) == napi_ok ? result : nullptr; }
// Probe the same rights as prepare() without a target, clipboard item or keyboard event.
static napi_value hasAccess(napi_env env, napi_callback_info) {
  if (!main()) return failure(env, "Paste requires an existing Desktop application");
  return boolean(env, permitted());
}
static napi_value prepare(napi_env env, napi_callback_info info) {
  @autoreleasepool { @try {
    // Requiring this module, workers and plain Node cannot inspect permission or activate any app.
    if (!main()) return failure(env, "Paste requires an existing Desktop application");
    size_t count = 2, size = 0; napi_value args[2]; napi_valuetype type;
    if (napi_get_cb_info(env, info, &count, args, nullptr, nullptr) != napi_ok || count != 1
      || napi_typeof(env, args[0], &type) != napi_ok || type != napi_string
      || napi_get_value_string_utf8(env, args[0], nullptr, 0, &size) != napi_ok || size > 8192) return failure(env, "Invalid Paste target");
    std::string bytes(size + 1, '\0');
    if (napi_get_value_string_utf8(env, args[0], bytes.data(), bytes.size(), &size) != napi_ok) return failure(env, "Invalid Paste target");
    NSData *data = [NSData dataWithBytes:bytes.data() length:size];
    id identity = [NSJSONSerialization JSONObjectWithData:data options:0 error:NULL];
    if (!TockTeamValidSelectionTarget(identity) || [identity[@"pid"] intValue] == getpid() || !TockTeamCurrentSelectionTarget(identity)) return failure(env, "The captured Paste target is unavailable");
    if (!permitted()) return failure(env, "macOS Accessibility permission is required for Paste");
    unsigned before = Outstanding.fetch_add(1); if (before >= 8) { --Outstanding; return failure(env, "Paste is busy"); }
    auto target = std::unique_ptr<Target>(new (std::nothrow) Target(env));
    if (!target) { --Outstanding; return failure(env, "Paste is unavailable"); }
    target->identity = [identity copy]; target->deadline = NSProcessInfo.processInfo.systemUptime + 5;
    target->app = [NSRunningApplication runningApplicationWithProcessIdentifier:[identity[@"pid"] intValue]];
    if (!target->app || target->app.processIdentifier != [identity[@"pid"] intValue] || target->app.isTerminated) return failure(env, "The captured Paste target is unavailable");
    // Keep a launch-specific address even if the numeric PID is reused after our last kernel check.
#pragma clang diagnostic push
#pragma clang diagnostic ignored "-Wdeprecated-declarations"
    OSStatus status = GetProcessForPID(target->app.processIdentifier, &target->serial);
#pragma clang diagnostic pop
    if (status != noErr || (!target->serial.highLongOfPSN && !target->serial.lowLongOfPSN) || !TockTeamCurrentSelectionTarget(identity)) return failure(env, "The captured Paste target is unavailable");
    CGEventSourceRef source = CGEventSourceCreate(kCGEventSourceStatePrivate);
    if (!source) return failure(env, "Paste input is unavailable");
    target->down = CGEventCreateKeyboardEvent(source, 9 /* ANSI V */, true);
    target->up = CGEventCreateKeyboardEvent(source, 9 /* ANSI V */, false); CFRelease(source);
    if (!target->down || !target->up) return failure(env, "Paste input is unavailable");
    for (CGEventRef event : {target->down, target->up}) { CGEventSetFlags(event, kCGEventFlagMaskCommand); CGEventSetIntegerValueField(event, kCGKeyboardEventAutorepeat, 0); }
    napi_value result;
    if (napi_create_external(env, target.get(), finalize, nullptr, &result) != napi_ok) return failure(env, "Paste is unavailable");
    Target *owned = target.release();
    if (napi_type_tag_object(env, result, &Tag) != napi_ok) { owned->discard(); return failure(env, "Paste is unavailable"); }
    return result;
  } @catch (NSException *) { return failure(env, "Paste is unavailable"); } }
}
static napi_value operation(napi_env env, napi_callback_info info, int kind) {
  @autoreleasepool { @try {
    size_t count = 2; napi_value args[2];
    if (napi_get_cb_info(env, info, &count, args, nullptr, nullptr) != napi_ok || count != 1) return failure(env, "Invalid Paste operation");
    Target *target = handle(env, args[0]); if (!target) return nullptr;
    if (kind == 0) { target->discard(); napi_value result; return napi_get_undefined(env, &result) == napi_ok ? result : nullptr; }
    if (kind == 1) return boolean(env, ready(target));
    if (!live(target) || !permitted()) return boolean(env, false);
    pid_t front = NSWorkspace.sharedWorkspace.frontmostApplication.processIdentifier;
    // Do not steal focus from a third application the user selected during preparation.
    if (front != getpid() && front != target->app.processIdentifier) return boolean(env, false);
#pragma clang diagnostic push
#pragma clang diagnostic ignored "-Wdeprecated-declarations"
    return boolean(env, [target->app activateWithOptions:NSApplicationActivateIgnoringOtherApps]);
#pragma clang diagnostic pop
  } @catch (NSException *) { return failure(env, "Paste is unavailable"); } }
}
static napi_value discard(napi_env env, napi_callback_info info) { return operation(env, info, 0); }
static napi_value isReady(napi_env env, napi_callback_info info) { return operation(env, info, 1); }
static napi_value activate(napi_env env, napi_callback_info info) { return operation(env, info, 2); }
static bool call(napi_env env, napi_value callback) {
  napi_value receiver, result; bool accepted = false;
  return napi_get_undefined(env, &receiver) == napi_ok && napi_call_function(env, receiver, callback, 0, nullptr, &result) == napi_ok
    && napi_get_value_bool(env, result, &accepted) == napi_ok && accepted;
}
static napi_value commit(napi_env env, napi_callback_info info) {
  @autoreleasepool { @try {
    size_t count = 4; napi_value args[4]; napi_valuetype currentType, writeType;
    if (napi_get_cb_info(env, info, &count, args, nullptr, nullptr) != napi_ok || count != 3
      || napi_typeof(env, args[1], &currentType) != napi_ok || currentType != napi_function
      || napi_typeof(env, args[2], &writeType) != napi_ok || writeType != napi_function) return failure(env, "Invalid Paste operation");
    Target *target = handle(env, args[0]); if (!target) return nullptr;
    napi_value currentCallback = args[1], writeCallback = args[2];
    BOOL accepted = TockTeamDispatchPaste(^BOOL { return call(env, currentCallback); }, ^BOOL { return ready(target); }, ^BOOL { return call(env, writeCallback); }, ^{
      target->used = true;
      CGEventPostToPSN(&target->serial, target->down);
    }, ^{ CGEventPostToPSN(&target->serial, target->up); });
    bool pending = false; if (napi_is_exception_pending(env, &pending) != napi_ok || pending) return nullptr;
    return boolean(env, accepted);
  } @catch (NSException *) { return failure(env, "Paste was not accepted"); } }
}
static bool install(napi_env env, napi_value exports) {
  struct Entry { const char *name; napi_callback callback; };
  for (const Entry &entry : {Entry{"hasPasteAccess", hasAccess}, Entry{"preparePasteTarget", prepare}, Entry{"activatePasteTarget", activate}, Entry{"pasteTargetReady", isReady}, Entry{"commitPaste", commit}, Entry{"discardPasteTarget", discard}}) {
    napi_value function; if (napi_create_function(env, entry.name, NAPI_AUTO_LENGTH, entry.callback, nullptr, &function) != napi_ok || napi_set_named_property(env, exports, entry.name, function) != napi_ok) return false;
  }
  napi_value version; return napi_create_int32(env, 1, &version) == napi_ok && napi_set_named_property(env, exports, "pasteAbiVersion", version) == napi_ok;
}
}
