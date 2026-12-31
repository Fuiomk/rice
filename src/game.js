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
    portrait: "./th_res/sprites/reimu_face.png",
    color: "#ff7fa8",
    orbColor: "#ff5c7c",
    speed: 4.85,
    focusSpeed: 2.1,
    magnetBonus: 0,
    pocY: 230,
    stats: { spd: 72, pwr: 78, rng: 88 },
    spellName: "灵符「梦想封印」",
    desc: "<b>灵梦</b>：均衡全能，阴阳玉发射<b>自动追踪诱导弹</b>；Bomb 释放六色梦想封印光玉轰击清屏。",
  },
  marisa: {
    id: "marisa",
    name: "雾雨魔理沙",
    seal: "雾雨",
    avatar: "./img/marisa-avatar.webp",
    portrait: "./th_res/sprites/marisa_face.png",
    color: "#ffe07d",
    orbColor: "#ffd06b",
    speed: 5.5,
    focusSpeed: 2.45,
    magnetBonus: 0,
    pocY: 225,
    stats: { spd: 95, pwr: 96, rng: 66 },
    spellName: "恋符「Master Spark」",
    desc: "<b>魔理沙</b>：极速高伤，八卦炉发射<b>贯通星光激光</b>；Bomb 倾泻全屏彩虹极限魔炮持续轰击！",
  },
  cirno: {
    id: "cirno",
    name: "琪露诺",
    seal: "氷精",
    avatar: "./img/cirno-avatar.webp",
    portrait: "./th_res/sprites/cirno_face.png",
    color: "#8deaff",
    orbColor: "#74dfff",
    speed: 5.05,
    focusSpeed: 2.2,
    magnetBonus: 14,
    pocY: 230,
    stats: { spd: 80, pwr: 74, rng: 94 },
    spellName: "冰符「Perfect Freeze」",
    desc: "<b>琪露诺</b>：广域冰锥扇面压制道中；Bomb 发动<b>完美冻结</b>急冻满屏弹幕随后粉碎化星！",
  },
  yuyuko: {
    id: "yuyuko",
    name: "西行寺幽幽子",
    seal: "幽冥",
    avatar: "./img/yuyuko-avatar.webp",
    portrait: "./th_res/sprites/yuyuko_face.png",
    color: "#d9a2ff",
    orbColor: "#e8b4ff",
    speed: 4.55,
    focusSpeed: 1.95,
    magnetBonus: 78,
    pocY: 285,
    stats: { spd: 64, pwr: 84, rng: 92 },
    spellName: "死符「华胥的永眠」",
    desc: "<b>幽幽子</b>：超大吸点范围与更低回收线，幽蝶追尾；Bomb 展开<b>返魂蝶巨扇</b>消弹化点。",
  },
};

const DIFFICULTY = {
  easy:    { id: "easy",    label: "EASY",    bulletMul: 0.72, speedMul: 0.82, cdMul: 1.24, scoreMul: 0.8 },
  normal:  { id: "normal",  label: "NORMAL",  bulletMul: 1.00, speedMul: 1.00, cdMul: 1.00, scoreMul: 1.0 },
  lunatic: { id: "lunatic", label: "LUNATIC", bulletMul: 1.32, speedMul: 1.18, cdMul: 0.80, scoreMul: 1.5 },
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

/* ---------- 持久化 STG 战斗与显示设置 ---------- */
const SETTINGS_KEY = "gensokyo_stg_settings_v1";
const stgSettings = {
  autoFire: true,
  alwaysHitbox: false,
  screenShake: true,
  pocLine: true,
  startLives: 3,
  bgDim: 0.80,
  bgmVol: 0.70,
  sfxVol: 0.75,
};
try {
  const raw = localStorage.getItem(SETTINGS_KEY);
  if (raw) {
    const parsed = JSON.parse(raw);
    if (typeof parsed.autoFire === "boolean") stgSettings.autoFire = parsed.autoFire;
    if (typeof parsed.alwaysHitbox === "boolean") stgSettings.alwaysHitbox = parsed.alwaysHitbox;
    if (typeof parsed.screenShake === "boolean") stgSettings.screenShake = parsed.screenShake;
    if (typeof parsed.pocLine === "boolean") stgSettings.pocLine = parsed.pocLine;
    if (parsed.startLives === 3 || parsed.startLives === 5) stgSettings.startLives = parsed.startLives;
    if (typeof parsed.bgDim === "number" && !Number.isNaN(parsed.bgDim)) {
      stgSettings.bgDim = Math.max(0.35, Math.min(1, parsed.bgDim));
    }
    if (typeof parsed.bgmVol === "number" && !Number.isNaN(parsed.bgmVol)) {
      stgSettings.bgmVol = Math.max(0, Math.min(1, parsed.bgmVol));
    }
    if (typeof parsed.sfxVol === "number" && !Number.isNaN(parsed.sfxVol)) {
      stgSettings.sfxVol = Math.max(0, Math.min(1, parsed.sfxVol));
    }
  }
} catch (_) {}

function saveSettings() {
  try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(stgSettings)); } catch (_) {}
}

let muted = false;
let masterVol = stgSettings.sfxVol;
try {
  muted = localStorage.getItem("danmaku_mute") === "1";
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
  const tr = BGM_TRACKS[currentBgmKey];
  if (el) el.textContent = tr ? `♪ ${tr.title}` : "♪ 待机中";
  document.querySelectorAll(".bgm-chip[data-bgm]").forEach((btn) => {
    btn.classList.toggle("is-playing", btn.dataset.bgm === currentBgmKey);
  });
}

document.querySelectorAll(".bgm-chip[data-bgm]").forEach((btn) => {
  btn.addEventListener("click", () => {
    warmAudioBank();
    if (muted) { muted = false; syncAudioControls(); }
    playBgm(btn.dataset.bgm);
    snd("select", 0.22);
  });
});

function syncBgmVolume() {
  if (!bgmAudio) return;
  bgmAudio.volume = muted ? 0 : Math.max(0, Math.min(1, stgSettings.bgmVol * 0.65));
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
  masterVol = stgSettings.sfxVol;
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
  const volSvg = gameIcon(muted ? "volume-off" : "volume-on");

  if (muteBtn) muteBtn.innerHTML = `${volSvg}<span>${muted ? "音频：关闭" : "音频：开启"}</span>`;
  if (mMute) mMute.innerHTML = volSvg;

  const bgmSlider = document.getElementById("setBgmVol");
  const bgmVal = document.getElementById("setBgmVolVal");
  const sfxSlider = document.getElementById("setSfxVol");
  const sfxVal = document.getElementById("setSfxVolVal");
  if (bgmSlider) bgmSlider.value = String(Math.round(stgSettings.bgmVol * 100));
  if (bgmVal) bgmVal.textContent = `${Math.round(stgSettings.bgmVol * 100)}%`;
  if (sfxSlider) sfxSlider.value = String(Math.round(stgSettings.sfxVol * 100));
  if (sfxVal) sfxVal.textContent = `${Math.round(stgSettings.sfxVol * 100)}%`;
}

function toggleMute() {
  muted = !muted;
  try { localStorage.setItem("danmaku_mute", muted ? "1" : "0"); } catch (_) {}
  syncAudioControls();
  if (!muted) snd("select", 0.25);
}

const _muteBtn = document.getElementById("muteBtn");
const _mobileMute = document.getElementById("mobileMute");
if (_muteBtn) _muteBtn.onclick = toggleMute;
if (_mobileMute) _mobileMute.onclick = toggleMute;
syncAudioControls();

/* ---------- Settings 弹窗控制 ---------- */
function syncSettingsUI() {
  const bindToggle = (id, on, onTxt, offTxt) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.setAttribute("aria-pressed", on ? "true" : "false");
    el.textContent = on ? onTxt : offTxt;
  };
  bindToggle("setAutoFire", stgSettings.autoFire, "开启", "按住 Z");
  bindToggle("setAlwaysHitbox", stgSettings.alwaysHitbox, "常驻显示", "仅低速");
  bindToggle("setShake", stgSettings.screenShake, "开启", "关闭");
  bindToggle("setPocLine", stgSettings.pocLine, "开启", "关闭");
  bindToggle("setStartLives", stgSettings.startLives === 5, "5 残", "3 残");
  const dimSlider = document.getElementById("setBgDim");
  const dimVal = document.getElementById("setBgDimVal");
  if (dimSlider) dimSlider.value = String(Math.round(stgSettings.bgDim * 100));
  if (dimVal) dimVal.textContent = `${Math.round(stgSettings.bgDim * 100)}%`;
  syncAudioControls();
}

function openSettingsModal() {
  const modal = document.getElementById("settingsModal");
  if (!modal) return;
  if (typeof state !== "undefined" && state.running) pause();
  syncSettingsUI();
  modal.hidden = false;
  snd("select", 0.22);
}

function closeSettingsModal() {
  const modal = document.getElementById("settingsModal");
  if (!modal || modal.hidden) return;
  modal.hidden = true;
  snd("ok", 0.22);
}

["startSettingsBtn", "pauseSettingsBtn", "sideSettingsBtn"].forEach((id) => {
  const el = document.getElementById(id);
  if (el) el.addEventListener("click", openSettingsModal);
});
document.getElementById("closeSettingsBtn")?.addEventListener("click", closeSettingsModal);
document.getElementById("settingsModal")?.addEventListener("click", (e) => {
  if (e.target && e.target.id === "settingsModal") closeSettingsModal();
});

document.getElementById("setAutoFire")?.addEventListener("click", () => {
  stgSettings.autoFire = !stgSettings.autoFire;
  saveSettings(); syncSettingsUI(); snd("select", 0.2);
});
document.getElementById("setAlwaysHitbox")?.addEventListener("click", () => {
  stgSettings.alwaysHitbox = !stgSettings.alwaysHitbox;
  saveSettings(); syncSettingsUI(); snd("select", 0.2);
  if (typeof state !== "undefined" && !state.running) draw();
});
document.getElementById("setShake")?.addEventListener("click", () => {
  stgSettings.screenShake = !stgSettings.screenShake;
  saveSettings(); syncSettingsUI(); snd("select", 0.2);
});
document.getElementById("setPocLine")?.addEventListener("click", () => {
  stgSettings.pocLine = !stgSettings.pocLine;
  saveSettings(); syncSettingsUI(); snd("select", 0.2);
  if (typeof state !== "undefined" && !state.running) draw();
});
document.getElementById("setStartLives")?.addEventListener("click", () => {
  stgSettings.startLives = stgSettings.startLives === 5 ? 3 : 5;
  saveSettings(); syncSettingsUI(); snd("select", 0.2);
  if (typeof state !== "undefined" && !state.running && !state.paused) { reset(); draw(); }
});
document.getElementById("setBgDim")?.addEventListener("input", (e) => {
  stgSettings.bgDim = Math.max(0.35, Math.min(1, Number(e.target.value) / 100));
  saveSettings(); syncSettingsUI();
  if (typeof state !== "undefined" && !state.running) draw();
});
document.getElementById("setBgmVol")?.addEventListener("input", (e) => {
  stgSettings.bgmVol = Math.max(0, Math.min(1, Number(e.target.value) / 100));
  if (stgSettings.bgmVol > 0 && muted) {
    muted = false;
    try { localStorage.setItem("danmaku_mute", "0"); } catch (_) {}
  }
  saveSettings(); syncAudioControls();
});
document.getElementById("setSfxVol")?.addEventListener("input", (e) => {
  stgSettings.sfxVol = Math.max(0, Math.min(1, Number(e.target.value) / 100));
  if (stgSettings.sfxVol > 0 && muted) {
    muted = false;
    try { localStorage.setItem("danmaku_mute", "0"); } catch (_) {}
  }
  saveSettings(); syncAudioControls();
});
syncSettingsUI();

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
  scarletMoon:    loadSprite("./th_res/sprites/scarlet_moon.png"),
  reimuFace:      loadSprite("./th_res/sprites/reimu_face.png"),
  marisaFace:     loadSprite("./th_res/sprites/marisa_face.png"),
  cirnoFace:      loadSprite("./th_res/sprites/cirno_face.png"),
  yuyukoFace:     loadSprite("./th_res/sprites/yuyuko_face.png"),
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
    const sm = document.getElementById("settingsModal");
    if (sm && !sm.hidden) { closeSettingsModal(); return; }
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
  const portraitEl = document.getElementById("startPortraitImg");
  if (portraitEl) {
    portraitEl.src = hero.portrait || hero.avatar;
    portraitEl.alt = hero.name;
  }
  const heroTitleEl = document.getElementById("startHeroTitle");
  if (heroTitleEl) heroTitleEl.textContent = `${hero.name} · ${hero.spellName}`;
  const spdEl = document.getElementById("statSpd");
  const pwrEl = document.getElementById("statPwr");
  const rngEl = document.getElementById("statRng");
  if (spdEl && hero.stats) spdEl.style.width = `${hero.stats.spd}%`;
  if (pwrEl && hero.stats) pwrEl.style.width = `${hero.stats.pwr}%`;
  if (rngEl && hero.stats) rngEl.style.width = `${hero.stats.rng}%`;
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

let selectedDiff = "normal";
function applyDifficultyUI(diffId) {
  selectedDiff = DIFFICULTY[diffId] ? diffId : "normal";
  document.querySelectorAll("#diffSelectGrid .diffBtn").forEach((b) => {
    b.classList.toggle("active", b.dataset.diff === selectedDiff);
  });
  const badge = document.getElementById("diffBadge");
  if (badge) {
    badge.textContent = DIFFICULTY[selectedDiff].label;
    badge.className = `diff-badge is-${selectedDiff}`;
  }
}
document.getElementById("diffSelectGrid")?.addEventListener("click", (e) => {
  const btn = e.target.closest(".diffBtn");
  if (!btn) return;
  applyDifficultyUI(btn.dataset.diff);
  snd("select", 0.25);
});

let selectedMode = "stage";
let selectedStartSpell = 0;

function syncSpellPickVisibility() {
  const wrap = document.getElementById("spellPickWrap");
  if (wrap) wrap.hidden = selectedMode !== "boss";
}

document.querySelectorAll(".modeBtn").forEach((b) => {
  b.onclick = () => {
    document.querySelectorAll(".modeBtn").forEach((x) => x.classList.remove("active"));
    b.classList.add("active");
    selectedMode = b.dataset.mode;
    syncSpellPickVisibility();
    snd("select", 0.25);
  };
});

document.getElementById("spellPickGrid")?.addEventListener("click", (e) => {
  const chip = e.target.closest(".sp-chip[data-spell]");
  if (!chip) return;
  selectedStartSpell = Number(chip.dataset.spell) || 0;
  document.querySelectorAll("#spellPickGrid .sp-chip").forEach((c) => {
    c.classList.toggle("active", c === chip);
  });
  snd("select", 0.22);
});
syncSpellPickVisibility();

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

const EXTEND_THRESHOLDS = [150000, 400000, 800000];

const state = {
  running: false, paused: false, mode: "stage", player: "reimu", diff: "normal",
  score: 0, lives: 3, bombs: 3, power: 1, grazes: 0, captures: 0,
  nextExtendIdx: 0,
  time: 0, frame: 0, phase: 1,
  bannerText: "", bannerTimer: 0, shakeTimer: 0,
  freezeTimer: 0, sparkTimer: 0,
  stageTitleTimer: 0, bossWarningTimer: 0,
  spellBgAlpha: 0,
  playerCutin: null, // { heroId, text, timer, max }
  bossCutin: null,   // { text, timer, max }
};
let p, bullets, enemies, shots, particles, lasers, items, floatTexts, boss, stage, spawnTimer;
let shockwaves = [], hitSparks = [], cancelStars = [], laevateinn = null;
let last = 0, acc = 0, raf = 0, bombVisual = 0;

applySelectedPlayerUI(selectedPlayer, false);
applyDifficultyUI(selectedDiff);

function getDiff() {
  return DIFFICULTY[state.diff] || DIFFICULTY.normal;
}

function cancelLoop() { if (raf) { cancelAnimationFrame(raf); raf = 0; } }

function makeBoss(practiceSpell = 0) {
  return {
    x: 350, y: -50, vx: 0, targetX: 350, targetY: 165, moveTimer: 0,
    hp: 950, max: 950, phase: 0, t: 0, limit: practiceSpell > 0 ? 1.35 : 2.3,
    practiceSpell,
    spellFailed: false, lastCountdownSec: 6, hitFlash: 0,
    alpha: 1, teleportCd: 0, swordCd: 1.4,
    clones: [],
  };
}

function addFloatText(x, y, text, color = "#ffe29a") {
  floatTexts.push({ x, y, text, color, life: 54, maxLife: 54 });
}

function addShockwave(x, y, maxR, color = "#ff7fa8", lineW = 3, life = 28) {
  shockwaves.push({ x, y, r: 8, maxR, color, lineW, life, maxLife: life });
}

function spawnHitSparks(x, y, color = "#ffe29a", count = 5) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 2.4 + Math.random() * 4.5;
    hitSparks.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 10 + Math.random() * 8, maxLife: 18, color });
  }
}

function cancelBulletsToStars(color = "#ffe29a", maxStars = 90) {
  let count = 0;
  const step = Math.max(1, Math.ceil(bullets.length / maxStars));
  for (let i = 0; i < bullets.length; i++) {
    const b = bullets[i];
    if (i % step === 0) {
      const a = Math.random() * Math.PI * 2;
      cancelStars.push({
        x: b.x, y: b.y,
        vx: Math.cos(a) * 2.2, vy: Math.sin(a) * 2.2 - 1.2,
        life: 62, color,
      });
    }
    count++;
  }
  bullets = [];
  lasers = [];
  laevateinn = null;
  if (count > 0) addScore(Math.round(count * 35 * getDiff().scoreMul));
  return count;
}

function checkExtend() {
  while (state.nextExtendIdx < EXTEND_THRESHOLDS.length && state.score >= EXTEND_THRESHOLDS[state.nextExtendIdx]) {
    state.nextExtendIdx++;
    if (state.lives < 5) {
      state.lives++;
      snd("extend", 0.48);
      addShockwave(p.x, p.y, 140, "#ff8fbd", 3.5, 32);
      addFloatText(p.x, p.y - 28, "EXTEND! ♥+1", "#ff8fbd");
    } else {
      state.bombs = Math.min(5, state.bombs + 1);
      snd("extend", 0.45);
      addShockwave(p.x, p.y, 130, "#ffe29a", 3.5, 30);
      addFloatText(p.x, p.y - 28, "BOMB +1 ☆", "#ffe29a");
    }
  }
}

function addScore(pts) {
  state.score += Math.round(pts);
  if (state.score > hi) hi = state.score;
  checkExtend();
}

function reset() {
  const hero = PLAYABLE[selectedPlayer] || PLAYABLE.reimu;
  state.mode = selectedMode;
  state.player = hero.id;
  state.diff = selectedDiff;
  state.score = 0;
  state.lives = stgSettings.startLives;
  state.bombs = stgSettings.startLives >= 5 ? 4 : 3;
  state.power = state.mode === "boss" ? 4.0 : 1.0;
  state.grazes = 0; state.captures = 0; state.nextExtendIdx = 0;
  state.time = 0; state.frame = 0; state.phase = 1;
  state.bannerText = ""; state.bannerTimer = 0; state.shakeTimer = 0;
  state.freezeTimer = 0; state.sparkTimer = 0;
  state.stageTitleTimer = state.mode === "stage" ? 3.8 : 0;
  state.bossWarningTimer = state.mode === "boss" ? 1.8 : 0;
  state.spellBgAlpha = 0;
  state.playerCutin = null;
  state.bossCutin = null;
  bombVisual = 0; acc = 0;
  mobileFocusToggled = false;
  syncMobileFocusBtn();

  p = {
    x: 350, y: 780, r: 3.1,
    speed: hero.speed, focusSpeed: hero.focusSpeed,
    shotCd: 0, optCd: 0, inv: 0, grazeCd: 0, deathWindow: 0,
  };
  bullets = []; enemies = []; shots = []; particles = []; lasers = []; items = []; floatTexts = [];
  shockwaves = []; hitSparks = []; cancelStars = []; laevateinn = null;
  spawnTimer = 28;
  boss = state.mode === "boss" ? makeBoss(selectedStartSpell) : null;
  stage = {
    section: 1,
    sectionName: state.mode === "boss" ? "符卡练习 · 芙兰朵露" : state.mode === "free" ? "耐久生存 · 90 秒" : "I · 绯红迎宾",
    progress: state.mode === "boss" ? 100 : 0,
    wave: 0,
    midbossSpawned: false,
    midbossDoneAt: -1,
    climaxWave: 0,
    bossSpawned: false,
  };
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
  if (state.stageTitleTimer > 0) state.stageTitleTimer = Math.max(0, state.stageTitleTimer - dt / 60);
  if (state.bossWarningTimer > 0) state.bossWarningTimer = Math.max(0, state.bossWarningTimer - dt / 60);
  if (state.playerCutin) {
    state.playerCutin.timer -= dt / 60;
    if (state.playerCutin.timer <= 0) state.playerCutin = null;
  }
  if (state.bossCutin) {
    state.bossCutin.timer -= dt / 60;
    if (state.bossCutin.timer <= 0) state.bossCutin = null;
  }

  // 符卡领域背景平滑过渡
  const wantSpellBg = (boss && boss.phase > 0) ? 1 : 0;
  state.spellBgAlpha += (wantSpellBg - state.spellBgAlpha) * 0.045 * dt;

  // 决死结界计时窗口：10 帧内未按 X 则正式扣命
  if (p.deathWindow > 0) {
    p.deathWindow -= dt;
    if (p.deathWindow <= 0) {
      p.deathWindow = 0;
      loseLife();
      if (!state.running) return;
    }
  }

  // 琪露诺 Perfect Freeze 冰封结束时碎裂消弹化星
  if (state.freezeTimer > 0) {
    state.freezeTimer -= dt;
    if (state.freezeTimer <= 0) {
      let shattered = 0;
      for (const b of bullets) {
        if (b.frozen) {
          shattered++;
          if (shattered % 2 === 0) {
            burst(b.x, b.y, 3, "#dbf8ff");
            cancelStars.push({ x: b.x, y: b.y, vx: (Math.random() - 0.5) * 3, vy: -1.5, life: 56, color: "#9bf2ff" });
          }
        }
      }
      bullets = bullets.filter((b) => !b.frozen);
      addScore(shattered * 40 * getDiff().scoreMul);
      addShockwave(p.x, p.y, 340, "#8deaff", 4, 24);
      state.shakeTimer = 14;
      snd("slash", 0.42);
    }
  }

  // 魔理沙 Master Spark 持续巨炮判定
  if (state.sparkTimer > 0) {
    state.sparkTimer -= dt;
    state.shakeTimer = Math.max(state.shakeTimer, 6);
    const beamHalfW = 112;
    bullets = bullets.filter((b) => {
      if (b.y < p.y && Math.abs(b.x - p.x) < beamHalfW) {
        if (Math.random() < 0.35) cancelStars.push({ x: b.x, y: b.y, vx: (Math.random() - 0.5) * 2.4, vy: -1, life: 48, color: "#ffe07d" });
        addScore(20);
        return false;
      }
      return true;
    });
    for (const e of enemies) {
      if (e.y < p.y && Math.abs(e.x - p.x) < beamHalfW + e.r) {
        e.hp -= 4.4 * dt;
        e.hitFlash = 3;
        if (e.hp <= 0) onEnemyKilled(e);
      }
    }
    if (boss && boss.phase > 0 && Math.abs(boss.x - p.x) < beamHalfW + 34) {
      boss.hp = Math.max(1, boss.hp - 3.2 * dt);
      boss.hitFlash = 3;
      if (state.frame % 3 === 0) spawnHitSparks(boss.x + (Math.random() - 0.5) * 28, boss.y + 10, "#ffe07d", 3);
      addScore(10);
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
  if (!stgSettings.autoFire && !keys.has("z") && !pointer.active) return;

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

/* ---------- 五段编排道中关卡（迎宾 → 蝙蝠合围 → 红魔门卫中 Boss → 终盘狂岚 → 芙兰朵露） ---------- */
function updateStage(dt) {
  const df = getDiff();
  if (!stage.bossSpawned) {
    const t = state.time;

    if (t < 11) {
      // Section I: 绯红迎宾 — 快速攒 P 火力，双侧妖精编队交错飞入
      stage.section = 1;
      stage.sectionName = "I · 绯红迎宾";
      stage.progress = Math.min(22, (t / 11) * 22);
      spawnTimer -= dt;
      if (spawnTimer <= 0) {
        stage.wave++;
        spawnTimer = Math.round(78 * df.cdMul);
        if (stage.wave % 2 === 1) spawnPair();
        else spawnLine(5);
      }
    } else if (t < 21) {
      // Section II: 蝙蝠合围 — V 型编队与血红蝙蝠交错弹幕
      stage.section = 2;
      stage.sectionName = "II · 蝙蝠合围";
      stage.progress = 22 + Math.min(23, ((t - 11) / 10) * 23);
      spawnTimer -= dt;
      if (spawnTimer <= 0) {
        stage.wave++;
        spawnTimer = Math.round(86 * df.cdMul);
        if (stage.wave % 3 === 0) spawnSpinner();
        else if (stage.wave % 3 === 1) spawnV();
        else spawnPair();
      }
    } else if (!stage.midbossSpawned) {
      // Section III: 中 Boss「红魔门卫大妖精」登场
      stage.section = 3;
      stage.sectionName = "III · 红魔门卫中 Boss";
      stage.progress = 46;
      if (enemies.length === 0 || t >= 23.5) {
        stage.midbossSpawned = true;
        spawnMidboss();
        flashText("MIDBOSS · 红魔馆门卫大妖精");
        addShockwave(350, 150, 220, "#ffe29a", 3.5, 28);
        snd("charge", 0.36);
      }
    } else if (stage.midbossDoneAt < 0) {
      // 等待中 Boss 击破或 16 秒后撤退
      stage.section = 3;
      stage.sectionName = "III · 红魔门卫中 Boss";
      const mb = enemies.find((e) => e.type === "midboss");
      if (mb) {
        const hpDone = 1 - Math.max(0, mb.hp / mb.max);
        stage.progress = 46 + hpDone * 24;
      } else {
        stage.midbossDoneAt = t;
        spawnTimer = 36;
      }
    } else {
      // Section IV: 终盘狂岚（中 Boss 结束后 11 秒冲刺，随后迎战芙兰朵露）
      const elapsed = t - stage.midbossDoneAt;
      if (elapsed < 11) {
        stage.section = 4;
        stage.sectionName = "IV · 终盘狂岚";
        stage.progress = 70 + Math.min(26, (elapsed / 11) * 26);
        spawnTimer -= dt;
        if (spawnTimer <= 0) {
          stage.climaxWave++;
          spawnTimer = Math.round(92 * df.cdMul);
          if (stage.climaxWave === 1 || stage.climaxWave === 3) spawnBigFairy();
          else if (stage.climaxWave === 2) { spawnV(); spawnPair(); }
          else spawnSpinner();
        }
      } else if (enemies.length === 0 || elapsed >= 14.5) {
        stage.section = 5;
        stage.sectionName = "V · 芙兰朵露决战";
        stage.progress = 100;
        stage.bossSpawned = true;
        boss = makeBoss(0);
        state.bossWarningTimer = 2.1;
        addShockwave(350, 180, 260, "#ff476e", 4, 34);
        snd("charge", 0.45);
        playBgm("boss");
      }
    }
  } else {
    stage.section = 5;
    stage.sectionName = "V · 芙兰朵露决战";
    stage.progress = 100;
  }
  enemies.forEach((e) => enemyAI(e, dt));
}

function updateFree() {
  const df = getDiff();
  const c1 = Math.max(12, Math.round(24 * df.cdMul));
  const c2 = Math.max(40, Math.round(74 * df.cdMul));
  if (state.frame % c1 === 0) ringAt(350, 150, Math.round(20 * df.bulletMul), 1.7 * df.speedMul, state.frame * 0.02, "pink", "rice");
  if (state.frame % c2 === 0) aimedAt(350, 150, Math.max(5, Math.round(9 * df.bulletMul)), 0.085, 2.9 * df.speedMul, "blue", "kunai");
  if (state.frame % 130 === 0) spiralAt(350, 150, Math.round(16 * df.bulletMul), 1.85 * df.speedMul, "gold", "star");
  if (state.time >= 90) end(true, "自由躲弹幕 · 90 秒生存达成");
}

function triggerBossCutin(spellName) {
  state.bannerText = spellName;
  state.bannerTimer = 2.0;
  state.bossCutin = { text: spellName, timer: 1.95, max: 1.95 };
  if (boss) addShockwave(boss.x, boss.y, 380, "#ff476e", 4.5, 34);
}

function triggerPlayerCutin(heroId, spellName) {
  state.playerCutin = { heroId, text: spellName, timer: 1.7, max: 1.7 };
  addShockwave(p.x, p.y, 360, (PLAYABLE[heroId] || PLAYABLE.reimu).color, 4.5, 30);
}

function updateBoss(dt) {
  if (!boss) return;
  const df = getDiff();
  const prevX = boss.x;
  boss.t += dt / 60;
  boss.x += (boss.targetX - boss.x) * 0.055 * dt;
  boss.y += (boss.targetY - boss.y) * 0.055 * dt;
  boss.vx = boss.x - prevX;
  if (boss.hitFlash > 0) boss.hitFlash -= dt;

  if (boss.phase === 0) {
    const readyAt = boss.practiceSpell > 0 ? 1.35 : 2.2;
    if (boss.t >= readyAt) {
      const startP = boss.practiceSpell > 0 ? boss.practiceSpell : 1;
      const limits = { 1: 28, 2: 34, 3: 38, 4: 46 };
      const spellNames = {
        1: "禁忌「Cranberry Trap」",
        2: "禁忌「Laevateinn」",
        3: "禁忌「Four of a Kind」",
        4: "秘弹「之后就一个人都没有了吗？」",
      };
      boss.phase = startP; boss.t = 0; boss.limit = limits[startP] || 32;
      boss.hp = startP === 1 ? 980 : 920 + startP * 190;
      boss.max = boss.hp;
      boss.spellFailed = false; boss.lastCountdownSec = 6;
      boss.alpha = 1; boss.clones = [];
      boss.swordCd = 1.2; boss.teleportCd = 1.4;
      state.phase = startP;
      triggerBossCutin(spellNames[startP] || "禁忌「Cranberry Trap」");
      snd("card", 0.45);
    }
    return;
  }

  // 最后 5 秒倒计时提示音
  const remSec = Math.ceil(Math.max(0, boss.limit - boss.t));
  if (remSec <= 5 && remSec > 0 && remSec < boss.lastCountdownSec) {
    boss.lastCountdownSec = remSec;
    snd("countdown", 0.28, 120);
  }

  // 更新莱瓦汀火焰巨剑（Phase 2）
  if (laevateinn) {
    laevateinn.t += dt;
    laevateinn.x = boss.x;
    laevateinn.y = boss.y + 8;
    const chargeEnd = laevateinn.chargeFrames;
    const sweepEnd = chargeEnd + laevateinn.sweepFrames;
    if (laevateinn.t === chargeEnd) {
      snd("slash", 0.46, 0);
      snd("laser", 0.34, 0);
      state.shakeTimer = 16;
      addShockwave(boss.x, boss.y, 240, "#ff8b3d", 4, 24);
    }
    if (laevateinn.t >= chargeEnd && laevateinn.t <= sweepEnd) {
      const u = (laevateinn.t - chargeEnd) / laevateinn.sweepFrames;
      const ease = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
      laevateinn.angle = laevateinn.startAngle + (laevateinn.endAngle - laevateinn.startAngle) * ease;
      // 剑身甩出炽热火星
      if (state.frame % 2 === 0) {
        const dist = 80 + Math.random() * 520;
        const ex = laevateinn.x + Math.cos(laevateinn.angle) * dist;
        const ey = laevateinn.y + Math.sin(laevateinn.angle) * dist;
        particles.push({
          x: ex, y: ey,
          vx: (Math.random() - 0.5) * 2.2, vy: 1 + Math.random() * 2,
          life: 16 + Math.random() * 14, color: Math.random() < 0.5 ? "#ffe29a" : "#ff5a36",
        });
      }
    }
    if (laevateinn.t > sweepEnd + 18) laevateinn = null;
  }

  // 常规移动（Phase 2 挥剑时暂停移动，Phase 4 使用瞬移）
  if (boss.phase !== 4) {
    boss.moveTimer += dt / 60;
    if (boss.moveTimer >= 3.4 && !laevateinn) {
      boss.moveTimer = 0;
      boss.targetX = 160 + Math.random() * 380;
      boss.targetY = 125 + Math.random() * 65;
    }
    boss.alpha += (1 - boss.alpha) * 0.1 * dt;
  }

  if (state.freezeTimer <= 0) {
    const phase = boss.phase;
    const f = state.frame;

    if (phase === 1) {
      // Phase 1: 禁忌「Cranberry Trap」—— 经典红蓝交叉几何陷阱 + 延迟加速棱晶弹
      boss.clones = [];
      const cdMain = Math.max(16, Math.round(28 * df.cdMul));
      const cdTrap = Math.max(58, Math.round(88 * df.cdMul));
      if (f % cdMain === 0) {
        const alt = Math.floor(f / cdMain) % 2 === 0;
        const count = Math.max(12, Math.round(18 * df.bulletMul));
        const sp = (alt ? 2.0 : 1.75) * df.speedMul;
        const off = alt ? f * 0.025 : -f * 0.025;
        ringAt(boss.x, boss.y, count, sp, off, alt ? "red" : "blue", alt ? "rice" : "orb");
      }
      if (f % cdTrap === 0) {
        // 左右两侧放出暂停后骤然交错加速的蔓越莓陷阱弹
        const n = Math.max(6, Math.round(9 * df.bulletMul));
        [-1, 1].forEach((side) => {
          const sx = boss.x + side * 88;
          const sy = boss.y + 18;
          addShockwave(sx, sy, 56, side < 0 ? "#ff5a7f" : "#64c8ff", 2, 18);
          for (let i = 0; i < n; i++) {
            const baseA = Math.atan2(p.y - sy, p.x - sx) + (i - (n - 1) / 2) * 0.15;
            const b = makeBullet(sx, sy, Math.cos(baseA) * 0.55, Math.sin(baseA) * 0.55, side < 0 ? "pink" : "blue", "kunai");
            b.delay = 28;
            b.accelVx = Math.cos(baseA) * 3.15 * df.speedMul;
            b.accelVy = Math.sin(baseA) * 3.15 * df.speedMul;
            bullets.push(b);
          }
        });
        snd("kira", 0.25);
      }
    } else if (phase === 2) {
      // Phase 2: 禁忌「Laevateinn」—— 莱瓦汀巨型火焰大剑横扫 + 炙热星火弹幕
      boss.clones = [];
      boss.swordCd -= dt / 60;
      if (boss.swordCd <= 0 && !laevateinn) {
        boss.swordCd = 3.8 * df.cdMul;
        const dir = Math.random() < 0.5 ? 1 : -1;
        laevateinn = {
          x: boss.x, y: boss.y + 8,
          startAngle: Math.PI / 2 - dir * 1.02,
          endAngle: Math.PI / 2 + dir * 1.02,
          angle: Math.PI / 2 - dir * 1.02,
          t: 0,
          chargeFrames: 42,
          sweepFrames: 54,
          len: 760,
        };
        addShockwave(boss.x, boss.y, 140, "#ffe07d", 3.5, 26);
        snd("charge", 0.42);
      }
      const cdFire = Math.max(24, Math.round(38 * df.cdMul));
      if (f % cdFire === 0) {
        ringAt(boss.x, boss.y, Math.max(10, Math.round(14 * df.bulletMul)), 1.95 * df.speedMul, f * 0.04, "red", "fire");
      }
      const cdStar = Math.max(46, Math.round(68 * df.cdMul));
      if (f % cdStar === 0) {
        aimedAt(boss.x, boss.y, Math.max(5, Math.round(7 * df.bulletMul)), 0.11, 3.05 * df.speedMul, "gold", "star");
      }
    } else if (phase === 3) {
      // Phase 3: 禁忌「Four of a Kind」—— 四重分身阵型同步齐射飞刀与交叉激光
      if (boss.clones.length !== 3) {
        boss.clones = [
          { x: boss.x, y: boss.y },
          { x: boss.x, y: boss.y },
          { x: boss.x, y: boss.y },
        ];
      }
      const formationX = [130, 275, 425, 570];
      const sway = Math.sin(boss.t * 1.15) * 48;
      boss.targetX = formationX[1] + sway;
      boss.targetY = 152 + Math.sin(boss.t * 1.7) * 20;
      const cloneTargets = [
        [formationX[0] + sway * 0.65, 168 + Math.cos(boss.t * 1.5) * 18],
        [formationX[2] + sway * 0.8,  152 - Math.sin(boss.t * 1.7) * 20],
        [formationX[3] + sway * 0.65, 168 - Math.cos(boss.t * 1.5) * 18],
      ];
      for (let i = 0; i < 3; i++) {
        boss.clones[i].x += (cloneTargets[i][0] - boss.clones[i].x) * 0.08 * dt;
        boss.clones[i].y += (cloneTargets[i][1] - boss.clones[i].y) * 0.08 * dt;
      }

      const emitters = [{ x: boss.x, y: boss.y }, ...boss.clones];
      const cdKnife = Math.max(26, Math.round(42 * df.cdMul));
      if (f % cdKnife === 0) {
        const idx = Math.floor(f / cdKnife) % emitters.length;
        const em = emitters[idx];
        aimedAt(em.x, em.y, Math.max(3, Math.round(5 * df.bulletMul)), 0.12, 3.35 * df.speedMul, idx % 2 === 0 ? "red" : "purple", "knife");
        addShockwave(em.x, em.y, 44, "#ff6f9c", 2, 16);
      }
      const cdRing = Math.max(40, Math.round(62 * df.cdMul));
      if (f % cdRing === 0) {
        for (const em of emitters) {
          ringAt(em.x, em.y, Math.max(6, Math.round(8 * df.bulletMul)), 1.85 * df.speedMul, f * 0.03, "pink", "orb");
        }
      }
      if (f % Math.round(135 * df.cdMul) === 0) {
        laserBurst(boss.x, boss.y);
      }
    } else {
      // Phase 4: 秘弹「之后就一个人都没有了吗？」—— 影化瞬移 + 七彩同心大环 + 边缘交错弹幕帘
      boss.clones = [];
      boss.teleportCd -= dt / 60;
      const cycle = (boss.t % 4.4);
      if (cycle < 1.1) {
        boss.alpha = Math.max(0.16, boss.alpha - 0.04 * dt);
      } else {
        boss.alpha = Math.min(1, boss.alpha + 0.06 * dt);
      }
      if (boss.teleportCd <= 0) {
        boss.teleportCd = 3.2 * df.cdMul;
        addShockwave(boss.x, boss.y, 120, "#ff8fbd", 3, 24);
        boss.targetX = 140 + Math.random() * 420;
        boss.targetY = 120 + Math.random() * 90;
        boss.x = boss.targetX;
        boss.y = boss.targetY;
        addShockwave(boss.x, boss.y, 150, "#ffe29a", 3.5, 26);
        const colors = ["red", "gold", "ice", "blue", "purple", "pink"];
        const col = colors[Math.floor(boss.t) % colors.length];
        ringAt(boss.x, boss.y, Math.max(18, Math.round(26 * df.bulletMul)), 2.2 * df.speedMul, f * 0.05, col, "star");
        ringAt(boss.x, boss.y, Math.max(10, Math.round(14 * df.bulletMul)), 1.55 * df.speedMul, -f * 0.04, "pink", "big");
        snd("kira", 0.3);
      }
      // 屏幕左右边缘周期性编织交错秘弹帘
      const cdCurtain = Math.max(18, Math.round(28 * df.cdMul));
      if (f % cdCurtain === 0) {
        const row = Math.floor(f / cdCurtain);
        const y = 90 + ((row * 78) % 340);
        const fromLeft = row % 2 === 0;
        const sx = fromLeft ? 10 : W - 10;
        const vx = (fromLeft ? 1 : -1) * 2.45 * df.speedMul;
        const colors = ["red", "gold", "blue", "purple", "pink"];
        const col = colors[row % colors.length];
        for (let k = -1; k <= 1; k++) {
          bullets.push(makeBullet(sx, y + k * 28, vx, 0.72 * df.speedMul + k * 0.14, col, "rice"));
        }
        snd("bullet", 0.09);
      }
      const cdAim = Math.max(36, Math.round(52 * df.cdMul));
      if (f % cdAim === 0) {
        aimedAt(boss.x, boss.y, Math.max(5, Math.round(9 * df.bulletMul)), 0.075, 3.6 * df.speedMul, "red", "knife");
      }
    }
  }

  const nextNames = {
    1: "禁忌「Laevateinn」",
    2: "禁忌「Four of a Kind」",
    3: "秘弹「之后就一个人都没有了吗？」",
  };
  if (boss.hp <= 0) {
    const timeBonus = Math.max(0, Math.floor((boss.limit - boss.t) * 80));
    cancelBulletsToStars("#ffe29a", 100);
    addShockwave(boss.x, boss.y, 440, "#ffe29a", 5, 34);
    addScore((12000 + timeBonus) * df.scoreMul);
    if (!boss.spellFailed) {
      const capBonus = Math.round((20000 + boss.phase * 8000) * df.scoreMul);
      state.captures++;
      addScore(capBonus);
      snd("bonus", 0.48);
      addFloatText(boss.x, boss.y + 38, `GET SPELL CARD BONUS! +${capBonus}`, "#ffe29a");
    } else {
      snd("slash", 0.36);
    }
    dropBurstItems(boss.x, boss.y, 5, 7);
    if (boss.practiceSpell > 0) {
      snd("bossBoom", 0.5);
      burst(boss.x, boss.y, 55, "#ffe29a");
      addShockwave(boss.x, boss.y, 460, "#ff476e", 5, 36);
      const spellLabels = {
        1: "禁忌「Cranberry Trap」",
        2: "禁忌「Laevateinn」",
        3: "禁忌「Four of a Kind」",
        4: "秘弹「之后就一个人都没有了吗？」",
      };
      end(true, `符卡练习突破 · ${spellLabels[boss.phase] || ""}`);
    } else if (boss.phase < 4) {
      nextSpell(nextNames[boss.phase] || "SPELL CARD BREAK");
    } else {
      snd("bossBoom", 0.55);
      burst(boss.x, boss.y, 70, "#ffe29a");
      addShockwave(boss.x, boss.y, 520, "#ff476e", 6, 40);
      end(true, "红魔馆地下室 · 全符卡完美突破");
    }
    return;
  }
  if (boss.t >= boss.limit) {
    cancelBulletsToStars("#8deaff", 70);
    snd("timeout", 0.4);
    if (boss.practiceSpell > 0) end(true, "符卡练习 · 耐久生还达成");
    else if (boss.phase < 4) nextSpell("TIME OUT · " + (nextNames[boss.phase] || "NEXT SPELL"));
    else end(true, "秘弹终符耐久 · 时间到生还");
  }
}

function nextSpell(name) {
  const limits = { 1: 28, 2: 34, 3: 38, 4: 46 };
  boss.phase++;
  boss.t = 0;
  boss.limit = limits[boss.phase] || 45;
  boss.hp = 920 + boss.phase * 190;
  boss.max = boss.hp;
  boss.spellFailed = false;
  boss.lastCountdownSec = 6;
  boss.alpha = 1;
  boss.swordCd = 1.2;
  boss.teleportCd = 1.4;
  boss.clones = [];
  laevateinn = null;
  state.phase = boss.phase;
  triggerBossCutin(name);
  snd("card", 0.45);
}

function flashText(name) {
  state.bannerText = name;
  state.bannerTimer = 1.75;
}

/* ---------- 敌机生成与 AI（含曲线机动） ---------- */
let enemySeq = 1;
function spawnPair() {
  [-1, 1].forEach((s) => enemies.push({
    id: enemySeq++, x: 350 + s * 250, y: 36, vx: -s * 1.45, vy: 1.15,
    hp: 42, max: 42, r: 17, t: 0, fired: false, fireCd: 34, type: "pair", curve: s * 0.025, hitFlash: 0,
  }));
}
function spawnLine(n) {
  const dir = Math.random() < 0.5 ? 1 : -1;
  for (let i = 0; i < n; i++) {
    enemies.push({
      id: enemySeq++, x: dir > 0 ? 110 + i * 115 : W - (110 + i * 115), y: 26 - i * 20,
      vx: dir * 0.35, vy: 1.2,
      hp: 38, max: 38, r: 15, t: 0, fired: false, fireCd: 42 + i * 8, type: "line", waveAmp: 1.35, hitFlash: 0,
    });
  }
}
function spawnV() {
  for (let i = 0; i < 5; i++) {
    enemies.push({
      id: enemySeq++, x: 350 + (i - 2) * 76, y: 28 - Math.abs(i - 2) * 14, vx: (i - 2) * 0.42, vy: 1.08,
      hp: 46, max: 46, r: 16, t: 0, fired: false, fireCd: 36, type: "v", hitFlash: 0,
    });
  }
}
function spawnSpinner() {
  enemies.push({
    id: enemySeq++, x: 350, y: 26, vx: 0, vy: 0.9,
    hp: 135, max: 135, r: 22, t: 0, fired: false, fireCd: 26, type: "spin", hitFlash: 0,
  });
}
function spawnBigFairy() {
  [-1, 1].forEach((s) => enemies.push({
    id: enemySeq++, x: 350 + s * 175, y: 26, vx: 0, vy: 1.45,
    hp: 185, max: 185, r: 24, t: 0, fired: false, fireCd: 32, type: "big", hitFlash: 0,
  }));
}
function spawnMidboss() {
  enemies.push({
    id: enemySeq++, x: 350, y: -32, vx: 0, vy: 2.2,
    hp: 760, max: 760, r: 30, t: 0, limitFrames: 960,
    fired: false, fireCd: 46, subCd: 84, type: "midboss", hitFlash: 0,
  });
}

function enemyAI(e, dt) {
  const df = getDiff();
  e.t += dt;
  if (e.hitFlash > 0) e.hitFlash -= dt;

  if (e.type === "midboss") {
    if (e.t < 58) {
      e.y += (160 - e.y) * 0.08 * dt;
    } else if (e.t < e.limitFrames) {
      const targetX = 350 + Math.sin((e.t - 58) * 0.022) * 165;
      const targetY = 152 + Math.cos((e.t - 58) * 0.036) * 26;
      e.vx = (targetX - e.x) * 0.08;
      e.x += e.vx * dt;
      e.y += (targetY - e.y) * 0.08 * dt;
    } else {
      // 超时撤退
      e.y -= 3.6 * dt;
      if (e.y < -70) e.dead = true;
      return;
    }
  } else if (e.type === "big" && e.y >= 165 && e.t < 245) {
    e.y = 165 + Math.sin(e.t * 0.06) * 4;
  } else if (e.type === "spin" && e.y >= 190 && e.t < 220) {
    e.x = 350 + Math.sin((e.t - 60) * 0.03) * 130;
  } else {
    if (e.waveAmp) e.x += Math.sin(e.t * 0.07) * e.waveAmp * dt;
    e.x += e.vx * dt;
    e.y += e.vy * dt;
  }

  if (state.freezeTimer > 0) return;

  e.fireCd -= dt;
  if (e.type === "midboss" && e.t >= 58) {
    e.subCd -= dt;
    if (e.fireCd <= 0) {
      e.fireCd = Math.round(34 * df.cdMul);
      const alt = Math.floor(e.t / 34) % 2 === 0;
      ringAt(e.x, e.y, Math.max(12, Math.round(16 * df.bulletMul)), 2.05 * df.speedMul, e.t * 0.045, alt ? "gold" : "pink", alt ? "star" : "rice");
    }
    if (e.subCd <= 0) {
      e.subCd = Math.round(78 * df.cdMul);
      aimedAt(e.x, e.y, Math.max(5, Math.round(7 * df.bulletMul)), 0.105, 3.05 * df.speedMul, "blue", "kunai");
      addShockwave(e.x, e.y, 72, "#ffe29a", 2.2, 18);
    }
  } else if (e.type === "pair" && !e.fired && e.t >= 34) {
    e.fired = true;
    aimedAt(e.x, e.y, Math.max(3, Math.round(5 * df.bulletMul)), 0.11, 2.75 * df.speedMul, "red", "kunai");
  } else if (e.type === "line" && e.fireCd <= 0) {
    e.fireCd = Math.round(70 * df.cdMul);
    aimedAt(e.x, e.y, Math.max(2, Math.round(3 * df.bulletMul)), 0.12, 2.55 * df.speedMul, "blue", "orb");
  } else if (e.type === "v" && !e.fired && e.t >= 36) {
    e.fired = true;
    ringAt(e.x, e.y, Math.max(8, Math.round(10 * df.bulletMul)), 1.8 * df.speedMul, 0, "pink", "rice");
  } else if (e.type === "spin" && e.fireCd <= 0) {
    e.fireCd = Math.round(28 * df.cdMul);
    ringAt(e.x, e.y, Math.max(10, Math.round(14 * df.bulletMul)), 1.9 * df.speedMul, e.t * 0.06, "red", "knife");
  } else if (e.type === "big" && e.fireCd <= 0 && e.y >= 155) {
    e.fireCd = Math.round(38 * df.cdMul);
    ringAt(e.x, e.y, Math.max(8, Math.round(12 * df.bulletMul)), 1.9 * df.speedMul, e.t * 0.045, "gold", "rice");
    aimedAt(e.x, e.y, 3, 0.095, 3.05 * df.speedMul, "red", "big");
  }

  if (e.y > H + 60 || e.x < -80 || e.x > W + 80) e.dead = true;
}

/* ---------- 掉落道具（P / 点） ---------- */
function dropBurstItems(x, y, pCount, ptCount) {
  for (let i = 0; i < pCount; i++) {
    items.push({ x: x + (Math.random() - 0.5) * 38, y, vx: (Math.random() - 0.5) * 1.5, vy: -2.7 - Math.random(), kind: "power" });
  }
  for (let i = 0; i < ptCount; i++) {
    items.push({ x: x + (Math.random() - 0.5) * 38, y, vx: (Math.random() - 0.5) * 1.5, vy: -2.5 - Math.random(), kind: "point" });
  }
}

function onEnemyKilled(e) {
  if (e.killedHandled) return;
  e.killedHandled = true;
  if (e.type === "midboss") {
    const pts = Math.round(12000 * getDiff().scoreMul);
    addScore(pts);
    cancelBulletsToStars("#ffe29a", 85);
    burst(e.x, e.y, 46, "#ffe29a");
    addShockwave(e.x, e.y, 320, "#ffe29a", 4.5, 32);
    state.shakeTimer = Math.max(state.shakeTimer, 14);
    state.bombs = Math.min(5, state.bombs + 1);
    snd("extend", 0.48);
    snd("bossBoom", 0.42);
    addFloatText(e.x, e.y - 22, "MIDBOSS BREAK · BOMB +1", "#ffe29a");
    dropBurstItems(e.x, e.y, 4, 6);
    return;
  }
  const pts = Math.round((e.type === "big" ? 800 : e.type === "spin" ? 450 : 180) * getDiff().scoreMul);
  addScore(pts);
  burst(e.x, e.y, e.type === "big" ? 22 : 13, e.type === "big" ? "#ffe29a" : "#ff8fbd");
  addShockwave(e.x, e.y, e.type === "big" ? 96 : 54, e.type === "big" ? "#ffe29a" : "#ff8fbd", 2.5, 18);
  if (e.type === "big" || e.type === "spin") addFloatText(e.x, e.y - 10, `+${pts}`, "#ffe29a");
  snd("enemy", 0.24);
  if (e.type === "big" || e.type === "spin") dropBurstItems(e.x, e.y, 2, 3);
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
    b.age = (b.age || 0) + dt;
    if (!b.frozen) {
      if (b.delay > 0) {
        b.delay -= dt;
        if (b.delay <= 0 && b.accelVx !== undefined) {
          b.vx = b.accelVx;
          b.vy = b.accelVy;
          b.age = 0; // 加速瞬间重新闪光
        }
      }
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
  const magnetDist = (isFocusActive() ? 175 : 102) + hero.magnetBonus;
  const pocActive = p.y < hero.pocY;

  for (const it of items) {
    const d = Math.hypot(p.x - it.x, p.y - it.y);
    if (pocActive || d < magnetDist || it.magnet) {
      it.magnet = true;
      const a = Math.atan2(p.y - it.y, p.x - it.x);
      it.x += Math.cos(a) * 10.2 * dt;
      it.y += Math.sin(a) * 10.2 * dt;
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
            addShockwave(p.x, p.y, 120, "#ffe29a", 3, 22);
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
        addScore((state.power >= 4 ? 260 : 120) * getDiff().scoreMul);
      } else {
        const ptBase = 400 + state.grazes * 5;
        addScore((pocActive ? ptBase : Math.round(ptBase * 0.65)) * getDiff().scoreMul);
        snd("item", 0.17, 25);
      }
    }
  }
  items = items.filter((it) => !it.taken && it.y < H + 40);

  // 消弹星辰自动磁吸回自机
  for (const st of cancelStars) {
    st.life -= dt;
    const a = Math.atan2(p.y - st.y, p.x - st.x);
    st.vx = st.vx * 0.88 + Math.cos(a) * 1.45 * dt;
    st.vy = st.vy * 0.88 + Math.sin(a) * 1.45 * dt;
    st.x += st.vx * dt;
    st.y += st.vy * dt;
    if (Math.hypot(p.x - st.x, p.y - st.y) < 22) {
      st.life = 0;
      addScore(60 * getDiff().scoreMul);
      snd("item", 0.11, 35);
    }
  }
  cancelStars = cancelStars.filter((st) => st.life > 0);

  for (const sw of shockwaves) {
    sw.life -= dt;
    sw.r = sw.maxR * (1 - Math.pow(Math.max(0, sw.life / sw.maxLife), 1.8));
  }
  shockwaves = shockwaves.filter((sw) => sw.life > 0);

  for (const hs of hitSparks) {
    hs.x += hs.vx * dt;
    hs.y += hs.vy * dt;
    hs.vx *= 0.92;
    hs.vy *= 0.92;
    hs.life -= dt;
  }
  hitSparks = hitSparks.filter((hs) => hs.life > 0);

  for (const ft of floatTexts) {
    ft.y -= 0.72 * dt;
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
        e.hitFlash = 3;
        spawnHitSparks(s.x, s.y, s.color || "#ffe29a", 3);
        if (s.pierce && s.hitIds) {
          s.hitIds.add(e.id);
        } else {
          s.y = -200;
        }
        if (e.hp <= 0) onEnemyKilled(e);
        if (!s.pierce) break;
      }
    }
    if (boss && boss.phase > 0 && s.y > -100 && Math.hypot(s.x - boss.x, s.y - boss.y) < 40 + (s.r || 0)) {
      if (!s.pierce || !s.hitBoss) {
        boss.hp -= s.d;
        boss.hitFlash = 3;
        addScore(16);
        if (Math.random() < 0.45) spawnHitSparks(s.x, s.y, s.color || "#ff8fbd", 2);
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
    if (d < 22 + (b.r - 5) && d > p.r + b.r && p.grazeCd <= 0) {
      state.grazes++; addScore(65 * getDiff().scoreMul); p.grazeCd = 2;
      snd("graze", 0.18);
      spawnHitSparks(p.x, p.y, "#8deaff", 4);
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
    if (perp < 22 && perp >= p.r + 4 && p.grazeCd <= 0) {
      state.grazes++; addScore(65 * getDiff().scoreMul); p.grazeCd = 2;
      snd("graze", 0.18); spawnHitSparks(p.x, p.y, "#8deaff", 3);
    }
    if (perp < p.r + 4 && p.inv <= 0) {
      triggerHit();
      break;
    }
  }

  // 莱瓦汀火焰巨剑实时线段碰撞判定
  if (laevateinn && laevateinn.t >= laevateinn.chargeFrames && laevateinn.t <= laevateinn.chargeFrames + laevateinn.sweepFrames) {
    const dx = p.x - laevateinn.x, dy = p.y - laevateinn.y;
    const cos = Math.cos(laevateinn.angle), sin = Math.sin(laevateinn.angle);
    const proj = dx * cos + dy * sin;
    if (proj > 24 && proj < laevateinn.len) {
      const perp = Math.abs(-dx * sin + dy * cos);
      if (perp < 34 && perp >= p.r + 12 && p.grazeCd <= 0) {
        state.grazes++; addScore(90 * getDiff().scoreMul); p.grazeCd = 2;
        snd("graze", 0.2); spawnHitSparks(p.x, p.y, "#ffe29a", 5);
      }
      if (perp < p.r + 11 && p.inv <= 0) {
        triggerHit();
      }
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
    addShockwave(p.x, p.y, 90, "#ff4d6d", 3, 14);
    snd("countdown", 0.42, 0);
  } else {
    loseLife();
  }
}

function loseLife() {
  state.lives--;
  p.inv = 120;
  state.shakeTimer = 18;
  bullets = []; lasers = []; laevateinn = null;
  burst(p.x, p.y, 36, "#ff8fbd");
  addShockwave(p.x, p.y, 240, "#ff4d6d", 4.5, 28);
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
  state.shakeTimer = 22;
  bombVisual = 1;

  if (wasDeathbomb) {
    addFloatText(p.x, p.y - 34, "决死结界!", "#ff8fbd");
  }
  triggerPlayerCutin(hero.id, hero.spellName);

  if (hero.id === "cirno") {
    // 冰符「Perfect Freeze」：先将全屏弹幕急冻为白冰晶，32 帧后粉碎化星
    for (const b of bullets) {
      b.frozen = true;
      b.color = "ice";
      b.vx = 0;
      b.vy = 0;
    }
    lasers = []; laevateinn = null;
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
    // 恋符「Master Spark」：持续 92 帧全屏彩虹粗魔炮
    state.sparkTimer = 92;
    lasers = []; laevateinn = null;
    burst(p.x, p.y - 20, 44, "#ffe29a");
    snd("laser", 0.45, 0);
    return;
  }

  // 灵梦「梦想封印」 / 幽幽子「华胥的永眠」
  const cleared = cancelBulletsToStars(hero.color, 90);
  addScore(500 + cleared * 20);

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
  burst(p.x, p.y, 44, hero.color);
  snd("bomb", 0.4, 0);
}

/* ---------- 弹幕发射函数 ---------- */
function makeBullet(x, y, vx, vy, color, shape = "orb") {
  const r = shape === "big" ? 10.5 : shape === "fire" ? 8.5 : shape === "knife" ? 4.4 : shape === "rice" || shape === "kunai" ? 3.8 : 4.8;
  return { x, y, vx, vy, r, color, shape, age: 0 };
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
    const a = Math.random() * Math.PI * 2, s = 0.8 + Math.random() * 4.2;
    particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 18 + Math.random() * 28, color });
  }
}

/* ---------- 渲染层 ---------- */
function draw() {
  ctx.setTransform(canvasDpr, 0, 0, canvasDpr, 0, 0);
  ctx.clearRect(0, 0, W, H);
  ctx.save();
  if (stgSettings.screenShake && state.shakeTimer > 0) {
    const mag = state.shakeTimer * 0.42;
    ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
  }

  drawBG();
  drawPoCLine();
  drawShockwaves();
  if (state.sparkTimer > 0) drawMasterSpark();
  if (bombVisual > 0) {
    drawBombCircle();
    bombVisual++;
    if (bombVisual > 48) bombVisual = 0;
  }
  if (boss) drawBoss();
  for (const it of items) drawItem(it);
  drawCancelStars();
  for (const e of enemies) drawEnemy(e);
  for (const l of lasers) drawLaser(l);
  if (laevateinn) drawLaevateinn();
  for (const s of shots) drawShot(s);
  for (const b of bullets) drawBullet(b);
  drawPlayer();
  drawHitSparks();

  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (const q of particles) {
    ctx.globalAlpha = Math.max(0, q.life / 36);
    ctx.fillStyle = q.color || "#fff";
    ctx.beginPath();
    ctx.arc(q.x, q.y, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  drawFloatTexts();
  if (state.freezeTimer > 0) {
    ctx.fillStyle = `rgba(200,245,255,${(state.freezeTimer / 32) * 0.2})`;
    ctx.fillRect(0, 0, W, H);
  }
  if (state.stageTitleTimer > 0) drawStageTitle();
  if (state.bossWarningTimer > 0) drawBossWarning();
  if (state.bossCutin) drawBossCutin();
  if (state.playerCutin) drawPlayerCutin();
  ctx.restore();
}

function drawPoCLine() {
  if (!stgSettings.pocLine) return;
  const hero = PLAYABLE[state.player] || PLAYABLE.reimu;
  if (!state.running || (!isFocusActive() && p.y > hero.pocY + 60 && state.time > 3)) return;
  ctx.save();
  ctx.strokeStyle = "rgba(255,226,154,0.26)";
  ctx.setLineDash([6, 6]);
  ctx.beginPath(); ctx.moveTo(20, hero.pocY); ctx.lineTo(W - 20, hero.pocY); ctx.stroke();
  ctx.fillStyle = "rgba(255,226,154,0.52)";
  ctx.font = "600 10px 'JetBrains Mono',sans-serif";
  ctx.textAlign = "right";
  ctx.fillText("ITEM GET BORDER", W - 24, hero.pocY - 5);
  ctx.restore();
}

function drawShockwaves() {
  if (!shockwaves.length) return;
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (const sw of shockwaves) {
    const a = Math.max(0, sw.life / sw.maxLife);
    ctx.globalAlpha = a * 0.78;
    ctx.strokeStyle = sw.color;
    ctx.lineWidth = sw.lineW * a + 0.8;
    ctx.beginPath();
    ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawHitSparks() {
  if (!hitSparks.length) return;
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (const hs of hitSparks) {
    const a = Math.max(0, hs.life / hs.maxLife);
    ctx.globalAlpha = a;
    ctx.strokeStyle = hs.color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(hs.x, hs.y);
    ctx.lineTo(hs.x - hs.vx * 2.4, hs.y - hs.vy * 2.4);
    ctx.stroke();
  }
  ctx.restore();
}

function drawCancelStars() {
  if (!cancelStars.length) return;
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (const st of cancelStars) {
    const a = Math.min(1, st.life / 14);
    ctx.globalAlpha = a * 0.9;
    ctx.fillStyle = st.color;
    ctx.translate(st.x, st.y);
    ctx.rotate(state.frame * 0.14);
    ctx.fillRect(-4, -1.2, 8, 2.4);
    ctx.fillRect(-1.2, -4, 2.4, 8);
    ctx.setTransform(canvasDpr, 0, 0, canvasDpr, 0, 0);
  }
  ctx.restore();
}

function drawMasterSpark() {
  const ratio = state.sparkTimer > 76
    ? Math.min(1, (92 - state.sparkTimer) / 10)
    : Math.min(1, state.sparkTimer / 20);
  const halfW = 122 * Math.max(0.15, ratio);
  const pulse = 1 + Math.sin(state.frame * 0.7) * 0.06;
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  const g = ctx.createLinearGradient(p.x - halfW * pulse, 0, p.x + halfW * pulse, 0);
  g.addColorStop(0, "rgba(255,60,120,0)");
  g.addColorStop(0.14, "rgba(255,110,180,0.52)");
  g.addColorStop(0.28, "rgba(120,220,255,0.68)");
  g.addColorStop(0.42, "rgba(255,235,140,0.88)");
  g.addColorStop(0.5, "rgba(255,255,255,1)");
  g.addColorStop(0.58, "rgba(255,235,140,0.88)");
  g.addColorStop(0.72, "rgba(180,140,255,0.68)");
  g.addColorStop(0.86, "rgba(255,90,140,0.52)");
  g.addColorStop(1, "rgba(255,60,120,0)");
  ctx.fillStyle = g;
  ctx.fillRect(p.x - halfW * pulse, 0, halfW * 2 * pulse, p.y - 10);
  ctx.beginPath();
  ctx.arc(p.x, p.y - 16, halfW * 0.8 * pulse, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawLaevateinn() {
  if (!laevateinn) return;
  const lv = laevateinn;
  const chargeEnd = lv.chargeFrames;
  const sweepEnd = chargeEnd + lv.sweepFrames;
  ctx.save();
  ctx.translate(lv.x, lv.y);
  ctx.rotate(lv.angle);
  ctx.globalCompositeOperation = "lighter";

  if (lv.t < chargeEnd) {
    // 蓄力预警火线与收缩光环
    const u = lv.t / chargeEnd;
    ctx.strokeStyle = `rgba(255, 190, 90, ${0.35 + u * 0.55})`;
    ctx.lineWidth = 2 + u * 3;
    ctx.setLineDash([12, 8]);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(lv.len, 0); ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = `rgba(255, 90, 60, ${0.8 * u})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(0, 0, (1 - u) * 90 + 16, 0, Math.PI * 2); ctx.stroke();
  } else {
    // 烈焰巨剑本体！
    const fade = lv.t > sweepEnd ? Math.max(0, 1 - (lv.t - sweepEnd) / 18) : 1;
    const flick = 1 + Math.sin(state.frame * 0.9) * 0.08;
    const outerW = 28 * fade * flick;
    const midW = 15 * fade * flick;
    const coreW = 6 * fade;

    // 外层绯红烈焰剑气
    const g1 = ctx.createLinearGradient(0, -outerW, 0, outerW);
    g1.addColorStop(0, "rgba(255,30,50,0)");
    g1.addColorStop(0.3, `rgba(255,60,40,${0.75 * fade})`);
    g1.addColorStop(0.5, `rgba(255,180,60,${0.95 * fade})`);
    g1.addColorStop(0.7, `rgba(255,60,40,${0.75 * fade})`);
    g1.addColorStop(1, "rgba(255,30,50,0)");
    ctx.fillStyle = g1;
    ctx.beginPath();
    ctx.moveTo(14, -outerW * 0.5);
    ctx.lineTo(lv.len - 40, -outerW);
    ctx.lineTo(lv.len + 18, 0);
    ctx.lineTo(lv.len - 40, outerW);
    ctx.lineTo(14, outerW * 0.5);
    ctx.closePath();
    ctx.fill();

    // 中层炽金剑身
    ctx.fillStyle = `rgba(255, 224, 130, ${0.88 * fade})`;
    ctx.beginPath();
    ctx.moveTo(18, -midW * 0.55);
    ctx.lineTo(lv.len - 28, -midW);
    ctx.lineTo(lv.len + 10, 0);
    ctx.lineTo(lv.len - 28, midW);
    ctx.lineTo(18, midW * 0.55);
    ctx.closePath();
    ctx.fill();

    // 白炽核心
    ctx.fillStyle = `rgba(255, 255, 255, ${0.98 * fade})`;
    ctx.fillRect(14, -coreW, lv.len - 20, coreW * 2);

    // 剑锷炽光十字
    const cg = ctx.createRadialGradient(16, 0, 2, 16, 0, 44 * fade);
    cg.addColorStop(0, "#ffffff");
    cg.addColorStop(0.4, "rgba(255,200,90,0.85)");
    cg.addColorStop(1, "rgba(255,60,40,0)");
    ctx.fillStyle = cg;
    ctx.beginPath(); ctx.arc(16, 0, 44 * fade, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function drawFloatTexts() {
  if (!floatTexts.length) return;
  ctx.save();
  ctx.font = "700 13px 'JetBrains Mono','Noto Sans SC',sans-serif";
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
  ctx.strokeStyle = color; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, r * 0.84, 0, Math.PI * 2); ctx.stroke();
  // 六芒星双三角
  for (let k = 0; k < 2; k++) {
    ctx.beginPath();
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI * 2) / 3 + (k * Math.PI) / 3;
      const vx = Math.cos(a) * r * 0.84;
      const vy = Math.sin(a) * r * 0.84;
      if (i === 0) ctx.moveTo(vx, vy); else ctx.lineTo(vx, vy);
    }
    ctx.closePath(); ctx.stroke();
  }
  ctx.restore();
}

function drawStageTitle() {
  const t = state.stageTitleTimer;
  const alpha = Math.min(1, t / 0.55, (3.8 - t) / 0.5);
  if (alpha <= 0) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  const g = ctx.createLinearGradient(0, 260, W, 380);
  g.addColorStop(0, "rgba(18,4,14,0)");
  g.addColorStop(0.22, "rgba(26,6,18,0.78)");
  g.addColorStop(0.78, "rgba(26,6,18,0.78)");
  g.addColorStop(1, "rgba(18,4,14,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 266, W, 114);

  ctx.strokeStyle = "rgba(255,214,140,0.6)";
  ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(110, 272); ctx.lineTo(W - 110, 272); ctx.moveTo(110, 374); ctx.lineTo(W - 110, 374); ctx.stroke();

  ctx.textAlign = "center";
  ctx.fillStyle = "#ff8fa8";
  ctx.font = "700 12px 'JetBrains Mono',monospace";
  ctx.fillText("EXTRA STAGE · SCARLET DEVIL MANSION", W / 2, 294);
  ctx.fillStyle = "#ffffff";
  ctx.font = "900 26px 'Noto Serif SC','Songti SC',serif";
  ctx.shadowBlur = 16; ctx.shadowColor = "#ff476e";
  ctx.fillText("紅魔館地下室", W / 2, 329);
  ctx.shadowBlur = 0;
  ctx.fillStyle = "#ffe29a";
  ctx.font = "600 12px 'Noto Sans SC',sans-serif";
  ctx.fillText("♪ 魔法少女達の百年祭", W / 2, 357);
  ctx.restore();
}

function drawBossWarning() {
  const t = state.bossWarningTimer;
  const alpha = Math.min(1, t / 0.25, (2.1 - t) / 0.25);
  const pulse = 0.72 + Math.sin(state.frame * 0.45) * 0.28;
  ctx.save();
  ctx.globalAlpha = Math.max(0, alpha);
  ctx.fillStyle = `rgba(140, 10, 34, ${0.42 * pulse})`;
  ctx.fillRect(0, 290, W, 94);

  // 上下警示红金条
  ctx.fillStyle = `rgba(255, 71, 110, ${0.85 * pulse})`;
  ctx.fillRect(0, 290, W, 4);
  ctx.fillRect(0, 380, W, 4);

  ctx.textAlign = "center";
  ctx.fillStyle = "#ffe29a";
  ctx.font = "700 12px 'JetBrains Mono',monospace";
  ctx.fillText("▲ WARNING // SCARLET BOUNDARY BREACH ▲", W / 2, 314);
  ctx.fillStyle = "#fff";
  ctx.font = "900 24px 'Noto Serif SC','Songti SC',serif";
  ctx.shadowBlur = 18; ctx.shadowColor = "#ff3b6b";
  ctx.fillText("恶魔之妹 · 芙兰朵露·斯卡蕾特", W / 2, 352);
  ctx.restore();
}

function drawBossCutin() {
  const ci = state.bossCutin;
  if (!ci) return;
  const p0 = 1 - ci.timer / ci.max;
  const alpha = Math.min(1, ci.timer / 0.28, p0 / 0.14);
  ctx.save();
  ctx.globalAlpha = Math.max(0, alpha);

  // 斜向绯红斩击光带（倾斜度柔和，保证文字完全落在带内）
  ctx.save();
  ctx.translate(W / 2, 232);
  ctx.rotate(-0.06);
  const bg = ctx.createLinearGradient(-W, 0, W, 0);
  bg.addColorStop(0, "rgba(120,10,36,0)");
  bg.addColorStop(0.2, "rgba(180,18,56,0.78)");
  bg.addColorStop(0.8, "rgba(95,12,38,0.86)");
  bg.addColorStop(1, "rgba(120,10,36,0)");
  ctx.fillStyle = bg;
  ctx.fillRect(-W, -54, W * 2, 108);
  ctx.strokeStyle = "rgba(255,214,140,0.82)";
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(-W, -54); ctx.lineTo(W, -54); ctx.moveTo(-W, 54); ctx.lineTo(W, 54); ctx.stroke();
  ctx.restore();

  // 芙兰朵露官方立绘从右侧高速滑入
  if (isImgReady(SPRITES.flandreFace)) {
    const ease = Math.min(1, p0 * 3.8);
    const slideX = W - 260 + (1 - ease) * 160;
    const driftY = 104 + p0 * 22;
    ctx.save();
    ctx.globalAlpha = Math.max(0, alpha * 0.94);
    ctx.shadowBlur = 28;
    ctx.shadowColor = "rgba(255, 55, 105, 0.78)";
    ctx.drawImage(SPRITES.flandreFace, 0, 0, 256, 256, slideX, driftY, 248, 248);
    ctx.restore();
  }

  // 符卡名书法标牌（居中落在光带内部，不压上下边线）
  ctx.fillStyle = "#ffe29a";
  ctx.font = "700 11px 'JetBrains Mono',monospace";
  ctx.textAlign = "left";
  ctx.fillText("SPELL CARD DECLARATION", 38, 224);
  ctx.fillStyle = "#ffffff";
  ctx.font = "900 22px 'Noto Serif SC','Songti SC',serif";
  ctx.shadowBlur = 16; ctx.shadowColor = "#ff3b6b";
  ctx.fillText("❖ " + ci.text, 34, 258);
  ctx.restore();
}

function drawPlayerCutin() {
  const ci = state.playerCutin;
  if (!ci) return;
  const hero = PLAYABLE[ci.heroId] || PLAYABLE.reimu;
  const faceMap = {
    reimu: SPRITES.reimuFace,
    marisa: SPRITES.marisaFace,
    cirno: SPRITES.cirnoFace,
    yuyuko: SPRITES.yuyukoFace,
  };
  const faceImg = faceMap[ci.heroId];
  const p0 = 1 - ci.timer / ci.max;
  const alpha = Math.min(1, ci.timer / 0.28, p0 / 0.14);
  ctx.save();
  ctx.globalAlpha = Math.max(0, alpha);

  // 斜向自机主题色光带（左下区域，文字完全落在光带内部）
  ctx.save();
  ctx.translate(W / 2, 574);
  ctx.rotate(0.055);
  ctx.fillStyle = "rgba(14, 8, 24, 0.78)";
  ctx.fillRect(-W, -50, W * 2, 100);
  ctx.strokeStyle = hero.color;
  ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(-W, -50); ctx.lineTo(W, -50); ctx.moveTo(-W, 50); ctx.lineTo(W, 50); ctx.stroke();
  ctx.restore();

  // 官方角色立绘从左侧滑入
  if (isImgReady(faceImg)) {
    const ease = Math.min(1, p0 * 4.2);
    const sx = 24 - (1 - ease) * 150;
    const sy = 434 - p0 * 18;
    const drawH = 260;
    const drawW = (faceImg.naturalWidth / faceImg.naturalHeight) * drawH;
    ctx.save();
    ctx.globalAlpha = Math.max(0, alpha * 0.94);
    ctx.shadowBlur = 24;
    ctx.shadowColor = hero.color;
    ctx.drawImage(faceImg, sx, sy, drawW, drawH);
    ctx.restore();
  }

  ctx.textAlign = "right";
  ctx.fillStyle = hero.color;
  ctx.font = "700 11px 'JetBrains Mono',monospace";
  ctx.fillText("SPELL CARD ACTIVATED", W - 36, 568);
  ctx.fillStyle = "#ffffff";
  ctx.font = "900 22px 'Noto Serif SC','Songti SC',serif";
  ctx.shadowBlur = 16; ctx.shadowColor = hero.color;
  ctx.fillText(ci.text + " ❖", W - 32, 602);
  ctx.restore();
}

function drawBG() {
  const hero = PLAYABLE[state.player] || PLAYABLE.reimu;
  const spellA = Math.max(0, Math.min(1, state.spellBgAlpha));

  // 1. 夜空基底 + 官方血月（使用 screen 混合，纯黑底色完全透明无矩形接缝）
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, "#1c0718");
  sky.addColorStop(0.32, "#120616");
  sky.addColorStop(0.65, "#09040e");
  sky.addColorStop(1, "#040207");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  if (isImgReady(SPRITES.scarletMoon)) {
    const moonScale = 1 + Math.sin(state.frame * 0.01) * 0.02;
    const mSize = 278 * moonScale;
    const mCx = W / 2;
    const mCy = 152;
    // 血月外圈红雾柔光晕，消除生硬边界
    ctx.save();
    const moonHalo = ctx.createRadialGradient(mCx, mCy, mSize * 0.22, mCx, mCy, mSize * 0.72);
    moonHalo.addColorStop(0, `rgba(195, 28, 62, ${0.32 * (1 - spellA * 0.4)})`);
    moonHalo.addColorStop(0.6, `rgba(110, 12, 40, ${0.14 * (1 - spellA * 0.4)})`);
    moonHalo.addColorStop(1, "rgba(18, 4, 16, 0)");
    ctx.fillStyle = moonHalo;
    ctx.beginPath(); ctx.arc(mCx, mCy, mSize * 0.72, 0, Math.PI * 2); ctx.fill();
    ctx.globalCompositeOperation = "screen";
    ctx.globalAlpha = 0.68 * (1 - spellA * 0.35);
    ctx.beginPath();
    ctx.arc(mCx, mCy, mSize * 0.47, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(SPRITES.scarletMoon, mCx - mSize / 2, mCy - mSize / 2, mSize, mSize);
    ctx.restore();
  }

  // 2. 3D 透视滚动红魔馆回廊（石砖地板 + 绯红金边天鹅绒地毯 + 两侧烛光立柱）
  const horizonY = 235;
  const scroll = (state.frame * 0.016) % 1;
  ctx.save();
  ctx.globalAlpha = Math.max(0.18, 1 - spellA * 0.65);

  const floorGrad = ctx.createLinearGradient(0, horizonY, 0, H);
  floorGrad.addColorStop(0, "rgba(24,6,18,0.12)");
  floorGrad.addColorStop(0.25, "rgba(38,10,24,0.86)");
  floorGrad.addColorStop(1, "rgba(18,5,14,0.96)");
  ctx.fillStyle = floorGrad;
  ctx.fillRect(0, horizonY, W, H - horizonY);

  ctx.fillStyle = "rgba(116, 16, 40, 0.62)";
  ctx.beginPath();
  ctx.moveTo(W / 2 - 48, horizonY);
  ctx.lineTo(W / 2 + 48, horizonY);
  ctx.lineTo(W / 2 + 215, H);
  ctx.lineTo(W / 2 - 215, H);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = "rgba(255, 206, 120, 0.36)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(W / 2 - 44, horizonY); ctx.lineTo(W / 2 - 202, H);
  ctx.moveTo(W / 2 + 44, horizonY); ctx.lineTo(W / 2 + 202, H);
  ctx.stroke();

  ctx.strokeStyle = "rgba(255, 160, 190, 0.08)";
  ctx.lineWidth = 1;
  for (let i = -5; i <= 5; i++) {
    ctx.beginPath();
    ctx.moveTo(W / 2 + i * 32, horizonY);
    ctx.lineTo(W / 2 + i * 145, H);
    ctx.stroke();
  }
  const rows = 14;
  for (let i = 0; i < rows; i++) {
    const z = (i + scroll) / rows;
    const persp = z * z;
    const y = horizonY + persp * (H - horizonY);
    ctx.strokeStyle = `rgba(255, 185, 155, ${0.04 + persp * 0.14})`;
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();

    if (i % 2 === 0) {
      const halfSpan = 105 + persp * 270;
      const glowR = 14 + persp * 42;
      const flicker = 0.85 + Math.sin(state.frame * 0.2 + i * 1.7) * 0.15;
      [-1, 1].forEach((side) => {
        const px = W / 2 + side * halfSpan;
        const cg = ctx.createRadialGradient(px, y, 1, px, y, glowR);
        cg.addColorStop(0, `rgba(255, 195, 110, ${0.28 * persp * flicker})`);
        cg.addColorStop(1, "rgba(255, 90, 60, 0)");
        ctx.fillStyle = cg;
        ctx.beginPath(); ctx.arc(px, y, glowR, 0, Math.PI * 2); ctx.fill();
      });
    }
  }
  ctx.restore();

  // 无缝地平线红雾过渡带（彻底消除回廊顶部与血月交界的生硬切线）
  ctx.save();
  const mistGrad = ctx.createLinearGradient(0, horizonY - 46, 0, horizonY + 84);
  mistGrad.addColorStop(0, "rgba(20, 6, 20, 0)");
  mistGrad.addColorStop(0.42, `rgba(22, 6, 20, ${0.88 * (1 - spellA * 0.45)})`);
  mistGrad.addColorStop(1, "rgba(22, 6, 20, 0)");
  ctx.fillStyle = mistGrad;
  ctx.fillRect(0, horizonY - 46, W, 130);
  ctx.restore();

  // 3. Boss 符卡领域叠加层（screen 混合官方芙兰朵露血红剪影，零矩形边缘）
  if (spellA > 0.02) {
    ctx.save();
    ctx.globalAlpha = spellA * 0.72;
    const sg = ctx.createRadialGradient(W / 2, 300, 40, W / 2, 380, 560);
    sg.addColorStop(0, "rgba(130, 12, 42, 0.72)");
    sg.addColorStop(0.55, "rgba(42, 6, 22, 0.82)");
    sg.addColorStop(1, "rgba(8, 2, 10, 0.92)");
    ctx.fillStyle = sg;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();

    if (isImgReady(SPRITES.flandreSpellBg)) {
      const pulse = 1 + Math.sin(state.frame * 0.028) * 0.05;
      const size = 590 * pulse;
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      ctx.globalAlpha = spellA * (0.58 + Math.sin(state.frame * 0.03) * 0.08);
      ctx.translate(W / 2, 345 + Math.sin(state.frame * 0.015) * 16);
      ctx.drawImage(SPRITES.flandreSpellBg, -size / 2, -size / 2, size, size);
      ctx.restore();
    }
    drawMagicCircle(350, 310, 240, state.frame * 0.004, "#ff476e", spellA * 0.16);
    drawMagicCircle(350, 310, 170, -state.frame * 0.006, "#ffe29a", spellA * 0.14);
  }

  // 4. 漂浮星尘与红雾花瓣
  ctx.fillStyle = "#fff";
  for (let i = 0; i < 48; i++) {
    const x = (i * 97) % W, y = (i * 149 + state.frame * 0.18) % H;
    ctx.globalAlpha = 0.18 + ((i * 17) % 45) / 100;
    ctx.fillRect(x, y, 1.5, 1.5);
  }
  for (let i = 0; i < 18; i++) {
    const px = (i * 137 + Math.sin(state.frame * 0.016 + i) * 32 + W) % W;
    const py = (i * 113 + state.frame * (0.65 + (i % 4) * 0.18)) % H;
    ctx.save(); ctx.translate(px, py); ctx.rotate(state.frame * 0.025 + i);
    ctx.globalAlpha = 0.28;
    ctx.fillStyle = i % 3 === 0 ? "#ffe29a" : (spellA > 0.3 ? "#ff476e" : hero.color);
    ctx.beginPath(); ctx.ellipse(0, 0, 4.4, 2.2, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  ctx.globalAlpha = 1;

  // 背景压暗层（在设置中自由调节，提升复杂弹幕辨识度）
  if (stgSettings.bgDim < 0.99) {
    ctx.fillStyle = `rgba(4, 2, 10, ${(1 - stgSettings.bgDim).toFixed(3)})`;
    ctx.fillRect(0, 0, W, H);
  }
}

function playerSpriteRow() {
  const l = keys.has("a") || keys.has("arrowleft"), r = keys.has("d") || keys.has("arrowright");
  return l && !r ? 1 : r && !l ? 2 : 0;
}

function drawPlayer() {
  const hero = PLAYABLE[state.player] || PLAYABLE.reimu;
  const focus = isFocusActive();

  // 僚机（1~4 枚动态渲染）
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
    ctx.lineWidth = 2.8;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.deathWindow * 3.8, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }

  if (p.inv <= 0 || Math.floor(p.inv / 5) % 2 !== 0) {
    // 角色专属脚下魔法阵光环
    ctx.save();
    ctx.globalAlpha = 0.32;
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

  // 低速判定点（支持设置常驻显示，经典东方正作样式）
  if (stgSettings.alwaysHitbox || focus || pointer.active) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(state.frame * 0.06);
    ctx.strokeStyle = hero.color;
    ctx.shadowBlur = 12; ctx.shadowColor = hero.color;
    ctx.lineWidth = 1.6;
    ctx.setLineDash([4, 3]);
    ctx.beginPath(); ctx.arc(0, 0, p.r + 7.5, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = "#ff476e";
    ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.arc(0, 0, p.r + 2.2, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = "#fff";
    ctx.beginPath(); ctx.arc(0, 0, p.r, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
}

function drawBombCircle() {
  const hero = PLAYABLE[state.player] || PLAYABLE.reimu;
  const alpha = Math.max(0, 1 - bombVisual / 48);
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  ctx.globalAlpha = alpha * 0.34;
  const g = ctx.createRadialGradient(p.x, p.y, 10, p.x, p.y, 400);
  g.addColorStop(0, "#fff"); g.addColorStop(0.35, hero.color); g.addColorStop(1, "rgba(255,143,189,0)");
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(p.x, p.y, 400, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  // 幽幽子 Bomb 展开官方返魂蝶巨扇！
  if (hero.id === "yuyuko" && isImgReady(SPRITES.yuyukoFan)) {
    const scale = 0.58 + Math.min(0.68, bombVisual * 0.022);
    const fw = 512 * scale;
    const fh = 256 * scale;
    ctx.save();
    ctx.globalAlpha = alpha * 0.9;
    ctx.drawImage(SPRITES.yuyukoFan, 0, 0, 512, 256, p.x - fw / 2, p.y - fh * 0.72, fw, fh);
    ctx.restore();
    return;
  }

  if (isImgReady(SPRITES.effects) && hero.id !== "reimu") {
    const size = 210 + bombVisual * 5.6;
    const col = hero.id === "cirno" ? 1 : hero.id === "marisa" ? 3 : 0;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = alpha * 0.85;
    ctx.translate(p.x, p.y);
    ctx.rotate(bombVisual * 0.045);
    ctx.drawImage(SPRITES.effects, col * 64, 0, 64, 64, -size / 2, -size / 2, size, size);
    ctx.restore();
    return;
  }

  if (!cleanSheet) return;
  const frame = Math.min(3, Math.floor(bombVisual / 12));
  const size = 220 + bombVisual * 3.0;
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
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
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = 0.9;
    ctx.shadowBlur = 16; ctx.shadowColor = s.color;
    ctx.fillStyle = s.color;
    ctx.beginPath(); ctx.arc(0, 0, 18, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.beginPath(); ctx.arc(0, 0, 9, 0, Math.PI * 2); ctx.fill();
  } else if (s.kind === "pierce") {
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = 0.88;
    ctx.fillStyle = s.color || "#8deaff";
    ctx.fillRect(-3, -18, 6, 36);
    ctx.fillStyle = "#fff";
    ctx.fillRect(-1.2, -18, 2.4, 36);
  } else if (s.kind === "ice") {
    ctx.rotate(Math.atan2(s.vy, s.vx) + Math.PI / 2);
    ctx.fillStyle = s.color || "#8deaff";
    ctx.beginPath();
    ctx.moveTo(0, -11); ctx.lineTo(5, 2); ctx.lineTo(0, 9); ctx.lineTo(-5, 2);
    ctx.closePath(); ctx.fill();
  } else if (s.kind === "butterfly" || s.kind === "fan") {
    ctx.rotate(Math.atan2(s.vy, s.vx) + Math.PI / 2);
    ctx.globalAlpha = 0.88;
    ctx.fillStyle = s.color || "#d9a2ff";
    ctx.beginPath();
    ctx.ellipse(-4.5, 0, 6, 3.4, -0.4, 0, Math.PI * 2);
    ctx.ellipse(4.5, 0, 6, 3.4, 0.4, 0, Math.PI * 2);
    ctx.fill();
  } else if (s.kind === "star") {
    ctx.rotate(state.frame * 0.16);
    ctx.drawImage(bulletSprites.star.gold, -12, -12, 24, 24);
  } else if (s.kind === "homing") {
    ctx.rotate(Math.atan2(s.vy, s.vx));
    ctx.drawImage(bulletSprites.rice.pink, -11, -8, 22, 16);
  } else if (cleanSheet) {
    ctx.globalAlpha = 0.88;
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

  // 弹幕生成闪光（前 9 帧由大到小收缩的加色光环，还原东方正作弹幕诞生感）
  if ((b.age || 0) < 9) {
    const k = 1 - (b.age || 0) / 9;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = k * 0.72;
    ctx.fillStyle = bulletColors[b.color] || "#ff8fbd";
    ctx.beginPath();
    ctx.arc(b.x, b.y, (b.r + 7) * (1 + k * 0.85), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  if (isImgReady(SPRITES.etama) && shape !== "star") {
    if (shape === "fire") {
      const f = Math.floor((state.frame + (b.x | 0)) * 0.2) % 4;
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(SPRITES.etama, f * 32, 192, 32, 32, b.x - 18, b.y - 18, 36, 36);
      ctx.restore();
      return;
    }
    if (shape === "knife") {
      const col = ETAMA_BIG_COL[b.color] ?? 1;
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate((b.frozen ? 0.6 : Math.atan2(b.vy, b.vx)) - Math.PI / 2);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(SPRITES.etama, col * 32, 160, 32, 32, -16, -16, 32, 32);
      ctx.restore();
      return;
    }
    if (shape === "kunai") {
      const col = ETAMA_SMALL_COL[b.color] ?? 2;
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate((b.frozen ? 0.6 : Math.atan2(b.vy, b.vx)) - Math.PI / 2);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(SPRITES.etama, col * 16, 80, 16, 16, -10, -10, 20, 20);
      ctx.restore();
      return;
    }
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

  if (shape === "rice" || shape === "kunai" || shape === "knife") {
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
    ctx.rotate(b.frozen ? 0 : state.frame * 0.1);
    ctx.drawImage(sp, -16, -16);
    ctx.restore();
  } else if (shape === "big" || shape === "fire") {
    const sp = bulletSprites.big[b.color] || bulletSprites.big.red;
    ctx.drawImage(sp, b.x - 28, b.y - 28);
  } else {
    const sp = bulletSprites.orb[b.color] || bulletSprites.orb.pink;
    ctx.drawImage(sp, b.x - 16, b.y - 16);
  }
}

function drawEnemy(e) {
  // 中 Boss 专属双层魔法阵光环
  if (e.type === "midboss") {
    drawMagicCircle(e.x, e.y, 58, state.frame * 0.022, "#ffe29a", 0.5);
    drawMagicCircle(e.x, e.y, 40, -state.frame * 0.03, "#ff6f9c", 0.42);
  }

  ctx.save();
  ctx.translate(e.x, e.y);

  // 受击泛白高光
  if (e.hitFlash > 0) {
    ctx.shadowBlur = 14;
    ctx.shadowColor = "#ffffff";
  }

  if (e.type === "spin" && isImgReady(SPRITES.flandre)) {
    // 红魔馆血红蝙蝠
    const f = Math.floor(e.t * 0.22) % 4;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(SPRITES.flandre, f * 64, 224, 64, 32, -32, -16, 64, 32);
  } else if (isImgReady(SPRITES.fairies)) {
    ctx.imageSmoothingEnabled = false;
    if (e.vx > 0.35) ctx.scale(-1, 1);
    if (e.type === "midboss") {
      // 红魔馆门卫大妖精（放大渲染 + 辉光）
      const f = Math.floor(e.t * 0.14) % 8;
      ctx.shadowBlur = 16;
      ctx.shadowColor = "#ffe29a";
      ctx.drawImage(SPRITES.fairies, f * 32, 208, 32, 48, -30, -45, 60, 90);
    } else if (e.type === "big") {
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
    ctx.fillStyle = (e.type === "big" || e.type === "midboss") ? "rgba(255,226,154,0.45)" : "rgba(141,234,255,0.38)";
    ctx.beginPath(); ctx.ellipse(-e.r * 0.9, -2, e.r * 0.75, e.r * 0.35, -0.35 + flap, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(e.r * 0.9, -2, e.r * 0.75, e.r * 0.35, 0.35 - flap, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = (e.type === "big" || e.type === "midboss") ? "#ffdf9a" : "#ff8fbd";
    ctx.beginPath(); ctx.arc(0, 0, e.r * 0.72, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.beginPath(); ctx.arc(0, 0, e.r * 0.34, 0, Math.PI * 2); ctx.fill();
  }

  if ((e.type === "big" || e.type === "midboss") && e.max) {
    ctx.setTransform(canvasDpr, 0, 0, canvasDpr, 0, 0);
    ctx.translate(e.x, e.y);
    ctx.strokeStyle = e.type === "midboss" ? "#ffe29a" : "#ff5b94";
    ctx.lineWidth = e.type === "midboss" ? 3.2 : 2.5;
    ctx.beginPath(); ctx.arc(0, 0, e.r + (e.type === "midboss" ? 14 : 10), -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0, e.hp / e.max)); ctx.stroke();
  }
  ctx.restore();
}

function drawBoss() {
  if (!boss) return;
  const bAlpha = boss.alpha !== undefined ? boss.alpha : 1;

  // 官方红魔气场环 + 双层魔法阵
  if (isImgReady(SPRITES.effects)) {
    const aura = 148 + Math.sin(state.frame * 0.08) * 16;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = 0.56 * bAlpha;
    ctx.translate(boss.x, boss.y);
    ctx.rotate(state.frame * 0.024);
    ctx.drawImage(SPRITES.effects, 0, 0, 64, 64, -aura / 2, -aura / 2, aura, aura);
    ctx.restore();
  }
  drawMagicCircle(boss.x, boss.y, 82, -state.frame * 0.015, "#ff476e", 0.52 * bAlpha);
  drawMagicCircle(boss.x, boss.y, 56, state.frame * 0.022, "#ffe29a", 0.44 * bAlpha);

  // 经典东方正作 Boss 环形血条（紧贴 Boss 外环）
  if (boss.phase > 0 && boss.max > 0) {
    const ratio = Math.max(0, Math.min(1, boss.hp / boss.max));
    const lowHp = ratio < 0.25;
    ctx.save();
    ctx.translate(boss.x, boss.y);
    ctx.strokeStyle = "rgba(255,255,255,0.14)";
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(0, 0, 58, 0, Math.PI * 2); ctx.stroke();

    ctx.strokeStyle = boss.hitFlash > 0
      ? "#ffffff"
      : lowHp
        ? (Math.floor(state.frame / 5) % 2 === 0 ? "#ff2e55" : "#ffe29a")
        : "#ff5c8a";
    ctx.shadowBlur = 10;
    ctx.shadowColor = lowHp ? "#ff2e55" : "#ff6f9c";
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.arc(0, 0, 58, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ratio);
    ctx.stroke();
    ctx.restore();
  }

  // 三符「Four of a Kind」期间渲染 3 具真正齐射的绯红分身
  if (boss.phase === 3 && boss.clones && boss.clones.length && isImgReady(SPRITES.flandre)) {
    for (const c of boss.clones) {
      drawMagicCircle(c.x, c.y, 44, state.frame * 0.03, "#ff5b8a", 0.35);
      ctx.save();
      ctx.globalAlpha = 0.72;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(SPRITES.flandre, 128, 80, 64, 80, c.x - 34, c.y - 42, 68, 85);
      ctx.restore();
    }
  }

  // 芙兰朵露本体精灵图（七彩结晶翼动态扇动）
  ctx.save();
  ctx.globalAlpha = bAlpha;
  ctx.translate(boss.x, boss.y + Math.sin(state.frame * 0.07) * 4);
  if (boss.hitFlash > 0) {
    ctx.shadowBlur = 16;
    ctx.shadowColor = "#ffffff";
  }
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
  const halfW = l.t < 24 ? 1.5 : 6.2;
  const alpha = l.t < 24 ? 0.45 : l.t >= l.duration - 12 ? Math.max(0, (l.duration - l.t) / 12) : 1;
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  ctx.translate(l.x, l.y); ctx.rotate(l.a); ctx.globalAlpha = alpha;
  const grad = ctx.createLinearGradient(0, 0, 760, 0);
  grad.addColorStop(0, "#fff");
  grad.addColorStop(0.15, active ? "#ff5b8d" : "#ffd0e4");
  grad.addColorStop(1, "#ff5b8d00");
  ctx.fillStyle = grad;
  ctx.fillRect(0, -halfW, 760, halfW * 2);
  if (active) {
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, -1.8, 760, 3.6);
  }
  ctx.restore();
}

function fmt(n) { return String(Math.max(0, Math.floor(n))).padStart(8, "0"); }

let lastLivesKey = "";
let lastBombsKey = "";

function syncUI() {
  const scoreStr = fmt(state.score);
  const hiStr = fmt(hi);
  const grazeStr = String(state.grazes).padStart(3, "0");

  const setTxt = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
  setTxt("score", scoreStr);
  setTxt("sideScore", scoreStr);
  setTxt("hi", hiStr);
  setTxt("hudPower", state.power >= 4 ? "MAX" : state.power.toFixed(2));

  const maxHeartSlots = Math.max(stgSettings.startLives, state.lives);
  const livesKey = `${state.lives}/${maxHeartSlots}`;
  if (livesKey !== lastLivesKey) {
    lastLivesKey = livesKey;
    const filled = Math.max(0, state.lives);
    const empty = Math.max(0, maxHeartSlots - filled);
    const html = gameIcon("heart").repeat(filled) + gameIcon("heart-empty").repeat(empty);
    const mobLives = document.getElementById("lives");
    const sideLives = document.getElementById("sideLives");
    if (mobLives) mobLives.innerHTML = html;
    if (sideLives) sideLives.innerHTML = html;
  }

  const bombsKey = String(state.bombs);
  if (bombsKey !== lastBombsKey) {
    lastBombsKey = bombsKey;
    const html = state.bombs > 0 ? gameIcon("spell-star").repeat(state.bombs) : "—";
    const mobBombs = document.getElementById("bombs");
    const sideBombs = document.getElementById("sideBombs");
    if (mobBombs) mobBombs.innerHTML = html;
    if (sideBombs) sideBombs.innerHTML = html;
  }

  setTxt("graze", "GRZ " + grazeStr);
  setTxt("sideGraze", grazeStr);
  setTxt("powerText", state.power >= 4 ? "MAX (4.00)" : `${state.power.toFixed(2)} / 4.00`);
  const powerBarI = document.querySelector("#powerBar i");
  if (powerBarI) powerBarI.style.width = ((state.power / 4) * 100) + "%";
  setTxt("ptValText", String(Math.round((400 + state.grazes * 5) * getDiff().scoreMul)));

  // 五段关卡进度条同步
  const secLabel = state.mode === "free"
    ? `耐久生存 · ${Math.min(90, Math.floor(state.time))}s / 90s`
    : (stage?.sectionName || "I · 绯红迎宾");
  const secProg = state.mode === "free"
    ? Math.min(100, (state.time / 90) * 100)
    : (stage?.progress ?? 0);
  setTxt("stageSectionText", secLabel);
  const stageBarI = document.querySelector("#stageProgBar i");
  if (stageBarI) stageBarI.style.width = Math.max(0, Math.min(100, secProg)) + "%";

  setTxt("timeText", `${String(Math.floor(state.time / 60)).padStart(2, "0")}:${String(Math.floor(state.time % 60)).padStart(2, "0")}`);
  setTxt("phaseText", boss ? `${boss.phase} / 4` : "—");
  setTxt("captureText", String(state.captures));

  const marker = document.getElementById("bossMarker");
  const bonusTag = document.getElementById("spellBonusTag");
  const starsEl = document.getElementById("bossSpStars");
  const bossBarI = document.querySelector("#bossBar i");
  const midboss = (!boss && enemies) ? enemies.find((e) => e.type === "midboss") : null;

  if (boss && (state.running || state.paused)) {
    if (bossBarI) bossBarI.style.width = Math.max(0, (boss.hp / boss.max) * 100) + "%";
    const spellTitles = {
      0: "FLANDRE SCARLET",
      1: "禁忌「Cranberry Trap」",
      2: "禁忌「Laevateinn」",
      3: "禁忌「Four of a Kind」",
      4: "秘弹「之后就一个人都没有了吗？」",
    };
    const remSpells = boss.practiceSpell > 0 ? 0 : Math.max(0, 4 - boss.phase);
    if (starsEl) starsEl.textContent = boss.practiceSpell > 0 ? "PRACTICE" : (boss.phase === 0 ? "★ ★ ★ ★" : ("★".repeat(remSpells) || "FINAL"));
    setTxt("bossName", spellTitles[boss.phase] || `PHASE ${boss.phase}`);
    const timerEl = document.getElementById("spellTimer");
    const remT = Math.max(0, boss.limit - boss.t);
    if (timerEl) {
      timerEl.textContent = boss.phase === 0 ? "READY" : remT.toFixed(1);
      timerEl.style.color = (boss.phase > 0 && remT <= 5) ? "#ff5b7f" : "#ffe29a";
    }
    if (bonusTag) {
      const capPts = Math.round((20000 + boss.phase * 8000) * getDiff().scoreMul);
      bonusTag.textContent = boss.phase === 0 ? "" : (boss.spellFailed ? "SPELL BONUS FAILED" : `SPELL BONUS +${capPts}`);
      bonusTag.style.color = boss.spellFailed ? "#a89fb2" : "#ffe29a";
    }
    if (marker) {
      marker.style.display = "block";
      marker.style.left = Math.max(8, Math.min(92, (boss.x / W) * 100)) + "%";
    }
  } else if (midboss && (state.running || state.paused)) {
    if (bossBarI) bossBarI.style.width = Math.max(0, (midboss.hp / midboss.max) * 100) + "%";
    if (starsEl) starsEl.textContent = "MIDBOSS";
    setTxt("bossName", "红魔馆门卫大妖精");
    const timerEl = document.getElementById("spellTimer");
    const remT = Math.max(0, (midboss.limitFrames - midboss.t) / 60);
    if (timerEl) {
      timerEl.textContent = remT.toFixed(1);
      timerEl.style.color = remT <= 4 ? "#ff5b7f" : "#ffe29a";
    }
    if (bonusTag) {
      bonusTag.textContent = "BREAK REWARD: BOMB +1";
      bonusTag.style.color = "#ffe29a";
    }
    if (marker) {
      marker.style.display = "block";
      marker.style.left = Math.max(8, Math.min(92, (midboss.x / W) * 100)) + "%";
    }
  } else {
    if (bossBarI) bossBarI.style.width = "0";
    if (starsEl) starsEl.textContent = "";
    setTxt("bossName", "");
    setTxt("spellTimer", "");
    if (bonusTag) bonusTag.textContent = "";
    if (marker) marker.style.display = "none";
  }
}

reset();
draw();
