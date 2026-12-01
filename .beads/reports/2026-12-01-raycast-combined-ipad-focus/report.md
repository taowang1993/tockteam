# Combined iPad Date and Confirmation Focus Check

The current signed DD11 setup combines the remaining date keyboard and confirmation focus checks in one iPad visit. Earlier date selections, saved confirmation replay and the accepted VoiceOver result carry forward. The test uses a private profile with its confirmation answer unset. [Operator Guide](guide.md)

The recorder saw two reproducible failures in test. The first version lacked a confirmation witness. The second missed return focus when the close event arrived before the keyboard event. Both delivery orders now pass as part of 26 focused checks. [Focused Results](evidence/focused-checks.tap)

The staged copy passed strict ad hoc signature verification, 17,846 protected-file checks and the launch refusal checks. All staging processes retired. Two superseded copies and their profiles were removed. The current copy is closed. Physical input, native Calendar and confirmation focus still need the live check. [Verification Receipts](proof.json)
