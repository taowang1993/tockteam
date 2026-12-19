#import <Foundation/Foundation.h>
#import "../../src/user-raycast-finder-selection.h"
#import "../../src/user-raycast-finder-access.h"

#define CHECK(...) do { if (!(__VA_ARGS__)) { fprintf(stderr, "Finder fixture check failed at line %d\n", __LINE__); exit(1); } } while (0)

static NSAppleEventDescriptor *Item(NSInteger index) {
  NSAppleEventDescriptor *record = NSAppleEventDescriptor.recordDescriptor;
  [record setDescriptor:[NSAppleEventDescriptor descriptorWithTypeCode:'cobj'] forKeyword:keyAEDesiredClass];
  [record setDescriptor:NSAppleEventDescriptor.nullDescriptor forKeyword:keyAEContainer];
  [record setDescriptor:[NSAppleEventDescriptor descriptorWithEnumCode:formName] forKeyword:keyAEKeyForm];
  [record setDescriptor:[NSAppleEventDescriptor descriptorWithString:[NSString stringWithFormat:@"Item %ld", (long)index]] forKeyword:keyAEKeyData];
  return [record coerceToDescriptorType:typeObjectSpecifier];
}
static NSAppleEventDescriptor *Answer(NSAppleEventDescriptor *value) {
  NSAppleEventDescriptor *reply = [NSAppleEventDescriptor appleEventWithEventClass:kCoreEventClass eventID:kAEAnswer
    targetDescriptor:nil returnID:kAutoGenerateReturnID transactionID:kAnyTransactionID];
  if (value) [reply setParamDescriptor:value forKeyword:keyDirectObject];
  return reply;
}
static void Property(NSAppleEventDescriptor *value, OSType code) {
  CHECK(value.descriptorType == typeObjectSpecifier && value.numberOfItems == 4);
  CHECK([value descriptorForKeyword:keyAEDesiredClass].typeCodeValue == cProperty);
  CHECK([value descriptorForKeyword:keyAEKeyForm].enumCodeValue == formPropertyID);
  CHECK([value descriptorForKeyword:keyAEKeyData].typeCodeValue == code);
}

static NSDictionary *Read(NSArray<NSString *> *urls, NSDictionary *options) {
  __block NSInteger addresses = 0, permissions = 0, sends = 0, checks = 0;
  __block BOOL live = ![options[@"notCurrent"] boolValue];
  __block NSTimeInterval time = 0;
  __block NSInteger active = 0, peak = 0;
  dispatch_semaphore_t laterReply = dispatch_semaphore_create(0);
  dispatch_semaphore_t firstRequest = dispatch_semaphore_create(0);
  NSObject *lock = NSObject.new;
  ProcessSerialNumber serial = { 123, 456 };
  NSAppleEventDescriptor *fixedAddress = [NSAppleEventDescriptor descriptorWithDescriptorType:typeProcessSerialNumber bytes:&serial length:sizeof serial];
  NSData *serialData = fixedAddress.data;
  id result = TockTeamReadFinderSelection(options[@"pid"] ? [options[@"pid"] intValue] : 101, ^BOOL {
    @synchronized (lock) {
      checks++;
      if (options[@"invalidOnCheck"] && checks >= [options[@"invalidOnCheck"] integerValue]) live = NO;
      return live;
    }
  }, ^NSAppleEventDescriptor *(pid_t pid) {
    addresses++; CHECK(pid == 101);
    time += [options[@"addressDelay"] doubleValue];
    if ([options[@"noAddress"] boolValue]) return nil;
    if ([options[@"wrongAddress"] boolValue]) return [NSAppleEventDescriptor descriptorWithProcessIdentifier:101];
    if ([options[@"shortAddress"] boolValue]) return [NSAppleEventDescriptor descriptorWithDescriptorType:typeProcessSerialNumber bytes:&serial length:1];
    return fixedAddress;
  }, ^OSStatus(const AEAddressDesc *address) {
    @synchronized (lock) {
      permissions++; CHECK(address && address->descriptorType == typeProcessSerialNumber);
      if ([options[@"invalidatePermission"] boolValue]) live = NO;
      if (permissions == 1) time += [options[@"firstPermissionDelay"] doubleValue];
      if (options[@"permissionTime"]) time += [options[@"permissionTime"] doubleValue];
      if ([options[@"secondPermissionRefusal"] boolValue] && permissions > 1) return errAEEventWouldRequireUserConsent;
      return options[@"permission"] ? [options[@"permission"] intValue] : noErr;
    }
  }, ^OSStatus(NSAppleEventDescriptor *event, AESendMode mode, SInt32 ticks, NSAppleEventDescriptor **output) {
    NSInteger index;
    @synchronized (lock) {
      index = sends++;
      if ([options[@"invalidateSend"] boolValue]) live = NO;
      time += [options[@"sendTime"] doubleValue];
    }
    CHECK(event.eventClass == kAECoreSuite && event.eventID == kAEGetData);
    NSAppleEventDescriptor *target = [event attributeDescriptorForKeyword:keyAddressAttr];
    CHECK(target.descriptorType == typeProcessSerialNumber && [target.data isEqual:serialData]);
    CHECK((mode & 3) == kAEWaitReply && (mode & (kAENeverInteract | kAECanInteract)) == kAENeverInteract);
    CHECK((mode & kAEDoNotPromptForUserConsent) && (mode & kAEDontRecord) && (mode & kAEDontReconnect));
    CHECK(!(mode & kAECanSwitchLayer) && ticks >= 1 && ticks <= 120);
    if (options[@"status"]) return [options[@"status"] intValue];
    if ([options[@"noReply"] boolValue]) return noErr;
    if ([options[@"wrongReply"] boolValue]) { *output = [NSAppleEventDescriptor descriptorWithString:@"Not an event"]; return noErr; }
    NSAppleEventDescriptor *object = [event paramDescriptorForKeyword:keyDirectObject];
    NSAppleEventDescriptor *requested = [event paramDescriptorForKeyword:keyAERequestedType];
    NSAppleEventDescriptor *value;
    if (index == 0) {
      Property(object, 'sele'); CHECK([object descriptorForKeyword:keyAEContainer].descriptorType == typeNull);
      CHECK(requested.typeCodeValue == typeAEList);
      value = NSAppleEventDescriptor.listDescriptor;
      NSInteger count = options[@"count"] ? [options[@"count"] integerValue] : urls.count;
      for (NSInteger item = 0; item < count; item++) {
        NSAppleEventDescriptor *reference = [options[@"badItem"] boolValue] ? [NSAppleEventDescriptor descriptorWithString:@"Not an item reference"] : Item(item);
        [value insertDescriptor:reference atIndex:0];
      }
      if ([options[@"notList"] boolValue]) value = [NSAppleEventDescriptor descriptorWithString:@"Not a list"];
      if ([options[@"malformedList"] boolValue]) {
        unsigned char invalid = 255;
        value = [NSAppleEventDescriptor descriptorWithDescriptorType:typeAEList bytes:&invalid length:1];
      }
    } else {
      Property(object, 'pURL'); CHECK(requested.typeCodeValue == typeUTF8Text);
      NSAppleEventDescriptor *container = [object descriptorForKeyword:keyAEContainer];
      // Resolve the original item reference even when another URL finishes first.
      NSString *key = [container descriptorForKeyword:keyAEKeyData].stringValue;
      CHECK([key hasPrefix:@"Item "]);
      NSInteger item = [key substringFromIndex:5].integerValue;
      CHECK(item >= 0 && item < (NSInteger)urls.count && [container.data isEqual:Item(item).data]);
      @synchronized (lock) { active++; peak = MAX(peak, active); }
      // Make item 1 finish before item 0 regardless of which request started first.
      BOOL pair = [options[@"holdFirstURL"] boolValue] && item < 2;
      if (pair && item == 0) dispatch_semaphore_signal(firstRequest);
      BOOL stalled = pair && dispatch_semaphore_wait(item == 0 ? laterReply : firstRequest, dispatch_time(DISPATCH_TIME_NOW, NSEC_PER_SEC));
      value = [NSAppleEventDescriptor descriptorWithString:urls[item]];
      @synchronized (lock) { active--; }
      if (pair && item == 1) dispatch_semaphore_signal(laterReply);
      if (stalled) return errAETimeout;
      if ([options[@"badUrlType"] boolValue]) value = [NSAppleEventDescriptor descriptorWithInt32:42];
      if ([options[@"secondUrlFailure"] boolValue] && index == 2) return errAEEventNotPermitted;
    }
    NSAppleEventDescriptor *reply = Answer([options[@"missingResult"] boolValue] ? nil : value);
    if (options[@"replyError"]) [reply setParamDescriptor:[NSAppleEventDescriptor descriptorWithInt32:[options[@"replyError"] intValue]] forKeyword:keyErrorNumber];
    if ([options[@"badErrorType"] boolValue]) [reply setParamDescriptor:[NSAppleEventDescriptor descriptorWithString:@"Invalid error"] forKeyword:keyErrorNumber];
    if ([options[@"hugeReply"] boolValue]) [reply setParamDescriptor:[NSAppleEventDescriptor descriptorWithDescriptorType:typeData data:[NSMutableData dataWithLength:1048577]] forKeyword:'huge'];
    *output = reply;
    return noErr;
  }, ^NSTimeInterval { @synchronized (lock) { return time; } });
  return @{@"result": result, @"addresses": @(addresses), @"permissions": @(permissions), @"sends": @(sends), @"peak": @(peak), @"active": @(active)};
}
static void Failure(NSDictionary *run, NSString *reason) {
  CHECK([run[@"result"] isKindOfClass:NSDictionary.class]);
  CHECK([run[@"result"] isEqual:@{@"unavailable": reason}]);
}

// The access command only consults permission state. It has no event sender or selection input.
static void AccessCases(void) {
  ProcessSerialNumber serial = { 123, 456 };
  NSAppleEventDescriptor *address = [NSAppleEventDescriptor descriptorWithDescriptorType:typeProcessSerialNumber
    bytes:&serial length:sizeof serial];
  __block BOOL live = YES;
  __block NSInteger checks = 0, prompts = 0;
  __block OSStatus status = noErr, decision = noErr;
  __block NSInteger replaceOn = 0;
  TockTeamFinderAuthorize authorize = ^OSStatus(const AEAddressDesc *target, AEEventClass suite, AEEventID event, Boolean ask) {
    CHECK(target == address.aeDesc && suite == kAECoreSuite && event == kAEGetData);
    if (ask) { prompts++; CHECK(checks == 1); }
    else checks++;
    if (replaceOn == checks + prompts) live = NO;
    return ask ? decision : status;
  };
  NSString *(^run)(NSAppleEventDescriptor *) = ^NSString *(NSAppleEventDescriptor *target) {
    checks = 0; prompts = 0;
    return TockTeamRequestFinderAccess(target, ^BOOL { return live; }, authorize);
  };
  CHECK([run(nil) isEqual:@"unavailable"] && checks == 0 && prompts == 0);
  CHECK([run([NSAppleEventDescriptor descriptorWithString:@"wrong"]) isEqual:@"unavailable"] && checks == 0);
  CHECK([run(address) isEqual:@"granted"] && checks == 1 && prompts == 0);
  status = errAEEventNotPermitted;
  CHECK([run(address) isEqual:@"denied"] && checks == 1 && prompts == 0);
  status = procNotFound;
  CHECK([run(address) isEqual:@"unavailable"] && checks == 1 && prompts == 0);
  status = errAEEventWouldRequireUserConsent;
  CHECK([run(address) isEqual:@"granted"] && checks == 1 && prompts == 1);
  decision = errAEEventNotPermitted;
  CHECK([run(address) isEqual:@"denied"] && checks == 1 && prompts == 1);
  decision = errAEEventWouldRequireUserConsent;
  CHECK([run(address) isEqual:@"unavailable"] && checks == 1 && prompts == 1);
  decision = noErr; replaceOn = 2;
  CHECK([run(address) isEqual:@"unavailable"] && checks == 1 && prompts == 1);
  live = YES; replaceOn = 1;
  CHECK([run(address) isEqual:@"unavailable"] && checks == 1 && prompts == 0);
  CHECK([run(address) isEqual:@"unavailable"] && checks == 0 && prompts == 0);
}

int main(void) {
  @autoreleasepool {
    AccessCases();
    NSUInteger cases = 0;
    NSArray *valid = @[[NSURL fileURLWithPath:@"/fixture/Selected 李 #%.txt"].absoluteString, @"file:///fixture/Folder/"];
    NSDictionary *normal = Read(valid, @{});
    CHECK([normal[@"result"] isEqual:@[@{@"path": @"/fixture/Selected 李 #%.txt"}, @{@"path": @"/fixture/Folder"}]]);
    CHECK([normal[@"sends"] integerValue] == 3 && [normal[@"permissions"] integerValue] == 3); cases++;
    NSDictionary *empty = Read(@[], @{}); CHECK([empty[@"result"] isEqual:@[]] && [empty[@"sends"] integerValue] == 1); cases++;
    NSMutableArray *maximum = NSMutableArray.array;
    for (NSUInteger index = 0; index < 256; index++) [maximum addObject:[NSString stringWithFormat:@"file:///fixture/%lu", (unsigned long)index]];
    // Keep the captured order when a cold address lookup and permission check leave little time.
    NSArray *samples = [maximum subarrayWithRange:NSMakeRange(0, 24)];
    NSDictionary *timed = Read(samples, @{@"addressDelay": @1.12, @"firstPermissionDelay": @2.46,
      @"permissionTime": @0.007, @"holdFirstURL": @YES});
    CHECK([timed[@"result"] isKindOfClass:NSArray.class] && [timed[@"result"] count] == samples.count);
    for (NSUInteger i = 0; i < samples.count; i++) CHECK([timed[@"result"][i][@"path"] isEqual:[NSURL URLWithString:samples[i]].path]);
    CHECK([timed[@"peak"] integerValue] > 1 && [timed[@"peak"] integerValue] <= 4 && [timed[@"active"] integerValue] == 0);
    CHECK([timed[@"permissions"] integerValue] == 25 && [timed[@"sends"] integerValue] == 25); cases++;
    NSDictionary *refused = Read(samples, @{@"secondUrlFailure": @YES});
    Failure(refused, @"permission"); CHECK([refused[@"active"] integerValue] == 0); cases++;
    Failure(Read(samples, @{@"invalidOnCheck": @12}), @"target"); cases++;
    Failure(Read([samples arrayByAddingObject:samples.firstObject], @{}), @"unavailable"); cases++;
    Failure(Read(samples, @{@"permissionTime": @0.5}), @"unavailable"); cases++;
    NSDictionary *maxResult = Read(maximum, @{}); CHECK([maxResult[@"result"] count] == 256 && [maxResult[@"sends"] integerValue] == 257); cases++;
    for (NSDictionary *option in @[@{@"pid": @0}, @{@"notCurrent": @YES}, @{@"noAddress": @YES}, @{@"wrongAddress": @YES}, @{@"shortAddress": @YES}, @{@"invalidOnCheck": @2}]) {
      NSDictionary *run = Read(valid, option); Failure(run, @"target"); CHECK([run[@"permissions"] integerValue] == 0 && [run[@"sends"] integerValue] == 0); cases++;
    }
    for (NSNumber *status in @[@(errAEEventNotPermitted), @(errAEEventWouldRequireUserConsent)]) {
      NSDictionary *run = Read(valid, @{@"permission": status}); Failure(run, @"permission"); CHECK([run[@"sends"] integerValue] == 0); cases++;
      Failure(Read(valid, @{@"status": status}), @"permission"); cases++;
    }
    Failure(Read(valid, @{@"permission": @(procNotFound)}), @"unavailable"); cases++;
    Failure(Read(valid, @{@"status": @(errAETimeout)}), @"unavailable"); cases++;
    Failure(Read(valid, @{@"replyError": @(errAEEventNotPermitted)}), @"permission"); cases++;
    for (NSString *option in @[@"noReply", @"wrongReply", @"missingResult", @"badErrorType", @"hugeReply", @"notList", @"malformedList", @"badItem", @"badUrlType"]) {
      Failure(Read(valid, @{option: @YES}), @"unavailable"); cases++;
    }
    NSDictionary *many = Read(@[], @{@"count": @257}); Failure(many, @"unavailable"); CHECK([many[@"sends"] integerValue] == 1); cases++;
    Failure(Read(@[@"file:///fixture/Same", @"file:///fixture/Same"], @{}), @"unavailable"); cases++;
    for (NSString *url in @[@"http://example.test/item", @"file://remote.example/fixture/item", @"file://user@localhost/fixture/item", @"file:///fixture/item?query", @"file:///fixture/item#fragment", @"file:///fixture/../item", @"file:///fixture/%2e/item", @"file:///fixture//item", @"file:///fixture/%00item", @"file:///fixture/%ZZitem", @"file:///fixture/item ", @"relative/item"]) {
      Failure(Read(@[url], @{}), @"unavailable"); cases++;
    }
    NSString *longPath = [@"/fixture/" stringByAppendingString:[@"x" stringByPaddingToLength:4096 withString:@"x" startingAtIndex:0]];
    Failure(Read(@[[NSURL fileURLWithPath:longPath].absoluteString], @{}), @"unavailable"); cases++;
    NSMutableArray *large = NSMutableArray.array;
    for (NSUInteger index = 0; index < 64; index++) [large addObject:[NSURL fileURLWithPath:[NSString stringWithFormat:@"/fixture/%lu-%@", (unsigned long)index, [@"x" stringByPaddingToLength:1100 withString:@"x" startingAtIndex:0]]].absoluteString];
    Failure(Read(large, @{}), @"unavailable"); cases++;
    NSDictionary *deadline = Read(valid, @{@"sendTime": @2}); Failure(deadline, @"unavailable"); CHECK([deadline[@"sends"] integerValue] == 2); cases++;
    NSDictionary *slowPermission = Read(valid, @{@"permissionTime": @4}); Failure(slowPermission, @"unavailable"); CHECK([slowPermission[@"sends"] integerValue] == 0); cases++;
    for (NSString *option in @[@"invalidatePermission", @"invalidateSend"]) { Failure(Read(valid, @{option: @YES}), @"target"); cases++; }
    NSDictionary *changedPermission = Read(valid, @{@"secondPermissionRefusal": @YES}); Failure(changedPermission, @"permission"); CHECK([changedPermission[@"sends"] integerValue] == 1); cases++;
    Failure(Read(valid, @{@"secondUrlFailure": @YES}), @"permission"); cases++;
    NSData *json = [NSJSONSerialization dataWithJSONObject:@{@"passed": @YES, @"cases": @(cases), @"nativeEffects": @0} options:0 error:NULL];
    CHECK(json != nil && fwrite(json.bytes, 1, json.length, stdout) == json.length); fputc('\n', stdout);
  }
  return 0;
}
