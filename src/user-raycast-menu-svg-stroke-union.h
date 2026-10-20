#pragma once
#include <cstddef>
#include <limits>
#include <optional>

namespace UserRaycastMenuSVGStrokeUnion {
// A generic ray crosses a degree-d segment at most d times. Move receives
// one extra unit for an implicit fill closure; explicit Close counts too.
// This bounds winding, not the opaque native operation that produced a path.
struct Outline {
  size_t elements=0, winding=0;
  bool valid=true;
private:
  bool canRecord(unsigned degree) const {
    return valid && degree>=1 && degree<=3 && elements!=std::numeric_limits<size_t>::max()
      && winding<=std::numeric_limits<size_t>::max()-degree;
  }
public:
  // Native callbacks charge before inspecting ephemeral element storage.
  // They record the checked degree here without charging a second time.
  bool record(unsigned degree) {
    if (!canRecord(degree)) return valid=false;
    ++elements; winding+=degree; return true;
  }
  template<class Reserve> bool observe(unsigned degree, Reserve&& reserve) {
    if (!canRecord(degree) || !reserve(1)) {
      valid=false; return false;
    }
    return record(degree);
  }
};
struct Plan { size_t copies, commands; };
// Every supplement must be simple and share one contour orientation. Adding
// B+1 copies cannot cancel an outline whose winding magnitude <= B. Reserve
// the entire copy/supplement growth before creating the combined native path.
template<class Reserve> std::optional<Plan> prepareCommands(const Outline& outline, size_t supplements, Reserve&& reserve) {
  if (!supplements) return Plan{0,0};
  if (!outline.valid || outline.winding==std::numeric_limits<size_t>::max()) return {};
  size_t copies=outline.winding+1;
  constexpr size_t limit=32768;
  if (outline.elements>limit || supplements>limit || copies>(limit-outline.elements)/supplements) return {};
  size_t commands=outline.elements+copies*supplements;
  if (!reserve(commands)) return {};
  return Plan{copies,commands};
}
template<class Reserve> std::optional<Plan> prepare(const Outline& outline, size_t capCount, unsigned cap, Reserve&& reserve) {
  if (!capCount) return Plan{0,0};
  if (cap!=1 && cap!=2) return {};
  size_t cost=cap==1 ? 6 : 10;
  if (capCount>32768/cost) return {};
  return prepareCommands(outline,capCount*cost,reserve);
}
}
