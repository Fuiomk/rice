"use strict";
const C = document.getElementById("cv");
const ctx = C.getContext("2d");
const W = 700, H = 900;
let canvasDpr = 1;

function setupCanvasDPR() {
  const nextDpr = Math.min(window.devicePixelRatio || 1, 2);
  if (canvasDpr === nextDpr && C.width === Math.round(W * nextDpr)) return;
  canvasDpr = nextDpr;
  C.width = Math.round(W * canvasDpr);
  C.height = Math.round(H * canvasDpr);
  ctx.setTransform(canvasDpr, 0, 0, canvasDpr, 0, 0);
}
setupCanvasDPR();
addEventListener("resize", () => {
  setupCanvasDPR();
  if (!state.running) draw();
}, { passive: true });

/* ---------- 4 位可选自机角色定义 ---------- */
const PLAYABLE = {
  reimu: {
    id: "reimu",
    name: "博丽灵梦",
    seal: "博丽",
    avatar: "./img/reimu-avatar.webp",
    color: "#ff8fbd",
    orbColor: "#ff657f",
    speed: 4.8,
    focusSpeed: 2.1,
    magnetBonus: 0,
    pocY: 230,
    spellName: "灵符「梦想封印」",
    desc: "<b>灵梦</b>：移动均衡，阴阳玉自动发射<b>追踪诱导弹</b>；Bomb 释放六色封印光玉清屏。",
  },
  marisa: {
    id: "marisa",
    name: "雾雨魔理沙",
    seal: "魔理",
    avatar: "./img/marisa-avatar.webp",
    color: "#ffe29a",
    orbColor: "#ffd06b",
    speed: 5.45,
    focusSpeed: 2.45,
    magnetBonus: 0,
    pocY: 225,
    spellName: "恋符「Master Spark」",
    desc: "<b>魔理沙</b>：高速高伤，八卦炉发射<b>贯通星光弹</b>；Bomb 倾泻全屏极限魔炮持续轰击！",
  },
  cirno: {
    id: "cirno",
    name: "琪露诺",
    seal: "氷精",
    avatar: "./img/cirno-avatar.webp",
    color: "#8deaff",
    orbColor: "#74dfff",
    speed: 5.05,
    focusSpeed: 2.2,
    magnetBonus: 12,
    pocY: 230,
    spellName: "冰符「Perfect Freeze」",
    desc: "<b>琪露诺</b>：广域冰锥扇面压制道中；Bomb 发动<b>完美冻结</b>将满屏弹幕化为冰晶粉碎！",
  },
  yuyuko: {
    id: "yuyuko",
    name: "西行寺幽幽子",
    seal: "幽冥",
    avatar: "./img/yuyuko-avatar.webp",
    color: "#d9a2ff",
    orbColor: "#e8b4ff",
    speed: 4.5,
    focusSpeed: 1.95,
    magnetBonus: 72,
    pocY: 280,
    spellName: "死符「华胥的永眠」",
    desc: "<b>幽幽子</b>：超大范围吸点与更低上部回收线，幽蝶僚机追尾；Bomb 唤起<b>返魂蝶舞</b>消弹化点。",
  },
};

/* ---------- Web Audio 零延迟音频引擎 + HTMLAudio 兜底 ---------- */
const AUDIO_BASE = "./th_res/audio/";
const SFX = {
  shoot:     "se_gun00.wav",
  bullet:    ["se_tan00.wav", "se_tan01.wav", "se_tan02.wav"],
  kira:      ["se_kira00.wav", "se_kira01.wav", "se_kira02.wav"],
  graze:     "se_graze.wav",
  damage:    ["se_damage00.wav", "se_damage01.wav"],
  dead:      "se_pldead00.wav",
  enemy:     "se_enep00.wav",
  bossBoom:  "se_enep01.wav",
  card:      "se_cardget.wav",
  bonus:     "se_bonus3.wav",
  charge:    "se_ch00.wav",
  slash:     "se_slash.wav",
  bomb:      "se_cat00.wav",
  timeout:   "se_timeout.wav",
  countdown: "se_timeout2.wav",
  extend:    "se_extend.wav",
  item:      "se_item00.wav",
  powerStep: "se_power0.wav",
  powerMax:  "se_powerup.wav",
  plstart:   "se_plst00.wav",
  pause:     "se_pause.wav",
  ok:        "se_ok00.wav",
  select:    "se_select00.wav",
  laser:     ["se_lazer00.wav", "se_lazer01.wav"],
};

let audioCtx = null;
let masterGain = null;
const bufferCache = new Map();
const bufferLoading = new Set();
const htmlAudioFallback = {};
const sfxCooldown = {};

let muted = false;
let masterVol = 0.75;
try {
  muted = localStorage.getItem("danmaku_mute") === "1";
  const sv = localStorage.getItem("danmaku_vol");
  if (sv !== null && !Number.isNaN(Number(sv))) {
    masterVol = Math.max(0, Math.min(1, Number(sv)));
  }
} catch (_) {}

function ensureAudioContext() {
  if (!audioCtx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try {
      audioCtx = new AC();
      masterGain = audioCtx.createGain();
      masterGain.gain.value = muted ? 0 : masterVol;
      masterGain.connect(audioCtx.destination);
    } catch (_) {
      return null;
    }
  }
  if (audioCtx.state === "suspended") {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function preloadSoundFile(file) {
  if (bufferCache.has(file) || bufferLoading.has(file)) return Promise.resolve();
  const ac = ensureAudioContext();
  if (!ac || location.protocol === "file:") return Promise.resolve();
  bufferLoading.add(file);
  return fetch(AUDIO_BASE + file)
    .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject()))
    .then((buf) => ac.decodeAudioData(buf))
    .then((decoded) => { bufferCache.set(file, decoded); })
    .catch(() => {})
    .finally(() => { bufferLoading.delete(file); });
}

let preloadedAll = false;
async function warmAudioBank() {
  ensureAudioContext();
  if (preloadedAll) return;
  preloadedAll = true;
  const allFiles = new Set();
  for (const v of Object.values(SFX)) {
    (Array.isArray(v) ? v : [v]).forEach((f) => allFiles.add(f));
  }
  for (const file of allFiles) {
    await preloadSoundFile(file);
  }
}

addEventListener("pointerdown", warmAudioBank, { once: true, passive: true });
addEventListener("keydown", warmAudioBank, { once: true });

function playFallbackAudio(file, vol) {
  if (!htmlAudioFallback[file]) {
    htmlAudioFallback[file] = [new Audio(AUDIO_BASE + file), new Audio(AUDIO_BASE + file)];
  }
  const pool = htmlAudioFallback[file];
  const a = pool.find((x) => x.paused || x.ended) || pool[0];
  a.volume = Math.max(0, Math.min(1, vol * masterVol));
  try { a.currentTime = 0; } catch (_) {}
  a.play().catch(() => {});
}

function snd(k, vol = 0.36, minGapMs = 36) {
  if (muted || masterVol <= 0.01) return;
  const now = performance.now();
  if (sfxCooldown[k] && now - sfxCooldown[k] < minGapMs) return;
  sfxCooldown[k] = now;

  const entry = SFX[k];
  if (!entry) return;
  const files = Array.isArray(entry) ? entry : [entry];
  const file = files[Math.floor(Math.random() * files.length)];

  const ac = ensureAudioContext();
  const buf = bufferCache.get(file);
  if (ac && masterGain && buf) {
    try {
      const src = ac.createBufferSource();
      const g = ac.createGain();
      src.buffer = buf;
      g.gain.value = vol;
      src.connect(g);
      g.connect(masterGain);
      src.start(0);
      return;
    } catch (_) {}
  }
  preloadSoundFile(file);
  playFallbackAudio(file, vol);
}

function gameIcon(name) {
  return window.GENSOKYO_ICONS ? window.GENSOKYO_ICONS.svg(name) : "";
}

/* ---------- 官方 BGM 播放引擎（红魔乡 OGG） ---------- */
const BGM_TRACKS = {
  stage: { src: "./th_res/bgm/stage_ex.ogg", title: "魔法少女達の百年祭" },
  boss:  { src: "./th_res/bgm/boss_flandre.ogg", title: "U.N.オーエンは彼女なのか？" },
};
let bgmAudio = null;
let currentBgmKey = "";

function updateBgmLabel() {
  const el = document.getElementById("bgmNowPlaying");
  if (!el) return;
  const tr = BGM_TRACKS[currentBgmKey];
  el.textContent = tr ? `♪ ${tr.title}` : "♪ 待机中";
}

function syncBgmVolume() {
  if (!bgmAudio) return;
  bgmAudio.volume = muted ? 0 : Math.max(0, Math.min(1, masterVol * 0.42));
}

function playBgm(key) {
  const tr = BGM_TRACKS[key];
  if (!tr) return;
  if (currentBgmKey === key && bgmAudio) {
    syncBgmVolume();
    if (bgmAudio.paused && !muted) bgmAudio.play().catch(() => {});
    updateBgmLabel();
    return;
  }
  if (bgmAudio) {
    try { bgmAudio.pause(); } catch (_) {}
  }
  currentBgmKey = key;
  bgmAudio = new Audio(tr.src);
  bgmAudio.loop = true;
  bgmAudio.preload = "auto";
  syncBgmVolume();
  if (!muted) bgmAudio.play().catch(() => {});
  updateBgmLabel();
}

function pauseBgm() {
  if (bgmAudio && !bgmAudio.paused) {
    try { bgmAudio.pause(); } catch (_) {}
  }
}

function resumeBgm() {
  if (bgmAudio && !muted && currentBgmKey) {
    syncBgmVolume();
    bgmAudio.play().catch(() => {});
  }
}

function stopBgm() {
  if (bgmAudio) {
    try { bgmAudio.pause(); bgmAudio.currentTime = 0; } catch (_) {}
  }
  currentBgmKey = "";
  updateBgmLabel();
}

function syncAudioControls() {
  if (masterGain && audioCtx) {
    masterGain.gain.value = muted ? 0 : masterVol;
  }
  syncBgmVolume();
  if (bgmAudio && typeof state !== "undefined" && state.running && !state.paused && currentBgmKey) {
    if (muted && !bgmAudio.paused) bgmAudio.pause();
    else if (!muted && bgmAudio.paused) bgmAudio.play().catch(() => {});
  }
  const muteBtn = document.getElementById("muteBtn");
  const mMute = document.getElementById("mobileMute");
  const pMute = document.getElementById("pauseMuteBtn");
  const slider = document.getElementById("volSlider");
  const volText = document.getElementById("volText");
  const volSvg = gameIcon(muted ? "volume-off" : "volume-on");

  if (muteBtn) muteBtn.innerHTML = `${volSvg}<span>${muted ? "音频：关闭" : "音频：开启"}</span>`;
  if (mMute) mMute.innerHTML = volSvg;
  if (pMute) pMute.innerHTML = `${volSvg}<span>${muted ? "音频：关" : "音频：开"}</span>`;
  if (slider) slider.value = String(Math.round(masterVol * 100));
  if (volText) volText.textContent = `${Math.round(masterVol * 100)}%`;
}

function toggleMute() {
  muted = !muted;
  try { localStorage.setItem("danmaku_mute", muted ? "1" : "0"); } catch (_) {}
  syncAudioControls();
  if (!muted) snd("select", 0.25);
}

document.getElementById("muteBtn").onclick = toggleMute;
document.getElementById("mobileMute").onclick = toggleMute;
document.getElementById("pauseMuteBtn").onclick = toggleMute;
document.getElementById("volSlider").addEventListener("input", (e) => {
  masterVol = Math.max(0, Math.min(1, Number(e.target.value) / 100));
  if (masterVol > 0 && muted) muted = false;
  try {
    localStorage.setItem("danmaku_vol", String(masterVol));
    localStorage.setItem("danmaku_mute", muted ? "1" : "0");
  } catch (_) {}
  syncAudioControls();
});
syncAudioControls();

/* ---------- 官方东方精灵图资源库（红魔乡 TH06 + 妖妖梦 TH07） ---------- */
function loadSprite(src) {
  const img = new Image();
  img.onload = () => { if (typeof state !== "undefined" && !state.running) draw(); };
  img.src = src;
  return img;
}
function isImgReady(img) {
  return Boolean(img && img.complete && img.naturalWidth > 0);
}

const SPRITES = {
  marisa:         loadSprite("./th_res/sprites/marisa.png"),
  cirno:          loadSprite("./th_res/sprites/cirno.png"),
  yuyuko:         loadSprite("./th_res/sprites/yuyuko.png"),
  yuyukoFan:      loadSprite("./th_res/sprites/yuyuko_fan.png"),
  fairies:        loadSprite("./th_res/sprites/fairies.png"),
  flandre:        loadSprite("./th_res/sprites/flandre.png"),
  flandreFace:    loadSprite("./th_res/sprites/flandre_face.png"),
  flandreSpellBg: loadSprite("./th_res/sprites/flandre_spellbg.png"),
  etama:          loadSprite("./th_res/sprites/etama.png"),
  effects:        loadSprite("./th_res/sprites/effects.png"),
};

/* ---------- 精灵图去白底处理（灵梦 pl00.png） ---------- */
const rawPlayerImg = new Image();
let cleanSheet = null;
const bossPortrait = SPRITES.flandreFace;

function cleanWhiteCell(data, w, h, x0, y0, cw, ch) {
  const visited = new Uint8Array(cw * ch);
  const qx = new Int16Array(cw * ch);
  const qy = new Int16Array(cw * ch);
  let head = 0, tail = 0;
  const isBg = (gx, gy) => {
    const idx = (gy * w + gx) * 4;
    return data[idx] > 236 && data[idx + 1] > 236 && data[idx + 2] > 236;
  };
  const push = (lx, ly) => {
    if (lx < 0 || ly < 0 || lx >= cw || ly >= ch) return;
    const vi = ly * cw + lx;
    if (visited[vi]) return;
    if (!isBg(x0 + lx, y0 + ly)) return;
    visited[vi] = 1;
    qx[tail] = lx;
    qy[tail] = ly;
    tail++;
  };
  for (let x = 0; x < cw; x++) { push(x, 0); push(x, ch - 1); }
  for (let y = 0; y < ch; y++) { push(0, y); push(cw - 1, y); }
  while (head < tail) {
    const cx = qx[head], cy = qy[head];
    head++;
    const idx = ((y0 + cy) * w + (x0 + cx)) * 4;
    data[idx + 3] = 0;
    push(cx + 1, cy); push(cx - 1, cy);
    push(cx, cy + 1); push(cx, cy - 1);
  }
}

rawPlayerImg.onload = () => {
  const c = document.createElement("canvas");
  c.width = rawPlayerImg.naturalWidth;
  c.height = rawPlayerImg.naturalHeight;
  const cx = c.getContext("2d");
  cx.drawImage(rawPlayerImg, 0, 0);
  try {
    const imgData = cx.getImageData(0, 0, c.width, c.height);
    const d = imgData.data;
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 8; col++) {
        cleanWhiteCell(d, c.width, c.height, col * 32, row * 48, 32, 48);
      }
    }
    for (let y = 144; y < 192; y += 16) {
      for (let x = 0; x < 256; x += 16) {
        cleanWhiteCell(d, c.width, c.height, x, y, 16, 16);
      }
    }
    for (let y = 192; y < c.height; y++) {
      for (let x = 0; x < c.width; x++) {
        const i = (y * c.width + x) * 4;
        if (d[i] > 235 && d[i + 1] > 235 && d[i + 2] > 235) d[i + 3] = 0;
      }
    }
    cx.putImageData(imgData, 0, 0);
    cleanSheet = c;
  } catch (_) {
    cleanSheet = rawPlayerImg;
  }
  if (!state.running) draw();
};
rawPlayerImg.src = "./th_res/pl00/pl00.png";

/* ---------- 离屏预渲染多形态弹幕贴图（圆玉 / 米弹 / 星弹 / 大玉 / 冰晶） ---------- */
const bulletColors = {
  pink:   "#ff8fbd",
  red:    "#ff657f",
  blue:   "#74dfff",
  purple: "#b68cff",
  gold:   "#ffe08a",
  ice:    "#dbf8ff",
};
const bulletSprites = { orb: {}, rice: {}, star: {}, big: {} };

for (const [name, hex] of Object.entries(bulletColors)) {
  // 1. 标准小玉
  const off = document.createElement("canvas");
  off.width = 32; off.height = 32;
  const octx = off.getContext("2d");
  const g = octx.createRadialGradient(16, 16, 1, 16, 16, 14);
  g.addColorStop(0, "#ffffff");
  g.addColorStop(0.34, hex);
  g.addColorStop(0.58, hex + "aa");
  g.addColorStop(1, hex + "00");
  octx.fillStyle = g;
  octx.beginPath(); octx.arc(16, 16, 14, 0, Math.PI * 2); octx.fill();
  bulletSprites.orb[name] = off;

  // 2. 东方米弹（指向速度方向）
  const rc = document.createElement("canvas");
  rc.width = 28; rc.height = 20;
  const rctx = rc.getContext("2d");
  rctx.shadowBlur = 6; rctx.shadowColor = hex;
  rctx.fillStyle = hex;
  rctx.beginPath(); rctx.ellipse(14, 10, 8.5, 4.2, 0, 0, Math.PI * 2); rctx.fill();
  rctx.fillStyle = "#ffffff";
  rctx.beginPath(); rctx.ellipse(14, 10, 5.2, 2.1, 0, 0, Math.PI * 2); rctx.fill();
  bulletSprites.rice[name] = rc;

  // 3. 星弹
  const sc = document.createElement("canvas");
  sc.width = 32; sc.height = 32;
  const sctx = sc.getContext("2d");
  sctx.translate(16, 16);
  sctx.shadowBlur = 7; sctx.shadowColor = hex;
  sctx.fillStyle = hex;
  sctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? 10 : 4.4;
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    if (i === 0) sctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
    else sctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
  }
  sctx.closePath(); sctx.fill();
  sctx.fillStyle = "#fff";
  sctx.beginPath(); sctx.arc(0, 0, 3.2, 0, Math.PI * 2); sctx.fill();
  bulletSprites.star[name] = sc;

  // 4. 大玉
  const bc = document.createElement("canvas");
  bc.width = 56; bc.height = 56;
  const bctx = bc.getContext("2d");
  const bg = bctx.createRadialGradient(28, 28, 4, 28, 28, 26);
  bg.addColorStop(0, "#ffffff");
  bg.addColorStop(0.45, "#ffffff");
  bg.addColorStop(0.66, hex);
  bg.addColorStop(1, hex + "00");
  bctx.fillStyle = bg;
  bctx.beginPath(); bctx.arc(28, 28, 26, 0, Math.PI * 2); bctx.fill();
  bulletSprites.big[name] = bc;
}

/* ---------- 输入控制 ---------- */
const keys = new Set();
const pointer = { active: false, id: null, x: 0, y: 0 };
let mobileFocusToggled = false;

function isFocusActive() {
  return keys.has("shift") || mobileFocusToggled;
}

function syncMobileFocusBtn() {
  const btn = document.getElementById("mobileFocus");
  if (btn) btn.classList.toggle("is-on", mobileFocusToggled);
}

addEventListener("keydown", (e) => {
  const k = e.key.toLowerCase();
  keys.add(k);
  if (["arrowup", "arrowdown", "arrowleft", "arrowright", " ", "shift"].includes(k)) e.preventDefault();
  if (k === "escape") {
    if (state.running) pause();
    else if (state.paused) resume();
  }
  if (k === "x") useBomb();
  if (k === "r" && !state.running && document.getElementById("startScreen").style.display === "none") start();
});
addEventListener("keyup", (e) => keys.delete(e.key.toLowerCase()));
addEventListener("blur", () => {
  keys.clear();
  pointer.active = false;
  pointer.id = null;
  if (state.running) pause();
});

C.addEventListener("pointerdown", (e) => {
  if (!state.running) return;
  pointer.active = true;
  pointer.id = e.pointerId;
  pointer.x = e.clientX;
  pointer.y = e.clientY;
  try { C.setPointerCapture(e.pointerId); } catch (_) {}
});
C.addEventListener("pointermove", (e) => {
  if (!pointer.active || e.pointerId !== pointer.id || !state.running) return;
  const rect = C.getBoundingClientRect();
  if (!rect.width || !rect.height) return;
  const scale = mobileFocusToggled ? 0.55 : 1;
  const dx = (e.clientX - pointer.x) * (W / rect.width) * scale;
  const dy = (e.clientY - pointer.y) * (H / rect.height) * scale;
  pointer.x = e.clientX;
  pointer.y = e.clientY;
  p.x = Math.max(22, Math.min(W - 22, p.x + dx));
  p.y = Math.max(70, Math.min(H - 28, p.y + dy));
});
const endPointer = (e) => {
  if (pointer.id === e.pointerId) { pointer.active = false; pointer.id = null; }
};
C.addEventListener("pointerup", endPointer);
C.addEventListener("pointercancel", endPointer);

/* ---------- 自机角色与模式选择 ---------- */
let selectedPlayer = (() => {
  try {
    const saved = localStorage.getItem("charTheme");
    if (saved && PLAYABLE[saved]) return saved;
  } catch (_) {}
  return "reimu";
})();

function applySelectedPlayerUI(id, persist = false) {
  selectedPlayer = PLAYABLE[id] ? id : "reimu";
  const hero = PLAYABLE[selectedPlayer];
  document.documentElement.dataset.accent = selectedPlayer;
  if (persist) {
    try { localStorage.setItem("charTheme", selectedPlayer); } catch (_) {}
    if (window.GENSOKYO_THEME) window.GENSOKYO_THEME.setAccent(selectedPlayer, "game");
  }
  document.querySelectorAll("#playerSelectGrid .charCard").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.player === selectedPlayer);
  });
  document.getElementById("startEmblemImg").src = hero.avatar;
  document.getElementById("startEmblemImg").alt = hero.name;
  document.getElementById("startSeal").textContent = hero.seal;
  document.getElementById("charBrief").innerHTML = hero.desc;
  document.getElementById("heroText").textContent = hero.name;
}

document.getElementById("playerSelectGrid").addEventListener("click", (e) => {
  const card = e.target.closest(".charCard");
  if (!card) return;
  applySelectedPlayerUI(card.dataset.player, true);
  snd("select", 0.25);
  if (!state.running) {
    reset();
    draw();
  }
});

let selectedMode = "stage";
document.querySelectorAll(".modeBtn").forEach((b) => {
  b.onclick = () => {
    document.querySelectorAll(".modeBtn").forEach((x) => x.classList.remove("active"));
    b.classList.add("active");
    selectedMode = b.dataset.mode;
    snd("select", 0.25);
  };
});

document.getElementById("startBtn").onclick = () => { warmAudioBank(); snd("ok", 0.35); start(); };
document.getElementById("retryBtn").onclick = () => { snd("ok", 0.35); start(); };
document.getElementById("resumeBtn").onclick = () => resume();
document.getElementById("mobilePause").onclick = () => { if (state.running) pause(); else if (state.paused) resume(); };
document.getElementById("mobileFocus").onclick = () => {
  mobileFocusToggled = !mobileFocusToggled;
  syncMobileFocusBtn();
  snd("select", 0.18);
};
document.getElementById("mobileBomb").onclick = () => useBomb();
document.getElementById("pauseMenuBtn").onclick = () => toMenu();
document.getElementById("resultMenuBtn").onclick = () => toMenu();

/* ---------- 核心游戏状态 ---------- */
const hiKey = "gensokyo_danmaku_hi";
let hi = 0;
try { hi = Number(localStorage.getItem(hiKey) || 0); } catch (_) {}

const EXTEND_THRESHOLDS = [150000, 400000];

const state = {
  running: false, paused: false, mode: "stage", player: "reimu",
  score: 0, lives: 3, bombs: 3, power: 1, grazes: 0, captures: 0,
  nextExtendIdx: 0,
  time: 0, frame: 0, phase: 1,
  bannerText: "", bannerTimer: 0, shakeTimer: 0,
  freezeTimer: 0, sparkTimer: 0,
};
let p, bullets, enemies, shots, particles, lasers, items, floatTexts, boss, stage, spawnTimer;
let last = 0, acc = 0, raf = 0, bombVisual = 0;

applySelectedPlayerUI(selectedPlayer, false);

function cancelLoop() { if (raf) { cancelAnimationFrame(raf); raf = 0; } }

function makeBoss() {
  return {
    x: 350, y: -40, targetX: 350, targetY: 145, moveTimer: 0,
    hp: 950, max: 950, phase: 0, t: 0, limit: 2,
    spellFailed: false, lastCountdownSec: 6,
  };
}

function addFloatText(x, y, text, color = "#ffe29a") {
  floatTexts.push({ x, y, text, color, life: 52, maxLife: 52 });
}

function checkExtend() {
  while (state.nextExtendIdx < EXTEND_THRESHOLDS.length && state.score >= EXTEND_THRESHOLDS[state.nextExtendIdx]) {
    state.nextExtendIdx++;
    if (state.lives < 5) {
      state.lives++;
      snd("extend", 0.48);
      addFloatText(p.x, p.y - 28, "EXTEND! ♥+1", "#ff8fbd");
    } else {
      state.bombs = Math.min(5, state.bombs + 1);
      snd("extend", 0.45);
      addFloatText(p.x, p.y - 28, "BOMB +1 ☆", "#ffe29a");
    }
  }
}

function addScore(pts) {
  state.score += pts;
  if (state.score > hi) hi = state.score;
  checkExtend();
}

function reset() {
  const hero = PLAYABLE[selectedPlayer] || PLAYABLE.reimu;
  state.mode = selectedMode;
  state.player = hero.id;
  state.score = 0; state.lives = 3; state.bombs = 3; state.power = 1;
  state.grazes = 0; state.captures = 0; state.nextExtendIdx = 0;
  state.time = 0; state.frame = 0; state.phase = 1;
  state.bannerText = ""; state.bannerTimer = 0; state.shakeTimer = 0;
  state.freezeTimer = 0; state.sparkTimer = 0;
  bombVisual = 0; acc = 0;
  mobileFocusToggled = false;
  syncMobileFocusBtn();

  p = {
    x: 350, y: 780, r: 3.1,
    speed: hero.speed, focusSpeed: hero.focusSpeed,
    shotCd: 0, optCd: 0, inv: 0, grazeCd: 0, deathWindow: 0,
  };
  bullets = []; enemies = []; shots = []; particles = []; lasers = []; items = []; floatTexts = [];
  spawnTimer = 25;
  boss = state.mode === "boss" ? makeBoss() : null;
  stage = { wave: 0, bossSpawned: false };
  syncUI();
}

function start() {
  cancelLoop();
  reset();
  document.getElementById("startScreen").style.display = "none";
  document.getElementById("resultScreen").style.display = "none";
  document.getElementById("pauseScreen").style.display = "none";
  state.running = true; state.paused = false;
  last = performance.now(); acc = 0;
  snd("plstart", 0.4);
  playBgm(state.mode === "boss" ? "boss" : "stage");
  raf = requestAnimationFrame(loop);
}

function toMenu() {
  cancelLoop();
  stopBgm();
  state.running = false; state.paused = false;
  pointer.active = false; pointer.id = null;
  document.getElementById("pauseScreen").style.display = "none";
  document.getElementById("resultScreen").style.display = "none";
  document.getElementById("startScreen").style.display = "flex";
  reset();
  draw();
}

function pause() {
  if (!state.running) return;
  cancelLoop();
  pauseBgm();
  state.running = false; state.paused = true;
  pointer.active = false; pointer.id = null;
  document.getElementById("pauseScreen").style.display = "flex";
  snd("pause", 0.3);
}

function resume() {
  if (!state.paused) return;
  cancelLoop();
  state.paused = false;
  document.getElementById("pauseScreen").style.display = "none";
  state.running = true;
  resumeBgm();
  last = performance.now(); acc = 0;
  raf = requestAnimationFrame(loop);
}

function end(win, reason) {
  cancelLoop();
  pauseBgm();
  state.running = false; state.paused = false;
  pointer.active = false; pointer.id = null;
  try { localStorage.setItem(hiKey, String(hi)); } catch (_) {}

  const hero = PLAYABLE[state.player] || PLAYABLE.reimu;
  document.getElementById("resultTitle").textContent = win ? "SPELL CARD CLEAR" : "MISS";
  document.getElementById("resultText").innerHTML =
    `${reason}（自机：<b>${hero.name}</b>）<br>` +
    `SCORE <b>${fmt(state.score)}</b> · GRAZE <b>${state.grazes}</b> · 收卡 <b>${state.captures}</b><br>` +
    `HI SCORE <b>${fmt(hi)}</b>`;
  document.getElementById("resultScreen").style.display = "flex";
  if (win) snd("bonus", 0.45); else snd("dead", 0.5);
}

function loop(t) {
  if (!state.running) return;
  acc = Math.min(acc + (t - last), 100);
  last = t;
  const STEP = 1000 / 60;
  while (acc >= STEP && state.running) {
    update(1);
    acc -= STEP;
  }
  draw();
  if (state.running) raf = requestAnimationFrame(loop);
}

function update(dt) {
  state.frame++;
  state.time += dt / 60;
  if (state.bannerTimer > 0) state.bannerTimer = Math.max(0, state.bannerTimer - dt / 60);
  if (state.shakeTimer > 0) state.shakeTimer = Math.max(0, state.shakeTimer - dt);

  // 决死结界计时窗口：10 帧内未按 X 则正式扣命
  if (p.deathWindow > 0) {
    p.deathWindow -= dt;
    if (p.deathWindow <= 0) {
      p.deathWindow = 0;
      loseLife();
      if (!state.running) return;
    }
  }

  // 琪露诺 Perfect Freeze 冰封结束时碎裂消弹
  if (state.freezeTimer > 0) {
    state.freezeTimer -= dt;
    if (state.freezeTimer <= 0) {
      let shattered = 0;
      for (const b of bullets) {
        if (b.frozen) {
          shattered++;
          if (shattered % 2 === 0) burst(b.x, b.y, 3, "#dbf8ff");
        }
      }
      bullets = bullets.filter((b) => !b.frozen);
      addScore(shattered * 35);
      state.shakeTimer = 14;
      snd("slash", 0.42);
    }
  }

  // 魔理沙 Master Spark 持续巨炮判定
  if (state.sparkTimer > 0) {
    state.sparkTimer -= dt;
    state.shakeTimer = Math.max(state.shakeTimer, 5);
    const beamHalfW = 108;
    bullets = bullets.filter((b) => {
      if (b.y < p.y && Math.abs(b.x - p.x) < beamHalfW) {
        addScore(15);
        return false;
      }
      return true;
    });
    for (const e of enemies) {
      if (e.y < p.y && Math.abs(e.x - p.x) < beamHalfW + e.r) {
        e.hp -= 4.2 * dt;
        if (e.hp <= 0) onEnemyKilled(e);
      }
    }
    if (boss && boss.phase > 0 && Math.abs(boss.x - p.x) < beamHalfW + 34) {
      boss.hp = Math.max(1, boss.hp - 3.0 * dt);
      addScore(8);
    }
  }

  control(dt);
  playerShoot(dt);
  if (state.mode === "stage") updateStage(dt);
  if (state.mode === "free") updateFree(dt);
  if (boss) updateBoss(dt);
  updateObjects(dt);
  collisions();
  particlesUpdate(dt);
  syncUI();
}

function control(dt) {
  let dx = (keys.has("d") || keys.has("arrowright") ? 1 : 0) - (keys.has("a") || keys.has("arrowleft") ? 1 : 0);
  let dy = (keys.has("s") || keys.has("arrowdown") ? 1 : 0) - (keys.has("w") || keys.has("arrowup") ? 1 : 0);
  if (dx || dy) { const l = Math.hypot(dx, dy); dx /= l; dy /= l; }
  const focus = isFocusActive();
  const sp = (focus ? p.focusSpeed : p.speed) * dt;
  p.x = Math.max(22, Math.min(W - 22, p.x + dx * sp));
  p.y = Math.max(70, Math.min(H - 28, p.y + dy * sp));
  if (p.inv > 0) p.inv -= dt;
  if (p.grazeCd > 0) p.grazeCd -= dt;
}

/* ---------- 阴阳玉僚机坐标计算（随 Power 解锁 1~4 枚） ---------- */
function getOptionPositions() {
  const count = Math.min(4, Math.max(1, Math.floor(state.power)));
  const focus = isFocusActive();
  const list = [];
  const layouts = {
    1: focus ? [[0, -28]] : [[0, 30]],
    2: focus ? [[-16, -22], [16, -22]] : [[-30, -4], [30, -4]],
    3: focus ? [[-18, -18], [0, -28], [18, -18]] : [[-32, -2], [0, 28], [32, -2]],
    4: focus ? [[-24, -14], [-9, -25], [9, -25], [24, -14]] : [[-42, 4], [-22, -12], [22, -12], [42, 4]],
  };
  const offsets = layouts[count] || layouts[2];
  for (let i = 0; i < offsets.length; i++) {
    const bob = Math.sin(state.frame * 0.1 + i * 1.4) * 2;
    list.push({ x: p.x + offsets[i][0], y: p.y + offsets[i][1] + bob });
  }
  return list;
}

function findNearestTarget(x, y) {
  let best = null;
  let bestDist = Infinity;
  if (boss && boss.phase > 0) {
    best = boss;
    bestDist = Math.hypot(boss.x - x, boss.y - y);
  }
  for (const e of enemies) {
    if (e.hp <= 0) continue;
    const d = Math.hypot(e.x - x, e.y - y);
    if (d < bestDist) {
      bestDist = d;
      best = e;
    }
  }
  return best;
}

function playerShoot(dt) {
  if (p.shotCd > 0) p.shotCd -= dt;
  if (p.optCd > 0) p.optCd -= dt;
  if (!keys.has("z") && !pointer.active) return;

  const focus = isFocusActive();
  const heroId = state.player;

  // 主武器射击
  if (p.shotCd <= 0) {
    p.shotCd = heroId === "cirno" ? 5.2 : 4.4;
    if (heroId === "marisa") {
      const n = state.power >= 3.0 ? 3 : 2;
      for (let i = 0; i < n; i++) {
        const off = (i - (n - 1) / 2) * (focus ? 8 : 13);
        shots.push({ x: p.x + off, y: p.y - 18, vx: 0, vy: -16.5, d: 9.2, kind: "star", color: "#ffe29a" });
      }
    } else if (heroId === "cirno") {
      const n = state.power >= 3.5 ? 7 : state.power >= 2.0 ? 5 : 3;
      const spread = focus ? 0.045 : 0.115;
      for (let i = 0; i < n; i++) {
        const a = (i - (n - 1) / 2) * spread;
        shots.push({ x: p.x, y: p.y - 16, vx: Math.sin(a) * 14.5, vy: -Math.cos(a) * 14.5, d: 5.6, kind: "ice", color: "#8deaff" });
      }
    } else if (heroId === "yuyuko") {
      const n = state.power >= 3.0 ? 4 : 2;
      const spread = focus ? 0.036 : 0.09;
      for (let i = 0; i < n; i++) {
        const a = (i - (n - 1) / 2) * spread;
        shots.push({ x: p.x + (i - (n - 1) / 2) * 6, y: p.y - 16, vx: Math.sin(a) * 13.5, vy: -Math.cos(a) * 13.5, d: 7.4, kind: "fan", color: "#d9a2ff" });
      }
    } else {
      // 灵梦主符札
      const n = state.power >= 3.2 ? 4 : state.power >= 2.0 ? 3 : 2;
      const spread = focus ? 0.03 : 0.068;
      for (let i = 0; i < n; i++) {
        const a = (i - (n - 1) / 2) * spread;
        shots.push({ x: p.x + (i - (n - 1) / 2) * 7, y: p.y - 16, vx: Math.sin(a) * 14.5, vy: -Math.cos(a) * 14.5, d: 7.5, kind: "talisman" });
      }
    }
    snd("shoot", 0.14, 48);
  }

  // 阴阳玉僚机副武器射击
  if (p.optCd <= 0) {
    const orbs = getOptionPositions();
    if (heroId === "reimu") {
      p.optCd = 11;
      for (const o of orbs) {
        shots.push({ x: o.x, y: o.y - 6, vx: (o.x - p.x) * 0.05, vy: -10.5, d: 4.4, kind: "homing", homing: 0.13, color: "#ff8fbd" });
      }
    } else if (heroId === "marisa") {
      p.optCd = 12;
      for (const o of orbs) {
        shots.push({ x: o.x, y: o.y - 8, vx: 0, vy: -18, d: 4.0, kind: "pierce", pierce: true, hitIds: new Set(), color: "#8deaff" });
      }
    } else if (heroId === "cirno") {
      p.optCd = 13;
      for (const o of orbs) {
        const a = focus ? 0 : (o.x - p.x) * 0.004;
        shots.push({ x: o.x, y: o.y - 6, vx: Math.sin(a) * 13, vy: -Math.cos(a) * 13, d: 4.1, kind: "ice", color: "#c8f5ff" });
      }
    } else if (heroId === "yuyuko") {
      p.optCd = 12;
      for (const o of orbs) {
        shots.push({ x: o.x, y: o.y - 6, vx: (o.x - p.x) * 0.04, vy: -9.8, d: 5.0, kind: "butterfly", homing: 0.095, color: "#e9b8ff" });
      }
    }
  }
}

/* ---------- 道中波次 + Boss 登场 ---------- */
function updateStage(dt) {
  if (!stage.bossSpawned) {
    spawnTimer -= dt;
    if (spawnTimer <= 0 && state.time < 36) {
      stage.wave++;
      spawnTimer = 92;
      const type = stage.wave % 5;
      if (type === 1) spawnPair();
      else if (type === 2) spawnLine(5);
      else if (type === 3) spawnV();
      else if (type === 4) spawnSpinner();
      else spawnBigFairy();
    }
    if (state.time >= 39 && enemies.length === 0) {
      stage.bossSpawned = true;
      boss = makeBoss();
      flashText("WARNING · 紅魔館恶魔之妹现身");
      snd("charge", 0.42);
      playBgm("boss");
    }
  }
  enemies.forEach((e) => enemyAI(e, dt));
}

function updateFree() {
  if (state.frame % 24 === 0) ringAt(350, 145, 22, 1.65, state.frame * 0.018, "pink", "rice");
  if (state.frame % 75 === 0) aimedAt(350, 145, 9, 0.085, 2.9, "blue", "orb");
  if (state.frame % 135 === 0) spiralAt(350, 145, 16, 1.8, "gold", "star");
  if (state.time >= 90) end(true, "自由躲弹幕 · 90 秒生存达成");
}

function updateBoss(dt) {
  if (!boss) return;
  boss.t += dt / 60;
  boss.x += (boss.targetX - boss.x) * 0.045 * dt;
  boss.y += (boss.targetY - boss.y) * 0.045 * dt;

  if (boss.phase === 0) {
    if (boss.t >= 2) {
      boss.phase = 1; boss.t = 0; boss.limit = 26;
      boss.hp = 980; boss.max = 980; boss.spellFailed = false; boss.lastCountdownSec = 6;
      state.phase = 1;
      flashText("禁忌「Cranberry Trap」");
      snd("card", 0.42);
    }
    return;
  }

  // 最后 5 秒倒计时提示音
  const remSec = Math.ceil(Math.max(0, boss.limit - boss.t));
  if (remSec <= 5 && remSec > 0 && remSec < boss.lastCountdownSec) {
    boss.lastCountdownSec = remSec;
    snd("countdown", 0.28, 120);
  }

  boss.moveTimer += dt / 60;
  if (boss.moveTimer >= 3.5) {
    boss.moveTimer = 0;
    boss.targetX = 155 + Math.random() * 390;
    boss.targetY = 115 + Math.random() * 65;
  }

  if (state.freezeTimer <= 0) {
    const phase = boss.phase;
    if (phase === 1) {
      if (state.frame % 22 === 0) ringAt(boss.x, boss.y, 20, 1.78, state.frame * 0.026, "pink", "rice");
      if (state.frame % 70 === 0) aimedAt(boss.x, boss.y, 7, 0.08, 3.05, "red", "orb");
    } else if (phase === 2) {
      if (state.frame % 15 === 0) ringAt(boss.x, boss.y, 24, 1.92, -state.frame * 0.036, "red", "rice");
      if (state.frame % 60 === 0) aimedAt(boss.x, boss.y, 7, 0.072, 3.3, "blue", "big");
      if (state.frame % 95 === 0) spiralAt(boss.x, boss.y, 18, 2.05, "purple", "star");
    } else if (phase === 3) {
      if (state.frame % 11 === 0) ringAt(boss.x, boss.y, 28, 2.1, state.frame * 0.048, "purple", "rice");
      if (state.frame % 48 === 0) aimedAt(boss.x, boss.y, 11, 0.058, 3.85, "gold", "star");
      if (state.frame % 120 === 0) laserBurst(boss.x, boss.y);
    } else {
      if (state.frame % 9 === 0) ringAt(boss.x, boss.y, 34, 2.25, -state.frame * 0.066, "gold", "star");
      if (state.frame % 42 === 0) aimedAt(boss.x, boss.y, 13, 0.048, 4.1, "red", "rice");
      if (state.frame % 82 === 0) {
        ringAt(boss.x, boss.y, 10, 1.65, state.frame * 0.03, "pink", "big");
        snd("kira", 0.22);
      }
    }
  }

  const nextNames = {
    1: "禁忌「Laevateinn」",
    2: "禁忌「Four of a Kind」",
    3: "秘弹「之后就一个人都没有了吗？」",
  };
  if (boss.hp <= 0) {
    const timeBonus = Math.max(0, Math.floor((boss.limit - boss.t) * 60));
    addScore(10000 + timeBonus);
    if (!boss.spellFailed) {
      const capBonus = 15000 + boss.phase * 5000;
      state.captures++;
      addScore(capBonus);
      snd("bonus", 0.45);
      addFloatText(boss.x, boss.y + 34, `SPELL BONUS +${capBonus}`, "#ffe29a");
    } else {
      snd("slash", 0.36);
    }
    dropBurstItems(boss.x, boss.y, 5, 6);
    if (boss.phase < 4) {
      nextSpell(nextNames[boss.phase] || "SPELL CARD BREAK");
    } else {
      snd("bossBoom", 0.5);
      burst(boss.x, boss.y, 55, "#ffe29a");
      end(true, "红魔馆地下室 · 全符卡完美突破");
    }
    return;
  }
  if (boss.t >= boss.limit) {
    snd("timeout", 0.4);
    if (boss.phase < 4) nextSpell("TIME OUT · " + (nextNames[boss.phase] || "NEXT SPELL"));
    else end(true, "秘弹终符耐久 · 时间到生还");
  }
}

function nextSpell(name) {
  const limits = { 1: 26, 2: 32, 3: 36, 4: 46 };
  boss.phase++;
  boss.t = 0;
  boss.limit = limits[boss.phase] || 45;
  boss.hp = 880 + boss.phase * 175;
  boss.max = boss.hp;
  boss.spellFailed = false;
  boss.lastCountdownSec = 6;
  state.phase = boss.phase;
  bullets = []; lasers = [];
  flashText(name);
  snd("card", 0.45);
}

function flashText(name) {
  state.bannerText = name;
  state.bannerTimer = 1.75;
}

/* ---------- 敌机生成与 AI ---------- */
let enemySeq = 1;
function spawnPair() {
  [-1, 1].forEach((s) => enemies.push({
    id: enemySeq++, x: 350 + s * 240, y: 40, vx: -s * 1.25, vy: 1.05,
    hp: 40, max: 40, r: 17, t: 0, fired: false, fireCd: 40, type: "pair",
  }));
}
function spawnLine(n) {
  for (let i = 0; i < n; i++) {
    enemies.push({
      id: enemySeq++, x: 110 + i * 120, y: 30 - i * 18, vx: 0, vy: 1.15,
      hp: 36, max: 36, r: 15, t: 0, fired: false, fireCd: 48 + i * 8, type: "line",
    });
  }
}
function spawnV() {
  for (let i = 0; i < 5; i++) {
    enemies.push({
      id: enemySeq++, x: 350 + (i - 2) * 72, y: 30, vx: (i - 2) * 0.42, vy: 1.05,
      hp: 44, max: 44, r: 16, t: 0, fired: false, fireCd: 42, type: "v",
    });
  }
}
function spawnSpinner() {
  enemies.push({
    id: enemySeq++, x: 350, y: 30, vx: 0, vy: 0.85,
    hp: 125, max: 125, r: 21, t: 0, fired: false, fireCd: 28, type: "spin",
  });
}
function spawnBigFairy() {
  [-1, 1].forEach((s) => enemies.push({
    id: enemySeq++, x: 350 + s * 170, y: 30, vx: 0, vy: 1.4,
    hp: 175, max: 175, r: 23, t: 0, fired: false, fireCd: 34, type: "big",
  }));
}

function enemyAI(e, dt) {
  e.t += dt;
  if (e.type === "big" && e.y >= 165 && e.t < 240) {
    e.y = 165;
  } else {
    e.x += e.vx * dt;
    e.y += e.vy * dt;
  }

  if (state.freezeTimer > 0) return;

  e.fireCd -= dt;
  if (e.type === "pair" && !e.fired && e.t >= 35) {
    e.fired = true;
    aimedAt(e.x, e.y, 5, 0.1, 2.7, "red", "rice");
  } else if (e.type === "line" && e.fireCd <= 0) {
    e.fireCd = 75;
    aimedAt(e.x, e.y, 3, 0.12, 2.5, "blue", "orb");
  } else if (e.type === "v" && !e.fired && e.t >= 38) {
    e.fired = true;
    ringAt(e.x, e.y, 10, 1.75, 0, "pink", "rice");
  } else if (e.type === "spin" && e.fireCd <= 0) {
    e.fireCd = 28;
    ringAt(e.x, e.y, 14, 1.85, e.t * 0.05, "purple", "star");
  } else if (e.type === "big" && e.fireCd <= 0 && e.y >= 155) {
    e.fireCd = 38;
    ringAt(e.x, e.y, 12, 1.85, e.t * 0.04, "gold", "rice");
    aimedAt(e.x, e.y, 3, 0.09, 3.0, "red", "big");
  }

  if (e.y > H + 60 || e.x < -80 || e.x > W + 80) e.dead = true;
}

/* ---------- 掉落道具（P / 点） ---------- */
function dropBurstItems(x, y, pCount, ptCount) {
  for (let i = 0; i < pCount; i++) {
    items.push({ x: x + (Math.random() - 0.5) * 34, y, vx: (Math.random() - 0.5) * 1.4, vy: -2.6 - Math.random(), kind: "power" });
  }
  for (let i = 0; i < ptCount; i++) {
    items.push({ x: x + (Math.random() - 0.5) * 34, y, vx: (Math.random() - 0.5) * 1.4, vy: -2.4 - Math.random(), kind: "point" });
  }
}

function onEnemyKilled(e) {
  if (e.killedHandled) return;
  e.killedHandled = true;
  addScore(e.type === "big" ? 500 : 140);
  burst(e.x, e.y, 12, e.type === "big" ? "#ffe29a" : "#ff8fbd");
  snd("enemy", 0.22);
  if (e.type === "big" || e.type === "spin") dropBurstItems(e.x, e.y, 2, 2);
  else dropBurstItems(e.x, e.y, 1, 1);
}

function updateObjects(dt) {
  // 自机与僚机子弹（支持诱导转向）
  for (const s of shots) {
    if (s.homing) {
      const target = findNearestTarget(s.x, s.y);
      if (target) {
        const desired = Math.atan2(target.y - s.y, target.x - s.x);
        const speed = Math.hypot(s.vx, s.vy) || 10.5;
        const cur = Math.atan2(s.vy, s.vx);
        let diff = desired - cur;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        const nextA = cur + Math.max(-s.homing, Math.min(s.homing, diff)) * dt;
        s.vx = Math.cos(nextA) * speed;
        s.vy = Math.sin(nextA) * speed;
      }
    }
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    if (s.life != null) s.life -= dt;
  }
  shots = shots.filter((s) => (s.life === undefined || s.life > 0) && s.y > -40 && s.y < H + 40 && s.x > -40 && s.x < W + 40);

  for (const b of bullets) {
    if (!b.frozen) {
      b.x += b.vx * dt;
      b.y += b.vy * dt;
    }
    if (b.life != null) b.life -= dt;
  }
  bullets = bullets.filter((b) => (b.life === undefined || b.life > 0) && b.x > -55 && b.x < W + 55 && b.y > -55 && b.y < H + 55);

  for (const l of lasers) l.t += dt;
  lasers = lasers.filter((l) => l.t < l.duration);

  enemies = enemies.filter((e) => !e.dead && e.hp > 0);

  const hero = PLAYABLE[state.player] || PLAYABLE.reimu;
  const magnetDist = (isFocusActive() ? 165 : 95) + hero.magnetBonus;
  const pocActive = p.y < hero.pocY;

  for (const it of items) {
    const d = Math.hypot(p.x - it.x, p.y - it.y);
    if (pocActive || d < magnetDist || it.magnet) {
      it.magnet = true;
      const a = Math.atan2(p.y - it.y, p.x - it.x);
      it.x += Math.cos(a) * 9.5 * dt;
      it.y += Math.sin(a) * 9.5 * dt;
    } else {
      it.x += it.vx * dt;
      it.vx *= 0.96;
      it.vy = Math.min(2.7, it.vy + 0.08 * dt);
      it.y += it.vy * dt;
    }
    if (Math.hypot(p.x - it.x, p.y - it.y) < 22) {
      it.taken = true;
      if (it.kind === "power") {
        if (state.power < 4) {
          const prevTier = Math.floor(state.power);
          state.power = Math.min(4, Math.round((state.power + 0.1) * 100) / 100);
          const nextTier = Math.floor(state.power);
          if (state.power >= 4 && prevTier < 4) {
            snd("powerMax", 0.35);
            addFloatText(p.x, p.y - 26, "FULL POWER!", "#ffe29a");
          } else if (nextTier > prevTier) {
            snd("powerStep", 0.3);
            addFloatText(p.x, p.y - 24, `OPTION ×${nextTier}`, hero.color);
          } else {
            snd("item", 0.17, 25);
          }
        } else {
          snd("item", 0.16, 25);
        }
        addScore(state.power >= 4 ? 220 : 120);
      } else {
        addScore(pocActive ? 400 : 260);
        snd("item", 0.17, 25);
      }
    }
  }
  items = items.filter((it) => !it.taken && it.y < H + 40);

  for (const ft of floatTexts) {
    ft.y -= 0.65 * dt;
    ft.life -= dt;
  }
  floatTexts = floatTexts.filter((ft) => ft.life > 0);
}

function collisions() {
  for (const s of shots) {
    for (const e of enemies) {
      if (e.hp <= 0) continue;
      if (s.pierce && s.hitIds && s.hitIds.has(e.id)) continue;
      if (Math.hypot(s.x - e.x, s.y - e.y) < e.r + (s.r || 8)) {
        e.hp -= s.d;
        if (s.pierce && s.hitIds) {
          s.hitIds.add(e.id);
        } else {
          s.y = -200;
        }
        if (e.hp <= 0) onEnemyKilled(e);
        if (!s.pierce) break;
      }
    }
    if (boss && boss.phase > 0 && s.y > -100 && Math.hypot(s.x - boss.x, s.y - boss.y) < 38 + (s.r || 0)) {
      if (!s.pierce || !s.hitBoss) {
        boss.hp -= s.d;
        addScore(15);
        if (boss.hp / boss.max < 0.22) snd("damage", 0.1, 90);
        if (s.pierce) s.hitBoss = true;
        else s.y = -200;
      }
    }
  }

  if (p.deathWindow > 0) return;

  for (const b of bullets) {
    if (b.frozen) continue;
    const d = Math.hypot(b.x - p.x, b.y - p.y);
    if (d < 21 + (b.r - 5) && d > p.r + b.r && p.grazeCd <= 0) {
      state.grazes++; addScore(55); p.grazeCd = 2;
      snd("graze", 0.18); burst(p.x, p.y, 3, "#8deaff");
    }
    if (d < p.r + b.r && p.inv <= 0) {
      triggerHit();
      b.life = 0;
      break;
    }
  }

  for (const l of lasers) {
    if (l.t < 24 || l.t >= l.duration - 12) continue;
    const dx = p.x - l.x, dy = p.y - l.y, cos = Math.cos(l.a), sin = Math.sin(l.a);
    const proj = dx * cos + dy * sin;
    if (proj < 0 || proj > 760) continue;
    const perp = Math.abs(-dx * sin + dy * cos);
    if (perp < 21 && perp >= p.r + 4 && p.grazeCd <= 0) {
      state.grazes++; addScore(55); p.grazeCd = 2;
      snd("graze", 0.18); burst(p.x, p.y, 3, "#8deaff");
    }
    if (perp < p.r + 4 && p.inv <= 0) {
      triggerHit();
      break;
    }
  }
}

function triggerHit() {
  if (boss && boss.phase > 0) boss.spellFailed = true;
  if (state.bombs > 0) {
    // 10 帧决死窗口：此时按 X 可发动决死 Bomb 免死
    p.deathWindow = 10;
    state.shakeTimer = 10;
    burst(p.x, p.y, 12, "#ff657f");
    snd("countdown", 0.42, 0);
  } else {
    loseLife();
  }
}

function loseLife() {
  state.lives--;
  p.inv = 120;
  state.shakeTimer = 16;
  bullets = []; lasers = [];
  burst(p.x, p.y, 32, "#ff8fbd");
  snd("damage", 0.45, 0);
  if (state.lives <= 0) {
    snd("dead", 0.55, 0);
    end(false, "自机灵力耗尽");
  } else {
    if (state.power > 1) {
      state.power = Math.max(1, Math.round((state.power - 0.5) * 100) / 100);
      dropBurstItems(p.x, Math.max(220, p.y - 120), 3, 1);
    }
    state.bombs = Math.max(state.bombs, 2);
  }
}

function useBomb() {
  if (!state.running || state.bombs <= 0) return;
  const wasDeathbomb = p.deathWindow > 0;
  p.deathWindow = 0;

  state.bombs--;
  if (boss && boss.phase > 0) boss.spellFailed = true;

  const hero = PLAYABLE[state.player] || PLAYABLE.reimu;
  p.inv = hero.id === "marisa" ? 135 : 120;
  state.shakeTimer = 20;
  bombVisual = 1;

  if (wasDeathbomb) {
    addFloatText(p.x, p.y - 34, "决死结界!", "#ff8fbd");
  }
  flashText(hero.spellName);

  if (hero.id === "cirno") {
    // 冰符「Perfect Freeze」：先将全屏弹幕急冻为白冰晶，32 帧后粉碎
    for (const b of bullets) {
      b.frozen = true;
      b.color = "ice";
      b.vx = 0;
      b.vy = 0;
    }
    lasers = [];
    state.freezeTimer = 32;
    for (let i = 0; i < 16; i++) {
      const a = (i * Math.PI * 2) / 16;
      shots.push({ x: p.x, y: p.y, vx: Math.cos(a) * 9, vy: Math.sin(a) * 9, d: 28, r: 14, pierce: true, hitIds: new Set(), kind: "ice", color: "#dbf8ff", life: 48 });
    }
    if (boss && boss.phase > 0) boss.hp = Math.max(1, boss.hp - 135);
    snd("kira", 0.42, 0);
    return;
  }

  if (hero.id === "marisa") {
    // 恋符「Master Spark」：持续 64 帧全屏粗魔炮
    state.sparkTimer = 64;
    lasers = [];
    burst(p.x, p.y - 20, 40, "#ffe29a");
    snd("laser", 0.45, 0);
    return;
  }

  // 灵梦「梦想封印」 / 幽幽子「华胥的永眠」
  let cleared = 0;
  for (const b of bullets) {
    cleared++;
    if (hero.id === "yuyuko" && cleared % 3 === 0) {
      items.push({ x: b.x, y: b.y, vx: 0, vy: -1.5, kind: "point", magnet: true });
    } else if (cleared % 2 === 0) {
      burst(b.x, b.y, 2, hero.color);
    }
  }
  addScore(500 + cleared * 25);
  bullets = [];
  lasers = [];

  if (hero.id === "reimu") {
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI * 2) / 6;
      shots.push({ x: p.x, y: p.y, vx: Math.cos(a) * 7.5, vy: Math.sin(a) * 7.5, d: 42, r: 22, homing: 0.14, kind: "sealOrb", color: i % 2 ? "#ff8fbd" : "#ffe29a", life: 70 });
    }
  } else {
    for (let i = 0; i < 18; i++) {
      const a = (i * Math.PI * 2) / 18;
      shots.push({ x: p.x, y: p.y, vx: Math.cos(a) * 6.5, vy: Math.sin(a) * 6.5, d: 24, r: 15, homing: 0.11, kind: "butterfly", color: "#e9b8ff", life: 68 });
    }
  }

  for (const e of enemies) {
    e.hp -= 130;
    if (e.hp <= 0) onEnemyKilled(e);
  }
  if (boss && boss.phase > 0) boss.hp = Math.max(1, boss.hp - 165);
  burst(p.x, p.y, 42, hero.color);
  snd("bomb", 0.4, 0);
}

/* ---------- 弹幕发射函数 ---------- */
function makeBullet(x, y, vx, vy, color, shape = "orb") {
  const r = shape === "big" ? 10.5 : shape === "rice" ? 3.8 : 4.8;
  return { x, y, vx, vy, r, color, shape };
}

function ringAt(x, y, n, s, off, color, shape = "orb") {
  for (let i = 0; i < n; i++) {
    const a = off + (i * Math.PI * 2) / n;
    bullets.push(makeBullet(x, y, Math.cos(a) * s, Math.sin(a) * s, color, shape));
  }
  snd("bullet", 0.11);
}
function aimedAt(x, y, n, spread, s, color, shape = "orb") {
  const a = Math.atan2(p.y - y, p.x - x);
  for (let i = 0; i < n; i++) {
    const q = a + (i - (n - 1) / 2) * spread;
    bullets.push(makeBullet(x, y, Math.cos(q) * s, Math.sin(q) * s, color, shape));
  }
  snd("bullet", 0.1);
}
function spiralAt(x, y, n, s, color, shape = "star") {
  const base = state.frame * 0.04;
  for (let i = 0; i < n; i++) {
    const a = base + i * 0.35;
    bullets.push(makeBullet(x, y, Math.cos(a) * s, Math.sin(a) * s, color, shape));
  }
  snd("bullet", 0.1);
}
function laserBurst(x, y) {
  for (let i = -2; i <= 2; i++) {
    lasers.push({ x: x + i * 64, y, a: Math.PI / 2 + i * 0.16, t: 0, duration: 92 });
  }
  snd("laser", 0.3);
}

function particlesUpdate(dt) {
  for (const q of particles) { q.x += q.vx * dt; q.y += q.vy * dt; q.life -= dt; }
  particles = particles.filter((q) => q.life > 0);
}
function burst(x, y, n, color = "#ffffff") {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, s = 0.8 + Math.random() * 4;
    particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 18 + Math.random() * 28, color });
  }
}

/* ---------- 渲染层 ---------- */
function draw() {
  ctx.setTransform(canvasDpr, 0, 0, canvasDpr, 0, 0);
  ctx.clearRect(0, 0, W, H);
  ctx.save();
  if (state.shakeTimer > 0) {
    const mag = state.shakeTimer * 0.36;
    ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
  }
  drawBG();
  drawPoCLine();
  if (state.sparkTimer > 0) drawMasterSpark();
  if (bombVisual > 0) {
    drawBombCircle();
    bombVisual++;
    if (bombVisual > 48) bombVisual = 0;
  }
  if (boss) drawBoss();
  for (const it of items) drawItem(it);
  for (const e of enemies) drawEnemy(e);
  for (const l of lasers) drawLaser(l);
  for (const s of shots) drawShot(s);
  for (const b of bullets) drawBullet(b);
  drawPlayer();
  for (const q of particles) {
    ctx.globalAlpha = Math.max(0, q.life / 40);
    ctx.fillStyle = q.color || "#fff";
    ctx.fillRect(q.x - 2, q.y - 2, 4, 4);
  }
  ctx.globalAlpha = 1;
  drawFloatTexts();
  if (state.freezeTimer > 0) {
    ctx.fillStyle = `rgba(200,245,255,${(state.freezeTimer / 32) * 0.16})`;
    ctx.fillRect(0, 0, W, H);
  }
  if (state.bannerTimer > 0) drawSpellCutin();
  ctx.restore();
}

function drawPoCLine() {
  const hero = PLAYABLE[state.player] || PLAYABLE.reimu;
  if (!state.running || (!isFocusActive() && p.y > hero.pocY + 60 && state.time > 3)) return;
  ctx.save();
  ctx.strokeStyle = "rgba(255,226,154,0.22)";
  ctx.setLineDash([6, 6]);
  ctx.beginPath(); ctx.moveTo(20, hero.pocY); ctx.lineTo(W - 20, hero.pocY); ctx.stroke();
  ctx.fillStyle = "rgba(255,226,154,0.45)";
  ctx.font = "600 10px 'Segoe UI',sans-serif";
  ctx.textAlign = "right";
  ctx.fillText("ITEM GET BORDER", W - 24, hero.pocY - 5);
  ctx.restore();
}

function drawMasterSpark() {
  const ratio = Math.min(1, state.sparkTimer / 14);
  const halfW = 106 * ratio;
  ctx.save();
  const g = ctx.createLinearGradient(p.x - halfW, 0, p.x + halfW, 0);
  g.addColorStop(0, "rgba(255,190,60,0)");
  g.addColorStop(0.18, "rgba(255,210,90,0.65)");
  g.addColorStop(0.5, "rgba(255,255,255,0.95)");
  g.addColorStop(0.82, "rgba(217,162,255,0.68)");
  g.addColorStop(1, "rgba(255,190,60,0)");
  ctx.fillStyle = g;
  ctx.fillRect(p.x - halfW, 0, halfW * 2, p.y - 12);
  ctx.beginPath();
  ctx.arc(p.x, p.y - 14, halfW * 0.72, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawFloatTexts() {
  if (!floatTexts.length) return;
  ctx.save();
  ctx.font = "700 13px 'Noto Sans SC','Segoe UI',sans-serif";
  ctx.textAlign = "center";
  for (const ft of floatTexts) {
    ctx.globalAlpha = Math.max(0, Math.min(1, ft.life / 18));
    ctx.fillStyle = ft.color;
    ctx.shadowBlur = 8;
    ctx.shadowColor = "#000";
    ctx.fillText(ft.text, ft.x, ft.y);
  }
  ctx.restore();
}

function drawMagicCircle(x, y, r, rot, color, alpha) {
  ctx.save();
  ctx.translate(x, y); ctx.rotate(rot); ctx.globalAlpha = alpha;
  ctx.strokeStyle = color; ctx.lineWidth = 1.3;
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, r * 0.82, 0, Math.PI * 2); ctx.stroke();
  const s = r * 0.58;
  ctx.strokeRect(-s, -s, s * 2, s * 2);
  ctx.rotate(Math.PI / 4);
  ctx.strokeRect(-s, -s, s * 2, s * 2);
  ctx.restore();
}

function drawSpellCutin() {
  const t = state.bannerTimer;
  const alpha = Math.min(1, t / 0.25, (1.75 - t) / 0.22);
  const progress = Math.max(0, Math.min(1, 1 - t / 1.75));
  const hero = PLAYABLE[state.player] || PLAYABLE.reimu;
  ctx.save();
  ctx.globalAlpha = Math.max(0, alpha);

  // 芙兰朵露 Boss 符卡宣告时滑入官方立绘 Cut-in
  if (boss && isImgReady(SPRITES.flandreFace)) {
    const slideX = W - 265 + (1 - Math.min(1, progress * 3.6)) * 120;
    const driftY = 96 + progress * 18;
    ctx.save();
    ctx.globalAlpha = Math.max(0, alpha * 0.88);
    ctx.shadowBlur = 24;
    ctx.shadowColor = "rgba(255, 65, 110, 0.65)";
    ctx.drawImage(SPRITES.flandreFace, 0, 0, 256, 256, slideX, driftY, 240, 240);
    ctx.restore();
  }

  const g = ctx.createLinearGradient(0, 125, W, 175);
  g.addColorStop(0, "rgba(180,20,60,0)");
  g.addColorStop(0.18, boss ? "rgba(190,24,68,0.52)" : "rgba(255,91,148,0.32)");
  g.addColorStop(0.5, boss ? "rgba(120,18,48,0.68)" : "rgba(217,162,255,0.38)");
  g.addColorStop(0.82, boss ? "rgba(190,24,68,0.52)" : "rgba(255,91,148,0.32)");
  g.addColorStop(1, "rgba(180,20,60,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 130, W, 46);
  ctx.strokeStyle = "rgba(255,226,154,0.72)";
  ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(32, 130); ctx.lineTo(W - 32, 130); ctx.moveTo(32, 176); ctx.lineTo(W - 32, 176); ctx.stroke();
  ctx.fillStyle = "#fff";
  ctx.font = "700 19px 'Noto Serif SC','Noto Sans SC',serif";
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.shadowBlur = 14; ctx.shadowColor = boss ? "#ff4d79" : hero.color;
  ctx.fillText("❖ " + state.bannerText + " ❖", W / 2, 153);
  ctx.restore();
}

function drawBG() {
  const hero = PLAYABLE[state.player] || PLAYABLE.reimu;
  const inBossSpell = Boolean(boss && boss.phase > 0);
  const g = ctx.createLinearGradient(0, 0, 0, H);
  if (inBossSpell) {
    g.addColorStop(0, "#240610"); g.addColorStop(0.52, "#12040a"); g.addColorStop(1, "#050206");
  } else {
    g.addColorStop(0, "#190a21"); g.addColorStop(0.5, "#090712"); g.addColorStop(1, "#020208");
  }
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);

  // 红魔乡 Extra 芙兰朵露官方符卡背景
  if (inBossSpell && isImgReady(SPRITES.flandreSpellBg)) {
    const pulse = 1 + Math.sin(state.frame * 0.025) * 0.045;
    const size = 560 * pulse;
    ctx.save();
    ctx.globalAlpha = 0.28 + Math.sin(state.frame * 0.03) * 0.06;
    ctx.translate(W / 2, 340 + Math.sin(state.frame * 0.015) * 18);
    ctx.drawImage(SPRITES.flandreSpellBg, -size / 2, -size / 2, size, size);
    ctx.restore();
  }

  drawMagicCircle(350, 240, 210, state.frame * 0.0025, inBossSpell ? "#ff4d79" : hero.color, inBossSpell ? 0.1 : 0.065);
  ctx.fillStyle = "#fff";
  for (let i = 0; i < 70; i++) {
    const x = (i * 97) % W, y = (i * 149 + state.frame * 0.14) % H;
    ctx.globalAlpha = 0.22 + ((i * 17) % 55) / 100;
    ctx.fillRect(x, y, 1.5, 1.5);
  }
  for (let i = 0; i < 16; i++) {
    const px = (i * 137 + Math.sin(state.frame * 0.015 + i) * 28 + W) % W;
    const py = (i * 113 + state.frame * (0.55 + (i % 4) * 0.15)) % H;
    ctx.save(); ctx.translate(px, py); ctx.rotate(state.frame * 0.02 + i);
    ctx.globalAlpha = 0.24; ctx.fillStyle = i % 3 === 0 ? "#ffe29a" : (inBossSpell ? "#ff5b7f" : hero.color);
    ctx.beginPath(); ctx.ellipse(0, 0, 4.2, 2.1, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  ctx.globalAlpha = 1;
  ctx.strokeStyle = "#ffffff07";
  for (let x = 0; x < W; x += 50) { ctx.beginPath(); ctx.moveTo(x, 60); ctx.lineTo(x, H); ctx.stroke(); }
}

function playerSpriteRow() {
  const l = keys.has("a") || keys.has("arrowleft"), r = keys.has("d") || keys.has("arrowright");
  return l && !r ? 1 : r && !l ? 2 : 0;
}

function drawPlayer() {
  const hero = PLAYABLE[state.player] || PLAYABLE.reimu;
  const focus = isFocusActive();

  // 僚机（1~4 枚动态渲染：灵梦阴阳玉 / 魔理沙八卦炉绿环 / 琪露诺冰晶 / 幽幽子幽蝶）
  const orbs = getOptionPositions();
  for (let i = 0; i < orbs.length; i++) {
    const o = orbs[i];
    const dir = i % 2 === 0 ? 1 : -1;
    ctx.save();
    ctx.translate(o.x, o.y);
    ctx.rotate(state.frame * 0.09 * dir);
    if (cleanSheet && hero.id === "reimu") {
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(cleanSheet, 80, 144, 16, 16, -9, -9, 18, 18);
    } else if (hero.id === "marisa" && isImgReady(SPRITES.marisa)) {
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(SPRITES.marisa, 0, 96, 32, 32, -11, -11, 22, 22);
    } else {
      ctx.shadowBlur = 10;
      ctx.shadowColor = hero.orbColor;
      ctx.fillStyle = hero.orbColor;
      ctx.beginPath(); ctx.arc(0, 0, 7, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.beginPath(); ctx.arc(0, 0, 3.3, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  // 决死窗口警示红环
  if (p.deathWindow > 0) {
    ctx.save();
    ctx.strokeStyle = "#ff4d6d";
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.deathWindow * 3.8, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }

  if (p.inv <= 0 || Math.floor(p.inv / 5) % 2 !== 0) {
    // 角色专属脚下光环
    ctx.save();
    ctx.globalAlpha = 0.34;
    ctx.strokeStyle = hero.color;
    ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.arc(p.x, p.y + 4, 22, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();

    const row = playerSpriteRow();
    const animRate = focus ? 0.13 : 0.2;
    ctx.save();
    ctx.globalAlpha = 0.98;
    ctx.imageSmoothingEnabled = false;

    if (hero.id === "marisa" && isImgReady(SPRITES.marisa)) {
      ctx.translate(p.x, p.y);
      if (row === 2) ctx.scale(-1, 1);
      if (row === 0) {
        const f = Math.floor(state.frame * animRate) % 4;
        ctx.drawImage(SPRITES.marisa, f * 32, 0, 32, 48, -24, -36, 48, 72);
      } else {
        const f = Math.floor(state.frame * animRate) % 8;
        ctx.drawImage(SPRITES.marisa, f * 32, 48, 32, 48, -24, -36, 48, 72);
      }
    } else if (hero.id === "cirno" && isImgReady(SPRITES.cirno)) {
      ctx.translate(p.x, p.y);
      if (row === 2) ctx.scale(-1, 1);
      if (row === 0) {
        const idleX = [80, 128, 176][Math.floor(state.frame * 0.14) % 3];
        ctx.drawImage(SPRITES.cirno, idleX, 0, 48, 64, -27, -36, 54, 72);
      } else {
        const f = Math.floor(state.frame * 0.16) % 2;
        const [sx, sw] = f === 0 ? [0, 36] : [38, 42];
        ctx.drawImage(SPRITES.cirno, sx, 0, sw, 64, -sw * 0.62, -36, sw * 1.24, 72);
      }
    } else if (hero.id === "yuyuko" && isImgReady(SPRITES.yuyuko)) {
      ctx.translate(p.x, p.y);
      if (row === 2) ctx.scale(-1, 1);
      const f = Math.floor(state.frame * 0.14) % 3;
      const sy = row === 0 ? 0 : 80;
      ctx.drawImage(SPRITES.yuyuko, f * 48, sy, 48, 80, -24, -40, 48, 80);
    } else if (cleanSheet) {
      const frame = Math.floor(state.frame * animRate) % 8;
      ctx.drawImage(cleanSheet, frame * 32, row * 48, 32, 48, p.x - 24, p.y - 36, 48, 72);
    } else {
      ctx.fillStyle = hero.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, 12, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  if (focus || pointer.active) {
    ctx.save();
    ctx.strokeStyle = hero.color; ctx.shadowBlur = 10; ctx.shadowColor = hero.color;
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r + 3.8, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = "#fff";
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
}

function drawBombCircle() {
  const hero = PLAYABLE[state.player] || PLAYABLE.reimu;
  const alpha = Math.max(0, 1 - bombVisual / 48);
  ctx.save();
  ctx.globalAlpha = alpha * 0.28;
  const g = ctx.createRadialGradient(p.x, p.y, 10, p.x, p.y, 380);
  g.addColorStop(0, "#fff"); g.addColorStop(0.35, hero.color); g.addColorStop(1, "rgba(255,143,189,0)");
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(p.x, p.y, 380, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  // 幽幽子 Bomb 展开官方返魂蝶巨扇！
  if (hero.id === "yuyuko" && isImgReady(SPRITES.yuyukoFan)) {
    const scale = 0.55 + Math.min(0.65, bombVisual * 0.022);
    const fw = 512 * scale;
    const fh = 256 * scale;
    ctx.save();
    ctx.globalAlpha = alpha * 0.86;
    ctx.drawImage(SPRITES.yuyukoFan, 0, 0, 512, 256, p.x - fw / 2, p.y - fh * 0.72, fw, fh);
    ctx.restore();
    return;
  }

  if (isImgReady(SPRITES.effects) && hero.id !== "reimu") {
    const size = 200 + bombVisual * 5.2;
    const col = hero.id === "cirno" ? 1 : hero.id === "marisa" ? 3 : 0;
    ctx.save();
    ctx.globalAlpha = alpha * 0.82;
    ctx.translate(p.x, p.y);
    ctx.rotate(bombVisual * 0.045);
    ctx.drawImage(SPRITES.effects, col * 64, 0, 64, 64, -size / 2, -size / 2, size, size);
    ctx.restore();
    return;
  }

  if (!cleanSheet) return;
  const frame = Math.min(3, Math.floor(bombVisual / 12));
  const size = 210 + bombVisual * 2.8;
  ctx.save();
  ctx.globalAlpha = alpha * 0.92;
  ctx.translate(p.x, p.y);
  ctx.rotate(bombVisual * 0.035);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(cleanSheet, frame * 64, 192, 64, 64, -size / 2, -size / 2, size, size);
  ctx.restore();
}

function drawShot(s) {
  ctx.save();
  ctx.translate(s.x, s.y);
  if (s.kind === "sealOrb") {
    ctx.globalAlpha = 0.85;
    ctx.shadowBlur = 14; ctx.shadowColor = s.color;
    ctx.fillStyle = s.color;
    ctx.beginPath(); ctx.arc(0, 0, 18, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.beginPath(); ctx.arc(0, 0, 9, 0, Math.PI * 2); ctx.fill();
  } else if (s.kind === "pierce") {
    ctx.globalAlpha = 0.85;
    ctx.fillStyle = s.color || "#8deaff";
    ctx.fillRect(-2.5, -15, 5, 30);
    ctx.fillStyle = "#fff";
    ctx.fillRect(-1, -15, 2, 30);
  } else if (s.kind === "ice") {
    ctx.rotate(Math.atan2(s.vy, s.vx) + Math.PI / 2);
    ctx.fillStyle = s.color || "#8deaff";
    ctx.beginPath();
    ctx.moveTo(0, -10); ctx.lineTo(4.5, 2); ctx.lineTo(0, 8); ctx.lineTo(-4.5, 2);
    ctx.closePath(); ctx.fill();
  } else if (s.kind === "butterfly" || s.kind === "fan") {
    ctx.rotate(Math.atan2(s.vy, s.vx) + Math.PI / 2);
    ctx.globalAlpha = 0.86;
    ctx.fillStyle = s.color || "#d9a2ff";
    ctx.beginPath();
    ctx.ellipse(-4, 0, 5.5, 3.2, -0.4, 0, Math.PI * 2);
    ctx.ellipse(4, 0, 5.5, 3.2, 0.4, 0, Math.PI * 2);
    ctx.fill();
  } else if (s.kind === "star") {
    ctx.rotate(state.frame * 0.15);
    ctx.drawImage(bulletSprites.star.gold, -12, -12, 24, 24);
  } else if (s.kind === "homing") {
    ctx.rotate(Math.atan2(s.vy, s.vx));
    ctx.drawImage(bulletSprites.rice.pink, -11, -8, 22, 16);
  } else if (cleanSheet) {
    ctx.globalAlpha = 0.86;
    ctx.rotate(Math.atan2(s.vy, s.vx));
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(cleanSheet, 0, 144, 16, 16, -9, -9, 18, 18);
  } else {
    ctx.fillStyle = "#ff9fc8";
    ctx.fillRect(-2, -8, 4, 14);
  }
  ctx.restore();
}

function drawItem(it) {
  const isP = it.kind === "power";
  if (isImgReady(SPRITES.etama)) {
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(SPRITES.etama, isP ? 0 : 16, 0, 16, 16, it.x - 11, it.y - 11, 22, 22);
    ctx.restore();
    return;
  }
  ctx.save();
  ctx.translate(it.x, it.y);
  ctx.fillStyle = isP ? "#ff4d6d" : "#4ea8ff";
  ctx.strokeStyle = "#fff";
  ctx.lineWidth = 1.4;
  ctx.fillRect(-7, -7, 14, 14);
  ctx.strokeRect(-7, -7, 14, 14);
  ctx.fillStyle = "#fff";
  ctx.font = "bold 10px sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(isP ? "P" : "点", 0, 0.5);
  ctx.restore();
}

const ETAMA_SMALL_COL = { pink: 4, red: 2, blue: 6, purple: 3, gold: 13, ice: 8 };
const ETAMA_BIG_COL = { pink: 2, red: 1, blue: 3, purple: 3, gold: 6, ice: 4 };

function drawBullet(b) {
  const shape = b.shape || "orb";
  if (isImgReady(SPRITES.etama) && shape !== "star") {
    if (shape === "rice") {
      const col = ETAMA_SMALL_COL[b.color] ?? 4;
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate((b.frozen ? 0.6 : Math.atan2(b.vy, b.vx)) + Math.PI / 2);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(SPRITES.etama, col * 16, 64, 16, 16, -10, -10, 20, 20);
      ctx.restore();
      return;
    }
    if (shape === "big") {
      const col = ETAMA_BIG_COL[b.color] ?? 1;
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(SPRITES.etama, col * 32, 128, 32, 32, b.x - 22, b.y - 22, 44, 44);
      ctx.restore();
      return;
    }
    const col = ETAMA_SMALL_COL[b.color] ?? 4;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(SPRITES.etama, col * 16, 48, 16, 16, b.x - 10, b.y - 10, 20, 20);
    ctx.restore();
    return;
  }

  if (shape === "rice") {
    const sp = bulletSprites.rice[b.color] || bulletSprites.rice.pink;
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(b.frozen ? 0.6 : Math.atan2(b.vy, b.vx));
    ctx.drawImage(sp, -14, -10);
    ctx.restore();
  } else if (shape === "star") {
    const sp = bulletSprites.star[b.color] || bulletSprites.star.gold;
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(b.frozen ? 0 : state.frame * 0.08);
    ctx.drawImage(sp, -16, -16);
    ctx.restore();
  } else if (shape === "big") {
    const sp = bulletSprites.big[b.color] || bulletSprites.big.red;
    ctx.drawImage(sp, b.x - 28, b.y - 28);
  } else {
    const sp = bulletSprites.orb[b.color] || bulletSprites.orb.pink;
    ctx.drawImage(sp, b.x - 16, b.y - 16);
  }
}

function drawEnemy(e) {
  ctx.save();
  ctx.translate(e.x, e.y);

  if (e.type === "spin" && isImgReady(SPRITES.flandre)) {
    // 红魔馆血红蝙蝠
    const f = Math.floor(e.t * 0.22) % 4;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(SPRITES.flandre, f * 64, 224, 64, 32, -32, -16, 64, 32);
  } else if (isImgReady(SPRITES.fairies)) {
    ctx.imageSmoothingEnabled = false;
    if (e.vx > 0.35) ctx.scale(-1, 1);
    if (e.type === "big") {
      // 大妖精 / 暗黑女仆妖精
      const f = Math.floor(e.t * 0.14) % 8;
      ctx.drawImage(SPRITES.fairies, f * 32, 208, 32, 48, -22, -33, 44, 66);
    } else {
      const moving = Math.abs(e.vx) > 0.4;
      const f = (moving ? 4 : 0) + (Math.floor(e.t * 0.18) % 4);
      const sy = e.type === "v" ? 32 : 0; // 粉色妖精 / 蓝色妖精
      ctx.drawImage(SPRITES.fairies, f * 32, sy, 32, 32, -20, -20, 40, 40);
    }
  } else {
    const flap = Math.sin(e.t * 0.25) * 0.28;
    ctx.fillStyle = e.type === "big" ? "rgba(255,226,154,0.45)" : "rgba(141,234,255,0.38)";
    ctx.beginPath(); ctx.ellipse(-e.r * 0.9, -2, e.r * 0.75, e.r * 0.35, -0.35 + flap, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(e.r * 0.9, -2, e.r * 0.75, e.r * 0.35, 0.35 - flap, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = e.type === "big" ? "#ffdf9a" : "#ff8fbd";
    ctx.beginPath(); ctx.arc(0, 0, e.r * 0.72, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.beginPath(); ctx.arc(0, 0, e.r * 0.34, 0, Math.PI * 2); ctx.fill();
  }

  if (e.type === "big" && e.max) {
    ctx.setTransform(canvasDpr, 0, 0, canvasDpr, 0, 0);
    ctx.translate(e.x, e.y);
    ctx.strokeStyle = "#ff5b94"; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(0, 0, e.r + 8, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0, e.hp / e.max)); ctx.stroke();
  }
  ctx.restore();
}

function drawBoss() {
  if (!boss) return;

  // 官方红魔气场环 + 双层魔法阵
  if (isImgReady(SPRITES.effects)) {
    const aura = 136 + Math.sin(state.frame * 0.08) * 14;
    ctx.save();
    ctx.globalAlpha = 0.55;
    ctx.translate(boss.x, boss.y);
    ctx.rotate(state.frame * 0.02);
    ctx.drawImage(SPRITES.effects, 0, 0, 64, 64, -aura / 2, -aura / 2, aura, aura);
    ctx.restore();
  }
  drawMagicCircle(boss.x, boss.y, 78, -state.frame * 0.014, "#ff5b8a", 0.5);
  drawMagicCircle(boss.x, boss.y, 54, state.frame * 0.02, "#ffe29a", 0.42);

  // 三符「Four of a Kind」期间渲染 3 具环绕的绯红分身残影
  if (boss.phase === 3 && isImgReady(SPRITES.flandre)) {
    for (let i = 0; i < 3; i++) {
      const a = state.frame * 0.024 + (i * Math.PI * 2) / 3;
      const cx = boss.x + Math.cos(a) * 92;
      const cy = boss.y + Math.sin(a) * 34;
      ctx.save();
      ctx.globalAlpha = 0.48;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(SPRITES.flandre, 128, 80, 64, 80, cx - 34, cy - 42, 68, 85);
      ctx.restore();
    }
  }

  // 芙兰朵露本体精灵图（七彩结晶翼动态扇动）
  ctx.save();
  ctx.translate(boss.x, boss.y + Math.sin(state.frame * 0.07) * 4);
  if (isImgReady(SPRITES.flandre)) {
    ctx.imageSmoothingEnabled = false;
    const moving = Math.abs(boss.vx || 0) > 0.65;
    if (moving) {
      if (boss.vx > 0) ctx.scale(-1, 1);
      const f = Math.floor(state.frame * 0.14) % 2;
      ctx.drawImage(SPRITES.flandre, f * 64, 80, 64, 80, -38, -48, 76, 95);
    } else {
      const f = Math.floor(state.frame * 0.16) % 4;
      ctx.drawImage(SPRITES.flandre, f * 64, 0, 64, 80, -38, -48, 76, 95);
    }
  } else if (isImgReady(bossPortrait)) {
    ctx.beginPath(); ctx.arc(0, 0, 26, 0, Math.PI * 2); ctx.clip();
    ctx.drawImage(bossPortrait, -26, -26, 52, 52);
  } else {
    ctx.fillStyle = "#ff8fbd";
    ctx.beginPath(); ctx.arc(0, 0, 24, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function drawLaser(l) {
  const active = l.t >= 24 && l.t < l.duration - 12;
  const halfW = l.t < 24 ? 1.5 : 5.5;
  const alpha = l.t < 24 ? 0.45 : l.t >= l.duration - 12 ? Math.max(0, (l.duration - l.t) / 12) : 1;
  ctx.save();
  ctx.translate(l.x, l.y); ctx.rotate(l.a); ctx.globalAlpha = alpha;
  const grad = ctx.createLinearGradient(0, 0, 760, 0);
  grad.addColorStop(0, "#fff");
  grad.addColorStop(0.15, active ? "#ff8fbd" : "#ffd0e4");
  grad.addColorStop(1, "#ff8fbd00");
  ctx.fillStyle = grad;
  ctx.fillRect(0, -halfW, 760, halfW * 2);
  ctx.restore();
}

function fmt(n) { return String(Math.max(0, Math.floor(n))).padStart(8, "0"); }

let lastLivesKey = "";
let lastBombsKey = "";

function syncUI() {
  const orbCnt = Math.min(4, Math.max(1, Math.floor(state.power)));
  document.getElementById("score").textContent = fmt(state.score);
  document.getElementById("hi").textContent = fmt(hi);
  document.getElementById("hudPower").textContent = state.power >= 4 ? "MAX" : state.power.toFixed(2);
  const maxHeartSlots = Math.max(3, state.lives);
  const livesKey = `${state.lives}/${maxHeartSlots}`;
  if (livesKey !== lastLivesKey) {
    lastLivesKey = livesKey;
    const filled = Math.max(0, state.lives);
    const empty = Math.max(0, maxHeartSlots - filled);
    document.getElementById("lives").innerHTML =
      gameIcon("heart").repeat(filled) + gameIcon("heart-empty").repeat(empty);
  }
  const bombsKey = String(state.bombs);
  if (bombsKey !== lastBombsKey) {
    lastBombsKey = bombsKey;
    document.getElementById("bombs").innerHTML = state.bombs > 0
      ? gameIcon("spell-star").repeat(state.bombs)
      : "—";
  }
  document.getElementById("graze").textContent = "GRAZE " + String(state.grazes).padStart(3, "0");
  document.getElementById("powerText").textContent = `${state.power.toFixed(2)} / 4.00`;
  document.querySelector("#powerBar i").style.width = ((state.power / 4) * 100) + "%";
  document.getElementById("orbText").textContent = `${orbCnt} 枚`;
  document.getElementById("posText").textContent = `${Math.round(p?.x || 350)} / ${Math.round(p?.y || 780)}`;
  document.getElementById("focusText").textContent = isFocusActive() ? "ON" : "OFF";
  document.getElementById("modeText").textContent = { stage: "道中 + Boss", free: "自由耐久", boss: "符卡战" }[state.mode];
  document.getElementById("timeText").textContent = `${String(Math.floor(state.time / 60)).padStart(2, "0")}:${String(Math.floor(state.time % 60)).padStart(2, "0")}`;
  document.getElementById("phaseText").textContent = boss ? `${boss.phase} / 4` : "—";
  document.getElementById("captureText").textContent = String(state.captures);

  const marker = document.getElementById("bossMarker");
  const bonusTag = document.getElementById("spellBonusTag");
  if (boss) {
    document.querySelector("#bossBar i").style.width = Math.max(0, (boss.hp / boss.max) * 100) + "%";
    const spellTitles = {
      0: "FLANDRE SCARLET",
      1: "禁忌「Cranberry Trap」",
      2: "禁忌「Laevateinn」",
      3: "禁忌「Four of a Kind」",
      4: "秘弹「之后就一个人都没有了吗？」",
    };
    document.getElementById("bossName").textContent = state.bannerTimer > 0
      ? state.bannerText
      : (spellTitles[boss.phase] || `PHASE ${boss.phase}`);
    document.getElementById("spellTimer").textContent = boss.phase === 0 ? "READY" : `${Math.max(0, boss.limit - boss.t).toFixed(1)}s`;
    if (bonusTag) {
      bonusTag.textContent = boss.phase === 0 ? "" : (boss.spellFailed ? "BONUS FAILED" : `BONUS +${15000 + boss.phase * 5000}`);
      bonusTag.style.color = boss.spellFailed ? "#a89fb2" : "#ffe29a";
    }
    marker.style.display = "block";
    marker.style.left = Math.max(8, Math.min(92, (boss.x / W) * 100)) + "%";
  } else {
    document.querySelector("#bossBar i").style.width = "0";
    document.getElementById("bossName").textContent = "";
    document.getElementById("spellTimer").textContent = "";
    if (bonusTag) bonusTag.textContent = "";
    marker.style.display = "none";
  }
}

reset();
draw();
