#pragma once
#include "user-raycast-menu-svg-font.h"
#include "user-raycast-menu-svg-font-face.h"
#include <utility>

namespace UserRaycastMenuSVGFontProvider {
using Faces=std::vector<UserRaycastMenuSVGFontFace::StyledFace>;
// A nil family means the platform default, distinct from a named/generic
// entry. Empty faces mean unavailable; an absent result means lookup failed.
using Lookup=std::function<std::optional<Faces>(NSDictionary *,const UserRaycastMenuSVGFont::Reserve&)>;
// Font-relative metrics use the first font that would match U+0020. A known
// matching font without reliable x-height differs from a failed inspection.
struct Metrics { bool supportsSpace; std::optional<double> xHeight; };
using Measure=std::function<std::optional<Metrics>(NSDictionary *,const UserRaycastMenuSVGFontFace::StyledSelected&,
  const UserRaycastMenuSVGFont::Request&,const UserRaycastMenuSVGFont::Reserve&)>;
inline UserRaycastMenuSVGFont::Provider provider(Lookup lookup, Measure measure) {
  // Callbacks are synchronous and share the renderer's existing lease. Merely
  // constructing the provider does not query a font or reserve any work.
  return [lookup=std::move(lookup),measure=std::move(measure)](const UserRaycastMenuSVGFont::Request& font,
      const UserRaycastMenuSVGFont::Reserve& reserve) -> std::optional<double> {
    using UserRaycastMenuSVGGeometry::bounded;
    if (!UserRaycastMenuSVG::fontFamily(font.family) || !bounded(font.size) || font.size<0
      || !std::isfinite(font.weight) || font.weight<1 || font.weight>1000) return {};
    if (!font.size) return 0;
    if (!lookup || !measure || !reserve || !reserve(0)) return {};
    for (NSUInteger index=0;index<=font.family.count;++index) {
      NSDictionary *family=index<font.family.count ? font.family[index] : nil;
      if (!reserve(1)) return {};
      auto faces=lookup(family,reserve);
      if (!reserve(0) || !faces) return {};
      if (faces->empty()) continue;
      // normalStyled costs n input faces plus at most n weight candidates.
      // Reserve that finite worst case before validation and matching.
      if (faces->size()>256 || !reserve(2*faces->size())) return {};
      size_t work=0;
      auto selected=UserRaycastMenuSVGFontFace::normalStyled(*faces,font.weight,work);
      if (!selected || !reserve(1)) return {};
      auto metrics=measure(family,*selected,font,reserve);
      if (!reserve(0) || !metrics) return {};
      // Test coverage only after selecting a face, without trying other faces
      // in its family. The platform default is the terminal fallback.
      if (family && !metrics->supportsSpace) continue;
      if (metrics->xHeight && bounded(*metrics->xHeight) && *metrics->xHeight>=0) return metrics->xHeight;
      return font.size*.5;
    }
    return {};
  };
}
}
