# Wispr Flow Dashboard

I start a block of work by tapping **Reset session** on my iPad. Then I turn back to the code on my Mac and start talking to my coding agents.

Coding agents are central to how I work every day. **The biggest change for me has been using my voice to direct them.** With Wispr Flow, I can talk through a diff as I read it, question an assumption and give the agent a specific case to check while it’s fresh in my mind.

Lately, I’ve been dictating several thousand words on a typical workday across my devices. I built this dashboard because I wanted to see what happens inside a single block of work. How quickly am I turning the ideas in my head into clear instructions the agents can act on?

Each step on the chart is a dictation on my Mac, including things I dictate outside my coding tools. I glance over at the iPad to see how the session is going. The pace gives me a feel for how engaged I am. Sometimes a single sentence is enough to change the direction of the work.

## How I direct an agent

Here’s an example of how I’d describe a problem in this dashboard.

> I’m halfway through a dictation when I tap reset. Keep those words out of the new session, but count them in Mac today. Show me a test that covers both.

I check the diff and run the tests to see whether the agent understood what I meant. The [reset tests](test_dashboard.py#L108-L117) check those two rules. The [implementation](dashboard.py#L105-L110) reads the day’s recordings once and uses each recording’s start time to decide whether it belongs in the session.

## Quick start

Use the signed-in macOS account that runs Wispr Flow. Python 3.13 from Homebrew is preferred. The launcher can also use its current Python 3 interpreter (3.9 or newer). No Python packages, build step or cloud account are required. Node is optional for JavaScript syntax checking.

From the project directory, install the login service and open [the dashboard](http://127.0.0.1:48732/) in Chrome.

```sh
./manage install
./manage open
```

The service starts at macOS login and restarts if it exits. You choose when to open the browser.

After editing the checkout, run **`./manage update`**. It checks the code, copies the runtime files, reloads the LaunchAgent and checks the local health endpoint. It uses the current working tree, including uncommitted changes. It never pulls from GitHub. Reload the page to use the updated UI.

| Command | Purpose |
| --- | --- |
| `./manage test` | Run the small synthetic test suite and optional JS syntax check |
| `./manage status` | Check the loaded job and local HTTP response |
| `./manage open` | Open the dashboard in Google Chrome |
| `./manage uninstall` | Stop the job and remove its plist and installed code. Keep the checkout and Wispr data |

## Everyday use

- **Session words** counts completed dictations started on this Mac since the first dashboard visit, the last **Reset session** on any device or Mac local midnight, whichever came last. All tabs share the same session across reloads and service restarts. If the tab sleeps through midnight, it counts from midnight when it wakes up.
- **Dictation speed** divides the total words by the combined recording time in minutes. This includes pauses inside recordings. Waiting between recordings leaves the number unchanged.
- **Mac today** counts words in this Mac's local history since local midnight, using the same recording filters as the session. It works even when Wispr Insights is unavailable. Deleting local recordings can reduce this count.
- **Words today** adds **Desktop** and **Mobile** from the account's Wispr Insights file, `insights-cache.json`. Desktop can include other computers. Words from this Mac contribute to Desktop, so the dashboard never adds the local count again. The footer shows when Wispr saved the file. Updates from other devices can arrive later.

Resetting the session leaves both daily counts alone.

The page checks for updates every two seconds while active. It draws a step for each completed recording. **Recordings** shows word counts with bar widths proportional to recording lengths. **Speed** shows each recording's words per minute and the weighted session average. Hover or tap for details. The time range ends at the last recording, so the chart stays still between dictations.

**From zero** shows the session count. If the daily total was 800 when the session began, **From 800** adds those 800 words to the session count. That starting value stays fixed even if the mobile total changes. After a Wispr account change or a restart of the local service, the next available daily reading discards the old baseline. The session start stays the same.

## How it works

The server uses the Python standard library. The browser draws the charts with Canvas.

```mermaid
flowchart LR
    A[Wispr Flow SQLite] -->|Recording metadata| C[Local Python server]
    B[Wispr Insights cache] -->|Daily totals| C
    C --> D[Browser on Mac]
    C -->|Optional| E[Tailscale Serve]
    E --> F[iPhone or iPad]
```

## Install as an app

Open the dashboard in Chrome and choose **Install Wispr Flow Dashboard** from the address bar or browser menu. On iPhone or iPad, open the private Tailscale HTTPS address in Safari and choose **Share → Add to Home Screen**. Enable **Open as Web App** if offered.

Once the first online visit finishes caching the interface, the app can open offline. The service worker saves only static files. An open page keeps its last readings marked **Offline** until the Mac responds again. A fresh offline launch has no live readings. Close all dashboard windows and tabs and reopen online to activate a pending offline update.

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
