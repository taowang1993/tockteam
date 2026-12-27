// Exercise the production delegate and its actual Node callback queue without a status item.
#define NAPI_VERSION 8
#include <node_api.h>
#pragma push_macro("NAPI_MODULE_INIT")
#undef NAPI_MODULE_INIT
#define NAPI_MODULE_INIT() [[maybe_unused]] static napi_value productionInit(napi_env env, napi_value exports)
#include "user-raycast-menu-native.mm"
#pragma pop_macro("NAPI_MODULE_INIT")

@interface TrackingSlot : NSObject
@property(nonatomic, strong) NSObject *menu;
@end
@implementation TrackingSlot
@end

static napi_value simulate(napi_env env, napi_callback_info info) {
  @autoreleasepool {
    size_t count = 3;
    napi_value args[3], name, result;
    uint32_t cycles;
    bool retire;
    napi_threadsafe_function channel;
    if (NSApp || !NSThread.isMainThread ||
        napi_get_cb_info(env, info, &count, args, nullptr, nullptr) != napi_ok || count != 3 ||
        napi_get_value_uint32(env, args[1], &cycles) != napi_ok || cycles > 1024 ||
        napi_get_value_bool(env, args[2], &retire) != napi_ok ||
        napi_get_undefined(env, &result) != napi_ok ||
        napi_create_string_utf8(env, "Windowless menu", NAPI_AUTO_LENGTH, &name) != napi_ok ||
        napi_create_threadsafe_function(env, args[0], nullptr, name, 1, 1, nullptr, nullptr, nullptr, deliverTracking, &channel) != napi_ok)
      return error(env, "Unable to create windowless menu fixture");
    TockTeamExtensionMenu *owner = [TockTeamExtensionMenu new];
    TrackingSlot *slot = [TrackingSlot new];
    slot.menu = [NSObject new];  // Only the menu's identity matters to the delegate.
    owner.status = (NSStatusItem *)(id)slot;
    owner.trackingDispatch = channel;
    for (uint32_t i = 0; i < cycles; ++i) {
      [owner menuWillOpen:owner.status.menu];
      [owner menuDidClose:owner.status.menu];
    }
    owner.status = nil;
    if (retire) [owner close];
    else {
      owner.trackingDispatch = nullptr;
      napi_release_threadsafe_function(channel, napi_tsfn_release);
    }
    return result;
  }
}

NAPI_MODULE_INIT() {
  (void)exports;
  napi_value fn;
  if (napi_create_function(env, "simulate", NAPI_AUTO_LENGTH, simulate, nullptr, &fn) != napi_ok)
    return error(env, "Unable to create tracking fixture");
  return fn;
}
