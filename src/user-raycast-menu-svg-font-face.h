#pragma once
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <optional>
#include <tuple>
#include <utility>
#include <vector>

namespace UserRaycastMenuSVGFontFace {
struct Range { double minimum,maximum; };
struct Match { size_t index; double weight; };
enum class Style { Normal, Oblique, Italic };
// Canonical metadata for one already matched family. Width is a percentage;
// only Oblique uses angle ranges. Descriptor/axis normalization is upstream.
struct Face { Range weight,width; Style style; Range angle; };
struct Selected { size_t index; double weight,width,angle; bool italic; };
struct TableTraits { double weight,width; bool italic,oblique; };
inline std::optional<Match> weight(const std::vector<Range>& faces, double requested, size_t& work) {
  if (!std::isfinite(requested) || requested<1 || requested>1000 || faces.empty() || faces.size()>256
    || work>8192 || faces.size()>8192-work) return {};
  // The caller supplies one already family/width/style-filtered set. Validate
  // the full set before selecting or changing its cumulative work allowance.
  for (const auto& face:faces) if (!std::isfinite(face.minimum) || !std::isfinite(face.maximum)
    || face.minimum<1 || face.maximum>1000 || face.minimum>face.maximum) return {};
  work+=faces.size();
  std::optional<Match> best;
  std::pair<unsigned,double> bestRank{4,0};
  for (size_t index=0;index<faces.size();++index) {
    const auto& face=faces[index];
    double value=requested<face.minimum ? face.minimum : requested>face.maximum ? face.maximum : requested;
    unsigned group=0;
    if (value!=requested) {
      if (requested<400) group=value<requested ? 1 : 2;
      else if (requested>500) group=value>requested ? 1 : 2;
      else group=value>requested && value<=500 ? 1 : value<requested ? 2 : 3;
    }
    // CSS Fonts4's directional search is not nearest absolute weight. A
    // variable range behaves as a face at every weight in that range.
    // Compare the endpoints directly: subtracting a much larger requested
    // weight can round two distinct fractional endpoints to the same value.
    std::pair<unsigned,double> rank{group,value<requested ? -value : value};
    if (rank<bestRank) { best=Match{index,value}; bestRank=rank; }
  }
  return best;
}
inline std::optional<Selected> normal(const std::vector<Face>& faces, double requestedWeight, size_t& work) {
  if (!std::isfinite(requestedWeight) || requestedWeight<1 || requestedWeight>1000 || faces.empty() || faces.size()>256
    || work>8192 || faces.size()>8192-work) return {};
  auto ordered=[](const Range& range) { return std::isfinite(range.minimum) && std::isfinite(range.maximum) && range.minimum<=range.maximum; };
  for (const auto& face:faces) {
    if (!ordered(face.weight) || face.weight.minimum<1 || face.weight.maximum>1000
      || !ordered(face.width) || face.width.minimum<=0 || face.width.maximum>1e9
      || !ordered(face.angle) || face.angle.minimum<-90 || face.angle.maximum>90
      || (face.style!=Style::Normal && face.style!=Style::Oblique && face.style!=Style::Italic)
      || (face.style!=Style::Oblique && (face.angle.minimum!=0 || face.angle.maximum!=0))) return {};
  }
  auto coordinate=[](double wanted, const Range& range) { return wanted<range.minimum ? range.minimum : wanted>range.maximum ? range.maximum : wanted; };
  // The admitted SVG style has normal width/style. Compare actual coordinates
  // in CSS search order before weight; avoid rounded distance subtraction.
  using Rank=std::tuple<unsigned,double,unsigned,double>;
  std::optional<Rank> best;
  std::vector<Range> candidates;
  std::vector<size_t> indices;
  candidates.reserve(faces.size()); indices.reserve(faces.size());
  for (size_t index=0;index<faces.size();++index) {
    const auto& face=faces[index];
    double width=coordinate(100,face.width), angle=face.style==Style::Oblique ? coordinate(0,face.angle) : 0;
    unsigned widthGroup=width==100 ? 0 : width<100 ? 1 : 2;
    unsigned styleGroup=face.style==Style::Italic ? 1 : angle<0 ? 2 : 0;
    Rank rank{widthGroup,width<100 ? -width : width,styleGroup,angle<0 ? -angle : angle};
    if (!best || rank<*best) { best=rank; candidates.clear(); indices.clear(); }
    if (rank==*best) { candidates.push_back(face.weight); indices.push_back(index); }
  }
  // Keep the whole operation atomic when filtering fits but its remaining
  // weight candidates exceed the allowance. weight() charges that final set.
  size_t tentative=work+faces.size();
  auto matched=weight(candidates,requestedWeight,tentative); if (!matched) return {};
  size_t index=indices[matched->index]; const auto& face=faces[index];
  work=tentative;
  return Selected{index,matched->weight,coordinate(100,face.width),face.style==Style::Oblique ? coordinate(0,face.angle) : 0,face.style==Style::Italic};
}
inline std::optional<TableTraits> os2(const uint8_t *data, size_t size) {
  if (!data || size<2 || size>65536) return {};
  auto word=[&](size_t offset) { return (unsigned(data[offset])<<8)|unsigned(data[offset+1]); };
  unsigned version=word(0);
  // Version 0 also has Apple's documented 68-byte legacy form. These fields
  // are all present there; none of the later metric fields are read.
  constexpr size_t minimum[]={68,86,96,96,96,100};
  if (version>5 || size<minimum[version]) return {};
  unsigned weightClass=word(4),widthClass=word(6),selection=word(62);
  if (!weightClass || weightClass>1000 || !widthClass || widthClass>9) return {};
  constexpr double widths[]={50,62.5,75,87.5,100,112.5,125,150,200};
  // Report the declared data only. The platform adapter must reconcile
  // unreliable or legacy table values before constructing canonical faces.
  return TableTraits{double(weightClass),widths[widthClass-1],bool(selection&1),version>=4 && bool(selection&(1u<<9))};
}
}
