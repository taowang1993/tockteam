#pragma once
#include <cstddef>
#include <cstdint>
#include <functional>
#include <optional>
#include <vector>

namespace UserRaycastMenuSVGTextSpace {
struct Token { uint32_t scalar; bool kept; };
inline bool bidiControl(uint32_t value) {
  return value==0x061c || (value>=0x200e && value<=0x200f)
    || (value>=0x202a && value<=0x202e) || (value>=0x2066 && value<=0x2069);
}
// Initial normal-mode Phase I only, across one complete text subtree.
// Tokens retain raw source indices; kept is not final SVG addressability.
// Remaining line feeds become spaces by explicit UA policy. Line trimming,
// language heuristics, bidi layout, XML admission and shaping stay separate.
inline std::optional<std::vector<Token>> collapse(const uint32_t *data,size_t size,const std::function<bool(size_t)>& reserve) {
  if (size>65536 || (!data && size) || !reserve || !reserve(1+size)) return {};
  std::vector<Token> result; result.reserve(size);
  std::optional<size_t> selected;
  bool lineFeed=false;
  // Unicode 17 Bidi_Control: retained for later shaping, transparent here.
  for (size_t index=0;index<size;++index) {
    uint32_t scalar=data[index];
    if (scalar>0x10ffff || (scalar>=0xd800 && scalar<=0xdfff)) return {};
    if (scalar==0x20 || scalar==9 || scalar==13 || scalar==10) {
      result.push_back(Token{0x20,false});
      if (!selected || (scalar==10 && !lineFeed)) {
        if (selected) result[*selected].kept=false;
        selected=index; result.back().kept=true;
      }
      if (scalar==10) lineFeed=true;
    } else {
      result.push_back(Token{scalar,true});
      if (!bidiControl(scalar)) { selected.reset(); lineFeed=false; }
    }
  }
  return result;
}
}
