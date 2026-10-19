#define NAPI_VERSION 8
#include <node_api.h>
#include "user-raycast-clipboard-content.h"
#include <string>

using UserRaycastClipboard::WireBytes;
static napi_value failure(napi_env env, const char *message) { napi_throw_error(env, nullptr, message); return nullptr; }
static napi_value write(napi_env env, napi_callback_info info) {
  @autoreleasepool { @try {
    // Requiring the module never creates an application or accesses any pasteboard.
    if (!NSThread.isMainThread || !NSApp) return failure(env, "Clipboard writes require an existing Desktop application");
    size_t count = 2, size = 0; napi_value args[2]; napi_valuetype type;
    if (napi_get_cb_info(env, info, &count, args, nullptr, nullptr) != napi_ok || count != 1
      || napi_typeof(env, args[0], &type) != napi_ok || type != napi_string
      || napi_get_value_string_utf8(env, args[0], nullptr, 0, &size) != napi_ok || size > WireBytes) return failure(env, "Invalid Clipboard write request");
    std::string bytes(size + 1, '\0');
    if (napi_get_value_string_utf8(env, args[0], bytes.data(), bytes.size(), &size) != napi_ok) return failure(env, "Invalid Clipboard write request");
    NSString *wire = [[NSString alloc] initWithBytes:bytes.data() length:size encoding:NSUTF8StringEncoding];
    BOOL clear = NO;
    NSDictionary<NSString *, NSData *> *values = UserRaycastClipboard::prepare(wire, &clear);
    if (!values) return failure(env, "Invalid Clipboard write request");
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
  } @catch (NSException *) { return failure(env, "Clipboard write was not accepted"); } }
}
NAPI_MODULE_INIT() {
  napi_value operation, version;
  if (napi_create_function(env, "write", NAPI_AUTO_LENGTH, write, nullptr, &operation) != napi_ok
    || napi_set_named_property(env, exports, "write", operation) != napi_ok || napi_create_int32(env, 1, &version) != napi_ok
    || napi_set_named_property(env, exports, "abiVersion", version) != napi_ok) return nullptr;
  return exports;
}
