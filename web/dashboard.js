const $ = (id) => document.getElementById(id),
  txt = (id, v) => {
    if ($(id).textContent !== String(v)) $(id).textContent = v;
  };
const num = (n) => Math.round(n).toLocaleString("en-US");
const pad = (n) => String(n).padStart(2, "0"),
  clock = (t) => new Date(t).toTimeString().slice(0, 8);
const duration = (ms) => {
  const s = Math.floor(ms / 1000);
  return [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60]
    .map(pad)
    .join(":");
};

// Keep the session boundary in this tab's history entry across reloads.
const params = new URLSearchParams(location.hash.slice(1));
const saved = params.has("start") ? null : history.state;
let since = saved?.since ?? Number(params.get("start")),
  initial = saved?.initial ??
    (params.has("baseline") ? Number(params.get("baseline")) : null),
  source = saved?.source ?? null;
if (!Number.isSafeInteger(since) || since <= 0 || since > Date.now()) {
  since = Date.now();
  initial = source = null;
}
if (!Number.isSafeInteger(initial) || initial < 0) initial = null;
function saveSession() {
  history.replaceState({ since, initial, source }, "", location.pathname);
}
saveSession();
let view = "sum",
  range = 0,
  base = 0,
  points = [],
  now = 0,
  hover = null,
  signature = "",
  average = 0;
const canvas = document.querySelector("canvas"),
  ctx = canvas.getContext("2d");
const sec = (ms) =>
  (ms / 1000).toLocaleString("en-US", { maximumFractionDigits: 2 }) + " s";
function reset() {
  since = Date.now();
  points = [];
  initial = null;
  signature = "";
  hover = null;
  source = null;
  saveSession();
  $("base").querySelector('[data-v="0"]').click();
  poll();
}
function fill(d) {
  const daily = d.daily;
  if (daily) {
    const current = daily.instance + "/" + daily.generation;
    if (source !== null && source !== current) {
      // Account continuity is unknown after a service restart.
      initial = null;
      $("base").querySelector('[data-v="0"]').click();
    }
    source = current;
  }
  if (since !== d.since) {
    // A tab resumed after midnight already includes today's clips.
    initial = d.since > since ? 0 : null;
    since = d.since;
    signature = "";
    points = [];
    hover = null;
    $("base").querySelector('[data-v="0"]').click();
  }
  if (initial === null && daily && !d.recordings.length)
    initial = daily.pc + daily.phone;
  const state = history.state;
  if (state?.since !== since || state.initial !== initial || state.source !== source)
    saveSession();
  txt("mac-today", d.macToday == null ? "—" : num(d.macToday));
  txt("total", daily ? num(daily.pc + daily.phone) : "—");
  txt("pc", daily ? num(daily.pc) : "—");
  txt("phone", daily ? num(daily.phone) : "—");
  txt("saved", daily ? clock(daily.saved) : "unavailable");
  const stamp = JSON.stringify([since, initial, d.recordings]);
  if (stamp === signature) return;
  signature = stamp;
  let w = 0;
  const ms = d.recordingMs;
  points = [{ t: since, v: 0, rate: 0 }];
  for (const [a, n, len] of d.recordings) {
    if (len <= 0) continue;
    w += n;
    points.push({ a, t: a + len, v: w, n, len, rate: (60000 * n) / len });
  }
  const last = points.at(-1);
  now = Math.max(since + 10000, last.t);
  average = d.wpm ?? 0;
  txt("start", clock(since));
  txt("count", num(points.length - 1));
  txt("delta", num(w));
  txt("avg", ms ? num(average) : "—");
  txt("recent", ms ? duration(Math.round(ms / 1000) * 1000) : "—");
  $("recent").title = sec(ms);
  txt(
    "clip",
    ms
      ? clock(last.a) +
          "  ·  " +
          num(last.n) +
          (last.n === 1 ? " word" : " words") +
          "  ·  " +
          sec(last.len) +
          "  ·  " +
          num(last.rate) +
          " wpm"
      : "—",
  );
  txt(
    "from",
    initial === null ? "Daily total unavailable" : "From " + num(initial),
  );
  $("from").disabled = initial === null;
  document.title = num(w) + (w === 1 ? " word" : " words") + " · Mac session";
  draw();
}
// Freeze the chart at the last recording so waiting never changes the scale.
function draw() {
  if (!points.length) return;
  const W = canvas.clientWidth,
    H = canvas.clientHeight,
    dpr = window.devicePixelRatio || 1;
  if (!W || !H) return;
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  ctx.scale(dpr, dpr);
  const bars = view === "bars",
    speedView = view === "speed",
    color = bars ? "#ffbf78" : speedView ? "#b7acff" : "#81e5c7";
  $("panel").style.setProperty("--tone", color);
  $("base").hidden = view !== "sum";
  const first = points[0],
    start = range ? Math.max(first.t, now - range * 60000) : first.t;
  const end = now,
    span = end - start;

  const offset = base && initial !== null ? initial : 0;
  const clips = points.slice(1).filter((p) => p.t >= start);
  const value = (t) => (points.findLast((p) => p.t <= t)?.v ?? 0) + offset;
  const rows =
    view === "sum"
      ? [
          { t: start, v: value(start) },
          ...clips.map((p) => ({ t: p.t, v: p.v + offset })),
          { t: end, v: value(end) },
        ]
      : clips.map((p) => ({ ...p, v: bars ? p.n : p.rate }));
  txt(
    "caption",
    bars
      ? "Words per recording · Bar width shows duration"
      : speedView
        ? "Words per minute by recording · Dashed line shows the session average"
        : base
          ? "Starting daily total + Mac session words"
          : "Session words · Each step marks a completed recording",
  );
  $("hint").hidden = points.length > 1;
  txt("hint", "Waiting for your first completed recording");
  let low = view === "sum" ? offset : 0,
    high = speedView ? average : low;
  for (const p of rows) {
    low = Math.min(low, p.v);
    high = Math.max(high, p.v);
  }
  const lim = Math.max(1, (high - low || 100) / 5),
    p = 10 ** Math.floor(Math.log10(lim));
  const step =
    [1, 2, 2.5, 5, 10]
      .map((v) => v * p)
      .find((v) => v >= lim && Number.isInteger(v)) || Math.ceil(lim);
  const ticks = Math.max(3, Math.ceil((high - low) / step) || 5);
  high = low + step * ticks;
  ctx.font = "13px -apple-system, BlinkMacSystemFont, sans-serif";
  const L =
      Math.max(
        ctx.measureText(num(high)).width,
        ctx.measureText(num(low)).width,
        30,
      ) + 16,
    R = W - 12,
    T = 14,
    B = H - 35;
  const x = (t) => L + ((t - start) / span) * (R - L),
    y = (v) => B - ((B - T) * (v - low)) / (high - low);
  function line(x1, y1, x2, y2, c, w = 1) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.strokeStyle = c;
    ctx.lineWidth = w;
    ctx.stroke();
  }
  ctx.fillStyle = "#a5afab";
  ctx.textBaseline = "middle";
  ctx.textAlign = "right";
  for (let i = 0; i <= ticks; i++) {
    const v = low + i * step,
      yy = y(v);
    ctx.fillText(num(v), L - 14, yy);
    line(L, yy, R, yy, i ? "#303635" : "#44504c");
  }
  const n = Math.max(2, Math.min(8, Math.floor((R - L) / 92)));
  for (let i = 0; i <= n; i++) {
    const t = start + (span * i) / n;
    ctx.textAlign = i === 0 ? "left" : i === n ? "right" : "center";
    ctx.fillText(clock(t), x(t), H - 10);
  }

  const dot = (t, v, r, c) => {
    ctx.beginPath();
    ctx.arc(x(t), y(v), r, 0, Math.PI * 2);
    ctx.fillStyle = c;
    ctx.fill();
  };
  if (bars) {
    for (const row of rows) {
      const a = Math.max(L, x(row.a)),
        b = x(row.t);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.roundRect(
        Math.min(a, b - 2),
        y(row.v),
        Math.max(2, b - a),
        B - y(row.v),
        3,
      );
      ctx.fill();
    }
  } else if (speedView) {
    if (average) {
      ctx.setLineDash([6, 6]);
      line(L, y(average), R, y(average), color + "a0", 1.5);
      ctx.setLineDash([]);
    }
    for (const row of rows) dot(row.t, row.rate, 5, color);
  } else {
    const path = new Path2D();
    path.moveTo(L, y(rows[0].v));
    for (let i = 1; i < rows.length; i++) {
      const a = rows[i - 1],
        b = rows[i];
      path.lineTo(x(b.t), y(a.v));
      path.lineTo(x(b.t), y(b.v));
    }
    const shade = ctx.createLinearGradient(0, T, 0, B);
    shade.addColorStop(0, color + "40");
    shade.addColorStop(1, color + "03");
    const area = new Path2D(path);
    area.lineTo(x(now), B);
    area.lineTo(L, B);
    area.closePath();
    ctx.fillStyle = shade;
    ctx.fill(area);
    ctx.lineJoin = "round";
    ctx.lineWidth = 3;
    ctx.strokeStyle = color;
    ctx.stroke(path);

    for (const p of clips) dot(p.t, p.v + offset, 3.8, color);
    dot(now, value(now), 9, color + "30");
    dot(now, value(now), 4.5, color);
  }
  const tip = $("tip");
  tip.hidden = hover === null || !clips.length;
  if (!tip.hidden) {
    const t = Math.max(
      start,
      Math.min(end, start + ((hover - L) * span) / (R - L)),
    );
    const near =
      clips.find((p) => p.a <= t && t <= p.t) ??
      clips.reduce((a, b) => (Math.abs(a.t - t) < Math.abs(b.t - t) ? a : b));
    const val = bars ? near.n : speedView ? near.rate : near.v + offset;
    ctx.setLineDash([4, 4]);
    line(x(near.t), T, x(near.t), B, "#b3bfb9", 1);
    txt(
      "tip",
      clock(near.a) +
        " – " +
        clock(near.t) +
        "  ·  " +
        sec(near.len) +
        "\n" +
        num(near.n) +
        (near.n === 1 ? " word" : " words") +
        "  ·  " +
        num(near.rate) +
        " wpm" +
        "\nSession total  " +
        num(near.v),
    );
    tip.style.left =
      Math.max(
        0,
        Math.min(
          W - tip.offsetWidth,
          x(near.t) + tip.offsetWidth + 20 > W
            ? x(near.t) - tip.offsetWidth - 12
            : x(near.t) + 12,
        ),
      ) + "px";
    tip.style.top =
      Math.max(
        0,
        Math.min(B - tip.offsetHeight, y(val) - tip.offsetHeight / 2),
      ) + "px";
  }
}
for (const id of ["views", "base", "ranges"]) {
  $(id).onclick = (e) => {
    const btn = e.target.closest("button");
    if (!btn) return;
    for (const b of $(id).children)
      b.setAttribute("aria-pressed", String(b === btn));
    if (id === "views") view = btn.dataset.v;
    if (id === "base") base = Number(btn.dataset.v);
    if (id === "ranges") range = Number(btn.dataset.v);
    draw();
  };
}
canvas.onpointerdown = canvas.onpointermove = (e) => {
  hover = e.offsetX;
  draw();
};
function clearHover() {
  hover = null;
  draw();
}
canvas.onpointerleave = (e) => {
  if (e.pointerType !== "touch") clearHover();
};
canvas.onpointercancel = clearHover;
document.addEventListener("pointerdown", (e) => {
  if (e.target !== canvas && hover !== null) clearHover();
});
new ResizeObserver(draw).observe(canvas);
$("expand").hidden = !document.fullscreenEnabled;
$("expand").onclick = () =>
  document.fullscreenElement
    ? document.exitFullscreen()
    : document.documentElement.requestFullscreen();

let busy = false;
async function poll() {
  if (busy) return;
  busy = true;
  const at = since;
  try {
    const res = await fetch("/api/session?start=" + at, {
      cache: "no-store",
      signal: AbortSignal.timeout(3500),
    });
    if (!res.ok) throw Error();
    const data = await res.json();
    if (at !== since) return;
    fill(data);
    txt("status", "Live");
    $("status").classList.remove("bad");
    $("error").hidden = true;
    $("reset").disabled = false;
  } catch {
    txt("status", "Offline");
    $("status").classList.add("bad");
    $("reset").disabled = true;
    $("error").hidden = false;
    txt(
      "error",
      "Check your connection and Wispr Flow on the Mac. Retrying every two seconds.",
    );
  } finally {
    busy = false;
    if (at !== since) poll();
  }
}
$("reset").onclick = reset;
poll();
setInterval(poll, 2000);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) poll();
});

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("/sw.js").catch(() => {
    console.warn("Offline dashboard unavailable.");
  });
}
