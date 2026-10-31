// Disposable CPU-only experiment pinned to the staged Node/V8 headers.
// No product integration, stable ABI, filesystem access or GUI authority.
#include <node.h>
#include <CommonCrypto/CommonDigest.h>
#include <array>
#include <atomic>
#include <cstddef>
#include <cstdint>
#include <cstdio>
#include <functional>
#include <memory>
#include <stdexcept>
#include <thread>
#include <type_traits>
#include <unordered_set>
#include <vector>

namespace {
constexpr size_t kJobBytes = 17 * 1024 * 1024;
constexpr size_t kBatchBytes = 8 * kJobBytes;
constexpr uint32_t kMaxJobs = 8;
constexpr uint32_t kMaxSpans = 512;
constexpr int kMaxThreads = 4;

struct Invalid : std::runtime_error { using std::runtime_error::runtime_error; };
struct Pending {};
struct RawSpan { const uint8_t* data; size_t length; };
struct Job {
  std::vector<RawSpan> spans;
  std::array<unsigned char, CC_SHA256_DIGEST_LENGTH> digest{};
  bool done = false;
};
struct Pin {
  v8::Local<v8::Uint8Array> view;
  v8::Local<v8::ArrayBuffer> buffer;
  std::shared_ptr<v8::BackingStore> store;
  size_t offset;
  size_t length;
  size_t backingLength;
  const uint8_t* data;
};

// Contains no V8/Node handles. Its destructor runs before jobs and pins die.
struct Threads {
  std::vector<std::thread> values;
  std::atomic<size_t> next{0};
  std::atomic<bool> failed{false};
  std::atomic<int> active{0};
  std::atomic<int> peak{0};
  int joined = 0;
  void join() {
    for (auto& value : values) if (value.joinable()) { value.join(); ++joined; }
  }
  ~Threads() { join(); }
};

v8::Local<v8::Value> ownData(v8::Local<v8::Context> context,
                            v8::Local<v8::Array> array, uint32_t index) {
  auto* isolate = context->GetIsolate();
  char digits[16];
  const int length = std::snprintf(digits, sizeof(digits), "%u", index);
  v8::Local<v8::String> key;
  if (!v8::String::NewFromUtf8(isolate, digits, v8::NewStringType::kNormal, length).ToLocal(&key)) throw Pending{};
  v8::Local<v8::Value> descriptor;
  if (!array->GetOwnPropertyDescriptor(context, key).ToLocal(&descriptor)) throw Pending{};
  if (!descriptor->IsObject()) throw Invalid("Require dense own-data arrays");
  const auto object = descriptor.As<v8::Object>();
  const auto valueKey = v8::String::NewFromUtf8Literal(isolate, "value");
  const auto own = object->HasOwnProperty(context, valueKey);
  if (own.IsNothing()) throw Pending{};
  if (!own.FromJust()) throw Invalid("Require dense own-data arrays");
  v8::Local<v8::Value> value;
  if (!object->Get(context, valueKey).ToLocal(&value)) throw Pending{};
  return value;
}

v8::Local<v8::Array> arrayValue(v8::Local<v8::Value> value) {
  if (value->IsProxy() || !value->IsArray()) throw Invalid("Require non-proxy arrays");
  return value.As<v8::Array>();
}

bool hashJob(Job& job) noexcept {
  CC_SHA256_CTX context;
  if (CC_SHA256_Init(&context) != 1) return false;
  for (const auto& span : job.spans) {
    if (span.length && CC_SHA256_Update(&context, span.data, static_cast<CC_LONG>(span.length)) != 1) return false;
  }
  if (CC_SHA256_Final(job.digest.data(), &context) != 1) return false;
  job.done = true;
  return true;
}

// Worker arguments are bounded raw spans, native output storage and atomics.
void worker(std::vector<Job>& jobs, Threads& threads, int failJob) noexcept {
  const int active = threads.active.fetch_add(1) + 1;
  int peak = threads.peak.load();
  while (active > peak && !threads.peak.compare_exchange_weak(peak, active)) {}
  while (!threads.failed.load()) {
    const size_t index = threads.next.fetch_add(1);
    if (index >= jobs.size()) break;
    if (static_cast<int>(index) == failJob || !hashJob(jobs[index])) {
      threads.failed.store(true);
      break;
    }
  }
  threads.active.fetch_sub(1);
}

void property(v8::Local<v8::Context> context, v8::Local<v8::Object> object,
              const char* name, v8::Local<v8::Value> value) {
  v8::Local<v8::String> key;
  if (!v8::String::NewFromUtf8(context->GetIsolate(), name).ToLocal(&key)) throw Pending{};
  const auto result = object->CreateDataProperty(context, key, value);
  if (result.IsNothing()) throw Pending{};
  if (!result.FromJust()) throw Invalid("Cannot construct a complete result");
}

void stats(v8::Local<v8::Context> context, v8::Local<v8::Object> object,
           const Threads& threads, size_t spanBytes, size_t backingBytes) {
  auto* isolate = context->GetIsolate();
  property(context, object, "threadsStarted", v8::Integer::New(isolate, static_cast<int>(threads.values.size())));
  property(context, object, "threadsJoined", v8::Integer::New(isolate, threads.joined));
  property(context, object, "peakActive", v8::Integer::New(isolate, threads.peak.load()));
  property(context, object, "pendingThreads", v8::Integer::New(isolate, threads.active.load()));
  property(context, object, "spanBytes", v8::Number::New(isolate, static_cast<double>(spanBytes)));
  property(context, object, "backingBytes", v8::Number::New(isolate, static_cast<double>(backingBytes)));
}

void run(const v8::FunctionCallbackInfo<v8::Value>& args, bool testing) {
  auto* isolate = args.GetIsolate();
  const auto context = isolate->GetCurrentContext();
  std::vector<Pin> pins;
  std::vector<Job> jobs;
  Threads threads; // Declared last: all threads join before raw buffers are released.
  size_t spanBytes = 0, backingBytes = 0;
  try {
    if (args.Length() != (testing ? 4 : 2) || !args[1]->IsInt32()) throw Invalid("Require jobs and an integer thread count");
    const int count = args[1].As<v8::Int32>()->Value();
    if (count < 1 || count > kMaxThreads) throw Invalid("Require one to four threads");
    const auto input = arrayValue(args[0]);
    const uint32_t jobCount = input->Length();
    if (jobCount < 1 || jobCount > kMaxJobs) throw Invalid("Require one to eight jobs");
    int failAfter = -1, failJob = -1;
    if (testing) {
      if (!args[2]->IsInt32() || !args[3]->IsInt32()) throw Invalid("Require integer fault controls");
      failAfter = args[2].As<v8::Int32>()->Value();
      failJob = args[3].As<v8::Int32>()->Value();
      if (failAfter < -1 || failAfter >= count || failJob < -1 || failJob >= static_cast<int>(jobCount)) throw Invalid("Fault controls exceed their bounds");
    }
    jobs.resize(jobCount);
    pins.reserve(jobCount * kMaxSpans);
    std::unordered_set<const v8::BackingStore*> seen;
    for (uint32_t index = 0; index < jobCount; ++index) {
      const auto parts = arrayValue(ownData(context, input, index));
      const uint32_t partCount = parts->Length();
      if (partCount > kMaxSpans) throw Invalid("Too many byte spans");
      size_t jobBytes = 0;
      jobs[index].spans.reserve(partCount);
      for (uint32_t part = 0; part < partCount; ++part) {
        const auto value = ownData(context, parts, part);
        if (value->IsProxy() || !value->IsUint8Array()) throw Invalid("Require Uint8Array byte views");
        const auto view = value.As<v8::Uint8Array>();
        const auto buffer = view->Buffer();
        if (!buffer->IsArrayBuffer() || buffer->WasDetached() || buffer->IsResizableByUserJavaScript()) throw Invalid("Require fixed ordinary non-detached ArrayBuffers");
        const auto store = buffer->GetBackingStore();
        if (!store || store->IsShared() || store->IsResizableByUserJavaScript()) throw Invalid("Require fixed non-shared backing stores");
        const size_t length = view->ByteLength(), offset = view->ByteOffset(), full = store->ByteLength();
        if (offset > full || length > full - offset || length > kJobBytes - jobBytes || length > kBatchBytes - spanBytes) throw Invalid("Byte spans exceed their bounds");
        if (seen.insert(store.get()).second) {
          if (full > kBatchBytes - backingBytes) throw Invalid("Backing stores exceed their bound");
          backingBytes += full;
        }
        const auto* base = static_cast<const uint8_t*>(store->Data());
        if (length && !base) throw Invalid("Byte storage is unavailable");
        const auto* data = length ? base + offset : nullptr;
        pins.push_back({view, buffer, store, offset, length, full, data});
        jobs[index].spans.push_back({data, length});
        jobBytes += length;
        spanBytes += length;
      }
    }
    // Last V8 inspection before any native thread is started.
    for (const auto& pin : pins) {
      const auto buffer = pin.view->Buffer();
      if (!buffer->IsArrayBuffer() || !buffer->StrictEquals(pin.buffer) || buffer->WasDetached() || buffer->IsResizableByUserJavaScript() || pin.view->ByteOffset() != pin.offset || pin.view->ByteLength() != pin.length) throw Invalid("Byte view changed during input inspection");
      const auto store = buffer->GetBackingStore();
      if (!store || store.get() != pin.store.get() || store->IsShared() || store->IsResizableByUserJavaScript() || store->ByteLength() != pin.backingLength) throw Invalid("Backing store changed during input inspection");
      const auto* base = static_cast<const uint8_t*>(store->Data());
      if (pin.length && !base) throw Invalid("Byte storage became unavailable");
      if ((pin.length ? base + pin.offset : nullptr) != pin.data) throw Invalid("Byte pointer changed during input inspection");
    }
    threads.values.reserve(count);
    try {
      for (int index = 0; index < count; ++index) {
        if (index == failAfter) throw std::runtime_error("Injected thread-start failure");
        threads.values.emplace_back(worker, std::ref(jobs), std::ref(threads), failJob);
      }
    } catch (...) {
      threads.failed.store(true);
      threads.join();
      throw;
    }
    threads.join();
    // V8 is used only after every started thread has joined.
    if (threads.failed.load()) throw std::runtime_error("Hash worker failed");
    for (const auto& job : jobs) if (!job.done) throw std::runtime_error("Hash batch is incomplete");
    const auto digests = v8::Array::New(isolate, static_cast<int>(jobs.size()));
    constexpr char digits[] = "0123456789abcdef";
    for (uint32_t index = 0; index < jobs.size(); ++index) {
      char text[CC_SHA256_DIGEST_LENGTH * 2];
      for (size_t byte = 0; byte < jobs[index].digest.size(); ++byte) {
        text[byte * 2] = digits[jobs[index].digest[byte] >> 4];
        text[byte * 2 + 1] = digits[jobs[index].digest[byte] & 15];
      }
      v8::Local<v8::String> value;
      if (!v8::String::NewFromUtf8(isolate, text, v8::NewStringType::kNormal, sizeof(text)).ToLocal(&value)) throw Pending{};
      const auto written = digests->CreateDataProperty(context, index, value);
      if (written.IsNothing()) throw Pending{};
      if (!written.FromJust()) throw Invalid("Cannot construct a complete digest array");
    }
    const auto result = v8::Object::New(isolate);
    property(context, result, "digests", digests);
    stats(context, result, threads, spanBytes, backingBytes);
    args.GetReturnValue().Set(result);
  } catch (const Pending&) {
    threads.failed.store(true);
    threads.join();
  } catch (const std::exception& failure) {
    threads.failed.store(true);
    threads.join();
    v8::Local<v8::String> message;
    if (!v8::String::NewFromUtf8(isolate, failure.what()).ToLocal(&message)) return;
    const auto error = v8::Exception::Error(message);
    try { stats(context, error.As<v8::Object>(), threads, spanBytes, backingBytes); }
    catch (const Pending&) { return; }
    catch (...) { isolate->ThrowException(error); return; }
    isolate->ThrowException(error);
  }
}

void digestJobs(const v8::FunctionCallbackInfo<v8::Value>& args) { run(args, false); }
void digestJobsForTest(const v8::FunctionCallbackInfo<v8::Value>& args) { run(args, true); }
} // namespace

void initialize(v8::Local<v8::Object> exports, v8::Local<v8::Value>,
                v8::Local<v8::Context>, void*) {
  NODE_SET_METHOD(exports, "digestJobs", digestJobs);
  NODE_SET_METHOD(exports, "digestJobsForTest", digestJobsForTest);
}
static_assert(std::is_same_v<decltype(&initialize), node::addon_context_register_func>);
NODE_MODULE_CONTEXT_AWARE(NODE_GYP_MODULE_NAME, initialize)
