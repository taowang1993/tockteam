#import <AppKit/AppKit.h>
#include <dispatch/dispatch.h>
#include <node_api.h>
#include <cstdint>
#include <cstring>
#include <memory>
#include <string>
#include <utility>
#include <vector>

namespace {
constexpr uint32_t OpenFiles = 1, OpenDirectories = 2, ShowHidden = 4, AllowMultiple = 8;
constexpr size_t MaxPaths = 64, MaxPathBytes = 4096, MaxSelectionBytes = 16384;
constexpr unsigned MaxDismissRetries = 3;
constexpr const char *Unavailable = "File selection is unavailable";

struct Selection {
  bool valid = true;
  bool canceled = true;
  std::vector<std::string> paths;
};

struct Sheet;
using SheetRef = std::shared_ptr<Sheet>;
struct Sheet {
  napi_env env;
  napi_threadsafe_function delivery = nullptr;
  SheetRef *cleanup = nullptr;
  __strong NSOpenPanel *panel = nil;
  bool cancelRequested = false;
  bool completing = false;
  bool startFailed = false;
};

napi_value fail(napi_env env, const char *message = Unavailable) {
  napi_throw_error(env, nullptr, message);
  return nullptr;
}

NSWindow *parentFor(napi_env env, napi_value handle) {
  uintptr_t address = 0;
  bool buffer = false;
  void *data = nullptr;
  size_t length = 0;
  if (napi_is_buffer(env, handle, &buffer) != napi_ok || !buffer
      || napi_get_buffer_info(env, handle, &data, &length) != napi_ok || length != sizeof(address)) return nil;
  std::memcpy(&address, data, sizeof(address));
  if (!address) return nil;
  // Compare against AppKit's live objects. Never dereference a pointer read from a Buffer.
  for (NSWindow *window in NSApp.windows) {
    if (reinterpret_cast<uintptr_t>((__bridge void *)window.contentView) == address) return window;
  }
  return nil;
}

bool readPaths(NSOpenPanel *panel, std::vector<std::string> &paths) {
  NSArray<NSURL *> *urls = panel.URLs;
  if (urls.count > MaxPaths) return false;
  size_t total = 0;
  for (NSURL *url in urls) {
    if (!url.isFileURL) return false;
    NSData *bytes = [url.path dataUsingEncoding:NSUTF8StringEncoding allowLossyConversion:NO];
    if (!bytes.length || bytes.length > MaxPathBytes || total + bytes.length > MaxSelectionBytes) return false;
    auto path = static_cast<const char *>(bytes.bytes);
    if (path[0] != '/' || std::memchr(path, '\0', bytes.length)) return false;
    total += bytes.length;
    paths.emplace_back(path, bytes.length);
  }
  return true;
}

napi_value selectionValue(napi_env env, const Selection &selection) {
  if (!selection.valid) return nullptr;
  napi_value result, canceled, paths;
  if (napi_create_object(env, &result) != napi_ok || napi_get_boolean(env, selection.canceled, &canceled) != napi_ok
      || napi_create_array_with_length(env, selection.paths.size(), &paths) != napi_ok) return nullptr;
  for (uint32_t i = 0; i < selection.paths.size(); ++i) {
    const auto &path = selection.paths[i];
    napi_value entry;
    if (napi_create_string_utf8(env, path.data(), path.size(), &entry) != napi_ok
        || napi_set_element(env, paths, i, entry) != napi_ok) return nullptr;
  }
  if (napi_set_named_property(env, result, "canceled", canceled) != napi_ok
      || napi_set_named_property(env, result, "filePaths", paths) != napi_ok) return nullptr;
  return result;
}

void deliver(napi_env env, napi_value callback, void *, void *data) {
  std::unique_ptr<Selection> selection(static_cast<Selection *>(data));
  if (!env || !callback) return;
  napi_value undefined;
  if (napi_get_undefined(env, &undefined) != napi_ok) return;
  napi_value result = selectionValue(env, *selection);
  napi_value argument = result ? result : undefined;
  napi_call_function(env, undefined, callback, 1, &argument, nullptr);
}

void cleanupSheet(void *data) {
  std::unique_ptr<SheetRef> registration(static_cast<SheetRef *>(data));
  const auto &sheet = *registration;
  sheet->cleanup = nullptr;
  if (auto dispatch = std::exchange(sheet->delivery, nullptr)) napi_release_threadsafe_function(dispatch, napi_tsfn_abort);
  NSOpenPanel *panel = sheet->panel;
  sheet->panel = nil;
  @try { [panel cancel:nil]; [panel orderOut:nil]; }
  @catch (NSException *) { /* The environment is shutting down. */ }
}

void finish(const SheetRef &sheet, std::unique_ptr<Selection> selection) {
  sheet->panel = nil;
  if (sheet->cleanup && napi_remove_env_cleanup_hook(sheet->env, cleanupSheet, sheet->cleanup) == napi_ok)
    delete std::exchange(sheet->cleanup, nullptr);
  auto dispatch = std::exchange(sheet->delivery, nullptr);
  if (!dispatch) return;
  const auto status = napi_call_threadsafe_function(dispatch, selection.get(), napi_tsfn_nonblocking);
  if (status == napi_ok) selection.release();
  if (status != napi_closing) napi_release_threadsafe_function(dispatch, napi_tsfn_release);
}

void complete(const SheetRef &sheet, NSModalResponse response, unsigned retry = 0) {
  NSOpenPanel *panel = sheet->panel;
  if (!panel || sheet->completing) return;
  sheet->completing = true;
  bool hidden = false;
  @try {
    // AppKit can run completion while the sheet is still on screen.
    if (panel.isVisible) [panel orderOut:nil];
    hidden = !panel.isVisible;
  } @catch (NSException *) { /* A later turn can recheck the original panel. */ }
  if (!hidden) {
    sheet->completing = false;
    // Do not release the window's slot while dismissal remains uncertain.
    if (retry < MaxDismissRetries) {
      dispatch_after(dispatch_time(DISPATCH_TIME_NOW, 30 * NSEC_PER_MSEC), dispatch_get_main_queue(), ^{
        complete(sheet, response, retry + 1);
      });
    }
    return;
  }
  auto selection = std::make_unique<Selection>();
  selection->valid = !sheet->startFailed;
  selection->canceled = sheet->cancelRequested || response != NSModalResponseOK;
  if (selection->valid && !selection->canceled) {
    @try { selection->valid = readPaths(panel, selection->paths); }
    @catch (NSException *) { selection->valid = false; }
  }
  finish(sheet, std::move(selection));
}

bool requestCancel(Sheet &sheet) {
  NSOpenPanel *panel = sheet.panel;
  if (!panel || sheet.cancelRequested) return true;
  sheet.cancelRequested = true;
  @try { [panel cancel:nil]; }
  @catch (NSException *) { return false; }
  return true;
}

napi_value cancel(napi_env env, napi_callback_info info) {
  @autoreleasepool {
    void *data = nullptr;
    if (!NSThread.isMainThread || napi_get_cb_info(env, info, nullptr, nullptr, nullptr, &data) != napi_ok || !data)
      return fail(env);
    const auto sheet = *static_cast<SheetRef *>(data);
    if (!requestCancel(*sheet)) return fail(env, "The file dialog could not be dismissed");
    napi_value result;
    return napi_get_undefined(env, &result) == napi_ok ? result : nullptr;
  }
}

napi_value beginOpenPanel(napi_env env, napi_callback_info info) {
  @autoreleasepool { @try {
    if (!NSThread.isMainThread || !NSApp) return fail(env);
    size_t argc = 3;
    napi_value args[3], name, dismiss;
    napi_valuetype callback;
    double value = 0;
    if (napi_get_cb_info(env, info, &argc, args, nullptr, nullptr) != napi_ok || argc != 3
        || napi_typeof(env, args[2], &callback) != napi_ok || callback != napi_function
        || napi_get_value_double(env, args[1], &value) != napi_ok || !(value >= 1 && value <= 15)) return fail(env);
    auto flags = static_cast<uint32_t>(value);
    if (flags != value || !(flags & (OpenFiles | OpenDirectories))) return fail(env);
    NSWindow *parent = parentFor(env, args[0]);
    if (!parent || parent.sheets.count) return fail(env);
    NSOpenPanel *panel = [NSOpenPanel openPanel];
    if (!panel) return fail(env);
    panel.canChooseFiles = (flags & OpenFiles) != 0;
    panel.canChooseDirectories = (flags & OpenDirectories) != 0;
    panel.showsHiddenFiles = (flags & ShowHidden) != 0;
    panel.allowsMultipleSelection = (flags & AllowMultiple) != 0;
    panel.title = panel.canChooseFiles ? (panel.canChooseDirectories ? @"Choose Files or Folders" : @"Choose Files") : @"Choose Folders";

    const auto sheet = std::make_shared<Sheet>();
    sheet->env = env;
    auto cancelOwner = std::make_unique<SheetRef>(sheet);
    auto cleanupOwner = std::make_unique<SheetRef>(sheet);
    if (napi_create_function(env, "cancelOpenPanel", NAPI_AUTO_LENGTH, cancel, cancelOwner.get(), &dismiss) != napi_ok
        || napi_add_finalizer(env, dismiss, cancelOwner.get(), [](napi_env, void *data, void *) {
             delete static_cast<SheetRef *>(data);
           }, nullptr, nullptr) != napi_ok) return fail(env);
    cancelOwner.release();
    if (napi_create_string_utf8(env, "TockTeam Form File Picker", NAPI_AUTO_LENGTH, &name) != napi_ok
        || napi_create_threadsafe_function(env, args[2], nullptr, name, 1, 1, nullptr, nullptr, nullptr, deliver, &sheet->delivery) != napi_ok)
      return fail(env);
    if (napi_unref_threadsafe_function(env, sheet->delivery) != napi_ok
        || napi_add_env_cleanup_hook(env, cleanupSheet, cleanupOwner.get()) != napi_ok) {
      napi_release_threadsafe_function(std::exchange(sheet->delivery, nullptr), napi_tsfn_abort);
      return fail(env);
    }
    sheet->cleanup = cleanupOwner.release();
    sheet->panel = panel;
    @try {
      [panel beginSheetModalForWindow:parent completionHandler:^(NSModalResponse response) {
        dispatch_async(dispatch_get_main_queue(), ^{ complete(sheet, response); });
      }];
    } @catch (NSException *) {
      sheet->startFailed = true;
      requestCancel(*sheet);
      // If AppKit partially opened a sheet, hold the slot for its actual completion.
      @try {
        if (sheet->panel && !panel.isVisible && !panel.sheetParent && ![parent.sheets containsObject:panel])
          complete(sheet, NSModalResponseCancel);
      } @catch (NSException *) { /* The environment still owns cleanup. */ }
    }
    return dismiss;
  } @catch (NSException *) { return fail(env); } }
}
}

NAPI_MODULE_INIT() {
  napi_value version, begin;
  if (napi_create_uint32(env, 1, &version) != napi_ok
      || napi_set_named_property(env, exports, "abiVersion", version) != napi_ok
      || napi_create_function(env, "beginOpenPanel", NAPI_AUTO_LENGTH, beginOpenPanel, nullptr, &begin) != napi_ok
      || napi_set_named_property(env, exports, "beginOpenPanel", begin) != napi_ok) return fail(env);
  return exports;
}
