import assert from 'node:assert/strict'
import type { ChildProcess } from 'node:child_process'
import { chmodSync, existsSync, lstatSync, mkdirSync, mkdtempSync, renameSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import { userRaycastSVGModel } from '../src/user-raycast-svg-model.ts'
// @ts-expect-error First-party compiler resolver is JavaScript-only.
import { userRaycastMacToolchain } from '../scripts/user-raycast-applications-build.mjs'
import { spawnOwnedChild as spawn, stopOwnedChild, hasOwnedChildRetired } from '../src/user-raycast-process.ts'

const nativeSource = String.raw`#import <Foundation/Foundation.h>
#include "user-raycast-menu-svg-walk.h"
#include <iostream>
#include <limits>
#include <memory>
#include <string>
using namespace UserRaycastMenuSVGFont;
namespace Font=UserRaycastMenuSVGFont;
struct FakeGlyphData final : UserRaycastMenuSVGTextGlyph::Data { NSUInteger character=0; };
struct OtherGlyphData final : UserRaycastMenuSVGTextGlyph::Data {};
struct DataSink {
  NSMutableArray *paints=[NSMutableArray array], *clips=[NSMutableArray array], *silhouettes=[NSMutableArray array], *opacities=[NSMutableArray array], *strokeWidths=[NSMutableArray array], *fills=[NSMutableArray array], *draws=[NSMutableArray array], *nativeGlyphs=[NSMutableArray array], *events=[NSMutableArray array];
  static NSArray *matrix(const UserRaycastMenuSVGGeometry::Matrix& value) {
    return @[@(value[0]),@(value[1]),@(value[2]),@(value[3]),@(value[4]),@(value[5])];
  }
  static NSArray *box(const UserRaycastMenuSVGGeometry::Box& value) {
    return @[@(value.x),@(value.y),@(value.width),@(value.height)];
  }
  static NSArray *path(const UserRaycastMenuSVGPrimitives::Primitive& primitive) {
    return primitive.path ?: @[];
  }
  bool push(const std::optional<UserRaycastMenuSVGLayout::Clip>& clip,double opacity) {
    [opacities addObject:@(opacity)];
    if (clip) [clips addObject:@{@"box":box(clip->box),@"matrix":matrix(clip->matrix)}];
    return true;
  }
  void pop(bool) {}
  bool empty() { return true; }
  bool silhouette(const UserRaycastMenuSVGPrimitives::Primitive& primitive,const UserRaycastMenuSVGGeometry::Matrix& transform,bool stroke) {
    [silhouettes addObject:@{@"path":path(primitive),@"matrix":matrix(transform),@"stroke":@(stroke)}]; return true;
  }
  template<class Draw> bool intersect(Draw draw) { return draw(*this); }
  template<class Mask,class Target> bool masked(Mask mask,Target target) { return mask(*this) && target(*this); }
  bool image(const UserRaycastMenuSVGImage::Placement&,const UserRaycastMenuSVGGeometry::Matrix&,NSString *) { return false; }
  static NSDictionary *paintInfo(const UserRaycastMenuSVGGradient::Paint& value) {
    using UserRaycastMenuSVGGradient::Kind;
    NSString *kind=value.kind==Kind::None ? @"none" : value.kind==Kind::Solid ? @"solid" : value.kind==Kind::Linear ? @"linear" : @"radial";
    NSMutableDictionary *info=[NSMutableDictionary dictionaryWithObject:kind forKey:@"kind"];
    if (value.kind==Kind::Solid) {
      const auto& c=value.color.rgba; info[@"color"]=@[@(c[0]),@(c[1]),@(c[2]),@(c[3])];
    } else if (value.kind!=Kind::None) {
      NSMutableArray *geometry=[NSMutableArray array]; for (double item:value.geometry) [geometry addObject:@(item)];
      NSMutableArray *stops=[NSMutableArray array]; for (const auto& stop:value.stops) [stops addObject:@[@(stop.offset),@[@(stop.rgba[0]),@(stop.rgba[1]),@(stop.rgba[2]),@(stop.rgba[3])]]];
      info[@"matrix"]=matrix(value.matrix); info[@"geometry"]=geometry; info[@"stops"]=stops;
    }
    return info.copy;
  }
  bool paint(const UserRaycastMenuSVGPrimitives::Primitive& primitive,const UserRaycastMenuSVGGeometry::Matrix& transform,
      const UserRaycastMenuSVGGradient::Paint& fill,const UserRaycastMenuSVGGradient::Paint& stroke,const UserRaycastMenuSVGPaint::Stroke& metrics,bool,UserRaycastMenuSVGWalk::Budget&) {
    if (fill.kind==UserRaycastMenuSVGGradient::Kind::Solid) { const auto& c=fill.color.rgba; [fills addObject:@[@(c[0]),@(c[1]),@(c[2]),@(c[3])]]; }
    [events addObject:@{@"kind":@"path",@"fill":paintInfo(fill)}];
    [draws addObject:@{@"fill":paintInfo(fill),@"stroke":paintInfo(stroke),@"strokeWidth":@(stroke.kind==UserRaycastMenuSVGGradient::Kind::None ? 0 : metrics.width)}];
    [paints addObject:@{@"path":path(primitive),@"matrix":matrix(transform)}]; [strokeWidths addObject:@(metrics.width)]; return true;
  }
  bool glyphReady(const UserRaycastMenuSVGTextGlyph::Glyph& value) {
    return static_cast<bool>(std::dynamic_pointer_cast<const FakeGlyphData>(value.data));
  }
  bool glyph(const UserRaycastMenuSVGTextGlyph::Glyph& value,const UserRaycastMenuSVGGeometry::Matrix& transform,
      const UserRaycastMenuSVGGradient::Paint& paint,double alpha) {
    auto data=std::dynamic_pointer_cast<const FakeGlyphData>(value.data); if (!data) return false;
    NSDictionary *record=@{@"character":@(data->character),@"position":@[@(value.x),@(value.y)],@"box":box(value.box),@"matrix":matrix(transform),@"paint":paintInfo(paint),@"alpha":@(alpha)};
    [nativeGlyphs addObject:record]; [events addObject:@{@"kind":@"glyph",@"character":@(data->character),@"paint":paintInfo(paint)}];
    return true;
  }
};
static NSString *baselineName(UserRaycastMenuSVGTextBaseline::Kind value) {
  using UserRaycastMenuSVGTextBaseline::Kind;
  switch (value) {
    case Kind::Alphabetic: return @"alphabetic";
    case Kind::Middle: return @"middle";
    case Kind::Central: return @"central";
    case Kind::Ideographic: return @"ideographic";
    case Kind::Hanging: return @"hanging";
    case Kind::Mathematical: return @"mathematical";
    case Kind::Before: return @"text-before-edge";
    case Kind::After: return @"text-after-edge";
  }
  return @"unknown";
}
int main() {
  std::string line;
  while (std::getline(std::cin,line)) { @autoreleasepool {
    NSData *data=[NSData dataWithBytes:line.data() length:line.size()];
    NSDictionary *row=[NSJSONSerialization JSONObjectWithData:data options:0 error:nil];
    NSData *modelData=[NSJSONSerialization dataWithJSONObject:row[@"model"] options:0 error:nil];
    auto model=UserRaycastMenuSVG::read(modelData);
    NSMutableArray *calls=[NSMutableArray array], *reservations=[NSMutableArray array], *shapedText=[NSMutableArray array], *baselines=[NSMutableArray array];
    Font::Reserve expired; bool lateReserve=false;
    UserRaycastMenuSVGTextOutline::Shaper shape=[&](NSString *text,const std::vector<UserRaycastMenuSVGTextOutline::Run>& styles,const Font::Reserve& reserve) -> std::optional<UserRaycastMenuSVGTextOutline::Shaped> {
      [shapedText addObject:text.copy];
      for (const auto& style:styles) {
        [baselines addObject:baselineName(style.baseline)];
        NSMutableArray *families=[NSMutableArray array]; for (NSDictionary *item in style.font.family) [families addObject:item[@"name"]];
        [calls addObject:@{@"text":[text substringWithRange:style.range],@"size":@(style.font.size),@"weight":@(style.font.weight),@"families":families,@"spacing":@(style.spacing)}];
      }
      if ([row[@"reserveFailure"] boolValue]) {
        bool accepted=reserve(9000); [reservations addObject:@(accepted)];
        bool afterFailure=reserve(0); [reservations addObject:@(afterFailure)];
        expired=reserve;
      } else { bool accepted=reserve(1); [reservations addObject:@(accepted)]; }
      if ([row[@"malformedPath"] boolValue])
        return UserRaycastMenuSVGTextOutline::Shaped{@[@[@1,@1,@0]],4};
      NSMutableArray *path=[NSMutableArray array]; double x=0;
      std::vector<UserRaycastMenuSVGTextOutline::Glyph> glyphs;
      for (const auto& style:styles) {
        if (!style.font.size) continue;
        for (NSUInteger offset=0;offset<style.range.length;) {
          const NSUInteger character=style.range.location+offset;
          const unichar leading=[text characterAtIndex:character];
          NSUInteger units=1;
          if (leading>=0xd800 && leading<=0xdbff && character+1<text.length) {
            const unichar trailing=[text characterAtIndex:character+1];
            if (trailing>=0xdc00 && trailing<=0xdfff) units=2;
          }
          const bool directionControl=leading==0x061c || (leading>=0x200e && leading<=0x200f)
            || (leading>=0x202a && leading<=0x202e) || (leading>=0x2066 && leading<=0x2069);
          const bool softHyphen=leading==0x00ad;
          if (directionControl || softHyphen) { offset+=units; continue; }
          if ([row[@"ligature"] boolValue] && units==1 && offset+1<style.range.length
            && [[text substringWithRange:NSMakeRange(character,2)] isEqual:@"fi"]) units=2;
          const double glyphX=([row[@"overlapGlyphs"] boolValue] && glyphs.size()==1) ? 0 : x;
          if ([row[@"deferredGlyphs"] boolValue] && leading=='B') {
            UserRaycastMenuSVGGeometry::Box box{glyphX,0,1,2}; double originX=glyphX; NSUInteger glyphCharacter=character;
            NSString *fault=row[@"glyphFault"];
            if ([fault isEqual:@"negative-box"]) box.width=-1;
            else if ([fault isEqual:@"nonfinite-box"]) box.x=std::numeric_limits<double>::infinity();
            else if ([fault isEqual:@"out-of-range-character"]) glyphCharacter=text.length+1;
            std::shared_ptr<const UserRaycastMenuSVGTextGlyph::Data> data;
            if ([fault isEqual:@"token"]) data=std::make_shared<OtherGlyphData>();
            else { auto fake=std::make_shared<FakeGlyphData>(); fake->character=glyphCharacter; data=fake; }
            glyphs.push_back({NSMakeRange(path.count,0),glyphCharacter,UserRaycastMenuSVGTextGlyph::Glyph{data,box,originX,0}});
          } else {
            glyphs.push_back({NSMakeRange(path.count,5),character});
            [path addObjectsFromArray:@[@[@0,@(glyphX),@0],@[@1,@(glyphX+1),@0],@[@1,@(glyphX+1),@2],@[@1,@(glyphX),@2],@[@3]]];
          }
          x+=4+style.spacing;
          offset+=units;
        }
      }
      NSString *glyphFault=row[@"malformedGlyphs"];
      if ([glyphFault isEqual:@"gap"] && glyphs.size()>1) glyphs[1].commands.location+=1;
      else if ([glyphFault isEqual:@"overlap"] && glyphs.size()>1) glyphs[1].commands.location-=1;
      else if ([glyphFault isEqual:@"too-long"] && !glyphs.empty()) glyphs[0].commands.length=path.count+1;
      else if ([glyphFault isEqual:@"non-move"] && path.count>5) path[5]=@[@1,@4,@0];
      else if ([glyphFault isEqual:@"low-surrogate"] && glyphs.size()>1) glyphs[1].character+=1;
      else if ([glyphFault isEqual:@"interleaved-effect"] && glyphs.size()>2) std::swap(glyphs[0].character,glyphs[1].character);
      return UserRaycastMenuSVGTextOutline::Shaped{path.copy,x,std::move(glyphs)};
    };
    DataSink sink; bool walked=model && UserRaycastMenuSVGWalk::walk(*model,sink,{},shape);
    if (expired) lateReserve=expired(0);
    NSDictionary *output=@{@"read":@(model.has_value()),@"walk":@(walked),@"calls":calls,@"shapedText":shapedText,@"baselines":baselines,@"reservations":reservations,@"lateReserve":@(lateReserve),
      @"paints":sink.paints,@"clips":sink.clips,@"silhouettes":sink.silhouettes,@"opacities":sink.opacities,@"strokeWidths":sink.strokeWidths,@"fills":sink.fills,@"draws":sink.draws,@"nativeGlyphs":sink.nativeGlyphs,@"events":sink.events};
    NSData *encoded=[NSJSONSerialization dataWithJSONObject:output options:0 error:nil];
    if (!encoded) { std::cout << "null\n"; continue; }
    std::cout.write(static_cast<const char *>(encoded.bytes),encoded.length); std::cout << '\n';
  }}
  return 0;
}`

type Vector = Readonly<{ name: string; svg: string; read: boolean; walk: boolean; calls?: readonly unknown[]; shapedText?: readonly string[]; baselines?: readonly string[]; paints?: readonly unknown[]; fills?: readonly (readonly number[])[]; strokeWidths?: readonly number[]; opacities?: readonly number[]; clipWidth?: number; clipHeight?: number; clipY?: number; silhouettePath?: readonly unknown[]; reserveFailure?: boolean; malformedPath?: boolean; ligature?: boolean; admittedDashEntries?: number; overlapGlyphs?: boolean; draws?: readonly unknown[]; nativeGlyphs?: readonly unknown[]; nativeGlyphCount?: number; nativeGlyphAlphas?: readonly number[]; nativeGlyphStopAlphas?: readonly number[]; nativeGlyphColorAlphas?: readonly number[]; events?: readonly unknown[]; deferredGlyphs?: boolean; glyphFault?: 'token' | 'negative-box' | 'nonfinite-box' | 'out-of-range-character'; malformedGlyphs?: 'gap' | 'overlap' | 'too-long' | 'non-move' | 'low-surrogate' | 'interleaved-effect' }>
type Observation = Readonly<{ read: boolean; walk: boolean; calls: readonly Record<string, unknown>[]; shapedText: readonly string[]; baselines: readonly string[]; reservations: readonly boolean[]; lateReserve: boolean; paints: readonly Record<string, unknown>[]; clips: readonly Record<string, unknown>[]; silhouettes: readonly Record<string, unknown>[]; opacities: readonly number[]; strokeWidths: readonly number[]; fills: readonly (readonly number[])[]; draws: readonly Record<string, unknown>[]; nativeGlyphs: readonly Record<string, unknown>[]; events: readonly Record<string, unknown>[] }>
const directionControls = ['\u061c', '\u200e', '\u200f', '\u202a', '\u202b', '\u202c', '\u202d', '\u202e', '\u2066', '\u2067', '\u2068', '\u2069']
const retainedControls = [...directionControls, '\u00ad']
const vectors: readonly Vector[] = [
  ...retainedControls.map((control): Vector => ({
    name: `retained U+${control.codePointAt(0)!.toString(16)} consumes one slot with no paint`,
    svg: `<svg><text x="3 20" y="5 5" fill="red"><tspan fill="blue">${control}</tspan>A</text></svg>`,
    read: true, walk: true, shapedText: [control, 'A'], fills: [[1, 0, 0, 1]],
    paints: [{ path: [[0, 20, 5], [1, 21, 5], [1, 21, 7], [1, 20, 7], [3]], matrix: [1, 0, 0, -1, 0, 32] }],
  })),
  { name: 'unused inherited stroke dashes do not consume each colored fill budget', svg: '<svg><text stroke="none" stroke-dasharray="' + Array.from({ length: 256 }, () => 1).join(' ') + '">' + Array.from({ length: 20 }, (_, i) => `<tspan fill="${i % 2 ? 'blue' : 'red'}">A</tspan>`).join('') + '</text></svg>', read: true, walk: true, admittedDashEntries: 256, shapedText: ['A'.repeat(20)] },
  { name: 'explicit Tspan gradient uses its shadow rather than the inherited fill scope', svg: '<svg><defs><g id="copy"><defs><linearGradient id="g"><stop offset="0" stop-color="currentColor"/><stop offset="1" stop-color="#00ff00"/></linearGradient></defs><text y="4">A<tspan fill="url(#g)">B</tspan></text></g></defs><use href="#copy" color="blue" fill="red"/></svg>', read: true, walk: true,
    draws: [{ fill: { kind: 'solid', color: [1, 0, 0, 1] }, stroke: { kind: 'none' }, strokeWidth: 0 }, { fill: { kind: 'linear', matrix: [5, 0, 0, 2, 0, 4], geometry: [0, 0, 1, 0, 0], stops: [[0, [0, 0, 1, 1]], [1, [0, 1, 0, 1]]] }, stroke: { kind: 'none' }, strokeWidth: 0 }] },
  { name: 'repeated positioned chunks reserve cached gradient copies before painting', svg: '<svg><defs><linearGradient id="cached">' + Array.from({ length: 224 }, (_, i) => `<stop offset="${i / 223}" stop-color="${i % 2 ? 'blue' : 'red'}"/>`).join('') + '</linearGradient></defs><text fill="url(#cached)" x="' + Array.from({ length: 40 }, (_, i) => i).join(' ') + '">' + 'A'.repeat(40) + '</text></svg>', read: true, walk: false, paints: [] },
  { name: 'repeated gradient presentations exhaust cumulative work before painting', svg: '<svg><defs><linearGradient id="large">' + Array.from({ length: 224 }, (_, i) => `<stop offset="${i / 223}" stop-color="${i % 2 ? 'blue' : 'red'}"/>`).join('') + '</linearGradient></defs><text>' + Array.from({ length: 20 }, (_, i) => `<tspan fill="url(#large)" fill-opacity="${1 - (i + 1) / 40}">A</tspan>`).join('') + '</text></svg>', read: true, walk: false, paints: [] },
  { name: 'Tspan object-bounds gradient uses whole-text bounds', svg: '<svg><defs><linearGradient id="g"><stop offset="0" stop-color="red"/><stop offset="1" stop-color="blue"/></linearGradient></defs><text y="4" fill="red">A<tspan fill="url(#g)">B</tspan></text></svg>', read: true, walk: true,
    draws: [{ fill: { kind: 'solid', color: [1, 0, 0, 1] }, stroke: { kind: 'none' }, strokeWidth: 0 }, { fill: { kind: 'linear', matrix: [5, 0, 0, 2, 0, 4], geometry: [0, 0, 1, 0, 0], stops: [[0, [1, 0, 0, 1]], [1, [0, 0, 1, 1]]] }, stroke: { kind: 'none' }, strokeWidth: 0 }] },
  { name: 'root gradient retains the whole text box beside a solid Tspan', svg: '<svg><defs><linearGradient id="g"><stop offset="0" stop-color="red"/><stop offset="1" stop-color="blue"/></linearGradient></defs><text y="4" fill="url(#g)">A<tspan fill="#00ff00">B</tspan></text></svg>', read: true, walk: true,
    draws: [{ fill: { kind: 'linear', matrix: [5, 0, 0, 2, 0, 4], geometry: [0, 0, 1, 0, 0], stops: [[0, [1, 0, 0, 1]], [1, [0, 0, 1, 1]]] }, stroke: { kind: 'none' }, strokeWidth: 0 }, { fill: { kind: 'solid', color: [0, 1, 0, 1] }, stroke: { kind: 'none' }, strokeWidth: 0 }] },
  { name: 'local gradient definition inherits the active use shadow color', svg: '<svg><defs><g id="copy"><defs><linearGradient id="g"><stop offset="0" stop-color="currentColor"/><stop offset="1" stop-color="blue"/></linearGradient></defs><text y="4" fill="url(#g)">A<tspan fill="#00ff00">B</tspan></text></g></defs><use href="#copy" color="red"/></svg>', read: true, walk: true,
    draws: [{ fill: { kind: 'linear', matrix: [5, 0, 0, 2, 0, 4], geometry: [0, 0, 1, 0, 0], stops: [[0, [1, 0, 0, 1]], [1, [0, 0, 1, 1]]] }, stroke: { kind: 'none' }, strokeWidth: 0 }, { fill: { kind: 'solid', color: [0, 1, 0, 1] }, stroke: { kind: 'none' }, strokeWidth: 0 }] },
  { name: 'overlapping glyphs finish their fills before the shared translucent stroke', svg: '<svg><text fill="red" stroke="blue" stroke-width="2" stroke-opacity=".5">A<tspan fill="#00ff00">B</tspan></text></svg>', read: true, walk: true, overlapGlyphs: true,
    draws: [{ fill: { kind: 'solid', color: [1, 0, 0, 1] }, stroke: { kind: 'none' }, strokeWidth: 0 }, { fill: { kind: 'solid', color: [0, 1, 0, 1] }, stroke: { kind: 'none' }, strokeWidth: 0 }, { fill: { kind: 'none' }, stroke: { kind: 'solid', color: [0, 0, 1, .5] }, strokeWidth: 2 }] },
  { name: 'Tspan currentColor strokes use their own computed width and retain one shaped chunk', svg: '<svg><text fill="none" stroke="currentColor" color="red" stroke-width="2">A<tspan color="blue" stroke-width="3">B</tspan></text></svg>', read: true, walk: true, shapedText: ['AB'], strokeWidths: [2, 3], fills: [] },
  { name: 'Tspan gradient fill keeps the shared shaped geometry', svg: '<svg><defs><linearGradient id="g"><stop stop-color="red"/><stop offset="1" stop-color="blue"/></linearGradient></defs><text>A<tspan fill="url(#g)">B</tspan></text></svg>', read: true, walk: true, shapedText: ['AB'] },
  { name: 'solid Tspan fills retain one centered shaping chunk and exact paint ownership', svg: '<svg><text x="10" y="8" text-anchor="middle" fill="red">A<tspan fill="blue">B</tspan></text></svg>', read: true, walk: true,
    shapedText: ['AB'], fills: [[1, 0, 0, 1], [0, 0, 1, 1]],
    paints: [{ path: [[0, 6, 8], [1, 7, 8], [1, 7, 10], [1, 6, 10], [3]], matrix: [1, 0, 0, -1, 0, 32] }, { path: [[0, 10, 8], [1, 11, 8], [1, 11, 10], [1, 10, 10], [3]], matrix: [1, 0, 0, -1, 0, 32] }] },
  { name: 'currentColor and fill opacity belong to the source Tspan', svg: '<svg><text fill="currentColor" color="red">A<tspan color="blue" fill-opacity=".5">B</tspan>C</text></svg>', read: true, walk: true,
    shapedText: ['ABC'], fills: [[1, 0, 0, 1], [0, 0, 1, .5], [1, 0, 0, 1]] },
  { name: 'many-to-one glyph ownership retains source fill and whole-chunk anchor', svg: '<svg><text x="10" y="8" text-anchor="middle" fill="red">fi<tspan fill="blue">B</tspan></text></svg>', read: true, walk: true, ligature: true, shapedText: ['fiB'], fills: [[1, 0, 0, 1], [0, 0, 1, 1]],
    paints: [{ path: [[0, 6, 8], [1, 7, 8], [1, 7, 10], [1, 6, 10], [3]], matrix: [1, 0, 0, -1, 0, 32] }, { path: [[0, 10, 8], [1, 11, 8], [1, 11, 10], [1, 10, 10], [3]], matrix: [1, 0, 0, -1, 0, 32] }] },
  { name: 'plain text maps its baseline and glyph outline exactly', svg: '<svg><text x="3" y="5">A</text></svg>', read: true, walk: true,
    calls: [{ text: 'A', size: 16, weight: 400, families: ['serif'], spacing: 0 }],
    paints: [{ path: [[0, 3, 5], [1, 4, 5], [1, 4, 7], [1, 3, 7], [3]], matrix: [1, 0, 0, -1, 0, 32] }] },
  { name: 'middle anchor offsets by half the shaped advance', svg: '<svg><text x="10" y="8" text-anchor="middle">AB</text></svg>', read: true, walk: true,
    paints: [{ path: [[0, 6, 8], [1, 7, 8], [1, 7, 10], [1, 6, 10], [3], [0, 10, 8], [1, 11, 8], [1, 11, 10], [1, 10, 10], [3]], matrix: [1, 0, 0, -1, 0, 32] }] },
  { name: 'end anchor offsets by the full shaped advance', svg: '<svg><text x="10" y="8" text-anchor="end">AB</text></svg>', read: true, walk: true,
    paints: [{ path: [[0, 2, 8], [1, 3, 8], [1, 3, 10], [1, 2, 10], [3], [0, 6, 8], [1, 7, 8], [1, 7, 10], [1, 6, 10], [3]], matrix: [1, 0, 0, -1, 0, 32] }] },
  { name: 'later inline anchor changes do not split or re-anchor a shared chunk', svg: '<svg><text x="10" y="8">A<tspan text-anchor="end">B</tspan></text></svg>', read: true, walk: true, shapedText: ['AB'],
    paints: [{ path: [[0, 10, 8], [1, 11, 8], [1, 11, 10], [1, 10, 10], [3], [0, 14, 8], [1, 15, 8], [1, 15, 10], [1, 14, 10], [3]], matrix: [1, 0, 0, -1, 0, 32] }] },
  { name: 'the first Tspan character selects the whole shared chunk end anchor', svg: '<svg><text x="10" y="8"><tspan text-anchor="end">A</tspan>B</text></svg>', read: true, walk: true, shapedText: ['AB'],
    paints: [{ path: [[0, 2, 8], [1, 3, 8], [1, 3, 10], [1, 2, 10], [3], [0, 6, 8], [1, 7, 8], [1, 7, 10], [1, 6, 10], [3]], matrix: [1, 0, 0, -1, 0, 32] }] },
  { name: 'explicit Tspan positions select independent middle and end anchors', svg: '<svg><text x="3" y="5">A<tspan x="10" text-anchor="middle">B</tspan><tspan x="20" text-anchor="end">C</tspan></text></svg>', read: true, walk: true, shapedText: ['A', 'B', 'C'],
    paints: [{ path: [[0, 3, 5], [1, 4, 5], [1, 4, 7], [1, 3, 7], [3]], matrix: [1, 0, 0, -1, 0, 32] }, { path: [[0, 8, 5], [1, 9, 5], [1, 9, 7], [1, 8, 7], [3]], matrix: [1, 0, 0, -1, 0, 32] }, { path: [[0, 16, 5], [1, 17, 5], [1, 17, 7], [1, 16, 7], [3]], matrix: [1, 0, 0, -1, 0, 32] }] },
  { name: 'collapsed leading text does not select the retained character anchor', svg: '<svg><text x="10" y="8">  <tspan text-anchor="end">A</tspan></text></svg>', read: true, walk: true, shapedText: ['A'],
    paints: [{ path: [[0, 6, 8], [1, 7, 8], [1, 7, 10], [1, 6, 10], [3]], matrix: [1, 0, 0, -1, 0, 32] }] },
  { name: 'geometry-only whole text bounds use the first retained Tspan anchor', svg: '<svg><defs><clipPath id="c" clipPathUnits="objectBoundingBox"><rect width="1" height="1"/></clipPath></defs><g clip-path="url(#c)"><text x="8" y="4"><tspan text-anchor="end">A</tspan>B</text></g></svg>', read: true, walk: true, shapedText: ['AB', 'AB'], baselines: ['alphabetic', 'alphabetic', 'alphabetic', 'alphabetic'], clipWidth: 5, clipHeight: 2, clipY: 4 },
  { name: 'uniform computed stroke survives font size weight family and spacing changes', svg: '<svg><text font-size="10" stroke="black" stroke-width="2px">A<tspan font-size="20" font-weight="700" font-family="monospace" letter-spacing="2">B</tspan></text></svg>', read: true, walk: true,
    calls: [{ text: 'A', size: 10, weight: 400, families: ['serif'], spacing: 0 }, { text: 'B', size: 20, weight: 700, families: ['monospace'], spacing: 2 }], strokeWidths: [2] },
  { name: 'middle anchor preserves whole shaped advance with uniform computed stroke', svg: '<svg><text x="10" y="8" text-anchor="middle" stroke="black" stroke-width="2px">A<tspan font-weight="700">B</tspan></text></svg>', read: true, walk: true,
    calls: [{ text: 'A', size: 16, weight: 400, families: ['serif'], spacing: 0 }, { text: 'B', size: 16, weight: 700, families: ['serif'], spacing: 0 }],
    paints: [{ path: [[0, 6, 8], [1, 7, 8], [1, 7, 10], [1, 6, 10], [3], [0, 10, 8], [1, 11, 8], [1, 11, 10], [1, 10, 10], [3]], matrix: [1, 0, 0, -1, 0, 32] }], strokeWidths: [2] },
  { name: 'end anchor preserves whole shaped advance with uniform computed stroke', svg: '<svg><text x="20" y="8" text-anchor="end" stroke="black" stroke-width="2px">A<tspan letter-spacing="2">BC</tspan></text></svg>', read: true, walk: true,
    calls: [{ text: 'A', size: 16, weight: 400, families: ['serif'], spacing: 0 }, { text: 'BC', size: 16, weight: 400, families: ['serif'], spacing: 2 }],
    paints: [{ path: [[0, 4, 8], [1, 5, 8], [1, 5, 10], [1, 4, 10], [3], [0, 8, 8], [1, 9, 8], [1, 9, 10], [1, 8, 10], [3], [0, 14, 8], [1, 15, 8], [1, 15, 10], [1, 14, 10], [3]], matrix: [1, 0, 0, -1, 0, 32] }], strokeWidths: [2] },
  { name: 'inherited root em stroke keeps ten pixels across a changed child font', svg: '<svg><text font-size="10" stroke="black" stroke-width="1em">A<tspan font-size="2em">B</tspan></text></svg>', read: true, walk: true,
    calls: [{ text: 'A', size: 10, weight: 400, families: ['serif'], spacing: 0 }, { text: 'B', size: 20, weight: 400, families: ['serif'], spacing: 0 }], strokeWidths: [10] },
  { name: 'mixed font uniform stroke keeps object-box ink geometry', svg: '<svg><defs><clipPath id="c" clipPathUnits="objectBoundingBox"><rect width="1" height="1"/></clipPath></defs><g clip-path="url(#c)"><text y="4" font-size="10" stroke="black" stroke-width="2">A<tspan font-size="20">B</tspan></text></g></svg>', read: true, walk: true, clipWidth: 5, clipHeight: 2, clipY: 4, strokeWidths: [2],
    calls: [{ text: 'A', size: 10, weight: 400, families: ['serif'], spacing: 0 }, { text: 'B', size: 20, weight: 400, families: ['serif'], spacing: 0 }, { text: 'A', size: 10, weight: 400, families: ['serif'], spacing: 0 }, { text: 'B', size: 20, weight: 400, families: ['serif'], spacing: 0 }] },
  { name: 'em and viewport percentage positions use font and viewport bases', svg: '<svg><text x="1em" y="50%" font-size="10">A</text></svg>', read: true, walk: true,
    paints: [{ path: [[0, 10, 16], [1, 11, 16], [1, 11, 18], [1, 10, 18], [3]], matrix: [1, 0, 0, -1, 0, 32] }] },
  { name: 'coordinate lists belong to successive source characters', svg: '<svg><text x="3 20" y="5 6">AB</text></svg>', read: true, walk: true,
    calls: [
      { text: 'A', size: 16, weight: 400, families: ['serif'], spacing: 0 },
      { text: 'B', size: 16, weight: 400, families: ['serif'], spacing: 0 },
    ],
    paints: [{ path: [[0, 3, 5], [1, 4, 5], [1, 4, 7], [1, 3, 7], [3]], matrix: [1, 0, 0, -1, 0, 32] }, { path: [[0, 20, 6], [1, 21, 6], [1, 21, 8], [1, 20, 8], [3]], matrix: [1, 0, 0, -1, 0, 32] }] },
  { name: 'normal whitespace collapses and trims before shaping', svg: '<svg><text>  A   B  </text></svg>', read: true, walk: true,
    calls: [{ text: 'A B', size: 16, weight: 400, families: ['serif'], spacing: 0 }] },
  { name: 'font family size and weight inherit through groups', svg: '<svg><g font-family="Example Sans" font-size="10" font-weight="700"><text y="6">A</text></g></svg>', read: true, walk: true,
    calls: [{ text: 'A', size: 10, weight: 700, families: ['Example Sans'], spacing: 0 }] },
  { name: 'normal letter spacing expands ordinary text geometry', svg: '<svg><text y="4" font-size="10" letter-spacing="2">AB</text></svg>', read: true, walk: true,
    calls: [{ text: 'AB', size: 10, weight: 400, families: ['serif'], spacing: 2 }],
    paints: [{ path: [[0, 0, 4], [1, 1, 4], [1, 1, 6], [1, 0, 6], [3], [0, 6, 4], [1, 7, 4], [1, 7, 6], [1, 6, 6], [3]], matrix: [1, 0, 0, -1, 0, 32] }] },
  { name: 'inherited spacing and Tspan runs give object-bounds clips the shaped ink bounds', svg: '<svg><defs><clipPath id="c" clipPathUnits="objectBoundingBox"><rect width="1" height="1"/></clipPath></defs><g clip-path="url(#c)" letter-spacing="2"><text y="4" font-size="10">A<tspan>B</tspan></text></g></svg>', read: true, walk: true, clipWidth: 7, clipHeight: 2, clipY: 4,
    calls: [
      { text: 'A', size: 10, weight: 400, families: ['serif'], spacing: 2 }, { text: 'B', size: 10, weight: 400, families: ['serif'], spacing: 2 },
      { text: 'A', size: 10, weight: 400, families: ['serif'], spacing: 2 }, { text: 'B', size: 10, weight: 400, families: ['serif'], spacing: 2 },
    ],
    paints: [{ path: [[0, 0, 4], [1, 1, 4], [1, 1, 6], [1, 0, 6], [3], [0, 6, 4], [1, 7, 4], [1, 7, 6], [1, 6, 6], [3]], matrix: [1, 0, 0, -1, 0, 32] }] },
  { name: 'text used as a clip silhouette keeps Tspan letter spacing', svg: '<svg><defs><clipPath id="c" letter-spacing="2" font-size="10"><text y="4">A<tspan>B</tspan></text></clipPath></defs><rect width="8" height="8" clip-path="url(#c)"/></svg>', read: true, walk: true,
    calls: [{ text: 'A', size: 10, weight: 400, families: ['serif'], spacing: 2 }, { text: 'B', size: 10, weight: 400, families: ['serif'], spacing: 2 }],
    silhouettePath: [[0, 0, 4], [1, 1, 4], [1, 1, 6], [1, 0, 6], [3], [0, 6, 4], [1, 7, 4], [1, 7, 6], [1, 6, 6], [3]] },
  { name: 'empty text does not call the shaper or paint', svg: '<svg><text x="4" y="5">   </text></svg>', read: true, walk: true, calls: [], paints: [] },
  { name: 'equivalent Tspan stroke lengths do not alter object-box ink geometry', svg: '<svg><defs><clipPath id="c" clipPathUnits="objectBoundingBox"><rect width="1" height="1"/></clipPath></defs><g clip-path="url(#c)"><text y="4" font-size="10" stroke-width="1em">A<tspan stroke-width="1em">B</tspan></text></g></svg>', read: true, walk: true, clipWidth: 5, clipHeight: 2, clipY: 4,
    calls: [{ text: 'A', size: 10, weight: 400, families: ['serif'], spacing: 0 }, { text: 'B', size: 10, weight: 400, families: ['serif'], spacing: 0 }, { text: 'A', size: 10, weight: 400, families: ['serif'], spacing: 0 }, { text: 'B', size: 10, weight: 400, families: ['serif'], spacing: 0 }] },
  { name: 'zero font size returns an empty outline', svg: '<svg><text font-size="0">A</text></svg>', read: true, walk: true, calls: [{ text: 'A', size: 0, weight: 400, families: ['serif'], spacing: 0 }], paints: [] },
  { name: 'unstyled Tspan runs flatten into one shaping request', svg: '<svg><text>A<tspan>B</tspan></text></svg>', read: true, walk: true,
    shapedText: ['AB'], calls: [{ text: 'A', size: 16, weight: 400, families: ['serif'], spacing: 0 }, { text: 'B', size: 16, weight: 400, families: ['serif'], spacing: 0 }],
    paints: [{ path: [[0, 0, 0], [1, 1, 0], [1, 1, 2], [1, 0, 2], [3], [0, 4, 0], [1, 5, 0], [1, 5, 2], [1, 4, 2], [3]], matrix: [1, 0, 0, -1, 0, 32] }] },
  { name: 'equivalent Tspan presentation and computed font remain supported', svg: '<svg><text fill="#ff0000" font-size="10">A<tspan fill="#ff0000" font-size="1em">B</tspan></text></svg>', read: true, walk: true,
    calls: [{ text: 'A', size: 10, weight: 400, families: ['serif'], spacing: 0 }, { text: 'B', size: 10, weight: 400, families: ['serif'], spacing: 0 }] },
  { name: 'nested uniform runs join before whitespace collapses', svg: '<svg><text>A<tspan>   B<tspan>  C</tspan></tspan></text></svg>', read: true, walk: true,
    shapedText: ['A B C'], calls: [{ text: 'A', size: 16, weight: 400, families: ['serif'], spacing: 0 }, { text: ' B', size: 16, weight: 400, families: ['serif'], spacing: 0 }, { text: ' C', size: 16, weight: 400, families: ['serif'], spacing: 0 }] },
  { name: 'ancestor coordinates continue across an unstyled Tspan', svg: '<svg><text x="3 20" y="5 6">A<tspan>B</tspan></text></svg>', read: true, walk: true,
    calls: [
      { text: 'A', size: 16, weight: 400, families: ['serif'], spacing: 0 },
      { text: 'B', size: 16, weight: 400, families: ['serif'], spacing: 0 },
    ],
    paints: [{ path: [[0, 3, 5], [1, 4, 5], [1, 4, 7], [1, 3, 7], [3]], matrix: [1, 0, 0, -1, 0, 32] }, { path: [[0, 20, 6], [1, 21, 6], [1, 21, 8], [1, 20, 8], [3]], matrix: [1, 0, 0, -1, 0, 32] }] },
  { name: 'Tspan axis overrides use its font and viewport percentage bases', svg: '<svg><text x="3" y="5" font-size="10">A<tspan x="1em" y="50%">B</tspan></text></svg>', read: true, walk: true,
    calls: [
      { text: 'A', size: 10, weight: 400, families: ['serif'], spacing: 0 },
      { text: 'B', size: 10, weight: 400, families: ['serif'], spacing: 0 },
    ],
    paints: [{ path: [[0, 3, 5], [1, 4, 5], [1, 4, 7], [1, 3, 7], [3]], matrix: [1, 0, 0, -1, 0, 32] }, { path: [[0, 10, 16], [1, 11, 16], [1, 11, 18], [1, 10, 18], [3]], matrix: [1, 0, 0, -1, 0, 32] }] },
  { name: 'root opacity applies once around unstyled Tspan content', svg: '<svg><text opacity="0.5">A<tspan>B</tspan></text></svg>', read: true, walk: true,
    calls: [{ text: 'A', size: 16, weight: 400, families: ['serif'], spacing: 0 }, { text: 'B', size: 16, weight: 400, families: ['serif'], spacing: 0 }], opacities: [1, 0.5] },
  { name: 'Tspan opacity preserves following source ownership', svg: '<svg><text y="4">A<tspan opacity=".5">B</tspan>C</text></svg>', read: true, walk: true, shapedText: ['ABC'], opacities: [1, 1, .5] },
  { name: 'opacity wrapper groups separately positioned child chunks', svg: '<svg><text y="4"><tspan opacity=".5"><tspan x="0">A</tspan><tspan x="4">B</tspan></tspan></text></svg>', read: true, walk: true, shapedText: ['A', 'B'], opacities: [1, 1, .5] },
  { name: 'Tspan object-bounds clip uses whole text geometry with its sibling', svg: '<svg><defs><clipPath id="c" clipPathUnits="objectBoundingBox"><rect width="1" height="1"/></clipPath></defs><text y="4">A<tspan clip-path="url(#c)">B</tspan></text></svg>', read: true, walk: true, shapedText: ['AB'], clipWidth: 5, clipHeight: 2, clipY: 4 },
  { name: 'Tspan opacity applies after its complete fill and stroke', svg: '<svg><text fill="red" stroke="black" stroke-width="2">A<tspan opacity=".5" fill="blue" stroke="cyan">B</tspan>C</text></svg>', read: true, walk: true, shapedText: ['ABC'],
    draws: [{ fill: { kind: 'solid', color: [1, 0, 0, 1] }, stroke: { kind: 'solid', color: [0, 0, 0, 1] }, strokeWidth: 2 }, { fill: { kind: 'solid', color: [0, 0, 1, 1] }, stroke: { kind: 'solid', color: [0, 1, 1, 1] }, strokeWidth: 2 }, { fill: { kind: 'solid', color: [1, 0, 0, 1] }, stroke: { kind: 'solid', color: [0, 0, 0, 1] }, strokeWidth: 2 }] },
  { name: 'zero-opacity span retains advance without resolving its unused paint', svg: '<svg><text fill="red">A<tspan opacity="0" fill="url(#missing)">B</tspan>C</text></svg>', read: true, walk: true, shapedText: ['ABC'], fills: [[1, 0, 0, 1], [1, 0, 0, 1]],
    paints: [{ path: [[0, 0, 0], [1, 1, 0], [1, 1, 2], [1, 0, 2], [3]], matrix: [1, 0, 0, -1, 0, 32] }, { path: [[0, 8, 0], [1, 9, 0], [1, 9, 2], [1, 8, 2], [3]], matrix: [1, 0, 0, -1, 0, 32] }] },
  { name: 'geometry-only parent clip includes zero-opacity span ink bounds', svg: '<svg><defs><clipPath id="c" clipPathUnits="objectBoundingBox"><rect width="1" height="1"/></clipPath></defs><g clip-path="url(#c)"><text y="4">A<tspan opacity="0">B</tspan></text></g></svg>', read: true, walk: true, clipWidth: 5, clipHeight: 2, clipY: 4 },
  { name: 'Tspan mask resolves currentColor in the active use shadow', svg: '<svg><defs><g id="copy"><defs><mask id="m" maskUnits="userSpaceOnUse" x="0" y="0" width="32" height="32"><rect width="32" height="32" fill="currentColor"/></mask></defs><text y="4" fill="red">A<tspan mask="url(#m)" fill="blue">B</tspan></text></g></defs><use href="#copy" color="#00ff00"/></svg>', read: true, walk: true, shapedText: ['AB'], fills: [[1, 0, 0, 1], [0, 1, 0, 1], [0, 0, 1, 1]] },
  { name: 'reused Tspan effects admit exactly the shared native surface allowance', svg: '<svg><defs><mask id="m" maskUnits="userSpaceOnUse" x="0" y="0" width="32" height="32"><rect width="32" height="32" fill="white"/></mask><text id="t" y="4"><tspan opacity=".5" mask="url(#m)">B</tspan></text></defs>' + '<use href="#t"/>'.repeat(32) + '</svg>', read: true, walk: true, shapedText: Array.from({ length: 32 }, () => 'B') },
  { name: 'reused Tspan effects cannot exceed the shared native surface allowance', svg: '<svg><defs><mask id="m" maskUnits="userSpaceOnUse" x="0" y="0" width="32" height="32"><rect width="32" height="32" fill="white"/></mask><text id="t" y="4"><tspan opacity=".5" mask="url(#m)">B</tspan></text></defs>' + '<use href="#t"/>'.repeat(33) + '</svg>', read: true, walk: false },
  { name: 'interleaved visual ownership cannot re-enter an atomic effect', svg: '<svg><text>A<tspan opacity=".5">BC</tspan>D</text></svg>', read: true, walk: false, shapedText: ['ABCD'], paints: [], malformedGlyphs: 'interleaved-effect' },
  { name: 'Tspan fill change is painted', svg: '<svg><text fill="#ff0000">A<tspan fill="#0000ff">B</tspan></text></svg>', read: true, walk: true, fills: [[1, 0, 0, 1], [0, 0, 1, 1]] },
  { name: 'Tspan computed font size keeps the surrounding text fonts', svg: '<svg><text font-size="10">A<tspan font-size="2em">B</tspan>C</text></svg>', read: true, walk: true,
    calls: [{ text: 'A', size: 10, weight: 400, families: ['serif'], spacing: 0 }, { text: 'B', size: 20, weight: 400, families: ['serif'], spacing: 0 }, { text: 'C', size: 10, weight: 400, families: ['serif'], spacing: 0 }] },
  { name: 'middle anchor uses the complete mixed weight chunk advance', svg: '<svg><text x="10" y="8" text-anchor="middle">A<tspan font-weight="700">B</tspan></text></svg>', read: true, walk: true,
    shapedText: ['AB'],
    calls: [{ text: 'A', size: 16, weight: 400, families: ['serif'], spacing: 0 }, { text: 'B', size: 16, weight: 700, families: ['serif'], spacing: 0 }],
    paints: [{ path: [[0, 6, 8], [1, 7, 8], [1, 7, 10], [1, 6, 10], [3], [0, 10, 8], [1, 11, 8], [1, 11, 10], [1, 10, 10], [3]], matrix: [1, 0, 0, -1, 0, 32] }] },
  { name: 'end anchor includes changed Tspan letter spacing', svg: '<svg><text x="20" y="8" text-anchor="end">A<tspan letter-spacing="2">BC</tspan></text></svg>', read: true, walk: true,
    shapedText: ['ABC'],
    calls: [{ text: 'A', size: 16, weight: 400, families: ['serif'], spacing: 0 }, { text: 'BC', size: 16, weight: 400, families: ['serif'], spacing: 2 }],
    paints: [{ path: [[0, 4, 8], [1, 5, 8], [1, 5, 10], [1, 4, 10], [3], [0, 8, 8], [1, 9, 8], [1, 9, 10], [1, 8, 10], [3], [0, 14, 8], [1, 15, 8], [1, 15, 10], [1, 14, 10], [3]], matrix: [1, 0, 0, -1, 0, 32] }] },
  { name: 'Tspan coordinates use the changed font while parent list slots continue', svg: '<svg><text x="3 20 28" y="5" font-size="10">A<tspan x="1em" font-size="2em">B</tspan>C</text></svg>', read: true, walk: true,
    calls: [{ text: 'A', size: 10, weight: 400, families: ['serif'], spacing: 0 }, { text: 'B', size: 20, weight: 400, families: ['serif'], spacing: 0 }, { text: 'C', size: 10, weight: 400, families: ['serif'], spacing: 0 }],
    paints: [{ path: [[0, 3, 5], [1, 4, 5], [1, 4, 7], [1, 3, 7], [3]], matrix: [1, 0, 0, -1, 0, 32] }, { path: [[0, 20, 5], [1, 21, 5], [1, 21, 7], [1, 20, 7], [3]], matrix: [1, 0, 0, -1, 0, 32] }, { path: [[0, 28, 5], [1, 29, 5], [1, 29, 7], [1, 28, 7], [3]], matrix: [1, 0, 0, -1, 0, 32] }] },
  { name: 'mixed font family and whitespace keep source ownership in one shaped line', svg: '<svg><text>A<tspan font-family="monospace">  B </tspan>C</text></svg>', read: true, walk: true, shapedText: ['A B C'],
    calls: [{ text: 'A', size: 16, weight: 400, families: ['serif'], spacing: 0 }, { text: ' B ', size: 16, weight: 400, families: ['monospace'], spacing: 0 }, { text: 'C', size: 16, weight: 400, families: ['serif'], spacing: 0 }] },
  { name: 'Tspan letter spacing uses its computed font size', svg: '<svg><text font-size="10">A<tspan font-size="2em" letter-spacing=".1em">B</tspan></text></svg>', read: true, walk: true, shapedText: ['AB'],
    calls: [{ text: 'A', size: 10, weight: 400, families: ['serif'], spacing: 0 }, { text: 'B', size: 20, weight: 400, families: ['serif'], spacing: 2 }] },
  { name: 'mixed font ranges retain a supplementary scalar and following source ownership', svg: '<svg><text>A<tspan font-size="20">𝄞</tspan>C</text></svg>', read: true, walk: true, shapedText: ['A𝄞C'],
    calls: [{ text: 'A', size: 16, weight: 400, families: ['serif'], spacing: 0 }, { text: '𝄞', size: 20, weight: 400, families: ['serif'], spacing: 0 }, { text: 'C', size: 16, weight: 400, families: ['serif'], spacing: 0 }] },
  { name: 'changed Tspan spacing gives object-box clips the same ink geometry as painting', svg: '<svg><defs><clipPath id="c" clipPathUnits="objectBoundingBox"><rect width="1" height="1"/></clipPath></defs><g clip-path="url(#c)"><text y="4" font-size="10">A<tspan letter-spacing="2">B</tspan></text></g></svg>', read: true, walk: true, clipWidth: 5, clipHeight: 2, clipY: 4,
    calls: [{ text: 'A', size: 10, weight: 400, families: ['serif'], spacing: 0 }, { text: 'B', size: 10, weight: 400, families: ['serif'], spacing: 2 }, { text: 'A', size: 10, weight: 400, families: ['serif'], spacing: 0 }, { text: 'B', size: 10, weight: 400, families: ['serif'], spacing: 2 }] },
  { name: 'effective currentColor stroke follows its Tspan', svg: '<svg><text color="red" stroke="currentColor" stroke-width="2">A<tspan color="blue">B</tspan></text></svg>', read: true, walk: true, shapedText: ['AB'], strokeWidths: [0, 2, 2], fills: [[0, 0, 0, 1]] },
  { name: 'different computed stroke widths paint after the common fill', svg: '<svg><text font-size="10" stroke="black" stroke-width="2">A<tspan font-size="20" stroke-width="3">B</tspan></text></svg>', read: true, walk: true, shapedText: ['AB'], strokeWidths: [0, 2, 3], fills: [[0, 0, 0, 1]] },
  { name: 'em stroke width uses the declaring Tspan font size', svg: '<svg><text font-size="10" stroke="black" stroke-width="1em">A<tspan font-size="20" stroke-width="1em">B</tspan></text></svg>', read: true, walk: true, shapedText: ['AB'], strokeWidths: [0, 10, 20] },
  { name: 'object-bounds clip measures the whole differently filled text', svg: '<svg><defs><clipPath id="c" clipPathUnits="objectBoundingBox"><rect width="1" height="1"/></clipPath></defs><g clip-path="url(#c)"><text y="4" fill="#ff0000">A<tspan fill="#0000ff">B</tspan></text></g></svg>', read: true, walk: true, fills: [[1, 0, 0, 1], [0, 0, 1, 1]], clipWidth: 5, clipHeight: 2, clipY: 4 },
  { name: 'mixed zero and nonzero sizes are rejected before shaping', svg: '<svg><text>A<tspan font-size="0">B</tspan></text></svg>', read: true, walk: false, calls: [], paints: [] },
  { name: 'Tspan user-space clip preserves a single shaped line', svg: '<svg><defs><clipPath id="c"><rect width="1" height="1"/></clipPath></defs><text>A<tspan clip-path="url(#c)">B</tspan></text></svg>', read: true, walk: true, shapedText: ['AB'] },
  { name: 'identity Tspan transform preserves the flattened outline', svg: '<svg><text>A<tspan transform="translate(0)">B</tspan></text></svg>', read: true, walk: true,
    calls: [{ text: 'A', size: 16, weight: 400, families: ['serif'], spacing: 0 }, { text: 'B', size: 16, weight: 400, families: ['serif'], spacing: 0 }] },
  { name: 'nonidentity Tspan transform is inapplicable to shared text layout', svg: '<svg><text>A<tspan transform="translate(1)">B</tspan></text></svg>', read: true, walk: true, shapedText: ['AB'],
    paints: [{ path: [[0, 0, 0], [1, 1, 0], [1, 1, 2], [1, 0, 2], [3], [0, 4, 0], [1, 5, 0], [1, 5, 2], [1, 4, 2], [3]], matrix: [1, 0, 0, -1, 0, 32] }] },
  { name: 'singular nested Tspan transforms leave the shaped chunk and opacity intact', svg: '<svg><text y="4"><tspan transform="translate(4 2)" opacity=".5">A<tspan transform="scale(0)">B</tspan></tspan></text></svg>', read: true, walk: true, shapedText: ['AB'], opacities: [1, 1, .5] },
  { name: 'geometry-only text bounds ignore inapplicable Tspan transforms', svg: '<svg><defs><clipPath id="c" clipPathUnits="objectBoundingBox"><rect width="1" height="1"/></clipPath></defs><g clip-path="url(#c)"><text y="4">A<tspan transform="translate(100 100)">B</tspan></text></g></svg>', read: true, walk: true, shapedText: ['AB', 'AB'], clipWidth: 5, clipHeight: 2, clipY: 4 },
  { name: 'non-rendered graphics and metadata inside text are ignored', svg: '<svg><text>A<g><text>hidden</text></g><title>Title</title>B</text></svg>', read: true, walk: true,
    calls: [{ text: 'A', size: 16, weight: 400, families: ['serif'], spacing: 0 }, { text: 'B', size: 16, weight: 400, families: ['serif'], spacing: 0 }] },
  { name: 'retained RLI and PDI occupy logical positions across chunks', svg: '<svg><text x="1 10 20">A\u2067א\u2069B</text></svg>', read: true, walk: true, shapedText: ['A', '\u2067', 'א\u2069B'], paints: [
    { path: [[0, 1, 0], [1, 2, 0], [1, 2, 2], [1, 1, 2], [3]], matrix: [1, 0, 0, -1, 0, 32] },
    { path: [[0, 20, 0], [1, 21, 0], [1, 21, 2], [1, 20, 2], [3], [0, 24, 0], [1, 25, 0], [1, 25, 2], [1, 24, 2], [3]], matrix: [1, 0, 0, -1, 0, 32] },
  ] },
  { name: 'leading retained LRM consumes a position slot without ink', svg: '<svg><text x="3 20" y="5 5">\u200eAB</text></svg>', read: true, walk: true, shapedText: ['\u200e', 'AB'], paints: [
    { path: [[0, 20, 5], [1, 21, 5], [1, 21, 7], [1, 20, 7], [3], [0, 24, 5], [1, 25, 5], [1, 25, 7], [1, 24, 7], [3]], matrix: [1, 0, 0, -1, 0, 32] },
  ] },
  { name: 'first retained LRM keeps its source anchor ahead of a Tspan', svg: '<svg><text x="10" y="8" text-anchor="start">\u200e<tspan text-anchor="end">A</tspan>B</text></svg>', read: true, walk: true, shapedText: ['\u200eAB'], paints: [
    { path: [[0, 10, 8], [1, 11, 8], [1, 11, 10], [1, 10, 10], [3], [0, 14, 8], [1, 15, 8], [1, 15, 10], [1, 14, 10], [3]], matrix: [1, 0, 0, -1, 0, 32] },
  ] },
  { name: 'RLI and PDI Hebrew Tspan stays in one shaping operation without ink of its own', svg: '<svg><text y="4" fill="red">A<tspan fill="blue">\u2067אב\u2069</tspan>B</text></svg>', read: true, walk: true, shapedText: ['A\u2067אב\u2069B'], fills: [[1, 0, 0, 1], [0, 0, 1, 1], [1, 0, 0, 1]] },
  { name: 'soft hyphen retains its literal shaped slot between explicit positions', svg: '<svg><text x="1 10 20" y="5 5 5">A\u00adB</text></svg>', read: true, walk: true, shapedText: ['A', '\u00ad', 'B'],
    paints: [{ path: [[0, 1, 5], [1, 2, 5], [1, 2, 7], [1, 1, 7], [3]], matrix: [1, 0, 0, -1, 0, 32] }, { path: [[0, 20, 5], [1, 21, 5], [1, 21, 7], [1, 20, 7], [3]], matrix: [1, 0, 0, -1, 0, 32] }] },
  { name: 'soft-hyphen-only text shapes literally without producing paint', svg: '<svg><text x="2" y="24">\u00ad</text></svg>', read: true, walk: true, shapedText: ['\u00ad'], paints: [] },
  { name: 'leading soft hyphen in end-anchored Tspan selects the whole chunk anchor', svg: '<svg><text x="10" y="8"><tspan text-anchor="end">\u00ad</tspan>AB</text></svg>', read: true, walk: true, shapedText: ['\u00adAB'],
    paints: [{ path: [[0, 2, 8], [1, 3, 8], [1, 3, 10], [1, 2, 10], [3], [0, 6, 8], [1, 7, 8], [1, 7, 10], [1, 6, 10], [3]], matrix: [1, 0, 0, -1, 0, 32] }] },
  { name: 'soft-hyphen Tspan contributes no blue glyph and preserves red neighbors', svg: '<svg><text y="8" fill="red">A<tspan fill="blue">\u00ad</tspan>B</text></svg>', read: true, walk: true, shapedText: ['A\u00adB'], fills: [[1, 0, 0, 1]] },
  { name: 'soft hyphen prevents the fake fi ligature while plain fi remains joined', svg: '<svg><text x="2" y="8" font-family="serif" font-size="16">f\u00adi</text></svg>', read: true, walk: true, ligature: true, shapedText: ['f\u00adi'],
    paints: [{ path: [[0, 2, 8], [1, 3, 8], [1, 3, 10], [1, 2, 10], [3], [0, 6, 8], [1, 7, 8], [1, 7, 10], [1, 6, 10], [3]], matrix: [1, 0, 0, -1, 0, 32] }] },
  { name: 'plain fi is the fake ligature control', svg: '<svg><text x="2" y="8" font-family="serif" font-size="16">fi</text></svg>', read: true, walk: true, ligature: true, shapedText: ['fi'],
    paints: [{ path: [[0, 2, 8], [1, 3, 8], [1, 3, 10], [1, 2, 10], [3]], matrix: [1, 0, 0, -1, 0, 32] }] },
  { name: 'root middle baseline flows through auto no-change and reset-size Tspans', svg: '<svg><text x="1 4 7 10" dominant-baseline="middle">A<tspan dominant-baseline="auto">B</tspan><tspan dominant-baseline="no-change">C</tspan><tspan dominant-baseline="reset-size">D</tspan></text></svg>', read: true, walk: true, shapedText: ['A', 'B', 'C', 'D'], baselines: ['middle', 'middle', 'middle', 'middle'] },
  { name: 'use-script and alphabetic Tspans reset the inherited middle baseline', svg: '<svg><text x="1 4 7" dominant-baseline="middle">A<tspan dominant-baseline="use-script">B</tspan><tspan dominant-baseline="alphabetic">C</tspan></text></svg>', read: true, walk: true, shapedText: ['A', 'B', 'C'], baselines: ['middle', 'alphabetic', 'alphabetic'] },
  { name: 'nested auto baseline inherits central from its enclosing Tspan', svg: '<svg><text x="1 4" dominant-baseline="central"><tspan>A<tspan dominant-baseline="auto">B</tspan></tspan></text></svg>', read: true, walk: true, shapedText: ['A', 'B'], baselines: ['central', 'central'] },
  { name: 'root auto and retained legacy keywords use the alphabetic baseline', svg: '<svg><text dominant-baseline="auto">A</text><text dominant-baseline="use-script">B</text><text dominant-baseline="no-change">C</text><text dominant-baseline="reset-size">D</text></svg>', read: true, walk: true, shapedText: ['A', 'B', 'C', 'D'], baselines: ['alphabetic', 'alphabetic', 'alphabetic', 'alphabetic'] },
  { name: 'retained use-script matches modern alphabetic behavior for non-Latin root and Tspan text', svg: '<svg><text dominant-baseline="use-script">漢कཀΩ</text><text dominant-baseline="middle"><tspan dominant-baseline="use-script">漢कཀΩ</tspan></text></svg>', read: true, walk: true, shapedText: ['漢कཀΩ', '漢कཀΩ'], baselines: ['alphabetic', 'alphabetic'] },
  { name: 'mixed fonts and baselines retain one positioned shaping operation', svg: '<svg><text font-size="12" dominant-baseline="middle">A<tspan font-size="18" dominant-baseline="auto">B</tspan><tspan font-size="8" dominant-baseline="central">C</tspan></text></svg>', read: true, walk: true, shapedText: ['ABC'], baselines: ['middle', 'middle', 'central'],
    calls: [{ text: 'A', size: 12, weight: 400, families: ['serif'], spacing: 0 }, { text: 'B', size: 18, weight: 400, families: ['serif'], spacing: 0 }, { text: 'C', size: 8, weight: 400, families: ['serif'], spacing: 0 }] },
  { name: 'whole text clip geometry and paint receive the same effective baseline', svg: '<svg><defs><clipPath id="c" clipPathUnits="objectBoundingBox"><rect width="1" height="1"/></clipPath></defs><g clip-path="url(#c)"><text x="0" y="4" dominant-baseline="middle"><tspan dominant-baseline="auto">A</tspan></text></g></svg>', read: true, walk: true, shapedText: ['A', 'A'], baselines: ['middle', 'middle'], clipWidth: 1, clipHeight: 2, clipY: 4 },
  { name: 'failed reservation latches and retained leases expire after return', svg: '<svg><text>A</text></svg>', read: true, walk: false, calls: [{ text: 'A', size: 16, weight: 400, families: ['serif'], spacing: 0 }], reserveFailure: true },
  { name: 'malformed shaper path is rejected before painting', svg: '<svg><text>A</text></svg>', read: true, walk: false, calls: [{ text: 'A', size: 16, weight: 400, families: ['serif'], spacing: 0 }], malformedPath: true },
  { name: 'glyph command ownership gap is rejected before painting', svg: '<svg><text fill="#ff0000">A<tspan fill="#0000ff">B</tspan></text></svg>', read: true, walk: false, shapedText: ['AB'], paints: [], malformedGlyphs: 'gap' },
  { name: 'overlapping glyph command ownership is rejected before painting', svg: '<svg><text fill="#ff0000">A<tspan fill="#0000ff">B</tspan></text></svg>', read: true, walk: false, shapedText: ['AB'], paints: [], malformedGlyphs: 'overlap' },
  { name: 'overlong glyph command ownership is rejected before painting', svg: '<svg><text fill="#ff0000">A<tspan fill="#0000ff">B</tspan></text></svg>', read: true, walk: false, shapedText: ['AB'], paints: [], malformedGlyphs: 'too-long' },
  { name: 'glyph ownership at a non-Move command is rejected before painting', svg: '<svg><text fill="#ff0000">A<tspan fill="#0000ff">B</tspan></text></svg>', read: true, walk: false, shapedText: ['AB'], paints: [], malformedGlyphs: 'non-move' },
  { name: 'glyph ownership at a low-surrogate UTF16 offset is rejected before painting', svg: '<svg><text fill="#ff0000">A<tspan fill="#0000ff">𝄞</tspan></text></svg>', read: true, walk: false, shapedText: ['A𝄞'], paints: [], malformedGlyphs: 'low-surrogate' },
  { name: 'deferred blue B keeps mixed red blue red source order and advance', svg: '<svg><text x="10" y="8" text-anchor="middle" fill="red">A<tspan fill="blue">B</tspan>C</text></svg>', read: true, walk: true, deferredGlyphs: true, shapedText: ['ABC'],
    nativeGlyphs: [{ character: 1, position: [8, 8], box: [8, 8, 1, 2], matrix: [1, 0, 0, -1, 0, 32], paint: { kind: 'solid', color: [0, 0, 1, 1] }, alpha: 1 }],
    events: [{ kind: 'path', fill: { kind: 'solid', color: [1, 0, 0, 1] } }, { kind: 'glyph', character: 1, paint: { kind: 'solid', color: [0, 0, 1, 1] } }, { kind: 'path', fill: { kind: 'solid', color: [1, 0, 0, 1] } }] },
  { name: 'leading deferred B uses its root end anchor and original UTF16 index', svg: '<svg><text x="10" y="8" text-anchor="end" fill="blue">B</text></svg>', read: true, walk: true, deferredGlyphs: true, shapedText: ['B'],
    nativeGlyphs: [{ character: 0, position: [6, 8], box: [6, 8, 1, 2], matrix: [1, 0, 0, -1, 0, 32], paint: { kind: 'solid', color: [0, 0, 1, 1] }, alpha: 1 }] },
  { name: 'explicit Tspan x places a deferred blue B independently', svg: '<svg><text x="10" y="8" fill="red">A<tspan x="20" fill="blue">B</tspan></text></svg>', read: true, walk: true, deferredGlyphs: true, shapedText: ['A', 'B'],
    nativeGlyphs: [{ character: 0, position: [20, 8], box: [20, 8, 1, 2], matrix: [1, 0, 0, -1, 0, 32], paint: { kind: 'solid', color: [0, 0, 1, 1] }, alpha: 1 }] },
  { name: 'deferred B remains inside its Tspan opacity group', svg: '<svg><text x="2" y="8" fill="red">A<tspan fill="blue" opacity=".5">B</tspan></text></svg>', read: true, walk: true, deferredGlyphs: true, shapedText: ['AB'], opacities: [1, 1, .5],
    nativeGlyphs: [{ character: 1, position: [6, 8], box: [6, 8, 1, 2], matrix: [1, 0, 0, -1, 0, 32], paint: { kind: 'solid', color: [0, 0, 1, 1] }, alpha: 1 }] },
  { name: 'object-box clip bounds include the deferred B ink', svg: '<svg><defs><clipPath id="c" clipPathUnits="objectBoundingBox"><rect width="1" height="1"/></clipPath></defs><g clip-path="url(#c)"><text y="4" fill="red">A<tspan fill="blue">B</tspan></text></g></svg>', read: true, walk: true, deferredGlyphs: true, shapedText: ['AB', 'AB'], clipWidth: 5, clipHeight: 2, clipY: 4,
    nativeGlyphs: [{ character: 1, position: [4, 4], box: [4, 4, 1, 2], matrix: [1, 0, 0, -1, 0, 32], paint: { kind: 'solid', color: [0, 0, 1, 1] }, alpha: 1 }] },
  { name: 'foreign glyph data token is refused before sink painting', svg: '<svg><text fill="red">A<tspan fill="blue">B</tspan></text></svg>', read: true, walk: false, deferredGlyphs: true, glyphFault: 'token', shapedText: ['AB'], paints: [], nativeGlyphs: [], events: [] },
  { name: 'negative deferred glyph box is refused before sink painting', svg: '<svg><text fill="red">A<tspan fill="blue">B</tspan></text></svg>', read: true, walk: false, deferredGlyphs: true, glyphFault: 'negative-box', shapedText: ['AB'], paints: [], nativeGlyphs: [], events: [] },
  { name: 'nonfinite deferred glyph box is refused before sink painting', svg: '<svg><text fill="red">A<tspan fill="blue">B</tspan></text></svg>', read: true, walk: false, deferredGlyphs: true, glyphFault: 'nonfinite-box', shapedText: ['AB'], paints: [], nativeGlyphs: [], events: [] },
  { name: 'out-of-range deferred glyph UTF16 index is refused before sink painting', svg: '<svg><text fill="red">A<tspan fill="blue">B</tspan></text></svg>', read: true, walk: false, deferredGlyphs: true, glyphFault: 'out-of-range-character', shapedText: ['AB'], paints: [], nativeGlyphs: [], events: [] },
  { name: 'equivalent vector paints ignore native palette opacity metadata', svg: '<svg><defs><linearGradient id="g"><stop offset="0" stop-color="red" stop-opacity=".5"/></linearGradient></defs><text fill="red" fill-opacity=".5">A<tspan fill="url(#g)" fill-opacity="1">A</tspan></text></svg>', read: true, walk: true, overlapGlyphs: true, shapedText: ['AA'], fills: [[1, 0, 0, .5]] },
  { name: 'gradient glyph alpha keeps fill opacity while stop colors include both opacities', svg: '<svg><defs><linearGradient id="g" gradientUnits="userSpaceOnUse" x2="32"><stop offset="0" stop-color="red" stop-opacity=".25"/><stop offset="1" stop-color="blue" stop-opacity=".75"/></linearGradient></defs><text fill="url(#g)" fill-opacity=".5">B</text></svg>', read: true, walk: true, deferredGlyphs: true, shapedText: ['B'], nativeGlyphCount: 1, nativeGlyphAlphas: [.5], nativeGlyphStopAlphas: [.125, .375] },
  { name: 'one-stop gradient glyph keeps source fill opacity after solid collapse', svg: '<svg><defs><linearGradient id="g" gradientUnits="userSpaceOnUse" x2="32"><stop offset="0" stop-color="red" stop-opacity=".25"/></linearGradient></defs><text fill="url(#g)" fill-opacity=".5">B</text></svg>', read: true, walk: true, deferredGlyphs: true, shapedText: ['B'], nativeGlyphCount: 1, nativeGlyphAlphas: [.5], nativeGlyphColorAlphas: [.125] },
  { name: 'exactly 128 deferred gradient glyph passes fit the bounded layer budget', svg: '<svg><defs><linearGradient id="g" gradientUnits="userSpaceOnUse" x2="32"><stop offset="0" stop-color="red"/><stop offset="1" stop-color="blue"/></linearGradient></defs><text fill="url(#g)">BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB</text></svg>', read: true, walk: true, deferredGlyphs: true, shapedText: ['BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB'], nativeGlyphCount: 128 },
  { name: '129 deferred gradient glyph passes refuse atomically before painting', svg: '<svg><defs><linearGradient id="g" gradientUnits="userSpaceOnUse" x2="32"><stop offset="0" stop-color="red"/><stop offset="1" stop-color="blue"/></linearGradient></defs><text fill="url(#g)">BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB</text></svg>', read: true, walk: false, deferredGlyphs: true, shapedText: ['BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB'], nativeGlyphCount: 0, paints: [], nativeGlyphs: [], events: [] },
]

type Completed = Readonly<{ code: number | null; signal: NodeJS.Signals | null; stdout: string; stderr: string }>
async function runOwned(child: ChildProcess, input: string, timeoutMs: number, outputLimit: number, onProcess: (pid: number) => void): Promise<Completed> {
  let timer: NodeJS.Timeout | undefined, bytes = 0
  const stdout: Buffer[] = [], stderr: Buffer[] = []
  const completed = new Promise<Completed>((resolve, reject) => {
    const collect = (parts: Buffer[]) => (value: Buffer): void => { bytes += value.length; if (bytes > outputLimit) { reject(Error('Text-outline fixture output exceeded its limit')); return } parts.push(value) }
    child.stdout?.on('data', collect(stdout)); child.stderr?.on('data', collect(stderr)); child.once('error', reject)
    child.once('close', (code, signal) => resolve({ code, signal, stdout: Buffer.concat(stdout).toString('utf8'), stderr: Buffer.concat(stderr).toString('utf8') }))
  })
  try {
    assert.ok(child.pid, 'detached native child has a PID'); onProcess(child.pid)
    child.stdin?.on('error', () => {}); child.stdin?.end(input)
    return await Promise.race([completed, new Promise<never>((_, reject) => { timer = setTimeout(() => reject(Error('Text-outline fixture timed out')), timeoutMs) })])
  } finally { clearTimeout(timer); await stopOwnedChild(child, 250, true) }
}

const modelFor = (svg: string) => userRaycastSVGModel(`data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`)

test('synthetic SVG text outline shapes strict models through the ordinary walk', { skip: process.platform !== 'darwin', timeout: 120_000 }, async t => {
  const models = vectors.map(vector => {
    const model = modelFor(vector.svg)
    if (vector.admittedDashEntries !== undefined) assert.equal(model?.nodes.find(node => node.kind === 'text')?.style?.['stroke-dasharray']?.length, vector.admittedDashEntries, vector.name + ': Host parser retains every intended dash entry')
    return model
  })
  const input = `${models.map((model, index) => `${JSON.stringify({ model, reserveFailure: vectors[index]!.reserveFailure ?? false, malformedPath: vectors[index]!.malformedPath ?? false, malformedGlyphs: vectors[index]!.malformedGlyphs ?? null, ligature: vectors[index]!.ligature ?? false, overlapGlyphs: vectors[index]!.overlapGlyphs ?? false, deferredGlyphs: vectors[index]!.deferredGlyphs ?? false, glyphFault: vectors[index]!.glyphFault ?? null })}\n`).join('')}`
  const temporary = mkdtempSync(join(realpathSync(tmpdir()), 'tockteam-raycast-svg-text-outline-')), root = `${temporary}.noindex`
  renameSync(temporary, root); chmodSync(root, 0o700)
  const identity = lstatSync(root), compilerPids: number[] = [], readerPids: number[] = []
  const ownedChildren: ChildProcess[] = []
  let workFailed = false
  try {
    const [clang, sdk] = userRaycastMacToolchain(), modules = join(root, 'modules'), source = join(root, 'text-outline.mm'), binary = join(root, 'text-outline')
    mkdirSync(modules); writeFileSync(source, nativeSource)
    const compiler = spawn(join(dirname(clang), 'clang++'), ['-arch', 'arm64', '-arch', 'x86_64', '-std=c++17', '-mmacosx-version-min=12.0', '-fobjc-arc', '-Wall', '-Wextra', '-Werror', '-isysroot', sdk, `-I${fileURLToPath(new URL('../src/', import.meta.url))}`, '-framework', 'Foundation', source, '-o', binary], {
      shell: false, detached: true, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, TMPDIR: root, CLANG_MODULE_CACHE_PATH: modules },
    })
    ownedChildren.push(compiler)
    const built = await runOwned(compiler, '', 60_000, 1024 * 1024, pid => compilerPids.push(pid))
    assert.equal(built.code, 0, `Foundation-only universal compiler failed (${built.signal ?? built.code}): ${built.stdout}${built.stderr}`)
    assert.equal(built.stderr, '')
    const reader = spawn(binary, [], { shell: false, detached: true, stdio: ['pipe', 'pipe', 'pipe'] })
    ownedChildren.push(reader)
    const result = await runOwned(reader, input, 30_000, 2 * 1024 * 1024, pid => readerPids.push(pid))
    assert.equal(result.code, 0, `Foundation SVG text-outline reader failed (${result.signal ?? result.code}): ${result.stderr}`)
    assert.equal(result.stderr, '')
    const actual = result.stdout.trimEnd().split('\n').map(line => JSON.parse(line) as Observation)
    assert.equal(actual.length, vectors.length)
    const failures: Error[] = []
    vectors.forEach((vector, index) => { try {
      const row = actual[index]!
      assert.equal(row.read, vector.read, `${vector.name}: public strict-reader admission`)
      assert.equal(row.walk, vector.walk, `${vector.name}: ordinary Walk result`)
      if (vector.reserveFailure) { assert.deepEqual(row.reservations, [false, false], `${vector.name}: failure remains latched`); assert.equal(row.lateReserve, false, `${vector.name}: expired lease cannot reserve`) }
      if (vector.calls) assert.deepEqual(row.calls, vector.calls, `${vector.name}: Shaper request and text`)
      if (vector.shapedText) assert.deepEqual(row.shapedText, vector.shapedText, `${vector.name}: complete positioned chunks share one shaping operation`)
      if (vector.baselines) assert.deepEqual(row.baselines, vector.baselines, `${vector.name}: public Shaper runs receive the effective dominant baseline`)
      if (vector.paints) assert.deepEqual(row.paints, vector.paints, `${vector.name}: exact outline geometry`)
      if (vector.fills) assert.deepEqual(row.fills, vector.fills, `${vector.name}: resolved fill colors`)
      if (vector.draws) assert.deepEqual(row.draws, vector.draws, `${vector.name}: resolved paint and stroke order`)
      if (vector.nativeGlyphs) assert.deepEqual(row.nativeGlyphs, vector.nativeGlyphs, `${vector.name}: synthetic deferred glyph data reaches the data-only sink`)
      if (vector.nativeGlyphCount !== undefined) assert.equal(row.nativeGlyphs.length, vector.nativeGlyphCount, `${vector.name}: bounded deferred glyph count`)
      if (vector.nativeGlyphAlphas) assert.deepEqual(row.nativeGlyphs.map(glyph => glyph.alpha), vector.nativeGlyphAlphas, `${vector.name}: deferred glyph paint opacity`)
      if (vector.nativeGlyphStopAlphas) {
        const paint = row.nativeGlyphs[0]?.paint as { stops?: readonly (readonly [number, readonly number[]])[] } | undefined
        assert.deepEqual(paint?.stops?.map(stop => stop[1][3]), vector.nativeGlyphStopAlphas, `${vector.name}: gradient stop alpha includes fill and stop opacity`)
      }
      if (vector.nativeGlyphColorAlphas) {
        assert.deepEqual(row.nativeGlyphs.map(glyph => (glyph.paint as { color?: readonly number[] } | undefined)?.color?.[3]), vector.nativeGlyphColorAlphas, `${vector.name}: collapsed gradient color alpha includes both opacities`)
      }
      if (vector.events) assert.deepEqual(row.events, vector.events, `${vector.name}: path and deferred glyph paint order`)
      if (vector.strokeWidths) assert.deepEqual(row.strokeWidths, vector.strokeWidths, `${vector.name}: computed stroke width per paint`)
      if (vector.opacities) assert.deepEqual(row.opacities, vector.opacities, `${vector.name}: opacity layers`)
      if (vector.clipWidth !== undefined) {
        assert.ok(row.clips.length > 0, `${vector.name}: object-box clip was applied`)
        assert.equal(row.silhouettes.length, 1, `${vector.name}: one clip silhouette`)
        const silhouette = row.silhouettes[0]!.matrix as readonly number[]
        assert.deepEqual(silhouette, [vector.clipWidth, 0, 0, -vector.clipHeight!, 0, 32 - (vector.clipY ?? 0)], `${vector.name}: clip maps the measured text ink bounds`)
      }
      if (vector.silhouettePath) assert.deepEqual(row.silhouettes[0]?.path, vector.silhouettePath, `${vector.name}: exact text outline in clip coverage`)
    } catch (cause) { failures.push(Error(vector.name, { cause })) } })
    if (failures.length) throw new AggregateError(failures, `${failures.length} text-outline vectors failed: ${failures.map(error => error.message + ': ' + String(error.cause)).join('; ')}`)
    const deferredCases=vectors.filter(vector=>vector.deferredGlyphs).length
    t.diagnostic(`${vectors.length} strict-reader Walk vectors used fixed synthetic outlines, including ${deferredCases} bounded FakeGlyphData cases observed by a data-only sink; no platform drawing or font APIs`)
  } catch (error) { workFailed = true; throw error } finally {
    const retired = ownedChildren.every(child => hasOwnedChildRetired(child, { group: true }))
    if (!retired) {
      t.diagnostic(`retained private root ${root}: owned process-group retirement remains unproved`)
      if (!workFailed) throw Error('Native fixture retirement remains unproved; private root retained')
    } else {
      const after = lstatSync(root)
      assert.equal(after.dev, identity.dev, 'private root device identity is unchanged before removal')
      assert.equal(after.ino, identity.ino, 'private root inode identity is unchanged before removal')
      assert.ok(after.isDirectory() && !after.isSymbolicLink(), 'private root remains the original real directory')
      assert.equal(after.uid, identity.uid); assert.equal(after.uid, process.getuid?.())
      assert.equal(after.mode, identity.mode); assert.equal(after.mode & 0o777, 0o700)
      assert.equal(realpathSync(root), root)
      rmSync(root, { recursive: true }); assert.equal(existsSync(root), false)
      t.diagnostic(`private .noindex root ${root} (dev=${identity.dev}, ino=${identity.ino}) identity-checked then removed; compiler groups [${compilerPids.join(', ')}] and reader groups [${readerPids.join(', ')}] retired by runOwned`)
    }
  }
})
