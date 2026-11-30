# Signed Date Phrases and Presets

The exact signed `ed10e7fb` renderer and packaged first-party worker passed in headless Chromium. In **Date and Time**, `tomorow at 10am` showed **No Matching Dates**, and Return produced no callback. Correcting it to `tomorrow at 10am` displayed a **10:00 AM** suggestion. Return delivered that exact time to the worker and restored focus to the inline action.

The expanded run verified eight typed expressions, including `in3days`, `next friday`, `25dec`, `in1h and10min`, and `8am`. The invalid hour and out-of-range date each showed no matches. The date-only form offered **No Date**, **Today**, **Tomorrow**, and **Yesterday**. The timed action offered those choices plus **Now**.

The worker recorded a full-day Form date, one timed Action date, and a null callback from **No Date** in each control. Both Chromium processes and their first-party workers were retired with their private test profiles. The browser used a fixed clock in Asia/Shanghai and a simulated preload connection. Physical iPad keyboard and native macOS calendar acceptance remain pending. [Observations](observations.json) · [Run Evidence](proof.json)
