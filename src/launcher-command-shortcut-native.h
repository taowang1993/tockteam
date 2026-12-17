#pragma once
#import <AppKit/AppKit.h>
#include <Carbon/Carbon.h>
#include <node_api.h>
#include <string_view>

namespace TockTeamCommandShortcut {
// Match the fixed virtual keys used by Electron 42 on macOS, independent of
// the current input method. Carbon has no virtual key for F21 through F24.
static int keyCode(std::string_view key) {
  static constexpr struct { std::string_view name; int code; } keys[] = {
    {"A", kVK_ANSI_A}, {"B", kVK_ANSI_B}, {"C", kVK_ANSI_C}, {"D", kVK_ANSI_D},
    {"E", kVK_ANSI_E}, {"F", kVK_ANSI_F}, {"G", kVK_ANSI_G}, {"H", kVK_ANSI_H},
    {"I", kVK_ANSI_I}, {"J", kVK_ANSI_J}, {"K", kVK_ANSI_K}, {"L", kVK_ANSI_L},
    {"M", kVK_ANSI_M}, {"N", kVK_ANSI_N}, {"O", kVK_ANSI_O}, {"P", kVK_ANSI_P},
    {"Q", kVK_ANSI_Q}, {"R", kVK_ANSI_R}, {"S", kVK_ANSI_S}, {"T", kVK_ANSI_T},
    {"U", kVK_ANSI_U}, {"V", kVK_ANSI_V}, {"W", kVK_ANSI_W}, {"X", kVK_ANSI_X},
    {"Y", kVK_ANSI_Y}, {"Z", kVK_ANSI_Z}, {"0", kVK_ANSI_0}, {"1", kVK_ANSI_1},
    {"2", kVK_ANSI_2}, {"3", kVK_ANSI_3}, {"4", kVK_ANSI_4}, {"5", kVK_ANSI_5},
    {"6", kVK_ANSI_6}, {"7", kVK_ANSI_7}, {"8", kVK_ANSI_8}, {"9", kVK_ANSI_9},
    {"-", kVK_ANSI_Minus}, {"=", kVK_ANSI_Equal}, {"[", kVK_ANSI_LeftBracket},
    {"]", kVK_ANSI_RightBracket}, {"\\", kVK_ANSI_Backslash}, {";", kVK_ANSI_Semicolon},
    {"'", kVK_ANSI_Quote}, {",", kVK_ANSI_Comma}, {".", kVK_ANSI_Period},
    {"/", kVK_ANSI_Slash}, {"`", kVK_ANSI_Grave},
    {"Space", kVK_Space}, {"Tab", kVK_Tab}, {"Backspace", kVK_Delete},
    {"Delete", kVK_ForwardDelete}, {"Insert", kVK_Help}, {"Return", kVK_Return},
    {"Up", kVK_UpArrow}, {"Down", kVK_DownArrow}, {"Left", kVK_LeftArrow},
    {"Right", kVK_RightArrow}, {"Home", kVK_Home}, {"End", kVK_End},
    {"PageUp", kVK_PageUp}, {"PageDown", kVK_PageDown}, {"Escape", kVK_Escape},
    {"NumDec", kVK_ANSI_KeypadDecimal}, {"NumAdd", kVK_ANSI_KeypadPlus},
    {"NumSub", kVK_ANSI_KeypadMinus}, {"NumMult", kVK_ANSI_KeypadMultiply},
    {"NumDiv", kVK_ANSI_KeypadDivide}, {"Num0", kVK_ANSI_Keypad0}, {"Num1", kVK_ANSI_Keypad1},
    {"Num2", kVK_ANSI_Keypad2}, {"Num3", kVK_ANSI_Keypad3}, {"Num4", kVK_ANSI_Keypad4},
    {"Num5", kVK_ANSI_Keypad5}, {"Num6", kVK_ANSI_Keypad6}, {"Num7", kVK_ANSI_Keypad7},
    {"Num8", kVK_ANSI_Keypad8}, {"Num9", kVK_ANSI_Keypad9},
    {"F1", kVK_F1}, {"F2", kVK_F2}, {"F3", kVK_F3}, {"F4", kVK_F4}, {"F5", kVK_F5},
    {"F6", kVK_F6}, {"F7", kVK_F7}, {"F8", kVK_F8}, {"F9", kVK_F9}, {"F10", kVK_F10},
    {"F11", kVK_F11}, {"F12", kVK_F12}, {"F13", kVK_F13}, {"F14", kVK_F14}, {"F15", kVK_F15},
    {"F16", kVK_F16}, {"F17", kVK_F17}, {"F18", kVK_F18}, {"F19", kVK_F19}, {"F20", kVK_F20},
  };
  for (const auto &entry : keys) if (entry.name == key) return entry.code;
  return -1;
}

static bool available(std::string_view key) {
  UInt32 flags = 0;
  const auto consume = [&](std::string_view modifier, UInt32 flag) {
    if (key.substr(0, modifier.size()) == modifier) {
      flags |= flag;
      key.remove_prefix(modifier.size());
    }
  };
  consume("Command+", cmdKey);
  consume("Control+", controlKey);
  consume("Alt+", optionKey);
  consume("Shift+", shiftKey);
  const int code = keyCode(key);
  if (code < 0 || (code == kVK_Space && flags == optionKey)) return false;
  if (!(flags & (cmdKey | controlKey | optionKey)) && !(key.size() > 1 && key.front() == 'F')) return false;

  // macOS accepts shared registrations even when another app exclusively
  // owns delivery. Test exclusively and release immediately on this thread.
  // No event handler is installed. Electron remains the sole dispatch owner.
  EventHotKeyRef ref = nullptr;
  const EventHotKeyID id = {0x54434B50, 1}; // TCKP
  if (RegisterEventHotKey(code, flags, id, GetApplicationEventTarget(), kEventHotKeyExclusive, &ref) != noErr || !ref) return false;
  return UnregisterEventHotKey(ref) == noErr;
}

static napi_value probe(napi_env env, napi_callback_info info) {
  if (!NSThread.isMainThread || !NSApp) {
    napi_throw_error(env, nullptr, "Shortcut checks require an existing Desktop application");
    return nullptr;
  }
  char input[65];
  size_t count = 2, length = 0;
  napi_value args[2], result;
  const bool ok = napi_get_cb_info(env, info, &count, args, nullptr, nullptr) == napi_ok && count == 1
    && napi_get_value_string_utf8(env, args[0], nullptr, 0, &length) == napi_ok && length > 0 && length < sizeof(input)
    && napi_get_value_string_utf8(env, args[0], input, sizeof(input), &length) == napi_ok
    && available(std::string_view(input, length));
  return napi_get_boolean(env, ok, &result) == napi_ok ? result : nullptr;
}

static bool install(napi_env env, napi_value exports) {
  napi_value fn;
  return napi_create_function(env, "canRegisterCommandShortcut", NAPI_AUTO_LENGTH, probe, nullptr, &fn) == napi_ok
    && napi_set_named_property(env, exports, "canRegisterCommandShortcut", fn) == napi_ok;
}
}
