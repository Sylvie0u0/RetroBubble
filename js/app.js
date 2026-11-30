"use strict";
// RetroBubble 演示页。设置都存在这台设备的 localStorage 里，没有服务器。
const $ = (s) => document.querySelector(s);
const store = {
  get(k, d) { try { return localStorage.getItem(k) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch {} },
  del(k) { try { localStorage.removeItem(k); } catch {} },
};
function escapeHtml(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
let toastTimer;
function toast(t) {
  const el = $("#toast"); el.textContent = t; el.hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { el.hidden = true; }, 2000);
}

// ======================================================================
// 果冻气泡：给一个底色，算出渐变、描边、文字颜色、尾巴（SVG）。名字是我们自己起的。
// ======================================================================
const BUBBLES = [
  ["ice", "冰蓝", "#5c9cf5"], ["sms", "短信绿", "#62c655"], ["graphite", "石墨灰", "#d4d4d4"], ["silver", "银白", "#eef1f5"],
  ["sakura", "樱花粉", "#f49cc2"], ["peach", "蜜桃", "#f6ad86"], ["lavender", "薰衣草", "#c3b2f2"], ["periwinkle", "长春花", "#93aaf0"],
  ["grape", "葡萄紫", "#7a6fe0"], ["lake", "湖水", "#7fcdf2"], ["mint", "薄荷", "#8fe0c2"], ["lime", "青柠", "#b9e57e"],
  ["lemon", "柠檬", "#f4e06a"], ["cream", "奶油", "#f1ebc4"], ["midnight", "午夜蓝", "#34478f"],
];

function hexHsl(hex) {
  const n = parseInt(hex.slice(1), 16), r = (n >> 16 & 255) / 255, g = (n >> 8 & 255) / 255, b = (n & 255) / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  let h = 0, sat = 0;
  if (d) {
    sat = d / (1 - Math.abs(2 * l - 1));
    h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h = (h * 60 + 360) % 360;
  }
  return [h, sat * 100, l * 100];
}
// spec 可以是 BUBBLES 里的名字，也可以是 #rrggbb
function bubbleHex(spec) {
  const hit = BUBBLES.find((b) => b[0] === spec);
  return hit ? hit[2] : (/^#[0-9a-f]{6}$/i.test(spec || "") ? spec : "#5c9cf5");
}
function bubbleVars(side, spec, op = 100) {
  const [h, sat, l] = hexHsl(bubbleHex(spec)), a = Math.max(.3, Math.min(1, op / 100));
  const H = h.toFixed(0);
  const c = (dl, ds = 1) => `hsla(${H}, ${Math.min(100, sat * ds).toFixed(0)}%, ${Math.max(4, Math.min(98, l + dl)).toFixed(0)}%, ${a})`;
  // 上浅下深一路过渡（那时候的果冻感），高光另外画在 CSS 里
  const top = c(Math.min(24, 96 - l), .9), mid = c(Math.min(10, 94 - l)), base = c(-1);
  const bd = `hsla(${H}, ${Math.min(100, sat * .75).toFixed(0)}%, ${Math.max(10, l - 26).toFixed(0)}%, .85)`;
  // 亮的底色配黑字，暗的配白字（午夜蓝、葡萄紫）
  const dark = l < 52 && !(h > 40 && h < 200 && l > 40);
  // 尾巴：贴在气泡右下角（那个角是直角），盖住那一小段边框，从边框往外弯出去
  const tail = `url("data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 10 15'><path d='M0 0H1C1 7.5 3.6 12.2 9.6 14.5V15H0Z' fill='${base}'/>` +
    `<path d='M.5 0C.5 7.8 3.2 12.6 9.6 14.5L0 14.5' fill='none' stroke='${bd}' stroke-width='1'/></svg>`)}")`;
  const S = Math.min(100, sat).toFixed(0);
  return {
    [`--${side}-bg`]: `linear-gradient(${top}, ${mid} 45%, ${base})`,
    [`--${side}-gloss`]: (0.78 * a).toFixed(2),
    [`--${side}-bd`]: bd,
    [`--${side}-tx`]: dark ? "#fff" : "#111",
    [`--${side}-ts`]: dark ? "0 -1px 0 rgba(0,0,0,.35)" : "0 1px 0 rgba(255,255,255,.45)",
    [`--${side}-act`]: dark ? "rgba(255,255,255,.75)" : "rgba(17,17,17,.6)",
    [`--${side}-tail`]: tail,
    // "发送"按钮跟着我的气泡变色
    ...(side === "me" ? {
      "--send-bg": `linear-gradient(hsl(${H}, ${S}%, ${Math.min(80, l + 14).toFixed(0)}%), hsl(${H}, ${S}%, ${Math.max(30, l - 12).toFixed(0)}%) 50%, ` +
        `hsl(${H}, ${S}%, ${Math.max(24, l - 20).toFixed(0)}%) 51%, hsl(${H}, ${S}%, ${Math.max(26, l - 16).toFixed(0)}%))`,
      "--send-bd": `hsl(${H}, ${Math.min(100, sat * .7).toFixed(0)}%, ${Math.max(14, l - 36).toFixed(0)}%)`,
    } : {}),
  };
}

// ======================================================================
// 外观设置
// ======================================================================
const DEFAULTS = { me: "ice", him: "graphite", op: 100, wall: "default", font: "pingfang", splash: 1, name: "他" };
const look = { s: { ...DEFAULTS }, side: "me" };
try { Object.assign(look.s, JSON.parse(store.get("rb-look", "{}"))); } catch {}

function applyLook() {
  const s = look.s, d = document.documentElement;
  const vars = { ...bubbleVars("me", s.me, s.op), ...bubbleVars("him", s.him, s.op) };
  const photo = store.get("rb-wall-photo", "");
  if (s.wall === "photo" && photo) vars["--wall"] = `url("${photo}")`;
  d.dataset.wall = s.wall === "photo" && !photo ? "default" : s.wall;
  d.dataset.font = s.font;
  const css = Object.entries(vars).map(([k, v]) => `${k}: ${v}`).join("; ");
  d.style.cssText = css;
  store.set("rb-css", css); store.set("rb-wall", d.dataset.wall); store.set("rb-font", s.font);
  store.set("rb-splash", s.splash ? "1" : "0");
  store.set("rb-look", JSON.stringify(s));
  $("#his-name-top").textContent = s.name || "他";
}
function saveLook(patch) { Object.assign(look.s, patch); applyLook(); renderLook(); }

function chipRow(box, items, current, onPick) {
  box.innerHTML = items.map(([v, t]) => `<button type="button" data-v="${v}" class="${v === current ? "on" : ""}">${t}</button>`).join("");
  box.onclick = (e) => { const b = e.target.closest("[data-v]"); if (b) onPick(b.dataset.v); };
}

function renderLook() {
  const s = look.s;
  chipRow($("#look-side"), [["me", "我的气泡"], ["him", "他的气泡"]], look.side, (v) => { look.side = v; renderLook(); });
  const cur = s[look.side];
  const list = $("#bub-list");
  list.innerHTML = "";
  for (const [key, name] of BUBBLES) {
    const v = bubbleVars("x", key);
    const b = document.createElement("button");
    b.type = "button"; b.className = "bub-opt" + (cur === key ? " on" : "");
    b.innerHTML = `<i class="bub-sw" style="background:${v["--x-bg"]};border:1px solid ${v["--x-bd"]}"></i>${name}`;
    b.addEventListener("click", () => saveLook({ [look.side]: key }));
    list.appendChild(b);
  }
  $("#bub-color").value = bubbleHex(cur);
  $("#bub-op").value = s.op; $("#bub-op-out").textContent = `${s.op}%`;
  chipRow($("#wall-chips"), [["default", "默认"], ["stripes", "细条纹"], ["linen", "亚麻"], ["photo", "我的照片"]], s.wall, (v) => {
    if (v === "photo" && !store.get("rb-wall-photo", "")) { $("#wall-file").click(); return; }
    saveLook({ wall: v });
  });
  $("#wall-photo-btn").hidden = s.wall !== "photo";
  chipRow($("#font-chips"), [["pingfang", "苹方"], ["heiti", "黑体（那时候的）"]], s.font, (v) => saveLook({ font: v }));
  $("#splash-on").checked = !!s.splash;
  $("#his-name").value = s.name === "他" ? "" : s.name;
}

$("#bub-color").addEventListener("change", (e) => saveLook({ [look.side]: e.target.value }));
$("#bub-op").addEventListener("input", (e) => saveLook({ op: Number(e.target.value) }));
$("#splash-on").addEventListener("change", (e) => saveLook({ splash: e.target.checked ? 1 : 0 }));
$("#his-name").addEventListener("change", (e) => saveLook({ name: e.target.value.trim() || "他" }));
$("#wall-photo-btn").addEventListener("click", () => $("#wall-file").click());
$("#wall-file").addEventListener("change", (e) => {
  const f = e.target.files[0]; e.target.value = "";
  if (!f) return;
  // 缩到 1200px 宽、存成 JPEG，放得进 localStorage
  const img = new Image();
  img.onload = () => {
    const k = Math.min(1, 1200 / img.width), cv = document.createElement("canvas");
    cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k);
    cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height);
    URL.revokeObjectURL(img.src);
    try { localStorage.setItem("rb-wall-photo", cv.toDataURL("image/jpeg", .82)); }
    catch { toast("照片太大，存不下"); return; }
    saveLook({ wall: "photo" }); toast("壁纸换好了");
  };
  img.onerror = () => toast("这张图打不开");
  img.src = URL.createObjectURL(f);
});
$("#reset").addEventListener("click", () => {
  for (const k of ["rb-look", "rb-css", "rb-wall", "rb-font", "rb-splash", "rb-wall-photo"]) store.del(k);
  look.s = { ...DEFAULTS }; applyLook(); renderLook(); toast("恢复默认了");
});

// ======================================================================
// 聊天（演示）：括号里的是动作描写，会显示得淡一点
// ======================================================================
const now = Date.now(), min = 60000;
let messages = [
  { role: "him", text: "（把外套搭在椅背上）今天下课早吗？", at: now - 42 * min },
  { role: "me", text: "早！三点就下了", at: now - 40 * min },
  { role: "him", text: "那我去楼下等你。", at: now - 39 * min },
  { role: "me", text: "（偷偷笑）好呀\n要不要顺路买杯奶茶", at: now - 37 * min },
  { role: "him", text: "你点，我付。（晃了晃手机）", at: now - 36 * min },
];
let typing = false;

function withActions(text) {
  // 段首、标点 / 空格后面的（…）/ (…) 算动作
  return escapeHtml(text).replace(/(^|[\s。！？!?…~～，,：:；;）)])(（[^（）]*）|\([^()]*\))/gm, '$1<span class="action">$2</span>');
}
const hhmm = (t) => new Date(t).toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" });

function render() {
  const box = $("#messages");
  let html = `<div class="day">今天 ${hhmm(messages[0].at)}</div>`;
  messages.forEach((m, i) => {
    html += `<div class="msg ${m.role}"><div class="body">${withActions(m.text)}</div>`;
    const next = messages[i + 1];
    if (!next || next.role !== m.role) html += `<div class="meta">${hhmm(m.at)}</div>`;
    html += `</div>`;
  });
  if (typing) html += `<div class="msg him"><div class="body"><span class="typing"><i></i><i></i><i></i></span></div></div>`;
  box.innerHTML = html;
  box.scrollTop = box.scrollHeight;
}

const REPLIES = ["（揉了揉你的头发）收到。", "嗯，我在听。", "（笑了一下）你今天话好多。", "好，听你的。"];
const text = $("#text"), send = $("#composer .send");
text.addEventListener("input", () => {
  send.disabled = !text.value.trim();
  text.style.height = "auto"; text.style.height = Math.min(120, text.scrollHeight) + "px";
});
$("#composer").addEventListener("submit", (e) => {
  e.preventDefault();
  const t = text.value.trim();
  if (!t) return;
  messages.push({ role: "me", text: t, at: Date.now() });
  text.value = ""; send.disabled = true; text.style.height = "";
  typing = true; render();
  setTimeout(() => {
    typing = false;
    messages.push({ role: "him", text: REPLIES[Math.floor(Math.random() * REPLIES.length)], at: Date.now() });
    render();
  }, 1400);
});
text.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.shiftKey && !e.isComposing && window.matchMedia("(hover: hover)").matches) {
    e.preventDefault(); $("#composer").requestSubmit();
  }
});

// ======================================================================
// tab
// ======================================================================
$(".tabbar").addEventListener("click", (e) => {
  const b = e.target.closest("[data-tab]"); if (!b) return;
  for (const t of document.querySelectorAll(".tab")) t.classList.toggle("active", t === b);
  for (const v of document.querySelectorAll(".view")) v.hidden = v.dataset.view !== b.dataset.tab;
  if (b.dataset.tab === "look") { b.querySelector(".tdot")?.remove(); renderLook(); }
});
$(".topbar .back").addEventListener("click", () => toast("这只是个样子 :)"));

// ======================================================================
// 组件页
// ======================================================================
let seg = "day";
const renderSeg = () => chipRow($("#demo-seg"), [["day", "日"], ["week", "周"], ["month", "月"]], seg, (v) => { seg = v; renderSeg(); });
renderSeg();
$("#open-sheet").addEventListener("click", () => { $("#sheet-wrap").hidden = false; });
$("#sheet-wrap").addEventListener("click", (e) => { if (e.target.closest("button") || e.target.id === "sheet-wrap") $("#sheet-wrap").hidden = true; });
$("#open-lock").addEventListener("click", () => splash.show());
$("#open-pad").addEventListener("click", () => pad.open());

// ======================================================================
// 输密码（演示：输满 4 位就过；1234 故意算错，看看抖一下）
// ======================================================================
const pad = {
  code: "",
  open() { this.code = ""; this.sub("随便输 4 位试试（1234 会算错）"); this.dots(); $("#site-lock").hidden = false; },
  close() { $("#site-lock").hidden = true; },
  sub(t, err) { const s = $("#sl-sub"); s.textContent = t; s.classList.toggle("err", !!err); },
  dots() { $("#sl-dots").innerHTML = Array.from({ length: 4 }, (_, i) => `<i class="${i < this.code.length ? "on" : ""}"></i>`).join(""); },
  key(k) {
    if (k === "cancel") return this.close();
    if (k === "del") { this.code = this.code.slice(0, -1); return this.dots(); }
    if (this.code.length >= 4) return;
    this.code += k; this.dots();
    if (this.code.length === 4) setTimeout(() => {
      if (this.code === "1234") {
        const d = $("#sl-dots"); d.classList.remove("shake"); void d.offsetWidth; d.classList.add("shake");
        this.code = ""; this.dots(); this.sub("密码错误，再试一次", true);
      } else { this.close(); toast("解锁了"); }
    }, 150);
  },
};
$("#sl-pad").addEventListener("click", (e) => { const b = e.target.closest("[data-k]"); if (b) pad.key(b.dataset.k); });

// ======================================================================
// 锁屏：滑动来解锁
// ======================================================================
const splash = {
  el: () => $("#splash"),
  timer: 0,
  show() {
    const el = this.el();
    el.classList.remove("unlocking"); el.style.opacity = ""; el.hidden = false;
    document.documentElement.dataset.splash = "1";
    $("#sp-knob").style.transform = "";
    this.tick(); clearInterval(this.timer); this.timer = setInterval(() => this.tick(), 10000);
    // 通知：他最后两条
    const name = look.s.name || "他";
    const his = messages.filter((m) => m.role === "him").slice(-2).reverse();
    const ago = (t) => { const m = Math.round((Date.now() - t) / 60000); return m < 1 ? "现在" : m < 60 ? `${m} 分钟前` : hhmm(t); };
    $("#sp-notes").innerHTML = his.map((m) =>
      `<div class="sp-note"><div class="ic">${escapeHtml([...name][0])}</div><div class="tx">` +
      `<div class="hd">${escapeHtml(name)}<span>${ago(m.at)}</span></div><div class="bd">${escapeHtml(m.text)}</div></div></div>`).join("");
  },
  tick() {
    const d = new Date();
    $("#sp-time").textContent = `${d.getHours() % 12 || 12}:${String(d.getMinutes()).padStart(2, "0")}`;
    $("#sp-date").textContent = `${d.getMonth() + 1}月${d.getDate()}日 星期${"日一二三四五六"[d.getDay()]}`;
  },
  unlock() {
    const el = this.el();
    clearInterval(this.timer);
    el.classList.add("unlocking");
    setTimeout(() => { el.hidden = true; el.classList.remove("unlocking"); delete document.documentElement.dataset.splash; }, 560);
  },
};
{
  const knob = $("#sp-knob"), track = $("#sp-track"), label = track.querySelector(".sp-text");
  let start = null, x = 0;
  const max = () => track.clientWidth - knob.offsetWidth - 6;
  knob.addEventListener("pointerdown", (e) => { knob.setPointerCapture(e.pointerId); start = e.clientX - x; knob.classList.remove("back"); });
  knob.addEventListener("pointermove", (e) => {
    if (start === null) return;
    x = Math.max(0, Math.min(max(), e.clientX - start));
    knob.style.transform = `translateX(${x}px)`;
    label.style.opacity = String(Math.max(0, 1 - x / (max() * 0.6)));
  });
  const end = () => {
    if (start === null) return;
    start = null;
    if (x >= max() * 0.88) { knob.style.transform = `translateX(${max()}px)`; x = 0; splash.unlock(); }
    else { knob.classList.add("back"); x = 0; knob.style.transform = ""; }
    label.style.opacity = "";
  };
  knob.addEventListener("pointerup", end);
  knob.addEventListener("pointercancel", end);
  // 离开超过 10 分钟再回来，也先锁屏
  let hiddenAt = 0;
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) { hiddenAt = Date.now(); return; }
    if (look.s.splash && hiddenAt && Date.now() - hiddenAt > 10 * 60 * 1000 && splash.el().hidden) splash.show();
  });
}

// ======================================================================
// 启动
// ======================================================================
applyLook();
render();
if (look.s.splash) splash.show(); else delete document.documentElement.dataset.splash;
