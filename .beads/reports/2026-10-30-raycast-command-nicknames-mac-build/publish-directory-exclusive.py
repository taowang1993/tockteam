import ctypes
import json
import os
import sys

if sys.platform != "darwin" or len(sys.argv) != 3:
    raise SystemExit("Requires macOS and source/destination directory paths")
source, destination = map(os.path.abspath, sys.argv[1:])
if os.path.dirname(source) != os.path.dirname(destination):
    raise SystemExit("Require a same-parent directory rename")
stat = os.lstat(source)
if not os.path.isdir(source) or os.path.islink(source) or stat.st_uid != os.getuid():
    raise SystemExit("Require an owned directory source")
libc = ctypes.CDLL("/usr/lib/libSystem.B.dylib", use_errno=True)
rename_exclusive = libc.renamex_np
rename_exclusive.argtypes = (ctypes.c_char_p, ctypes.c_char_p, ctypes.c_uint)
rename_exclusive.restype = ctypes.c_int
RENAME_EXCL = 0x00000004
if rename_exclusive(os.fsencode(source), os.fsencode(destination), RENAME_EXCL) != 0:
    code = ctypes.get_errno()
    raise OSError(code, os.strerror(code), destination)
result = os.lstat(destination)
if (result.st_dev, result.st_ino, result.st_uid) != (stat.st_dev, stat.st_ino, stat.st_uid):
    raise SystemExit("Published directory identity changed")
print(json.dumps({"published": destination, "dev": result.st_dev, "ino": result.st_ino, "uid": result.st_uid, "exclusive": True}))
