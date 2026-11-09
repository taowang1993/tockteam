#define NAPI_VERSION 8
#include "bundle-proof.h"
#include <sys/attr.h>
#include <sys/vnode.h>
#include <dirent.h>
#include <cstring>
#include <limits>

namespace TockTeamSavedMenuBundle {
namespace {
struct DirectoryEntry {
  std::string name;
  struct stat revision;
};

void addEntry(std::vector<DirectoryEntry>& entries, size_t budget, std::string name, const struct stat& revision) {
  require(entries.size() < budget, "Extension folder exceeds its directory-entry bound");
  require(!name.empty() && name != "." && name != ".." && name.find('/') == std::string::npos
    && name.find('\0') == std::string::npos && name.size() <= 255, "Invalid extension file name");
  require(revision.st_size >= 0, "Invalid entry size");
  entries.push_back({std::move(name), revision});
}

void relativeEntries(DIR* stream, int fd, size_t budget, std::vector<DirectoryEntry>& entries) {
  for (;;) {
    errno = 0;
    const auto* entry = readdir(stream);
    if (!entry) {
      require(errno == 0, "Could not enumerate extension directory");
      return;
    }
    const std::string name(entry->d_name, entry->d_namlen);
    if (name == "." || name == "..") continue;
    require(entries.size() < budget, "Extension folder exceeds its directory-entry bound");
    struct stat revision;
    require(fstatat(fd, name.c_str(), &revision, AT_SYMLINK_NOFOLLOW) == 0, "Extension directory entry changed");
    addEntry(entries, budget, name, revision);
  }
}

template <typename T>
T attrField(const unsigned char*& cursor, const unsigned char* end) {
  require(static_cast<size_t>(end - cursor) >= sizeof(T), "Invalid directory attributes");
  T value;
  std::memcpy(&value, cursor, sizeof(T));
  cursor += sizeof(T);
  return value;
}

bool bulkEntries(int fd, size_t budget, std::vector<DirectoryEntry>& entries) {
  constexpr auto names = ATTR_CMN_RETURNED_ATTRS | ATTR_CMN_NAME | ATTR_CMN_OBJTYPE;
  constexpr auto identity = ATTR_CMN_DEVID | ATTR_CMN_MODTIME | ATTR_CMN_CHGTIME | ATTR_CMN_ACCESSMASK | ATTR_CMN_FILEID;
  struct attrlist request{};
  request.bitmapcount = ATTR_BIT_MAP_COUNT;
  request.commonattr = names | identity | ATTR_CMN_ERROR;
  request.fileattr = ATTR_FILE_DATALENGTH;
  alignas(8) std::array<unsigned char, 64 * 1024> data;
  for (;;) {
    const int count = getattrlistbulk(fd, &request, data.data(), data.size(), 0);
    if (count < 0) {
      if (errno == ENOTSUP || errno == ENOSYS) return false;
      if (errno == EINTR) continue;
      throw std::runtime_error("Could not read extension directory attributes");
    }
    if (count == 0) return true;
    const auto* row = data.data();
    const auto* bufferEnd = data.data() + data.size();
    for (int index = 0; index < count; ++index) {
      require(entries.size() < budget, "Extension folder exceeds its directory-entry bound");
      auto* cursor = row;
      const auto length = attrField<uint32_t>(cursor, bufferEnd);
      require(length >= sizeof(length) && length <= static_cast<size_t>(bufferEnd - row), "Invalid attribute record size");
      const auto* end = row + length;
      row = end;
      const auto supplied = attrField<attribute_set_t>(cursor, end);
      require(!(supplied.commonattr & ATTR_CMN_ERROR), "Extension directory entry changed");
      if ((supplied.commonattr & names) != names) return false;
      require(!(supplied.commonattr & ~(names | identity)) && !supplied.volattr && !supplied.dirattr && !supplied.forkattr,
        "Unexpected directory attributes");
      const auto* ref = cursor;
      const auto name = attrField<attrreference_t>(cursor, end);
      require(name.attr_dataoffset >= 0 && name.attr_dataoffset <= end - ref, "Invalid attribute name offset");
      const auto* chars = ref + name.attr_dataoffset;
      require(name.attr_length > 1 && name.attr_length <= static_cast<size_t>(end - chars)
        && chars[name.attr_length - 1] == 0 && !std::memchr(chars, 0, name.attr_length - 1), "Invalid attribute name");
      const std::string leaf(reinterpret_cast<const char*>(chars), name.attr_length - 1);
      require(leaf != "." && leaf != ".." && leaf.find('/') == std::string::npos && leaf.size() <= 255, "Invalid directory name");
      struct stat revision{};
      if (supplied.commonattr & ATTR_CMN_DEVID) revision.st_dev = attrField<dev_t>(cursor, end);
      const auto type = attrField<fsobj_type_t>(cursor, end);
      if (type != VREG) {
        require(chars >= cursor, "Overlapping attribute name");
        require(fstatat(fd, leaf.c_str(), &revision, AT_SYMLINK_NOFOLLOW) == 0, "Extension directory entry changed");
      } else {
        if ((supplied.commonattr & identity) != identity || supplied.fileattr != ATTR_FILE_DATALENGTH) return false;
        revision.st_mtimespec = attrField<timespec>(cursor, end);
        revision.st_ctimespec = attrField<timespec>(cursor, end);
        const auto mode = attrField<uint32_t>(cursor, end);
        require(mode <= 0xffff && ((mode & S_IFMT) == 0 || S_ISREG(mode)), "Invalid directory attribute mode");
        revision.st_mode = static_cast<mode_t>(mode | S_IFREG);
        revision.st_ino = attrField<uint64_t>(cursor, end);
        revision.st_size = attrField<off_t>(cursor, end);
        require(chars >= cursor, "Overlapping attribute name");
      }
      addEntry(entries, budget, leaf, revision);
    }
  }
}

int64_t nanoseconds(const timespec& time) {
  const auto value = static_cast<__int128>(time.tv_sec) * 1000000000 + time.tv_nsec;
  require(value >= std::numeric_limits<int64_t>::min() && value <= std::numeric_limits<int64_t>::max(), "Timestamp outside native revision range");
  return static_cast<int64_t>(value);
}

napi_value entryRows(napi_env env, const std::vector<DirectoryEntry>& entries) {
  napi_value result;
  check(napi_create_array_with_length(env, entries.size(), &result));
  for (uint32_t index = 0; index < entries.size(); ++index) {
    const auto& entry = entries[index];
    const auto& s = entry.revision;
    napi_value row, values[7];
    check(napi_create_array_with_length(env, 7, &row));
    check(napi_create_string_utf8(env, entry.name.data(), entry.name.size(), &values[0]));
    if (std::any_of(entry.name.begin(), entry.name.end(), [](unsigned char ch) { return ch > 127; })) {
      char decoded[256];
      size_t size;
      check(napi_get_value_string_utf8(env, values[0], decoded, sizeof(decoded), &size));
      require(size == entry.name.size() && std::memcmp(decoded, entry.name.data(), size) == 0, "Invalid UTF-8 file name");
    }
    check(napi_create_bigint_int64(env, s.st_dev, &values[1]));
    check(napi_create_bigint_uint64(env, s.st_ino, &values[2]));
    check(napi_create_bigint_uint64(env, s.st_mode, &values[3]));
    check(napi_create_bigint_uint64(env, s.st_size, &values[4]));
    check(napi_create_bigint_int64(env, nanoseconds(s.st_mtimespec), &values[5]));
    check(napi_create_bigint_int64(env, nanoseconds(s.st_ctimespec), &values[6]));
    for (uint32_t part = 0; part < 7; ++part) check(napi_set_element(env, row, part, values[part]));
    check(napi_set_element(env, result, index, row));
  }
  return result;
}

int bulkMode;
napi_value enumerate(napi_env env, napi_callback_info info) {
  try {
    napi_value args[4];
    size_t argc = 4;
    void* data = nullptr;
    check(napi_get_cb_info(env, info, &argc, args, nullptr, &data));
    require(argc == 3, "Require a directory and bounded revision");
    const auto path = stringValue(env, args[0], 1023);
    require(path.front() == '/' && path.find('\0') == std::string::npos, "Require an absolute directory path");
    require(arrayLength(env, args[1], 6) == 6, "Require a directory revision");
    const auto field = [&](uint32_t i) { return element(env, args[1], i); };
    const auto dev = signedInteger(env, field(0));
    const auto ino = unsignedInteger(env, field(1)), mode = unsignedInteger(env, field(2)), size = unsignedInteger(env, field(3));
    const auto mtime = signedInteger(env, field(4)), ctime = signedInteger(env, field(5));
    const double limit = number(env, args[2]);
    require(limit >= 0 && limit <= 1152 && limit == static_cast<size_t>(limit), "Invalid directory-entry budget");
    const auto matches = [&](const struct stat& s) {
      return S_ISDIR(s.st_mode) && s.st_dev == dev && s.st_ino == ino && s.st_mode == mode
        && s.st_size >= 0 && static_cast<uint64_t>(s.st_size) == size
        && sameTime(s.st_mtimespec, mtime) && sameTime(s.st_ctimespec, ctime);
    };
    Descriptor input{open(path.c_str(), O_RDONLY | O_CLOEXEC | O_NOFOLLOW | O_DIRECTORY | O_NONBLOCK)};
    struct stat revision;
    require(input.fd >= 0 && fstat(input.fd, &revision) == 0 && matches(revision), "Extension directory changed before enumeration");
    std::vector<DirectoryEntry> entries;
    std::unique_ptr<DIR, decltype(&closedir)> stream(nullptr, closedir);
    const int fd = input.fd;
    bool supported = true;
    if (data == &bulkMode) {
      supported = bulkEntries(fd, static_cast<size_t>(limit), entries);
    } else {
      stream.reset(fdopendir(fd));
      require(static_cast<bool>(stream), "Could not open extension directory stream");
      input.fd = -1;
      relativeEntries(stream.get(), fd, static_cast<size_t>(limit), entries);
    }
    require(fstat(fd, &revision) == 0 && matches(revision) && lstat(path.c_str(), &revision) == 0 && matches(revision),
      "Extension directory changed during enumeration");
    if (stream) require(closedir(stream.release()) == 0, "Checked directory close failed");
    else input.finish();
    if (supported) return entryRows(env, entries);
    napi_value unavailable;
    check(napi_get_undefined(env, &unavailable));
    return unavailable;
  } catch (const std::exception& error) {
    bool pending = false;
    napi_is_exception_pending(env, &pending);
    if (!pending) napi_throw_error(env, nullptr, error.what());
    return nullptr;
  }
}
}

bool installDirectoryProbe(napi_env env, napi_value exports) {
  napi_value relative, bulk;
  return napi_create_function(env, "readDirectoryRelative", NAPI_AUTO_LENGTH, enumerate, nullptr, &relative) == napi_ok
    && napi_set_named_property(env, exports, "readDirectoryRelative", relative) == napi_ok
    && napi_create_function(env, "readDirectoryBulk", NAPI_AUTO_LENGTH, enumerate, &bulkMode, &bulk) == napi_ok
    && napi_set_named_property(env, exports, "readDirectoryBulk", bulk) == napi_ok;
}
}

NAPI_MODULE_INIT() {
  if (TockTeamSavedMenuBundle::install(env, exports) && TockTeamSavedMenuBundle::installDirectoryProbe(env, exports)) return exports;
  napi_throw_error(env, nullptr, "Unable to install the private directory probe");
  return nullptr;
}
