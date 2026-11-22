# List and Form Dropdown Images

On the signed macOS renderer `49ddfb4d`, the same List row kept focus as its icon changed from blue to red and back to blue. The first-party extension then opened a Form dropdown. Its selected-value icon and the icon beside **Source Choice** changed from amber to green and back to amber while the dropdown stayed open and its search field kept focus. The same command process and session handled both controls.

| Control | Dark | Light | Return to Dark |
| --- | --- | --- | --- |
| List row | [Blue](evidence/screenshots/list-dark-start.png) | [Red](evidence/screenshots/list-light-flip.png) | [Blue](evidence/screenshots/list-dark-return.png) |
| Form dropdown | [Amber](evidence/screenshots/picker-dark-start.png) | [Green](evidence/screenshots/picker-light-flip.png) | [Amber](evidence/screenshots/picker-dark-return.png) |

Choosing **Alternate Choice** after the appearance changes advanced the callback count shown by the extension from 1 to 2. The same extension action had opened the Form. The worker retained its launch appearance throughout. A separate decoder checked all nine sampled pixels directly in the six screenshots. [Command and renderer observations](evidence/result.json), [independent pixel measurements](evidence/pixels.json), [first-party fixture](evidence/fixture/show.js.txt)

Headless Chromium rendered the JavaScript from the signed archive at 1512 × 949 CSS pixels at 2× scale. The harness supplied the launcher’s theme notifications. macOS appearance delivery, a physical keyboard and spoken VoiceOver remain open. [Run settings and package identity](evidence/finalPlan.json), [process cleanup](evidence/watch.json)

The first run completed all three List captures. It stopped when the observation matched both Form option images. The retry identified **Source Choice** explicitly. All 9 observed processes from the first run and all 7 from the retry exited. [Original result](evidence/initialResult.json), [original process cleanup](evidence/initialWatch.json)
