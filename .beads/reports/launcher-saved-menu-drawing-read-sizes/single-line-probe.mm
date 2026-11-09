#import <AppKit/AppKit.h>
#import <objc/runtime.h>
#include <array>
#include <chrono>
#include <cstdio>
#include <cstring>

struct Counts {
  unsigned display = 0, rect = 0, update = 0, inside = 0, intrinsic = 0;
  void add(const Counts& value) {
    display += value.display;
    rect += value.rect;
    update += value.update;
    inside += value.inside;
    intrinsic += value.intrinsic;
  }
  NSArray *record() const { return @[@(display), @(rect), @(update), @(inside), @(intrinsic)]; }
};

@interface RecordedButton : NSStatusBarButton {
  BOOL recording;
  Counts counts;
}
- (void)beginRecording;
- (Counts)endRecording;
- (void)fixtureAction:(id)sender;
@end

@implementation RecordedButton
- (void)beginRecording {
  [super setNeedsDisplay:NO];
  counts = {};
  recording = YES;
}
- (Counts)endRecording { recording = NO; return counts; }
- (void)setNeedsDisplay:(BOOL)flag { if (recording && flag) ++counts.display; [super setNeedsDisplay:flag]; }
- (void)setNeedsDisplayInRect:(NSRect)rect { if (recording) ++counts.rect; [super setNeedsDisplayInRect:rect]; }
- (void)updateCell:(NSCell *)cell { if (recording) ++counts.update; [super updateCell:cell]; }
- (void)updateCellInside:(NSCell *)cell { if (recording) ++counts.inside; [super updateCellInside:cell]; }
- (void)invalidateIntrinsicContentSize { if (recording) ++counts.intrinsic; [super invalidateIntrinsicContentSize]; }
- (void)fixtureAction:(id)sender { (void)sender; }
@end

enum Arm { Control, SingleLine };
static constexpr CGFloat height = 28;
static NSArray *armNames() { return @[@"control", @"single-line"]; }

static void require(BOOL result, NSString *message) {
  if (!result) @throw [NSException exceptionWithName:@"OffscreenProbe" reason:message userInfo:nil];
}

static NSButtonCell *cellOf(RecordedButton *button) {
  require([button.cell isKindOfClass:NSButtonCell.class], @"The button did not provide an NSButtonCell");
  return (NSButtonCell *)button.cell;
}

static RecordedButton *buttonFor(NSString *title, NSAppearance *appearance) {
  CGFloat width = [title sizeWithAttributes:@{NSFontAttributeName: [NSFont menuBarFontOfSize:0]}].width + 32;
  RecordedButton *button = [[RecordedButton alloc] initWithFrame:NSMakeRect(0, 0, MIN(240, MAX(24, width)), height)];
  button.appearance = appearance;
  button.font = [NSFont menuBarFontOfSize:0];
  button.bordered = NO;
  button.target = button;
  button.action = @selector(fixtureAction:);
  NSButtonCell *cell = cellOf(button);
  require(!cell.controlView || cell.controlView == button, @"Unexpected cell owner");
  cell.controlView = button;
  return button;
}

static void apply(RecordedButton *button, Arm arm, NSString *title, NSImage *image) {
  NSButtonCell *cell = cellOf(button);
  if (arm == SingleLine) cell.usesSingleLineMode = YES;
  button.title = title;
  button.toolTip = @"Saved Menu";
  button.image = image;
  button.imagePosition = NSImageLeft;
  cell.lineBreakMode = NSLineBreakByTruncatingTail;
}

static NSArray *state(RecordedButton *button, NSImage *image) {
  return @[button.title, button.toolTip ?: @"", @(button.image == image), @(button.image.isTemplate),
    @(button.imagePosition), @(button.cell.lineBreakMode), NSStringFromRect(button.bounds),
    NSStringFromSize(button.intrinsicContentSize), [button accessibilityTitle] ?: @"",
    @(button.cell.controlView == button), @(button.target == button),
    NSStringFromSelector(button.action), @(button.needsDisplay)];
}

static NSData *pixels(RecordedButton *button, NSInteger scale) {
  const NSInteger width = static_cast<NSInteger>(ceil(button.bounds.size.width * scale)), rows = height * scale;
  NSBitmapImageRep *bitmap = [[NSBitmapImageRep alloc] initWithBitmapDataPlanes:nullptr
    pixelsWide:width pixelsHigh:rows bitsPerSample:8 samplesPerPixel:4 hasAlpha:YES isPlanar:NO
    colorSpaceName:NSCalibratedRGBColorSpace bytesPerRow:width * 4 bitsPerPixel:32];
  bitmap.size = button.bounds.size;
  memset(bitmap.bitmapData, 0, bitmap.bytesPerRow * rows);
  NSGraphicsContext *graphics = [NSGraphicsContext graphicsContextWithBitmapImageRep:bitmap];
  require(graphics != nil, @"Could not create bitmap drawing context");
  [button.appearance performAsCurrentDrawingAppearance:^{
    [NSGraphicsContext saveGraphicsState];
    @try {
      [NSGraphicsContext setCurrentContext:graphics];
      CGContextScaleCTM(graphics.CGContext, scale, scale);
      [cellOf(button) drawWithFrame:button.bounds inView:button];
    } @finally { [NSGraphicsContext restoreGraphicsState]; }
  }];
  return [NSData dataWithBytes:bitmap.bitmapData length:bitmap.bytesPerRow * rows];
}

static BOOL containsDrawing(NSData *data) {
  const unsigned char *bytes = static_cast<const unsigned char *>(data.bytes);
  for (NSUInteger i = 0; i < data.length; ++i) if (bytes[i]) return YES;
  return NO;
}

static double milliseconds(std::chrono::steady_clock::time_point from) {
  return std::chrono::duration<double, std::milli>(std::chrono::steady_clock::now() - from).count();
}

int main() {
  @autoreleasepool {
    @try {
      [NSApplication sharedApplication];
      if (NSApp.activationPolicy != NSApplicationActivationPolicyProhibited) {
        [NSApp setActivationPolicy:NSApplicationActivationPolicyProhibited];
      }
      require(NSApp.activationPolicy == NSApplicationActivationPolicyProhibited, @"Activation policy is not prohibited");
      require(NSApp.windows.count == 0 && !NSApp.isActive, @"The offscreen probe opened or activated a window");
      NSAppearance *light = [NSAppearance appearanceNamed:NSAppearanceNameAqua];
      NSAppearance *dark = [NSAppearance appearanceNamed:NSAppearanceNameDarkAqua];
      NSImage *symbol = [NSImage imageWithSystemSymbolName:@"circle.fill" accessibilityDescription:nil];
      require(light && dark && symbol, @"Could not prepare appearance and symbol");
      NSArray *titles = @[@"", @"Build 64 …", @"Saved Menu 009", @"查看 🧪", @"مخطط …", @"e\u0301 — ∞ …", @"Saved\nMenu", @"Saved\u2028Menu",
        [@"Long menu 🧪 " stringByPaddingToLength:132 withString:@"≥🧰x" startingAtIndex:0]];
      NSMutableDictionary *overrides = [NSMutableDictionary dictionary];
      for (NSString *selector in @[@"setTitle:", @"setImage:", @"setImagePosition:", @"updateCell:", @"invalidateIntrinsicContentSize"]) {
        SEL name = NSSelectorFromString(selector);
        overrides[selector] = @(class_getMethodImplementation(NSStatusBarButton.class, name) != class_getMethodImplementation(NSButton.class, name));
      }
      NSMutableArray *checks = [NSMutableArray array];
      for (NSAppearance *appearance in @[light, dark]) for (NSString *title in titles) for (id choice in @[NSNull.null, symbol]) {
        @autoreleasepool {
          NSImage *image = choice == NSNull.null ? nil : choice;
          RecordedButton *control = buttonFor(title, appearance);
          [control beginRecording];
          apply(control, Control, title, image);
          Counts baseline = [control endRecording];
          NSArray *expected = state(control, image);
          NSData *original1 = pixels(control, 1), *original2 = pixels(control, 2);
          for (Arm arm : {SingleLine}) {
            RecordedButton *candidate = buttonFor(title, appearance);
            [candidate beginRecording];
            apply(candidate, arm, title, image);
            Counts observed = [candidate endRecording];
            NSArray *actual = state(candidate, image);
            const BOOL p1 = [pixels(candidate, 1) isEqualToData:original1], p2 = [pixels(candidate, 2) isEqualToData:original2];
            NSMutableArray *mismatches = [NSMutableArray array];
            for (NSUInteger i = 0; i < expected.count; ++i) if (![actual[i] isEqual:expected[i]]) [mismatches addObject:@(i)];
            [checks addObject:@{@"arm":armNames()[arm], @"title":title, @"appearance":appearance.name,
              @"image":@(image != nil), @"stateMismatches":mismatches, @"pixels1x":@(p1), @"pixels2x":@(p2),
              @"baselinePaint1x":@(containsDrawing(original1)), @"baselinePaint2x":@(containsDrawing(original2)),
              @"baselineCounts":baseline.record(), @"counts":observed.record(), @"cell":NSStringFromClass(candidate.cell.class),
              @"singleLineSafeInput":@([title rangeOfCharacterFromSet:NSCharacterSet.newlineCharacterSet].location == NSNotFound),
              @"controlSingleLine":@(cellOf(control).usesSingleLineMode), @"candidateSingleLine":@(cellOf(candidate).usesSingleLineMode)}];
          }
        }
      }
      const std::array<std::array<Arm,2>,8> order = {{{Control,SingleLine},{SingleLine,Control},
        {SingleLine,Control},{Control,SingleLine},{Control,SingleLine},{SingleLine,Control},{SingleLine,Control},{Control,SingleLine}}};
      NSMutableArray *timings = [NSMutableArray array];
      for (const auto& block : order) for (Arm arm : block) {
        @autoreleasepool {
          NSMutableArray<RecordedButton *> *buttons = [NSMutableArray arrayWithCapacity:64];
          NSMutableArray<NSString *> *labels = [NSMutableArray arrayWithCapacity:64];
          for (NSUInteger i = 0; i < 64; ++i) {
            NSString *title = [NSString stringWithFormat:@"Saved Menu %02lu …", (unsigned long)i];
            [labels addObject:title];
            [buttons addObject:buttonFor(title, light)];
          }
          Counts counts;
          auto started = std::chrono::steady_clock::now();
          for (NSUInteger i = 0; i < buttons.count; ++i) {
            RecordedButton *button = buttons[i];
            [button beginRecording];
            apply(button, arm, labels[i], symbol);
            counts.add([button endRecording]);
          }
          const auto updateMs = milliseconds(started);
          started = std::chrono::steady_clock::now();
          NSUInteger bitmapBytes = 0;
          for (RecordedButton *button in buttons) {
            @autoreleasepool { bitmapBytes += pixels(button, 2).length; }
          }
          const auto drawingMs = milliseconds(started);
          [timings addObject:@{@"arm":armNames()[arm], @"milliseconds":@(updateMs), @"drawingMs":@(drawingMs),
            @"counts":counts.record(), @"items":@(buttons.count), @"bitmapBytes":@(bitmapBytes)}];
        }
      }
      require(NSApp.windows.count == 0 && !NSApp.isActive, @"The offscreen probe opened or activated a window");
      NSDictionary *result = @{@"offscreen":@YES, @"statusItemsCreated":@0, @"windows":@(NSApp.windows.count),
        @"specializedMethods":overrides, @"countsOrder":@[@"display", @"rect", @"updateCell", @"updateCellInside", @"intrinsicSize"],
        @"stateOrder":@[@"title", @"tooltip", @"image", @"template", @"imagePosition", @"lineBreakMode", @"bounds",
          @"intrinsicSize", @"accessibilityTitle", @"cellOwner", @"target", @"action", @"needsDisplay"],
        @"checks":checks, @"timings":timings};
      NSData *bytes = [NSJSONSerialization dataWithJSONObject:result options:NSJSONWritingSortedKeys error:nil];
      require(bytes.length > 0, @"Could not serialize probe results");
      fwrite(bytes.bytes, 1, bytes.length, stdout);
      fputc('\n', stdout);
    } @catch (NSException *error) {
      fprintf(stderr, "%s\n", error.reason.UTF8String);
      return 1;
    }
  }
  return 0;
}
