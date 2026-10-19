#pragma once
#include "user-raycast-menu-svg.h"

// Native snapshot admission only. No decoder, font query or drawing is invoked.
namespace UserRaycastMenuArtwork {
inline bool validate(id value, NSUInteger *bytes, NSUInteger *pixels) {
  using namespace UserRaycastMenuSVG;
  if (*bytes > 256 * 1024 || *pixels > 1024 * 1024) return false;
  if (value == NSNull.null) return true;
  if (!fields(value, @[@"light", @"dark", @"fallbackLight", @"fallbackDark", @"templateLight", @"templateDark", @"fallbackTemplateLight", @"fallbackTemplateDark", @"orientationLight", @"orientationDark", @"fallbackOrientationLight", @"fallbackOrientationDark", @"tintLight", @"tintDark", @"mask"])) return false;
  NSUInteger nextBytes = *bytes, nextPixels = *pixels;
  for (NSString *key in @[@"light", @"dark", @"fallbackLight", @"fallbackDark"]) {
    NSString *source = value[key]; if (!text(source, 87500)) return false;
    if (!source.length) continue;
    size_t area = 0;
    if ([source hasPrefix:ArtworkPrefix]) {
      auto model = readArtwork(source); if (!model) return false;
      area = [model->value[@"work"][@"pixels"] unsignedIntegerValue];
    } else {
      auto image = raster(source);
      if (!image || image->width > 256 || image->height > 256) return false;
      area = image->width * image->height * image->frames;
    }
    // Both closed MIME branches are canonical ASCII; code units equal wire bytes.
    if (area > 1024 * 1024 - nextPixels || source.length > 256 * 1024 - nextBytes) return false;
    nextPixels += area; nextBytes += source.length;
  }
  for (NSString *key in @[@"templateLight", @"templateDark", @"fallbackTemplateLight", @"fallbackTemplateDark"]) {
    id flag = value[key]; if (![flag isKindOfClass:NSNumber.class] || CFGetTypeID((__bridge CFTypeRef)flag) != CFBooleanGetTypeID()) return false;
  }
  for (NSString *key in @[@"orientationLight", @"orientationDark", @"fallbackOrientationLight", @"fallbackOrientationDark"]) if (!integer(value[key], 1, 8)) return false;
  for (NSString *key in @[@"tintLight", @"tintDark"]) if (!text(value[key], 9) || ([value[key] length] && !(solid(value[key], false) && [value[key] hasPrefix:@"#"]))) return false;
  if (!one(value[@"mask"], @[@"", @"circle", @"roundedRectangle"])) return false;
  *bytes = nextBytes; *pixels = nextPixels; return true;
}
}
