# Installation and updates

Use the signed-in macOS account that runs Wispr Flow. Python 3.13 from Homebrew is preferred. The launcher can also use its current Python 3 interpreter (3.9 or newer). No Python packages, build step or cloud account are required. Node is optional for JavaScript syntax checking.

From the project directory, install the login service and open [the dashboard](http://127.0.0.1:48732/) in Chrome.

```sh
./manage install
./manage open
```

The installer runs the checks, copies the runtime files to `~/Library/Application Support/Wispr Dashboard/` and registers a per-user LaunchAgent in `~/Library/LaunchAgents/`. It requires no administrator privileges. If Chrome is unavailable, open the local URL above in your browser.

The service starts at macOS login and restarts if it exits. You choose when to open the browser.

## Updates

After editing the checkout, run **`./manage update`**. It checks the code, copies the runtime files, reloads the LaunchAgent and checks the local health endpoint. It uses the current working tree, including uncommitted changes. It never pulls from GitHub. Reload the page to use the updated UI.

| Command | Purpose |
| --- | --- |
| `./manage test` | Run the small synthetic test suite and optional JS syntax check |
| `./manage status` | Check the loaded job and local HTTP response |
| `./manage open` | Open the dashboard in Google Chrome |
| `./manage uninstall` | Stop the job and remove its plist and installed code. Keep the checkout and Wispr data |

Uninstalling leaves the session start and optional Tailscale configuration in `~/.config/wispr-flow-dashboard/`. It also leaves any Tailscale Serve route in place.

[Back to Wispr Flow Dashboard](../README.md)
