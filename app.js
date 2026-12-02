"use strict";

// Tempel URL Web App Google Apps Script di sini agar semua data terkirim ke Google Sheet
const SHEET_URL = "https://script.google.com/macros/s/AKfycbwqpo0y0C8pXX9sNkngLx5RjpzkaSnDi6HrjHlno-N0PWTJBiLb-rykMav6swiQOYvVGg/exec";

const STORAGE_KEY = "sebaya_db_v2";
const SESSION_KEY = "sebaya_sess_v2";
const SOUND_KEY = "sebaya_snd";
const SVG_NS = "http://www.w3.org/2000/svg";

const MOT = [
  "Saya tidak ingin berhenti merokok.",
  "Saya berpikir untuk berhenti, tapi tidak dalam waktu dekat.",
  "Saya ingin berhenti, tapi belum dalam 6 bulan ke depan.",
  "Saya ingin berhenti dalam 6 bulan ke depan.",
  "Saya ingin berhenti dalam 3 bulan ke depan.",
  "Saya sangat ingin berhenti dan akan mencoba dalam waktu dekat.",
  "Saya sangat ingin berhenti dan sedang mencoba berhenti sekarang."
];

const INTRO = ["Teman", "Keluarga", "Media sosial / iklan", "Lingkungan sekitar", "Lainnya"];
const TYPES = ["Rokok kretek", "Rokok putih (filter)", "Rokok elektrik / vape", "Rokok linting", "Lainnya"];

const CN = [
  ["home", "🏠", "Beranda"],
  ["riwayat", "📒", "Riwayat"],
  ["craving", "💜", "Keinginan"],
  ["motivasi", "⭐", "Motivasi"],
  ["grafik", "📈", "Grafik"],
  ["terapi", "🧘", "Terapi"],
  ["money", "💰", "Hemat"]
];

const SN = [
  ["sdash", "🏠", "Dashboard"],
  ["sdata", "📊", "Data Pengguna"]
];

const FILL = ["riwayat", "craving", "motivasi", "terapi", "money"];
const FACE = ["😌", "🙂", "🙂", "😐", "😐", "😕", "😟", "😣", "😖", "😫", "🤯"];

const root = document.getElementById("root");
let page = "home";
let mode = "masyarakat";

/* helpers: teks pengguna hanya lewat textContent */
function $(tag, attrs, text) {
  const el = document.createElement(tag);
  for (const k in attrs || {}) {
    if (k === "class") el.className = attrs[k];
    else if (k.startsWith("on")) el.addEventListener(k.slice(2), attrs[k]);
    else el.setAttribute(k, attrs[k]);
  }
  if (text != null) el.textContent = text;
  return el;
}

function add(parent, ...children) {
  children.flat().forEach((child) => child && parent.append(child));
  return parent;
}

function sv(tag, attrs, text) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const k in attrs) el.setAttribute(k, attrs[k]);
  if (text != null) el.textContent = text;
  return el;
}

const btn = (text, cls, fn) =>
  $("button", { class: "btn " + (cls || ""), type: "button", onclick: fn }, text);

function load() {
  try {
    const d = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (d && d.users) return d;
  } catch (e) { }
  return { users: {} };
}

let db = load();
let sess = null;
try {
  sess = localStorage.getItem(SESSION_KEY);
} catch (e) { }

function store() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  } catch (e) {
    toast("Gagal menyimpan (penyimpanan penuh/diblokir)");
  }
}

function syncToSheet(type, user, detail) {
  if (!SHEET_URL) return;
  try {
    const payload = {
      timestamp: new Date().toISOString(),
      type,
      userId: sess || "",
      role: user ? user.role : "",
      userName: user ? user.u : "",
      contact: user ? user.contact : "",
      detail: detail || {}
    };
    fetch(SHEET_URL, {
      method: "POST",
      mode: "no-cors",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(payload)
    }).catch(() => { });
  } catch (e) { }
}

function toast(msg) {
  document.querySelectorAll(".toast").forEach((x) => x.remove());
  const t = $("div", { class: "toast", role: "status" }, msg);
  if (!/^Gagal/.test(msg)) sfx.ok();
  document.body.append(t);
  setTimeout(() => t.remove(), 2400);
}

function fld(label, inp, hint) {
  const wrap = $("div", { class: "f" });
  add(wrap, $("label", { for: inp.id }, label), inp);
  if (hint) wrap.append($("small", {}, hint));
  wrap.err = $("small", { class: "er", role: "alert" });
  wrap.append(wrap.err);
  return wrap;
}

function sel(id, options) {
  const s = $("select", { id });
  s.append($("option", { value: "" }, "— pilih —"));
  options.forEach((opt) => s.append($("option", { value: opt }, opt)));
  return s;
}

const fmt = (t) => {
  const d = new Date(t);
  return String(d.getDate()).padStart(2, "0") + "/" + String(d.getMonth() + 1).padStart(2, "0");
};

const fmtL = (t) =>
  new Date(t).toLocaleString("id-ID", { dateStyle: "short", timeStyle: "short" });

function localDateStr(date = new Date()) {
  return (
    date.getFullYear() +
    "-" +
    String(date.getMonth() + 1).padStart(2, "0") +
    "-" +
    String(date.getDate()).padStart(2, "0")
  );
}

const last = (u, k) => {
  const list = (u.logs || []).filter((x) => x.k === k);
  return list[list.length - 1];
};

const motivationLevel = (v) => (v <= 2 ? "rendah" : v <= 5 ? "sedang" : "tinggi");

function validate(rules) {
  let ok = true;
  rules.forEach(([field, errMsg]) => {
    field.err.textContent = errMsg || "";
    if (errMsg) ok = false;
  });
  return ok;
}

function numChk(val, { min = 0, pos = true, max = 999, int = true }) {
  if (val === "") return "Wajib diisi.";
  const n = Number(val);
  if (!isFinite(n)) return "Harus berupa angka.";
  if (pos && n <= 0) return "Harus angka positif (lebih dari 0).";
  if (n < min) return "Minimal " + min + ".";
  if (n > max) return "Maksimal " + max + ".";
  if (int && !Number.isInteger(n)) return "Harus bilangan bulat.";
  return "";
}

const stat = (icon, value, label) => {
  const card = $("div", { class: "card stat" });
  return add(
    card,
    $("div", { class: "si" }, icon),
    add($("div"), $("b", {}, String(value)), $("span", {}, label))
  );
};

const head = (title, desc, staff) =>
  add(
    $("div"),
    $("div", { class: "eb" }, "SEBAYA • " + (staff ? "Ruang Petugas" : "Ruang Masyarakat")),
    $("h1", { class: "pt" }, title),
    $("p", { class: "pd" }, desc)
  );

/* grafik SVG */
function chart(pts, max, type) {
  const safeMax = Math.max(max || 0, 1);
  const W = 320, H = 170, L = 36, B = 24, T = 10, R = 8;
  const w = W - L - R;
  const h = H - T - B;
  const n = pts.length;
  const st = w / Math.max(n, 1);
  const s = sv("svg", { viewBox: "0 0 " + W + " " + H, class: "ch", role: "img", "aria-label": "Grafik" });

  [0, 0.5, 1].forEach((f) => {
    const y = T + h - h * f;
    const label = safeMax > 20 ? Math.round(safeMax * f) : Math.round(safeMax * f * 10) / 10;
    s.append(
      sv("line", { x1: L, x2: W - R, y1: y, y2: y, class: "gr" }),
      sv("text", { x: L - 4, y: y + 3, class: "tx", "text-anchor": "end" }, String(label))
    );
  });

  const X = (i) => (type === "bar" ? L + st * i + st / 2 : n === 1 ? L + w / 2 : L + (w * i) / (n - 1));
  const Y = (v) => T + h - (h * Math.min(v, safeMax)) / safeMax;

  if (type === "bar") {
    pts.forEach((p, i) => {
      const bw = Math.min(26, st * 0.6);
      s.append(sv("rect", { x: X(i) - bw / 2, y: Y(p.v), width: bw, height: T + h - Y(p.v), class: "bar", rx: 3 }));
      if (p.v > 0) {
        s.append(
          sv("text", { x: X(i), y: Y(p.v) - 3, class: "tx", "text-anchor": "middle" }, String(Math.round(p.v * 10) / 10))
        );
      }
    });
  } else {
    s.append(sv("polyline", { points: pts.map((p, i) => X(i) + "," + Y(p.v)).join(" "), class: "ln" }));
    pts.forEach((p, i) => s.append(sv("circle", { cx: X(i), cy: Y(p.v), r: 3.5, class: "dot" })));
  }

  const ev = Math.ceil(n / 6);
  pts.forEach((p, i) => {
    if (i % ev === 0) {
      s.append(sv("text", { x: X(i), y: H - 8, class: "tx", "text-anchor": "middle" }, p.l));
    }
  });
  return s;
}

function cc(title, desc, pts, max, type) {
  const card = $("section", { class: "card" });
  add(card, $("h3", {}, title), $("p", {}, desc));
  card.append(pts.length ? chart(pts, max, type) : $("p", {}, "Belum ada data."));
  return card;
}

/* suara */
let snd = true;
try {
  snd = localStorage.getItem(SOUND_KEY) !== "0";
} catch (e) { }

let AC;
function getAudioContext() {
  AC = AC || new (window.AudioContext || window.webkitAudioContext)();
  if (AC.state === "suspended") AC.resume();
  return AC;
}

function tone(freq, dur, type, vol, delay) {
  if (!snd) return;
  try {
    const ctx = getAudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const t = ctx.currentTime + (delay || 0);
    osc.type = type || "sine";
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(vol || 0.1, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + dur);
  } catch (e) { }
}

const sfx = {
  ok() {
    [523, 659, 784].forEach((f, i) => tone(f, 0.28, "sine", 0.1, i * 0.1));
  }
};

function tgSnd() {
  snd = !snd;
  try {
    localStorage.setItem(SOUND_KEY, snd ? "1" : "0");
  } catch (e) { }
  render();
  if (snd) sfx.ok();
}

let bgm = null;
function musicOn() {
  if (!snd || bgm) return;
  try {
    const ctx = getAudioContext();
    const master = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    master.gain.setValueAtTime(0, ctx.currentTime);
    master.gain.linearRampToValueAtTime(0.55, ctx.currentTime + 2.5);
    filter.type = "lowpass";
    filter.frequency.value = 1700;
    master.connect(filter);
    filter.connect(ctx.destination);

    const chords = [
      [261.6, 329.6, 392],
      [220, 261.6, 329.6],
      [174.6, 220, 261.6],
      [196, 246.9, 293.7]
    ];
    const penta = [523.3, 587.3, 659.3, 784, 880, 1046.5];
    const beat = 0.75;
    let t = ctx.currentTime + 0.1;
    let step = 0;
    let noteIdx = 2;

    const playNote = (freq, at, dur, vol, type) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.linearRampToValueAtTime(vol, at + 0.06);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + dur);
      osc.connect(gain);
      gain.connect(master);
      osc.start(at);
      osc.stop(at + dur + 0.05);
    };

    const schedule = () => {
      while (t < ctx.currentTime + 1.6) {
        const ch = chords[Math.floor(step / 4) % 4];
        if (step % 4 === 0) {
          ch.forEach((fr) => playNote(fr, t, beat * 4.3, 0.06, "sine"));
          playNote(ch[0] / 2, t, beat * 4, 0.08, "sine");
        }
        if (step % 2 === 0 || Math.random() < 0.35) {
          noteIdx = Math.max(0, Math.min(5, noteIdx + [-2, -1, 0, 1, 2][Math.floor(Math.random() * 5)]));
          playNote(penta[noteIdx], t, beat * 2, 0.05, "triangle");
        }
        t += beat;
        step++;
      }
    };

    schedule();
    bgm = { m: master, timer: setInterval(schedule, 400) };
  } catch (e) { }
}

function musicOff() {
  if (!bgm) return;
  const active = bgm;
  bgm = null;
  clearInterval(active.timer);
  try {
    active.m.gain.cancelScheduledValues(AC.currentTime);
    active.m.gain.setValueAtTime(active.m.gain.value, AC.currentTime);
    active.m.gain.linearRampToValueAtTime(0, AC.currentTime + 1);
  } catch (e) { }
  setTimeout(() => {
    try {
      active.m.disconnect();
    } catch (e) { }
  }, 1300);
}

/* ilustrasi SVG */
function mascot(size, wow) {
  const v = sv("svg", {
    viewBox: "0 0 120 120",
    width: size,
    height: size,
    class: "mas",
    role: "img",
    "aria-label": "Maskot Sebi"
  });
  v.append(
    sv("ellipse", { cx: 60, cy: 110, rx: 30, ry: 6, fill: "#e3d8f0" }),
    sv("path", { d: "M60 22c-4-14-22-14-24-2 10-2 18 0 24 8z", fill: "#7ccf9a" }),
    sv("circle", { cx: 60, cy: 66, r: 44, fill: "#b18ad9" }),
    sv("circle", { cx: 60, cy: 68, r: 40, fill: "#cdb0f0" }),
    sv("circle", { cx: 44, cy: 62, r: 6, fill: "#30263b" }),
    sv("circle", { cx: 76, cy: 62, r: 6, fill: "#30263b" }),
    sv("circle", { cx: 46, cy: 60, r: 2, fill: "#fff" }),
    sv("circle", { cx: 78, cy: 60, r: 2, fill: "#fff" }),
    sv("circle", { cx: 32, cy: 78, r: 7, fill: "#ffb3c7", opacity: 0.85 }),
    sv("circle", { cx: 88, cy: 78, r: 7, fill: "#ffb3c7", opacity: 0.85 }),
    wow
      ? sv("ellipse", { cx: 60, cy: 82, rx: 7, ry: 8, fill: "#30263b" })
      : sv("path", {
        d: "M49 78q11 12 22 0",
        stroke: "#30263b",
        "stroke-width": 3.5,
        fill: "none",
        "stroke-linecap": "round"
      })
  );
  return v;
}

function art(kind) {
  const palette = {
    home: ["#f3e6ff", "#d9f3e6"],
    riwayat: ["#ffe4ee", "#f3e6ff"],
    craving: ["#ffe0d0", "#ffeef7"],
    motivasi: ["#fff1bd", "#f3e6ff"],
    grafik: ["#d9f0ff", "#f3e6ff"],
    terapi: ["#2e2a63", "#8a6fc4"],
    money: ["#dcf6e6", "#fff3c4"]
  }[kind] || ["#f3e6ff", "#d9f3e6"];

  const isNight = kind === "terapi";
  const v = sv("svg", {
    viewBox: "0 0 360 140",
    class: "art",
    role: "img",
    "aria-label": "Ilustrasi " + kind,
    preserveAspectRatio: "xMidYMid slice"
  });
  const defs = sv("defs", {});
  const lg = sv("linearGradient", { id: "sky", x1: 0, y1: 0, x2: 0, y2: 1 });
  lg.append(
    sv("stop", { offset: 0, "stop-color": palette[0] }),
    sv("stop", { offset: 1, "stop-color": palette[1] })
  );
  defs.append(lg);

  const G = (transform, items) => {
    const g = sv("g", { transform });
    items.forEach((x) => g.append(x));
    return g;
  };
  const C = (cx, cy, r, fill, opacity) => sv("circle", { cx, cy, r, fill, opacity: opacity || 1 });
  const Pa = (d, attrs) => sv("path", Object.assign({ d }, attrs));
  const cloud = (x, y, scale) =>
    G("translate(" + x + " " + y + ") scale(" + scale + ")", [
      sv("ellipse", { rx: 22, ry: 9, fill: "#fff", opacity: isNight ? 0.25 : 0.9 }),
      C(-8, -7, 9, "#fff", isNight ? 0.25 : 0.9),
      C(6, -10, 11, "#fff", isNight ? 0.25 : 0.9)
    ]);
  const sparkle = (x, y, scale, delay) =>
    Pa("M0-8Q1-1 8 0 1 1 0 8-1 1-8 0-1-1 0-8z", {
      fill: isNight ? "#fff6c9" : "#fff",
      class: "tws",
      style: "animation-delay:" + delay + "s",
      transform: "translate(" + x + " " + y + ") scale(" + scale + ")"
    });

  const heartPath = "M0 10C-26-8-14-28 0-14 14-28 26-8 0 10z";
  const starPath = "M0-16l4.7 9.6 10.6 1.5-7.7 7.5 1.8 10.5L0 7.9-9.4 13.1l1.8-10.5-7.7-7.5 10.6-1.5z";
  const sprout = (x, y) =>
    G("translate(" + x + " " + y + ")", [
      Pa("M0 0V-22", { stroke: "#5bb585", "stroke-width": 3, fill: "none", "stroke-linecap": "round" }),
      Pa("M0-14Q-14-18-16-30-4-28 0-14z", { fill: "#7ccf9a" }),
      Pa("M0-18Q12-20 16-34 4-32 0-18z", { fill: "#8fdcae" })
    ]);

  v.append(
    defs,
    sv("rect", { width: 360, height: 140, fill: "url(#sky)" }),
    C(305, 34, isNight ? 34 : 30, isNight ? "#fff6c9" : "#ffe58a", 0.25),
    C(305, 34, isNight ? 19 : 22, isNight ? "#fff6c9" : "#ffe58a"),
    cloud(70, 28, 1),
    cloud(215, 22, 0.8)
  );

  [
    [120, 18, 1, 0],
    [250, 50, 0.7, 0.8],
    [20, 22, 0.8, 1.5],
    [338, 86, 0.6, 0.4],
    [165, 52, 0.6, 1.2],
    [200, 84, 0.5, 0.6]
  ].forEach((a) => v.append(sparkle(...a)));

  v.append(
    Pa("M0 140V96Q70 66 140 94T270 88T360 96V140z", { fill: isNight ? "#4b3d8f" : "#cdeedd" }),
    Pa("M0 140V118Q90 92 180 116T360 108V140z", { fill: isNight ? "#372c73" : "#b2dfc8" })
  );

  const scenes = {
    home: () =>
      [
        ["#ffb3c7", 60],
        ["#ffe58a", 52],
        ["#9fe0c0", 44]
      ]
        .map(([c, r]) => Pa("M" + (250 - r) + " 112a" + r + " " + r + " 0 0 1 " + 2 * r + " 0", { stroke: c, "stroke-width": 7, fill: "none" }))
        .concat([sprout(325, 112), sprout(180, 118)]),
    riwayat: () => [
      G("translate(232 66) rotate(-6)", [
        sv("rect", { width: 72, height: 52, rx: 7, fill: "#fff", stroke: "#b18ad9", "stroke-width": 3 }),
        sv("line", { x1: 36, y1: 0, x2: 36, y2: 52, stroke: "#b18ad9", "stroke-width": 2 }),
        ...[12, 23, 34].flatMap((y) => [
          sv("line", { x1: 8, y1: y, x2: 28, y2: y, stroke: "#d9c7ee", "stroke-width": 3, "stroke-linecap": "round" }),
          sv("line", { x1: 44, y1: y, x2: 64, y2: y, stroke: "#d9c7ee", "stroke-width": 3, "stroke-linecap": "round" })
        ])
      ]),
      G("translate(318 70) rotate(35)", [
        sv("rect", { x: 0, y: -6, width: 9, height: 46, rx: 2, fill: "#ffd966" }),
        Pa("M0 40H9L4.5 52z", { fill: "#f5c9a0" }),
        sv("rect", { x: 0, y: -10, width: 9, height: 6, rx: 2, fill: "#ff9bb8" })
      ]),
      Pa(heartPath, { fill: "#ff8fb1", transform: "translate(205 56) scale(.6)" })
    ],
    craving: () => [
      Pa(heartPath, { fill: "#ff8fb1", transform: "translate(262 78) scale(2.1)" }),
      Pa(heartPath, { fill: "#ffc2d6", transform: "translate(318 46) scale(.8)" }),
      Pa(heartPath, { fill: "#ffc2d6", transform: "translate(205 62) scale(.6)" })
    ],
    motivasi: () => [
      Pa(starPath, {
        fill: "#ffd23f",
        stroke: "#f5b800",
        "stroke-width": 1.5,
        "stroke-linejoin": "round",
        transform: "translate(262 74) scale(2.4)"
      }),
      Pa(starPath, { fill: "#ffe58a", transform: "translate(320 48) scale(.9)" }),
      Pa(starPath, { fill: "#ffe58a", transform: "translate(205 60) scale(.7)" })
    ],
    grafik: () =>
      [
        [212, 40, "#cdb0f0"],
        [242, 56, "#b18ad9"],
        [272, 74, "#9a72d0"],
        [302, 94, "#7f55bd"]
      ]
        .map(([x, h, c]) => sv("rect", { x, y: 116 - h, width: 22, height: h, rx: 6, fill: c }))
        .concat([sprout(313, 22)]),
    terapi: () => [
      sv("ellipse", { cx: 265, cy: 112, rx: 48, ry: 7, fill: "#fff", opacity: 0.3 }),
      G(
        "translate(265 108)",
        [-65, -35, 35, 65, 0].map((a) =>
          sv("ellipse", {
            cy: -20,
            rx: a ? 9 : 10,
            ry: a ? 20 : 24,
            fill: a ? "#ffb3d1" : "#ffd6e8",
            transform: "rotate(" + a + ")"
          })
        )
      )
    ],
    money: () => [
      G("translate(255 88)", [
        sv("ellipse", { rx: 36, ry: 27, fill: "#ffb3c7" }),
        Pa("M-16-22L-22-38 -4-28z", { fill: "#ff95b5" }),
        sv("rect", { x: -24, y: 20, width: 10, height: 13, rx: 3, fill: "#ff95b5" }),
        sv("rect", { x: 14, y: 20, width: 10, height: 13, rx: 3, fill: "#ff95b5" }),
        sv("ellipse", { cx: 34, cy: 3, rx: 10, ry: 8, fill: "#ff95b5" }),
        C(31, 3, 1.6, "#c2476d"),
        C(37, 3, 1.6, "#c2476d"),
        C(16, -9, 3, "#30263b"),
        sv("rect", { x: -10, y: -28, width: 20, height: 4, rx: 2, fill: "#d6648b" }),
        Pa("M-36 0Q-46-8-42-18", { stroke: "#ff95b5", "stroke-width": 3, fill: "none", "stroke-linecap": "round" })
      ]),
      C(255, 46, 12, "#ffd23f"),
      sv("text", { x: 255, y: 50, "text-anchor": "middle", "font-size": 10, "font-weight": 800, fill: "#b58300" }, "Rp"),
      C(318, 104, 8, "#ffd23f"),
      C(332, 112, 8, "#ffe58a")
    ]
  };

  (scenes[kind] || scenes.home)().forEach((el) => v.append(el));
  v.append(G("translate(22 " + (isNight ? 50 : 46) + ")", [mascot(80, kind === "craving")]));
  return v;
}

/* login */
function loginView() {
  const staff = mode === "petugas";
  const li = add(
    $("section", { class: "li" }),
    add(
      $("div", { class: "brand" }),
      $("div", { class: "bm" }, "S"),
      add($("div"), document.createTextNode("SEBAYA"), $("div", { class: "bs" }, "PENCATATAN PENGGUNAAN ROKOK REMAJA"))
    ),
    art("home"),
    $("h1", {}, "Catat, kenali, dan bangun motivasi berhenti."),
    $("p", {}, "Ruang pencatatan dan pendampingan berhenti merokok.")
  );

  const lp = $("section", { class: "lp" });
  const tr = $("div", { class: "tr" });
  [
    ["masyarakat", "Masyarakat"],
    ["petugas", "Petugas"]
  ].forEach(([val, label]) =>
    tr.append(
      $("button", {
        type: "button",
        class: mode === val ? "a" : "",
        onclick: () => {
          mode = val;
          render();
        }
      }, label)
    )
  );

  const un = $("input", {
    id: "un",
    type: "text",
    maxlength: staff ? 80 : 40,
    autocomplete: "off"
  });
  const ct = $("input", {
    id: "ct",
    type: staff ? "password" : "email",
    maxlength: staff ? 128 : 100,
    autocomplete: staff ? "current-password" : "email"
  });

  const fu = fld(
    staff ? "Nama Puskesmas" : "Nama pengguna",
    un,
    staff ? "Contoh: Puskesmas Karang Setra" : "Nama panggilan masyarakat"
  );
  const fc = fld(
    staff ? "Password" : "Email",
    ct,
    staff ? "Masukkan password petugas." : "Masukkan email yang digunakan untuk login."
  );

  const go = () => {
    const u = un.value.trim();
    const k = ct.value.trim();
    const emailOK = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(k);
    const rules = [
      [fu, staff ? (u.length >= 3 ? "" : "Masukkan nama Puskesmas.") : u.length >= 2 ? "" : "Masukkan nama pengguna."],
      [fc, staff ? (k ? "" : "Masukkan password petugas.") : emailOK ? "" : "Masukkan email yang valid."]
    ];
    if (!validate(rules)) return;

    const id = mode + ":" + (staff ? u : k).toLowerCase();
    db.users[id] = Object.assign({ profile: null, logs: [] }, db.users[id], {
      u,
      contact: staff ? "" : k,
      role: mode
    });
    sess = id;
    store();
    syncToSheet("login", db.users[id], {});
    try {
      localStorage.setItem(SESSION_KEY, id);
    } catch (e) { }
    page = staff ? "sdash" : "home";
    render();
  };

  const form = $("form", {
    onsubmit: (e) => {
      e.preventDefault();
      go();
    }
  });
  add(form, fu, fc, $("button", { class: "btn w", type: "submit" }, "Masuk →"));

  add(
    lp,
    $("div", { class: "eb" }, "Selamat datang"),
    $("h2", { style: "margin:6px 0" }, "Masuk ke SEBAYA"),
    $(
      "p",
      { class: "mu" },
      staff
        ? "Masuk petugas menggunakan nama Puskesmas dan password."
        : "Masyarakat masuk menggunakan nama pengguna dan email. Tidak ada kolom password."
    ),
    tr,
    form,
    $(
      "p",
      { class: "note" },
      staff
        ? "Prototype lokal: password belum diverifikasi oleh server. Jangan gunakan untuk data nyata."
        : "Data simulasi tersimpan di perangkat ini. Masyarakat masuk menggunakan email, tanpa password."
    )
  );

  return add($("div", { class: "lw" }), li, lp);
}

/* shell */
function shell(u) {
  const staff = u.role === "petugas";
  const nav = staff ? SN : CN;
  const go = (p) => () => {
    page = p;
    render();
  };

  const sb = $("aside", { class: "sb" });
  add(
    sb,
    add(
      $("div", { class: "brand" }),
      $("div", { class: "bm" }, "S"),
      add($("div"), document.createTextNode("SEBAYA"), $("div", { class: "bs" }, "SIMULASI NERS"))
    ),
    $("div", { class: "nl" }, "Menu")
  );
  nav.forEach(([p, icon, label]) =>
    sb.append(
      add(
        $("button", { class: "nb" + (page === p ? " a" : ""), type: "button", onclick: go(p) }),
        $("span", {}, icon),
        document.createTextNode(label)
      )
    )
  );
  sb.append(
    add(
      $("div", { style: "margin-top:auto" }),
      add(
        $("button", { class: "nb", type: "button", onclick: tgSnd }),
        $("span", {}, snd ? "🔊" : "🔇"),
        document.createTextNode(snd ? "Suara aktif" : "Suara mati")
      ),
      add(
        $("button", { class: "nb", type: "button", onclick: logout }),
        $("span", {}, "↪"),
        document.createTextNode("Keluar")
      )
    )
  );

  const mh = add(
    $("header", { class: "mh" }),
    add(
      $("div", { class: "brand", style: "font-size:18px" }),
      $("div", { class: "bm", style: "width:30px;height:30px" }, "S"),
      document.createTextNode("SEBAYA")
    ),
    add($("div", { class: "row", style: "margin:0" }), btn(snd ? "🔊" : "🔇", "gh", tgSnd), btn("Keluar", "gh", logout))
  );

  const m = $("main", { class: "main" });
  m.append(
    add(
      $("div", { class: "tb" }),
      $("h2", {}, "Halo, " + u.u + "!"),
      $("p", {}, staff ? "Pantau data pengguna simulasi." : "Catat kebiasaan dan motivasimu hari ini.")
    )
  );

  if (page !== "home") m.append(art(staff ? (page === "sdata" ? "riwayat" : "grafik") : page));

  const views = { home, riwayat, craving, motivasi, grafik, terapi, money };
  m.append(staff ? (page === "sdata" ? sData() : sDash()) : (views[page] || home)(u));
  m.append($("p", { class: "note" }, "Hasil hanya pencatatan simulasi, bukan diagnosis."));

  const bn = $("nav", { class: "bn" });
  nav.forEach(([p, icon, label]) =>
    bn.append(add($("button", { class: page === p ? "a" : "", type: "button", onclick: go(p) }), $("b", {}, icon), document.createTextNode(label)))
  );

  return add($("div"), sb, mh, m, bn);
}

function logout() {
  sess = null;
  sheetState.users = null;
  sheetState.error = "";
  try {
    localStorage.removeItem(SESSION_KEY);
  } catch (e) { }
  render();
}

/* masyarakat */
function home(u) {
  const c = last(u, "c");
  const m = last(u, "m");
  const b = last(u, "b");
  const t = u.logs.filter((x) => x.k === "t").length;
  const w = $("div");

  const h = add(
    $("section", { class: "hero" }),
    add(
      $("div"),
      $("div", { class: "eb" }, "Halo, teman Sebi! ✨"),
      $("h1", {}, "Yuk catat harimu. Kamu hebat sudah mau mencoba!"),
      $(
        "p",
        {},
        "Isi riwayat, ukur keinginan, pilih motivasi, lalu tenangkan diri dengan SEFT. Musik lembut menemani saat kamu mengisi 🎶"
      ),
      btn("Isi riwayat →", "", () => {
        page = "riwayat";
        render();
      })
    )
  );

  const g = $("div", { class: "grid g4" });
  add(
    g,
    stat("💜", c ? c.v + "/10" : "—", "Keinginan terakhir"),
    stat("📒", b ? b.v + " batang" : "—", "Rokok hari ini"),
    stat("⭐", m ? m.v + "/7" : "—", "Motivasi tertinggi"),
    stat("🧘", t, "Sesi SEFT")
  );

  const q = $("div", { class: "q", style: "margin-top:14px" });
  [
    ["riwayat", "📒", "Riwayat saya"],
    ["craving", "💜", "Skala keinginan"],
    ["motivasi", "⭐", "Ceklis motivasi"],
    ["grafik", "📈", "Lihat grafik"],
    ["terapi", "🧘", "Terapi SEFT"],
    ["money", "💰", "Hemat uang"]
  ].forEach(([pg, icon, label]) =>
    q.append(
      add(
        $("button", {
          type: "button",
          onclick: () => {
            page = pg;
            render();
          }
        }),
        $("b", {}, icon),
        document.createTextNode(label)
      )
    )
  );

  return add(w, art("home"), h, g, q);
}

function riwayat(u) {
  const p = u.profile || {};
  const yr = new Date().getFullYear();
  const w = $("div");
  const c = $("section", { class: "card" });
  add(c, $("h3", {}, "Riwayat Saya"), $("p", {}, "Gunakan kode/inisial, bukan nama lengkap."));

  const I = {
    al: $("input", { id: "al", type: "text", maxlength: 20, autocomplete: "off" }),
    ag: $("input", { id: "ag", type: "number", inputmode: "numeric" }),
    sn: $("input", { id: "sn", type: "number", inputmode: "numeric" }),
    it: sel("it", INTRO),
    ty: sel("ty", TYPES),
    av: $("input", { id: "av", type: "number", inputmode: "numeric" }),
    td: $("input", { id: "td", type: "number", inputmode: "numeric" })
  };

  I.al.value = p.alias || "";
  I.ag.value = p.age || "";
  I.sn.value = p.since || "";
  I.it.value = p.intro || "";
  I.ty.value = p.type || "";
  I.av.value = p.avg || "";
  I.td.value = p.today != null ? p.today : "";

  const F = {
    al: fld("Kode / inisial", I.al, "Contoh: R-01"),
    ag: fld("Usia (tahun)", I.ag),
    sn: fld("Mulai merokok sejak tahun", I.sn, "Contoh: " + (yr - 2)),
    it: fld("Mengenal rokok dari siapa", I.it),
    ty: fld("Jenis rokok", I.ty),
    av: fld("Rata-rata per hari (batang)", I.av),
    td: fld("Hari ini merokok (batang)", I.td, "Boleh 0 jika tidak merokok hari ini.")
  };

  add(
    c,
    F.al,
    add($("div", { class: "grid g2" }), F.ag, F.sn),
    F.it,
    F.ty,
    add($("div", { class: "grid g2" }), F.av, F.td)
  );

  c.append(
    btn("Simpan riwayat", "w", () => {
      const age = Number(I.ag.value);
      const al = I.al.value.trim();
      const errs = {
        al: /^[A-Za-z0-9 ._-]{2,20}$/.test(al) ? "" : "Isi 2–20 karakter (huruf/angka).",
        ag: numChk(I.ag.value, { max: 100 }),
        sn: numChk(I.sn.value, { min: 1950, max: yr }),
        it: I.it.value ? "" : "Wajib dipilih.",
        ty: I.ty.value ? "" : "Wajib dipilih.",
        av: numChk(I.av.value, { max: 200 }),
        td: numChk(I.td.value, { pos: false, max: 200 })
      };
      if (!errs.ag && !errs.sn && Number(I.sn.value) < yr - age) {
        errs.sn = "Tahun mulai tidak sesuai dengan usia.";
      }
      if (!validate(Object.keys(F).map((k) => [F[k], errs[k]]))) return;

      u.profile = {
        alias: al,
        age,
        since: Number(I.sn.value),
        intro: I.it.value,
        type: I.ty.value,
        avg: Number(I.av.value),
        today: Number(I.td.value)
      };
      u.logs.push({ k: "b", t: Date.now(), v: u.profile.today });
      store();
      syncToSheet("riwayat", u, u.profile);
      toast("Riwayat tersimpan");
      render();
    })
  );

  w.append(c);
  return w;
}

function craving(u) {
  const w = $("div");
  const c = $("section", { class: "card" });
  const lv = last(u, "c");
  add(c, $("h3", {}, "Keinginan untuk Merokok"), $("p", {}, "Geser skala sesuai perasaanmu saat ini."));

  const r = $("input", {
    type: "range",
    min: 0,
    max: 10,
    step: 1,
    "aria-label": "Skala keinginan merokok 0 sampai 10"
  });
  r.value = lv ? lv.v : 0;
  const big = $("div", { class: "big" });
  const res = $("div", { class: "nt", role: "status" });

  const update = () => {
    const v = +r.value;
    big.textContent = FACE[v] + " " + v;
    res.textContent =
      v === 0
        ? "0 = Tidak ada keinginan merokok sama sekali"
        : v === 10
          ? "10 = Tingkat keinginan maksimum / sangat ingin merokok"
          : "Skala " + v + " dari 10";
  };
  r.addEventListener("input", update);
  update();

  add(
    c,
    big,
    r,
    add(
      $("div", { class: "sc" }),
      $("span", {}, "0 = Tidak ada keinginan merokok sama sekali"),
      $("span", {}, "10 = Tingkat keinginan maksimum / sangat ingin merokok")
    ),
    res,
    add(
      $("div", { class: "row" }),
      btn("Simpan skala", "w", () => {
        u.logs.push({ k: "c", t: Date.now(), v: +r.value });
        store();
        syncToSheet("keinginan", u, { score: +r.value });
        toast("Skala tersimpan");
        render();
      })
    )
  );
  w.append(c);
  return w;
}

function motivasi(u) {
  const w = $("div");
  const c = $("section", { class: "card" });
  const lv = last(u, "m");
  const pre = lv ? lv.sel || [lv.v] : [];
  add(
    c,
    $("h3", {}, "Motivasi Berhenti Merokok"),
    $("p", {}, "Centang pernyataan yang paling sesuai dengan kondisi saat ini. Skor mengikuti nomor tertinggi yang dipilih.")
  );

  const bx = [];
  const er = $("small", { class: "er", role: "alert" });
  const result = $("div", { class: "nt", role: "status" });

  const show = () => {
    er.textContent = "";
    const selected = bx.map((b, i) => (b.checked ? i + 1 : 0)).filter(Boolean);
    const v = Math.max(0, ...selected);
    result.textContent =
      v === 0
        ? "Pilih pernyataan untuk melihat kategori motivasi."
        : `Skor ${v} — Motivasi ${motivationLevel(v)}`;
  };

  MOT.forEach((t, i) => {
    const b = $("input", { type: "checkbox" });
    b.checked = pre.includes(i + 1);
    b.addEventListener("change", show);
    bx.push(b);
    c.append(add($("label", { class: "opt" }), b, $("span", {}, i + 1 + ". " + t)));
  });

  show();
  add(
    c,
    er,
    result,
    add(
      $("div", { class: "row" }),
      btn("Pilih semua / kosongkan", "s", () => {
        const all = bx.every((b) => b.checked);
        bx.forEach((b) => {
          b.checked = !all;
        });
        show();
      }),
      btn("Simpan ceklis", "", () => {
        const selected = bx.map((b, i) => (b.checked ? i + 1 : 0)).filter(Boolean);
        if (!selected.length) {
          er.textContent = "Pilih minimal satu jawaban.";
          return;
        }
        const v = Math.max(...selected);
        u.logs.push({ k: "m", t: Date.now(), v, sel: selected });
        store();
        syncToSheet("motivasi", u, { score: v, level: motivationLevel(v), selected });
        toast("Jawaban tersimpan");
        render();
      })
    )
  );
  w.append(c);
  return w;
}

function grafik(u) {
  const w = $("div");
  const series = (k) =>
    u.logs
      .filter((x) => x.k === k)
      .slice(-14)
      .map((x) => ({ l: fmt(x.t), v: x.v }));
  const b = series("b");

  add(
    w,
    head("Grafik Perkembangan", "Pantau catatan rokok, keinginan, dan motivasi."),
    cc("Batang rokok per catatan", "Dari isian 'hari ini'.", b, Math.max(5, Math.ceil(Math.max(0, ...b.map((x) => x.v)))), "bar"),
    cc("Keinginan merokok (0–10)", "0 = tidak ada keinginan; 10 = maksimum.", series("c"), 10, "line"),
    cc("Tahap motivasi (1–7)", "Nomor tertinggi yang dicentang; makin tinggi, motivasi makin kuat.", series("m"), 7, "line")
  );

  const m = last(u, "m");
  if (m) {
    w.append(
      $(
        "div",
        { class: "nt" },
        "Skor motivasi terakhir: " +
        m.v +
        " — " +
        motivationLevel(m.v) +
        ". Dipilih: " +
        (m.sel || [m.v]).join(", ")
      )
    );
  }
  return w;
}

const SEFT_VIDEO_SRC = "seft-video.mp4";

function terapi(u) {
  const w = head(
    "Terapi SEFT",
    "Ikuti panduan gerakan SEFT melalui video berikut. Lakukan dengan nyaman dan hentikan jika terasa tidak nyaman."
  );
  const c = $("section", { class: "card pl" });
  const v = $("video", {
    class: "seft-video",
    controls: true,
    playsinline: true,
    preload: "metadata",
    src: SEFT_VIDEO_SRC
  });
  let sessionLogged = false;
  v.addEventListener("play", musicOff);
  v.addEventListener("ended", () => {
    if (sessionLogged) return;
    sessionLogged = true;
    u.logs.push({ k: "t", t: Date.now() });
    store();
    syncToSheet("terapi", u, { completed: true });
    toast("Sesi SEFT selesai dicatat");
  });

  add(
    c,
    $("h3", {}, "Video panduan gerakan SEFT"),
    v,
    $(
      "p",
      {},
      "Duduk dengan nyaman, ikuti tahapan persiapan dan ketukan pada titik tubuh sesuai panduan video. Kamu bisa menjeda atau mengulang video kapan saja."
    ),
    $(
      "div",
      { class: "nt" },
      "SEFT merupakan latihan relaksasi pendamping, bukan pengganti bantuan tenaga kesehatan atau konseling berhenti merokok."
    )
  );
  w.append(c);

  const info = $("details", { class: "card" });
  add(
    info,
    $("summary", {}, "Tentang SEFT"),
    $(
      "p",
      {},
      "SEFT (Spiritual Emotional Freedom Technique) menggunakan relaksasi, afirmasi, dan ketukan ringan pada titik tubuh. Ikuti video sesuai kenyamananmu."
    )
  );
  w.append(info);
  return w;
}

function money(u) {
  const p = u.profile;
  const M = Object.assign(
    { price: 30000, sticks: 20, usual: p ? p.avg : 10, now: p ? p.today : 0, start: "", goal: "", goalAmt: "" },
    u.money || {}
  );
  const w = head("Hemat Uang 💰", "Hitung uang yang tersimpan saat rokok berkurang, lalu pantau target tabunganmu.");
  const c = $("section", { class: "card" });
  const out = $("div");
  const Rp = (x) => "Rp " + Math.round(x).toLocaleString("id-ID");
  const today = localDateStr();
  const ni = (id, v) => $("input", { id, type: "number", inputmode: "decimal", value: String(v) });

  const I = {
    pr: ni("pr", M.price),
    sk: ni("sk", M.sticks),
    us: ni("us", M.usual),
    nw: ni("nw", M.now),
    gn: $("input", { id: "gn", type: "text", maxlength: 30, value: M.goal }),
    ga: ni("ga", M.goalAmt)
  };
  const F = {
    pr: fld("Harga satu bungkus (Rp)", I.pr),
    sk: fld("Jumlah batang per bungkus", I.sk),
    us: fld("Rokok per hari sebelumnya (batang)", I.us, p ? "Terisi dari Riwayat Saya." : ""),
    nw: fld("Rokok per hari sekarang (batang)", I.nw, "Isi 0 jika sudah berhenti."),
    gn: fld("Tujuan tabungan (opsional)", I.gn, "Contoh: pulsa, sepatu, liburan"),
    ga: fld("Target tabungan (Rp, opsional)", I.ga)
  };

  const calc = () => {
    const us = +I.us.value;
    const nw = +I.nw.value;
    const errs = {
      pr: numChk(I.pr.value, { max: 1e7 }),
      sk: numChk(I.sk.value, { max: 100 }),
      us: numChk(I.us.value, { max: 200 }),
      nw: numChk(I.nw.value, { pos: false, max: 200 }),
      gn: "",
      ga: I.ga.value === "" ? "" : numChk(I.ga.value, { max: 1e10 })
    };
    if (!errs.us && !errs.nw && nw > us) errs.nw = "Tidak boleh lebih dari jumlah sebelumnya.";
    if (!validate(Object.keys(F).map((k) => [F[k], errs[k]]))) {
      out.replaceChildren();
      return false;
    }

    const pr = +I.pr.value;
    const sk = +I.sk.value;
    const d = ((us - nw) * pr) / sk;
    const g = $("div", { class: "grid g2" });
    out.replaceChildren();

    [
      ["📅", "Per hari", d],
      ["🗓️", "Per minggu", d * 7],
      ["🌙", "Per bulan", d * 30],
      ["🎁", "Per tahun", d * 365]
    ].forEach(([icon, label, val]) => g.append(stat(icon, Rp(val), label)));

    const pts = [
      ["1 mgg", 7],
      ["1 bln", 30],
      ["3 bln", 90],
      ["6 bln", 180],
      ["1 thn", 365]
    ].map(([l, n]) => ({ l, v: Math.round((d * n) / 100) / 10 }));

    add(
      out,
      g,
      $("div", { style: "height:12px" }),
      cc("Tabungan seiring waktu", "Dalam ribu rupiah (perkiraan).", d > 0 ? pts : [], Math.max(1, Math.ceil((d * 365) / 1000)), "bar"),
      $(
        "div",
        { class: "nt" },
        "Sebelumnya sekitar " +
        Rp((us * pr * 30) / sk) +
        "/bulan untuk rokok; sekarang sekitar " +
        Rp((nw * pr * 30) / sk) +
        "/bulan." +
        (d > 0
          ? " Hematmu per bulan setara ±" + Math.floor((d * 30) / 15000) + " porsi bakso 🍜 (anggaran Rp15.000/porsi)."
          : " Kurangi jumlah batang untuk mulai berhemat.")
      )
    );

    const ga = +I.ga.value;
    if (ga > 0 && d > 0) {
      const el = M.start ? Math.max(0, Math.floor((Date.now() - new Date(M.start + "T00:00:00")) / 864e5)) : 0;
      const got = Math.min(ga, d * el);
      const days = Math.ceil(ga / d);
      const pc = Math.round((got / ga) * 100);
      const gc = $("section", { class: "card", style: "margin-top:12px" });
      add(
        gc,
        $("h3", {}, "🎯 " + (I.gn.value.trim() || "Target tabunganku")),
        add($("div", { class: "bar2" }), $("i", { style: "width:" + pc + "%" })),
        $(
          "p",
          {},
          (M.start
            ? "Terkumpul ±" + Rp(got) + " dari " + Rp(ga) + " (" + pc + "%), hari ke-" + el + ". "
            : "Simpan perhitungan untuk mulai memantau hari. ") +
          "Butuh sekitar " +
          days +
          " hari (" +
          Math.ceil(days / 30) +
          " bulan) bila konsisten." +
          (pc >= 100 ? " 🎉 Target tercapai!" : "")
        )
      );
      if (u.money) {
        gc.append(
          btn("Mulai ulang hitungan hari", "gh", () => {
            u.money.start = today;
            store();
            toast("Hitungan dimulai dari hari ini");
            render();
          })
        );
      }
      out.append(gc);
    }
    return true;
  };

  add(
    c,
    $("h3", {}, "Hitung hematmu"),
    add($("div", { class: "grid g2" }), F.pr, F.sk),
    add($("div", { class: "grid g2" }), F.us, F.nw),
    F.gn,
    F.ga,
    btn("Simpan & mulai pantau", "w", () => {
      if (!calc()) return;
      u.money = {
        price: +I.pr.value,
        sticks: +I.sk.value,
        usual: +I.us.value,
        now: +I.nw.value,
        goal: I.gn.value.trim(),
        goalAmt: I.ga.value === "" ? "" : +I.ga.value,
        start: M.start || today
      };
      store();
      syncToSheet(
        "hemat",
        u,
        Object.assign({ dailySaving: Math.round(((u.money.usual - u.money.now) * u.money.price) / u.money.sticks) }, u.money)
      );
      toast("Perhitungan tersimpan");
      render();
    })
  );

  Object.values(I).forEach((inp) => inp.addEventListener("input", calc));
  calc();
  return add(w, c, out);
}

/* petugas */
const sheetState = { loading: false, users: null, error: "", updatedAt: "" };

function loadSheetViaJsonp() {
  return new Promise((resolve, reject) => {
    const cbName = "__sebayaSheetCb_" + Date.now();
    const script = document.createElement("script");
    const timer = setTimeout(() => {
      cleanup();
      reject(new Error("Timeout"));
    }, 12000);

    function cleanup() {
      clearTimeout(timer);
      delete window[cbName];
      script.remove();
    }

    window[cbName] = (res) => {
      cleanup();
      resolve(res);
    };
    script.onerror = () => {
      cleanup();
      reject(new Error("JSONP gagal"));
    };
    script.src = SHEET_URL + "?action=getData&callback=" + cbName;
    document.head.appendChild(script);
  });
}

function fetchSheetData(force) {
  if (!SHEET_URL) return;
  if (sheetState.loading) return;
  if (!force && sheetState.users) return;
  sheetState.loading = true;
  sheetState.error = "";
  fetch(SHEET_URL + "?action=getData")
    .then((r) => {
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.json();
    })
    .catch(() => loadSheetViaJsonp())
    .then((res) => {
      if (!res || !res.ok || !Array.isArray(res.users)) {
        throw new Error((res && res.error) || "Format respons tidak valid");
      }
      sheetState.users = res.users;
      sheetState.updatedAt = res.updatedAt || "";
      sheetState.loading = false;
      render();
    })
    .catch(() => {
      sheetState.loading = false;
      sheetState.error = "Belum bisa membaca dari Google Sheet (pastikan Apps Script sudah di-deploy sebagai New version). Menampilkan data lokal.";
      render();
    });
}

function sheetBanner() {
  const box = $("div", { class: "nt", style: "margin-bottom:14px;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap" });
  let msg = "Sumber data: perangkat lokal.";
  if (sheetState.loading) msg = "Memuat data masyarakat dari Google Sheet...";
  else if (sheetState.users) msg = "Sumber data: Google Sheet (langsung)" + (sheetState.updatedAt ? " • Diperbarui " + fmtL(sheetState.updatedAt) : "");
  else if (sheetState.error) msg = sheetState.error;
  add(
    box,
    $("span", {}, msg),
    btn(sheetState.loading ? "Memuat..." : "🔄 Muat ulang dari Google Sheet", "s", () => {
      sheetState.error = "";
      fetchSheetData(true);
      render();
    })
  );
  return box;
}

const mus = () => sheetState.users || Object.values(db.users).filter((x) => x.role === "masyarakat");
const avg = (arr) => (arr.length ? (arr.reduce((s, x) => s + x, 0) / arr.length).toFixed(1) : "–");

function sDash() {
  const us = mus();
  const w = head("Dashboard Petugas", "Ringkasan transparan seluruh data masyarakat dari Google Sheet.", 1);
  w.append(sheetBanner());
  const g = $("div", { class: "grid g3" });
  add(
    g,
    stat("♙", us.length, "Pengguna"),
    stat("♡", avg(us.map((x) => last(x, "c")).filter(Boolean).map((x) => x.v)), "Rerata keinginan"),
    stat("▥", avg(us.filter((x) => x.profile).map((x) => x.profile.avg)), "Rerata batang/hari")
  );
  w.append(g);

  const d = [1, 2, 3, 4, 5, 6, 7].map((n) => ({
    l: String(n),
    v: us.filter((x) => {
      const m = last(x, "m");
      return m && (m.sel || [m.v]).includes(n);
    }).length
  }));

  add(
    w,
    $("div", { style: "height:14px" }),
    cc(
      "Sebaran tahap motivasi",
      "Jumlah pengguna per pilihan motivasi terakhir.",
      d.some((x) => x.v) ? d : [],
      Math.max(3, ...d.map((x) => x.v)),
      "bar"
    ),
    cc(
      "Keinginan terakhir per pengguna",
      "Skala 0–10.",
      us
        .filter((x) => last(x, "c"))
        .map((x) => ({ l: x.u.slice(0, 5), v: last(x, "c").v })),
      10,
      "bar"
    )
  );
  return w;
}

function sData() {
  const us = mus();
  const w = head("Data Pengguna", "Visualisasi grafik data masyarakat dan unduhan CSV.", 1);
  w.append(sheetBanner());

  const shortName = (u) => (u.u || u.contact || "User").slice(0, 6);
  const rokokPts = us
    .filter((x) => x.profile)
    .map((x) => ({ l: shortName(x), v: Number(x.profile.today) || 0 }));
  const keinginanPts = us
    .filter((x) => last(x, "c"))
    .map((x) => ({ l: shortName(x), v: last(x, "c").v }));
  const motivasiPts = us
    .filter((x) => last(x, "m"))
    .map((x) => ({ l: shortName(x), v: last(x, "m").v }));
  const seftPts = us
    .map((x) => ({ l: shortName(x), v: (x.logs || []).filter((l) => l.k === "t").length }))
    .filter((p) => p.v > 0);
  const hematPts = us
    .filter((x) => x.money && x.money.dailySaving > 0)
    .map((x) => ({ l: shortName(x), v: Math.round(x.money.dailySaving / 100) / 10 }));

  const typeLabels = {
    "Rokok kretek": "Kretek",
    "Rokok putih (filter)": "Putih",
    "Rokok elektrik / vape": "Vape",
    "Rokok linting": "Linting",
    Lainnya: "Lainnya"
  };
  const jenisPts = TYPES.map((t) => ({
    l: typeLabels[t] || t,
    v: us.filter((x) => x.profile && x.profile.type === t).length
  }));

  add(
    w,
    cc(
      "Rokok hari ini per pengguna",
      "Jumlah batang rokok yang dicatat hari ini.",
      rokokPts,
      Math.max(5, ...rokokPts.map((p) => p.v)),
      "bar"
    ),
    cc(
      "Skala keinginan per pengguna (0–10)",
      "Skor keinginan merokok terakhir tiap pengguna.",
      keinginanPts,
      10,
      "bar"
    ),
    cc(
      "Skor motivasi per pengguna (1–7)",
      "Tahap motivasi tertinggi yang dicentang tiap pengguna.",
      motivasiPts,
      7,
      "bar"
    ),
    cc(
      "Sebaran jenis rokok",
      "Jumlah pengguna berdasarkan jenis rokok yang dikonsumsi.",
      jenisPts.some((p) => p.v > 0) ? jenisPts : [],
      Math.max(3, ...jenisPts.map((p) => p.v)),
      "bar"
    ),
    cc(
      "Hemat uang per hari (ribu Rp)",
      "Perkiraan penghematan harian per pengguna.",
      hematPts,
      Math.max(5, Math.ceil(Math.max(0, ...hematPts.map((p) => p.v)))),
      "bar"
    ),
    cc(
      "Sesi terapi SEFT selesai",
      "Jumlah sesi video SEFT yang diselesaikan per pengguna.",
      seftPts,
      Math.max(3, ...seftPts.map((p) => p.v)),
      "bar"
    )
  );

  const H = [
    "Pengguna",
    "Kontak",
    "Kode",
    "Usia",
    "Sejak",
    "Pengenal",
    "Jenis",
    "Rerata/hari",
    "Hari ini",
    "Keinginan",
    "Motivasi",
    "Sesi SEFT",
    "Hemat/hari",
    "Update"
  ];
  const R = us.map((x) => {
    const p = x.profile || {};
    const cLog = last(x, "c");
    const mLog = last(x, "m");
    const seftCount = (x.logs || []).filter((l) => l.k === "t").length;
    const mData = x.money || {};
    const latest = (x.logs || [])[(x.logs || []).length - 1];
    return [
      x.u,
      x.contact,
      p.alias || "",
      p.age ?? "",
      p.since ?? "",
      p.intro || "",
      p.type || "",
      p.avg ?? "",
      p.today ?? "",
      cLog ? cLog.v : "",
      mLog ? mLog.v + " (" + motivationLevel(mLog.v) + ")" : "",
      seftCount,
      mData.dailySaving != null ? mData.dailySaving : "",
      latest ? fmtL(latest.t) : ""
    ];
  });

  const det = $("details", { class: "card" });
  det.append($("summary", {}, "Lihat tabel detail & ekspor CSV"));
  if (!R.length) {
    det.append($("p", {}, "Belum ada data pengguna masyarakat."));
  } else {
    const tb = $("table");
    const tr = $("tr");
    H.forEach((h) => tr.append($("th", {}, h)));
    tb.append(add($("thead"), tr));
    const bd = $("tbody");
    R.forEach((row) => {
      const t = $("tr");
      row.forEach((val) => t.append($("td", {}, String(val))));
      bd.append(t);
    });
    tb.append(bd);
    det.append(add($("div", { class: "tw", style: "margin-top:10px" }), tb));
  }

  const csv = () => {
    const q = (v) => {
      let s = String(v);
      if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
      return '"' + s.replace(/"/g, '""') + '"';
    };
    const url = URL.createObjectURL(
      new Blob(["\ufeff" + [H, ...R].map((r) => r.map(q).join(",")).join("\r\n")], {
        type: "text/csv;charset=utf-8"
      })
    );
    const a = $("a", { href: url, download: "sebaya-data-simulasi.csv" });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  det.append(
    add(
      $("div", { class: "row" }),
      btn("Unduh CSV (Excel/Sheets)", "", csv),
      btn("Hapus data lokal", "d", () => {
        if (confirm("Hapus SEMUA data pengguna masyarakat yang tersimpan di perangkat ini? (Data di Google Sheet tidak ikut terhapus.)")) {
          Object.values(db.users)
            .filter((x) => x.role === "masyarakat")
            .forEach((x) => {
              x.profile = null;
              x.logs = [];
              x.money = null;
            });
          store();
          syncToSheet("hapus_data", db.users[sess], { scope: "lokal_perangkat" });
          toast("Data lokal dihapus");
          render();
        }
      })
    )
  );
  w.append(det);
  return w;
}

function render() {
  root.replaceChildren();
  const u = db.users[sess];
  if (!u) {
    musicOff();
    root.append(loginView());
    return;
  }
  if (u.role === "petugas" && !SN.some((x) => x[0] === page)) page = "sdash";
  if (u.role === "petugas" && !sheetState.users && !sheetState.loading && !sheetState.error) {
    fetchSheetData(false);
  }
  if (u.role !== "petugas" && !CN.some((x) => x[0] === page)) page = "home";
  u.role !== "petugas" && FILL.includes(page) ? musicOn() : musicOff();
  root.append(shell(u));
  window.scrollTo(0, 0);
}

render();
