# Form Choices in the Signed Extension Runtime

All nine picker checks passed on signed build `0a3fbf12`. They ran the existing public Form tests through the release-source installer and manager using the app’s packaged Node, SDK and worker. All 11 extension processes and all nine temporary fixture directories were retired. [Test results](evidence/tests.tap)

An extension that rendered its choices through another React component submitted French on the first form frame. When a component added its choices later, the same form first submitted an empty string, then French. Reordering the options preserved an English edit, and Reset returned to French. Implicit selection made zero change callbacks. Saved English and empty-string choices both survived a cold restart. [Observations and scope](proof.json)

The original October regression and its fix are recorded at `652eeabc`. Raycast’s pinned SDK specifies a string for Dropdown, an array for TagPicker and precedence for a controlled value. Tinycast’s Form uses an empty fallback. Choosing the first rendered option here is established TockLauncher behavior. Physical keyboard and spoken VoiceOver feedback still need a person.
