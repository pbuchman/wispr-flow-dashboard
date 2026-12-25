# Sessions and metrics

- **Session words** counts completed dictations started on this Mac since the first dashboard visit, the last **Reset session** on any device or Mac local midnight, whichever came last. All tabs share the same session across reloads and service restarts. If the tab sleeps through midnight, it counts from midnight when it wakes up.
- **Session duration** shows elapsed time in the header, including breaks. **Recording time** adds up the durations of completed recordings in the session.
- **Dictation speed** divides the total words by the combined recording time in minutes. This includes pauses inside recordings. Waiting between recordings leaves the number unchanged.
- **Mac today** counts words in this Mac's local history since local midnight, using the same recording filters as the session. It works even when Wispr Insights is unavailable. Deleting local recordings can reduce this count.
- **Words today** adds **Desktop** and **Mobile**. The dashboard uses the higher of **Mac today** and the desktop count in Wispr Insights (`insights-cache.json`) as **Desktop**. This includes new local words while Insights catches up and avoids counting synced words twice. If Insights is unavailable, **Words today** shows **Mac today** and **Mobile** shows a dash.

Resetting the session leaves both daily counts alone. A dictation that starts before a reset and finishes afterwards still counts towards **Mac today**. The new session excludes it.

The dashboard counts formatted desktop recordings with a positive duration and word count. It excludes extension pastes. The session covers all eligible dictations on this Mac, including those outside coding tools.

## Reading the charts

The page checks for updates every two seconds while active. It draws a step for each completed recording. **Recordings** shows word counts with bar widths proportional to recording lengths. **Speed** shows each recording's words per minute and the weighted session average. Hover or tap for details. The time range ends at the last recording, so the chart stays still between dictations.

**From zero** shows the session count. If the daily total was 800 when the session began, **From 800** adds those 800 words to the session count. That starting value stays fixed even if the mobile total changes. After a Wispr account change or a restart of the local service, the next available daily reading discards the old baseline. The session start stays the same.

[Back to Wispr Flow Dashboard](../README.md)
