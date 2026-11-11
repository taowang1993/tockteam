// Verification only: observe AppKit objects in this one disposable Electron process.
#define NAPI_VERSION 8
#include <node_api.h>
#import <AppKit/AppKit.h>
#import <objc/runtime.h>
#include <algorithm>
#include <cmath>
#include <cstring>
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
static napi_value sampleFinderArtwork(napi_env env, napi_callback_info info) {
  @autoreleasepool {
    if(!admitted(env))return nullptr;
    if(!originalAdd)return failure(env,"Native observer is not installed");
    size_t count=1; napi_value argument; char appearanceName[8]={0}; size_t length=0;
    if(napi_get_cb_info(env,info,&count,&argument,nullptr,nullptr)!=napi_ok||count!=1
      ||napi_get_value_string_utf8(env,argument,appearanceName,sizeof(appearanceName),&length)!=napi_ok
      ||length!=strlen(appearanceName)||(strcmp(appearanceName,"dark")!=0&&strcmp(appearanceName,"light")!=0))
      return failure(env,"Expected Finder artwork appearance dark or light");

    NSString *appearanceText=[NSString stringWithUTF8String:appearanceName];
    NSMutableArray<NSDictionary *> *active=[NSMutableArray array];
    for(NSDictionary *record in records)if(![record[@"removed"] boolValue])
      [active addObject:record];
    if(active.count>1)return failure(env,"Ambiguous active native status items");
    NSString *appearanceString=appearanceName[0]=='d'?NSAppearanceNameDarkAqua:NSAppearanceNameAqua;
    NSAppearance *appearance=[NSAppearance appearanceNamed:appearanceString];
    if(!appearance)return failure(env,"Requested AppKit appearance is unavailable");
    if(active.count==0)return json(env,@{@"state":@"pending",@"appearance":appearanceText,
      @"itemIdentity":NSNull.null,@"visible":@NO,@"menuAttached":@NO});

    NSStatusItem *status=active[0][@"item"];
    if(![status.button.title isEqualToString:@"Owned Finder Menu"])
      return json(env,@{@"state":@"pending",@"appearance":appearanceText,
        @"itemIdentity":NSNull.null,@"visible":@(status.visible),@"menuAttached":@(status.menu!=nil)});
    NSMenu *menu=status.menu;
    if(!menu||menu.itemArray.count==0)
      return json(env,@{@"state":@"pending",@"appearance":appearanceText,
        @"itemIdentity":NSNull.null,@"visible":@(status.visible),@"menuAttached":@(menu!=nil)});
    if(menu.itemArray.count!=1)return failure(env,"Finder artwork menu must have one exact root row");
    NSMenuItem *item=menu.itemArray[0]; NSDictionary *identity=item.representedObject;
    if(item.separatorItem||![item.title isEqualToString:@"Finder Menu Artwork"]
      ||![identity isKindOfClass:NSDictionary.class]
      ||![identity[@"eventId"] isEqualToString:@"action-0"])
      return failure(env,"Finder artwork menu row identity is ambiguous");
    NSDictionary *itemIdentity=@{@"statusTitle":status.button.title,@"title":item.title,
      @"eventId":identity[@"eventId"],@"generation":identity[@"generation"]?:NSNull.null,
      @"rowIdentity":identity[@"rowIdentity"]?:NSNull.null};
    NSDictionary *state=@{@"appearance":appearanceText,@"itemIdentity":itemIdentity,
      @"visible":@(status.visible),@"menuAttached":@YES};
    NSImage *image=item.image;
    if(!image){NSMutableDictionary *result=[state mutableCopy];result[@"state"]=@"no-image";result[@"template"]=@NO;return json(env,result);}
    if(!NSEqualSizes(image.size,NSMakeSize(16,16)))
      return failure(env,"Finder artwork NSMenuItem image must be 16 points");

    NSBitmapImageRep *bitmap=[[NSBitmapImageRep alloc] initWithBitmapDataPlanes:NULL
      pixelsWide:32 pixelsHigh:32 bitsPerSample:8 samplesPerPixel:4 hasAlpha:YES isPlanar:NO
      colorSpaceName:NSCalibratedRGBColorSpace bytesPerRow:0 bitsPerPixel:0];
    bitmap=[bitmap bitmapImageRepByRetaggingWithColorSpace:NSColorSpace.sRGBColorSpace];
    NSGraphicsContext *context=bitmap?[NSGraphicsContext graphicsContextWithBitmapImageRep:bitmap]:nil;
    if(!bitmap||!context||!bitmap.bitmapData)return failure(env,"Finder artwork bitmap could not be allocated");
    bitmap.size=NSMakeSize(16,16);context.imageInterpolation=NSImageInterpolationHigh;
    __block BOOL drawn=NO,drawFailed=NO;
    [appearance performAsCurrentDrawingAppearance:^{
      [NSGraphicsContext saveGraphicsState];
      @try {
        NSGraphicsContext.currentContext=context;
        [NSColor.clearColor setFill];NSRectFillUsingOperation(NSMakeRect(0,0,16,16),NSCompositingOperationCopy);
        [image drawInRect:NSMakeRect(0,0,16,16) fromRect:NSZeroRect
          operation:NSCompositingOperationSourceOver fraction:1 respectFlipped:NO hints:nil];
        drawn=YES;
      } @catch(NSException *exception) {
        (void)exception;
        drawFailed=YES;
      } @finally {[NSGraphicsContext restoreGraphicsState];}
    }];
    if(!drawn||drawFailed)return failure(env,"Finder artwork NSMenuItem image could not be drawn");
    NSMutableData *rgba=[NSMutableData dataWithLength:32*32*4];
    unsigned char *destination=(unsigned char *)rgba.mutableBytes;
    for(NSUInteger row=0;row<32;row++)for(NSUInteger column=0;column<32;column++){
      NSColor *color=[[bitmap colorAtX:(NSInteger)column y:(NSInteger)row] colorUsingColorSpace:NSColorSpace.sRGBColorSpace];
      if(!color)return failure(env,"Finder artwork bitmap color conversion failed");
      CGFloat red=0,green=0,blue=0,alpha=0;
      [color getRed:&red green:&green blue:&blue alpha:&alpha];
      NSUInteger offset=(row*32+column)*4;
      destination[offset]=(unsigned char)std::lrint(std::max(0.0,std::min(1.0,(double)red))*255.0);
      destination[offset+1]=(unsigned char)std::lrint(std::max(0.0,std::min(1.0,(double)green))*255.0);
      destination[offset+2]=(unsigned char)std::lrint(std::max(0.0,std::min(1.0,(double)blue))*255.0);
      destination[offset+3]=(unsigned char)std::lrint(std::max(0.0,std::min(1.0,(double)alpha))*255.0);
    }
    NSString *encoded=[rgba base64EncodedStringWithOptions:0];
    if(encoded.length>8192)return failure(env,"Finder artwork bitmap exceeded its bound");
    NSMutableDictionary *result=[state mutableCopy];
    [result addEntriesFromDictionary:@{@"state":@"sampled",@"width":@32,@"height":@32,
      @"scale":@2,@"pointSize":@[@16,@16],@"colorSpace":@"sRGB",
      @"samplesPerPixel":@4,@"bitsPerSample":@8,@"channelOrder":@"RGBA",
      @"rowOrder":@"NSBitmapImageRep.colorAtX:y-forward",
      @"template":@(image.isTemplate),@"rgbaBase64":encoded}];
    return json(env,result);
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
NAPI_MODULE_INIT(){napi_property_descriptor methods[]={{"install",nullptr,install,nullptr,nullptr,nullptr,napi_default,nullptr},{"inspect",nullptr,inspect,nullptr,nullptr,nullptr,napi_default,nullptr},{"sampleFinderArtwork",nullptr,sampleFinderArtwork,nullptr,nullptr,nullptr,napi_default,nullptr},{"key",nullptr,key,nullptr,nullptr,nullptr,napi_default,nullptr},{"restore",nullptr,restore,nullptr,nullptr,nullptr,napi_default,nullptr}};if(napi_define_properties(env,exports,5,methods)!=napi_ok)return nullptr;return exports;}
