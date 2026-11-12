#pragma once
#include "user-raycast-menu-svg.h"

namespace UserRaycastMenuSVGTextBaseline {
enum class Kind { Alphabetic, Middle, Central, Ideographic, Hanging, Mathematical, Before, After };
// SVG text's auto and retained legacy context values use the enclosing text
// baseline. At the Text root the horizontal default is alphabetic.
inline std::optional<Kind> resolve(NSString *value,std::optional<Kind> parent={}) {
  if (UserRaycastMenuSVG::one(value,@[@"auto",@"no-change",@"reset-size"])) return parent.value_or(Kind::Alphabetic);
  // Match modern SVG used behavior for the retained use-script keyword,
  // including non-Latin text; this is not SVG 1.1 script-table selection.
  if (UserRaycastMenuSVG::one(value,@[@"alphabetic",@"use-script"])) return Kind::Alphabetic;
  if ([value isEqual:@"middle"]) return Kind::Middle;
  if ([value isEqual:@"central"]) return Kind::Central;
  if ([value isEqual:@"ideographic"]) return Kind::Ideographic;
  if ([value isEqual:@"hanging"]) return Kind::Hanging;
  if ([value isEqual:@"mathematical"]) return Kind::Mathematical;
  if ([value isEqual:@"text-before-edge"]) return Kind::Before;
  if ([value isEqual:@"text-after-edge"]) return Kind::After;
  return {};
}
}
