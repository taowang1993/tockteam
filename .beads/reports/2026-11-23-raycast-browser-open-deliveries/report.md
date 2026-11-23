# Browser Delivery for Current and Legacy Open Actions

The normal installed TockLauncher at `39ccba43` opened two test pages in the default Mac browser. The local receiver served both requests with HTTP 200 in the expected order. The run stopped while waiting for the legacy callback to appear in the launcher. [Receiver and app observations](evidence/native.json)

| Extension control | Browser delivery | Callback observation |
| --- | --- | --- |
| `Action.Open` | The receiver served the current action’s exact path. | The extension displayed the original target after the open. |
| `OpenAction` | The receiver served the legacy action’s exact path. | The runner timed out after ten seconds waiting for the expected callback order. |
| `Detail.Metadata.Link` | The run stopped before the click. | This link exposes its destination without an extension callback. |

The legacy control was visible and the click completed. The test observed callback state through visible Detail metadata. It did not capture the worker’s callback independently, so the timeout leaves its execution unresolved. The two observed deliveries advance clauses 41 and 85. The Detail link and broader native acceptance remain open. [Route sequence](evidence/route-phases.json)

After the timeout, the supervisor stopped the test app and host. Their process groups retired. The receiver and testing connection closed, and the temporary app and profile were removed. The app did not reach its normal Quit step. An initial invocation stopped at the terminal-input check before launch. [Cleanup](evidence/staging.json) · [Terminal result](evidence/terminal.json)
