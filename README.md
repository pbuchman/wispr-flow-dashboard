# Wispr Flow Dashboard

A quiet second-monitor display for one Mac. Open [the dashboard](http://127.0.0.1:48732/) in Chrome. The background service starts at macOS login and restarts if it exits. It leaves the browser closed until you choose to open it.

## Install as an app

Open the dashboard in Chrome and choose **Install Wispr Flow Dashboard** from the address bar or browser menu. On iPhone or iPad, open the private Tailscale HTTPS address in Safari and choose **Share → Add to Home Screen**. Enable **Open as Web App** if offered.

Once the first online visit finishes caching the interface, the app can open offline. The service worker saves only static files. An open page keeps its last readings marked **Offline** until the Mac responds again. A fresh offline launch has no live readings. Close all dashboard windows and tabs and reopen online to activate a pending offline update.

## Everyday use

- **Session words** counts completed dictations started on this Mac since the first dashboard visit, the last **Reset session** on any device or Mac local midnight, whichever came last. All tabs share the same session across reloads and service restarts. If the tab sleeps through midnight, it counts from midnight when it wakes up.
- **Dictation speed** divides the total words by the combined recording time in minutes. This includes pauses inside recordings. Waiting between recordings leaves the number unchanged.
- **Mac today** counts words in this Mac's local history since local midnight, using the same recording filters as the session. It works even when Wispr Insights is unavailable. Deleting local recordings can reduce this count.
- **Words today** adds **Desktop** and **Mobile** from the account's Wispr Insights file, `insights-cache.json`. Desktop can include other computers. Words from this Mac contribute to Desktop, so the dashboard never adds the local count again. The footer shows when Wispr saved the file. Updates from other devices can arrive later.

Resetting the session leaves both daily counts alone.

The page checks for updates every two seconds while active. It draws a step for each completed recording. **Recordings** shows word counts with bar widths proportional to recording lengths. **Speed** shows each recording's words per minute and the weighted session average. Hover or tap for details. The time range ends at the last recording, so the chart stays still between dictations.

**From zero** shows the session count. The other baseline adds the initial daily total to Mac session words. It stays fixed even if the mobile total changes. After a Wispr account change or a restart of the local service, the next available daily reading discards the old baseline. The session start stays the same.

## Install and update

Use the signed-in macOS account that runs Wispr Flow. Python 3.13 from Homebrew is preferred. The launcher can also use its current Python 3 interpreter (3.9 or newer). No Python packages, build step or cloud account are required. Node is optional for JavaScript syntax checking.

Run these commands from the project directory.

```sh
./manage install
./manage open
```

After editing the checkout, run **`./manage update`**. It checks the code, copies the runtime files, reloads the LaunchAgent and checks the local health endpoint. It uses the current working tree, including uncommitted changes. It never pulls from GitHub. Reload the page to use the updated UI.

| Command | Purpose |
| --- | --- |
| `./manage test` | Run the small synthetic test suite and optional JS syntax check |
| `./manage status` | Check the loaded job and local HTTP response |
| `./manage open` | Open the dashboard in Google Chrome |
| `./manage uninstall` | Stop the job and remove its plist and installed code. Keep the checkout and Wispr data |

## Private access on other devices

Open the HTTPS address shown by Tailscale Serve while connected to the tailnet. The Mac must be awake with the user signed in and Tailscale running. A reset applies to every device on its next refresh. Both daily counters follow the Mac’s local date.

For initial setup or a MagicDNS name change, verify the tailnet policy permits access to this Mac on TCP 443 and the port is available. Save the Mac’s exact MagicDNS name outside Git, then install and share the service. HTTPS certificate issuance publishes the DNS name in certificate transparency logs.

```sh
ts=/Applications/Tailscale.app/Contents/MacOS/Tailscale
config="$HOME/.config/wispr-flow-dashboard"
mkdir -p "$config"
"$ts" status --json | python3 -c 'import json, sys; print(json.load(sys.stdin)["Self"]["DNSName"].rstrip("."))' > "$config/serve-host"
./manage update
"$ts" serve --bg --https=443 http://127.0.0.1:48732
"$ts" serve status
```

Serve persists across updates. Use the regular update command for code changes. Keep Funnel disabled.

## Local data boundary

The server listens on IPv4 loopback only. Other processes on this Mac can access this local port. Tailscale controls remote access. There is no separate login, telemetry or app database. The Mac stores just the session start in `~/.config/wispr-flow-dashboard/session-start`. The shared chart baseline and source marker stay in service memory. The service reads only recording metadata from Wispr's SQLite history and daily counters from its Insights cache. No transcript or audio is selected. Removing the service leaves Wispr Flow untouched.

If the dashboard is offline, run `./manage status` and `./manage update`. If the service is healthy, check that Wispr Flow is signed in and local history is available. The daily counter can be unavailable independently of recordings. Wispr owns both formats and updates can change them. See [AGENTS.md](AGENTS.md) for maintenance details.
