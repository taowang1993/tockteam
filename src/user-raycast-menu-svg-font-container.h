#pragma once
#include <cstddef>
#include <cstdint>
#include <functional>
#include <optional>
#include <utility>
#include <vector>
namespace UserRaycastMenuSVGFontContainer {
// Supplied-byte structural preflight, not font validation. This bounds our
// metadata walk and declared collection size, not CoreText's opaque work.
// Reservations are synchronous and spent even when a later record is invalid.
inline std::optional<size_t> inspect(const uint8_t *data, size_t size, const std::function<bool(size_t)>& reserve) {
  if (!data || size<12 || size>32*1024*1024 || !reserve || !reserve(1)) return {};
  auto word=[&](size_t offset) { return (unsigned(data[offset])<<8)|unsigned(data[offset+1]); };
  auto longword=[&](size_t offset) {
    return (uint32_t(data[offset])<<24)|(uint32_t(data[offset+1])<<16)|(uint32_t(data[offset+2])<<8)|uint32_t(data[offset+3]);
  };
  auto sfnt=[](uint32_t tag) { return tag==0x00010000 || tag==0x4f54544f || tag==0x74727565; };
  auto span=[&](size_t offset,size_t length) { return offset<=size && length<=size-offset; };
  uint32_t signature=longword(0);
  bool collection=signature==0x74746366; // ttcf
  size_t count=1;
  if (collection) {
    uint32_t version=longword(4); count=longword(8);
    if ((version!=0x00010000 && version!=0x00020000) || !count || count>256) return {};
    size_t end=12+4*count;
    if (!span(0,end+(version==0x00020000 ? 12 : 0))) return {};
    if (version==0x00020000) {
      uint32_t tag=longword(end),length=longword(end+4),offset=longword(end+8);
      if ((tag || length || offset) && (tag!=0x44534947 || !length || !span(offset,length))) return {};
    }
  } else if (!sfnt(signature)) return {};
  if (!reserve(count)) return {};
  std::vector<std::pair<size_t,size_t>> directories; directories.reserve(count);
  size_t cost=1+count;
  for (size_t index=0;index<count;++index) {
    size_t offset=collection ? longword(12+4*index) : 0;
    if (offset%4 || !span(offset,12) || !sfnt(longword(offset))) return {};
    size_t tables=word(offset+4);
    if (!tables || tables>4096 || !span(offset+12,16*tables) || tables>8192-cost) return {};
    cost+=tables;
    directories.emplace_back(offset+12,tables);
  }
  if (!reserve(cost-1-count)) return {};
  for (const auto& directory:directories) for (size_t index=0;index<directory.second;++index) {
    size_t record=directory.first+16*index;
    // TTC table offsets are relative to the entire file, allowing shared
    // tables. Tags, checksums and overlapping ranges are not interpreted.
    if (!span(longword(record+8),longword(record+12))) return {};
  }
  return count;
}
}
