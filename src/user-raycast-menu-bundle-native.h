#pragma once

// Bounded checked file reads for Desktop Main's synchronous saved-menu restore.
#include <CommonCrypto/CommonDigest.h>
#include <node_api.h>
#include <sys/stat.h>
#include <fcntl.h>
#include <unistd.h>
#include <algorithm>
#include <array>
#include <atomic>
#include <cerrno>
#include <cstdint>
#include <cstring>
#include <memory>
#include <stdexcept>
#include <string>
#include <thread>
#include <utility>
#include <vector>

namespace TockTeamSavedMenuBundle {
namespace {
constexpr size_t bundleBytes = 16 * 1024 * 1024;
constexpr size_t chunkBytes = 256 * 1024;
constexpr size_t maximumJobs = 8;
constexpr size_t maximumFiles = 128;
constexpr uint32_t standardLanes = 4;
constexpr uint32_t maximumLanes = 8;
constexpr size_t largeJobBytes = 12 * 1024 * 1024;
constexpr char executableDomain[] = "tockteam-executable-files-v1";

void require(bool ok, const char* reason) {
  if (!ok) throw std::runtime_error(reason);
}
void check(napi_status status) {
  require(status == napi_ok, "Invalid read batch value");
}
napi_value element(napi_env env, napi_value array, uint32_t index) {
  napi_value value;
  check(napi_get_element(env, array, index, &value));
  return value;
}
uint32_t arrayLength(napi_env env, napi_value value, size_t maximum) {
  uint32_t length;
  check(napi_get_array_length(env, value, &length));
  require(length <= maximum, "Read batch length exceeds its bound");
  return length;
}
uint64_t unsignedInteger(napi_env env, napi_value value) {
  uint64_t number;
  bool exact;
  check(napi_get_value_bigint_uint64(env, value, &number, &exact));
  require(exact, "Invalid read batch unsigned integer");
  return number;
}
int64_t signedInteger(napi_env env, napi_value value) {
  int64_t number;
  bool exact;
  check(napi_get_value_bigint_int64(env, value, &number, &exact));
  require(exact, "Invalid read batch signed integer");
  return number;
}
double number(napi_env env, napi_value value) {
  double result;
  check(napi_get_value_double(env, value, &result));
  return result;
}
std::string stringValue(napi_env env, napi_value value, size_t maximum) {
  char buffer[2048];
  size_t size, copied;
  check(napi_get_value_string_utf8(env, value, nullptr, 0, &size));
  require(size > 0 && size <= maximum && size < sizeof(buffer), "Invalid read batch string size");
  check(napi_get_value_string_utf8(env, value, buffer, sizeof(buffer), &copied));
  require(size == copied, "Read batch string was truncated");
  return {buffer, copied};
}

struct File {
  std::string path, frame;
  int64_t dev, mtime, ctime;
  uint64_t ino, mode, size;
  size_t keep;
};
struct Job {
  bool executable;
  bool accepted = false;
  size_t bytes = 0;
  std::vector<File> files;
  std::array<unsigned char, CC_SHA256_DIGEST_LENGTH> digest;
  std::array<std::vector<unsigned char>, 2> kept;
};

File readPlan(napi_env env, napi_value row) {
  require(arrayLength(env, row, 9) == 9, "Invalid read batch file plan");
  auto at = [&](uint32_t index) { return element(env, row, index); };
  const auto keep = number(env, at(8));
  require(keep == 0 || keep == 1 || keep == 2, "Invalid retained file kind");
  File plan{stringValue(env, at(0), 1023), stringValue(env, at(1), 1088),
            signedInteger(env, at(2)), signedInteger(env, at(6)), signedInteger(env, at(7)),
            unsignedInteger(env, at(3)), unsignedInteger(env, at(4)), unsignedInteger(env, at(5)),
            static_cast<size_t>(keep)};
  require(plan.path.front() == '/' && plan.path.find('\0') == std::string::npos, "Require an absolute file path");
  require(plan.mode <= 0xffff && S_ISREG(plan.mode) && !(plan.mode & 07000), "Invalid planned file mode");
  return plan;
}

bool sameTime(const timespec& time, int64_t ns) {
  return static_cast<__int128>(time.tv_sec) * 1000000000 + time.tv_nsec == ns;
}
bool sameFile(const struct stat& actual, const File& planned) {
  return S_ISREG(actual.st_mode) && actual.st_dev == planned.dev && actual.st_ino == planned.ino
    && actual.st_mode == planned.mode && actual.st_size >= 0 && static_cast<uint64_t>(actual.st_size) == planned.size
    && sameTime(actual.st_mtimespec, planned.mtime) && sameTime(actual.st_ctimespec, planned.ctime);
}
struct Descriptor {
  int fd;
  ~Descriptor() { if (fd >= 0) close(fd); }
  void finish() {
    const int result = close(fd);
    fd = -1;
    require(result == 0, "Checked file close failed");
  }
};

// Check the same prefixes as canonicalSupportRoot, in one call. Never reuse observations
// across paths or reads. TypeScript still resolves the path and reopens the recorded leaf.
napi_value walkDirectory(napi_env env, napi_callback_info info) {
  try {
    size_t argc = 2;
    napi_value args[2];
    check(napi_get_cb_info(env, info, &argc, args, nullptr, nullptr));
    require(argc == 1, "Expected one saved menu directory");
    const auto path = stringValue(env, args[0], 1023);
    require(path.front() == '/' && path.find('\0') == std::string::npos, "Expected an absolute directory");

    std::array<double, 2 * (1 + 64)> identities;
    size_t used = 0;
    auto inspect = [&](const std::string& prefix) {
      require(used < identities.size(), "Too many directory components");
      struct stat before, opened, after;
      require(lstat(prefix.c_str(), &before) == 0 && S_ISDIR(before.st_mode), "Expected a real directory");
      Descriptor dir{open(prefix.c_str(), O_RDONLY | O_DIRECTORY | O_NOFOLLOW | O_CLOEXEC)};
      require(dir.fd >= 0 && fstat(dir.fd, &opened) == 0 && S_ISDIR(opened.st_mode)
              && lstat(prefix.c_str(), &after) == 0 && S_ISDIR(after.st_mode)
              && before.st_dev == opened.st_dev && before.st_ino == opened.st_ino
              && after.st_dev == opened.st_dev && after.st_ino == opened.st_ino,
              "Support directory changed during admission");
      dir.finish();
      identities[used++] = opened.st_dev;
      identities[used++] = opened.st_ino;
    };
    inspect("/");
    for (size_t start = 1; start < path.size();) {
      const size_t end = path.find('/', start);
      const auto part = path.substr(start, end - start);
      require(!part.empty() && part != "." && part != ".." && end != path.size() - 1, "Invalid directory component");
      inspect(path.substr(0, end));
      if (end == std::string::npos) break;
      start = end + 1;
    }
    void* bytes;
    napi_value buffer, result;
    check(napi_create_arraybuffer(env, used * sizeof(double), &bytes, &buffer));
    std::memcpy(bytes, identities.data(), used * sizeof(double));
    check(napi_create_typedarray(env, napi_float64_array, used, buffer, 0, &result));
    return result;
  } catch (const std::exception& error) {
    bool pending = false;
    napi_is_exception_pending(env, &pending);
    if (!pending) napi_throw_error(env, nullptr, error.what());
    return nullptr;
  }
}

void readJob(Job& job, std::vector<unsigned char>& scratch) {
  CC_SHA256_CTX sha;
  require(CC_SHA256_Init(&sha) == 1, "SHA-256 setup failed");
  if (job.executable) require(CC_SHA256_Update(&sha, executableDomain, sizeof(executableDomain)) == 1, "SHA-256 domain failed");
  for (const auto& file : job.files) {
    Descriptor input{open(file.path.c_str(), O_RDONLY | O_CLOEXEC | O_NOFOLLOW | O_NONBLOCK)};
    struct stat actual;
    require(input.fd >= 0 && fstat(input.fd, &actual) == 0 && sameFile(actual, file), "Planned file changed before read");
    require(CC_SHA256_Update(&sha, file.frame.data(), static_cast<CC_LONG>(file.frame.size())) == 1, "SHA-256 frame failed");
    auto& kept = file.keep ? job.kept[file.keep - 1] : scratch;
    const size_t size = static_cast<size_t>(file.size);  // Bounded before the worker starts.
    size_t offset = 0;
    while (offset < size) {
      const size_t length = std::min(chunkBytes, size - offset);
      auto* bytes = kept.data() + (file.keep ? offset : 0);
      const ssize_t got = read(input.fd, bytes, length);
      if (got < 0 && errno == EINTR) continue;
      require(got > 0, "Planned file changed during read");
      require(CC_SHA256_Update(&sha, bytes, static_cast<CC_LONG>(got)) == 1, "SHA-256 file update failed");
      offset += static_cast<size_t>(got);
    }
    require(fstat(input.fd, &actual) == 0 && sameFile(actual, file)
         && lstat(file.path.c_str(), &actual) == 0 && sameFile(actual, file), "Planned file changed after read");
    input.finish();
  }
  require(CC_SHA256_Final(job.digest.data(), &sha) == 1, "SHA-256 finalization failed");
}

int keepRevisionPlans;
int startWork;
using RevisionPlans = std::vector<std::vector<File>>;

napi_value verifyFileRevisions(napi_env env, napi_callback_info info) {
  try {
    size_t argc = 0;
    void* data = nullptr;
    check(napi_get_cb_info(env, info, &argc, nullptr, nullptr, &data));
    require(data, "Missing saved menu revision plans");
    auto plans = std::exchange(*static_cast<RevisionPlans*>(data), {});
    std::array<bool, maximumJobs> valid{};
    if (!plans.empty()) {
      const auto lanes = std::min<uint32_t>(standardLanes, plans.size());
      std::array<std::thread, standardLanes - 1> threads;
      std::atomic<uint32_t> next{0};
      const auto lane = [&]() noexcept {
        for (;;) {
          const uint32_t index = next.fetch_add(1, std::memory_order_relaxed);
          if (index >= plans.size()) break;
          const auto& files = plans[index];
          valid[index] = !files.empty() && std::all_of(files.begin(), files.end(), [](const File& file) {
            struct stat actual;
            return lstat(file.path.c_str(), &actual) == 0 && sameFile(actual, file);
          });
        }
      };
      try {
        for (uint32_t index = 1; index < lanes; ++index) threads[index - 1] = std::thread(lane);
      } catch (...) { /* Remaining work stays on the caller and successfully started lanes. */ }
      lane();
      for (auto& thread : threads) if (thread.joinable()) thread.join();
    }
    napi_value result;
    check(napi_create_array_with_length(env, plans.size(), &result));
    for (uint32_t index = 0; index < plans.size(); ++index) {
      napi_value value;
      check(napi_get_boolean(env, valid[index], &value));
      check(napi_set_element(env, result, index, value));
    }
    return result;
  } catch (const std::exception& error) {
    bool pending = false;
    napi_is_exception_pending(env, &pending);
    if (!pending) napi_throw_error(env, nullptr, error.what());
    return nullptr;
  }
}

napi_value bindRevisionCheck(napi_env env, std::vector<Job>& jobs) {
  auto pending = std::make_unique<RevisionPlans>(jobs.size());
  for (size_t i = 0; i < jobs.size(); ++i) {
    if (!jobs[i].accepted) continue;
    for (auto& file : jobs[i].files) std::string{}.swap(file.frame);
    (*pending)[i] = std::move(jobs[i].files);
  }
  napi_value verify;
  check(napi_create_function(env, "verifySavedMenuFiles", NAPI_AUTO_LENGTH, verifyFileRevisions, pending.get(), &verify));
  check(napi_add_finalizer(env, verify, pending.get(), [](napi_env, void* data, void*) {
    delete static_cast<RevisionPlans*>(data);
  }, nullptr, nullptr));
  pending.release();
  return verify;
}

struct BatchWork {
  std::vector<Job> jobs;
  std::array<uint32_t, maximumJobs> order{};
  std::atomic<uint32_t> next{0};
  std::array<std::thread, maximumLanes> threads;
  std::array<bool, maximumLanes> complete{};
  std::atomic<uint32_t> finished{0};
  const uint32_t lanes;

  BatchWork(std::vector<Job>&& input, bool allLarge)
    : jobs(std::move(input)), lanes(laneCount(jobs.size(), allLarge)) {
    for (uint32_t i = 0; i < jobs.size(); ++i) order[i] = i;
    std::sort(order.begin(), order.begin() + jobs.size(), [&](uint32_t a, uint32_t b) { return jobs[a].bytes > jobs[b].bytes; });
  }
  ~BatchWork() { join(); }

  static uint32_t laneCount(size_t count, bool allLarge) {
    static const bool wideHost = std::thread::hardware_concurrency() >= 16;
    return std::min<uint32_t>(count, allLarge && wideHost ? maximumLanes : standardLanes);
  }
  void readLane(uint32_t lane) noexcept {
    try {
      std::vector<unsigned char> scratch(chunkBytes);
      for (;;) {
        const uint32_t index = next.fetch_add(1, std::memory_order_relaxed);
        if (index >= jobs.size()) break;
        auto& job = jobs[order[index]];
        try { readJob(job, scratch); job.accepted = true; }
        catch (...) { /* Return an empty slot for this changed or unreadable bundle. */ }
      }
      complete[lane] = true;
    } catch (...) { /* A lane failed to allocate its scratch buffer. */ }
    // Readiness reports termination, including failed lanes. Only join + requireCompleted admit bytes.
    finished.fetch_add(1, std::memory_order_release);
  }
  void start(uint32_t firstLane) {
    for (uint32_t lane = firstLane; lane < lanes; ++lane) {
      threads[lane] = std::thread([this, lane] { readLane(lane); });
    }
  }
  void join() {
    for (auto& thread : threads) if (thread.joinable()) thread.join();
  }
  void requireCompleted() const {
    require(std::all_of(complete.begin(), complete.begin() + lanes, [](bool ok) { return ok; }), "Saved menu batch could not finish");
  }
};

napi_value batchResult(napi_env env, std::vector<Job>& jobs, bool recheck) {
  napi_value result, unavailable;
  check(napi_create_array_with_length(env, jobs.size(), &result));
  check(napi_get_undefined(env, &unavailable));
  for (uint32_t index = 0; index < jobs.size(); ++index) {
    const auto& job = jobs[index];
    if (!job.accepted) {
      check(napi_set_element(env, result, index, unavailable));
      continue;
    }
    napi_value row, digest;
    check(napi_create_array_with_length(env, 3, &row));
    char hex[CC_SHA256_DIGEST_LENGTH * 2];
    constexpr char digits[] = "0123456789abcdef";
    for (size_t i = 0; i < job.digest.size(); ++i) {
      hex[i * 2] = digits[job.digest[i] >> 4];
      hex[i * 2 + 1] = digits[job.digest[i] & 15];
    }
    check(napi_create_string_utf8(env, hex, sizeof(hex), &digest));
    check(napi_set_element(env, row, 0, digest));
    for (uint32_t i = 0; i < job.kept.size(); ++i) {
      napi_value buffer;
      const auto& bytes = job.kept[i];
      check(napi_create_buffer_copy(env, bytes.size(), bytes.data(), nullptr, &buffer));
      check(napi_set_element(env, row, i + 1, buffer));
    }
    check(napi_set_element(env, result, index, row));
  }
  if (recheck) check(napi_set_named_property(env, result, "verifyRevisions", bindRevisionCheck(env, jobs)));
  return result;
}

using PendingBatch = std::unique_ptr<BatchWork>;
using BatchOwner = std::shared_ptr<PendingBatch>;
napi_value finishBatch(napi_env env, napi_callback_info info) {
  try {
    size_t argc = 0;
    void* data = nullptr;
    check(napi_get_cb_info(env, info, &argc, nullptr, nullptr, &data));
    require(data, "Missing saved menu batch");
    auto work = std::move(**static_cast<BatchOwner*>(data));
    require(static_cast<bool>(work), "Saved menu batch already finished");
    work->join();
    work->requireCompleted();
    return batchResult(env, work->jobs, true);
  } catch (const std::exception& error) {
    bool pending = false;
    napi_is_exception_pending(env, &pending);
    if (!pending) napi_throw_error(env, nullptr, error.what());
    return nullptr;
  }
}

napi_value batchReady(napi_env env, napi_callback_info info) {
  try {
    size_t argc = 0;
    void* data = nullptr;
    check(napi_get_cb_info(env, info, &argc, nullptr, nullptr, &data));
    require(data, "Missing saved menu batch");
    const auto& work = **static_cast<BatchOwner*>(data);
    require(static_cast<bool>(work), "Saved menu batch already finished");
    napi_value result;
    check(napi_get_boolean(env, work->finished.load(std::memory_order_acquire) == work->lanes, &result));
    return result;
  } catch (const std::exception& error) {
    bool pending = false;
    napi_is_exception_pending(env, &pending);
    if (!pending) napi_throw_error(env, nullptr, error.what());
    return nullptr;
  }
}

napi_value startBatch(napi_env env, std::vector<Job>&& jobs, bool allLarge) {
  auto work = std::make_shared<PendingBatch>(std::make_unique<BatchWork>(std::move(jobs), allLarge));
  const auto bind = [&](const char* name, napi_callback callback) {
    auto owner = std::make_unique<BatchOwner>(work);
    napi_value function;
    check(napi_create_function(env, name, NAPI_AUTO_LENGTH, callback, owner.get(), &function));
    check(napi_add_finalizer(env, function, owner.get(), [](napi_env, void* data, void*) {
      delete static_cast<BatchOwner*>(data);
    }, nullptr, nullptr));
    owner.release();
    return function;
  };
  const auto finish = bind("finishSavedMenuBatch", finishBatch);
  // An extracted ready function owns the same batch; collecting finish cannot invalidate its data.
  check(napi_set_named_property(env, finish, "ready", bind("savedMenuBatchReady", batchReady)));
  try { (*work)->start(0); }
  catch (...) { (*work)->join(); work->reset(); throw; }
  return finish;
}

napi_value run(napi_env env, napi_callback_info info) {
  try {
    napi_value argv[2];
    size_t argc = 2;
    void* data = nullptr;
    check(napi_get_cb_info(env, info, &argc, argv, nullptr, &data));
    const bool recheck = data == &keepRevisionPlans;
    require(argc == 1, "Require saved menu read jobs");
    const auto count = arrayLength(env, argv[0], maximumJobs);
    require(count > 0, "Require a nonempty saved menu batch");
    bool allLarge = count == maximumJobs;
    std::vector<Job> jobs(count);
    for (uint32_t index = 0; index < count; ++index) {
      auto& job = jobs[index];
      auto input = element(env, argv[0], index);
      require(arrayLength(env, input, 2) == 2, "Invalid read job");
      check(napi_get_value_bool(env, element(env, input, 0), &job.executable));
      auto files = element(env, input, 1);
      const auto fileCount = arrayLength(env, files, maximumFiles);
      size_t total = 0;
      std::array<bool, 2> retained{};
      for (uint32_t i = 0; i < fileCount; ++i) {
        auto file = readPlan(env, element(env, files, i));
        require(file.size <= bundleBytes - total, "Read job exceeds its byte limit");
        total += file.size;
        if (file.keep) {
          const auto kind = file.keep - 1;
          require(!retained[kind] && file.size <= (file.keep == 1 ? 128 * 1024u : 1024 * 1024u), "Invalid retained file");
          retained[kind] = true;
          job.kept[kind].resize(file.size);
        }
        job.files.push_back(std::move(file));
      }
      require(retained[0] && retained[1], "Require manifest and icon");
      job.bytes = total;
      allLarge = allLarge && total >= largeJobBytes;
    }
    if (data == &startWork) return startBatch(env, std::move(jobs), allLarge);
    // Workers use only native memory. The synchronous caller processes one lane.
    BatchWork work(std::move(jobs), allLarge);
    work.start(1);
    work.readLane(0);
    work.join();
    work.requireCompleted();
    return batchResult(env, work.jobs, recheck);
  } catch (const std::exception& error) {
    bool pending = false;
    napi_is_exception_pending(env, &pending);
    if (!pending) napi_throw_error(env, nullptr, error.what());
    return nullptr;
  }
}
}  // namespace

inline bool install(napi_env env, napi_value exports) {
  napi_value plain, withRevision, withStart, walk;
  return napi_create_function(env, "readSavedMenuBatch", NAPI_AUTO_LENGTH, run, nullptr, &plain) == napi_ok
    && napi_set_named_property(env, exports, "readSavedMenuBatch", plain) == napi_ok
    && napi_create_function(env, "readSavedMenuBatchWithRevisionCheck", NAPI_AUTO_LENGTH, run, &keepRevisionPlans, &withRevision) == napi_ok
    && napi_set_named_property(env, exports, "readSavedMenuBatchWithRevisionCheck", withRevision) == napi_ok
    && napi_create_function(env, "startSavedMenuBatch", NAPI_AUTO_LENGTH, run, &startWork, &withStart) == napi_ok
    && napi_set_named_property(env, exports, "startSavedMenuBatch", withStart) == napi_ok
    && napi_create_function(env, "walkSavedMenuDirectory", NAPI_AUTO_LENGTH, walkDirectory, nullptr, &walk) == napi_ok
    && napi_set_named_property(env, exports, "walkSavedMenuDirectory", walk) == napi_ok;
}
}  // namespace TockTeamSavedMenuBundle
