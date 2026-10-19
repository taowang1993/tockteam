#pragma once
#include <cstddef>
#include <vector>

namespace UserRaycastMenuReconcile {
// Keep the attached menu and reusable item objects; the port owns platform mutations.
// Previous/next items are immutable snapshots while put() changes the live order.
template<class Port> void reconcile(Port &port) {
  const size_t previous = port.previousCount(), next = port.nextCount();
  std::vector<bool> used(previous, false);
  for (size_t index = 0; index < next; index++) {
    size_t match = previous;
    for (size_t prior = 0; prior < previous; prior++) {
      if (!used[prior] && port.same(prior, index)) { match = prior; used[prior] = true; break; }
    }
    port.put(index, match);
  }
  port.finish();
}
}
