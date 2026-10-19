#import <Foundation/Foundation.h>
#import "../../src/user-raycast-paste-dispatch.h"

#define CHECK(...) do { if (!(__VA_ARGS__)) { fprintf(stderr, "Paste dispatch fixture failed at line %d\n", __LINE__); exit(1); } } while (0)

static BOOL Run(const char *name, BOOL initialCurrent, BOOL initialReady, BOOL writeResult,
                BOOL finalCurrent, BOOL finalReady, BOOL throwCurrent, BOOL throwReady,
                BOOL throwWrite, BOOL throwDown, BOOL throwUp, BOOL expectedResult,
                NSArray<NSString *> *expectedEvents) {
  NSMutableArray<NSString *> *events = [NSMutableArray array];
  (void)name;
  __block NSUInteger currentCalls = 0, readyCalls = 0;
  BOOL threw = NO, result = NO;
  @try {
    result = TockTeamDispatchPaste(^BOOL {
      [events addObject:@"current"];
      currentCalls++;
      if (throwCurrent && currentCalls == 1) @throw [NSException exceptionWithName:@"CurrentFailure" reason:nil userInfo:nil];
      return currentCalls == 1 ? initialCurrent : finalCurrent;
    }, ^BOOL {
      [events addObject:@"ready"];
      readyCalls++;
      if (throwReady && readyCalls == 1) @throw [NSException exceptionWithName:@"ReadyFailure" reason:nil userInfo:nil];
      return readyCalls == 1 ? initialReady : finalReady;
    }, ^BOOL {
      [events addObject:@"write"];
      if (throwWrite) @throw [NSException exceptionWithName:@"WriteFailure" reason:nil userInfo:nil];
      return writeResult;
    }, ^{
      [events addObject:@"down"];
      if (throwDown) @throw [NSException exceptionWithName:@"DownFailure" reason:nil userInfo:nil];
    }, ^{
      [events addObject:@"up"];
      if (throwUp) @throw [NSException exceptionWithName:@"UpFailure" reason:nil userInfo:nil];
    });
  } @catch (NSException *exception) {
    (void)exception;
    threw = YES;
  }
  const BOOL expectedThrow = throwCurrent || throwReady || throwWrite || throwDown || throwUp;
  CHECK(threw == expectedThrow);
  CHECK(result == expectedResult);
  CHECK([events isEqualToArray:expectedEvents]);
  return YES;
}

int main(void) {
  NSUInteger cases = 0;
  CHECK(Run("stale-before", NO, YES, YES, YES, YES, NO, NO, NO, NO, NO, NO, @[@"current"])); cases++;
  CHECK(Run("not-ready-before", YES, NO, YES, YES, YES, NO, NO, NO, NO, NO, NO, @[@"current", @"ready"])); cases++;
  CHECK(Run("write-refused", YES, YES, NO, YES, YES, NO, NO, NO, NO, NO, NO, @[@"current", @"ready", @"write"])); cases++;
  CHECK(Run("stale-after-write", YES, YES, YES, NO, YES, NO, NO, NO, NO, NO, NO, @[@"current", @"ready", @"write", @"current"])); cases++;
  CHECK(Run("not-ready-after-write", YES, YES, YES, YES, NO, NO, NO, NO, NO, NO, NO, @[@"current", @"ready", @"write", @"current", @"ready"])); cases++;
  CHECK(Run("success", YES, YES, YES, YES, YES, NO, NO, NO, NO, NO, YES, @[@"current", @"ready", @"write", @"current", @"ready", @"down", @"up"])); cases++;
  CHECK(Run("down-throws", YES, YES, YES, YES, YES, NO, NO, NO, YES, NO, NO, @[@"current", @"ready", @"write", @"current", @"ready", @"down", @"up"])); cases++;
  CHECK(Run("up-throws", YES, YES, YES, YES, YES, NO, NO, NO, NO, YES, NO, @[@"current", @"ready", @"write", @"current", @"ready", @"down", @"up"])); cases++;
  CHECK(Run("current-throws", YES, YES, YES, YES, YES, YES, NO, NO, NO, NO, NO, @[@"current"])); cases++;
  CHECK(Run("ready-throws", YES, YES, YES, YES, YES, NO, YES, NO, NO, NO, NO, @[@"current", @"ready"])); cases++;
  CHECK(Run("write-throws", YES, YES, YES, YES, YES, NO, NO, YES, NO, NO, NO, @[@"current", @"ready", @"write"])); cases++;
  printf("{\"passed\":true,\"cases\":%lu,\"nativeEffects\":0}\n", (unsigned long)cases);
  return 0;
}
