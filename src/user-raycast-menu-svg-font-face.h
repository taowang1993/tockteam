#pragma once
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <optional>
#include <set>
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
// The caller supplies the canonical style forms actually available in a face;
// raw variation axes do not implicitly create other forms here.
struct StyledFace { Range weight,width; std::optional<Range> angle,italic; };
struct StyledSelected { size_t index; double weight,width; std::optional<double> angle,italic; };
struct TableTraits { double weight,width; bool italic,oblique; };
enum class WeightConvention { OpenType, AppleLegacy };
inline std::optional<double> declaredWeight(double value, WeightConvention convention) {
  if (!std::isfinite(value) || value<1 || value>1000 || std::floor(value)!=value) return {};
  if (convention==WeightConvention::OpenType) return value;
  if (convention!=WeightConvention::AppleLegacy || value>9) return {};
  // Only the caller can identify the legacy convention. Its label 5 means
  // normal, unlike modern weight 5. Semi-light uses the 300–400 midpoint.
  constexpr double weights[]={100,200,300,350,400,600,700,800,900};
  return weights[size_t(value)-1];
}
struct Axis { uint32_t tag; Range values; double defaultValue; };
struct Variation { Range values; double defaultValue; };
// Supplied numeric axis metadata only; angle uses CSS's clockwise scale.
// Italic remains a range, independent of slant. No style is selected here.
struct Variations { std::optional<Variation> weight,width,angle,italic,optical; };
using Coordinates=std::vector<std::pair<uint32_t,double>>;
inline std::optional<Variations> variations(const std::vector<Axis>& axes, size_t& work) {
  if (axes.size()>32 || work>8192 || axes.size()>8192-work) return {};
  auto bounded=[](double value) { return std::isfinite(value) && std::abs(value)<=1e9; };
  std::set<uint32_t> tags;
  Variations result;
  for (const auto& axis:axes) {
    for (unsigned shift=0;shift<32;shift+=8) {
      unsigned byte=(axis.tag>>shift)&255;
      if (byte<32 || byte>126) return {};
    }
    if (!tags.insert(axis.tag).second || !bounded(axis.values.minimum) || !bounded(axis.values.maximum)
      || !bounded(axis.defaultValue) || axis.values.minimum>axis.defaultValue || axis.defaultValue>axis.values.maximum) return {};
    Variation value{axis.values,axis.defaultValue};
    switch (axis.tag) {
      case 0x77676874: // wght
        if (axis.values.minimum<1 || axis.values.maximum>1000) return {};
        result.weight=value; break;
      case 0x77647468: // wdth
        if (axis.values.minimum<=0) return {};
        result.width=value; break;
      case 0x736c6e74: // slnt: OpenType counter-clockwise to CSS clockwise.
        if (axis.values.minimum<=-90 || axis.values.maximum>=90) return {};
        result.angle=Variation{{-axis.values.maximum,-axis.values.minimum},-axis.defaultValue}; break;
      case 0x6974616c: // ital
        if (axis.values.minimum<0 || axis.values.maximum>1) return {};
        result.italic=value; break;
      case 0x6f70737a: // opsz: points; selecting a size belongs to the adapter.
        if (axis.values.minimum<=0) return {};
        result.optical=value; break;
      default: break; // Valid unknown axes keep the font's own defaults.
    }
  }
  // Invalid tail metadata must not publish a partial work charge.
  work+=axes.size();
  return result;
}
inline std::optional<StyledFace> canonical(const TableTraits& table, WeightConvention convention,
  const std::vector<Axis>& axes, double obliqueAngle, size_t& work) {
  auto tableWeight=declaredWeight(table.weight,convention);
  if (!tableWeight || !std::isfinite(table.width) || table.width<=0 || table.width>1e9
    || !std::isfinite(obliqueAngle) || obliqueAngle<-90 || obliqueAngle>90 || work>=8192) return {};
  size_t tentative=work+1;
  auto variable=variations(axes,tentative); if (!variable) return {};
  StyledFace result{{*tableWeight,*tableWeight},{table.width,table.width},{},{}};
  if (variable->weight) result.weight=variable->weight->values;
  if (variable->width) result.width=variable->width->values;
  if (variable->angle || variable->italic) {
    // CSS font-style sets at most one axis. A nonneutral default in the
    // other axis would turn an independent form into an unmodeled mixture.
    if (variable->angle && (!variable->italic || variable->italic->defaultValue==0)) result.angle=variable->angle->values;
    if (variable->italic && (!variable->angle || variable->angle->defaultValue==0)) result.italic=variable->italic->values;
    if (!result.angle && !result.italic) return {};
  } else if (table.oblique) result.angle=Range{obliqueAngle,obliqueAngle};
  else if (table.italic) result.italic=Range{1,1};
  else result.angle=Range{0,0};
  work=tentative;
  return result;
}
inline std::optional<Coordinates> coordinates(const std::vector<Axis>& axes, const StyledSelected& selected,
  double sizeCSSPx, size_t& work) {
  if (!std::isfinite(selected.weight) || selected.weight<1 || selected.weight>1000
    || !std::isfinite(selected.width) || selected.width<=0 || selected.width>1e9
    || selected.angle.has_value()==selected.italic.has_value()
    || (selected.angle && (!std::isfinite(*selected.angle) || *selected.angle<-90 || *selected.angle>90))
    || (selected.italic && (!std::isfinite(*selected.italic) || *selected.italic<0 || *selected.italic>1))
    || !std::isfinite(sizeCSSPx) || sizeCSSPx<0 || sizeCSSPx>1e9 || work>=8192) return {};
  size_t tentative=work+1;
  auto variable=variations(axes,tentative); if (!variable) return {};
  if ((selected.angle && variable->italic && variable->italic->defaultValue!=0)
    || (selected.italic && variable->angle && variable->angle->defaultValue!=0)) return {};
  Coordinates result; result.reserve(axes.size());
  for (const auto& axis:axes) {
    // Reset every axis, including custom axes, so a named instance cannot
    // carry prior coordinates into the independently selected face.
    double value=axis.defaultValue;
    switch (axis.tag) {
      case 0x77676874: value=selected.weight; break; // wght
      case 0x77647468: value=selected.width; break; // wdth
      case 0x736c6e74: if (selected.angle) value=-*selected.angle; break; // slnt
      case 0x6974616c: if (selected.italic) value=*selected.italic; break; // ital
      case 0x6f70737a: // opsz is in points; SVG/CSS lengths are in pixels.
        value=sizeCSSPx*0.75;
        value=value<axis.values.minimum ? axis.values.minimum : value>axis.values.maximum ? axis.values.maximum : value;
        break;
      default: break;
    }
    // Matching already selected an in-range value. Do not silently clamp
    // invalid selections; optical sizing above is the explicit exception.
    if (value<axis.values.minimum || value>axis.values.maximum) return {};
    result.emplace_back(axis.tag,value);
  }
  work=tentative;
  return result;
}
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
inline std::optional<StyledSelected> normalStyled(const std::vector<StyledFace>& faces, double requestedWeight, size_t& work) {
  if (!std::isfinite(requestedWeight) || requestedWeight<1 || requestedWeight>1000 || faces.empty() || faces.size()>256
    || work>8192 || faces.size()>8192-work) return {};
  auto ordered=[](const Range& range) { return std::isfinite(range.minimum) && std::isfinite(range.maximum) && range.minimum<=range.maximum; };
  for (const auto& face:faces) {
    if (!ordered(face.weight) || face.weight.minimum<1 || face.weight.maximum>1000
      || !ordered(face.width) || face.width.minimum<=0 || face.width.maximum>1e9
      || (!face.angle && !face.italic)
      || (face.angle && (!ordered(*face.angle) || face.angle->minimum<-90 || face.angle->maximum>90))
      || (face.italic && (!ordered(*face.italic) || face.italic->minimum<0 || face.italic->maximum>1))) return {};
  }
  auto coordinate=[](double wanted, const Range& range) { return wanted<range.minimum ? range.minimum : wanted>range.maximum ? range.maximum : wanted; };
  struct Choice { std::pair<unsigned,double> rank; std::optional<double> angle,italic; };
  auto style=[&](const StyledFace& face) {
    Choice result{{3,0},{},{}};
    if (face.angle) {
      double value=coordinate(0,*face.angle);
      result=Choice{{value<0 ? 2u : 0u,value<0 ? -value : value},value,{}};
    }
    if (face.italic) {
      double value=coordinate(0,*face.italic);
      std::pair<unsigned,double> rank{1,value};
      if (rank<result.rank) result=Choice{rank,{},value};
    }
    return result;
  };
  // CSS normal style searches nonnegative angles, then italic coordinates,
  // then negative angles. Preserve the chosen kind, including italic zero.
  using Rank=std::tuple<unsigned,double,unsigned,double>;
  std::optional<Rank> best;
  std::vector<Range> candidates;
  std::vector<size_t> indices;
  candidates.reserve(faces.size()); indices.reserve(faces.size());
  for (size_t index=0;index<faces.size();++index) {
    const auto& face=faces[index];
    double width=coordinate(100,face.width); auto chosen=style(face);
    unsigned widthGroup=width==100 ? 0 : width<100 ? 1 : 2;
    Rank rank{widthGroup,width<100 ? -width : width,chosen.rank.first,chosen.rank.second};
    if (!best || rank<*best) { best=rank; candidates.clear(); indices.clear(); }
    if (rank==*best) { candidates.push_back(face.weight); indices.push_back(index); }
  }
  // Keep the whole operation atomic when filtering fits but its remaining
  // weight candidates exceed the allowance. weight() charges that final set.
  size_t tentative=work+faces.size();
  auto matched=weight(candidates,requestedWeight,tentative); if (!matched) return {};
  size_t index=indices[matched->index]; const auto& face=faces[index];
  auto chosen=style(face); work=tentative;
  return StyledSelected{index,matched->weight,coordinate(100,face.width),chosen.angle,chosen.italic};
}
inline std::optional<Selected> normal(const std::vector<Face>& faces, double requestedWeight, size_t& work) {
  if (faces.empty() || faces.size()>256 || work>8192 || faces.size()>8192-work) return {};
  std::vector<StyledFace> canonical; canonical.reserve(faces.size());
  for (const auto& face:faces) {
    if ((face.style!=Style::Normal && face.style!=Style::Oblique && face.style!=Style::Italic)
      || (face.style!=Style::Oblique && (face.angle.minimum!=0 || face.angle.maximum!=0))) return {};
    canonical.push_back(StyledFace{face.weight,face.width,
      face.style==Style::Italic ? std::nullopt : std::optional<Range>(face.angle),
      face.style==Style::Italic ? std::optional<Range>(Range{1,1}) : std::nullopt});
  }
  auto selected=normalStyled(canonical,requestedWeight,work); if (!selected) return {};
  return Selected{selected->index,selected->weight,selected->width,selected->angle.value_or(0),selected->italic.has_value()};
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
