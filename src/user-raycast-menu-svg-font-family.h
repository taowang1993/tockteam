#pragma once
#include "user-raycast-menu-svg.h"
#include <string>

namespace UserRaycastMenuSVGFontFamily {
inline std::optional<std::string> key(id name) {
  // Bound the string before encoding or copying; the shared validator also
  // rejects ill-formed UTF-16, controls and more than 256 UTF-8 bytes.
  if (![name isKindOfClass:NSString.class] || [name length]>256 || !UserRaycastMenuSVG::text(name,256,true)) return {};
  NSMutableString *folded=[name mutableCopy]; if (!folded) return {};
  // CFLocaleGetSystem is the canonical root locale, not the user's locale.
  // Case folding alone does not normalize or strip accents/character width.
  CFStringFold((__bridge CFMutableStringRef)folded,kCFCompareCaseInsensitive,CFLocaleGetSystem());
  NSData *bytes=[folded dataUsingEncoding:NSUTF8StringEncoding allowLossyConversion:NO];
  if (!bytes || bytes.length>1024) return {};
  if (!bytes.length) return std::string{};
  // Literal byte equality avoids a platform comparison's normalization or
  // language tailoring. Quoted empty names and whitespace remain distinct.
  return std::string(static_cast<const char *>(bytes.bytes),bytes.length);
}
}
