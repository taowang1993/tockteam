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
static napi_value sampleOwnedArtwork(napi_env env, NSImage *image, NSAppearance *appearance, NSDictionary *state) {
    if(!image){NSMutableDictionary *result=[state mutableCopy];result[@"state"]=@"no-image";result[@"template"]=@NO;return json(env,result);}
    if(!NSEqualSizes(image.size,NSMakeSize(16,16)))
      return failure(env,"Finder artwork NSMenuItem image must be 16 points");

    constexpr size_t pixels=32, channels=4;
    NSMutableData *rgba=[NSMutableData dataWithLength:pixels*pixels*channels];
    CGColorSpaceRef colorSpace=CGColorSpaceCreateWithName(kCGColorSpaceSRGB);
    if(!colorSpace)return failure(env,"Finder artwork sRGB color space is unavailable");
    CGContextRef bitmap=CGBitmapContextCreate(rgba.mutableBytes,pixels,pixels,8,pixels*channels,colorSpace,
      kCGImageAlphaPremultipliedLast|kCGBitmapByteOrder32Big);
    CGColorSpaceRelease(colorSpace);
    if(!bitmap)return failure(env,"Finder artwork bitmap could not be allocated");
    NSGraphicsContext *context=[NSGraphicsContext graphicsContextWithCGContext:bitmap flipped:NO];
    if(!context){CGContextRelease(bitmap);return failure(env,"Finder artwork drawing context is unavailable");}
    __block BOOL drawn=NO,drawFailed=NO;
    [appearance performAsCurrentDrawingAppearance:^{
      [NSGraphicsContext saveGraphicsState];
      @try {
        NSGraphicsContext.currentContext=context;
        context.imageInterpolation=NSImageInterpolationHigh;
        CGContextScaleCTM(bitmap,2,2);
        [image drawInRect:NSMakeRect(0,0,16,16) fromRect:NSZeroRect
          operation:NSCompositingOperationSourceOver fraction:1 respectFlipped:NO hints:nil];
        drawn=YES;
      } @catch(NSException *exception) {
        (void)exception;
        drawFailed=YES;
      } @finally {[NSGraphicsContext restoreGraphicsState];}
    }];
    CGContextRelease(bitmap);
    if(!drawn||drawFailed)return failure(env,"Finder artwork NSMenuItem image could not be drawn");
    unsigned char *destination=(unsigned char *)rgba.mutableBytes;
    // Preserve the context's sRGB components while converting to straight alpha.
    for(size_t offset=0;offset<rgba.length;offset+=channels){
      const unsigned alpha=destination[offset+3];
      if(alpha==0||alpha==255)continue;
      for(size_t channel=0;channel<3;channel++){
        auto &component=destination[offset+channel];
        component=(unsigned char)std::min(255u,(component*255u+alpha/2u)/alpha);
      }
    }
    NSString *encoded=[rgba base64EncodedStringWithOptions:0];
    if(encoded.length>8192)return failure(env,"Finder artwork bitmap exceeded its bound");
    NSMutableDictionary *result=[state mutableCopy];
    [result addEntriesFromDictionary:@{@"state":@"sampled",@"width":@32,@"height":@32,
      @"scale":@2,@"pointSize":@[@16,@16],@"colorSpace":@"sRGB",
      @"samplesPerPixel":@4,@"bitsPerSample":@8,@"channelOrder":@"RGBA",
      @"rowOrder":@"CGBitmapContext.data-forward",
      @"template":@(image.isTemplate),@"rgbaBase64":encoded}];
    return json(env,result);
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
    return sampleOwnedArtwork(env,item.image,appearance,state);
  }
}
static napi_value sampleSVGArtwork(napi_env env, napi_callback_info info) {
  @autoreleasepool {
    if(!admitted(env))return nullptr;
    if(!originalAdd)return failure(env,"Native observer is not installed");
    size_t count=2; napi_value arguments[2]; char appearanceName[8]={0},part[8]={0}; size_t appearanceLength=0,partLength=0;
    if(napi_get_cb_info(env,info,&count,arguments,nullptr,nullptr)!=napi_ok||count!=2
      ||napi_get_value_string_utf8(env,arguments[0],appearanceName,sizeof(appearanceName),&appearanceLength)!=napi_ok
      ||appearanceLength!=strlen(appearanceName)||(strcmp(appearanceName,"light")!=0&&strcmp(appearanceName,"dark")!=0)
      ||napi_get_value_string_utf8(env,arguments[1],part,sizeof(part),&partLength)!=napi_ok
      ||partLength!=strlen(part)||(strcmp(part,"status")!=0&&strcmp(part,"row")!=0))
      return failure(env,"Expected SVG artwork appearance light/dark and part status/row");
    NSMutableArray<NSDictionary *> *active=[NSMutableArray array];
    for(NSDictionary *record in records)if(![record[@"removed"] boolValue])[active addObject:record];
    if(active.count!=1)return failure(env,"Expected one current SVG proof status item");
    NSStatusItem *status=active[0][@"item"]; NSMenu *menu=status.menu;
    if(![status.button.title isEqualToString:@"Owned SVG Menu"]||!menu||menu.itemArray.count!=1)
      return failure(env,"SVG proof status or menu identity is ambiguous");
    NSMenuItem *item=menu.itemArray[0]; NSDictionary *identity=item.representedObject;
    if(item.separatorItem||![item.title isEqualToString:@"SVG Artwork"]||![identity isKindOfClass:NSDictionary.class]
      ||![identity[@"eventId"] isEqualToString:@"action-0"]||![identity[@"generation"] isKindOfClass:NSString.class]
      ||![identity[@"rowIdentity"] isKindOfClass:NSString.class])
      return failure(env,"SVG proof menu row identity is ambiguous");
    NSAppearance *appearance=[NSAppearance appearanceNamed:appearanceName[0]=='d'?NSAppearanceNameDarkAqua:NSAppearanceNameAqua];
    if(!appearance)return failure(env,"Requested SVG proof appearance is unavailable");
    // Independent public AppKit oracle for the production template tint, including opacity.
    __block NSColor *labelColor=nil;
    [appearance performAsCurrentDrawingAppearance:^{labelColor=[NSColor.labelColor colorUsingColorSpace:NSColorSpace.sRGBColorSpace];}];
    if(!labelColor)return failure(env,"SVG proof label color is unavailable");
    NSArray *labelRGBA=@[@(std::lround(labelColor.redComponent*255)),@(std::lround(labelColor.greenComponent*255)),
      @(std::lround(labelColor.blueComponent*255)),@(std::lround(labelColor.alphaComponent*255))];
    NSDictionary *state=@{@"appearance":[NSString stringWithUTF8String:appearanceName],
      @"part":[NSString stringWithUTF8String:part],@"statusVisible":@(status.visible),@"menuAttached":@YES,
      @"labelColorRGBA":labelRGBA,
      @"itemIdentity":@{@"statusTitle":status.button.title,@"title":item.title,@"eventId":identity[@"eventId"],
        @"generation":identity[@"generation"],@"rowIdentity":identity[@"rowIdentity"]}};
    NSImage *image=strcmp(part,"status")==0?status.button.image:item.image;
    return sampleOwnedArtwork(env,image,appearance,state);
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
NAPI_MODULE_INIT(){napi_property_descriptor methods[]={{"install",nullptr,install,nullptr,nullptr,nullptr,napi_default,nullptr},{"inspect",nullptr,inspect,nullptr,nullptr,nullptr,napi_default,nullptr},{"sampleFinderArtwork",nullptr,sampleFinderArtwork,nullptr,nullptr,nullptr,napi_default,nullptr},{"sampleSVGArtwork",nullptr,sampleSVGArtwork,nullptr,nullptr,nullptr,napi_default,nullptr},{"key",nullptr,key,nullptr,nullptr,nullptr,napi_default,nullptr},{"restore",nullptr,restore,nullptr,nullptr,nullptr,napi_default,nullptr}};if(napi_define_properties(env,exports,6,methods)!=napi_ok)return nullptr;return exports;}
