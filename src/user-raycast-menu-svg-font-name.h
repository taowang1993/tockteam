#pragma once
#include "user-raycast-menu-svg-font-family.h"
#include <array>
#include <cstddef>
#include <cstdint>
#include <set>
#include <utility>
#include <vector>

namespace UserRaycastMenuSVGFontName {
// Naming kinds stay distinct until the platform adapter applies its family
// grouping policy. Input is supplied bytes, never a font path or descriptor.
struct Name { uint16_t id; std::string key; };
inline std::optional<std::vector<Name>> read(const uint8_t *data, size_t size, size_t& work) {
  if (!data || size<6 || size>65536 || work>8192) return {};
  auto word=[&](size_t offset) { return uint16_t((unsigned(data[offset])<<8)|unsigned(data[offset+1])); };
  size_t version=word(0),count=word(2),storage=word(4);
  if (version>1 || count>512) return {};
  size_t recordsEnd=6+count*12,end=recordsEnd,tags=0;
  if (end>size) return {};
  if (version==1) {
    if (size-end<2) return {};
    tags=word(end); end+=2;
    if (tags>128 || tags>(size-end)/4) return {};
    end+=tags*4;
  }
  if (storage<end || storage>size || count+tags>8192-work) return {};
  auto span=[&](size_t offset, size_t length) { return offset<=size-storage && length<=size-storage-offset; };
  // Preflight the entire table, including ignored names and language tags.
  // No prefix aliases or work are published if any storage range is invalid.
  for (size_t index=0;index<count;++index) {
    size_t record=6+index*12;
    if (!span(word(record+10),word(record+8))) return {};
  }
  for (size_t index=0;index<tags;++index) {
    size_t record=recordsEnd+2+index*4;
    if (!span(word(record+2),word(record))) return {};
  }
  std::vector<Name> result; result.reserve(count);
  std::set<std::pair<uint16_t,std::string>> seen;
  for (size_t index=0;index<count;++index) {
    size_t record=6+index*12;
    uint16_t platform=word(record),encoding=word(record+2),language=word(record+4),id=word(record+6);
    if ((id!=1 && id!=16 && id!=21) || (language>=0x8000 && (version!=1 || size_t(language-0x8000)>=tags))) continue;
    size_t length=word(record+8),offset=storage+word(record+10);
    NSString *name=nil;
    if ((platform==0 && encoding<=4) || (platform==3 && (encoding==0 || encoding==1 || encoding==10))) {
      // Construct code units explicitly: a leading U+FEFF is name content,
      // not an instruction to strip a BOM or switch the table's byte order.
      // Bound before decoding even when many records share the same span.
      if (!length || length>512 || length%2) continue;
      std::array<unichar,256> units;
      for (size_t unit=0;unit<length/2;++unit) units[unit]=word(offset+unit*2);
      name=[[NSString alloc] initWithCharacters:units.data() length:length/2];
    } else if (platform==1 && encoding==0 && language==0) {
      // Other Mac Roman language variants need an explicit encoding map.
      if (!length || length>256) continue;
      name=[[NSString alloc] initWithBytes:data+offset length:length encoding:NSMacOSRomanStringEncoding];
    }
    auto key=UserRaycastMenuSVGFontFamily::key(name);
    if (!key || key->empty() || !seen.emplace(id,*key).second) continue;
    result.push_back(Name{id,std::move(*key)});
  }
  // Record and tag counts account for ignored/invalid strings too. BCP 47
  // validation and platform family-group preference are outside this reader.
  work+=count+tags;
  return result;
}
}
