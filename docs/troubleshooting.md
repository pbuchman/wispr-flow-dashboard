# Troubleshooting

## The dashboard is offline

Run `./manage status` on the Mac. If the service is unavailable, run `./manage update` from the checkout you want to install, then check the status again. If startup still fails, inspect the job and the listener.

```sh
launchctl print "gui/$(id -u)/com.pbuchman.wispr-flow-dashboard"
lsof -nP -iTCP:48732 -sTCP:LISTEN
```

If another process owns the port, identify it before taking any action. See [maintenance and recovery](../AGENTS.md) for details.

## The Mac works but the iPad is offline

Check that the Mac is awake, the user is signed in and both devices are connected to the tailnet. Compare the address in Safari with the output of `/Applications/Tailscale.app/Contents/MacOS/Tailscale serve status`. If the Mac’s MagicDNS name changed, repeat the [private access setup](private-access.md).

## Counts are missing or differ

Check that Wispr Flow is signed in and local history is available. Finish a dictation on the Mac and allow a few seconds for the chart to update. **Words today** always includes at least **Mac today**. Counts from other devices can lag until Wispr updates Insights. Check the save time in the footer. When Insights is unavailable, only the local count contributes to **Words today**.

Wispr controls both file formats. An update to Wispr Flow can change either format.

## The interface looks outdated

Close all dashboard tabs and app windows, then reopen the dashboard online. See [offline behaviour](web-app.md).

[Back to Wispr Flow Dashboard](../README.md)
