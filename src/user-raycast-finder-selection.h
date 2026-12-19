#import <Foundation/Foundation.h>
#import <CoreServices/CoreServices.h>
#include <math.h>
#include <ctype.h>

// Only the native wrapper supplies these effects. Pure fixtures construct and inspect descriptors without sending them.
typedef NSAppleEventDescriptor * (^TockTeamFinderAddress)(pid_t);
typedef OSStatus (^TockTeamFinderPermission)(const AEAddressDesc *);
typedef OSStatus (^TockTeamFinderSend)(NSAppleEventDescriptor *, AESendMode, SInt32, NSAppleEventDescriptor **);

static NSAppleEventDescriptor *TockTeamFinderProperty(OSType code, NSAppleEventDescriptor *container) {
  NSAppleEventDescriptor *record = NSAppleEventDescriptor.recordDescriptor;
  [record setDescriptor:[NSAppleEventDescriptor descriptorWithTypeCode:cProperty] forKeyword:keyAEDesiredClass];
  [record setDescriptor:container forKeyword:keyAEContainer];
  [record setDescriptor:[NSAppleEventDescriptor descriptorWithEnumCode:formPropertyID] forKeyword:keyAEKeyForm];
  [record setDescriptor:[NSAppleEventDescriptor descriptorWithTypeCode:code] forKeyword:keyAEKeyData];
  return [record coerceToDescriptorType:typeObjectSpecifier];
}

static NSString *TockTeamFinderPath(NSAppleEventDescriptor *value) {
  if (value.descriptorType != typeUnicodeText && value.descriptorType != typeUTF8Text
    && value.descriptorType != typeUTF16ExternalRepresentation && value.descriptorType != typeChar) return nil;
  NSString *text = value.stringValue;
  NSData *input = [text dataUsingEncoding:NSUTF8StringEncoding allowLossyConversion:NO];
  if (!input || input.length > 16384 || [text rangeOfCharacterFromSet:NSCharacterSet.whitespaceAndNewlineCharacterSet].location != NSNotFound) return nil;
  const unsigned char *raw = input.bytes;
  for (NSUInteger index = 0; index < input.length; index++) if (raw[index] == '%') {
    if (index + 2 >= input.length || !isxdigit(raw[index + 1]) || !isxdigit(raw[index + 2])) return nil;
    index += 2;
  }
  NSURL *url = [NSURL URLWithString:text];
  if (!url.isFileURL || url.user || url.password || url.port || url.query || url.fragment
    || (url.host.length && [url.host caseInsensitiveCompare:@"localhost"] != NSOrderedSame)) return nil;
  NSString *path = [NSURLComponents componentsWithString:text].percentEncodedPath.stringByRemovingPercentEncoding;
  // Finder URL presentation may include a directory terminator, which is not a path component.
  if (path.length > 1 && [path hasSuffix:@"/"]) path = [path substringToIndex:path.length - 1];
  if (![path hasPrefix:@"/"] || [path rangeOfString:[NSString stringWithFormat:@"%C", (unichar)0]].location != NSNotFound) return nil;
  NSData *bytes = [path dataUsingEncoding:NSUTF8StringEncoding allowLossyConversion:NO];
  if (!bytes || bytes.length > 4096) return nil;
  if (![path isEqualToString:@"/"]) {
    NSArray<NSString *> *parts = [path componentsSeparatedByString:@"/"];
    for (NSUInteger index = 1; index < parts.count; index++) if (!parts[index].length || [parts[index] isEqualToString:@"."] || [parts[index] isEqualToString:@".."]) return nil;
  }
  return path;
}

/** Get the captured Finder selection, then each selected item's read-only URL. No alias coercion or path I/O. */
static id TockTeamReadFinderSelection(pid_t pid, BOOL (^current)(void), TockTeamFinderAddress address,
  TockTeamFinderPermission permission, TockTeamFinderSend send, NSTimeInterval (^now)(void)) {
  if (pid <= 0 || !current()) return @{@"unavailable": @"target"};
  const NSTimeInterval deadline = now() + 4;
  NSAppleEventDescriptor *target = address(pid);
  if (!target || target.descriptorType != typeProcessSerialNumber || target.data.length != sizeof(ProcessSerialNumber) || !current()) return @{@"unavailable": @"target"};
  NSData *serial = target.data;
  NSObject *lock = NSObject.new;
  __block NSString *stopped = nil;
  NSAppleEventDescriptor * (^fetch)(NSAppleEventDescriptor *, DescType, NSString **) =
    ^NSAppleEventDescriptor *(NSAppleEventDescriptor *object, DescType resultType, NSString **failure) {
    // Give each request its own descriptor for the same Finder launch.
    NSAppleEventDescriptor *recipient = [NSAppleEventDescriptor descriptorWithDescriptorType:typeProcessSerialNumber data:serial];
    if (!recipient.aeDesc) return nil;
    if (!object || !current()) { *failure = @"target"; return nil; }
    if (now() >= deadline) return nil;
    OSStatus allowed = permission(recipient.aeDesc);
    if (!current()) { *failure = @"target"; return nil; }
    if (allowed != noErr) { if (allowed == errAEEventNotPermitted || allowed == errAEEventWouldRequireUserConsent) *failure = @"permission"; return nil; }
    @synchronized (lock) { if (stopped) return nil; }
    NSTimeInterval remaining = deadline - now();
    if (remaining <= 0) return nil;
    NSAppleEventDescriptor *event = [NSAppleEventDescriptor appleEventWithEventClass:kAECoreSuite eventID:kAEGetData
      targetDescriptor:recipient returnID:kAutoGenerateReturnID transactionID:kAnyTransactionID];
    [event setParamDescriptor:object forKeyword:keyDirectObject];
    [event setParamDescriptor:[NSAppleEventDescriptor descriptorWithTypeCode:resultType] forKeyword:keyAERequestedType];
    NSAppleEventDescriptor *reply = nil;
    const AESendMode mode = kAEWaitReply | kAENeverInteract | kAEDontRecord | kAEDontReconnect | kAEDoNotPromptForUserConsent;
    OSStatus status = send(event, mode, (SInt32)MAX(1, ceil(MIN(2, remaining) * 60)), &reply);
    if (!current()) { *failure = @"target"; return nil; }
    if (now() >= deadline) return nil;
    if (status != noErr) { if (status == errAEEventNotPermitted || status == errAEEventWouldRequireUserConsent) *failure = @"permission"; return nil; }
    if (!reply || reply.descriptorType != typeAppleEvent || !reply.aeDesc || AEGetDescDataSize(reply.aeDesc) > 1048576) return nil;
    NSAppleEventDescriptor *error = [reply paramDescriptorForKeyword:keyErrorNumber];
    if (error && (error.descriptorType != typeSInt32 || error.int32Value != 0)) {
      if (error.descriptorType == typeSInt32 && (error.int32Value == errAEEventNotPermitted || error.int32Value == errAEEventWouldRequireUserConsent)) *failure = @"permission";
      return nil;
    }
    return [reply paramDescriptorForKeyword:keyDirectObject];
  };
  NSString *failure = @"unavailable";
  NSAppleEventDescriptor *selection = fetch(TockTeamFinderProperty('sele', NSAppleEventDescriptor.nullDescriptor), typeAEList, &failure);
  long count = 0;
  if (!selection || selection.descriptorType != typeAEList || !selection.aeDesc || AECountItems(selection.aeDesc, &count) != noErr || count < 0 || count > 256) return @{@"unavailable": failure};
  // Only the URL requests overlap. Keep a single deadline and publish only a complete, ordered result.
  NSMutableArray *result = [NSMutableArray arrayWithCapacity:count];
  for (NSInteger i = 0; i < count; i++) [result addObject:NSNull.null];
  NSMutableSet *seen = NSMutableSet.set;
  __block NSInteger next = 0;
  __block NSUInteger wireBytes = 2;
  // Small selections stay serial. dispatch_apply joins all workers before returning to the helper.
  const size_t width = 4;
  dispatch_apply(count > (long)width ? width : 1, DISPATCH_APPLY_AUTO, ^(size_t __unused worker) {
    @try {
      for (;;) {
        @autoreleasepool {
          NSInteger index;
          NSAppleEventDescriptor *item;
          @synchronized (lock) {
            if (stopped || next == count) return;
            index = next++;
            item = [selection descriptorAtIndex:index + 1];
            if (item.descriptorType != typeObjectSpecifier) { stopped = @"unavailable"; return; }
          }
          NSString *reason = @"unavailable";
          NSAppleEventDescriptor *value = fetch(TockTeamFinderProperty('pURL', item), typeUTF8Text, &reason);
          NSString *path = value ? TockTeamFinderPath(value) : nil;
          NSDictionary *record = path ? @{@"path": path} : nil;
          NSData *encoded = record ? [NSJSONSerialization dataWithJSONObject:record options:0 error:NULL] : nil;
          @synchronized (lock) {
            if (stopped) return;
            if (!encoded || [seen containsObject:path] || wireBytes + encoded.length + (index ? 1 : 0) > 65536) {
              stopped = reason;
              return;
            }
            wireBytes += encoded.length + (index ? 1 : 0);
            [seen addObject:path];
            result[index] = record;
          }
        }
      }
    } @catch (__unused NSException *error) {
      @synchronized (lock) { if (!stopped) stopped = @"unavailable"; }
    }
  });
  if (stopped) return @{@"unavailable": stopped};
  if (!current()) return @{@"unavailable": @"target"};
  return now() < deadline ? result : @{@"unavailable": @"unavailable"};
}
