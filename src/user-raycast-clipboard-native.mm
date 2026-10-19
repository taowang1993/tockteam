#define NAPI_VERSION 8
#include <node_api.h>
#import <AppKit/AppKit.h>
#include <string>

static const size_t WireBytes = 131072;
static napi_value failure(napi_env env, const char *message) { napi_throw_error(env, nullptr, message); return nullptr; }
static BOOL exact(id value, NSArray<NSString *> *keys) {
  return [value isKindOfClass:NSDictionary.class] && [[NSSet setWithArray:[value allKeys]] isEqualToSet:[NSSet setWithArray:keys]];
}
static BOOL text(id value, NSUInteger limit) {
  if (![value isKindOfClass:NSString.class]) return NO;
  NSData *bytes = [value dataUsingEncoding:NSUTF8StringEncoding allowLossyConversion:NO];
  return bytes && bytes.length <= limit;
}
static NSDictionary *decode(NSString *wire) {
  NSData *bytes = [wire dataUsingEncoding:NSUTF8StringEncoding allowLossyConversion:NO];
  if (!bytes || bytes.length > WireBytes) return nil;
  id value = [NSJSONSerialization JSONObjectWithData:bytes options:0 error:NULL];
  if (exact(value, @[@"kind"]) && [value[@"kind"] isEqual:@"clear"]) return value;
  if (!exact(value, @[@"kind", @"content", @"concealed"]) || ![value[@"kind"] isEqual:@"copy"]
    || ![value[@"concealed"] isKindOfClass:NSNumber.class] || CFGetTypeID((__bridge CFTypeRef)value[@"concealed"]) != CFBooleanGetTypeID()) return nil;
  id content = value[@"content"];
  if (![content isKindOfClass:NSDictionary.class] || ![content count] || [content count] > 2) return nil;
  for (NSString *key in content) if (![@[@"text", @"html", @"file"] containsObject:key] || !text(content[key], WireBytes)) return nil;
  NSString *file = content[@"file"];
  if (file && ([content count] != 1 || ![file hasPrefix:@"/"] || !text(file, 4096)
    || [file rangeOfString:[NSString stringWithFormat:@"%C", (unichar)0]].location != NSNotFound)) return nil;
  return value;
}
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
    NSDictionary *request = decode(wire);
    if (!request) return failure(env, "Invalid Clipboard write request");
    NSPasteboardItem *item = nil;
    if ([request[@"kind"] isEqual:@"copy"]) {
      item = [NSPasteboardItem new];
      NSDictionary *content = request[@"content"];
      if (content[@"text"] && ![item setString:content[@"text"] forType:NSPasteboardTypeString]) return failure(env, "Clipboard content was not accepted");
      // HTML stays inert bytes. Do not parse it or load any referenced resources.
      if (content[@"html"] && ![item setString:content[@"html"] forType:NSPasteboardTypeHTML]) return failure(env, "Clipboard content was not accepted");
      if (content[@"file"]) {
        NSURL *url = [NSURL fileURLWithPath:content[@"file"]];
        if (!url || ![item setString:url.absoluteString forType:NSPasteboardTypeFileURL]
          || ![item setString:[content[@"file"] lastPathComponent] forType:NSPasteboardTypeString]) return failure(env, "Clipboard file was not accepted");
      }
      if ([request[@"concealed"] boolValue]
        && ![item setData:[NSData data] forType:@"org.nspasteboard.ConcealedType"]) return failure(env, "Clipboard privacy marker was not accepted");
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
