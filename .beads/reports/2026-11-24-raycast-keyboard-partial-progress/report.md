# Independent Keyboard Check Results

The keyboard recorder now watches **Color** and **Tags** at the same time. It records a choice when the result appears in the original command's form. On quit it saves the extension's callbacks, including work completed while another control was still pending. An early quit keeps the full check open. [Instructions for the next visit](keyboard-and-voiceover.md)

The original iPad recording contains one full-day **Form Date** change, zero date submissions and zero Color or Tags callbacks. The earlier reader rejected that file at the missing Color check. The updated reader read the same bytes and returned those counts. Physical keypresses and VoiceOver announcements still need the operator's observation. [Original reader](evidence/previous-reader.json) · [Updated reader](evidence/reviewed-reader.json)

The tests cover Tags before Color, a timeout on a single control, a normal quit while a completed choice is being recorded, and refusal of a status from another session. All 28 related tests passed. TypeScript checked 350 files without diagnostics. The initial test expectation omitted a field in the existing result and the first compiler run found a literal type in the test fixture. Both were corrected. [Test results](evidence/after.tap.gz) · [TypeScript result](evidence/typecheck.json)

The replacement signed copy passed signature, fixture and private-profile checks. It is ready for the iPad and has never opened a window. The two earlier unused copies and their profiles were removed. The signed app, extension and its 15 callback counters use their previous bytes. Changes are confined to how the test host observes and reports the session. [Prepared copy](evidence/prepared-station.json) · [Source changes](evidence/source.json)
