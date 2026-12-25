# Working on Wispr Flow Dashboard

This is Piotr's personal, single-user macOS dashboard in `~/personal/wispr-flow-dashboard`. The repository is `pbuchman/wispr-flow-dashboard` on GitHub, branch `main`. Use the personal `pbuchman` account. Follow the Mac's shared Git identity rules before every authenticated command and verify the effective author before committing.

## Keep the scope small

- Write UI copy, tooltips, errors, comments, documentation and tests in English. Preserve the current quiet second-monitor layout unless asked to change it. No screenshots, recordings, telemetry, goals, attention-grabbing animations or external UI assets.
- Bind only to `http://127.0.0.1:48732/` on this Mac. Share the dashboard privately with tailnet devices via Tailscale Serve on HTTPS port 443. Allow only the configured MagicDNS name and loopback with their matching origins. No LAN listener, Funnel, cloud deployment, Home Dev release or automatic Git pulls.
- Keep the repository code-only. Never copy or commit real statistics, logs, screenshots, local identifiers, credentials, database files or cache contents. Use synthetic fixtures. No Wispr authentication or private network API is needed.
- The dashboard owns no database. Read Wispr's files in place. Never update them or change privacy settings. Do not select text, audio, URLs, screenshots or app context. Avoid printing full records or the Insights file.
- Use the Python standard library and browser APIs. Keep checks small. No additional frameworks, build pipeline or CI setup is needed for routine changes.

## Source and behavior

- `dashboard.py` serves an explicit list of assets, `GET /health` and `GET /api/session` and same-origin `POST /api/session/reset`. Session records are triples of start milliseconds, word count and duration milliseconds. The service caps the start at local midnight and returns the weighted WPM, recording duration and optional daily totals.
- The source directory is `~/Library/Application Support/Wispr Flow/`. Open `flow.sqlite` with `mode=ro`. Use `History.timestamp` (UTC), `numWords` and `duration` (seconds). Include completed, positive-length, positive-word desktop entries with status `formatted`. Exclude extension pastes. Filter by start time, so a recording already underway at reset is excluded.
- Session speed is `60000 * sum(words) / sum(durationMs)`. Preserve pauses inside recordings. Exclude idle time between recordings. Never use a rolling minute of cache changes or average per-recording rates.
- Compute **Mac today** (`macToday`) from the same SQLite query as the session, starting at local midnight. Return individual recordings only from the session start. Resetting a session leaves both daily totals unchanged.
- Read `insights-cache.json` only for **Words today** and the optional starting baseline. Match today's local date in `snapshot.heatmap.days`. Use `max(macToday, desktop_words) + mobile_words` for **Words today** and the starting baseline because cache writes may be delayed or grouped. When Insights is unavailable, show `macToday` for **Words today** and leave **Mobile** unavailable.
- `web/index.html`, `web/dashboard.css` and `web/dashboard.js` implement the dashboard and Canvas charts. Persist only the shared start on the Mac. Keep the optional baseline and temporary source marker in service memory. Only **Reset session** on any device and Mac local midnight start a new session for everyone. On the next available daily reading after a Wispr account change or local service restart, discard the old baseline and keep the session start. Poll every two seconds and redraw on data changes or interaction. Freeze the time axis between recordings.
- `test_dashboard.py` checks filtering, reset boundaries, weighted speed and the separate day total using temporary fixtures.

## Routine update procedure

1. Confirm the repository and inspect local changes. Preserve unrelated work. For a requested implementation, edit this checkout. For advice or a review alone, leave the running service unchanged.
2. Run `./manage test` and `git diff --check`. For consequential changes get an independent review of the diff and verify fixes. Keep any new tests focused on changed behavior.
3. For an authorized local update run `./manage update` from the intended checkout. It tests and installs the working tree. Verify `./manage status` and open the page in a separate Chrome tab. Check the visible English labels and live data without screenshots. Use only the test tab for reset and reload checks. Check the private HTTPS address from a second tailnet device when available.
4. Whenever Piotr requests a change to this project, automatically commit the changes for that task and push them to `pbuchman/wispr-flow-dashboard` on `main` after the checks pass. This is standing authorization. Do not ask for separate confirmation unless Piotr's instructions for the task require it. Respect requests to skip a commit or push. Exclude unrelated work and personal data. Before pushing, verify that the destination is `pbuchman/wispr-flow-dashboard` on `main`. Afterward, verify that the remote `main` SHA matches the local commit. Report checks, service state and publication separately.

## Installation and recovery

`./manage install` and `./manage update` use the same local procedure. The signed-in user's job is `gui/$(id -u)/com.pbuchman.wispr-flow-dashboard`. Its plist is in `~/Library/LaunchAgents/`. Runtime files are copied to `~/Library/Application Support/Wispr Dashboard/`. Edit the repository, never the installed copy. Startup occurs at login, with no browser launch or administrator privileges.

If startup fails, inspect `launchctl print "gui/$(id -u)/com.pbuchman.wispr-flow-dashboard"` and `lsof -nP -iTCP:48732 -sTCP:LISTEN`. Never kill an unknown listener. Correct the problem and rerun `./manage update`. To restore a known-good version without touching local changes, export the approved revision with `git archive` into a temporary directory, run its `./manage update`, then verify status. Use `./manage uninstall` only for a requested removal.
