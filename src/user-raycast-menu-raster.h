#pragma once
#include <cstdint>
#include <cstring>
#include <optional>
#include <string>
#include <vector>

// Pure byte admission shared by the AppKit bridge and isolated metadata-only tests.
namespace UserRaycastMenuRaster {
using Bytes = std::vector<uint8_t>;
struct View {
  const uint8_t *p; size_t n;
  bool has(size_t offset, size_t length) const { return offset <= n && length <= n - offset; }
  uint8_t operator[](size_t offset) const { return p[offset]; }
  View sub(size_t start, size_t end) const { return {p + start, end - start}; }
  template<size_t N> bool is(size_t offset, const char (&value)[N]) const { return has(offset, N - 1) && !memcmp(p + offset, value, N - 1); }
};
struct Image { Bytes bytes; size_t width, height, frames; unsigned orientation; };
struct Transform { double a, b, c, d, tx, ty; size_t width, height; };
inline std::optional<Transform> orientationTransform(size_t width, size_t height, unsigned value, size_t maxDimension = 256) {
  if ((maxDimension != 256 && maxDimension != 4096) || !width || !height || width > maxDimension || height > maxDimension || value < 1 || value > 8) return {};
  double w = double(width), h = double(height);
  const Transform matrices[] = {{1,0,0,1,0,0,width,height}, {-1,0,0,1,w,0,width,height}, {-1,0,0,-1,w,h,width,height}, {1,0,0,-1,0,h,width,height},
    {0,-1,-1,0,h,w,height,width}, {0,-1,1,0,0,w,height,width}, {0,1,1,0,0,0,height,width}, {0,1,-1,0,h,0,height,width}};
  return matrices[value - 1];
}
inline uint32_t le(View v, size_t offset, size_t size) { uint32_t value = 0; for (size_t i = 0; i < size; i++) value |= uint32_t(v[offset + i]) << (8 * i); return value; }
inline uint32_t be(View v, size_t offset, size_t size) { uint32_t value = 0; for (size_t i = 0; i < size; i++) value = (value << 8) | v[offset + i]; return value; }
inline void append(Bytes &out, View v) { out.insert(out.end(), v.p, v.p + v.n); }
inline bool side(size_t value, size_t maxDimension) { return value > 0 && value <= maxDimension; }
inline std::optional<size_t> block(View v, size_t offset) {
  while (offset < v.n) { size_t size = v[offset++]; if (!size) return offset; if (!v.has(offset, size)) return {}; offset += size; }
  return {};
}
inline unsigned orientation(View source) {
  View v = source.is(0, "Exif\0\0") ? source.sub(6, source.n) : source;
  bool little = v.is(0, "II");
  if (!v.has(0, 8) || (!little && !v.is(0, "MM"))) return 1;
  auto word = [&](size_t offset, size_t size) { return little ? le(v, offset, size) : be(v, offset, size); };
  if (word(2, 2) != 42) return 1;
  size_t start = word(4, 4); if (start < 8 || !v.has(start, 2)) return 1;
  size_t count = word(start, 2); if (count > 256 || !v.has(start + 2, count * 12)) return 1;
  unsigned result = 1; bool seen = false;
  for (size_t index = 0; index < count; index++) {
    size_t offset = start + 2 + index * 12;
    if (word(offset, 2) != 0x112) continue;
    if (seen || word(offset + 2, 2) != 3 || word(offset + 4, 4) != 1) return 1;
    seen = true; result = word(offset + 8, 2); if (result < 1 || result > 8) return 1;
  }
  return result;
}
inline std::optional<Image> jpeg(View v, size_t maxDimension) {
  if (!v.has(0, 4) || be(v, 0, 2) != 0xffd8) return {};
  Bytes out{255, 0xd8}; size_t width = 0, height = 0; unsigned angle = 1; bool scan = false, sawScan = false;
  for (size_t offset = 2; offset < v.n;) {
    if (scan) {
      size_t start = offset;
      while (offset < v.n) {
        if (v[offset] != 255) { offset++; continue; }
        size_t marker = offset++; while (offset < v.n && v[offset] == 255) offset++;
        if (offset >= v.n) return {};
        unsigned code = v[offset];
        if (!code || code == 1 || (code >= 0xd0 && code <= 0xd7)) { offset++; continue; }
        offset = marker; break;
      }
      if (offset >= v.n) return {};
      append(out, v.sub(start, offset)); scan = false;
    }
    if (v[offset++] != 255) return {};
    while (offset < v.n && v[offset] == 255) offset++;
    if (offset >= v.n) return {};
    unsigned code = v[offset++];
    if (code == 0xd9) { if (!width || !sawScan || offset != v.n) return {}; out.insert(out.end(), {255, 0xd9}); return Image{out, width, height, 1, angle}; }
    if (!code || code == 0xd8 || (code >= 0xd0 && code <= 0xd7) || !v.has(offset, 2)) return {};
    if (code == 1) { out.insert(out.end(), {255, 1}); continue; }
    size_t size = be(v, offset, 2), end = offset + size; if (size < 2 || !v.has(offset, size)) return {};
    View data = v.sub(offset + 2, end);
    bool sof = code >= 0xc0 && code <= 0xcf && code != 0xc4 && code != 0xc8 && code != 0xcc;
    if (sof) {
      if (width || data.n < 6 || data[0] < 1 || data[0] > 16 || data[5] < 1 || data[5] > 4 || size != size_t(8 + data[5] * 3)) return {};
      height = be(data, 1, 2); width = be(data, 3, 2); if (!side(width, maxDimension) || !side(height, maxDimension)) return {};
    }
    if (code == 0xda) { if (!width || data.n < 4 || !data[0] || data[0] > 4 || size != size_t(6 + data[0] * 2)) return {}; scan = true; sawScan = true; }
    if ((code == 0xdc && (data.n != 2 || be(data, 0, 2) != height)) || code == 0xde || code == 0xdf) return {};
    if (code == 0xe1 && data.is(0, "Exif\0\0")) angle = orientation(data);
    bool adobe = code == 0xee && data.n == 12 && data.is(0, "Adobe") && data[11] <= 2;
    if (!((code >= 0xe0 && code <= 0xef) || code == 0xfe) || adobe) { out.insert(out.end(), {255, uint8_t(code)}); append(out, v.sub(offset, end)); }
    offset = end;
  }
  return {};
}
inline std::optional<Image> gif(View v, size_t maxDimension) {
  if (!v.has(0, 14) || (!v.is(0, "GIF87a") && !v.is(0, "GIF89a"))) return {};
  size_t width = le(v, 6, 2), height = le(v, 8, 2); if (!side(width, maxDimension) || !side(height, maxDimension)) return {};
  size_t colors = v[10] & 128 ? 1U << ((v[10] & 7) + 1) : 0, offset = 13 + colors * 3, frames = 0;
  if (offset > v.n || (colors && v[11] >= colors)) return {};
  Bytes out; append(out, v.sub(0, offset)); std::optional<int> transparency;
  while (offset < v.n) {
    size_t start = offset; unsigned kind = v[offset++];
    if (kind == 0x3b) { if (!frames || offset != v.n) return {}; out.push_back(kind); return Image{out, width, height, frames, 1}; }
    if (kind == 0x21) {
      if (offset >= v.n) return {};
      unsigned label = v[offset++]; auto end = block(v, offset); if (!end) return {};
      if (label == 0xf9) {
        if (v[offset] != 4 || *end != offset + 6 || (v[offset + 1] & 0xe0) || ((v[offset + 1] >> 2) & 7) > 3 || transparency) return {};
        transparency = v[offset + 1] & 1 ? int(v[offset + 4]) : -1;
      } else if (label == 1) {
        if (v[offset] != 12 || !colors || ++frames > 128) return {};
        size_t x = le(v, offset + 1, 2), y = le(v, offset + 3, 2), w = le(v, offset + 5, 2), h = le(v, offset + 7, 2);
        if (!w || !h || x + w > width || y + h > height || !v[offset + 9] || !v[offset + 10] || v[offset + 11] >= colors || v[offset + 12] >= colors || (transparency && *transparency >= int(colors))) return {};
        transparency.reset();
      }
      else if (label == 0xff && v[offset] != 11) return {};
      if (label == 0xf9 || label == 1) append(out, v.sub(start, *end));
      offset = *end; continue;
    }
    if (kind != 0x2c || !v.has(offset, 9) || ++frames > 128) return {};
    size_t x = le(v, offset, 2), y = le(v, offset + 2, 2), widthFrame = le(v, offset + 4, 2), heightFrame = le(v, offset + 6, 2); unsigned packed = v[offset + 8];
    if (!widthFrame || !heightFrame || x + widthFrame > width || y + heightFrame > height || (packed & 0x18)) return {};
    size_t local = packed & 128 ? 1U << ((packed & 7) + 1) : colors;
    if (!local || (transparency && *transparency >= int(local))) return {};
    offset += 9 + (packed & 128 ? local * 3 : 0);
    if (offset >= v.n || v[offset] < 2 || v[offset] > 8) return {};
    size_t dataStart = ++offset; auto end = block(v, offset); if (!end || *end == dataStart + 1) return {};
    append(out, v.sub(start, *end)); offset = *end; transparency.reset();
  }
  return {};
}
struct Chunk { std::string kind; View data; };
inline std::optional<std::vector<Chunk>> chunks(View v) {
  std::vector<Chunk> result;
  for (size_t offset = 0; offset < v.n;) {
    if (!v.has(offset, 8)) return {};
    size_t size = le(v, offset + 4, 4), end = offset + 8 + size, next = end + (size & 1);
    if (!v.has(offset + 8, size + (size & 1)) || ((size & 1) && v[end])) return {};
    result.push_back({std::string(reinterpret_cast<const char *>(v.p + offset), 4), v.sub(offset + 8, end)}); offset = next;
  }
  return result;
}
inline void chunk(Bytes &out, const Chunk &value) {
  out.insert(out.end(), value.kind.begin(), value.kind.end()); uint32_t size = uint32_t(value.data.n);
  for (unsigned i = 0; i < 4; i++) out.push_back(uint8_t(size >> (8 * i)));
  append(out, value.data); if (size & 1) out.push_back(0);
}
struct Frame { size_t width, height; };
inline std::optional<Frame> frame(const std::vector<Chunk> &values, size_t maxDimension) {
  bool alpha = false; std::optional<Frame> image;
  for (const auto &value : values) {
    const auto &kind = value.kind; View data = value.data;
    if (kind == "ALPH") { if (alpha || image || !data.n || (data[0] & 0xc0) || (data[0] & 3) > 1 || ((data[0] >> 4) & 3) > 1) return {}; alpha = true; continue; }
    if (image || (kind != "VP8 " && kind != "VP8L")) return {};
    if (kind == "VP8 ") {
      if (data.n < 10 || (data[0] & 1) || !data.is(3, "\x9d\x01\x2a")) return {};
      image = Frame{le(data, 6, 2) & 0x3fff, le(data, 8, 2) & 0x3fff};
    } else {
      if (alpha || data.n < 5 || data[0] != 0x2f || (data[4] & 0xe0)) return {};
      uint32_t word = le(data, 1, 4); image = Frame{(word & 0x3fff) + 1, ((word >> 14) & 0x3fff) + 1};
    }
  }
  return image && side(image->width, maxDimension) && side(image->height, maxDimension) ? image : std::optional<Frame>{};
}
inline std::optional<Image> webp(View v, size_t maxDimension) {
  if (v.n < 20 || !v.is(0, "RIFF") || le(v, 4, 4) != v.n - 8 || !v.is(8, "WEBP")) return {};
  auto values = chunks(v.sub(12, v.n)); if (!values || values->empty()) return {};
  size_t width = 0, height = 0, frames = 0; unsigned angle = 1; bool animation = false, control = false;
  std::vector<Chunk> output, still; Bytes extended; std::vector<Bytes> frameStorage; frameStorage.reserve(128);
  for (size_t index = 0; index < values->size(); index++) {
    const auto &value = (*values)[index]; const auto &kind = value.kind; View data = value.data;
    if (kind == "VP8X") {
      if (index || data.n != 10 || (data[0] & 0xc1) || data[1] || data[2] || data[3]) return {};
      width = le(data, 4, 3) + 1; height = le(data, 7, 3) + 1; animation = data[0] & 2; if (!side(width, maxDimension) || !side(height, maxDimension)) return {};
      extended.assign(data.p, data.p + data.n); extended[0] &= uint8_t(~0x2c); output.push_back({kind, {extended.data(), extended.size()}}); continue;
    }
    if (kind == "ANIM") { if (!animation || control || frames || data.n != 6) return {}; control = true; output.push_back(value); continue; }
    if (kind == "ANMF") {
      if (!animation || !control || data.n < 24 || ++frames > 128 || (data[15] & 0xfc)) return {};
      size_t x = le(data, 0, 3) * 2, y = le(data, 3, 3) * 2, w = le(data, 6, 3) + 1, h = le(data, 9, 3) + 1;
      auto nested = chunks(data.sub(16, data.n)); if (!nested) return {};
      std::vector<Chunk> pixels;
      for (const auto &part : *nested) if (part.kind == "ALPH" || part.kind == "VP8 " || part.kind == "VP8L") pixels.push_back(part);
      auto image = frame(pixels, maxDimension);
      if (!image || image->width != w || image->height != h || x + w > width || y + h > height) return {};
      frameStorage.emplace_back(); Bytes &canonical = frameStorage.back(); append(canonical, data.sub(0, 16));
      for (const auto &part : pixels) chunk(canonical, part);
      output.push_back({kind, {canonical.data(), canonical.size()}}); continue;
    }
    if (kind == "ALPH" || kind == "VP8 " || kind == "VP8L") { if (animation) return {}; still.push_back(value); output.push_back(value); continue; }
    if (kind == "EXIF") angle = orientation(data);
  }
  if (!animation) {
    auto image = frame(still, maxDimension); if (!image || (width && (image->width != width || image->height != height))) return {};
    width = image->width; height = image->height; frames = 1;
  } else if (!frames || !still.empty()) return {};
  Bytes body{'W', 'E', 'B', 'P'}; for (const auto &value : output) chunk(body, value);
  Bytes out{'R', 'I', 'F', 'F'}; uint32_t size = uint32_t(body.size()); for (unsigned i = 0; i < 4; i++) out.push_back(uint8_t(size >> (8 * i))); append(out, {body.data(), body.size()});
  return Image{out, width, height, frames, angle};
}
inline std::optional<Image> read(View v, const std::string &mime, size_t maxDimension = 256) {
  if (maxDimension != 256 && maxDimension != 4096) return {};
  if (v.n > 65536) return {};
  return mime == "image/jpeg" ? jpeg(v, maxDimension) : mime == "image/gif" ? gif(v, maxDimension) : mime == "image/webp" ? webp(v, maxDimension) : std::optional<Image>{};
}
}
