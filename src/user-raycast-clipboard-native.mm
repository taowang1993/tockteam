#define NAPI_VERSION 8
#include <node_api.h>
#include "user-raycast-clipboard-preparation.h"
#include "user-raycast-paste-native.h"

static napi_value failure(napi_env env, const char *message) { napi_throw_error(env, nullptr, message); return nullptr; }
static napi_value prepare(napi_env env, napi_callback_info info) { return UserRaycastClipboardPreparation::prepare(env, info); }
static napi_value write(napi_env env, napi_callback_info info) {
  @autoreleasepool {
    UserRaycastClipboardPreparation::Prepared *receipt = nullptr;
    @try {
    // Requiring the module never creates an application or accesses any pasteboard.
    if (!NSThread.isMainThread || !NSApp) return failure(env, "Clipboard writes require an existing Desktop application");
    receipt = UserRaycastClipboardPreparation::handle(env, info);
    if (!receipt) return nullptr;
    BOOL clear = NO;
    NSDictionary<NSString *, NSData *> *values = UserRaycastClipboardPreparation::take(env, info, &clear);
    if (!values) return nullptr;
    NSPasteboardItem *item = nil;
    if (!clear) {
      item = [NSPasteboardItem new];
      for (NSString *type in values) if (![item setData:values[type] forType:type]) return failure(env, "Clipboard content was not accepted");
    }
    // Prepare every representation and marker before replacing the general pasteboard.
    NSPasteboard *pasteboard = NSPasteboard.generalPasteboard;
    if (!pasteboard) return failure(env, "Clipboard is unavailable");
    NSInteger change = [pasteboard clearContents];
    BOOL accepted = change >= 0 && (item ? [pasteboard writeObjects:@[item]] : pasteboard.changeCount == change && pasteboard.types.count == 0);
    napi_value result; if (napi_get_boolean(env, accepted, &result) != napi_ok) return failure(env, "Clipboard result is unavailable");
    return result;
    } @catch (NSException *) { return failure(env, "Clipboard write was not accepted"); }
    @finally { if (receipt) receipt->discard(); }
  }
}
NAPI_MODULE_INIT() {
  napi_value operation, preparation, discard, version;
  if (napi_create_function(env, "write", NAPI_AUTO_LENGTH, write, nullptr, &operation) != napi_ok
    || napi_set_named_property(env, exports, "write", operation) != napi_ok
    || napi_create_function(env, "prepare", NAPI_AUTO_LENGTH, prepare, nullptr, &preparation) != napi_ok
    || napi_set_named_property(env, exports, "prepare", preparation) != napi_ok
    || napi_create_function(env, "discard", NAPI_AUTO_LENGTH, UserRaycastClipboardPreparation::discard, nullptr, &discard) != napi_ok
    || napi_set_named_property(env, exports, "discard", discard) != napi_ok || napi_create_int32(env, 2, &version) != napi_ok
    || napi_set_named_property(env, exports, "abiVersion", version) != napi_ok) return nullptr;
  return UserRaycastPaste::install(env, exports) ? exports : nullptr;
}
