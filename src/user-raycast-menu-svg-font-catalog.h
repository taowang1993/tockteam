#pragma once
#include "user-raycast-menu-svg-font-name.h"

namespace UserRaycastMenuSVGFontCatalog {
// Names are the already folded literal keys produced by FontName::read.
// The platform supplies each face's canonical family, not its display name.
struct Member { NSString *canonical; std::vector<UserRaycastMenuSVGFontName::Name> names; };
inline std::optional<std::vector<size_t>> match(NSString *requested, const std::vector<Member>& members, size_t& work) {
  if (members.size()>4096 || work>8192 || members.size()>8192-work) return {};
  size_t cost=members.size();
  for (const auto& member:members) {
    if (member.names.size()>512 || member.names.size()>8192-work-cost) return {};
    cost+=member.names.size();
  }
  auto query=UserRaycastMenuSVGFontFamily::key(requested); if (!query) return {};
  auto kind=[](uint16_t id) { return id==1 ? 1u : id==16 ? 2u : id==21 ? 4u : 0u; };
  auto validKey=[](const std::string& key) {
    if (key.empty() || key.size()>1024) return false;
    NSString *text=[[NSString alloc] initWithBytes:key.data() length:key.size() encoding:NSUTF8StringEncoding];
    // Decode only for validation. Equality below retains the original bytes,
    // including U+FEFF and distinct canonical compositions.
    return text && UserRaycastMenuSVG::text(text,1024,true);
  };
  std::vector<std::string> canonical; canonical.reserve(members.size());
  std::optional<std::string> alias;
  bool exact=false,ambiguous=false,unsupported=false;
  for (const auto& member:members) {
    auto family=UserRaycastMenuSVGFontFamily::key(member.canonical);
    if (!family || family->empty()) return {};
    unsigned eligible=0;
    for (const auto& name:member.names) {
      unsigned id=kind(name.id); if (!id || !validKey(name.key)) return {};
      if (name.key==*family) eligible|=id;
    }
    for (const auto& name:member.names) if (name.key==*query) {
      // Eligibility belongs to this face and naming kind. A sibling's legacy
      // family anchor must not make a different legacy subfamily an alias.
      if (eligible&kind(name.id)) {
        if (alias && *alias!=*family) ambiguous=true;
        else alias=*family;
      } else unsupported=true;
    }
    exact=exact || *family==*query;
    canonical.push_back(std::move(*family));
  }
  // Bad metadata is atomic; a valid scan stays spent even if its requested
  // alias is ambiguous, unsupported, or names too many faces.
  work+=cost;
  if (!exact && (ambiguous || (!alias && unsupported))) return {};
  const std::string *target=exact ? &*query : alias ? &*alias : nullptr;
  std::vector<size_t> result;
  if (target) for (size_t index=0;index<canonical.size();++index) if (canonical[index]==*target) {
    if (result.size()==256) return {};
    result.push_back(index);
  }
  return result;
}
}
