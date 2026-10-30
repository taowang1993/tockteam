#include <node_api.h>
#include <CommonCrypto/CommonDigest.h>
#include <cstddef>
#include <utility>
#include <vector>

static napi_value digest(napi_env env, napi_callback_info info) {
  size_t argc = 1;
  napi_value argument;
  bool array = false;
  uint32_t count = 0;
  if (napi_get_cb_info(env, info, &argc, &argument, nullptr, nullptr) != napi_ok || argc != 1 ||
      napi_is_array(env, argument, &array) != napi_ok || !array ||
      napi_get_array_length(env, argument, &count) != napi_ok || count > 512) {
    napi_throw_type_error(env, nullptr, "Require at most 512 byte spans"); return nullptr;
  }
  std::vector<std::pair<void*, size_t>> spans;
  size_t total = 0;
  for (uint32_t i = 0; i < count; ++i) {
    napi_value value;
    bool buffer = false;
    void* data = nullptr;
    size_t bytes = 0;
    if (napi_get_element(env, argument, i, &value) != napi_ok ||
        napi_is_buffer(env, value, &buffer) != napi_ok || !buffer ||
        napi_get_buffer_info(env, value, &data, &bytes) != napi_ok ||
        bytes > 17 * 1024 * 1024 - total) {
      napi_throw_type_error(env, nullptr, "Require bounded Buffer spans"); return nullptr;
    }
    total += bytes; spans.emplace_back(data, bytes);
  }
  CC_SHA256_CTX hash;
  unsigned char result[CC_SHA256_DIGEST_LENGTH];
  CC_SHA256_Init(&hash);
  for (const auto& span : spans) CC_SHA256_Update(&hash, span.first, static_cast<CC_LONG>(span.second));
  CC_SHA256_Final(result, &hash);
  char text[CC_SHA256_DIGEST_LENGTH * 2];
  const char* digits = "0123456789abcdef";
  for (size_t i = 0; i < CC_SHA256_DIGEST_LENGTH; ++i) { text[i * 2] = digits[result[i] >> 4]; text[i * 2 + 1] = digits[result[i] & 15]; }
  napi_value value;
  if (napi_create_string_utf8(env, text, sizeof(text), &value) != napi_ok) return nullptr;
  return value;
}
static napi_value initialize(napi_env env, napi_value exports) {
  const napi_property_descriptor descriptor = {"digest", nullptr, digest, nullptr, nullptr, nullptr, napi_default, nullptr};
  if (napi_define_properties(env, exports, 1, &descriptor) != napi_ok) return nullptr;
  return exports;
}
NAPI_MODULE(NODE_GYP_MODULE_NAME, initialize)
