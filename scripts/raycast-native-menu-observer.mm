// Verification only: observe AppKit objects in this one disposable Electron process.
#define NAPI_VERSION 8
#include <node_api.h>
#import <AppKit/AppKit.h>
#import <objc/runtime.h>
#include <algorithm>
#include <iterator>

static NSMutableArray<NSMutableDictionary *> *records;
static NSStatusItem *(*originalAdd)(id, SEL, CGFloat);
static void (*originalRemove)(id, SEL, NSStatusItem *);
static Method addMethod, removeMethod;
static NSStatusItem *observeAdd(id self, SEL command, CGFloat length) {
  NSStatusItem *item = originalAdd(self, command, length);
  if (item && records.count < 8) [records addObject:[@{@"item":item, @"removed":@NO} mutableCopy]];
  return item;
}
static void observeRemove(id self, SEL command, NSStatusItem *item) {
  for (NSMutableDictionary *record in records) if (record[@"item"] == item) record[@"removed"] = @YES;
  originalRemove(self, command, item);
}
static napi_value failure(napi_env env, const char *text) { napi_throw_error(env, nullptr, text); return nullptr; }
static bool admitted(napi_env env) {
  if (NSThread.isMainThread && NSApp) return true;
  failure(env, "Verification requires the owned Electron Main thread"); return false;
}
static napi_value json(napi_env env, id object) {
  NSData *bytes = [NSJSONSerialization dataWithJSONObject:object options:0 error:NULL];
  if (!bytes || bytes.length > 131072) return failure(env, "Native verification result is invalid");
  napi_value result; napi_create_string_utf8(env, (const char *)bytes.bytes, bytes.length, &result); return result;
}
static NSArray *units(NSString *text) { NSMutableArray *values=[NSMutableArray array];for(NSUInteger i=0;i<text.length;i++)[values addObject:@([text characterAtIndex:i])];return values; }
static NSArray *rect(NSRect value) { return @[@(value.origin.x), @(value.origin.y), @(value.size.width), @(value.size.height)]; }
static NSArray *rows(NSMenu *menu, NSUInteger depth=0) {
  NSMutableArray *values=[NSMutableArray array];if(depth>8)return values;
  for(NSMenuItem *item in menu.itemArray) [values addObject:@{@"title":item.title?:@"",@"tooltip":item.toolTip?:@"",@"enabled":@(item.enabled),@"alternate":@(item.alternate),@"separator":@(item.separatorItem),@"keyUnits":units(item.keyEquivalent),@"modifiers":@(item.keyEquivalentModifierMask),@"targetPresent":@(item.target!=nil),@"actionPresent":@(item.action!=NULL),@"imagePresent":@(item.image!=nil),@"children":rows(item.submenu,depth+1)}];
  return values;
}
static napi_value install(napi_env env, napi_callback_info) {
  @autoreleasepool {
    if(!admitted(env))return nullptr;if(originalAdd)return failure(env,"Native observer is already installed");
    records=[NSMutableArray array];Class type=object_getClass(NSStatusBar.systemStatusBar);
    addMethod=class_getInstanceMethod(type,@selector(statusItemWithLength:));removeMethod=class_getInstanceMethod(type,@selector(removeStatusItem:));
    if(!addMethod||!removeMethod)return failure(env,"AppKit status item methods are unavailable");
    originalAdd=reinterpret_cast<decltype(originalAdd)>(method_setImplementation(addMethod,reinterpret_cast<IMP>(observeAdd)));
    originalRemove=reinterpret_cast<decltype(originalRemove)>(method_setImplementation(removeMethod,reinterpret_cast<IMP>(observeRemove)));
    return json(env,@{@"installed":@YES,@"scope":@"Current owned process only; no global event posting or accessibility access"});
  }
}
static napi_value inspect(napi_env env, napi_callback_info) {
  @autoreleasepool {
    if(!admitted(env))return nullptr;if(!originalAdd)return failure(env,"Native observer is not installed");
    NSMutableArray *items=[NSMutableArray array];
    for(NSDictionary *record in records){NSStatusItem *status=record[@"item"];NSWindow *window=status.button.window;NSScreen *screen=window.screen;
      NSRect button=[window convertRectToScreen:[status.button convertRect:status.button.bounds toView:nil]];
      NSMutableDictionary *geometry=[@{@"screenFrame":rect(screen.frame),@"screenVisibleFrame":rect(screen.visibleFrame),@"buttonFrame":rect(button),@"onActiveSpace":@(window.onActiveSpace),@"occlusionVisible":@((window.occlusionState&NSWindowOcclusionStateVisible)!=0)} mutableCopy];
      if(@available(macOS 12.0,*)){NSEdgeInsets inset=screen.safeAreaInsets;geometry[@"safeAreaInsets"]=@[@(inset.top),@(inset.left),@(inset.bottom),@(inset.right)];geometry[@"auxiliaryTopLeftArea"]=rect(screen.auxiliaryTopLeftArea);geometry[@"auxiliaryTopRightArea"]=rect(screen.auxiliaryTopRightArea);}
      [items addObject:@{@"removed":record[@"removed"],@"visible":@(status.visible),@"windowVisible":@(window.isVisible),@"title":status.button.title?:@"",@"tooltip":status.button.toolTip?:@"",@"length":@(status.length),@"imagePresent":@(status.button.image!=nil),@"menuAttached":@(status.menu!=nil),@"autoenablesItems":@(status.menu.autoenablesItems),@"frame":rect(window.frame),@"geometry":geometry,@"displayId":screen.deviceDescription[@"NSScreenNumber"]?:@0,@"rows":rows(status.menu)}];
    }
    return json(env,@{@"records":items});
  }
}
static napi_value key(napi_env env, napi_callback_info info) {
  @autoreleasepool {
    if(!admitted(env))return nullptr;if(records.count!=1)return failure(env,"Expected one owned menu");
    size_t count=2;napi_value args[2];uint32_t code=0,flags=0;
    if(napi_get_cb_info(env,info,&count,args,nullptr,nullptr)!=napi_ok||count!=2||napi_get_value_uint32(env,args[0],&code)!=napi_ok||napi_get_value_uint32(env,args[1],&flags)!=napi_ok||flags>15)return failure(env,"Invalid local key");
    const uint32_t keys[]={40,36,51,117,48,53,115,119,116,121,123,124,125,126};
    if(std::find(std::begin(keys),std::end(keys),code)==std::end(keys))return failure(env,"Local key is outside the proof fixture");
    CGEventSourceRef source=CGEventSourceCreate(kCGEventSourceStatePrivate);CGEventRef raw=CGEventCreateKeyboardEvent(source,(CGKeyCode)code,true);if(source)CFRelease(source);
    if(!raw)return failure(env,"Local keyboard event could not be constructed");
    CGEventFlags modifiers=(flags&1?kCGEventFlagMaskCommand:0)|(flags&2?kCGEventFlagMaskControl:0)|(flags&4?kCGEventFlagMaskAlternate:0)|(flags&8?kCGEventFlagMaskShift:0);
    CGEventSetFlags(raw,modifiers);NSEvent *event=[NSEvent eventWithCGEvent:raw];CFRelease(raw);
    if(!event)return failure(env,"Local AppKit event is unavailable");
    NSStatusItem *status=records[0][@"item"];BOOL handled=[status.menu performKeyEquivalent:event];
    return json(env,@{@"handled":@(handled),@"keyCode":@(code),@"characters":units(event.characters),@"charactersIgnoringModifiers":units(event.charactersIgnoringModifiers),@"modifiers":@(event.modifierFlags),@"postedGlobally":@NO});
  }
}
static napi_value restore(napi_env env, napi_callback_info) {
  @autoreleasepool {
    if(!admitted(env))return nullptr;if(!originalAdd)return failure(env,"Native observer is not installed");
    for(NSDictionary *record in records)if(![record[@"removed"] boolValue])return failure(env,"A native test menu remains open");
    method_setImplementation(addMethod,reinterpret_cast<IMP>(originalAdd));method_setImplementation(removeMethod,reinterpret_cast<IMP>(originalRemove));originalAdd=nullptr;originalRemove=nullptr;
    NSUInteger count=records.count;records=nil;return json(env,@{@"restored":@YES,@"removed":@(count)});
  }
}
NAPI_MODULE_INIT(){napi_property_descriptor methods[]={{"install",nullptr,install,nullptr,nullptr,nullptr,napi_default,nullptr},{"inspect",nullptr,inspect,nullptr,nullptr,nullptr,napi_default,nullptr},{"key",nullptr,key,nullptr,nullptr,nullptr,napi_default,nullptr},{"restore",nullptr,restore,nullptr,nullptr,nullptr,napi_default,nullptr}};if(napi_define_properties(env,exports,4,methods)!=napi_ok)return nullptr;return exports;}
