#pragma once
#include "user-raycast-menu-svg-font.h"
#include "user-raycast-menu-svg-text-content.h"
#include "user-raycast-menu-svg-text-position.h"
#include "user-raycast-menu-svg-text-space.h"
#include "user-raycast-menu-svg-paint.h"

namespace UserRaycastMenuSVGTextOutline {
struct Glyph { NSRange commands; NSUInteger character; };
struct Shaped { NSArray *path; double advance; std::vector<Glyph> glyphs={}; };
struct Run { NSRange range; UserRaycastMenuSVGFont::Request font; double spacing; size_t source=0; };
struct Fill { NSRange commands; UserRaycastMenuSVGPaint::Solid color; };
struct Chunk { NSRange commands; std::vector<Fill> fills; };
using Painting=std::vector<Chunk>;
using Shaper=std::function<std::optional<Shaped>(NSString *,const std::vector<Run>&,
  const UserRaycastMenuSVGFont::Reserve&)>;
// A text outline uses the same path representation as ordinary shapes. Native
// shaping is synchronous and optional; Foundation observers never query fonts.
inline std::optional<UserRaycastMenuSVGPrimitives::Primitive> resolve(NSArray *nodes,NSUInteger index,
  const UserRaycastMenuSVGFont::Context& context,double width,double height,const Shaper& shape,
  const UserRaycastMenuSVGFont::Reserve& reserve,UserRaycastMenuSVGFont::Resolver& fonts,bool geometry=false,Painting *painting=nullptr) {
  using namespace UserRaycastMenuSVGGeometry;
  using UserRaycastMenuSVGPrimitives::Primitive;
  if (!shape || !reserve || index>=nodes.count || ![nodes[index][@"kind"] isEqual:@"text"]
    || !UserRaycastMenuSVGPrimitives::detail::finiteViewport(width,height)) return {};
  auto font=UserRaycastMenuSVGFont::request(context.style); if (!font) return {};
  // These baseline aliases all select the horizontal alphabetic baseline.
  // Other baseline tables remain unavailable.
  if (!UserRaycastMenuSVG::one(context.style[@"dominant-baseline"],@[@"auto",@"alphabetic"])) return {};
  auto content=UserRaycastMenuSVGTextContent::collect(nodes,index,reserve);
  if (!content) return {};
  std::array<std::optional<UserRaycastMenuSVGFont::Context>,512> contexts{};
  bool variedFill=false;
  contexts[index]=context;
  for (const auto& span:content->spans) {
    if (!contexts[span.node] || !reserve(1)) return {};
    for (id child in nodes[span.node][@"children"]) if ([child isKindOfClass:NSNumber.class]) {
      NSUInteger next=[child unsignedIntegerValue]; NSDictionary *node=nodes[next];
      if (![node[@"kind"] isEqual:@"tspan"]) continue;
      auto current=fonts.resolve(node,*contexts[span.node],geometry ? UserRaycastMenuSVGPrimitives::Purpose::TextGeometry : UserRaycastMenuSVGPrimitives::Purpose::Paint);
      if (!current || !reserve(0)) return {};
      NSDictionary *style=current->style;
      // Font and fill changes keep one attributed line. The aggregate path
      // remains the geometry source; a sidecar retains its paint ownership.
      if ([style[@"opacity"] doubleValue]!=1 || ![style[@"clip-path"] isEqual:@"none"] || ![style[@"mask"] isEqual:@"none"]
        || !UserRaycastMenuSVG::one(style[@"dominant-baseline"],@[@"auto",@"alphabetic"])
        || (node[@"transform"] && ![node[@"transform"] isEqual:@[@1,@0,@0,@1,@0,@0]])) return {};
      for (NSString *key in @[@"text-anchor",@"fill-rule",@"clip-rule",
          @"stroke",@"stroke-opacity",@"stroke-width",@"stroke-linecap",@"stroke-linejoin",@"stroke-miterlimit",@"stroke-dasharray",@"stroke-dashoffset",@"vector-effect"]) {
        // Stroke does not affect ink geometry. The ordinary paint visit still
        // requires matching stroke presentation before publishing the image.
        if (geometry && ([key hasPrefix:@"stroke"] || [key isEqual:@"vector-effect"])) continue;
        if (![style[key] isEqual:context.style[key]]) return {};
      }
      if (!geometry && ![style[@"color"] isEqual:context.style[@"color"]]) {
        auto original=UserRaycastMenuSVGPaint::solid(context.style[@"stroke"],context.style[@"color"],[context.style[@"stroke-opacity"] doubleValue]);
        auto changed=UserRaycastMenuSVGPaint::solid(style[@"stroke"],style[@"color"],[style[@"stroke-opacity"] doubleValue]);
        if (!original || !changed || original->none!=changed->none || original->rgba!=changed->rgba) return {};
      }
      for (NSString *key in @[@"fill",@"fill-opacity",@"color"])
        if (![style[key] isEqual:context.style[key]]) variedFill=true;
      contexts[next]=*current;
    }
  }
  std::array<std::optional<Run>,512> styles{};
  std::array<std::optional<UserRaycastMenuSVGPaint::Solid>,512> colors{};
  for (const auto& span:content->spans) {
    if (!contexts[span.node] || !reserve(1)) return {};
    const auto& current=*contexts[span.node];
    auto request=UserRaycastMenuSVGFont::request(current.style); if (!request) return {};
    double spacing=0; id raw=current.style[@"letter-spacing"];
    if (![raw isEqual:@"normal"]) {
      auto value=length([raw[0] doubleValue],[raw[1] UTF8String],0,request->size,current.ex.value_or(0));
      if (!value) return {}; spacing=*value;
    }
    styles[span.node]=Run{NSMakeRange(0,0),*request,spacing};
    if (variedFill && !geometry) {
      colors[span.node]=UserRaycastMenuSVGPaint::solid(current.style[@"fill"],current.style[@"color"],[current.style[@"fill-opacity"] doubleValue]);
      if (!colors[span.node] || !reserve(1)) return {};
    }
  }
  auto same=[](const Run& a,const Run& b) { return UserRaycastMenuSVGFont::same(a.font,b.font) && a.spacing==b.spacing; };
  auto characters=UserRaycastMenuSVGTextIndex::characters(content->units.data(),content->units.size(),reserve);
  if (!characters || !reserve(2*characters->size())) return {};
  std::vector<uint32_t> scalars; scalars.reserve(characters->size());
  for (const auto& character:*characters) scalars.push_back(character.scalar);
  auto tokens=UserRaycastMenuSVGTextSpace::collapse(scalars.data(),scalars.size(),reserve); if (!tokens) return {};
  auto bidi=[](uint32_t value) { return value==0x061c || (value>=0x200e && value<=0x200f)
    || (value>=0x202a && value<=0x202e) || (value>=0x2066 && value<=0x2069); };
  // These controls survive shaping but are not SVG-addressable characters.
  // Until their mapping is connected, omit the optional artwork instead of
  // assigning a later x/y entry to the wrong visible character.
  for (const auto& token:*tokens) if (bidi(token.scalar) || token.scalar==0x00ad) return {};
  // Trim the normal-mode line edges after collapsing the whole subtree.
  // Directional controls retain their source slots but do not stop trimming.
  for (size_t i=0;i<tokens->size();++i) {
    auto& token=(*tokens)[i]; if (!token.kept || bidi(token.scalar)) continue;
    if (token.scalar!=0x20) break; token.kept=false;
  }
  for (size_t i=tokens->size();i>0;--i) {
    auto& token=(*tokens)[i-1]; if (!token.kept || bidi(token.scalar)) continue;
    if (token.scalar!=0x20) break; token.kept=false;
  }
  std::vector<uint8_t> addressable; addressable.reserve(tokens->size());
  for (const auto& token:*tokens) addressable.push_back(token.kept);
  auto positions=UserRaycastMenuSVGTextPosition::resolve(nodes,*content,addressable,reserve); if (!positions) return {};
  NSMutableArray *path=[NSMutableArray array];
  NSMutableString *chunk=[NSMutableString string];
  std::vector<Run> runs;
  Painting painted;
  double x=0,y=0;
  auto flush=[&]() {
    if (!chunk.length) return true;
    bool zero=false,visible=false;
    for (const auto& run:runs) { if (run.font.size==0) zero=true; else visible=true; }
    if (zero && visible) return false;
    auto shaped=shape(chunk,runs,reserve);
    if (!reserve(0) || !shaped || !bounded(shaped->advance) || shaped->advance<0
      || !UserRaycastMenuSVG::array(shaped->path,32768)) return false;
    double anchor=[context.style[@"text-anchor"] isEqual:@"middle"] ? .5 : [context.style[@"text-anchor"] isEqual:@"end"] ? 1 : 0;
    double left=x-anchor*shaped->advance;
    if (!bounded(left) || !bounded(x+shaped->advance) || shaped->path.count>32768-path.count
      || !reserve(shaped->path.count)) return false;
    NSUInteger commandIndex=0,start=path.count;
    for (NSArray *command in shaped->path) {
      if (!UserRaycastMenuSVG::array(command,7) || !command.count || !UserRaycastMenuSVG::integer(command[0],0,3)) return false;
      NSUInteger kind=[command[0] unsignedIntegerValue],count=kind==2 ? 7 : kind==3 ? 1 : 3;
      if (!UserRaycastMenuSVG::tuple(command,count) || (!commandIndex++ && kind!=0)) return false;
      NSMutableArray *mapped=command.mutableCopy;
      for (NSUInteger i=1;i<command.count;i+=2) {
        double px=[command[i] doubleValue]+left,py=[command[i+1] doubleValue]+y;
        if (!bounded(px) || !bounded(py)) return false;
        mapped[i]=@(px); mapped[i+1]=@(py);
      }
      [path addObject:mapped.copy];
    }
    if (variedFill && !geometry) {
      if (shaped->glyphs.size()>4096 || !reserve(shaped->glyphs.size()+1)) return false;
      Chunk part{NSMakeRange(start,path.count-start),{}};
      NSUInteger covered=0;
      for (const auto& glyph:shaped->glyphs) {
        if (!glyph.commands.length || glyph.commands.location!=covered || glyph.commands.length>shaped->path.count-covered
          || glyph.character>=chunk.length || [[shaped->path objectAtIndex:covered][0] unsignedIntegerValue]!=0) return false;
        unichar unit=[chunk characterAtIndex:glyph.character]; if (unit>=0xdc00 && unit<=0xdfff) return false;
        auto owner=std::upper_bound(runs.begin(),runs.end(),glyph.character,[](NSUInteger offset,const Run& run) { return offset<run.range.location; });
        if (owner==runs.begin()) return false; --owner;
        if (glyph.character-owner->range.location>=owner->range.length || owner->source>=content->chunks.size()) return false;
        const auto& color=colors[content->chunks[owner->source].node]; if (!color) return false;
        if (!part.fills.empty() && part.fills.back().color.none==color->none && part.fills.back().color.rgba==color->rgba)
          part.fills.back().commands.length+=glyph.commands.length;
        else part.fills.push_back(Fill{NSMakeRange(start+covered,glyph.commands.length),*color});
        covered+=glyph.commands.length;
      }
      if (covered!=shaped->path.count) return false;
      if (part.commands.length) painted.push_back(std::move(part));
    }
    x+=shaped->advance; [chunk setString:@""]; runs.clear(); return true;
  };
  size_t sourceChunk=0;
  auto owner=[&](size_t offset) -> const Run * {
    while (sourceChunk<content->chunks.size() && offset>=content->chunks[sourceChunk].offset+content->chunks[sourceChunk].length) ++sourceChunk;
    if (sourceChunk>=content->chunks.size()) return nullptr;
    const auto& source=content->chunks[sourceChunk];
    if (offset<source.offset || source.node>=styles.size() || !styles[source.node]) return nullptr;
    return &*styles[source.node];
  };
  for (size_t i=0;i<tokens->size();++i) {
    if (!addressable[i]) continue;
    const auto& character=(*characters)[i];
    const Run *style=owner(character.offset); if (!style) return {};
    // TextPosition already rejects span boundaries inside a UTF-16 pair;
    // each retained scalar therefore has one unambiguous source font.
    const auto& position=positions->positions[i];
    if ((position.x || position.y) && !flush()) return {};
    auto coordinate=[&](const std::optional<UserRaycastMenuSVGTextPosition::Coordinate>& ref,NSString *axis,double basis,double& target) {
      if (!ref) return true;
      if (ref->node>=contexts.size() || !contexts[ref->node]) return false;
      const auto& declared=*contexts[ref->node];
      id tuple=nodes[ref->node][@"lengths"][axis][ref->index];
      auto value=length([tuple[0] doubleValue],[tuple[1] UTF8String],basis,[declared.style[@"font-size"][0] doubleValue],declared.ex.value_or(0));
      if (!value) return false; target=*value; return true;
    };
    if (!coordinate(position.x,@"x",width,x) || !coordinate(position.y,@"y",height,y)) return {};
    uint32_t scalar=(*tokens)[i].scalar;
    unichar units[2]; NSUInteger count=1;
    if (scalar<=0xffff) units[0]=unichar(scalar);
    else { scalar-=0x10000; units[0]=unichar(0xd800+(scalar>>10)); units[1]=unichar(0xdc00+(scalar&1023)); count=2; }
    if (!reserve(count)) return {};
    if (!runs.empty() && runs.back().source==sourceChunk && same(runs.back(),*style)) runs.back().range.length+=count;
    else { if (!reserve(1)) return {}; runs.push_back(Run{NSMakeRange(chunk.length,count),style->font,style->spacing,sourceChunk}); }
    [chunk appendString:[NSString stringWithCharacters:units length:count]];
  }
  if (!flush()) return {};
  if (painting) *painting=std::move(painted);
  Primitive result; if (path.count) { result.kind=UserRaycastMenuSVGPrimitives::Kind::Path; result.path=path.copy; }
  return result;
}
}
