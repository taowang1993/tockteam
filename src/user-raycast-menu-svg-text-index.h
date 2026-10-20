#pragma once
#include <cstddef>
#include <cstdint>
#include <functional>
#include <optional>
#include <vector>

namespace UserRaycastMenuSVGTextIndex {
struct Character { uint32_t scalar; size_t offset,length; };
// Raw scalar spans in supplied UTF-16, not final SVG addressable indices.
// XML admission, white-space/display filtering and shaping stay with callers.
// A valid pair is one scalar with two CoreText code units.
inline std::optional<std::vector<Character>> characters(const uint16_t *data,size_t size,const std::function<bool(size_t)>& reserve) {
  if (size>65536 || (!data && size) || !reserve || !reserve(1+size)) return {};
  std::vector<Character> result; result.reserve(size);
  for (size_t offset=0;offset<size;++offset) {
    uint32_t first=data[offset];
    if (first>=0xd800 && first<=0xdbff) {
      if (offset+1==size) return {};
      uint32_t second=data[offset+1];
      if (second<0xdc00 || second>0xdfff) return {};
      result.push_back(Character{0x10000+((first-0xd800)<<10)+(second-0xdc00),offset,2});
      ++offset;
    } else {
      if (first>=0xdc00 && first<=0xdfff) return {};
      result.push_back(Character{first,offset,1});
    }
  }
  return result;
}
}
