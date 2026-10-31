import assert from 'node:assert/strict'
import { spawn, type ChildProcess } from 'node:child_process'
import { chmodSync, existsSync, lstatSync, mkdirSync, mkdtempSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import { userRaycastSVGModel } from '../src/user-raycast-svg-model.ts'
// @ts-expect-error First-party compiler resolver is JavaScript-only.
import { userRaycastMacToolchain } from '../scripts/user-raycast-applications-build.mjs'
// @ts-expect-error First-party cleanup owns the exact detached child/group.
import { stopOwnedChild } from '../scripts/trusted-raycast-process.mjs'

const nativeSource = String.raw`#import <Foundation/Foundation.h>
#include "user-raycast-menu-svg-font-provider.h"
#include "user-raycast-menu-svg-walk.h"
#include <iostream>
#include <limits>
#include <string>
#include <vector>
using namespace UserRaycastMenuSVGFontFace;
using namespace UserRaycastMenuSVGFontProvider;
using namespace UserRaycastMenuSVGFont;
namespace Font=UserRaycastMenuSVGFont;
static double number(id value) {
  if ([value isKindOfClass:NSString.class]) {
    if ([value isEqual:@"nan"]) return std::numeric_limits<double>::quiet_NaN();
    if ([value isEqual:@"infinity"]) return std::numeric_limits<double>::infinity();
    if ([value isEqual:@"-infinity"]) return -std::numeric_limits<double>::infinity();
  }
  return [value doubleValue];
}
static Range rangeFrom(id raw) { NSArray *pair=(NSArray *)raw; return Range{number(pair[0]),number(pair[1])}; }
static std::optional<Range> optionalRange(id raw) {
  return !raw || raw==NSNull.null ? std::nullopt : std::optional<Range>(rangeFrom(raw));
}
static id optionalNumber(const std::optional<double>& value) { return value ? @(*value) : (id)NSNull.null; }
static Faces decodeFaces(id raw) {
  Faces faces;
  for (NSDictionary *item in (NSArray *)raw) faces.push_back(StyledFace{
    rangeFrom(item[@"weight"]),rangeFrom(item[@"width"]),optionalRange(item[@"angle"]),optionalRange(item[@"italic"])});
  return faces;
}
// Observe the ordinary walk through its data-only Sink interface. These
// methods perform no drawing, image decoding or platform font operations.
struct DataSink {
  NSMutableArray *paints=[NSMutableArray array];
  bool push(const std::optional<UserRaycastMenuSVGLayout::Clip>&,double) { return true; }
  void pop(bool) {}
  bool empty() { return true; }
  bool silhouette(const UserRaycastMenuSVGPrimitives::Primitive&,const UserRaycastMenuSVGGeometry::Matrix&,bool) { return true; }
  template<class Draw> bool intersect(Draw draw) { return draw(*this); }
  template<class Mask,class Target> bool masked(Mask mask,Target target) { return mask(*this) && target(*this); }
  bool image(const UserRaycastMenuSVGImage::Placement&,const UserRaycastMenuSVGGeometry::Matrix&,NSString *) { return false; }
  bool paint(const UserRaycastMenuSVGPrimitives::Primitive& primitive,const UserRaycastMenuSVGGeometry::Matrix&,
      const UserRaycastMenuSVGGradient::Paint&,const UserRaycastMenuSVGGradient::Paint&,const UserRaycastMenuSVGPaint::Stroke&,bool,UserRaycastMenuSVGWalk::Budget&) {
    NSMutableArray *values=[NSMutableArray array]; for (double value:primitive.values) [values addObject:@(value)];
    [paints addObject:values]; return true;
  }
};
int main() {
  std::string line;
  while (std::getline(std::cin,line)) { @autoreleasepool {
    NSData *data=[NSData dataWithBytes:line.data() length:line.size()];
    NSDictionary *row=[NSJSONSerialization JSONObjectWithData:data options:0 error:nil];
    NSArray *family=(NSArray *)row[@"family"];
    Font::Request request{family,number(row[@"size"]),number(row[@"weight"])};
    size_t work=[row[@"work"] unsignedLongLongValue];
    NSMutableArray *reserveCalls=[NSMutableArray array], *reserveResults=[NSMutableArray array];
    NSMutableArray *lookedUp=[NSMutableArray array], *lookups=[NSMutableArray array], *measurements=[NSMutableArray array];
    bool reservationFailed=false;
    Font::Reserve reserve;
    if (![row[@"missingReserve"] boolValue]) reserve=[&](size_t count) {
      [reserveCalls addObject:@(count)];
      bool accepted=!reservationFailed && work<=8192 && count<=8192-work;
      if (accepted) work+=count; else reservationFailed=true;
      [reserveResults addObject:@(accepted)];
      return accepted;
    };
    NSArray *lookupConfig=row[@"lookups"] ?: @[];
    NSUInteger lookupIndex=0;
    Lookup lookup;
    if (![row[@"missingLookup"] boolValue]) lookup=[&](NSDictionary *name,const Font::Reserve& canReserve) -> std::optional<Faces> {
      [lookedUp addObject:name ?: NSNull.null];
      NSUInteger index=lookupIndex++;
      NSDictionary *spec=index<lookupConfig.count ? lookupConfig[index] : @{};
      NSMutableArray *nested=[NSMutableArray array];
      for (NSNumber *amount in spec[@"reserve"] ?: @[]) [nested addObject:@(canReserve([amount unsignedLongLongValue]))];
      [lookups addObject:@{@"reserveResults":nested}];
      if ([spec[@"error"] boolValue]) return {};
      return decodeFaces(spec[@"faces"] ?: @[]);
    };
    NSDictionary *measureConfig=row[@"measure"] ?: @{};
    NSUInteger measureIndex=0;
    Measure measure;
    if (![row[@"missingMeasure"] boolValue]) measure=[&](NSDictionary *name,const StyledSelected& selected,const Font::Request& original,const Font::Reserve& canReserve) -> std::optional<Metrics> {
      NSMutableArray *nested=[NSMutableArray array];
      for (NSNumber *amount in measureConfig[@"reserve"] ?: @[]) [nested addObject:@(canReserve([amount unsignedLongLongValue]))];
      [measurements addObject:@{
        @"family":name ?: NSNull.null,@"index":@(selected.index),@"weight":@(selected.weight),@"width":@(selected.width),
        @"angle":optionalNumber(selected.angle),@"italic":optionalNumber(selected.italic),
        @"requestSize":@(original.size),@"requestWeight":@(original.weight),@"requestFamily":original.family ?: (id)NSNull.null,
        @"reserveResults":nested
      }];
      if ([measureConfig[@"inspectionError"] boolValue]) return {};
      id rawHeight=measureConfig[@"xHeight"];
      std::optional<double> xHeight=(!rawHeight || rawHeight==NSNull.null) ? std::nullopt : std::optional<double>(number(rawHeight));
      NSArray *spaceByIndex=measureConfig[@"spaceByIndex"];
      NSArray *spaceByCall=measureConfig[@"spaceByCall"];
      NSUInteger call=measureIndex++;
      bool supportsSpace=spaceByCall && call<spaceByCall.count ? [spaceByCall[call] boolValue]
        : (spaceByIndex && selected.index<spaceByIndex.count ? [spaceByIndex[selected.index] boolValue]
          : (measureConfig[@"supportsSpace"] ? [measureConfig[@"supportsSpace"] boolValue] : true));
      return Metrics{supportsSpace,xHeight};
    };
    auto providerValue=UserRaycastMenuSVGFontProvider::provider(lookup,measure);
    std::optional<double> result;
    DataSink sink; id walked=NSNull.null;
    if (row[@"model"]) {
      NSData *modelData=[NSJSONSerialization dataWithJSONObject:row[@"model"] options:0 error:nil];
      auto model=UserRaycastMenuSVG::read(modelData);
      walked=@(model && UserRaycastMenuSVGWalk::walk(*model,sink,providerValue));
    } else if (providerValue) result=providerValue(request,reserve);
    NSDictionary *output=@{
      @"name":row[@"name"] ?: NSNull.null,
      @"matched":@(result.has_value()),@"value":result ? @(*result) : (id)NSNull.null,
      @"work":@(work),@"lookedUp":lookedUp,@"lookups":lookups,@"measurements":measurements,
      @"reserveCalls":reserveCalls,@"reserveResults":reserveResults,@"walk":walked,@"paints":sink.paints
    };
    NSData *encoded=[NSJSONSerialization dataWithJSONObject:output options:0 error:nil];
    if (!encoded) { std::cout << "null\n"; continue; }
    std::cout.write(static_cast<const char *>(encoded.bytes),encoded.length); std::cout << '\n';
  }}
  return 0;
}`

type Numeric = number | 'nan' | 'infinity' | '-infinity'
type Range = readonly [Numeric, Numeric]
type Face = Readonly<{ weight: Range; width: Range; angle: Range | null; italic: Range | null }>
type Family = Readonly<{ kind: 'family' | 'generic'; name: string }>
type LookupCase = Readonly<{ faces?: readonly Face[]; error?: boolean; reserve?: readonly number[] }>
type MeasureCase = Readonly<{ xHeight?: Numeric | null; inspectionError?: boolean; supportsSpace?: boolean; spaceByIndex?: readonly boolean[]; spaceByCall?: readonly boolean[]; reserve?: readonly number[] }>
type Measured = Readonly<{ family: Family | null; index: number; weight: number; width: number; angle: number | null; italic: number | null; requestSize: number; requestWeight: number; requestFamily: readonly Family[]; reserveResults: readonly boolean[] }>
type Expected = Readonly<{ value: number | null; work: number; lookedUp?: readonly (Family | null)[]; measurements?: readonly Measured[]; reserveCalls?: readonly number[]; reserveResults?: readonly boolean[]; walk?: boolean; paints?: readonly (readonly number[])[] }>
type Vector = Readonly<{ name: string; family: unknown; size: Numeric; weight: Numeric; work?: number; lookups?: readonly LookupCase[]; measure?: MeasureCase; missingLookup?: boolean; missingMeasure?: boolean; missingReserve?: boolean; model?: unknown; expected: Expected }>
type Observation = Readonly<{ name: string; matched: boolean; value: number | null; work: number; lookedUp: readonly (Family | null)[]; measurements: readonly Measured[]; reserveCalls: readonly number[]; reserveResults: readonly boolean[]; walk: boolean | null; paints: readonly (readonly number[])[] }>

const serif: Family = { kind: 'generic', name: 'serif' }
const family = (name: string): Family => ({ kind: 'family', name })
const face = (weight: Range = [400, 400], width: Range = [100, 100], angle: Range | null = [0, 0], italic: Range | null = null): Face => ({ weight, width, angle, italic })
const selected = (familyValue: Family | null, requestFamily: readonly Family[], size: number, requestedWeight: number, index: number, weight: number, width: number, angle: number | null, italic: number | null, reserveResults: readonly boolean[] = []): Measured => ({ family: familyValue, index, weight, width, angle, italic, requestSize: size, requestWeight: requestedWeight, requestFamily, reserveResults })
const success = (name: string, input: Omit<Vector, 'name' | 'expected'>, value: number, additional: Omit<Expected, 'value' | 'work'> = {}, charge = 0): Vector => ({ name, ...input, expected: { value, work: (input.work ?? 0) + charge, ...additional } })
const failure = (name: string, input: Omit<Vector, 'name' | 'expected'>, additional: Omit<Expected, 'value' | 'work'> = {}, acceptedWork = input.work ?? 0): Vector => ({ name, ...input, expected: { value: null, work: acceptedWork, ...additional } })
const requests = (families: readonly Family[], size: Numeric = 16, weight: Numeric = 400): Omit<Vector, 'name' | 'expected'> => ({ family: families, size, weight })

const vectors: readonly Vector[] = [
  success('first available requested family is measured', { ...requests([family('Example Sans'), serif]), lookups: [{ faces: [face()] }], measure: { xHeight: 4 } }, 4, {
    lookedUp: [family('Example Sans')], measurements: [selected(family('Example Sans'), [family('Example Sans'), serif], 16, 400, 0, 400, 100, 0, null)],
    reserveCalls: [0, 1, 0, 2, 1, 0], reserveResults: [true, true, true, true, true, true],
  }, 4, ),
  success('empty first family advances to the next requested family', { ...requests([family('Missing'), serif]), lookups: [{ faces: [] }, { faces: [face()] }], measure: { xHeight: 5 } }, 5, {
    lookedUp: [family('Missing'), serif], reserveCalls: [0, 1, 0, 1, 0, 2, 1, 0], reserveResults: Array(8).fill(true),
  }, 5),
  success('all requested families missing advances to the platform default', { ...requests([family('Missing A'), family('Missing B')]), lookups: [{ faces: [] }, { faces: [] }, { faces: [face()] }], measure: { xHeight: 8 } }, 8, {
    lookedUp: [family('Missing A'), family('Missing B'), null], reserveCalls: [0, 1, 0, 1, 0, 1, 0, 2, 1, 0], reserveResults: Array(10).fill(true),
  }, 6),
  failure('empty platform-default family result is unavailable', { ...requests([family('Missing')]), lookups: [{ faces: [] }, { faces: [] }] }, {
    lookedUp: [family('Missing'), null], reserveCalls: [0, 1, 0, 1, 0], reserveResults: [true, true, true, true, true],
  }, 2),
  failure('platform-default lookup error aborts without measuring', { ...requests([family('Missing')]), lookups: [{ faces: [] }, { error: true }] }, {
    lookedUp: [family('Missing'), null], reserveCalls: [0, 1, 0, 1, 0], reserveResults: [true, true, true, true, true],
  }, 2),
  failure('first family lookup error stops before later families or default', { ...requests([family('Broken'), serif]), lookups: [{ error: true }, { faces: [face()] }] }, {
    lookedUp: [family('Broken')], reserveCalls: [0, 1, 0], reserveResults: [true, true, true],
  }, 1),
  success('quoted family serif and generic serif remain distinct ordered entries', { ...requests([family('serif'), serif]), lookups: [{ faces: [] }, { faces: [face()] }], measure: { xHeight: 3 } }, 3, {
    lookedUp: [family('serif'), serif], reserveCalls: [0, 1, 0, 1, 0, 2, 1, 0], reserveResults: Array(8).fill(true),
  }, 5),
  success('family spelling and whitespace are forwarded without trimming or folding', { ...requests([family(' Serif ')]), lookups: [{ faces: [face()] }], measure: { xHeight: 2 } }, 2, {
    lookedUp: [family(' Serif ')], reserveCalls: [0, 1, 0, 2, 1, 0], reserveResults: Array(6).fill(true),
  }, 4),
  success('normal width is chosen before a narrower lower-weight face', { ...requests([family('Width')]), lookups: [{ faces: [face([900, 900]), face([400, 400], [90, 99], null, [0, 0])] }], measure: { xHeight: 1 } }, 1, {
    measurements: [selected(family('Width'), [family('Width')], 16, 400, 0, 900, 100, 0, null)],
  }, 6),
  success('positive angle style is preferred to italic before weight matching', { ...requests([family('Style')]), lookups: [{ faces: [face([400, 400], [100, 100], null, [0, 0]), face([900, 900], [100, 100], [90, 90])] }], measure: { xHeight: 1 } }, 1, {
    measurements: [selected(family('Style'), [family('Style')], 16, 400, 1, 900, 100, 90, null)],
  }, 6),
  success('CSS weight search chooses the preferred surviving weight range', { ...requests([family('Weight')], 16, 450), lookups: [{ faces: [face([500, 600]), face([400, 430])] }], measure: { xHeight: 1 } }, 1, {
    measurements: [selected(family('Weight'), [family('Weight')], 16, 450, 0, 500, 100, 0, null)],
  }, 6),
  success('measurement zero is a known valid x-height', { ...requests([family('Zero')]), lookups: [{ faces: [face()] }], measure: { xHeight: 0 } }, 0, {}, 4),
  success('unknown x-height falls back for the first space-matching family', { ...requests([family('First'), family('Second')]), lookups: [{ faces: [face()] }], measure: { xHeight: null } }, 8, {
    lookedUp: [family('First')], measurements: [selected(family('First'), [family('First'), family('Second')], 16, 400, 0, 400, 100, 0, null)],
    reserveCalls: [0, 1, 0, 2, 1, 0], reserveResults: Array(6).fill(true),
  }, 4),
  success('a listed family without a space match advances to the next listed family', { ...requests([family('No Space'), family('Has Space')]), lookups: [{ faces: [face()] }, { faces: [face()] }], measure: { spaceByCall: [false, true], xHeight: 2 } }, 2, {
    lookedUp: [family('No Space'), family('Has Space')],
    measurements: [selected(family('No Space'), [family('No Space'), family('Has Space')], 16, 400, 0, 400, 100, 0, null), selected(family('Has Space'), [family('No Space'), family('Has Space')], 16, 400, 0, 400, 100, 0, null)],
  }, 8),
  success('space coverage is tested only for the selected face, not alternate faces in its family', { ...requests([family('Selected face'), family('Next family')]), lookups: [{ faces: [face(), face([400, 400], [100, 100], [10, 10])] }, { faces: [face()] }], measure: { spaceByCall: [false, true], xHeight: 3 } }, 3, {
    lookedUp: [family('Selected face'), family('Next family')],
    measurements: [selected(family('Selected face'), [family('Selected face'), family('Next family')], 16, 400, 0, 400, 100, 0, null), selected(family('Next family'), [family('Selected face'), family('Next family')], 16, 400, 0, 400, 100, 0, null)],
  }, 10),
  failure('measurement inspection error aborts instead of advancing', { ...requests([family('Inspection error'), family('Later')]), lookups: [{ faces: [face()] }], measure: { inspectionError: true } }, {
    lookedUp: [family('Inspection error')], measurements: [selected(family('Inspection error'), [family('Inspection error'), family('Later')], 16, 400, 0, 400, 100, 0, null)],
  }, 4),
  success('the platform default is the final fallback even when it does not match space', { ...requests([family('No Space')]), lookups: [{ faces: [face()] }, { faces: [face()] }], measure: { spaceByCall: [false, false], xHeight: 6 } }, 6, {
    lookedUp: [family('No Space'), null], measurements: [selected(family('No Space'), [family('No Space')], 16, 400, 0, 400, 100, 0, null), selected(null, [family('No Space')], 16, 400, 0, 400, 100, 0, null)],
  }, 8),
  success('platform default without space match and without x-height uses half-em fallback', { ...requests([family('No Space')]), lookups: [{ faces: [] }, { faces: [face()] }], measure: { supportsSpace: false, xHeight: null } }, 8, {
    lookedUp: [family('No Space'), null], measurements: [selected(null, [family('No Space')], 16, 400, 0, 400, 100, 0, null)],
  }, 5),
  failure('platform-default measurement inspection error remains an error', { ...requests([family('Missing')]), lookups: [{ faces: [] }, { faces: [face()] }], measure: { inspectionError: true } }, {
    lookedUp: [family('Missing'), null], measurements: [selected(null, [family('Missing')], 16, 400, 0, 400, 100, 0, null)],
  }, 5),
  ...(['nan', 'infinity', '-infinity', -1, 1e9 + 1] as const).map(value => success(`invalid measured height ${String(value)} falls back without advancing family`, {
    ...requests([family('First'), family('Second')]), lookups: [{ faces: [face()] }], measure: { xHeight: value },
  }, 8, { lookedUp: [family('First')], reserveCalls: [0, 1, 0, 2, 1, 0], reserveResults: Array(6).fill(true) }, 4)),
  success('valid family and zero font size return zero without callbacks or reservations', { ...requests([family('Zero')], 0), missingLookup: true, missingMeasure: true, missingReserve: true }, 0),
  failure('nonzero font size requires a usable reserve callback', { ...requests([family('No reserve')]), missingReserve: true }),
  failure('nonzero font size requires a lookup callback', { ...requests([family('No lookup')]), missingLookup: true }),
  failure('nonzero font size requires a measurement callback', { ...requests([family('No measure')]), missingMeasure: true }),
  failure('empty family list is invalid before reservation', { ...requests([]), lookups: [{ faces: [face()] }] }),
  failure('invalid generic family name rejects before reservation', { ...requests([{ kind: 'generic', name: 'not-a-generic' } as Family]), lookups: [{ faces: [face()] }] }),
  failure('family entry with extra fields is invalid before reservation', { ...requests([{ kind: 'family', name: 'Valid', extra: true } as unknown as Family]), lookups: [{ faces: [face()] }] }),
  failure('negative font size rejects before reservation', { ...requests([serif], -1) }),
  failure('font size above one billion rejects before reservation', { ...requests([serif], 1e9 + 1) }),
  failure('NaN font size rejects before reservation', { ...requests([serif], 'nan') }),
  failure('infinite font size rejects before reservation', { ...requests([serif], 'infinity') }),
  failure('font weight below one rejects before reservation', { ...requests([serif], 16, 0) }),
  failure('font weight above one thousand rejects before reservation', { ...requests([serif], 16, 1001) }),
  failure('NaN font weight rejects before reservation', { ...requests([serif], 16, 'nan') }),
  failure('all candidate faces must validate before measuring an early match', { ...requests([family('Bad tail')]), lookups: [{ faces: [face(), face([1001, 1001])] }] }, {}, 5),
  failure('more than 256 candidate faces is a lookup error, not unavailable', { ...requests([family('Oversized'), serif]), lookups: [{ faces: Array.from({ length: 257 }, () => face()) }, { faces: [face()] }] }, { lookedUp: [family('Oversized')], reserveCalls: [0, 1, 0], reserveResults: [true, true, true] }, 1),
  success('worst-case two-face match reservation charges both input and candidate work', { ...requests([family('Two faces')]), lookups: [{ faces: [face(), face()] }], measure: { xHeight: 1 } }, 1, {
    reserveCalls: [0, 1, 0, 4, 1, 0], reserveResults: Array(6).fill(true),
  }, 6),
  success('lookup and measure callback reservations are retained as shared work', { ...requests([family('Nested')]), lookups: [{ faces: [face()], reserve: [3] }], measure: { xHeight: 5, reserve: [7] } }, 5, {
    reserveCalls: [0, 1, 3, 0, 2, 1, 7, 0], reserveResults: Array(8).fill(true),
  }, 14),
  success('reserved work exactly reaches the shared cap', { ...requests([family('At cap')]), lookups: [{ faces: [face()] }], measure: { xHeight: 4 }, work: 8188 }, 4, {
    reserveCalls: [0, 1, 0, 2, 1, 0], reserveResults: Array(6).fill(true),
  }, 4),
  failure('reserve entry succeeds at cap but next lookup reservation prevents callback', { ...requests([family('No lookup')]), work: 8192 }, {
    lookedUp: [], reserveCalls: [0, 1], reserveResults: [true, false],
  }),
  failure('reserve before matching rejects before measurement when it cannot fit', { ...requests([family('No match')]), lookups: [{ faces: [face()] }], work: 8190 }, {
    lookedUp: [family('No match')], measurements: [], reserveCalls: [0, 1, 0, 2], reserveResults: [true, true, true, false],
  }, 8191),
  failure('reserve before measurement rejects without calling the measurement callback', { ...requests([family('No measure')]), lookups: [{ faces: [face()] }], work: 8189 }, {
    lookedUp: [family('No measure')], measurements: [], reserveCalls: [0, 1, 0, 2, 1], reserveResults: [true, true, true, true, false],
  }, 8192),
  failure('ignored nested lookup reservation failure is detected after callback', { ...requests([family('Nested failure')]), lookups: [{ faces: [face()], reserve: [Number.MAX_SAFE_INTEGER] }] }, {
    lookedUp: [family('Nested failure')], measurements: [], reserveCalls: [0, 1, Number.MAX_SAFE_INTEGER, 0], reserveResults: [true, true, false, false],
  }, 1),
  failure('ignored nested measurement reservation failure is detected after callback', { ...requests([family('Measure failure')]), lookups: [{ faces: [face()] }], measure: { xHeight: 4, reserve: [Number.MAX_SAFE_INTEGER] } }, {
    measurements: [selected(family('Measure failure'), [family('Measure failure')], 16, 400, 0, 400, 100, 0, null, [false])],
    reserveCalls: [0, 1, 0, 2, 1, Number.MAX_SAFE_INTEGER, 0], reserveResults: [true, true, true, true, true, false, false],
  }, 4),
  success('space-matching face without x-height after accepted work uses the documented height fallback', { ...requests([family('Measure nil')]), lookups: [{ faces: [face()] }], measure: { xHeight: null, reserve: [2] } }, 8, {
    reserveCalls: [0, 1, 0, 2, 1, 2, 0], reserveResults: Array(7).fill(true),
  }, 6),
  failure('lookup callback nil aborts without advancing to another family', { ...requests([family('Lookup error'), serif]), lookups: [{ error: true }, { faces: [face()] }] }, {
    lookedUp: [family('Lookup error')], reserveCalls: [0, 1, 0], reserveResults: [true, true, true],
  }, 1),
  success('platform default family is passed as nil to lookup and measure', { ...requests([family('Missing')]), lookups: [{ faces: [] }, { faces: [face()] }], measure: { xHeight: 6 } }, 6, {
    lookedUp: [family('Missing'), null], measurements: [selected(null, [family('Missing')], 16, 400, 0, 400, 100, 0, null)],
  }, 5),
  failure('malformed canonical style metadata aborts rather than trying the next family', { ...requests([family('Malformed'), serif]), lookups: [{ faces: [face([400, 400], [100, 100], null, null)] }, { faces: [face()] }] }, {
    lookedUp: [family('Malformed')], measurements: [],
  }, 3),
  success('family lookup with unavailable faces advances before default lookup', { ...requests([family('Unavailable')]), lookups: [{ faces: [] }, { faces: [face()] }], measure: { xHeight: 3 } }, 3, {
    lookedUp: [family('Unavailable'), null],
  }, 5),
  success('maximum admitted face set is matched within its reserved worst case', { ...requests([family('Maximum')]), lookups: [{ faces: Array.from({ length: 256 }, () => face()) }], measure: { xHeight: 4 } }, 4, {}, 514),
  success('variable italic zero and weight coordinates reach the inspector unchanged', { ...requests([family('Variable')], 16, 700), lookups: [{ faces: [face([100, 900], [100, 100], null, [0, 1])] }], measure: { xHeight: 4 } }, 4, {
    measurements: [selected(family('Variable'), [family('Variable')], 16, 700, 0, 700, 100, null, 0)],
  }, 4),
  success('all sixteen requested families precede the default', { ...requests(Array.from({ length: 16 }, (_, index) => family(`Missing ${index}`))), lookups: [...Array.from({ length: 16 }, () => ({ faces: [] })), { faces: [face()] }], measure: { xHeight: 4 } }, 4, {
    lookedUp: [...Array.from({ length: 16 }, (_, index) => family(`Missing ${index}`)), null],
  }, 20),
  success('maximum font size receives a finite half-em fallback', { ...requests([serif], 1e9), lookups: [{ faces: [face()] }] }, 5e8, {}, 4),
  success('maximum bounded known height remains valid', { ...requests([serif]), lookups: [{ faces: [face()] }], measure: { xHeight: 1e9 } }, 1e9, {}, 4),
  success('very small positive size retains its half-em fallback', { ...requests([serif], 1e-300), lookups: [{ faces: [face()] }] }, 5e-301, {}, 4),
  failure('an over-limit work counter fails its entry check', { ...requests([serif]), work: 8193 }, { lookedUp: [], reserveCalls: [0], reserveResults: [false] }),
  failure('a safe-integer work counter cannot wrap the allowance', { ...requests([serif]), work: Number.MAX_SAFE_INTEGER }, { lookedUp: [], reserveCalls: [0], reserveResults: [false] }),
]

const walkModel = (body: string): unknown => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32">${body}</svg>`
  const value = userRaycastSVGModel(`data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`)
  assert.ok(value, 'the first-party normalizer admits the walk fixture'); return value
}
const walkCase = (name: string, body: string, lookups: readonly LookupCase[], measure: MeasureCase, expected: Omit<Expected, 'value' | 'work'>): Vector => ({
  name, ...requests([serif]), model: walkModel(body), lookups, measure, expected: { value: null, work: 0, ...expected },
})
const walkVectors: readonly Vector[] = [
  walkCase('ordinary walk resolves ex geometry from the next available family', '<rect x="2ex" width="1ex" height="1ex" font-size="20" font-family="Missing, Target"/>', [{ faces: [] }, { faces: [face()] }], { xHeight: 6 }, {
    walk: true, paints: [[12, 0, 6, 6, 0, 0]], lookedUp: [family('Missing'), family('Target')],
  }),
  walkCase('ordinary walk uses half-em without searching later families for metrics', '<rect x="2ex" width="1ex" height="1ex" font-size="20" font-family="First, Later"/>', [{ faces: [face()] }], {}, {
    walk: true, paints: [[20, 0, 10, 10, 0, 0]], lookedUp: [family('First')],
  }),
  walkCase('ordinary walk skips a selected face without space coverage', '<rect x="2ex" width="1ex" height="1ex" font-size="20" font-family="First, Later"/>', [{ faces: [face()] }, { faces: [face()] }], { xHeight: 6, spaceByCall: [false, true] }, {
    walk: true, paints: [[12, 0, 6, 6, 0, 0]], lookedUp: [family('First'), family('Later')],
  }),
  walkCase('ordinary walk carries a known metric to an unchanged child font', '<g font-size="20" stroke-width="1ex"><rect x="2ex" width="1ex" height="1ex"/></g>', [{ faces: [face()] }], { xHeight: 6 }, {
    walk: true, paints: [[12, 0, 6, 6, 0, 0]], lookedUp: [serif], measurements: [selected(serif, [serif], 20, 400, 0, 400, 100, 0, null)],
  }),
  walkCase('ordinary walk rejects an ignored failed metadata reservation', '<rect width="1ex" height="1ex"/>', [{ faces: [face()], reserve: [8192] }], { xHeight: 6 }, {
    walk: false, paints: [], lookedUp: [serif], measurements: [],
  }),
  walkCase('ordinary walk stops on lookup error before painting', '<rect width="1ex" height="1ex"/>', [{ error: true }], { xHeight: 6 }, {
    walk: false, paints: [], lookedUp: [serif], measurements: [],
  }),
]

type Completed = Readonly<{ code: number | null; signal: NodeJS.Signals | null; stdout: string; stderr: string }>
async function runOwned(child: ChildProcess, input: string, timeoutMs: number, outputLimit: number, onProcess: (pid: number) => void): Promise<Completed> {
  let timer: NodeJS.Timeout | undefined, bytes = 0
  const stdout: Buffer[] = [], stderr: Buffer[] = []
  const completed = new Promise<Completed>((resolve, reject) => {
    const collect = (parts: Buffer[]) => (value: Buffer): void => {
      bytes += value.length
      if (bytes > outputLimit) { reject(Error('Font-provider fixture output exceeded its limit')); return }
      parts.push(value)
    }
    child.stdout?.on('data', collect(stdout)); child.stderr?.on('data', collect(stderr)); child.once('error', reject)
    child.once('close', (code, signal) => resolve({ code, signal, stdout: Buffer.concat(stdout).toString('utf8'), stderr: Buffer.concat(stderr).toString('utf8') }))
  })
  try {
    assert.ok(child.pid, 'detached native child has a PID'); onProcess(child.pid)
    child.stdin?.on('error', () => {}); child.stdin?.end(input)
    return await Promise.race([completed, new Promise<never>((_, reject) => { timer = setTimeout(() => reject(Error('Font-provider fixture timed out')), timeoutMs) })])
  } finally { clearTimeout(timer); await stopOwnedChild(child, 250, true) }
}

test('synthetic SVG font provider resolves family metadata with bounded shared reservations', { skip: process.platform !== 'darwin', timeout: 120_000 }, async t => {
  const allVectors = [...vectors, ...walkVectors]
  const input = `${allVectors.map(vector => JSON.stringify({ name: vector.name, family: vector.family, size: vector.size, weight: vector.weight, work: vector.work ?? 0, lookups: vector.lookups ?? [], measure: vector.measure ?? {}, missingLookup: vector.missingLookup ?? false, missingMeasure: vector.missingMeasure ?? false, missingReserve: vector.missingReserve ?? false, ...(vector.model ? { model: vector.model } : {}) })).join('\n')}\n`
  const temporary = mkdtempSync(join(tmpdir(), 'tockteam-raycast-svg-font-provider-')), root = `${temporary}.noindex`
  renameSync(temporary, root); chmodSync(root, 0o700)
  const identity = lstatSync(root), compilerPids: number[] = [], readerPids: number[] = []
  try {
    const [clang, sdk] = userRaycastMacToolchain(), modules = join(root, 'modules'), source = join(root, 'font-provider.mm'), binary = join(root, 'font-provider')
    mkdirSync(modules); writeFileSync(source, nativeSource)
    const compiler = spawn(join(dirname(clang), 'clang++'), ['-arch', 'arm64', '-arch', 'x86_64', '-std=c++17', '-mmacosx-version-min=12.0', '-fobjc-arc', '-Wall', '-Wextra', '-Werror', '-isysroot', sdk, `-I${fileURLToPath(new URL('../src/', import.meta.url))}`, '-framework', 'Foundation', source, '-o', binary], {
      shell: false, detached: true, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, TMPDIR: root, CLANG_MODULE_CACHE_PATH: modules },
    })
    const built = await runOwned(compiler, '', 60_000, 1024 * 1024, pid => compilerPids.push(pid))
    assert.equal(built.code, 0, `Foundation-only universal compiler failed (${built.signal ?? built.code}): ${built.stdout}${built.stderr}`)
    assert.equal(built.stderr, '')
    const reader = spawn(binary, [], { shell: false, detached: true, stdio: ['pipe', 'pipe', 'pipe'] })
    const result = await runOwned(reader, input, 30_000, 2 * 1024 * 1024, pid => readerPids.push(pid))
    assert.equal(result.code, 0, `Foundation font-provider reader failed (${result.signal ?? result.code}): ${result.stderr}`)
    assert.equal(result.stderr, '')
    const actual = result.stdout.trimEnd().split('\n').map(line => JSON.parse(line) as Observation)
    assert.equal(actual.length, allVectors.length)
    const failures: unknown[] = []
    allVectors.forEach((vector, index) => {
      try {
        const row = actual[index]!, expected = vector.expected
        assert.equal(row.name, vector.name)
        assert.equal(row.matched, expected.value !== null, `${vector.name}: provider result`)
        assert.equal(row.value, expected.value, `${vector.name}: metric or fallback`)
        assert.equal(row.work, expected.work, `${vector.name}: accepted reservation work`)
        if (expected.lookedUp) assert.deepEqual(row.lookedUp, expected.lookedUp, `${vector.name}: family lookup order`)
        if (expected.measurements) assert.deepEqual(row.measurements, expected.measurements, `${vector.name}: selected family and canonical face`)
        if (expected.reserveCalls) assert.deepEqual(row.reserveCalls, expected.reserveCalls, `${vector.name}: reservation sizes`)
        if (expected.reserveResults) assert.deepEqual(row.reserveResults, expected.reserveResults, `${vector.name}: reservation results`)
        if (expected.walk !== undefined) assert.equal(row.walk, expected.walk, `${vector.name}: ordinary walk result`)
        if (expected.paints) assert.deepEqual(row.paints, expected.paints, `${vector.name}: ordinary walk geometry`)
      } catch (cause) { failures.push(new Error(vector.name, { cause })) }
    })
    if (failures.length) throw new AggregateError(failures, `${failures.length} synthetic provider vectors failed`)
    t.diagnostic(`${vectors.length} synthetic font-provider vectors and ${walkVectors.length} ordinary Host-model walk vectors; supplied callbacks and data-only Sink, with no font APIs`)
  } finally {
    const after = lstatSync(root)
    assert.equal(after.dev, identity.dev, 'private root device identity is unchanged before removal')
    assert.equal(after.ino, identity.ino, 'private root inode identity is unchanged before removal')
    assert.ok(after.isDirectory() && !after.isSymbolicLink(), 'private root remains the original real directory')
    rmSync(root, { recursive: true }); assert.equal(existsSync(root), false)
    t.diagnostic(`private .noindex root ${root} (dev=${identity.dev}, ino=${identity.ino}) identity-checked then removed; compiler groups [${compilerPids.join(', ')}] and reader groups [${readerPids.join(', ')}] retired by runOwned`)
  }
})
