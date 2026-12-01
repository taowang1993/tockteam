# VS Code Recent Projects on Signed 29422c83

The controlled Recent Projects check used the current signed SDK worker and native application metadata helper, and the exact packaged Main lookup callback. Both visits loaded an owned test project from private fixture history.

- The installed first-use guard reproduced **Application lookup is no longer current** with zero native app reads. The project row was still present.
- The ordinary fixture route read one owned app record, loaded **Fixture Project** without the warning, and returned the expected path to the test **Copy Path** callback.
- Closing the simulated owner refused the next lookup before it reached the native helper.

Both workers closed and all four observed processes retired. Their temporary directories were removed. A real editor launch, system clipboard, normal distribution signing and hands-on acceptance remain open. [Exact Result](evidence/result.json)
