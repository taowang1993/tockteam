#pragma once
#include "user-raycast-menu-svg.h"
#include <cstdint>
#include <utility>

namespace UserRaycastMenuSVGTextContent {
struct Chunk { size_t node,child,offset,length; };
struct Span { size_t node,offset,length; };
struct Content { std::vector<uint16_t> units; std::vector<Chunk> chunks; std::vector<Span> spans; };
// Raw UTF-16 source ranges in one already validated Text subtree, not final
// scalar/addressable indices. Chunk boundaries retain source/style ownership;
// only the admitted Tspan text-content child is traversed. No Use expansion,
// whitespace, positioning, style resolution, font query or shaping occurs.
inline std::optional<Content> collect(NSArray *nodes,NSUInteger root,const std::function<bool(size_t)>& reserve) {
  if (!reserve || !UserRaycastMenuSVG::array(nodes,512) || root>=nodes.count
    || ![nodes[root] isKindOfClass:NSDictionary.class] || ![nodes[root][@"kind"] isEqual:@"text"]) return {};
  Content result; size_t slots=1;
  std::function<bool(NSUInteger,size_t)> visit=[&](NSUInteger index,size_t depth) {
    NSDictionary *node=nodes[index]; NSArray *children=node[@"children"];
    if (depth>32 || !UserRaycastMenuSVG::array(children,512) || !reserve(1)) return false;
    size_t span=result.spans.size(),offset=result.units.size();
    result.spans.push_back(Span{index,offset,0});
    for (NSUInteger child=0;child<children.count;++child) {
      if (++slots>512 || !reserve(1)) return false;
      id entry=children[child];
      if ([entry isKindOfClass:NSString.class]) {
        size_t length=[entry length],start=result.units.size();
        if (length>65536-start || !reserve(1+length)) return false;
        result.chunks.push_back(Chunk{index,child,start,length});
        result.units.resize(start+length);
        if (length) [entry getCharacters:result.units.data()+start range:NSMakeRange(0,length)];
      } else {
        if (!UserRaycastMenuSVG::integer(entry,0,double(nodes.count)-1)) return false;
        NSUInteger target=[entry unsignedIntegerValue];
        if (![nodes[target] isKindOfClass:NSDictionary.class]) return false;
        if ([nodes[target][@"kind"] isEqual:@"tspan"] && !visit(target,depth+1)) return false;
      }
    }
    result.spans[span].length=result.units.size()-offset;
    return true;
  };
  return visit(root,0) ? std::optional<Content>(std::move(result)) : std::nullopt;
}
}
