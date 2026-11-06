#define NAPI_VERSION 8
#include <node_api.h>
#include <cerrno>
#include <climits>
#include <cmath>
#include <cstdint>
#include <fcntl.h>
#include <sys/stat.h>
#include <unistd.h>

#if !defined(__APPLE__) || !defined(F_NOCACHE)
#error This private feasibility adapter requires Darwin F_NOCACHE.
#endif
static_assert(F_NOCACHE == 48, "Unexpected Darwin descriptor command");

namespace {
napi_value Failure(napi_env env, const char* code, const char* message,
                   bool attempted, bool call_accepted, int saved_errno = 0) {
  napi_value code_value, message_value, error, attempted_value, call_accepted_value, errno_value;
  const bool ready =
      napi_create_string_utf8(env, code, NAPI_AUTO_LENGTH, &code_value) == napi_ok &&
      napi_create_string_utf8(env, message, NAPI_AUTO_LENGTH, &message_value) == napi_ok &&
      napi_create_error(env, code_value, message_value, &error) == napi_ok &&
      napi_get_boolean(env, attempted, &attempted_value) == napi_ok &&
      napi_get_boolean(env, call_accepted, &call_accepted_value) == napi_ok &&
      napi_create_int32(env, saved_errno, &errno_value) == napi_ok &&
      napi_set_named_property(env, error, "policyAttempted", attempted_value) == napi_ok &&
      napi_set_named_property(env, error, "policyCallAccepted", call_accepted_value) == napi_ok &&
      napi_set_named_property(env, error, "errno", errno_value) == napi_ok;
  if (ready) {
    napi_throw(env, error);
  } else {
    // A VM failure can prevent structured error reporting. Never imply rollback.
    bool pending = false;
    if (napi_is_exception_pending(env, &pending) == napi_ok && !pending) {
      napi_throw_error(env, "ERR_DESCRIPTOR_CACHE_NAPI",
                       "Cannot construct result; descriptor policy state may have changed");
    }
  }
  return nullptr;
}

napi_value ArgumentFailure(napi_env env) {
  return Failure(env, "ERR_DESCRIPTOR_CACHE_ARGUMENT",
                 "Require exactly an integer FD and two lossless unsigned 64-bit BigInts",
                 false, false);
}

bool HasType(napi_env env, napi_value value, napi_valuetype expected) {
  napi_valuetype actual;
  return napi_typeof(env, value, &actual) == napi_ok && actual == expected;
}

bool SameFile(const struct stat& a, const struct stat& b) {
  return a.st_dev == b.st_dev && a.st_ino == b.st_ino &&
         a.st_uid == b.st_uid && a.st_gid == b.st_gid &&
         a.st_mode == b.st_mode && a.st_nlink == b.st_nlink &&
         a.st_size == b.st_size &&
         a.st_mtimespec.tv_sec == b.st_mtimespec.tv_sec &&
         a.st_mtimespec.tv_nsec == b.st_mtimespec.tv_nsec &&
         a.st_ctimespec.tv_sec == b.st_ctimespec.tv_sec &&
         a.st_ctimespec.tv_nsec == b.st_ctimespec.tv_nsec;
}

napi_value ApplyNoCache(napi_env env, napi_callback_info info) {
  size_t argc = 4;
  napi_value argv[4];
  if (napi_get_cb_info(env, info, &argc, argv, nullptr, nullptr) != napi_ok ||
      argc != 3 || !HasType(env, argv[0], napi_number) ||
      !HasType(env, argv[1], napi_bigint) || !HasType(env, argv[2], napi_bigint)) {
    return ArgumentFailure(env);
  }
  double fd_number = 0;
  uint64_t expected_dev = 0, expected_ino = 0;
  bool dev_lossless = false, ino_lossless = false;
  if (napi_get_value_double(env, argv[0], &fd_number) != napi_ok ||
      !std::isfinite(fd_number) || fd_number < 0 || fd_number > INT_MAX ||
      std::trunc(fd_number) != fd_number ||
      napi_get_value_bigint_uint64(env, argv[1], &expected_dev, &dev_lossless) != napi_ok ||
      napi_get_value_bigint_uint64(env, argv[2], &expected_ino, &ino_lossless) != napi_ok ||
      !dev_lossless || !ino_lossless) {
    return ArgumentFailure(env);
  }
  napi_value result;
  if (napi_get_undefined(env, &result) != napi_ok) {
    return Failure(env, "ERR_DESCRIPTOR_CACHE_NAPI", "Cannot prepare result", false, false);
  }
  const int fd = static_cast<int>(fd_number);
  struct stat before;
  if (fstat(fd, &before) != 0) {
    const int saved_errno = errno;
    return Failure(env, "ERR_DESCRIPTOR_CACHE_FSTAT", "Descriptor precheck failed",
                   false, false, saved_errno);
  }
  // These checks detect mismatch; only the caller can establish creator custody.
  if (!S_ISREG(before.st_mode) || before.st_uid != getuid() ||
      (before.st_mode & 07777) != 0600 || before.st_nlink != 1 ||
      static_cast<uint64_t>(before.st_dev) != expected_dev ||
      static_cast<uint64_t>(before.st_ino) != expected_ino) {
    return Failure(env, "ERR_DESCRIPTOR_CACHE_IDENTITY",
                   "Require the caller's matching regular mode0600 single-link file",
                   false, false);
  }
  const int accepted = fcntl(fd, F_NOCACHE, 1);
  if (accepted < 0) {
    const int saved_errno = errno;
    return Failure(env, "ERR_DESCRIPTOR_CACHE_COMMAND",
                   "Descriptor cache command did not report success",
                   true, false, saved_errno);
  }
  if (accepted != 0) {
    return Failure(env, "ERR_DESCRIPTOR_CACHE_COMMAND",
                   "Descriptor cache command returned an unexpected success value",
                   true, true);
  }
  struct stat after;
  if (fstat(fd, &after) != 0) {
    const int saved_errno = errno;
    return Failure(env, "ERR_DESCRIPTOR_CACHE_POSTCHECK",
                   "Postcheck failed after the cache command succeeded; no rollback",
                   true, true, saved_errno);
  }
  if (!SameFile(before, after)) {
    return Failure(env, "ERR_DESCRIPTOR_CACHE_POSTCHECK",
                   "File changed after the cache command succeeded; no rollback",
                   true, true);
  }
  // No descriptor ownership, persistent state or asynchronous work is retained.
  return result;
}

napi_value Init(napi_env env, napi_value exports) {
  const napi_property_descriptor property = {
      "applyNoCache", nullptr, ApplyNoCache, nullptr, nullptr, nullptr, napi_default, nullptr};
  if (napi_define_properties(env, exports, 1, &property) != napi_ok) {
    return Failure(env, "ERR_DESCRIPTOR_CACHE_NAPI", "Cannot define adapter", false, false);
  }
  return exports;
}
}  // namespace

NAPI_MODULE(descriptor_cache_adapter, Init)
