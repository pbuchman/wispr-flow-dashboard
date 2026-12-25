"""Private, read-only browser dashboard for one macOS user's Wispr Flow data."""

import hashlib
import json
import re
import sqlite3
import time
from contextlib import closing
from datetime import datetime, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Lock
from urllib.parse import urlsplit
from uuid import uuid4

ROOT = Path(__file__).resolve().parent
FLOW = Path.home() / "Library/Application Support/Wispr Flow"
HOST = "127.0.0.1"
PORT = 48732
SERVE_HOST = Path.home() / ".config/wispr-flow-dashboard/serve-host"


def allowed_origins(path):
    """Keep local access independent of the optional Tailscale Serve hostname."""
    origins = {f"{HOST}:{PORT}": f"http://{HOST}:{PORT}"}
    try:
        name = path.read_text(encoding="ascii").strip()
    except (OSError, UnicodeError):
        return origins
    if re.fullmatch(r"[a-z0-9-]+\.[a-z0-9-]+\.ts\.net", name):
        origins[name] = origins[name + ":443"] = "https://" + name
    return origins

# Unary + keeps SQLite from picking the status index over the timestamp index.
QUERY = """
    SELECT timestamp, numWords, duration
    FROM History
    WHERE timestamp >= ? AND +status = 'formatted' AND platform = 'desktop'
      AND coalesce(transcriptOrigin, '') <> 'extension_paste'
      AND numWords > 0 AND duration > 0
    ORDER BY timestamp
"""


def recordings(database, since, now):
    """Return only start time, word count and duration for completed recordings."""
    utc = datetime.fromtimestamp(since / 1000, timezone.utc)
    lower = utc.replace(tzinfo=None).isoformat(" ", timespec="milliseconds")
    result = []
    with closing(sqlite3.connect(database.as_uri() + "?mode=ro", uri=True, timeout=0.5)) as db:
        for stamp, words, seconds in db.execute(QUERY, (lower,)):
            start = datetime.fromisoformat(stamp[:23]).replace(tzinfo=timezone.utc)
            ms = round(start.timestamp() * 1000)
            length = round(seconds * 1000)
            if since <= ms <= now and length > 0:
                result.append([ms, int(words), length])
    return result


class DailyTotals:
    """Keep only today's numbers and an in-process account change indicator."""

    def __init__(self, path):
        self.path = path
        self.lock = Lock()
        self.owner = self.key = self.value = None
        # Generation numbers are meaningful only within one service lifetime.
        self.instance = uuid4().hex
        self.generation = 0

    def read(self, today):
        with self.lock:
            try:
                key = (today, self.path.stat().st_mtime_ns)
                if self.key == key:
                    return self.value
                snapshot = json.loads(self.path.read_bytes())["snapshot"]
                owner = snapshot["ownerUuid"]
                day = next(
                    (item for item in snapshot["heatmap"]["days"] if item["date"] == today),
                    None,
                )
                if day is None:
                    if datetime.fromtimestamp(key[1] / 1e9).date().isoformat() != today:
                        return None
                    day = {"desktop_words": 0, "mobile_words": 0}
                pc, phone = day["desktop_words"], day["mobile_words"]
                if not all(type(v) is int and v >= 0 for v in (pc, phone)):
                    return None
                if owner != self.owner:
                    self.owner = owner
                    self.generation += 1
                self.key = key
                self.value = dict(pc=pc, phone=phone, saved=key[1] // 1_000_000,
                                  instance=self.instance, generation=self.generation)
                return self.value
            except (OSError, KeyError, TypeError, ValueError):
                return None


DAILY = DailyTotals(FLOW / "insights-cache.json")


def session(start, now, database=FLOW / "flow.sqlite", daily=DAILY):
    local = datetime.fromtimestamp(now / 1000)
    midnight = local.replace(hour=0, minute=0, second=0, microsecond=0)
    day_start = int(midnight.timestamp() * 1000)
    since = max(day_start, min(start, now))
    today = recordings(database, day_start, now)
    rows = [row for row in today if row[0] >= since]
    words = sum(row[1] for row in rows)
    duration = sum(row[2] for row in rows)
    mac_today = sum(row[1] for row in today)
    totals = daily.read(local.date().isoformat())
    if totals is not None:
        # Insights can lag behind local recordings. Keep the cached reading intact.
        totals = dict(totals, pc=max(mac_today, totals["pc"]))
    return dict(
        since=since, elapsedMinutes=(now - since) // 60_000, recordings=rows, recordingMs=duration,
        wpm=words * 60_000 / duration if duration else None,
        macToday=mac_today, daily=totals,
    )


class SharedSession:
    """Serialize polls and resets. Persist only the Mac's session boundary."""

    def __init__(self, path, database=FLOW / "flow.sqlite", daily=DAILY):
        self.path, self.database, self.daily = path, database, daily
        self.lock = Lock()
        self.since = self.source = self.initial = None

    def read(self, reset=False):
        with self.lock:
            now = time.time_ns() // 1_000_000
            start = self.since
            if start is None:
                try:
                    start = int(self.path.read_text())
                except (FileNotFoundError, ValueError):
                    start = now
            data = session(now if reset else start, now, self.database, self.daily)
            since = data["since"]
            if reset or self.since != since:
                self.path.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
                draft = self.path.with_suffix(".new")
                draft.write_text(str(since))
                draft.replace(self.path)
                self.since = since
                self.initial = 0 if since > start and not reset else None
                self.source = None

            daily = data["daily"]
            if daily:
                source = daily["instance"], daily["generation"]
                if self.source is not None and source != self.source:
                    self.initial = None
                self.source = source
                if self.initial is None and not data["recordings"]:
                    self.initial = daily["pc"] + daily["phone"]
            data["initial"] = self.initial
            return data


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass  # No request or activity logs.

    def reply(self, body, mime="application/json", status=200):
        self.send_response(status)
        self.send_header("Content-Type", mime if mime == "image/png" else mime + "; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("Cross-Origin-Resource-Policy", "same-origin")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Content-Security-Policy",
                         "default-src 'self'; style-src 'self' 'unsafe-inline'; "
                         "img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'")
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        origin = self.server.origins.get(self.headers.get("Host"))
        if (not origin or self.headers.get("Origin", origin) != origin
                or self.headers.get("Sec-Fetch-Site") == "cross-site"
                and self.headers.get("Sec-Fetch-Mode") != "navigate"):
            return self.reply(b"{}", status=403)
        route = urlsplit(self.path)
        if route.path in self.server.assets:
            return self.reply(*self.server.assets[route.path])
        if route.path == "/health":
            return self.reply(b'{"service":"wispr-flow-dashboard"}')
        if route.path != "/api/session":
            return self.reply(b"{}", status=404)
        if self.headers.get("Sec-Fetch-Site", "same-origin") != "same-origin":
            return self.reply(b"{}", status=403)
        self.send_session(reset=False)

    def do_POST(self):
        origin = self.server.origins.get(self.headers.get("Host"))
        if (not origin or self.headers.get("Origin") != origin
                or self.headers.get("Sec-Fetch-Site", "same-origin") != "same-origin"
                or self.headers.get("X-Wispr-Reset") != "1"):
            return self.reply(b"{}", status=403)
        if self.path != "/api/session/reset":
            return self.reply(b"{}", status=404)
        self.send_session(reset=True)

    def send_session(self, reset):
        try:
            data = self.server.shared.read(reset)
        except (OSError, sqlite3.Error, TypeError, ValueError, OverflowError):
            return self.reply(b'{"error":"Session unavailable"}', status=503)
        self.reply(json.dumps(data).encode())


def load_assets():
    web = ROOT / "web"
    assets = {
        "/": ((web / "index.html").read_bytes(), "text/html"),
        "/favicon.svg": ((web / "favicon.svg").read_bytes(), "image/svg+xml"),
        "/dashboard.css": ((web / "dashboard.css").read_bytes(), "text/css"),
        "/dashboard.js": ((web / "dashboard.js").read_bytes(), "text/javascript"),
        "/manifest.webmanifest": ((web / "manifest.webmanifest").read_bytes(), "application/manifest+json"),
    }
    for size in (180, 192, 512):
        name = f"icon-{size}.png"
        assets["/" + name] = ((web / name).read_bytes(), "image/png")

    worker = (web / "sw.js").read_bytes().replace(b"__SHELL__", json.dumps(list(assets)).encode())
    revision = hashlib.sha256(worker)
    for body, _ in assets.values():
        revision.update(hashlib.sha256(body).digest())
    assets["/sw.js"] = (worker.replace(b"__REVISION__", revision.hexdigest().encode()), "text/javascript")
    return assets


if __name__ == "__main__":
    with ThreadingHTTPServer((HOST, PORT), Handler) as server:
        server.shared = SharedSession(SERVE_HOST.with_name("session-start"))
        server.origins = allowed_origins(SERVE_HOST)
        server.assets = load_assets()
        server.serve_forever()
