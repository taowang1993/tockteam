#pragma once
#include "user-raycast-menu-svg-text-content.h"
#include "user-raycast-menu-svg-text-index.h"
#include <algorithm>

namespace UserRaycastMenuSVGTextPosition {
struct Coordinate { size_t node,index; };
struct Position { std::optional<Coordinate> x,y; };
struct Result {
  std::vector<UserRaycastMenuSVGTextIndex::Character> characters;
  std::vector<Position> positions;
};
// Content must come from collect on these same validated nodes. The caller
// supplies final per-code-point addressability after layout; this helper only
// maps x/y list ownership. It does not trim, shape, infer anchors or evaluate
// lengths: each reference retains its declaring node for later em/ex/% context.
inline std::optional<Result> resolve(NSArray *nodes,const UserRaycastMenuSVGTextContent::Content& content,
  const std::vector<uint8_t>& addressable,const std::function<bool(size_t)>& reserve) {
  if (!reserve || !UserRaycastMenuSVG::array(nodes,512) || content.spans.empty()
    || content.spans.size()>512 || addressable.size()>65536) return {};
  auto characters=UserRaycastMenuSVGTextIndex::characters(content.units.data(),content.units.size(),reserve);
  if (!characters || addressable.size()!=characters->size()) return {};
  size_t units=content.units.size(),count=characters->size();
  // Reserve rank entries, mask/output work and addressed-index storage before
  // scanning the mask or growing any of those buffers. This is logical work,
  // not an exact allocator-byte claim. TextIndex reserves its own raw map.
  if (!reserve(1+units+3*count)) return {};
  for (uint8_t flag:addressable) if (flag>1) return {};
  Result result{std::move(*characters),std::vector<Position>(count)};
  std::vector<size_t> ranks(units+1),addressed; addressed.reserve(count);
  for (size_t index=0;index<count;++index) {
    const auto& character=result.characters[index];
    for (size_t unit=0;unit<character.length;++unit) ranks[character.offset+unit]=addressed.size();
    if (addressable[index]) addressed.push_back(index);
    ranks[character.offset+character.length]=addressed.size();
  }
  auto boundary=[&](size_t offset) {
    return offset==units || content.units[offset]<0xdc00 || content.units[offset]>0xdfff;
  };
  // Preorder preserves ancestor references until a descendant supplies a value
  // for the same axis. Prefix ranks avoid rescanning discarded characters for
  // every ancestor. At most two 256-entry lists are applied per visited span;
  // the shared reservation callback remains the cumulative admission limit.
  for (size_t spanIndex=0;spanIndex<content.spans.size();++spanIndex) {
    if (!reserve(1)) return {};
    const auto& span=content.spans[spanIndex];
    if (span.node>=nodes.count || span.offset>units || span.length>units-span.offset
      || !boundary(span.offset) || !boundary(span.offset+span.length)
      || (spanIndex==0 && (span.offset || span.length!=units))) return {};
    NSDictionary *node=nodes[span.node];
    if (![node isKindOfClass:NSDictionary.class] || ![node[@"kind"] isEqual:(spanIndex ? @"tspan" : @"text")]) return {};
    size_t start=ranks[span.offset],length=ranks[span.offset+span.length]-start;
    for (NSString *axis in @[@"x",@"y"]) {
      id list=node[@"lengths"][axis]; if (!list) continue;
      if (!UserRaycastMenuSVG::array(list,256) || ![list count]) return {};
      size_t applied=std::min(length,size_t([list count]));
      if (applied && !reserve(applied)) return {};
      for (size_t index=0;index<applied;++index) {
        auto& position=result.positions[addressed[start+index]];
        ([axis isEqual:@"x"] ? position.x : position.y)=Coordinate{span.node,index};
      }
    }
  }
  return result;
}
}
