// Compile the production row builder and reconciliation in a windowless test.
// Never install a status item, post input or load the Node extension.
#include "user-raycast-menu-native.mm"
#include <iostream>

@interface OffscreenStatus : NSObject
@property(nonatomic, strong) NSStatusBarButton *button;
@property(nonatomic, strong) NSMenu *menu;
@property(nonatomic) CGFloat length;
@end
@implementation OffscreenStatus
@end

@interface TestMenu : TockTeamExtensionMenu
@property(nonatomic, strong) NSMutableArray *calls;
@end
@implementation TestMenu
// Stop at the boundary where the real target would enqueue a Node callback.
- (void)invoke:(NSMenuItem *)item {
  if (![item.representedObject[@"generation"] isEqual:self.snapshot[@"generation"]])
    @throw [NSException exceptionWithName:@"Dispatch" reason:@"Stale menu action" userInfo:nil];
  [self.calls addObject:item.representedObject[@"eventId"]];
}
@end

static NSArray *readRows(NSMenu *menu) {
  NSMutableArray *rows = [NSMutableArray array];
  for (NSMenuItem *item in menu.itemArray) {
    [rows addObject:@{@"title":item.title, @"label":item.accessibilityLabel ?: @"",
      @"help":item.accessibilityHelp ?: @"", @"enabled":@(item.enabled),
      @"submenu":item.submenu.accessibilityLabel ?: @"", @"children":readRows(item.submenu)}];
  }
  return rows;
}

static NSArray *press(TestMenu *owner, NSString *characters, unsigned short code, NSEventModifierFlags flags) {
  [owner.calls removeAllObjects];
  NSEvent *event = [NSEvent keyEventWithType:NSEventTypeKeyDown location:NSZeroPoint modifierFlags:flags
    timestamp:0 windowNumber:0 context:nil characters:characters charactersIgnoringModifiers:characters
    isARepeat:NO keyCode:code];
  BOOL handled = [owner.status.menu performKeyEquivalent:event];
  if (handled != (owner.calls.count > 0)) @throw [NSException exceptionWithName:@"Dispatch" reason:@"Inconsistent key result" userInfo:nil];
  return owner.calls.copy;
}

int main() {
  @autoreleasepool {
    [NSApplication sharedApplication];
    [NSApp setActivationPolicy:NSApplicationActivationPolicyProhibited];
    OffscreenStatus *slot = [OffscreenStatus new];
    slot.button = [[NSStatusBarButton alloc] initWithFrame:NSMakeRect(0, 0, 24, 24)];
    TestMenu *owner = [TestMenu new];
    owner.status = (NSStatusItem *)(id)slot;
    owner.calls = [NSMutableArray array];
    std::string line;
    while (std::getline(std::cin, line)) @autoreleasepool {
      if (line.size() > WireBytes) return 2;
      NSDictionary *snapshot = decode([NSString stringWithUTF8String:line.c_str()]);
      if (!snapshot) return 3;
      [owner update:snapshot];
      if (NSApp.windows.count || !slot.menu || slot.menu.supermenu) return 4;
      NSDictionary *state = @{@"title":slot.button.title, @"label":slot.button.accessibilityLabel ?: @"",
        @"menu":slot.menu.accessibilityLabel ?: @"", @"rows":readRows(slot.menu),
        @"presses":@[press(owner, @"k", 40, NSEventModifierFlagCommand),
          press(owner, @"k", 40, NSEventModifierFlagCommand | NSEventModifierFlagOption),
          press(owner, @"j", 38, NSEventModifierFlagControl | NSEventModifierFlagShift),
          press(owner, @"m", 46, NSEventModifierFlagCommand | NSEventModifierFlagControl)]};
      NSData *data = [NSJSONSerialization dataWithJSONObject:state options:0 error:nullptr];
      if (!data) return 5;
      std::cout << std::string((const char *)data.bytes, data.length) << std::endl;
    }
    owner.status = nil;
  }
  return 0;
}
