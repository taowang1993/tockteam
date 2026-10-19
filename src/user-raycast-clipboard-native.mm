#define NAPI_VERSION 8
#include <node_api.h>
#include "user-raycast-clipboard-preparation.h"
#include "user-raycast-paste-native.h"
#include <sys/resource.h>
#include <algorithm>

static napi_value failure(napi_env env, const char *message) { napi_throw_error(env, nullptr, message); return nullptr; }
static napi_value prepare(napi_env env, napi_callback_info info) { return UserRaycastClipboardPreparation::prepare(env, info, UserRaycastClipboard::prepareReference); }
static bool ImageProcessLimited = false;
static bool plainNode(napi_env env) {
  napi_value global, process, type; napi_valuetype kind;
  return NSThread.isMainThread && !NSApp && napi_get_global(env, &global) == napi_ok
    && napi_get_named_property(env, global, "process", &process) == napi_ok
    && napi_get_named_property(env, process, "type", &type) == napi_ok && napi_typeof(env, type, &kind) == napi_ok && kind == napi_undefined;
}
static napi_value limitPreparationProcess(napi_env env, napi_callback_info) {
  if (!plainNode(env)) return failure(env, "Clipboard image preparation requires a separate Node process");
  struct rlimit cpu, core;
  if (getrlimit(RLIMIT_CPU, &cpu) || getrlimit(RLIMIT_CORE, &core)) return failure(env, "Clipboard image process limits are unavailable");
  cpu.rlim_cur = std::min(cpu.rlim_cur, static_cast<rlim_t>(2)); cpu.rlim_max = std::min(cpu.rlim_max, static_cast<rlim_t>(3));
  core.rlim_cur = 0; core.rlim_max = 0;
  if (setrlimit(RLIMIT_CORE, &core) || setrlimit(RLIMIT_CPU, &cpu)) return failure(env, "Clipboard image process limits are unavailable");
  ImageProcessLimited = true;
  napi_value result; return napi_get_undefined(env, &result) == napi_ok ? result : nullptr;
}
static napi_value prepareImage(napi_env env, napi_callback_info info) {
  if (!ImageProcessLimited || !plainNode(env)) return failure(env, "Clipboard image preparation requires a limited Node process");
  return UserRaycastClipboardPreparation::prepare(env, info);
}
static napi_value takePreparedImage(napi_env env, napi_callback_info info) {
  @autoreleasepool {
    auto receipt = UserRaycastClipboardPreparation::handle(env, info);
    if (!receipt) return nullptr;
    @try {
      BOOL clear = NO;
      NSDictionary *values = UserRaycastClipboardPreparation::take(env, info, &clear);
      if (!values) return nullptr;
      NSData *image = values[NSPasteboardTypeTIFF]; napi_value result;
      if (!image) return napi_get_undefined(env, &result) == napi_ok ? result : nullptr;
      if (image.length > UserRaycastClipboard::ImageOutputBytes || napi_create_buffer_copy(env, image.length, image.bytes, nullptr, &result) != napi_ok)
        return failure(env, "Clipboard image preparation is unavailable");
      return result;
    } @catch (NSException *) { return failure(env, "Clipboard image preparation was not accepted"); }
    @finally { receipt->discard(); }
  }
}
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
    || napi_set_named_property(env, exports, "discard", discard) != napi_ok || napi_create_int32(env, 3, &version) != napi_ok
    || napi_set_named_property(env, exports, "abiVersion", version) != napi_ok) return nullptr;
  struct Operation { const char *name; napi_callback callback; };
  for (const Operation &entry : {Operation{"limitPreparationProcess", limitPreparationProcess}, {"prepareImage", prepareImage},
    {"takePreparedImage", takePreparedImage}, {"attachPreparedImage", UserRaycastClipboardPreparation::attachPreparedImage}}) {
    napi_value function;
    if (napi_create_function(env, entry.name, NAPI_AUTO_LENGTH, entry.callback, nullptr, &function) != napi_ok
      || napi_set_named_property(env, exports, entry.name, function) != napi_ok) return nullptr;
  }
  return UserRaycastPaste::install(env, exports) ? exports : nullptr;
}
