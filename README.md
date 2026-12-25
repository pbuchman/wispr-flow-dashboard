# Wispr Flow Dashboard

Wispr Flow tells me how many words I’ve dictated today. But what happens during a single, focused block of work?

How much have I dictated since I sat down? How much time have I spent dictating? How has my pace changed throughout the session?

I built this dashboard to answer those questions in real time. It runs locally on my Mac and stays open on my iPad throughout the working day.

![Wispr Flow Dashboard on iPad showing session duration, word counts, dictation speed and a cumulative chart](docs/wispr-ipad.png)

*A work session on my Mac, viewed on my iPad. Each step marks a completed dictation.*

## Why I built this

Working with coding agents has fundamentally changed the way I develop software. Being able to direct them by voice has been an even bigger change.

Wispr Flow has become one of the most important tools I use every day. I regularly dictate several thousand words in a workday. Much of that goes into explaining ideas, challenging assumptions, reviewing implementations and directing multiple agents.

What I particularly value is how quickly I can turn a thought into an instruction. I can talk through a piece of code as I read it, question an architectural decision or redirect an agent while the context is still fresh in my mind.

Whenever I start a focused block of work, I reset the session and keep the dashboard open on my iPad. A quick glance at the chart gives me a sense of my pace and how actively I’ve been engaging with the work throughout that session.

## What it tracks

| Metric | Description |
| --- | --- |
| Session words | Words from completed dictations started on this Mac during the session |
| Session duration | Elapsed time since the session started, including breaks |
| Recording time | Combined length of the recordings, including pauses within them |
| Dictation speed | Session words divided by recording time in minutes |
| Mac today | Words dictated on this Mac since local midnight |
| Words today | The higher of Mac today and Wispr Insights Desktop, plus Mobile when available |

Three interactive charts show cumulative word count, individual recordings and dictation speed. The dashboard checks for updates every two seconds. All connected devices share the same session. **Reset session** starts a new block on every device and leaves both daily totals intact.

## How it works

The server uses the Python standard library. The browser draws the charts with vanilla JavaScript and HTML Canvas.

```mermaid
flowchart LR
    A[Wispr Flow SQLite] -->|Read-only metadata| C[Python server on the Mac]
    B[Wispr Insights cache] -->|Daily totals| C
    C -->|Local HTTP| D[Browser on the same Mac]
    C -->|Optional| E[Tailscale Serve]
    E -->|Private HTTPS| F[Browser on any authorized tailnet device]
```

On the Mac, open the dashboard directly in your browser. For [access from other devices](docs/private-access.md), enable Tailscale Serve on the Mac. Any device your tailnet policy allows to reach the dashboard can open its private HTTPS address in a browser. [Installing the web app](docs/web-app.md) is optional.

## Quick start

Use the macOS account that runs Wispr Flow. You’ll need Python 3.9 or newer. No additional Python packages or build steps are required.

```sh
git clone https://github.com/pbuchman/wispr-flow-dashboard.git
cd wispr-flow-dashboard
./manage install
./manage open
```

The installer runs checks, copies the app files and registers a macOS LaunchAgent that starts the service at login. `./manage open` opens [the dashboard](http://127.0.0.1:48732/) in Google Chrome. Run `./manage uninstall` to remove the service and installed files. Your Wispr Flow data stays intact.

## Privacy

The dashboard reads recording timestamps, word counts, durations and daily totals. It never selects transcripts or audio. It has no telemetry, external analytics or database of its own.

The server listens on the Mac’s loopback interface. Other processes on the Mac can access it. The dashboard saves the session start in `~/.config/wispr-flow-dashboard/session-start` and keeps the chart baseline in memory. If you enable Tailscale Serve, devices with access can view the statistics and reset the session.

## Documentation

- [Installation and updates](docs/installation.md)
- [Session behaviour and metric calculations](docs/sessions.md)
- [Installing as a web app](docs/web-app.md)
- [Private access on other devices](docs/private-access.md)
- [Troubleshooting](docs/troubleshooting.md)
