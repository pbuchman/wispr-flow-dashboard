# Private access on other devices

Open the HTTPS address shown by Tailscale Serve while connected to the tailnet. The Mac must be awake with the user signed in and Tailscale running. A reset applies to every device on its next refresh. Both daily counters follow the Mac’s local date.

Run the commands below from the repository directory on the Mac. Devices with access can view the statistics and reset the shared session. There is no separate dashboard login.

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

[Back to Wispr Flow Dashboard](../README.md)
