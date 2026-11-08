#include <node_api.h>
#include <os/log.h>
#include <os/signpost.h>

static os_log_t proofLog;

static napi_value markBegin(napi_env env, napi_callback_info) {
  os_signpost_interval_begin(proofLog, OS_SIGNPOST_ID_EXCLUSIVE, "TockSavedMenuTail");
  napi_value value;
  return napi_get_undefined(env, &value) == napi_ok ? value : nullptr;
}

static napi_value markEnd(napi_env env, napi_callback_info) {
  os_signpost_interval_end(proofLog, OS_SIGNPOST_ID_EXCLUSIVE, "TockSavedMenuTail");
  napi_value value;
  return napi_get_undefined(env, &value) == napi_ok ? value : nullptr;
}

NAPI_MODULE_INIT() {
  proofLog = os_log_create("ai.deepseek.tockteam.proof", OS_LOG_CATEGORY_POINTS_OF_INTEREST);
  napi_property_descriptor marks[] = {
    { "begin", nullptr, markBegin, nullptr, nullptr, nullptr, napi_default, nullptr },
    { "end", nullptr, markEnd, nullptr, nullptr, nullptr, napi_default, nullptr },
  };
  return napi_define_properties(env, exports, 2, marks) == napi_ok ? exports : nullptr;
}
