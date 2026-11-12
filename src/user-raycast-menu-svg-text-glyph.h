#pragma once
#include "user-raycast-menu-svg-geometry.h"
#include <memory>
#include <type_traits>
#include <utility>

namespace UserRaycastMenuSVGTextGlyph {
// Native adapters own their font and glyph resources behind this typed token.
// Geometry and planning never call platform font or drawing APIs.
struct Data { virtual ~Data()=default; };
struct Glyph {
  std::shared_ptr<const Data> data;
  UserRaycastMenuSVGGeometry::Box box{};
  double x=0,y=0;
};
inline bool valid(const Glyph& glyph) {
  using UserRaycastMenuSVGGeometry::bounded;
  const auto& b=glyph.box;
  return glyph.data && bounded(glyph.x) && bounded(glyph.y) && bounded(b.x) && bounded(b.y)
    && bounded(b.width) && bounded(b.height) && b.width>0 && b.height>0
    && bounded(b.x+b.width) && bounded(b.y+b.height);
}
template<class Sink,class=void> struct Receiver : std::false_type {};
template<class Sink> struct Receiver<Sink,std::void_t<decltype(std::declval<Sink&>().glyphReady(std::declval<const Glyph&>()))>> : std::true_type {};
}
