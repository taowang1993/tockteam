#pragma once
#include <cmath>
#include <cstddef>
#include <optional>
#include <utility>
#include <vector>

namespace UserRaycastMenuSVGFontFace {
struct Range { double minimum,maximum; };
struct Match { size_t index; double weight; };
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
}
