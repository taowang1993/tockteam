#pragma once
#include <node_api.h>
#include "user-raycast-clipboard-content.h"
#include <atomic>
#include <memory>
#include <string>

// Pure preparation receipts are process-local; publication stays in Desktop Main.
namespace UserRaycastClipboardPreparation {
static const napi_type_tag PreparedTag = {0x0fd2276ab3044e85, 0xb3961caf75dc9012};
static std::atomic<unsigned> Outstanding{0};
// Hold two slots through preparation, optional worker retirement, and publication/discard.
// This counts receipts, not aggregate process or decoder memory.
static const unsigned Capacity = 2;
using Preparer = NSDictionary<NSString *, NSData *> *(*)(NSString *, BOOL *);
static napi_value failure(napi_env env, const char *message) { napi_throw_error(env, nullptr, message); return nullptr; }
struct Prepared {
  napi_env owner;
  const void *origin = &Outstanding;
  NSDictionary<NSString *, NSData *> *values = nil;
  BOOL clear = NO;
  bool imageAttached = false;
  bool counted = true;
  explicit Prepared(napi_env env) : owner(env) {}
  void discard() { values = nil; if (counted) { counted = false; --Outstanding; } }
  ~Prepared() { discard(); }
};
struct Job {
  napi_async_work work = nullptr;
  napi_deferred deferred = nullptr;
  NSString *wire;
  Preparer prepare;
  std::unique_ptr<Prepared> result;
  const char *error = nullptr;
};
static Prepared *fromValue(napi_env env, napi_value value) {
  napi_valuetype type; void *pointer = nullptr; bool tagged = false;
  if (napi_typeof(env, value, &type) != napi_ok || type != napi_external
    || napi_check_object_type_tag(env, value, &PreparedTag, &tagged) != napi_ok || !tagged
    || napi_get_value_external(env, value, &pointer) != napi_ok || !pointer) {
    failure(env, "Invalid prepared Clipboard content"); return nullptr;
  }
  Prepared *prepared = static_cast<Prepared *>(pointer);
  if (prepared->owner != env || prepared->origin != &Outstanding) { failure(env, "Invalid prepared Clipboard owner"); return nullptr; }
  return prepared;
}
static Prepared *handle(napi_env env, napi_callback_info info) {
  size_t count = 2; napi_value args[2];
  if (napi_get_cb_info(env, info, &count, args, nullptr, nullptr) != napi_ok || count != 1) { failure(env, "Invalid prepared Clipboard content"); return nullptr; }
  return fromValue(env, args[0]);
}
static napi_value attachPreparedImage(napi_env env, napi_callback_info info) {
  @autoreleasepool { @try {
    size_t count = 3, size = 0; napi_value args[3]; void *bytes = nullptr; bool buffer = false;
    if (napi_get_cb_info(env, info, &count, args, nullptr, nullptr) != napi_ok || count != 2) return failure(env, "Invalid prepared Clipboard image");
    Prepared *prepared = fromValue(env, args[0]);
    if (!prepared) return nullptr;
    if (!prepared->counted || !prepared->values || prepared->clear || prepared->imageAttached || !prepared->values[NSPasteboardTypeFileURL]
      || prepared->values[NSPasteboardTypeTIFF] || napi_is_buffer(env, args[1], &buffer) != napi_ok || !buffer
      || napi_get_buffer_info(env, args[1], &bytes, &size) != napi_ok || size < 8 || size > UserRaycastClipboard::ImageOutputBytes)
      return failure(env, "Invalid prepared Clipboard image");
    const unsigned char *header = static_cast<const unsigned char *>(bytes);
    if (!((header[0] == 'I' && header[1] == 'I' && header[2] == 42 && header[3] == 0)
      || (header[0] == 'M' && header[1] == 'M' && header[2] == 0 && header[3] == 42))) return failure(env, "Invalid prepared Clipboard image");
    // The fixed worker has already decoded and encoded this bounded TIFF. Never decode it in Main.
    NSMutableDictionary *values = [prepared->values mutableCopy];
    values[NSPasteboardTypeTIFF] = [NSData dataWithBytes:bytes length:size];
    prepared->values = values; prepared->imageAttached = true;
    napi_value result; return napi_get_undefined(env, &result) == napi_ok ? result : nullptr;
  } @catch (NSException *) { return failure(env, "Clipboard image attachment was not accepted"); } }
}
static void finalize(napi_env, void *data, void *) { delete static_cast<Prepared *>(data); }
static void execute(napi_env, void *data) {
  Job *job = static_cast<Job *>(data);
  @autoreleasepool { @try {
    if (NSThread.isMainThread) { job->error = "Clipboard preparation requires a worker"; return; }
    job->result->values = job->prepare(job->wire, &job->result->clear);
    if (!job->result->values) job->error = "Invalid Clipboard write request";
  } @catch (NSException *) { job->error = "Clipboard preparation was not accepted"; } }
}
static void reject(napi_env env, napi_deferred deferred, const char *message) {
  napi_value text, error;
  if (napi_create_string_utf8(env, message, NAPI_AUTO_LENGTH, &text) == napi_ok && napi_create_error(env, nullptr, text, &error) == napi_ok)
    napi_reject_deferred(env, deferred, error);
}
static void complete(napi_env env, napi_status status, void *data) {
  @autoreleasepool {
    std::unique_ptr<Job> job(static_cast<Job *>(data));
    if (status != napi_ok || job->error) reject(env, job->deferred, job->error ? job->error : "Clipboard preparation was cancelled");
    else {
      napi_value value;
      if (napi_create_external(env, job->result.get(), finalize, nullptr, &value) != napi_ok) reject(env, job->deferred, "Clipboard preparation is unavailable");
      else {
        Prepared *prepared = job->result.release(); // The external finalizer now owns the small receipt.
        if (napi_type_tag_object(env, value, &PreparedTag) != napi_ok || napi_resolve_deferred(env, job->deferred, value) != napi_ok) {
          prepared->discard(); reject(env, job->deferred, "Clipboard preparation is unavailable");
        }
      }
    }
    napi_delete_async_work(env, job->work);
  }
}
static napi_value prepare(napi_env env, napi_callback_info info, Preparer content = UserRaycastClipboard::prepare) {
  @autoreleasepool {
    size_t count = 2, size = 0; napi_value args[2]; napi_valuetype type;
    if (napi_get_cb_info(env, info, &count, args, nullptr, nullptr) != napi_ok || count != 1
      || napi_typeof(env, args[0], &type) != napi_ok || type != napi_string
      || napi_get_value_string_utf8(env, args[0], nullptr, 0, &size) != napi_ok || size > UserRaycastClipboard::WireBytes)
      return failure(env, "Invalid Clipboard write request");
    unsigned countBefore = Outstanding.fetch_add(1);
    if (countBefore >= Capacity) { --Outstanding; return failure(env, "Clipboard preparation is busy"); }
    auto result = std::unique_ptr<Prepared>(new (std::nothrow) Prepared(env));
    if (!result) { --Outstanding; return failure(env, "Clipboard preparation is unavailable"); }
    std::string bytes(size + 1, '\0');
    if (napi_get_value_string_utf8(env, args[0], bytes.data(), bytes.size(), &size) != napi_ok) return failure(env, "Invalid Clipboard write request");
    auto job = std::make_unique<Job>(); job->result = std::move(result); job->prepare = content;
    job->wire = [[NSString alloc] initWithBytes:bytes.data() length:size encoding:NSUTF8StringEncoding];
    napi_value promise, name;
    if (napi_create_promise(env, &job->deferred, &promise) != napi_ok || napi_create_string_utf8(env, "TockTeamClipboardPreparation", NAPI_AUTO_LENGTH, &name) != napi_ok)
      return failure(env, "Clipboard preparation is unavailable");
    if (napi_create_async_work(env, nullptr, name, execute, complete, job.get(), &job->work) != napi_ok) {
      reject(env, job->deferred, "Clipboard preparation is unavailable"); return promise;
    }
    if (napi_queue_async_work(env, job->work) != napi_ok) {
      napi_delete_async_work(env, job->work); reject(env, job->deferred, "Clipboard preparation is unavailable"); return promise;
    }
    job.release(); return promise; // Completion owns the job, even after the command is retired.
  }
}
static napi_value discard(napi_env env, napi_callback_info info) {
  Prepared *prepared = handle(env, info);
  if (!prepared) return nullptr;
  prepared->discard(); napi_value result;
  return napi_get_undefined(env, &result) == napi_ok ? result : nullptr;
}
static NSDictionary<NSString *, NSData *> *take(napi_env env, napi_callback_info info, BOOL *clear) {
  Prepared *prepared = handle(env, info);
  if (!prepared) return nil;
  if (!prepared->values) { failure(env, "Prepared Clipboard content was already consumed"); return nil; }
  NSDictionary *values = prepared->values; *clear = prepared->clear;
  prepared->values = nil; return values; // Keep the slot until publication/inspection finishes.
}
}
