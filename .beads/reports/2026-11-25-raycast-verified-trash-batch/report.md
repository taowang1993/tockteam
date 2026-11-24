# Three-File Trash and Recovery

At 05:06 Shanghai time on November 25, the signed launcher opened “Finish Recovered Trash Batch”. The extension sent all three test paths in one public SDK call. macOS acknowledged the call, and all three original paths were empty. The current and legacy actions had previously moved one file each. [Native result](evidence/native-result.json) · [SDK acknowledgement](evidence/acknowledgement.json)

At 05:07 the background recovery returned all three named files from Trash. A second read at each original path matched its device, inode, birth time, owner, permissions, byte length and SHA-256 digest. Finder’s Put Back and Reveal remain unverified. [Recovery](evidence/background-return.json) · [File identities and digests](evidence/checked-originals.json)

After recording the SDK acknowledgement, the recorder tried to append a flag to an immutable result and exited with status 1. It never reached its normal-quit step. The supervisor stopped the app and verified removal of the temporary copy and profile. The repaired recorder constructs a new result. The original case reproduces the error. Four checks pass against the corrected recorder and its generated version. [Original run](evidence/run.json) · [Recorder regression](evidence/recorder-regression.json)
