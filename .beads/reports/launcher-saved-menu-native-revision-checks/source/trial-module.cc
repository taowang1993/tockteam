#define NAPI_VERSION 8
#include "bundle-proof.h"
NAPI_MODULE_INIT() {
  if (!TockTeamSavedMenuBundle::install(env, exports)) {
    napi_throw_error(env, nullptr, "Unable to install the private file proof");
    return nullptr;
  }
  return exports;
}
