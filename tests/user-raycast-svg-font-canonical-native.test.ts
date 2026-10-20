import assert from 'node:assert/strict'
import { spawn, type ChildProcess } from 'node:child_process'
import { chmodSync, existsSync, lstatSync, mkdirSync, mkdtempSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
// @ts-expect-error First-party compiler resolver is JavaScript-only.
import { userRaycastMacToolchain } from '../scripts/user-raycast-applications-build.mjs'
// @ts-expect-error First-party cleanup owns the exact detached child/group.
import { stopOwnedChild } from '../scripts/trusted-raycast-process.mjs'

const nativeSource = String.raw`#import <Foundation/Foundation.h>
#include "user-raycast-menu-svg-font-face.h"
#include <cstdint>
#include <iostream>
#include <limits>
#include <string>
#include <utility>
#include <vector>
using namespace UserRaycastMenuSVGFontFace;

static double number(id value) {
  if ([value isKindOfClass:NSString.class]) {
    if ([value isEqual:@"-0"]) return -0.0;
    if ([value isEqual:@"NaN"]) return std::numeric_limits<double>::quiet_NaN();
    if ([value isEqual:@"Infinity"]) return std::numeric_limits<double>::infinity();
    if ([value isEqual:@"-Infinity"]) return -std::numeric_limits<double>::infinity();
  }
  return [value doubleValue];
}
static std::vector<Axis> axesFrom(NSArray *source) {
  std::vector<Axis> axes; axes.reserve(source.count);
  for (NSDictionary *row in source) {
    NSArray *range=row[@"range"];
    axes.push_back(Axis{uint32_t([row[@"tag"] unsignedIntValue]),Range{number(range[0]),number(range[1])},number(row[@"default"])});
  }
  return axes;
}
int main() {
  std::string line;
  while (std::getline(std::cin,line)) { @autoreleasepool {
    NSData *data=[NSData dataWithBytes:line.data() length:line.size()];
    NSDictionary *row=[NSJSONSerialization JSONObjectWithData:data options:0 error:nil];
    std::vector<Axis> axes=axesFrom(row[@"axes"] ?: @[]);
    size_t work=[row[@"work"] unsignedLongLongValue];
    NSString *operation=row[@"operation"];
    if ([operation isEqual:@"canonical"]) {
      NSDictionary *traits=row[@"traits"];
      WeightConvention convention=[row[@"convention"] isEqual:@"OpenType"] ? WeightConvention::OpenType
        : [row[@"convention"] isEqual:@"AppleLegacy"] ? WeightConvention::AppleLegacy : static_cast<WeightConvention>(99);
      auto result=UserRaycastMenuSVGFontFace::canonical(
        TableTraits{number(traits[@"weight"]),number(traits[@"width"]),bool([traits[@"italic"] boolValue]),bool([traits[@"oblique"] boolValue])},
        convention,axes,number(row[@"obliqueAngle"]),work);
      id weight=result ? @[@(result->weight.minimum),@(result->weight.maximum)] : (id)NSNull.null;
      id width=result ? @[@(result->width.minimum),@(result->width.maximum)] : (id)NSNull.null;
      id angle=result && result->angle ? @[@(result->angle->minimum),@(result->angle->maximum)] : (id)NSNull.null;
      id italic=result && result->italic ? @[@(result->italic->minimum),@(result->italic->maximum)] : (id)NSNull.null;
      NSDictionary *output=@{@"operation":@"canonical",@"name":row[@"name"] ?: NSNull.null,@"matched":@(result.has_value()),@"weight":weight,@"width":width,@"angle":angle,@"italic":italic,@"work":@(work)};
      NSData *encoded=[NSJSONSerialization dataWithJSONObject:output options:0 error:nil];
      if (!encoded) { std::cout << "null\n"; continue; }
      std::cout.write(static_cast<const char *>(encoded.bytes),encoded.length); std::cout << '\n';
      continue;
    }
    NSDictionary *source=row[@"selected"];
    id angleSource=source[@"angle"], italicSource=source[@"italic"];
    StyledSelected selected{size_t([source[@"index"] unsignedLongLongValue]),number(source[@"weight"]),number(source[@"width"]),
      angleSource==NSNull.null ? std::nullopt : std::optional<double>(number(angleSource)),
      italicSource==NSNull.null ? std::nullopt : std::optional<double>(number(italicSource))};
    auto result=UserRaycastMenuSVGFontFace::coordinates(axes,selected,number(row[@"fontSize"]),work);
    NSMutableArray *values=[NSMutableArray array];
    if (result) for (const auto& coordinate:*result) [values addObject:@{@"tag":@(coordinate.first),@"value":@(coordinate.second)}];
    NSDictionary *output=@{@"operation":@"coordinates",@"name":row[@"name"] ?: NSNull.null,@"matched":@(result.has_value()),@"coordinates":result ? values : (id)NSNull.null,@"work":@(work)};
    NSData *encoded=[NSJSONSerialization dataWithJSONObject:output options:0 error:nil];
    if (!encoded) { std::cout << "null\n"; continue; }
    std::cout.write(static_cast<const char *>(encoded.bytes),encoded.length); std::cout << '\n';
  }}
  return 0;
}`

type Numeric = number | 'NaN' | 'Infinity' | '-Infinity' | '-0'
type Channel = 'OpenType' | 'AppleLegacy' | 'Invalid'
type AxisInput = Readonly<{ tag: string; minimum: Numeric; maximum: Numeric; defaultValue: Numeric }>
type Traits = Readonly<{ weight: Numeric; width: Numeric; italic: boolean; oblique: boolean }>
type CanonicalExpected = Readonly<{ weight: readonly [number, number]; width: readonly [number, number]; angle: readonly [number, number] | null; italic: readonly [number, number] | null }> | null
type CanonicalVector = Readonly<{ operation: 'canonical'; name: string; traits: Traits; convention: Channel; axes: readonly AxisInput[]; obliqueAngle: Numeric; work: number; expectedWork: number; expected: CanonicalExpected }>
type Selected = Readonly<{ index: number; weight: Numeric; width: Numeric; angle: Numeric | null; italic: Numeric | null }>
type CoordinateExpected = readonly Readonly<{ tag: string; value: number }>[] | null
type CoordinateVector = Readonly<{ operation: 'coordinates'; name: string; axes: readonly AxisInput[]; selected: Selected; fontSize: Numeric; work: number; expectedWork: number; expected: CoordinateExpected }>
type Vector = CanonicalVector | CoordinateVector
type CanonicalObservation = Readonly<{ operation: 'canonical'; name: string; matched: boolean; weight: readonly number[] | null; width: readonly number[] | null; angle: readonly number[] | null; italic: readonly number[] | null; work: number }>
type CoordinateObservation = Readonly<{ operation: 'coordinates'; name: string; matched: boolean; coordinates: readonly Readonly<{ tag: number; value: number }>[] | null; work: number }>
type Observation = CanonicalObservation | CoordinateObservation

const tagValue = (tag: string): number => [...tag].reduce((value, character) => ((value << 8) | character.charCodeAt(0)) >>> 0, 0)
const axis = (tag: string, minimum: Numeric, maximum: Numeric, defaultValue: Numeric): AxisInput => ({ tag, minimum, maximum, defaultValue })
const defaults: Traits = { weight: 400, width: 100, italic: false, oblique: false }
const cv = (name: string, traits: Traits = defaults, axes: readonly AxisInput[] = [], obliqueAngle: Numeric = -12, convention: Channel = 'OpenType', work = 0, expected: CanonicalExpected = null, charge = false): CanonicalVector => ({
  operation: 'canonical', name, traits, convention, axes, obliqueAngle, work, expectedWork: charge ? work + 1 + axes.length : work, expected,
})
const sv = (index = 7, weight: Numeric = 525.5, width: Numeric = 112.25, angle: Numeric | null = 0, italic: Numeric | null = null): Selected => ({ index, weight, width, angle, italic })
const coords = (name: string, axes: readonly AxisInput[], selected: Selected = sv(), fontSize: Numeric = 16, work = 0, expected: CoordinateExpected = null, charge = false): CoordinateVector => ({
  operation: 'coordinates', name, axes, selected, fontSize, work, expectedWork: charge ? work + 1 + axes.length : work, expected,
})
const pair = (tag: string, value: number) => ({ tag, value })
const axes32 = Array.from({ length: 32 }, (_, index) => axis(`A${String(index).padStart(3, '0')}`, 0, 1, index / 100))

const vectors: readonly Vector[] = [
  cv('Static normal defaults to a zero angle form', defaults, [], -90, 'OpenType', 0, { weight: [400, 400], width: [100, 100], angle: [0, 0], italic: null }, true),
  cv('Static italic uses the canonical italic coordinate', { ...defaults, italic: true }, [], 12, 'OpenType', 0, { weight: [400, 400], width: [100, 100], angle: null, italic: [1, 1] }, true),
  cv('Static oblique uses the supplied fixed CSS angle', { ...defaults, oblique: true }, [], -12.5, 'OpenType', 0, { weight: [400, 400], width: [100, 100], angle: [-12.5, -12.5], italic: null }, true),
  cv('Oblique wins when the static table marks both italic and oblique', { ...defaults, italic: true, oblique: true }, [], 14, 'OpenType', 0, { weight: [400, 400], width: [100, 100], angle: [14, 14], italic: null }, true),
  cv('Modern declared weight five remains five', { ...defaults, weight: 5 }, [], -12, 'OpenType', 0, { weight: [5, 5], width: [100, 100], angle: [0, 0], italic: null }, true),
  cv('Legacy declared weight five maps to normal four hundred', { ...defaults, weight: 5 }, [], -12, 'AppleLegacy', 0, { weight: [400, 400], width: [100, 100], angle: [0, 0], italic: null }, true),
  cv('Legacy declared weight one maps to thin', { ...defaults, weight: 1 }, [], -12, 'AppleLegacy', 0, { weight: [100, 100], width: [100, 100], angle: [0, 0], italic: null }, true),
  cv('Legacy declared weight nine maps to black', { ...defaults, weight: 9 }, [], -12, 'AppleLegacy', 0, { weight: [900, 900], width: [100, 100], angle: [0, 0], italic: null }, true),
  cv('OpenType maximum table weight remains valid', { ...defaults, weight: 1000 }, [], -12, 'OpenType', 0, { weight: [1000, 1000], width: [100, 100], angle: [0, 0], italic: null }, true),
  cv('Table width at one billion remains valid', { ...defaults, width: 1_000_000_000 }, [], -12, 'OpenType', 0, { weight: [400, 400], width: [1_000_000_000, 1_000_000_000], angle: [0, 0], italic: null }, true),
  cv('Variable weight axis overrides the table weight', { ...defaults, weight: 620 }, [axis('wght', 300, 800, 400)], -12, 'OpenType', 0, { weight: [300, 800], width: [100, 100], angle: [0, 0], italic: null }, true),
  cv('Variable width axis overrides the table width', { ...defaults, width: 87.5 }, [axis('wdth', 75, 125, 100)], -12, 'OpenType', 0, { weight: [400, 400], width: [75, 125], angle: [0, 0], italic: null }, true),
  cv('Slant axis provides a CSS clockwise angle range', { ...defaults, oblique: true }, [axis('slnt', -20, 10, -5)], -12, 'OpenType', 0, { weight: [400, 400], width: [100, 100], angle: [-10, 20], italic: null }, true),
  cv('Italic axis provides its own available italic range', { ...defaults, italic: true }, [axis('ital', 0, 1, 0)], -12, 'OpenType', 0, { weight: [400, 400], width: [100, 100], angle: null, italic: [0, 1] }, true),
  cv('Both variation style axes suppress static fallback forms', { ...defaults, italic: true, oblique: true }, [axis('slnt', -15, 0, 0), axis('ital', 0, 1, 0)], -12, 'OpenType', 0, { weight: [400, 400], width: [100, 100], angle: [0, 15], italic: [0, 1] }, true),
  cv('Nonneutral italic default leaves only the italic form', defaults, [axis('slnt', -15, 0, 0), axis('ital', 0, 1, 1)], -12, 'OpenType', 0, { weight: [400, 400], width: [100, 100], angle: null, italic: [0, 1] }, true),
  cv('Nonneutral slant default leaves only the angle form', defaults, [axis('ital', 0, 1, 0), axis('slnt', -15, 5, -2)], -12, 'OpenType', 0, { weight: [400, 400], width: [100, 100], angle: [-5, 15], italic: null }, true),
  cv('Two nonneutral style defaults cannot form independent style channels', defaults, [axis('slnt', -15, 5, -2), axis('ital', 0, 1, 0.5)], -12, 'OpenType', 37),
  cv('A fractional nonzero italic default also suppresses the angle form', defaults, [axis('ital', 0, 1, Number.MIN_VALUE), axis('slnt', -1, 1, 0)], -12, 'OpenType', 0, { weight: [400, 400], width: [100, 100], angle: null, italic: [0, 1] }, true),
  cv('Static italic fallback is ignored when a slant axis exists', { ...defaults, italic: true }, [axis('slnt', -10, 0, 0)], 0, 'OpenType', 0, { weight: [400, 400], width: [100, 100], angle: [0, 10], italic: null }, true),
  cv('Unknown axes do not change static canonical defaults', defaults, [axis('GRAD', -1, 1, 0.25)], -12, 'OpenType', 4, { weight: [400, 400], width: [100, 100], angle: [0, 0], italic: null }, true),
  cv('Legacy table weight remains valid with an overriding modern variable axis', { ...defaults, weight: 5 }, [axis('wght', 100, 900, 400)], -12, 'AppleLegacy', 0, { weight: [100, 900], width: [100, 100], angle: [0, 0], italic: null }, true),
  cv('Nonfinite unused oblique angle is rejected for a normal face', defaults, [], 'NaN'),
  cv('Out-of-range unused oblique angle is rejected for an italic face', { ...defaults, italic: true }, [], 90.01),
  cv('Oblique angle at positive ninety degrees is accepted', { ...defaults, oblique: true }, [], 90, 'OpenType', 0, { weight: [400, 400], width: [100, 100], angle: [90, 90], italic: null }, true),
  cv('Fractional static weight is rejected', { ...defaults, weight: 400.5 }),
  cv('Legacy weight above nine is rejected', { ...defaults, weight: 10 }, [], -12, 'AppleLegacy'),
  cv('Invalid weight convention is rejected', defaults, [], -12, 'Invalid'),
  cv('Zero table width is rejected', { ...defaults, width: 0 }),
  cv('Table width above one billion is rejected', { ...defaults, width: 1_000_000_001 }),
  cv('Nonfinite table width is rejected', { ...defaults, width: 'Infinity' }),
  cv('Duplicate axis tag invalidates canonical metadata', defaults, [axis('wght', 100, 900, 400), axis('wght', 200, 800, 400)]),
  cv('Malformed printable axis tag is rejected', defaults, [axis('GR\u0000D', 0, 1, 0)]),
  cv('Axis default outside its range is rejected', defaults, [axis('GRAD', 0, 1, 2)]),
  cv('Nonfinite axis maximum is rejected', defaults, [axis('GRAD', 0, 'Infinity', 0)]),
  cv('Invalid weight axis bounds are rejected', defaults, [axis('wght', 0, 900, 400)]),
  cv('Invalid width axis bounds are rejected', defaults, [axis('wdth', 0, 200, 100)]),
  cv('Slant axis endpoint at ninety degrees is rejected', defaults, [axis('slnt', -90, 0, 0)]),
  cv('Italic axis endpoint above one is rejected', defaults, [axis('ital', 0, 1.1, 0)]),
  cv('Optical axis must have a positive minimum', defaults, [axis('opsz', 0, 100, 12)]),
  cv('More than thirty-two axes is rejected', defaults, Array.from({ length: 33 }, (_, index) => axis(`A${String(index).padStart(3, '0')}`, 0, 1, 0))),
  cv('An invalid axis tail keeps work unchanged', defaults, [axis('GRAD', 0, 1, 0), axis('wght', 0, 900, 400)], -12, 'OpenType', 12),
  cv('Canonical metadata at exact cumulative work limit succeeds', defaults, [], -12, 'OpenType', 8191, { weight: [400, 400], width: [100, 100], angle: [0, 0], italic: null }, true),
  cv('Canonical metadata one over work limit fails atomically', defaults, [], -12, 'OpenType', 8192),
  cv('Canonical axes charge base plus every axis', defaults, [axis('GRAD', -1, 1, 0), axis('XTRA', 0, 10, 5)], -12, 'OpenType', 8189, { weight: [400, 400], width: [100, 100], angle: [0, 0], italic: null }, true),

  coords('No axes returns a valid empty coordinate vector', [], sv(), 16, 3, [], true),
  coords('No axes still accepts an italic selection', [], sv(0, 400, 100, null, 0), 16, 0, [], true),
  coords('Every declared axis starts at its default in input order', [axis('GRAD', -1, 1, 0.25), axis('XTRA', 0, 10, 7)], sv(), 16, 0, [pair('GRAD', 0.25), pair('XTRA', 7)], true),
  coords('Selected coordinates preserve fractional weight and width', [axis('wght', 1, 1000, 400), axis('wdth', 50, 200, 100)], sv(99, 555.25, 123.75), 16, 0, [pair('wght', 555.25), pair('wdth', 123.75)], true),
  coords('Slant selection negates CSS clockwise angle', [axis('slnt', -15, 5, 0)], sv(2, 400, 100, 12.5), 16, 0, [pair('slnt', -12.5)], true),
  coords('Italic selection sets the ital axis and preserves neutral slant default', [axis('slnt', -15, 5, 0), axis('ital', 0, 1, 0.25)], sv(2, 400, 100, null, 0.75), 16, 0, [pair('slnt', 0), pair('ital', 0.75)], true),
  coords('Angle selection sets slnt and preserves neutral ital default', [axis('ital', 0, 1, 0), axis('slnt', -15, 5, -2)], sv(2, 400, 100, 8.5, null), 16, 0, [pair('ital', 0), pair('slnt', -8.5)], true),
  coords('Style selection is retained even when the matching axis is absent', [axis('GRAD', -1, 1, 0)], sv(2, 400, 100, 14, null), 16, 0, [pair('GRAD', 0)], true),
  coords('Angle selection rejects a nonneutral unused italic default', [axis('slnt', -15, 5, -3), axis('ital', 0, 1, 0.4)], sv(1, 400, 100, 0, null), 16, 11),
  coords('Italic selection rejects a nonneutral unused slant default', [axis('slnt', -15, 5, -2), axis('ital', 0, 1, 0)], sv(1, 400, 100, null, 1), 16, 11),
  coords('Missing selected slant axis does not excuse a nonneutral italic default', [axis('ital', 0, 1, 1)], sv(1, 400, 100, 0, null)),
  coords('Missing selected italic axis does not excuse a nonneutral slant default', [axis('slnt', -15, 5, -2)], sv(1, 400, 100, null, 0)),
  coords('Negative zero in the unused style default remains neutral', [axis('ital', 0, 1, '-0'), axis('slnt', -15, 5, -2)], sv(1, 400, 100, 0, null), 16, 0, [pair('ital', 0), pair('slnt', 0)], true),
  coords('Optical size converts CSS pixels to points', [axis('opsz', 1, 100, 12)], sv(), 16, 0, [pair('opsz', 12)], true),
  coords('Optical size clamps above the axis maximum', [axis('opsz', 8, 36, 12)], sv(), 100, 0, [pair('opsz', 36)], true),
  coords('Optical size clamps zero to the positive axis minimum', [axis('opsz', 6, 36, 12)], sv(), 0, 0, [pair('opsz', 6)], true),
  coords('Negative font size is rejected', [axis('opsz', 1, 100, 12)], sv(), -1),
  coords('Non-optical axes are not affected by font size', [axis('GRAD', -1, 1, 0.125)], sv(), 80, 0, [pair('GRAD', 0.125)], true),
  coords('Selected index does not change axis coordinate preparation', [axis('wght', 1, 1000, 400)], sv(255, 500, 100, 0, null), 16, 0, [pair('wght', 500)], true),
  coords('Selected angle zero remains present and writes a zero slant', [axis('slnt', -15, 5, 3)], sv(0, 400, 100, 0, null), 16, 0, [pair('slnt', 0)], true),
  coords('Selected italic zero remains present and writes zero', [axis('ital', 0, 1, 0.5)], sv(0, 400, 100, null, 0), 16, 0, [pair('ital', 0)], true),
  coords('Selected weight outside its range is rejected without clamping', [axis('wght', 300, 700, 400)], sv(0, 701, 100, 0), 16),
  coords('Selected width outside its range is rejected without clamping', [axis('wdth', 75, 125, 100)], sv(0, 400, 125.5, 0), 16),
  coords('Selected angle outside slant range is rejected', [axis('slnt', -10, 10, 0)], sv(0, 400, 100, 11), 16),
  coords('Selected italic outside axis range is rejected', [axis('ital', 0, 1, 0)], sv(0, 400, 100, null, 1.01), 16),
  coords('Exactly one style channel is required', [axis('ital', 0, 1, 0)], sv(0, 400, 100, 0, 0.5), 16),
  coords('At least one style channel is required', [axis('slnt', -10, 10, 0)], sv(0, 400, 100, null, null), 16),
  coords('Selected weight must be finite and within the general range', [], sv(0, 'NaN', 100, 0), 16),
  coords('Selected width must be positive and bounded', [], sv(0, 400, 0, 0), 16),
  coords('Selected width above one billion is rejected', [], sv(0, 400, 1_000_000_001, 0), 16),
  coords('Selected angle must be finite', [], sv(0, 400, 100, 'Infinity'), 16),
  coords('Selected italic coordinate must be within zero and one', [], sv(0, 400, 100, null, -0.1), 16),
  coords('Font size must be finite and nonnegative', [axis('opsz', 1, 100, 12)], sv(), 'NaN'),
  coords('Font size above one billion is rejected', [axis('opsz', 1, 100, 12)], sv(), 1_000_000_001),
  coords('Duplicate axes invalidate coordinate preparation', [axis('GRAD', -1, 1, 0), axis('GRAD', 0, 1, 0)], sv(), 16),
  coords('Invalid axis metadata tail leaves work unchanged', [axis('GRAD', -1, 1, 0), axis('wght', 0, 900, 400)], sv(), 16, 10),
  coords('Nonfinite axis metadata leaves work unchanged', [axis('GRAD', 0, 1, 'NaN')], sv(), 16, 10),
  coords('Exactly thirty-two axes are accepted and keep declaration order', axes32, sv(), 16, 0, axes32.map(value => pair(value.tag, Number(value.defaultValue))), true),
  coords('Coordinate generation at exact cumulative work limit succeeds', [axis('GRAD', 0, 1, 0)], sv(), 16, 8190, [pair('GRAD', 0)], true),
  coords('Coordinate generation one over work limit is atomic', [], sv(), 16, 8192),
  coords('Coordinate generation charges base plus every declared axis', [axis('GRAD', 0, 1, 0), axis('opsz', 1, 100, 12)], sv(), 16, 8189, [pair('GRAD', 0), pair('opsz', 12)], true),
]

type Completed = Readonly<{ code: number | null; signal: NodeJS.Signals | null; stdout: string; stderr: string }>
async function runOwned(child: ChildProcess, input: string, timeoutMs: number, outputLimit: number, onProcess: (pid: number) => void): Promise<Completed> {
  let timer: NodeJS.Timeout | undefined, bytes = 0
  const stdout: Buffer[] = [], stderr: Buffer[] = []
  const completed = new Promise<Completed>((resolve, reject) => {
    const collect = (parts: Buffer[]) => (value: Buffer): void => {
      bytes += value.length
      if (bytes > outputLimit) { reject(Error('Font-canonical fixture output exceeded its limit')); return }
      parts.push(value)
    }
    child.stdout?.on('data', collect(stdout)); child.stderr?.on('data', collect(stderr)); child.once('error', reject)
    child.once('close', (code, signal) => resolve({ code, signal, stdout: Buffer.concat(stdout).toString('utf8'), stderr: Buffer.concat(stderr).toString('utf8') }))
  })
  try {
    assert.ok(child.pid, 'detached native child has a PID'); onProcess(child.pid)
    child.stdin?.on('error', () => {}); child.stdin?.end(input)
    return await Promise.race([completed, new Promise<never>((_, reject) => { timer = setTimeout(() => reject(Error('Font-canonical fixture timed out')), timeoutMs) })])
  } finally { clearTimeout(timer); await stopOwnedChild(child, 250, true) }
}

test('native SVG font canonicalization and coordinates use synthetic metadata only', { skip: process.platform !== 'darwin', timeout: 120_000 }, async t => {
  const input = `${vectors.map(vector => JSON.stringify(vector.operation === 'canonical'
    ? { operation: vector.operation, name: vector.name, traits: vector.traits, convention: vector.convention, axes: vector.axes.map(value => ({ tag: tagValue(value.tag), range: [value.minimum, value.maximum], default: value.defaultValue })), obliqueAngle: vector.obliqueAngle, work: vector.work }
    : { operation: vector.operation, name: vector.name, axes: vector.axes.map(value => ({ tag: tagValue(value.tag), range: [value.minimum, value.maximum], default: value.defaultValue })), selected: { index: vector.selected.index, weight: vector.selected.weight, width: vector.selected.width, angle: vector.selected.angle, italic: vector.selected.italic }, fontSize: vector.fontSize, work: vector.work })).join('\n')}\n`
  const temporary = mkdtempSync(join(tmpdir(), 'tockteam-raycast-svg-font-canonical-')), root = `${temporary}.noindex`
  renameSync(temporary, root); chmodSync(root, 0o700)
  const identity = lstatSync(root), compilerPids: number[] = [], readerPids: number[] = []
  try {
    const [clang, sdk] = userRaycastMacToolchain(), modules = join(root, 'modules'), source = join(root, 'font-canonical.mm'), binary = join(root, 'font-canonical')
    mkdirSync(modules); writeFileSync(source, nativeSource)
    const compiler = spawn(join(dirname(clang), 'clang++'), ['-arch', 'arm64', '-arch', 'x86_64', '-std=c++17', '-mmacosx-version-min=12.0', '-fobjc-arc', '-Wall', '-Wextra', '-Werror', '-isysroot', sdk, `-I${fileURLToPath(new URL('../src/', import.meta.url))}`, '-framework', 'Foundation', source, '-o', binary], {
      shell: false, detached: true, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, TMPDIR: root, CLANG_MODULE_CACHE_PATH: modules },
    })
    const built = await runOwned(compiler, '', 60_000, 1024 * 1024, pid => compilerPids.push(pid))
    assert.equal(built.code, 0, `Foundation-only universal compiler failed (${built.signal ?? built.code}): ${built.stdout}${built.stderr}`)
    assert.equal(built.stderr, '')
    const reader = spawn(binary, [], { shell: false, detached: true, stdio: ['pipe', 'pipe', 'pipe'] })
    const result = await runOwned(reader, input, 30_000, 3 * 1024 * 1024, pid => readerPids.push(pid))
    assert.equal(result.code, 0, `Foundation SVG canonicalizer failed (${result.signal ?? result.code}): ${result.stderr}`)
    assert.equal(result.stderr, '')
    const actual = result.stdout.trimEnd().split('\n').map(line => JSON.parse(line) as Observation)
    assert.equal(actual.length, vectors.length)
    const failures: unknown[] = []
    vectors.forEach((vector, index) => {
      try {
        const row = actual[index]!
        assert.equal(row.operation, vector.operation)
        assert.equal(row.name, vector.name)
        assert.equal(row.matched, vector.expected !== null, `${vector.name}: optional result`)
        assert.equal(row.work, vector.expectedWork, `${vector.name}: atomic work charge`)
        if (vector.operation === 'canonical' && row.operation === 'canonical') {
          assert.deepEqual(row.weight, vector.expected?.weight ?? null, `${vector.name}: canonical weight range`)
          assert.deepEqual(row.width, vector.expected?.width ?? null, `${vector.name}: canonical width range`)
          // A sign-flipped zero is the same CSS angle; retain exact comparisons
          // for every nonzero number, including subnormal axis defaults.
          assert.deepEqual(row.angle?.map(value => value === 0 ? 0 : value) ?? null, vector.expected?.angle ?? null, `${vector.name}: angle form`)
          assert.deepEqual(row.italic, vector.expected?.italic ?? null, `${vector.name}: italic form`)
        } else if (vector.operation === 'coordinates' && row.operation === 'coordinates') {
          const expected = vector.expected?.map(value => ({ tag: tagValue(value.tag), value: value.value })) ?? null
          assert.deepEqual(row.coordinates?.map(value => ({ ...value, value: value.value === 0 ? 0 : value.value })) ?? null, expected, `${vector.name}: ordered axis coordinates`)
        } else { assert.fail(`${vector.name}: response operation did not match its input`) }
      } catch (cause) { failures.push(new Error(vector.name, { cause })) }
    })
    if (failures.length) throw new AggregateError(failures, `${failures.length} canonical/coordinate vectors failed`)
    const canonicalCount = vectors.filter(vector => vector.operation === 'canonical').length
    const coordinateCount = vectors.length - canonicalCount
    t.diagnostic(`${canonicalCount} canonical-face and ${coordinateCount} coordinate vectors; synthetic metadata and Foundation serialization only, with no font lookup, file reads, shaping, drawing, AppKit, or CoreText`)
  } finally {
    const after = lstatSync(root)
    assert.equal(after.dev, identity.dev, 'private root device identity is unchanged before removal')
    assert.equal(after.ino, identity.ino, 'private root inode identity is unchanged before removal')
    assert.ok(after.isDirectory() && !after.isSymbolicLink(), 'private root remains the original real directory')
    rmSync(root, { recursive: true }); assert.equal(existsSync(root), false)
    t.diagnostic(`private .noindex root ${root} (dev=${identity.dev}, ino=${identity.ino}) identity-checked then removed; compiler groups [${compilerPids.join(', ')}] and reader groups [${readerPids.join(', ')}] retired by runOwned`)
  }
})
