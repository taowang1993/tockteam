#include <node_api.h>
#include <mach/mach.h>
#include <sys/sysctl.h>
#include <unistd.h>
#include <cstdint>

namespace {

// Same fresh HOST_VM_INFO estimate as libuv 1.52 Darwin:
// https://github.com/libuv/libuv/blob/v1.52.1/src/unix/darwin.c

bool Check(napi_env env, napi_status status, const char* message) {
  if (status == napi_ok) return true;
  napi_throw_error(env, nullptr, message);
  return false;
}

napi_value ReadMemory(napi_env env, napi_callback_info info) {
  size_t argc = 1;
  napi_value argv[1];
  if (!Check(env, napi_get_cb_info(env, info, &argc, argv, nullptr, nullptr),
             "Unable to read arguments")) return nullptr;
  if (argc != 0) {
    napi_throw_error(env, nullptr, "readMemory accepts no arguments");
    return nullptr;
  }

  const long page_size = sysconf(_SC_PAGESIZE);
  if (page_size != 4096 && page_size != 16384) {
    napi_throw_error(env, nullptr, "Unsupported macOS page size");
    return nullptr;
  }

  vm_statistics_data_t vm_info{};
  mach_msg_type_number_t count = HOST_VM_INFO_COUNT;
  const kern_return_t vm_result = host_statistics(
      mach_host_self(), HOST_VM_INFO,
      reinterpret_cast<host_info_t>(&vm_info), &count);
  if (vm_result != KERN_SUCCESS || count != HOST_VM_INFO_COUNT) {
    napi_throw_error(env, nullptr, "Unable to query host memory statistics");
    return nullptr;
  }

  uint64_t total_memory = 0;
  size_t total_size = sizeof(total_memory);
  if (sysctlbyname("hw.memsize", &total_memory, &total_size, nullptr, 0) != 0 ||
      total_size != sizeof(total_memory)) {
    napi_throw_error(env, nullptr, "Unable to query total memory");
    return nullptr;
  }

  int pressure_level = 0;
  size_t pressure_size = sizeof(pressure_level);
  if (sysctlbyname("kern.memorystatus_vm_pressure_level", &pressure_level,
                   &pressure_size, nullptr, 0) != 0 ||
      pressure_size != sizeof(pressure_level)) {
    napi_throw_error(env, nullptr, "Unable to query memory pressure level");
    return nullptr;
  }

  const uint64_t page = static_cast<uint64_t>(page_size);
  const uint64_t free_memory = static_cast<uint64_t>(vm_info.free_count) * page;
  const uint64_t available_memory =
      (static_cast<uint64_t>(vm_info.free_count) + vm_info.inactive_count +
       vm_info.purgeable_count) * page;
  constexpr uint64_t kMaxSafeInteger = 9007199254740991ULL;
  if (total_memory == 0 || free_memory > available_memory ||
      available_memory > total_memory || total_memory > kMaxSafeInteger ||
      free_memory > kMaxSafeInteger || available_memory > kMaxSafeInteger ||
      pressure_level < 0) {
    napi_throw_error(env, nullptr, "Memory query returned invalid values");
    return nullptr;
  }

  napi_value result;
  if (!Check(env, napi_create_object(env, &result), "Unable to create result")) return nullptr;
  napi_value page_value, free_value, available_value, total_value, pressure_value;
  if (!Check(env, napi_create_double(env, static_cast<double>(page_size), &page_value),
             "Unable to create page size") ||
      !Check(env, napi_create_double(env, static_cast<double>(free_memory), &free_value),
             "Unable to create free memory") ||
      !Check(env, napi_create_double(env, static_cast<double>(available_memory), &available_value),
             "Unable to create available memory") ||
      !Check(env, napi_create_double(env, static_cast<double>(total_memory), &total_value),
             "Unable to create total memory") ||
      !Check(env, napi_create_double(env, static_cast<double>(pressure_level), &pressure_value),
             "Unable to create pressure level")) return nullptr;

  if (!Check(env, napi_set_named_property(env, result, "pageSize", page_value), "Unable to set page size") ||
      !Check(env, napi_set_named_property(env, result, "freeMemory", free_value), "Unable to set free memory") ||
      !Check(env, napi_set_named_property(env, result, "availableMemory", available_value), "Unable to set available memory") ||
      !Check(env, napi_set_named_property(env, result, "totalMemory", total_value), "Unable to set total memory") ||
      !Check(env, napi_set_named_property(env, result, "pressureLevel", pressure_value), "Unable to set pressure level")) return nullptr;
  return result;
}

napi_value Initialize(napi_env env, napi_value exports) {
  napi_property_descriptor property = {"readMemory", nullptr, ReadMemory,
                                       nullptr, nullptr, nullptr,
                                       napi_default, nullptr};
  if (!Check(env, napi_define_properties(env, exports, 1, &property),
             "Unable to export readMemory")) return nullptr;
  return exports;
}

}  // namespace

NAPI_MODULE(user_raycast_proof_mac_memory, Initialize)
