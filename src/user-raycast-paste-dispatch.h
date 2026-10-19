#pragma once
#import <Foundation/Foundation.h>

// No callback below chooses a process. The native receipt owns the same launch and both events.
static BOOL TockTeamDispatchPaste(BOOL (^current)(void), BOOL (^ready)(void), BOOL (^write)(void), void (^down)(void), void (^up)(void)) {
  if (!current() || !ready() || !write() || !current() || !ready()) return NO;
  @try { down(); } @finally { up(); }
  return YES;
}
