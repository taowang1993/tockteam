# Launcher Calendar Across Time Zones

December 19, 2026 · TockLauncher · `tockteam-qwzg.8.3.6` · Source `3947369c`

**All 5,509,431 combinations of calendar day and time zone agreed with the local JavaScript date constructor.** The check covered 419 zones from January 1, 2000 through December 31, 2035. It detected no new product defects.

## What the Check Covered

- **Local days.** Each day went through the launcher's date reader. For days 1 and 29 and unusual midnights, the check also parsed the date, compared the order of date keys and checked that the day and its first instant represented the same local date.
- **Skipped dates.** Both Pacific/Apia and Pacific/Fakaofo skipped December 30, 2011. The reader rejected that date in both zones. On 506 other occasions the local date existed but began after midnight.
- **Clock changes.** For 5,538 forward changes, a time inside the gap had no corresponding instant. For 5,527 backward changes, the calendar resolved both occurrences of a repeated time in order.
- **Bounds.** All 33,195 samples just before, at and just after these changes retained their exact timestamps through ISO parsing. Equal minimum and maximum bounds accepted the matching instant. Moving either limit one millisecond past it rejected the value.

## Reproduce the Check

Run from the repository root with Node 24. The [result](result.json) records the input file hashes, Node, ICU and time zone data versions. Different time zone data can change the totals.

```sh
.stage/node-runtime/bin/node .beads/reports/2026-12-19-raycast-calendar-zones/check.mjs
```

The [check](check.mjs) changes the time zone only inside the test process. It verifies that each change took effect. The reference and launcher both use Node's time zone data. Sampling the offset at consecutive UTC midnights can miss changes that reverse within a day. An early draft assumed January had the key 1. The launcher uses zero-based month numbers internally. The final check compares key ordering and date equality.

## Remaining Evidence

These checks cover date conversion and parsing. The [signed calendar check](../2026-12-19-raycast-automated-checks/report.md) separately showed the native picker open and close on one Escape. Physical keyboard use and spoken VoiceOver output still need separate confirmation.
