"use strict";

/* ============================================================
 * 幻想乡 · 弹幕演舞 — 核心 60fps 固定步长 STG 引擎与街机界面路由
 * 依赖: window.STG_DATA (stg-data.js) + window.STG_STAGES (stg-stages.js)
 * ============================================================ */
const DATA = window.STG_DATA;
const STAGES_FX = window.STG_STAGES;
const { PLAYABLE, DIFFICULTY, STAGES, SPELL_CATALOG, SPELL_MAP, BGM_TRACKS } = DATA;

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
addEventListener("resize", setupCanvasDPR, { passive: true });

/* ---------- 持久化设置与高分 ---------- */
let stgSettings = DATA.loadSettings();
let hi = 0;
try { hi = Number(localStorage.getItem(DATA.HI_KEY) || 0); } catch (_) {}

/* ---------- Web Audio 零延迟音效 + OGG BGM 引擎 ---------- */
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
  cancel:    "se_cancel00.wav",
  laser:     ["se_lazer00.wav", "se_lazer01.wav"],
};

let audioCtx = null;
let masterGain = null;
const bufferCache = new Map();
const bufferLoading = new Set();
const htmlAudioFallback = {};
const sfxCooldown = {};
let muted = false;
try { muted = localStorage.getItem("danmaku_mute") === "1"; } catch (_) {}

function ensureAudioContext() {
  if (!audioCtx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try {
      audioCtx = new AC();
      masterGain = audioCtx.createGain();
      masterGain.gain.value = muted ? 0 : stgSettings.sfxVol;
      masterGain.connect(audioCtx.destination);
    } catch (_) { return null; }
  }
  if (audioCtx.state === "suspended") audioCtx.resume().catch(() => {});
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
  for (const v of Object.values(SFX)) (Array.isArray(v) ? v : [v]).forEach((f) => allFiles.add(f));
  for (const file of allFiles) await preloadSoundFile(file);
}
addEventListener("pointerdown", warmAudioBank, { once: true, passive: true });
addEventListener("keydown", warmAudioBank, { once: true });

function playFallbackAudio(file, vol) {
  if (!htmlAudioFallback[file]) {
    htmlAudioFallback[file] = [new Audio(AUDIO_BASE + file), new Audio(AUDIO_BASE + file)];
  }
  const pool = htmlAudioFallback[file];
  const a = pool.find((x) => x.paused || x.ended) || pool[0];
  a.volume = Math.max(0, Math.min(1, vol * stgSettings.sfxVol));
  try { a.currentTime = 0; } catch (_) {}
  a.play().catch(() => {});
}

function snd(k, vol = 0.36, minGapMs = 36) {
  if (muted || stgSettings.sfxVol <= 0.01) return;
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

let bgmAudio = null;
let currentBgmKey = "";

function findBgmTrack(key) {
  return BGM_TRACKS.find((t) => t.key === key) || null;
}

function syncBgmVolume() {
  if (!bgmAudio) return;
  bgmAudio.volume = muted ? 0 : Math.max(0, Math.min(1, stgSettings.bgmVol * 0.65));
}

function updateBgmUI() {
  const tr = findBgmTrack(currentBgmKey);
  const el = document.getElementById("bgmNowPlaying");
  if (el) el.textContent = tr ? `♪ ${tr.title}` : "♪ 待机中";
  document.querySelectorAll(".music-row[data-bgm]").forEach((row) => {
    const playing = row.dataset.bgm === currentBgmKey && bgmAudio && !bgmAudio.paused;
    row.classList.toggle("is-playing", Boolean(playing));
    const badge = row.querySelector(".mr-badge");
    if (badge) badge.textContent = playing ? "PLAYING" : "PLAY";
  });
}

function playBgm(key) {
  const tr = findBgmTrack(key);
  if (!tr) return;
  if (currentBgmKey === key && bgmAudio) {
    syncBgmVolume();
    if (bgmAudio.paused && !muted) bgmAudio.play().catch(() => {});
    updateBgmUI();
    return;
  }
  if (bgmAudio) { try { bgmAudio.pause(); } catch (_) {} }
  currentBgmKey = key;
  bgmAudio = new Audio(tr.src);
  bgmAudio.loop = true;
  bgmAudio.preload = "auto";
  syncBgmVolume();
  if (!muted) bgmAudio.play().catch(() => {});
  updateBgmUI();
}

function pauseBgm() {
  if (bgmAudio && !bgmAudio.paused) { try { bgmAudio.pause(); } catch (_) {} }
  updateBgmUI();
}

function resumeBgm() {
  if (bgmAudio && !muted && currentBgmKey) {
    syncBgmVolume();
    bgmAudio.play().catch(() => {});
  }
  updateBgmUI();
}

function stopBgm() {
  if (bgmAudio) { try { bgmAudio.pause(); bgmAudio.currentTime = 0; } catch (_) {} }
  currentBgmKey = "";
  updateBgmUI();
}

function syncAudioUI() {
  if (masterGain && audioCtx) masterGain.gain.value = muted ? 0 : stgSettings.sfxVol;
  syncBgmVolume();
  if (bgmAudio && state && state.running && !state.paused && currentBgmKey) {
    if (muted && !bgmAudio.paused) bgmAudio.pause();
    else if (!muted && bgmAudio.paused) bgmAudio.play().catch(() => {});
  }
  const volSvg = gameIcon(muted ? "volume-off" : "volume-on");
  const muteBtn = document.getElementById("muteBtn");
  const mMute = document.getElementById("mobileMute");
  if (muteBtn) muteBtn.innerHTML = `${volSvg}<span>${muted ? "静音" : "声音"}</span>`;
  if (mMute) mMute.innerHTML = volSvg;
  const optMute = document.getElementById("optMute");
  if (optMute) {
    optMute.setAttribute("aria-pressed", muted ? "true" : "false");
    optMute.textContent = muted ? "已静音" : "正常发声";
  }
  const bgmSlider = document.getElementById("optBgmVol");
  const bgmVal = document.getElementById("optBgmVolVal");
  const sfxSlider = document.getElementById("optSfxVol");
  const sfxVal = document.getElementById("optSfxVolVal");
  if (bgmSlider) bgmSlider.value = String(Math.round(stgSettings.bgmVol * 100));
  if (bgmVal) bgmVal.textContent = `${Math.round(stgSettings.bgmVol * 100)}%`;
  if (sfxSlider) sfxSlider.value = String(Math.round(stgSettings.sfxVol * 100));
  if (sfxVal) sfxVal.textContent = `${Math.round(stgSettings.sfxVol * 100)}%`;
  updateBgmUI();
}

function toggleMute() {
  muted = !muted;
  try { localStorage.setItem("danmaku_mute", muted ? "1" : "0"); } catch (_) {}
  syncAudioUI();
  if (!muted) snd("select", 0.25);
}

/* ---------- 精灵图预加载 + 灵梦 pl00.png 去白底 ---------- */
function loadSprite(src) {
  const img = new Image();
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

const rawPlayerImg = new Image();
let cleanSheet = null;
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
    const p = ly * cw + lx;
    if (visited[p] || !isBg(x0 + lx, y0 + ly)) return;
    visited[p] = 1; qx[tail] = lx; qy[tail] = ly; tail++;
  };
  for (let x = 0; x < cw; x++) { push(x, 0); push(x, ch - 1); }
  for (let y = 0; y < ch; y++) { push(0, y); push(cw - 1, y); }
  while (head < tail) {
    const lx = qx[head], ly = qy[head]; head++;
    data[((y0 + ly) * w + (x0 + lx)) * 4 + 3] = 0;
    push(lx + 1, ly); push(lx - 1, ly); push(lx, ly + 1); push(lx, ly - 1);
  }
}
rawPlayerImg.onload = () => {
  const oc = document.createElement("canvas");
  oc.width = rawPlayerImg.width; oc.height = rawPlayerImg.height;
  const octx = oc.getContext("2d");
  octx.drawImage(rawPlayerImg, 0, 0);
  try {
    const img = octx.getImageData(0, 0, oc.width, oc.height);
    for (let r = 0; r < 3; r++) for (let c = 0; c < 8; c++) cleanWhiteCell(img.data, oc.width, oc.height, c * 32, r * 48, 32, 48);
    cleanWhiteCell(img.data, oc.width, oc.height, 80, 144, 16, 16);
    cleanWhiteCell(img.data, oc.width, oc.height, 0, 144, 64, 16);
    octx.putImageData(img, 0, 0);
    cleanSheet = oc;
  } catch (_) { cleanSheet = rawPlayerImg; }
};
rawPlayerImg.src = "./th_res/pl00/pl00.png";

/* ---------- 预烘焙高清弹幕精灵表（含幽幽子蝶弹 & 琪露诺冰柱弹） ---------- */
const BULLET_PALETTE = {
  pink: "#ff66a6", red: "#ff4258", blue: "#5ac8ff",
  ice: "#9ef2ff", gold: "#ffd966", purple: "#c57bff",
};
const bulletSprites = { orb: {}, rice: {}, star: {}, big: {}, butterfly: {}, icicle: {} };

for (const [name, hex] of Object.entries(BULLET_PALETTE)) {
  // 1. 圆玉
  const oc = document.createElement("canvas");
  oc.width = 32; oc.height = 32;
  const octx = oc.getContext("2d");
  const g = octx.createRadialGradient(16, 16, 2, 16, 16, 14);
  g.addColorStop(0, "#ffffff"); g.addColorStop(0.38, "#ffffff"); g.addColorStop(0.62, hex); g.addColorStop(1, hex + "00");
  octx.fillStyle = g; octx.beginPath(); octx.arc(16, 16, 14, 0, Math.PI * 2); octx.fill();
  bulletSprites.orb[name] = oc;

  // 2. 米弹
  const rc = document.createElement("canvas");
  rc.width = 32; rc.height = 32;
  const rctx = rc.getContext("2d");
  rctx.translate(16, 16);
  rctx.shadowBlur = 7; rctx.shadowColor = hex; rctx.fillStyle = hex;
  rctx.beginPath(); rctx.ellipse(0, 0, 9.5, 4.4, 0, 0, Math.PI * 2); rctx.fill();
  rctx.shadowBlur = 0; rctx.fillStyle = "#ffffff";
  rctx.beginPath(); rctx.ellipse(0, 0, 5.8, 2.3, 0, 0, Math.PI * 2); rctx.fill();
  bulletSprites.rice[name] = rc;

  // 3. 星弹
  const sc = document.createElement("canvas");
  sc.width = 36; sc.height = 36;
  const sctx = sc.getContext("2d");
  sctx.translate(18, 18); sctx.shadowBlur = 8; sctx.shadowColor = hex; sctx.fillStyle = hex;
  sctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    const rad = i % 2 === 0 ? 10.5 : 4.6;
    if (i === 0) sctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
    else sctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
  }
  sctx.closePath(); sctx.fill();
  sctx.shadowBlur = 0; sctx.fillStyle = "#fff";
  sctx.beginPath(); sctx.arc(0, 0, 3.2, 0, Math.PI * 2); sctx.fill();
  bulletSprites.star[name] = sc;

  // 4. 大玉
  const bc = document.createElement("canvas");
  bc.width = 56; bc.height = 56;
  const bctx = bc.getContext("2d");
  const bg = bctx.createRadialGradient(28, 28, 4, 28, 28, 26);
  bg.addColorStop(0, "#ffffff"); bg.addColorStop(0.45, "#ffffff"); bg.addColorStop(0.66, hex); bg.addColorStop(1, hex + "00");
  bctx.fillStyle = bg; bctx.beginPath(); bctx.arc(28, 28, 26, 0, Math.PI * 2); bctx.fill();
  bulletSprites.big[name] = bc;

  // 5. 幽幽子返魂蝶弹
  const fc = document.createElement("canvas");
  fc.width = 36; fc.height = 36;
  const fctx = fc.getContext("2d");
  fctx.translate(18, 18);
  fctx.shadowBlur = 8; fctx.shadowColor = hex; fctx.fillStyle = hex;
  fctx.beginPath(); fctx.ellipse(-2, -6.2, 8.2, 4.6, -0.35, 0, Math.PI * 2); fctx.fill();
  fctx.beginPath(); fctx.ellipse(-2, 6.2, 8.2, 4.6, 0.35, 0, Math.PI * 2); fctx.fill();
  fctx.shadowBlur = 0; fctx.fillStyle = "#ffffff";
  fctx.beginPath(); fctx.ellipse(2, 0, 5.2, 2.3, 0, 0, Math.PI * 2); fctx.fill();
  bulletSprites.butterfly[name] = fc;

  // 6. 琪露诺尖锐冰锥弹
  const ic = document.createElement("canvas");
  ic.width = 36; ic.height = 36;
  const ictx = ic.getContext("2d");
  ictx.translate(18, 18);
  ictx.shadowBlur = 8; ictx.shadowColor = hex; ictx.fillStyle = hex;
  ictx.beginPath();
  ictx.moveTo(13, 0); ictx.lineTo(-4, -5.2); ictx.lineTo(-10, 0); ictx.lineTo(-4, 5.2);
  ictx.closePath(); ictx.fill();
  ictx.shadowBlur = 0; ictx.fillStyle = "#ffffff";
  ictx.beginPath(); ictx.moveTo(8, 0); ictx.lineTo(-3, -2.2); ictx.lineTo(-6, 0); ictx.lineTo(-3, 2.2);
  ictx.closePath(); ictx.fill();
  bulletSprites.icicle[name] = ic;
}

/* ---------- 全局选择状态与画面路由 ---------- */
let selectedPlayer = (() => {
  try {
    const saved = localStorage.getItem("charTheme");
    if (saved && PLAYABLE[saved]) return saved;
  } catch (_) {}
  return "reimu";
})();
let selectedDiff = "normal";
let selectedStageChoice = "1"; // "1" | "2" | "3" | "free"
let setupLaunchKind = "campaign"; // "campaign" | "stage-select"
let activeScreen = "title"; // "title" | "setup" | "spell" | "music" | "play" | "pause" | "stage-clear" | "result"
let titleIdx = 0;
let optionsReturnScreen = "title";
let listeningBindAction = null;

const SCREEN_IDS = {
  title: "screenTitle",
  setup: "screenSetup",
  spell: "screenSpell",
  music: "screenMusic",
  pause: "screenPause",
  "stage-clear": "screenStageClear",
  result: "screenResult",
};

function showScreen(name) {
  activeScreen = name;
  for (const [key, id] of Object.entries(SCREEN_IDS)) {
    const el = document.getElementById(id);
    if (el) el.hidden = key !== name;
  }
  if (name === "spell") renderSpellCatalog();
  if (name === "music") renderMusicRoom();
  if (name === "setup") {
    const blk = document.getElementById("stagePickBlock");
    if (blk) blk.hidden = setupLaunchKind !== "stage-select";
    const hd = document.getElementById("setupHeading");
    if (hd) hd.textContent = setupLaunchKind === "campaign" ? "CAMPAIGN · 选人与难度" : "STAGE SELECT · 自选关卡";
  }
}

/* ---------- 核心游戏状态 ---------- */
const EXTEND_THRESHOLDS = [180000, 480000, 950000, 1600000];

const state = {
  running: false, paused: false, inDialogue: false,
  mode: "campaign", // "campaign" | "stage" | "spell" | "free"
  stageId: 1,
  practiceSpellId: null,
  player: selectedPlayer, diff: selectedDiff,
  score: 0, lives: 3, bombs: 3, power: 1, grazes: 0, captures: 0,
  nextExtendIdx: 0,
  time: 0, frame: 0,
  bannerText: "", bannerTimer: 0, shakeTimer: 0,
  freezeTimer: 0, sparkTimer: 0,
  stageTitleTimer: 0, bossWarningTimer: 0,
  spellBgAlpha: 0,
  playerCutin: null, bossCutin: null,
};

let p, bullets, enemies, shots, particles, lasers, items, floatTexts, boss, stage, spawnTimer;
let shockwaves = [], hitSparks = [], cancelStars = [], laevateinn = null;
let bombVisual = 0;
let lastTs = 0, acc = 0;
let fpsFrames = 0, fpsTimer = 0, fpsValue = 60;
let enemySeq = 1;

function getDiff() { return DIFFICULTY[state.diff] || DIFFICULTY.normal; }
function getStageSpec(id = state.stageId) { return STAGES.find((s) => s.id === id) || STAGES[0]; }

/* ---------- 输入控制（支持自定义键位 + 菜单键盘导航） ---------- */
const keys = new Set();
const pointer = { active: false, id: null, x: 0, y: 0 };
let mobileFocusToggled = false;

function isFocusActive() { return keys.has(stgSettings.keys.focus) || mobileFocusToggled; }
function syncMobileFocusBtn() {
  const btn = document.getElementById("mobileFocus");
  if (btn) btn.classList.toggle("is-on", mobileFocusToggled);
}

function updateMiniKeyLegend() {
  const el = document.getElementById("cabKeysMini");
  if (!el) return;
  const fk = DATA.formatKeyLabel;
  el.innerHTML =
    `<span>移动 WASD/↑↓←→</span>` +
    `<span>低速 ${fk(stgSettings.keys.focus)}</span>` +
    `<span>符卡 ${fk(stgSettings.keys.bomb)}</span>`;
}

function syncTitleSelection() {
  const itemsEl = [...document.querySelectorAll("#titleMenu .tm-item")];
  itemsEl.forEach((btn, i) => btn.classList.toggle("is-selected", i === titleIdx));
}

function activateTitleAction(action) {
  warmAudioBank();
  snd("ok", 0.3);
  if (action === "campaign") {
    setupLaunchKind = "campaign";
    showScreen("setup");
  } else if (action === "stage-select") {
    setupLaunchKind = "stage-select";
    showScreen("setup");
  } else if (action === "spell-practice") {
    showScreen("spell");
  } else if (action === "music-room") {
    showScreen("music");
  } else if (action === "options") {
    openOptions("title");
  }
}

addEventListener("keydown", (e) => {
  const k = e.key.toLowerCase();

  // 按键重绑定监听状态
  if (listeningBindAction) {
    e.preventDefault();
    if (!["arrowup", "arrowdown", "arrowleft", "arrowright", "w", "a", "s", "d"].includes(k)) {
      stgSettings.keys[listeningBindAction] = k;
      DATA.saveSettings(stgSettings);
      snd("ok", 0.25);
    } else {
      snd("cancel", 0.25);
    }
    listeningBindAction = null;
    syncOptionsUI();
    updateMiniKeyLegend();
    return;
  }

  // Options 弹窗打开时，ESC 直接关闭
  const optModal = document.getElementById("screenOptions");
  if (optModal && !optModal.hidden) {
    if (k === "escape" || k === stgSettings.keys.pause) {
      e.preventDefault();
      closeOptions();
    }
    return;
  }

  // 对话中快捷键
  if (state.inDialogue) {
    if (k === "z" || k === "enter" || k === " " || k === stgSettings.keys.shoot) {
      e.preventDefault();
      advanceDialogue();
    } else if (k === "control") {
      e.preventDefault();
      skipDialogue();
    }
    return;
  }

  // 标题菜单键盘导航
  if (activeScreen === "title") {
    const itemsEl = [...document.querySelectorAll("#titleMenu .tm-item")];
    if (k === "arrowdown" || k === "s") {
      e.preventDefault();
      titleIdx = (titleIdx + 1) % itemsEl.length;
      syncTitleSelection(); snd("select", 0.22);
    } else if (k === "arrowup" || k === "w") {
      e.preventDefault();
      titleIdx = (titleIdx - 1 + itemsEl.length) % itemsEl.length;
      syncTitleSelection(); snd("select", 0.22);
    } else if (k === "enter" || k === "z" || k === " ") {
      e.preventDefault();
      const target = itemsEl[titleIdx];
      if (target) activateTitleAction(target.dataset.action);
    }
    return;
  }

  // 二级菜单返回
  if (["setup", "spell", "music"].includes(activeScreen)) {
    if (k === "escape" || k === "x") {
      e.preventDefault();
      snd("cancel", 0.25);
      showScreen("title");
    } else if (activeScreen === "setup" && (k === "enter" || k === "z")) {
      e.preventDefault();
      launchFromSetup();
    }
    return;
  }

  if (activeScreen === "stage-clear" && (k === "enter" || k === "z" || k === " ")) {
    e.preventDefault();
    proceedNextStage();
    return;
  }

  // 战斗输入
  keys.add(k);
  if (["arrowup", "arrowdown", "arrowleft", "arrowright", " ", "shift"].includes(k)) e.preventDefault();
  if (k === stgSettings.keys.pause || k === "escape") {
    if (state.running) pauseGame();
    else if (state.paused) resumeGame();
  }
  if (k === stgSettings.keys.bomb) useBomb();
  if (k === "r" && (state.paused || activeScreen === "result")) restartCurrentRun();
});

addEventListener("keyup", (e) => keys.delete(e.key.toLowerCase()));
addEventListener("blur", () => {
  keys.clear();
  pointer.active = false; pointer.id = null;
  if (state.running && !state.inDialogue) pauseGame();
});

C.addEventListener("pointerdown", (e) => {
  if (!state.running || state.inDialogue) return;
  pointer.active = true; pointer.id = e.pointerId;
  pointer.x = e.clientX; pointer.y = e.clientY;
  try { C.setPointerCapture(e.pointerId); } catch (_) {}
});
C.addEventListener("pointermove", (e) => {
  if (!pointer.active || e.pointerId !== pointer.id || !state.running || state.inDialogue) return;
  const rect = C.getBoundingClientRect();
  if (!rect.width || !rect.height) return;
  const scale = mobileFocusToggled ? 0.55 : 1;
  p.x = Math.max(22, Math.min(W - 22, p.x + (e.clientX - pointer.x) * (W / rect.width) * scale));
  p.y = Math.max(70, Math.min(H - 28, p.y + (e.clientY - pointer.y) * (H / rect.height) * scale));
  pointer.x = e.clientX; pointer.y = e.clientY;
});
const endPointer = (e) => { if (pointer.id === e.pointerId) { pointer.active = false; pointer.id = null; } };
C.addEventListener("pointerup", endPointer);
C.addEventListener("pointercancel", endPointer);

/* ---------- 自机 / 难度 / 关卡 / 符卡图鉴 / 音乐室 / Options 界面绑定 ---------- */
function applyHeroSelection(id, persist = false) {
  selectedPlayer = PLAYABLE[id] ? id : "reimu";
  const hero = PLAYABLE[selectedPlayer];
  document.documentElement.dataset.accent = selectedPlayer;
  if (persist) {
    try { localStorage.setItem("charTheme", selectedPlayer); } catch (_) {}
    if (window.GENSOKYO_THEME) window.GENSOKYO_THEME.setAccent(selectedPlayer, "game");
  }
  document.querySelectorAll("#playerSelectGrid .charCard, #spellHeroPills .mp-btn").forEach((el) => {
    el.classList.toggle("active", el.dataset.player === selectedPlayer);
  });
  const setTxt = (elId, txt) => { const el = document.getElementById(elId); if (el) el.textContent = txt; };
  const img = document.getElementById("setupPortrait");
  if (img) { img.src = hero.portrait; img.alt = hero.name; }
  setTxt("setupSeal", hero.seal);
  setTxt("setupName", hero.name);
  setTxt("setupShotType", hero.shotType);
  setTxt("setupDesc", hero.desc);
  setTxt("setupSpellName", hero.spellName);
  setTxt("heroText", hero.name);
  const s1 = document.getElementById("statSpd"), s2 = document.getElementById("statPwr"), s3 = document.getElementById("statRng");
  if (s1) s1.style.width = `${hero.stats.spd}%`;
  if (s2) s2.style.width = `${hero.stats.pwr}%`;
  if (s3) s3.style.width = `${hero.stats.rng}%`;
}

function applyDifficultySelection(diffId) {
  selectedDiff = DIFFICULTY[diffId] ? diffId : "normal";
  document.querySelectorAll("#diffSelectGrid .diffBtn, #spellDiffPills .mp-btn").forEach((el) => {
    el.classList.toggle("active", el.dataset.diff === selectedDiff);
  });
  const badge = document.getElementById("diffBadge");
  if (badge) {
    badge.textContent = DIFFICULTY[selectedDiff].label;
    badge.className = `diff-badge is-${selectedDiff}`;
  }
}

function renderSpellCatalog() {
  const host = document.getElementById("spellCatalogList");
  if (!host) return;
  const stats = DATA.loadSpellStats();
  host.innerHTML = "";
  for (const sp of SPELL_CATALOG) {
    const rec = stats[sp.id] || { cap: 0, att: 0 };
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "spell-row";
    btn.innerHTML =
      `<div class="sr-left">` +
        `<div class="sr-boss">STAGE ${sp.stageId} · ${sp.bossName}</div>` +
        `<div class="sr-name" style="color:${sp.color}">${sp.name}</div>` +
      `</div>` +
      `<div class="sr-right">` +
        `<span class="sr-rate">收卡 ${rec.cap} / ${rec.att}</span>` +
        `<span class="sr-go">挑战 →</span>` +
      `</div>`;
    btn.addEventListener("click", () => {
      warmAudioBank();
      snd("ok", 0.35);
      startRun({ mode: "spell", stageId: sp.stageId, practiceSpellId: sp.id });
    });
    host.appendChild(btn);
  }
}

function renderMusicRoom() {
  const host = document.getElementById("musicList");
  if (!host) return;
  host.innerHTML = "";
  for (const tr of BGM_TRACKS) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "music-row";
    btn.dataset.bgm = tr.key;
    btn.innerHTML =
      `<div><div class="mr-title">${tr.title}</div><div class="mr-sub">${tr.sub}</div></div>` +
      `<span class="mr-badge">PLAY</span>`;
    btn.addEventListener("click", () => {
      warmAudioBank();
      if (muted) { muted = false; try { localStorage.setItem("danmaku_mute", "0"); } catch (_) {} }
      playBgm(tr.key);
      syncAudioUI();
      const nt = document.getElementById("musicNoteTitle");
      const nb = document.getElementById("musicNoteBody");
      if (nt) nt.textContent = tr.title;
      if (nb) nb.textContent = tr.note;
      snd("select", 0.22);
    });
    host.appendChild(btn);
  }
  updateBgmUI();
}

function syncOptionsUI() {
  const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
  const setTog = (id, on, onTxt, offTxt) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.setAttribute("aria-pressed", on ? "true" : "false");
    el.textContent = on ? onTxt : offTxt;
  };
  setTxt("optLivesVal", String(stgSettings.startLives));
  setTxt("optBombsVal", String(stgSettings.startBombs));
  setTog("optAutoFire", stgSettings.autoFire, "开启", "按住射击");
  setTog("optSkipDlg", stgSettings.skipDialogue, "自动跳过", "关闭");
  const dbLabel = stgSettings.deathbombFrames === 0 ? "关闭" : stgSettings.deathbombFrames === 16 ? "宽松 16F" : "标准 10F";
  setTog("optDeathbomb", stgSettings.deathbombFrames > 0, dbLabel, "关闭");

  const hbMap = { focus: "仅低速", always: "常驻显示", contrast: "高对比度" };
  setTog("optHitboxMode", stgSettings.hitboxMode !== "focus", hbMap[stgSettings.hitboxMode], "仅低速");
  const bgDimEl = document.getElementById("optBgDim");
  if (bgDimEl) bgDimEl.value = String(Math.round(stgSettings.bgDim * 100));
  setTxt("optBgDimVal", `${Math.round(stgSettings.bgDim * 100)}%`);

  const shotEl = document.getElementById("optShotAlpha");
  if (shotEl) shotEl.value = String(Math.round(stgSettings.shotAlpha * 100));
  setTxt("optShotAlphaVal", `${Math.round(stgSettings.shotAlpha * 100)}%`);

  setTog("optShake", stgSettings.screenShake, "开启", "关闭");
  setTog("optPocLine", stgSettings.pocLine, "开启", "关闭");
  setTog("optShowFps", stgSettings.showFps, "开启", "关闭");
  const fpsEl = document.getElementById("fpsPill");
  if (fpsEl) fpsEl.hidden = !stgSettings.showFps;

  document.querySelectorAll(".key-bind-btn[data-bind]").forEach((btn) => {
    const act = btn.dataset.bind;
    const isL = listeningBindAction === act;
    btn.classList.toggle("is-listening", isL);
    btn.textContent = isL ? "请按键..." : DATA.formatKeyLabel(stgSettings.keys[act]);
  });
  syncAudioUI();
  updateMiniKeyLegend();
}

function openOptions(returnTo) {
  optionsReturnScreen = returnTo || activeScreen;
  if (state.running && !state.inDialogue) pauseGame();
  syncOptionsUI();
  const modal = document.getElementById("screenOptions");
  if (modal) modal.hidden = false;
  snd("select", 0.22);
}

function closeOptions() {
  listeningBindAction = null;
  const modal = document.getElementById("screenOptions");
  if (modal) modal.hidden = true;
  snd("ok", 0.22);
}

/* ---------- 绑定全部按钮事件 ---------- */
document.querySelectorAll("#titleMenu .tm-item").forEach((btn, idx) => {
  btn.addEventListener("mouseenter", () => {
    if (titleIdx !== idx) { titleIdx = idx; syncTitleSelection(); snd("select", 0.14); }
  });
  btn.addEventListener("click", () => activateTitleAction(btn.dataset.action));
});

document.querySelectorAll("[data-back]").forEach((btn) => {
  btn.addEventListener("click", () => {
    snd("cancel", 0.22);
    showScreen(btn.dataset.back);
  });
});

document.getElementById("playerSelectGrid")?.addEventListener("click", (e) => {
  const c = e.target.closest(".charCard[data-player]");
  if (!c) return;
  applyHeroSelection(c.dataset.player, true);
  snd("select", 0.22);
});
document.getElementById("spellHeroPills")?.addEventListener("click", (e) => {
  const c = e.target.closest(".mp-btn[data-player]");
  if (!c) return;
  applyHeroSelection(c.dataset.player, true);
  snd("select", 0.22);
});
document.getElementById("diffSelectGrid")?.addEventListener("click", (e) => {
  const b = e.target.closest(".diffBtn[data-diff]");
  if (!b) return;
  applyDifficultySelection(b.dataset.diff);
  snd("select", 0.22);
});
document.getElementById("spellDiffPills")?.addEventListener("click", (e) => {
  const b = e.target.closest(".mp-btn[data-diff]");
  if (!b) return;
  applyDifficultySelection(b.dataset.diff);
  snd("select", 0.22);
});
document.getElementById("stageSelectGrid")?.addEventListener("click", (e) => {
  const b = e.target.closest(".stageCard[data-stage]");
  if (!b) return;
  selectedStageChoice = b.dataset.stage;
  document.querySelectorAll("#stageSelectGrid .stageCard").forEach((x) => x.classList.toggle("active", x === b));
  if (selectedStageChoice !== "free") state.stageId = Number(selectedStageChoice);
  snd("select", 0.22);
});

function launchFromSetup() {
  warmAudioBank();
  snd("ok", 0.35);
  if (setupLaunchKind === "campaign") {
    startRun({ mode: "campaign", stageId: 1 });
  } else if (selectedStageChoice === "free") {
    startRun({ mode: "free", stageId: 3 });
  } else {
    startRun({ mode: "stage", stageId: Number(selectedStageChoice) || 1 });
  }
}
document.getElementById("launchGameBtn")?.addEventListener("click", launchFromSetup);
document.getElementById("setupOptionsBtn")?.addEventListener("click", () => openOptions("setup"));
document.getElementById("sideOptionsBtn")?.addEventListener("click", () => openOptions(activeScreen));
document.getElementById("pauseOptionsBtn")?.addEventListener("click", () => openOptions("pause"));
document.getElementById("closeOptionsBtn")?.addEventListener("click", closeOptions);
document.getElementById("screenOptions")?.addEventListener("click", (e) => {
  if (e.target && e.target.id === "screenOptions") closeOptions();
});

// Options 标签切换
document.getElementById("optTabs")?.addEventListener("click", (e) => {
  const tab = e.target.closest(".opt-tab[data-tab]");
  if (!tab) return;
  const target = tab.dataset.tab;
  document.querySelectorAll("#optTabs .opt-tab").forEach((t) => t.classList.toggle("active", t === tab));
  document.querySelectorAll(".opt-pane[data-pane]").forEach((pane) => { pane.hidden = pane.dataset.pane !== target; });
  snd("select", 0.18);
});

// Options 控件绑定
document.getElementById("livesDec")?.addEventListener("click", () => {
  stgSettings.startLives = Math.max(1, stgSettings.startLives - 1);
  DATA.saveSettings(stgSettings); syncOptionsUI(); snd("select", 0.18);
});
document.getElementById("livesInc")?.addEventListener("click", () => {
  stgSettings.startLives = Math.min(7, stgSettings.startLives + 1);
  DATA.saveSettings(stgSettings); syncOptionsUI(); snd("select", 0.18);
});
document.getElementById("bombsDec")?.addEventListener("click", () => {
  stgSettings.startBombs = Math.max(2, stgSettings.startBombs - 1);
  DATA.saveSettings(stgSettings); syncOptionsUI(); snd("select", 0.18);
});
document.getElementById("bombsInc")?.addEventListener("click", () => {
  stgSettings.startBombs = Math.min(5, stgSettings.startBombs + 1);
  DATA.saveSettings(stgSettings); syncOptionsUI(); snd("select", 0.18);
});
document.getElementById("optAutoFire")?.addEventListener("click", () => {
  stgSettings.autoFire = !stgSettings.autoFire;
  DATA.saveSettings(stgSettings); syncOptionsUI(); snd("select", 0.18);
});
document.getElementById("optSkipDlg")?.addEventListener("click", () => {
  stgSettings.skipDialogue = !stgSettings.skipDialogue;
  DATA.saveSettings(stgSettings); syncOptionsUI(); snd("select", 0.18);
});
document.getElementById("optDeathbomb")?.addEventListener("click", () => {
  const order = [10, 16, 0];
  stgSettings.deathbombFrames = order[(order.indexOf(stgSettings.deathbombFrames) + 1) % order.length];
  DATA.saveSettings(stgSettings); syncOptionsUI(); snd("select", 0.18);
});
document.getElementById("optHitboxMode")?.addEventListener("click", () => {
  const order = ["focus", "always", "contrast"];
  stgSettings.hitboxMode = order[(order.indexOf(stgSettings.hitboxMode) + 1) % order.length];
  DATA.saveSettings(stgSettings); syncOptionsUI(); snd("select", 0.18);
});
document.getElementById("optBgDim")?.addEventListener("input", (e) => {
  stgSettings.bgDim = Math.max(0.25, Math.min(1, Number(e.target.value) / 100));
  DATA.saveSettings(stgSettings); syncOptionsUI();
});
document.getElementById("optShotAlpha")?.addEventListener("input", (e) => {
  stgSettings.shotAlpha = Math.max(0.3, Math.min(1, Number(e.target.value) / 100));
  DATA.saveSettings(stgSettings); syncOptionsUI();
});
document.getElementById("optShake")?.addEventListener("click", () => {
  stgSettings.screenShake = !stgSettings.screenShake;
  DATA.saveSettings(stgSettings); syncOptionsUI(); snd("select", 0.18);
});
document.getElementById("optPocLine")?.addEventListener("click", () => {
  stgSettings.pocLine = !stgSettings.pocLine;
  DATA.saveSettings(stgSettings); syncOptionsUI(); snd("select", 0.18);
});
document.getElementById("optShowFps")?.addEventListener("click", () => {
  stgSettings.showFps = !stgSettings.showFps;
  DATA.saveSettings(stgSettings); syncOptionsUI(); snd("select", 0.18);
});
document.getElementById("optMute")?.addEventListener("click", toggleMute);
document.getElementById("optBgmVol")?.addEventListener("input", (e) => {
  stgSettings.bgmVol = Math.max(0, Math.min(1, Number(e.target.value) / 100));
  if (stgSettings.bgmVol > 0 && muted) { muted = false; try { localStorage.setItem("danmaku_mute", "0"); } catch (_) {} }
  DATA.saveSettings(stgSettings); syncAudioUI();
});
document.getElementById("optSfxVol")?.addEventListener("input", (e) => {
  stgSettings.sfxVol = Math.max(0, Math.min(1, Number(e.target.value) / 100));
  if (stgSettings.sfxVol > 0 && muted) { muted = false; try { localStorage.setItem("danmaku_mute", "0"); } catch (_) {} }
  DATA.saveSettings(stgSettings); syncAudioUI();
});
document.getElementById("optTestSfx")?.addEventListener("click", () => { warmAudioBank(); snd("card", 0.45, 0); });

document.querySelectorAll(".key-bind-btn[data-bind]").forEach((btn) => {
  btn.addEventListener("click", () => {
    listeningBindAction = btn.dataset.bind;
    syncOptionsUI();
    snd("select", 0.2);
  });
});
document.getElementById("optResetDefaults")?.addEventListener("click", () => {
  stgSettings = DATA.cloneDefaults();
  DATA.saveSettings(stgSettings);
  syncOptionsUI();
  snd("ok", 0.26);
});
document.getElementById("optClearRecords")?.addEventListener("click", () => {
  DATA.clearSaveData();
  hi = 0;
  syncUI();
  if (activeScreen === "spell") renderSpellCatalog();
  snd("cancel", 0.3);
});

document.getElementById("muteBtn")?.addEventListener("click", toggleMute);
document.getElementById("mobileMute")?.addEventListener("click", toggleMute);
document.getElementById("musicStopBtn")?.addEventListener("click", () => { stopBgm(); snd("cancel", 0.2); });
document.getElementById("sidePauseBtn")?.addEventListener("click", () => {
  if (state.running) pauseGame();
  else if (state.paused) resumeGame();
  else showScreen("title");
});
document.getElementById("mobilePause")?.addEventListener("click", () => {
  if (state.running) pauseGame(); else if (state.paused) resumeGame();
});
document.getElementById("mobileFocus")?.addEventListener("click", () => {
  mobileFocusToggled = !mobileFocusToggled; syncMobileFocusBtn(); snd("select", 0.18);
});
document.getElementById("mobileBomb")?.addEventListener("click", () => useBomb());

document.getElementById("resumeBtn")?.addEventListener("click", resumeGame);
document.getElementById("pauseRestartBtn")?.addEventListener("click", restartCurrentRun);
document.getElementById("pauseTitleBtn")?.addEventListener("click", returnToTitle);
document.getElementById("retryBtn")?.addEventListener("click", restartCurrentRun);
document.getElementById("resultTitleBtn")?.addEventListener("click", returnToTitle);
document.getElementById("nextStageBtn")?.addEventListener("click", proceedNextStage);

/* ---------- Boss 战前东方风对话控制器 ---------- */
let dlgLines = [];
let dlgIdx = 0;
let dlgOnDone = null;

function startDialogue(lines, stageSpec, onDone) {
  if (stgSettings.skipDialogue || !lines || !lines.length) {
    if (onDone) onDone();
    return;
  }
  const hero = PLAYABLE[state.player] || PLAYABLE.reimu;
  state.inDialogue = true;
  dlgLines = lines;
  dlgIdx = 0;
  dlgOnDone = onDone;

  const leftImg = document.getElementById("dlgLeftImg");
  const rightImg = document.getElementById("dlgRightImg");
  if (leftImg) leftImg.src = hero.portrait;
  if (rightImg) rightImg.src = stageSpec.bossPortrait;

  document.getElementById("dialogueOverlay").hidden = false;
  renderDialogueStep();
}

function renderDialogueStep() {
  const line = dlgLines[dlgIdx];
  if (!line) { finishDialogue(); return; }
  const leftImg = document.getElementById("dlgLeftImg");
  const rightImg = document.getElementById("dlgRightImg");
  if (leftImg) leftImg.classList.toggle("is-active", line.side === "left");
  if (rightImg) rightImg.classList.toggle("is-active", line.side === "right");
  const sp = document.getElementById("dlgSpeaker");
  const tx = document.getElementById("dlgText");
  if (sp) sp.textContent = line.speaker;
  if (tx) tx.textContent = line.text;
}

function advanceDialogue() {
  if (!state.inDialogue) return;
  snd("select", 0.22);
  dlgIdx++;
  if (dlgIdx >= dlgLines.length) finishDialogue();
  else renderDialogueStep();
}

function skipDialogue() {
  if (!state.inDialogue) return;
  snd("ok", 0.22);
  finishDialogue();
}

function finishDialogue() {
  state.inDialogue = false;
  document.getElementById("dialogueOverlay").hidden = true;
  const cb = dlgOnDone;
  dlgOnDone = null;
  if (cb) cb();
}

document.getElementById("dialogueOverlay")?.addEventListener("click", (e) => {
  if (e.target && e.target.id === "dlgSkipBtn") { e.stopPropagation(); skipDialogue(); return; }
  advanceDialogue();
});

/* ---------- 辅助特效与分数系统 ---------- */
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
function burst(x, y, n, color = "#ffffff") {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, s = 0.8 + Math.random() * 4.2;
    particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 18 + Math.random() * 28, color });
  }
}

function cancelBulletsToStars(color = "#ffe29a", maxStars = 95) {
  let count = 0;
  const step = Math.max(1, Math.ceil(bullets.length / maxStars));
  for (let i = 0; i < bullets.length; i++) {
    const b = bullets[i];
    if (i % step === 0) {
      const a = Math.random() * Math.PI * 2;
      cancelStars.push({ x: b.x, y: b.y, vx: Math.cos(a) * 2.2, vy: Math.sin(a) * 2.2 - 1.2, life: 62, color });
    }
    count++;
  }
  bullets = []; lasers = []; laevateinn = null;
  if (count > 0) addScore(Math.round(count * 35 * getDiff().scoreMul));
  return count;
}

function checkExtend() {
  while (state.nextExtendIdx < EXTEND_THRESHOLDS.length && state.score >= EXTEND_THRESHOLDS[state.nextExtendIdx]) {
    state.nextExtendIdx++;
    if (state.lives < 7) {
      state.lives++;
      snd("extend", 0.48);
      addShockwave(p.x, p.y, 140, "#ff8fbd", 3.5, 32);
      addFloatText(p.x, p.y - 28, "EXTEND! +1", "#ff8fbd");
    } else {
      state.bombs = Math.min(5, state.bombs + 1);
      snd("extend", 0.45);
      addShockwave(p.x, p.y, 130, "#ffe29a", 3.5, 30);
      addFloatText(p.x, p.y - 28, "BOMB +1", "#ffe29a");
    }
  }
}

function addScore(pts) {
  state.score += Math.round(pts);
  if (state.score > hi) hi = state.score;
  checkExtend();
}

/* ---------- 关卡初始化、启动、切关、暂停与结算 ---------- */
let lastRunConfig = { mode: "campaign", stageId: 1, practiceSpellId: null };

function initPlayEntities(keepPlayerStats = false) {
  const hero = PLAYABLE[state.player] || PLAYABLE.reimu;
  const stSpec = getStageSpec();
  if (!keepPlayerStats) {
    state.score = 0;
    state.lives = stgSettings.startLives;
    state.bombs = stgSettings.startBombs;
    state.power = state.mode === "spell" ? 4.0 : 1.0;
    state.grazes = 0;
    state.captures = 0;
    state.nextExtendIdx = 0;
  } else {
    state.bombs = Math.max(state.bombs, Math.min(3, stgSettings.startBombs));
  }
  state.time = 0;
  state.bannerText = ""; state.bannerTimer = 0; state.shakeTimer = 0;
  state.freezeTimer = 0; state.sparkTimer = 0;
  state.stageTitleTimer = (state.mode === "campaign" || state.mode === "stage") ? 3.8 : 0;
  state.bossWarningTimer = 0;
  state.spellBgAlpha = 0;
  state.playerCutin = null; state.bossCutin = null;
  state.inDialogue = false;
  bombVisual = 0;
  mobileFocusToggled = false;
  syncMobileFocusBtn();
  document.getElementById("dialogueOverlay").hidden = true;

  p = {
    x: 350, y: 780, r: 3.0,
    speed: hero.speed, focusSpeed: hero.focusSpeed,
    shotCd: 0, optCd: 0, inv: 40, grazeCd: 0, deathWindow: 0,
  };
  bullets = []; enemies = []; shots = []; particles = []; lasers = []; items = []; floatTexts = [];
  shockwaves = []; hitSparks = []; cancelStars = []; laevateinn = null;
  spawnTimer = 26;
  boss = null;

  stage = {
    section: 1,
    sectionName: state.mode === "spell" ? "符卡直练" : state.mode === "free" ? "耐久生存 · 90s" : "I · 序幕迎宾",
    progress: state.mode === "spell" ? 100 : 0,
    wave: 0,
    midbossSpawned: false,
    midbossDoneAt: -1,
    climaxWave: 0,
    bossSpawned: false,
  };

  // 更新舞台外部氛围背景图
  const amb = document.getElementById("ambientBgImg");
  if (amb) {
    amb.src = state.stageId === 2 ? "./img/ny-yuyuko-moon.jpg" : state.stageId === 3 ? "./img/ny-remilia-fireworks.jpg" : "./img/ny-reimu-shrine.jpg";
  }

  if (state.mode === "spell" && state.practiceSpellId) {
    spawnBossForCurrentStage(state.practiceSpellId);
  }
  syncUI();
  void stSpec;
}

function startRun(cfg) {
  lastRunConfig = { ...cfg };
  state.mode = cfg.mode || "campaign";
  state.stageId = cfg.stageId || 1;
  state.practiceSpellId = cfg.practiceSpellId || null;
  state.player = selectedPlayer;
  state.diff = selectedDiff;

  initPlayEntities(false);
  showScreen("play");
  state.running = true;
  state.paused = false;
  snd("plstart", 0.4);
  const stSpec = getStageSpec();
  playBgm(state.mode === "spell" ? stSpec.bossBgm : stSpec.stageBgm);
}

function restartCurrentRun() {
  snd("ok", 0.35);
  startRun(lastRunConfig);
}

function pauseGame() {
  if (!state.running) return;
  pauseBgm();
  state.running = false; state.paused = true;
  pointer.active = false; pointer.id = null;
  showScreen("pause");
  snd("pause", 0.3);
}

function resumeGame() {
  if (!state.paused) return;
  state.paused = false; state.running = true;
  showScreen("play");
  resumeBgm();
}

function returnToTitle() {
  stopBgm();
  state.running = false; state.paused = false; state.inDialogue = false;
  state.mode = "campaign"; state.stageId = 1; state.practiceSpellId = null;
  state.power = 1; state.time = 0; state.spellBgAlpha = 0;
  document.getElementById("dialogueOverlay").hidden = true;
  pointer.active = false; pointer.id = null;
  boss = null; bullets = []; enemies = []; shots = []; lasers = []; laevateinn = null;
  stage = { section: 1, sectionName: "待机", progress: 0, wave: 0, midbossSpawned: false, midbossDoneAt: -1, climaxWave: 0, bossSpawned: false };
  showScreen("title");
  syncUI();
}

function openStageClearScreen() {
  state.running = false;
  const stSpec = getStageSpec();
  const clearBonus = Math.round((15000 * state.stageId) * getDiff().scoreMul);
  const powerBonus = Math.round(state.power * 2500);
  const grazeBonus = state.grazes * 45;
  const totalBonus = clearBonus + powerBonus + grazeBonus;
  addScore(totalBonus);
  try { localStorage.setItem(DATA.HI_KEY, String(hi)); } catch (_) {}

  document.getElementById("clearStageTitle").textContent = `${stSpec.code} · ${stSpec.name.split(" · ")[0]} CLEAR`;
  document.getElementById("clearTallyList").innerHTML =
    `<div class="tally-row"><span>STAGE CLEAR BONUS</span><b>+${fmt(clearBonus)}</b></div>` +
    `<div class="tally-row"><span>POWER BONUS</span><b>+${fmt(powerBonus)}</b></div>` +
    `<div class="tally-row"><span>GRAZE BONUS (${state.grazes})</span><b>+${fmt(grazeBonus)}</b></div>` +
    `<div class="tally-row is-total"><span>TOTAL SCORE</span><b>${fmt(state.score)}</b></div>`;
  snd("bonus", 0.45);
  showScreen("stage-clear");
}

function proceedNextStage() {
  snd("ok", 0.32);
  state.stageId++;
  initPlayEntities(true);
  showScreen("play");
  state.running = true;
  playBgm(getStageSpec().stageBgm);
}

function endRun(win, reason) {
  pauseBgm();
  state.running = false; state.paused = false; state.inDialogue = false;
  pointer.active = false; pointer.id = null;
  try { localStorage.setItem(DATA.HI_KEY, String(hi)); } catch (_) {}

  const hero = PLAYABLE[state.player] || PLAYABLE.reimu;
  document.getElementById("resultKicker").textContent = win ? "VICTORY" : "GAME OVER";
  document.getElementById("resultTitle").textContent = win ? (state.mode === "campaign" ? "ALL STAGE CLEAR" : "STAGE CLEAR") : "MISS";
  document.getElementById("resultSummary").innerHTML =
    `<div class="tally-row"><span>战果</span><b>${reason}</b></div>` +
    `<div class="tally-row"><span>自机 / 难度</span><b>${hero.name} · ${getDiff().label}</b></div>` +
    `<div class="tally-row"><span>GRAZE / 收卡</span><b>${state.grazes} · ${state.captures} 张</b></div>` +
    `<div class="tally-row"><span>HI-SCORE</span><b>${fmt(hi)}</b></div>` +
    `<div class="tally-row is-total"><span>FINAL SCORE</span><b>${fmt(state.score)}</b></div>`;
  showScreen("result");
  if (win) snd("bonus", 0.45); else snd("dead", 0.5);
}

/* ---------- Boss 构建与阶段流转（非符 + 命名符卡） ---------- */
function spawnBossForCurrentStage(onlySpellId = null) {
  const stSpec = getStageSpec();
  const phases = onlySpellId
    ? [{ type: "spell", spellId: onlySpellId }]
    : stSpec.phases;

  boss = {
    bossId: stSpec.bossId,
    bossName: stSpec.bossName,
    bossPortrait: stSpec.bossPortrait,
    x: 350, y: -55, vx: 0, targetX: 350, targetY: 162, moveTimer: 0,
    phases, phaseIdx: -1, currentSpec: null,
    hp: 900, max: 900, t: 0, limit: 1.5,
    spellFailed: false, lastCountdownSec: 6, hitFlash: 0,
    alpha: 1, teleportCd: 0, swordCd: 1.4, clones: [],
    onlySpellId,
  };

  if (onlySpellId) {
    boss.t = 0; boss.limit = 1.1;
    state.bossWarningTimer = 1.2;
  } else {
    state.bossWarningTimer = 1.8;
    const dlg = stSpec.dialogue[state.player] || stSpec.dialogue.reimu;
    // Boss 先滑入再触发对话
    boss.pendingDialogue = dlg;
    boss.dialogueDone = false;
  }
}

function enterBossPhase(idx) {
  if (!boss) return;
  const raw = boss.phases[idx];
  if (!raw) return;
  const df = getDiff();
  boss.phaseIdx = idx;
  boss.t = 0;
  boss.spellFailed = false;
  boss.lastCountdownSec = 6;
  boss.alpha = 1;
  boss.clones = [];
  boss.swordCd = 1.2;
  boss.teleportCd = 1.4;
  boss.pfCycle = 0;
  laevateinn = null;

  if (raw.type === "spell") {
    const sp = SPELL_MAP[raw.spellId];
    boss.currentSpec = { type: "spell", spellId: sp.id, name: sp.name, color: sp.color };
    boss.hp = Math.round(sp.hp * df.hpMul);
    boss.max = boss.hp;
    boss.limit = sp.limit;
    triggerBossCutin(sp.name, boss.bossId);
    snd("card", 0.45);
  } else {
    boss.currentSpec = { type: "nonspell", pattern: raw.pattern, name: raw.name };
    boss.hp = Math.round(raw.hp * df.hpMul);
    boss.max = boss.hp;
    boss.limit = raw.limit;
    addShockwave(boss.x, boss.y, 240, "#ffe29a", 3.5, 24);
  }
}

function triggerBossCutin(spellName, bossId) {
  state.bannerText = spellName;
  state.bannerTimer = 2.0;
  state.bossCutin = { text: spellName, bossId: bossId || "flandre", timer: 1.95, max: 1.95 };
  if (boss) addShockwave(boss.x, boss.y, 380, "#ff476e", 4.5, 34);
}
function triggerPlayerCutin(heroId, spellName) {
  state.playerCutin = { heroId, text: spellName, timer: 1.7, max: 1.7 };
  addShockwave(p.x, p.y, 360, (PLAYABLE[heroId] || PLAYABLE.reimu).color, 4.5, 30);
}

/* ---------- 自机移动、僚机与射击 ---------- */
function control(dt) {
  let dx = (keys.has("d") || keys.has("arrowright") ? 1 : 0) - (keys.has("a") || keys.has("arrowleft") ? 1 : 0);
  let dy = (keys.has("s") || keys.has("arrowdown") ? 1 : 0) - (keys.has("w") || keys.has("arrowup") ? 1 : 0);
  if (dx || dy) { const l = Math.hypot(dx, dy); dx /= l; dy /= l; }
  const sp = (isFocusActive() ? p.focusSpeed : p.speed) * dt;
  p.x = Math.max(22, Math.min(W - 22, p.x + dx * sp));
  p.y = Math.max(70, Math.min(H - 28, p.y + dy * sp));
  if (p.inv > 0) p.inv -= dt;
  if (p.grazeCd > 0) p.grazeCd -= dt;
}

function getOptionPositions() {
  const count = Math.min(4, Math.max(1, Math.floor(state.power)));
  const focus = isFocusActive();
  const layouts = {
    1: focus ? [[0, -28]] : [[0, 30]],
    2: focus ? [[-16, -22], [16, -22]] : [[-30, -4], [30, -4]],
    3: focus ? [[-18, -18], [0, -28], [18, -18]] : [[-32, -2], [0, 28], [32, -2]],
    4: focus ? [[-24, -14], [-9, -25], [9, -25], [24, -14]] : [[-42, 4], [-22, -12], [22, -12], [42, 4]],
  };
  const offsets = layouts[count] || layouts[2];
  return offsets.map((off, i) => ({
    x: p.x + off[0],
    y: p.y + off[1] + Math.sin(state.frame * 0.1 + i * 1.4) * 2,
  }));
}

function findNearestTarget(x, y) {
  let best = null, bestDist = Infinity;
  if (boss && boss.phaseIdx >= 0) { best = boss; bestDist = Math.hypot(boss.x - x, boss.y - y); }
  for (const e of enemies) {
    if (e.hp <= 0) continue;
    const d = Math.hypot(e.x - x, e.y - y);
    if (d < bestDist) { bestDist = d; best = e; }
  }
  return best;
}

function playerShoot(dt) {
  if (p.shotCd > 0) p.shotCd -= dt;
  if (p.optCd > 0) p.optCd -= dt;
  if (!stgSettings.autoFire && !keys.has(stgSettings.keys.shoot) && !pointer.active) return;

  const focus = isFocusActive();
  const heroId = state.player;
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
      const n = state.power >= 3.2 ? 4 : state.power >= 2.0 ? 3 : 2;
      const spread = focus ? 0.03 : 0.068;
      for (let i = 0; i < n; i++) {
        const a = (i - (n - 1) / 2) * spread;
        shots.push({ x: p.x + (i - (n - 1) / 2) * 7, y: p.y - 16, vx: Math.sin(a) * 14.5, vy: -Math.cos(a) * 14.5, d: 7.5, kind: "talisman" });
      }
    }
    snd("shoot", 0.13, 52);
  }
  if (p.optCd <= 0) {
    const orbs = getOptionPositions();
    if (heroId === "reimu") {
      p.optCd = 11;
      for (const o of orbs) shots.push({ x: o.x, y: o.y - 6, vx: (o.x - p.x) * 0.05, vy: -10.5, d: 4.4, kind: "homing", homing: 0.13, color: "#ff8fbd" });
    } else if (heroId === "marisa") {
      p.optCd = 12;
      for (const o of orbs) shots.push({ x: o.x, y: o.y - 8, vx: 0, vy: -18, d: 4.0, kind: "pierce", pierce: true, hitIds: new Set(), color: "#8deaff" });
    } else if (heroId === "cirno") {
      p.optCd = 13;
      for (const o of orbs) {
        const a = focus ? 0 : (o.x - p.x) * 0.004;
        shots.push({ x: o.x, y: o.y - 6, vx: Math.sin(a) * 13, vy: -Math.cos(a) * 13, d: 4.1, kind: "ice", color: "#c8f5ff" });
      }
    } else {
      p.optCd = 12;
      for (const o of orbs) shots.push({ x: o.x, y: o.y - 6, vx: (o.x - p.x) * 0.04, vy: -9.8, d: 5.0, kind: "butterfly", homing: 0.095, color: "#e9b8ff" });
    }
  }
}

/* ---------- 弹幕发射器 ---------- */
function makeBullet(x, y, vx, vy, color, shape = "orb") {
  const r = shape === "big" ? 10.5 : shape === "fire" ? 8.5 : shape === "butterfly" ? 5.2 : shape === "icicle" || shape === "knife" ? 4.3 : shape === "rice" || shape === "kunai" ? 3.8 : 4.8;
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
  snd("bullet", 0.10);
}
function spiralAt(x, y, n, s, color, shape = "star") {
  const base = state.frame * 0.04;
  for (let i = 0; i < n; i++) {
    const a = base + i * 0.35;
    bullets.push(makeBullet(x, y, Math.cos(a) * s, Math.sin(a) * s, color, shape));
  }
  snd("bullet", 0.10);
}
function laserBurst(x, y) {
  for (let i = -2; i <= 2; i++) lasers.push({ x: x + i * 64, y, a: Math.PI / 2 + i * 0.16, t: 0, duration: 92 });
  snd("laser", 0.3);
}

/* ---------- 敌机生成与五段编排关卡 ---------- */
function spawnPair() {
  [-1, 1].forEach((s) => enemies.push({
    id: enemySeq++, x: 350 + s * 250, y: 36, vx: -s * 1.45, vy: 1.15,
    hp: 40 + state.stageId * 8, max: 40 + state.stageId * 8, r: 17, t: 0, fired: false, fireCd: 34, type: "pair", hitFlash: 0,
  }));
}
function spawnLine(n) {
  const dir = Math.random() < 0.5 ? 1 : -1;
  for (let i = 0; i < n; i++) {
    enemies.push({
      id: enemySeq++, x: dir > 0 ? 110 + i * 115 : W - (110 + i * 115), y: 26 - i * 20,
      vx: dir * 0.35, vy: 1.2, hp: 36 + state.stageId * 6, max: 36 + state.stageId * 6,
      r: 15, t: 0, fired: false, fireCd: 42 + i * 8, type: "line", waveAmp: 1.35, hitFlash: 0,
    });
  }
}
function spawnV() {
  for (let i = 0; i < 5; i++) {
    enemies.push({
      id: enemySeq++, x: 350 + (i - 2) * 76, y: 28 - Math.abs(i - 2) * 14, vx: (i - 2) * 0.42, vy: 1.08,
      hp: 44 + state.stageId * 8, max: 44 + state.stageId * 8, r: 16, t: 0, fired: false, fireCd: 36, type: "v", hitFlash: 0,
    });
  }
}
function spawnSpinner() {
  enemies.push({
    id: enemySeq++, x: 350, y: 26, vx: 0, vy: 0.9,
    hp: 130 + state.stageId * 24, max: 130 + state.stageId * 24, r: 22, t: 0, fired: false, fireCd: 26, type: "spin", hitFlash: 0,
  });
}
function spawnBigFairy() {
  [-1, 1].forEach((s) => enemies.push({
    id: enemySeq++, x: 350 + s * 175, y: 26, vx: 0, vy: 1.45,
    hp: 175 + state.stageId * 26, max: 175 + state.stageId * 26, r: 24, t: 0, fired: false, fireCd: 32, type: "big", hitFlash: 0,
  }));
}
function spawnMidboss() {
  const hp = Math.round((620 + state.stageId * 110) * getDiff().hpMul);
  enemies.push({
    id: enemySeq++, x: 350, y: -32, vx: 0, vy: 2.2,
    hp, max: hp, r: 30, t: 0, limitFrames: 900,
    fired: false, fireCd: 46, subCd: 84, type: "midboss", hitFlash: 0,
  });
}

function updateStage(dt) {
  const df = getDiff();
  const stSpec = getStageSpec();
  if (!stage.bossSpawned) {
    const t = state.time;
    if (t < 10) {
      stage.section = 1; stage.sectionName = "I · 序幕迎宾";
      stage.progress = Math.min(22, (t / 10) * 22);
      spawnTimer -= dt;
      if (spawnTimer <= 0) {
        stage.wave++; spawnTimer = Math.round(76 * df.cdMul);
        if (stage.wave % 2 === 1) spawnPair(); else spawnLine(5);
      }
    } else if (t < 19) {
      stage.section = 2; stage.sectionName = "II · 交错阵型";
      stage.progress = 22 + Math.min(23, ((t - 10) / 9) * 23);
      spawnTimer -= dt;
      if (spawnTimer <= 0) {
        stage.wave++; spawnTimer = Math.round(84 * df.cdMul);
        if (stage.wave % 3 === 0) spawnSpinner(); else if (stage.wave % 3 === 1) spawnV(); else spawnPair();
      }
    } else if (!stage.midbossSpawned) {
      stage.section = 3; stage.sectionName = "III · 中 Boss";
      stage.progress = 46;
      if (enemies.length === 0 || t >= 21.5) {
        stage.midbossSpawned = true;
        spawnMidboss();
        addShockwave(350, 150, 220, stSpec.themeColor, 3.5, 28);
        snd("charge", 0.36);
      }
    } else if (stage.midbossDoneAt < 0) {
      stage.section = 3; stage.sectionName = "III · 中 Boss";
      const mb = enemies.find((e) => e.type === "midboss");
      if (mb) stage.progress = 46 + (1 - Math.max(0, mb.hp / mb.max)) * 24;
      else { stage.midbossDoneAt = t; spawnTimer = 34; }
    } else {
      const elapsed = t - stage.midbossDoneAt;
      if (elapsed < 10) {
        stage.section = 4; stage.sectionName = "IV · 终盘狂岚";
        stage.progress = 70 + Math.min(26, (elapsed / 10) * 26);
        spawnTimer -= dt;
        if (spawnTimer <= 0) {
          stage.climaxWave++; spawnTimer = Math.round(90 * df.cdMul);
          if (stage.climaxWave === 1 || stage.climaxWave === 3) spawnBigFairy();
          else if (stage.climaxWave === 2) { spawnV(); spawnPair(); }
          else spawnSpinner();
        }
      } else if (enemies.length === 0 || elapsed >= 13) {
        stage.section = 5; stage.sectionName = `V · ${stSpec.bossName}`;
        stage.progress = 100;
        stage.bossSpawned = true;
        spawnBossForCurrentStage(null);
        addShockwave(350, 180, 260, stSpec.themeColor, 4, 34);
        snd("charge", 0.45);
        playBgm(stSpec.bossBgm);
      }
    }
  } else {
    stage.section = 5; stage.sectionName = `V · ${stSpec.bossName}`; stage.progress = 100;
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
  if (state.time >= 90) endRun(true, "自由耐久 · 90 秒完美生还");
}

function enemyAI(e, dt) {
  const df = getDiff();
  const stageColor = state.stageId === 1 ? "ice" : state.stageId === 2 ? "purple" : "red";
  const stageShape = state.stageId === 1 ? "icicle" : state.stageId === 2 ? "butterfly" : "kunai";
  e.t += dt;
  if (e.hitFlash > 0) e.hitFlash -= dt;

  if (e.type === "midboss") {
    if (e.t < 56) e.y += (158 - e.y) * 0.08 * dt;
    else if (e.t < e.limitFrames) {
      const tx = 350 + Math.sin((e.t - 56) * 0.022) * 165;
      const ty = 150 + Math.cos((e.t - 56) * 0.036) * 26;
      e.vx = (tx - e.x) * 0.08;
      e.x += e.vx * dt; e.y += (ty - e.y) * 0.08 * dt;
    } else {
      e.y -= 3.6 * dt; if (e.y < -70) e.dead = true; return;
    }
  } else if (e.type === "big" && e.y >= 165 && e.t < 245) {
    e.y = 165 + Math.sin(e.t * 0.06) * 4;
  } else if (e.type === "spin" && e.y >= 190 && e.t < 220) {
    e.x = 350 + Math.sin((e.t - 60) * 0.03) * 130;
  } else {
    if (e.waveAmp) e.x += Math.sin(e.t * 0.07) * e.waveAmp * dt;
    e.x += e.vx * dt; e.y += e.vy * dt;
  }

  if (state.freezeTimer > 0) return;
  e.fireCd -= dt;
  if (e.type === "midboss" && e.t >= 56) {
    e.subCd -= dt;
    if (e.fireCd <= 0) {
      e.fireCd = Math.round(34 * df.cdMul);
      const alt = Math.floor(e.t / 34) % 2 === 0;
      ringAt(e.x, e.y, Math.max(12, Math.round(16 * df.bulletMul)), 2.05 * df.speedMul, e.t * 0.045, alt ? "gold" : stageColor, alt ? "star" : stageShape);
    }
    if (e.subCd <= 0) {
      e.subCd = Math.round(78 * df.cdMul);
      aimedAt(e.x, e.y, Math.max(5, Math.round(7 * df.bulletMul)), 0.105, 3.05 * df.speedMul, "blue", stageShape);
      addShockwave(e.x, e.y, 72, "#ffe29a", 2.2, 18);
    }
  } else if (e.type === "pair" && !e.fired && e.t >= 34) {
    e.fired = true;
    aimedAt(e.x, e.y, Math.max(3, Math.round(5 * df.bulletMul)), 0.11, 2.75 * df.speedMul, stageColor, stageShape);
  } else if (e.type === "line" && e.fireCd <= 0) {
    e.fireCd = Math.round(70 * df.cdMul);
    aimedAt(e.x, e.y, Math.max(2, Math.round(3 * df.bulletMul)), 0.12, 2.55 * df.speedMul, "blue", "orb");
  } else if (e.type === "v" && !e.fired && e.t >= 36) {
    e.fired = true;
    ringAt(e.x, e.y, Math.max(8, Math.round(10 * df.bulletMul)), 1.8 * df.speedMul, 0, "pink", "rice");
  } else if (e.type === "spin" && e.fireCd <= 0) {
    e.fireCd = Math.round(28 * df.cdMul);
    ringAt(e.x, e.y, Math.max(10, Math.round(14 * df.bulletMul)), 1.9 * df.speedMul, e.t * 0.06, stageColor, stageShape);
  } else if (e.type === "big" && e.fireCd <= 0 && e.y >= 155) {
    e.fireCd = Math.round(38 * df.cdMul);
    ringAt(e.x, e.y, Math.max(8, Math.round(12 * df.bulletMul)), 1.9 * df.speedMul, e.t * 0.045, "gold", "rice");
    aimedAt(e.x, e.y, 3, 0.095, 3.05 * df.speedMul, stageColor, "big");
  }
  if (e.y > H + 60 || e.x < -80 || e.x > W + 80) e.dead = true;
}

function dropBurstItems(x, y, pCount, ptCount) {
  for (let i = 0; i < pCount; i++) items.push({ x: x + (Math.random() - 0.5) * 38, y, vx: (Math.random() - 0.5) * 1.5, vy: -2.7 - Math.random(), kind: "power" });
  for (let i = 0; i < ptCount; i++) items.push({ x: x + (Math.random() - 0.5) * 38, y, vx: (Math.random() - 0.5) * 1.5, vy: -2.5 - Math.random(), kind: "point" });
}

function onEnemyKilled(e) {
  if (e.killedHandled) return;
  e.killedHandled = true;
  if (e.type === "midboss") {
    addScore(Math.round(12000 * getDiff().scoreMul));
    cancelBulletsToStars("#ffe29a", 85);
    burst(e.x, e.y, 46, "#ffe29a");
    addShockwave(e.x, e.y, 320, "#ffe29a", 4.5, 32);
    state.shakeTimer = Math.max(state.shakeTimer, 14);
    state.bombs = Math.min(5, state.bombs + 1);
    snd("extend", 0.48); snd("bossBoom", 0.42);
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

/* ---------- Boss 更新（含对话触发、阶段切换与符卡收卡统计） ---------- */
function updateBoss(dt) {
  if (!boss) return;
  const df = getDiff();
  const prevX = boss.x;
  boss.t += dt / 60;
  boss.x += (boss.targetX - boss.x) * 0.055 * dt;
  boss.y += (boss.targetY - boss.y) * 0.055 * dt;
  boss.vx = boss.x - prevX;
  if (boss.hitFlash > 0) boss.hitFlash -= dt;

  // 入场等待 + 战前对话
  if (boss.phaseIdx < 0) {
    if (boss.pendingDialogue && !boss.dialogueDone && boss.t >= 1.1) {
      boss.dialogueDone = true;
      const lines = boss.pendingDialogue;
      boss.pendingDialogue = null;
      startDialogue(lines, getStageSpec(), () => {
        if (boss) enterBossPhase(0);
      });
      return;
    }
    if (!boss.pendingDialogue && boss.t >= boss.limit) {
      enterBossPhase(0);
    }
    return;
  }

  // 最后 5 秒倒计时提示音
  const remSec = Math.ceil(Math.max(0, boss.limit - boss.t));
  if (remSec <= 5 && remSec > 0 && remSec < boss.lastCountdownSec) {
    boss.lastCountdownSec = remSec;
    snd("countdown", 0.28, 120);
  }

  // 莱瓦汀火焰巨剑更新
  if (laevateinn) {
    laevateinn.t += dt;
    laevateinn.x = boss.x; laevateinn.y = boss.y + 8;
    const ce = laevateinn.chargeFrames, se = ce + laevateinn.sweepFrames;
    if (laevateinn.t === ce) {
      snd("slash", 0.46, 0); snd("laser", 0.34, 0);
      state.shakeTimer = 16;
      addShockwave(boss.x, boss.y, 240, "#ff8b3d", 4, 24);
    }
    if (laevateinn.t >= ce && laevateinn.t <= se) {
      const u = (laevateinn.t - ce) / laevateinn.sweepFrames;
      const ease = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
      laevateinn.angle = laevateinn.startAngle + (laevateinn.endAngle - laevateinn.startAngle) * ease;
      if (state.frame % 2 === 0) {
        const dist = 80 + Math.random() * 520;
        particles.push({
          x: laevateinn.x + Math.cos(laevateinn.angle) * dist,
          y: laevateinn.y + Math.sin(laevateinn.angle) * dist,
          vx: (Math.random() - 0.5) * 2.2, vy: 1 + Math.random() * 2,
          life: 16 + Math.random() * 14, color: Math.random() < 0.5 ? "#ffe29a" : "#ff5a36",
        });
      }
    }
    if (laevateinn.t > se + 18) laevateinn = null;
  }

  // Boss 游走
  const isFlandre4 = boss.currentSpec && boss.currentSpec.spellId === "flandre_4";
  if (!isFlandre4) {
    boss.moveTimer += dt / 60;
    if (boss.moveTimer >= 3.4 && !laevateinn) {
      boss.moveTimer = 0;
      boss.targetX = 160 + Math.random() * 380;
      boss.targetY = 128 + Math.random() * 62;
    }
    boss.alpha += (1 - boss.alpha) * 0.1 * dt;
  }

  // 执行专属弹幕模式
  if (state.freezeTimer <= 0 && boss.currentSpec) {
    STAGES_FX.updateBossPattern(boss, boss.currentSpec, dt, {
      state, p, df, bullets, makeBullet, ringAt, aimedAt, spiralAt, laserBurst,
      addShockwave, snd, W,
      setLaevateinn: (v) => { laevateinn = v; },
      getLaevateinn: () => laevateinn,
    });
  }

  // 击破或超时判定
  const defeated = boss.hp <= 0;
  const timedOut = boss.t >= boss.limit;
  if (!defeated && !timedOut) return;

  const wasSpell = boss.currentSpec && boss.currentSpec.type === "spell";
  const spellId = wasSpell ? boss.currentSpec.spellId : null;
  const captured = defeated && wasSpell && !boss.spellFailed;

  if (wasSpell) DATA.recordSpellResult(spellId, captured);

  cancelBulletsToStars(defeated ? "#ffe29a" : "#8deaff", 95);
  addShockwave(boss.x, boss.y, 440, defeated ? "#ffe29a" : "#8deaff", 5, 34);

  if (defeated) {
    const timeBonus = Math.max(0, Math.floor((boss.limit - boss.t) * 80));
    addScore((10000 + timeBonus) * df.scoreMul);
    if (captured) {
      const capBonus = Math.round((22000 + state.stageId * 8000) * df.scoreMul);
      state.captures++;
      addScore(capBonus);
      snd("bonus", 0.48);
      addFloatText(boss.x, boss.y + 38, `GET SPELL CARD BONUS! +${capBonus}`, "#ffe29a");
    } else {
      snd("slash", 0.36);
    }
    dropBurstItems(boss.x, boss.y, 4, 6);
  } else {
    snd("timeout", 0.4);
  }

  if (boss.phaseIdx + 1 < boss.phases.length) {
    enterBossPhase(boss.phaseIdx + 1);
  } else {
    // 当前 Boss 全阶段击破！
    snd("bossBoom", 0.55);
    burst(boss.x, boss.y, 70, "#ffe29a");
    addShockwave(boss.x, boss.y, 520, "#ff476e", 6, 40);
    const defeatedName = boss.bossName;
    boss = null;
    if (state.mode === "spell") {
      const sp = SPELL_MAP[state.practiceSpellId];
      endRun(true, `符卡练习突破 · ${sp ? sp.name : defeatedName}`);
    } else if (state.mode === "campaign" && state.stageId < STAGES.length) {
      openStageClearScreen();
    } else {
      endRun(true, state.mode === "campaign" ? "幻想乡三幕全关卡完美制霸" : `${getStageSpec().name} 突破`);
    }
  }
}

/* ---------- 物体更新、碰撞、决死结界与 Bomb ---------- */
function updateObjects(dt) {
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
        s.vx = Math.cos(nextA) * speed; s.vy = Math.sin(nextA) * speed;
      }
    }
    s.x += s.vx * dt; s.y += s.vy * dt;
    if (s.life !== undefined) s.life -= dt;
  }
  shots = shots.filter((s) => s.y > -40 && s.y < H + 40 && s.x > -40 && s.x < W + 40 && (s.life === undefined || s.life > 0));

  for (const b of bullets) {
    if (b.frozen) continue;
    b.age = (b.age || 0) + dt;
    if (b.delay && b.age >= b.delay) {
      b.vx = b.accelVx; b.vy = b.accelVy; b.delay = 0;
    }
    if (b.spinCurve) {
      const sp = Math.hypot(b.vx, b.vy);
      const a = Math.atan2(b.vy, b.vx) + b.spinCurve * dt;
      b.vx = Math.cos(a) * sp; b.vy = Math.sin(a) * sp;
    }
    b.x += b.vx * dt; b.y += b.vy * dt;
  }
  bullets = bullets.filter((b) => b.life !== 0 && b.x > -34 && b.x < W + 34 && b.y > -34 && b.y < H + 34);

  for (const l of lasers) l.t += dt;
  lasers = lasers.filter((l) => l.t < l.duration);

  const hero = PLAYABLE[state.player] || PLAYABLE.reimu;
  const magnetR = (isFocusActive() ? 150 : 75) + (hero.magnetBonus || 0);
  const autoCollect = p.y <= hero.pocY;
  for (const it of items) {
    if (autoCollect) it.magnet = true;
    const dx = p.x - it.x, dy = p.y - it.y, dist = Math.hypot(dx, dy);
    if (it.magnet || dist < magnetR) {
      it.magnet = true;
      const sp = 9.8 * dt;
      if (dist > 1) { it.x += (dx / dist) * sp; it.y += (dy / dist) * sp; }
    } else {
      it.vy = Math.min(3.4, it.vy + 0.08 * dt);
      it.x += it.vx * dt; it.y += it.vy * dt;
    }
    if (dist < 22) {
      it.taken = true;
      if (it.kind === "power") {
        const prev = state.power;
        state.power = Math.min(4, Math.round((state.power + 0.25) * 100) / 100);
        addScore(150 * getDiff().scoreMul);
        if (prev < 4 && state.power >= 4) {
          snd("powerMax", 0.45);
          addShockwave(p.x, p.y, 110, "#ffe29a", 3, 24);
          addFloatText(p.x, p.y - 24, "FULL POWER!", "#ffe29a");
        } else if (Math.floor(state.power) > Math.floor(prev)) {
          snd("powerStep", 0.34);
          addFloatText(p.x, p.y - 18, "POWER UP!", "#ff8fbd");
        } else snd("item", 0.14);
      } else {
        const ptVal = Math.round((400 + state.grazes * 5) * getDiff().scoreMul);
        addScore(ptVal);
        snd("item", 0.12);
      }
    }
  }
  items = items.filter((it) => !it.taken && it.y < H + 30);

  for (const sw of shockwaves) { sw.life -= dt; sw.r = sw.maxR * (1 - sw.life / sw.maxLife); }
  shockwaves = shockwaves.filter((sw) => sw.life > 0);
  for (const hs of hitSparks) { hs.x += hs.vx * dt; hs.y += hs.vy * dt; hs.life -= dt; }
  hitSparks = hitSparks.filter((hs) => hs.life > 0);
  for (const st of cancelStars) {
    const dx = p.x - st.x, dy = p.y - st.y, d = Math.hypot(dx, dy) || 1;
    st.vx += (dx / d) * 0.55 * dt; st.vy += (dy / d) * 0.55 * dt;
    st.x += st.vx * dt; st.y += st.vy * dt; st.life -= dt;
    if (d < 24) { st.life = 0; addScore(30); }
  }
  cancelStars = cancelStars.filter((st) => st.life > 0);
  for (const ft of floatTexts) { ft.y -= 0.75 * dt; ft.life -= dt; }
  floatTexts = floatTexts.filter((ft) => ft.life > 0);
  enemies = enemies.filter((e) => !e.dead && e.hp > 0);
}

function collisions() {
  for (const s of shots) {
    for (const e of enemies) {
      if (e.hp <= 0) continue;
      if (Math.hypot(s.x - e.x, s.y - e.y) < e.r + (s.r || 8)) {
        if (s.pierce && s.hitIds && s.hitIds.has(e.id)) continue;
        e.hp -= s.d; e.hitFlash = 3;
        addScore(10);
        if (Math.random() < 0.4) spawnHitSparks(s.x, s.y, s.color || "#ffe29a", 2);
        if (s.pierce && s.hitIds) s.hitIds.add(e.id);
        else s.y = -200;
        if (e.hp <= 0) onEnemyKilled(e);
        if (!s.pierce) break;
      }
    }
    if (boss && boss.phaseIdx >= 0 && s.y > -100 && Math.hypot(s.x - boss.x, s.y - boss.y) < 42 + (s.r || 0)) {
      if (!s.pierce || !s.hitBoss) {
        boss.hp -= s.d; boss.hitFlash = 3;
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
      snd("graze", 0.18); spawnHitSparks(p.x, p.y, "#8deaff", 4);
    }
    if (d < p.r + b.r && p.inv <= 0) { triggerHit(); b.life = 0; break; }
  }

  for (const l of lasers) {
    if (l.t < 24 || l.t >= l.duration - 12) continue;
    const dx = p.x - l.x, dy = p.y - l.y, cos = Math.cos(l.a), sin = Math.sin(l.a);
    const proj = dx * cos + dy * sin;
    if (proj < 0 || proj > 760) continue;
    const perp = Math.abs(-dx * sin + dy * cos);
    if (perp < 22 && perp >= p.r + 4 && p.grazeCd <= 0) {
      state.grazes++; addScore(65 * getDiff().scoreMul); p.grazeCd = 2; snd("graze", 0.18);
    }
    if (perp < p.r + 4 && p.inv <= 0) { triggerHit(); break; }
  }

  if (laevateinn && laevateinn.t >= laevateinn.chargeFrames && laevateinn.t <= laevateinn.chargeFrames + laevateinn.sweepFrames) {
    const dx = p.x - laevateinn.x, dy = p.y - laevateinn.y;
    const cos = Math.cos(laevateinn.angle), sin = Math.sin(laevateinn.angle);
    const proj = dx * cos + dy * sin;
    if (proj > 24 && proj < laevateinn.len) {
      const perp = Math.abs(-dx * sin + dy * cos);
      if (perp < 34 && perp >= p.r + 12 && p.grazeCd <= 0) {
        state.grazes++; addScore(90 * getDiff().scoreMul); p.grazeCd = 2; snd("graze", 0.2);
      }
      if (perp < p.r + 11 && p.inv <= 0) triggerHit();
    }
  }
}

function triggerHit() {
  if (boss && boss.phaseIdx >= 0) boss.spellFailed = true;
  if (state.bombs > 0 && stgSettings.deathbombFrames > 0) {
    p.deathWindow = stgSettings.deathbombFrames;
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
    endRun(false, "自机灵力耗尽");
  } else {
    if (state.power > 1) {
      state.power = Math.max(1, Math.round((state.power - 0.5) * 100) / 100);
      dropBurstItems(p.x, Math.max(220, p.y - 120), 3, 1);
    }
    state.bombs = Math.max(state.bombs, Math.min(3, stgSettings.startBombs));
  }
}

function useBomb() {
  if (!state.running || state.inDialogue || state.bombs <= 0) return;
  const wasDeathbomb = p.deathWindow > 0;
  p.deathWindow = 0;
  state.bombs--;
  if (boss && boss.phaseIdx >= 0) boss.spellFailed = true;

  const hero = PLAYABLE[state.player] || PLAYABLE.reimu;
  p.inv = hero.id === "marisa" ? 135 : 120;
  state.shakeTimer = 22;
  bombVisual = 1;
  if (wasDeathbomb) addFloatText(p.x, p.y - 34, "决死结界!", "#ff8fbd");
  triggerPlayerCutin(hero.id, hero.spellName);

  if (hero.id === "cirno") {
    for (const b of bullets) { b.frozen = true; b.color = "ice"; b.vx = 0; b.vy = 0; }
    lasers = []; laevateinn = null; state.freezeTimer = 32;
    for (let i = 0; i < 16; i++) {
      const a = (i * Math.PI * 2) / 16;
      shots.push({ x: p.x, y: p.y, vx: Math.cos(a) * 9, vy: Math.sin(a) * 9, d: 28, r: 14, pierce: true, hitIds: new Set(), kind: "ice", color: "#dbf8ff", life: 48 });
    }
    if (boss && boss.phaseIdx >= 0) boss.hp = Math.max(1, boss.hp - 135);
    snd("kira", 0.42, 0);
    return;
  }
  if (hero.id === "marisa") {
    state.sparkTimer = 92; lasers = []; laevateinn = null;
    burst(p.x, p.y - 20, 44, "#ffe29a"); snd("laser", 0.45, 0);
    return;
  }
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
  for (const e of enemies) { e.hp -= 130; if (e.hp <= 0) onEnemyKilled(e); }
  if (boss && boss.phaseIdx >= 0) boss.hp = Math.max(1, boss.hp - 165);
  burst(p.x, p.y, 44, hero.color);
  snd("bomb", 0.4, 0);
}

/* ---------- 渲染层（支持待机活背景 + 全特效 + 自机子弹透明度控制） ---------- */
function drawMagicCircle(x, y, r, rot, color = "#ff7fa8", alpha = 0.24) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
  ctx.globalAlpha = alpha; ctx.strokeStyle = color; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, r * 0.84, 0, Math.PI * 2); ctx.stroke();
  for (let k = 0; k < 2; k++) {
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + (k * Math.PI) / 4;
      const px = Math.cos(a) * r * 0.84, py = Math.sin(a) * r * 0.84;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.stroke();
  }
  ctx.restore();
}

function drawBullet(b) {
  if (b.shape === "butterfly") {
    const sp = bulletSprites.butterfly[b.color] || bulletSprites.butterfly.purple;
    ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(Math.atan2(b.vy, b.vx));
    ctx.drawImage(sp, -18, -18); ctx.restore();
  } else if (b.shape === "icicle") {
    const sp = bulletSprites.icicle[b.color] || bulletSprites.icicle.ice;
    ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(Math.atan2(b.vy, b.vx));
    ctx.drawImage(sp, -18, -18); ctx.restore();
  } else if (b.shape === "knife" && isImgReady(SPRITES.etama)) {
    const colMap = { red: 1, pink: 2, purple: 3, blue: 4, ice: 5, gold: 6 };
    const col = colMap[b.color] ?? 1;
    ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(Math.atan2(b.vy, b.vx) + Math.PI / 2);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(SPRITES.etama, col * 32, 0, 32, 32, -16, -16, 32, 32);
    ctx.restore();
  } else if (b.shape === "fire" && isImgReady(SPRITES.etama)) {
    const col = (Math.floor(state.frame * 0.25) % 4) + 4;
    ctx.save(); ctx.globalCompositeOperation = "lighter";
    ctx.drawImage(SPRITES.etama, col * 32, 64, 32, 32, b.x - 19, b.y - 19, 38, 38);
    ctx.restore();
  } else if (b.shape === "rice" || b.shape === "kunai") {
    const sp = bulletSprites.rice[b.color] || bulletSprites.rice.pink;
    ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(Math.atan2(b.vy, b.vx));
    ctx.drawImage(sp, -16, -16); ctx.restore();
  } else if (b.shape === "star") {
    const sp = bulletSprites.star[b.color] || bulletSprites.star.gold;
    ctx.save(); ctx.translate(b.x, b.y); ctx.rotate((b.age || 0) * 0.14);
    ctx.drawImage(sp, -18, -18); ctx.restore();
  } else if (b.shape === "big") {
    const sp = bulletSprites.big[b.color] || bulletSprites.big.red;
    ctx.drawImage(sp, b.x - 28, b.y - 28);
  } else {
    const sp = bulletSprites.orb[b.color] || bulletSprites.orb.pink;
    ctx.drawImage(sp, b.x - 16, b.y - 16);
  }
}

function drawShot(s) {
  ctx.save();
  ctx.globalAlpha = stgSettings.shotAlpha;
  if (s.kind === "talisman" && cleanSheet) {
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(cleanSheet, 0, 144, 64, 16, s.x - 8, s.y - 18, 16, 36);
  } else if (s.kind === "sealOrb") {
    ctx.globalCompositeOperation = "lighter";
    ctx.shadowBlur = 18; ctx.shadowColor = s.color;
    ctx.fillStyle = s.color; ctx.beginPath(); ctx.arc(s.x, s.y, 16, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(s.x, s.y, 7.5, 0, Math.PI * 2); ctx.fill();
  } else if (s.kind === "pierce") {
    ctx.globalCompositeOperation = "lighter";
    ctx.fillStyle = s.color || "#8deaff"; ctx.fillRect(s.x - 2.6, s.y - 22, 5.2, 44);
    ctx.fillStyle = "#fff"; ctx.fillRect(s.x - 1.1, s.y - 20, 2.2, 40);
  } else if (s.kind === "star") {
    ctx.translate(s.x, s.y); ctx.rotate(state.frame * 0.25);
    ctx.fillStyle = s.color || "#ffe29a";
    ctx.fillRect(-5, -5, 10, 10);
    ctx.fillStyle = "#fff"; ctx.fillRect(-2.4, -2.4, 4.8, 4.8);
  } else if (s.kind === "ice") {
    ctx.translate(s.x, s.y); ctx.rotate(Math.atan2(s.vy, s.vx) + Math.PI / 2);
    ctx.fillStyle = s.color || "#8deaff";
    ctx.beginPath(); ctx.moveTo(0, -11); ctx.lineTo(4.5, 2); ctx.lineTo(0, 9); ctx.lineTo(-4.5, 2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(0, -2, 2.1, 0, Math.PI * 2); ctx.fill();
  } else if (s.kind === "butterfly" || s.kind === "fan") {
    ctx.translate(s.x, s.y); ctx.rotate(Math.atan2(s.vy, s.vx) + Math.PI / 2);
    ctx.fillStyle = s.color || "#e9b8ff";
    ctx.beginPath(); ctx.ellipse(-4.5, 0, 5.5, 3.2, -0.35, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(4.5, 0, 5.5, 3.2, 0.35, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(0, 0, 2.2, 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.fillStyle = s.color || "#ff8fbd";
    ctx.beginPath(); ctx.arc(s.x, s.y, 4.8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(s.x, s.y, 2.3, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function drawItem(it) {
  ctx.save(); ctx.translate(it.x, it.y);
  const isP = it.kind === "power";
  ctx.fillStyle = isP ? "#ff3b6b" : "#3b82f6";
  ctx.strokeStyle = "#fff"; ctx.lineWidth = 1.4;
  ctx.fillRect(-7.5, -7.5, 15, 15); ctx.strokeRect(-7.5, -7.5, 15, 15);
  ctx.fillStyle = "#fff"; ctx.font = "900 10px 'JetBrains Mono',sans-serif";
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText(isP ? "P" : "点", 0, 0.5);
  ctx.restore();
}

function drawEnemy(e) {
  if (e.type === "midboss") {
    const col = getStageSpec().themeColor;
    drawMagicCircle(e.x, e.y, 58, state.frame * 0.022, "#ffe29a", 0.5);
    drawMagicCircle(e.x, e.y, 40, -state.frame * 0.03, col, 0.44);
  }
  ctx.save(); ctx.translate(e.x, e.y);
  if (e.hitFlash > 0) { ctx.shadowBlur = 14; ctx.shadowColor = "#ffffff"; }

  if (e.type === "spin" && isImgReady(SPRITES.flandre)) {
    const f = Math.floor(e.t * 0.22) % 4;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(SPRITES.flandre, f * 64, 224, 64, 32, -32, -16, 64, 32);
  } else if (isImgReady(SPRITES.fairies)) {
    ctx.imageSmoothingEnabled = false;
    if (e.vx > 0.35) ctx.scale(-1, 1);
    if (e.type === "midboss") {
      const f = Math.floor(e.t * 0.14) % 8;
      ctx.shadowBlur = 16; ctx.shadowColor = "#ffe29a";
      ctx.drawImage(SPRITES.fairies, f * 32, 208, 32, 48, -30, -45, 60, 90);
    } else if (e.type === "big") {
      const f = Math.floor(e.t * 0.14) % 8;
      ctx.drawImage(SPRITES.fairies, f * 32, 208, 32, 48, -22, -33, 44, 66);
    } else {
      const moving = Math.abs(e.vx) > 0.4;
      const f = (moving ? 4 : 0) + (Math.floor(e.t * 0.18) % 4);
      const sy = e.type === "v" ? 32 : 0;
      ctx.drawImage(SPRITES.fairies, f * 32, sy, 32, 32, -20, -20, 40, 40);
    }
  } else {
    ctx.fillStyle = "#ff8fbd"; ctx.beginPath(); ctx.arc(0, 0, e.r * 0.72, 0, Math.PI * 2); ctx.fill();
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

function drawPlayer() {
  if (!p) return;
  const hero = PLAYABLE[state.player] || PLAYABLE.reimu;
  const focus = isFocusActive();

  const orbs = getOptionPositions();
  for (let i = 0; i < orbs.length; i++) {
    const o = orbs[i];
    ctx.save(); ctx.translate(o.x, o.y); ctx.rotate(state.frame * 0.09 * (i % 2 === 0 ? 1 : -1));
    if (cleanSheet && hero.id === "reimu") {
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(cleanSheet, 80, 144, 16, 16, -9, -9, 18, 18);
    } else if (hero.id === "marisa" && isImgReady(SPRITES.marisa)) {
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(SPRITES.marisa, 0, 96, 32, 32, -11, -11, 22, 22);
    } else {
      ctx.shadowBlur = 10; ctx.shadowColor = hero.orbColor;
      ctx.fillStyle = hero.orbColor; ctx.beginPath(); ctx.arc(0, 0, 7, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(0, 0, 3.2, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  if (p.deathWindow > 0) {
    ctx.save(); ctx.strokeStyle = "#ff4d6d"; ctx.lineWidth = 2.8;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.deathWindow * 3.8, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }

  if (p.inv <= 0 || Math.floor(p.inv / 5) % 2 !== 0) {
    const l = keys.has("a") || keys.has("arrowleft"), r = keys.has("d") || keys.has("arrowright");
    const row = l && !r ? 1 : r && !l ? 2 : 0;
    const animRate = focus ? 0.13 : 0.2;
    ctx.save(); ctx.imageSmoothingEnabled = false;
    if (hero.id === "marisa" && isImgReady(SPRITES.marisa)) {
      ctx.translate(p.x, p.y); if (row === 2) ctx.scale(-1, 1);
      const f = Math.floor(state.frame * animRate) % (row === 0 ? 4 : 8);
      ctx.drawImage(SPRITES.marisa, f * 32, row === 0 ? 0 : 48, 32, 48, -24, -36, 48, 72);
    } else if (hero.id === "cirno" && isImgReady(SPRITES.cirno)) {
      ctx.translate(p.x, p.y); if (row === 2) ctx.scale(-1, 1);
      if (row === 0) {
        const idleX = [80, 128, 176][Math.floor(state.frame * 0.14) % 3];
        ctx.drawImage(SPRITES.cirno, idleX, 0, 48, 64, -27, -36, 54, 72);
      } else {
        const [sx, sw] = Math.floor(state.frame * 0.16) % 2 === 0 ? [0, 36] : [38, 42];
        ctx.drawImage(SPRITES.cirno, sx, 0, sw, 64, -sw * 0.62, -36, sw * 1.24, 72);
      }
    } else if (hero.id === "yuyuko" && isImgReady(SPRITES.yuyuko)) {
      ctx.translate(p.x, p.y); if (row === 2) ctx.scale(-1, 1);
      const f = Math.floor(state.frame * 0.14) % 3;
      ctx.drawImage(SPRITES.yuyuko, f * 48, row === 0 ? 0 : 80, 48, 80, -24, -40, 48, 80);
    } else if (cleanSheet) {
      const f = Math.floor(state.frame * animRate) % 8;
      ctx.drawImage(cleanSheet, f * 32, row * 48, 32, 48, p.x - 24, p.y - 36, 48, 72);
    } else {
      ctx.fillStyle = hero.color; ctx.beginPath(); ctx.arc(p.x, p.y, 12, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  // 判定点（支持 仅低速 / 常驻 / 高对比度 三种模式）
  const showHb = stgSettings.hitboxMode !== "focus" || focus || pointer.active;
  if (showHb) {
    const hiContrast = stgSettings.hitboxMode === "contrast";
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(state.frame * 0.06);
    ctx.strokeStyle = hiContrast ? "#ff2255" : hero.color;
    ctx.shadowBlur = hiContrast ? 16 : 12; ctx.shadowColor = hiContrast ? "#ff2255" : hero.color;
    ctx.lineWidth = hiContrast ? 2.2 : 1.6;
    ctx.setLineDash([4, 3]);
    ctx.beginPath(); ctx.arc(0, 0, p.r + 8, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = "#ff2e55"; ctx.lineWidth = hiContrast ? 2.6 : 1.8;
    ctx.beginPath(); ctx.arc(0, 0, p.r + 2.2, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath(); ctx.arc(0, 0, p.r, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
}

function drawLaevateinn() {
  if (!laevateinn) return;
  const lv = laevateinn;
  const active = lv.t >= lv.chargeFrames && lv.t <= lv.chargeFrames + lv.sweepFrames;
  ctx.save(); ctx.globalCompositeOperation = "lighter";
  ctx.translate(lv.x, lv.y); ctx.rotate(lv.angle);
  if (!active && lv.t < lv.chargeFrames) {
    const a = 0.25 + (lv.t / lv.chargeFrames) * 0.55;
    ctx.strokeStyle = `rgba(255,220,130,${a})`; ctx.lineWidth = 2;
    ctx.setLineDash([12, 8]); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(lv.len, 0); ctx.stroke();
  } else {
    const fade = lv.t > lv.chargeFrames + lv.sweepFrames ? Math.max(0, 1 - (lv.t - lv.chargeFrames - lv.sweepFrames) / 18) : 1;
    ctx.globalAlpha = fade;
    const g = ctx.createLinearGradient(0, -24, 0, 24);
    g.addColorStop(0, "rgba(255,60,30,0)"); g.addColorStop(0.28, "rgba(255,100,40,0.88)");
    g.addColorStop(0.5, "#ffffff"); g.addColorStop(0.72, "rgba(255,100,40,0.88)"); g.addColorStop(1, "rgba(255,60,30,0)");
    ctx.fillStyle = g; ctx.fillRect(16, -24, lv.len, 48);
    ctx.fillStyle = "#fff9e0"; ctx.fillRect(16, -6, lv.len, 12);
  }
  ctx.restore();
}

function drawLaser(l) {
  const active = l.t >= 24 && l.t < l.duration - 12;
  const halfW = l.t < 24 ? 1.5 : 6.2;
  const alpha = l.t < 24 ? 0.45 : l.t >= l.duration - 12 ? Math.max(0, (l.duration - l.t) / 12) : 1;
  ctx.save(); ctx.globalCompositeOperation = "lighter";
  ctx.translate(l.x, l.y); ctx.rotate(l.a); ctx.globalAlpha = alpha;
  const grad = ctx.createLinearGradient(0, 0, 760, 0);
  grad.addColorStop(0, "#fff"); grad.addColorStop(0.15, active ? "#ff5b8d" : "#ffd0e4"); grad.addColorStop(1, "#ff5b8d00");
  ctx.fillStyle = grad; ctx.fillRect(0, -halfW, 760, halfW * 2);
  if (active) { ctx.fillStyle = "#fff"; ctx.fillRect(0, -1.8, 760, 3.6); }
  ctx.restore();
}

function drawMasterSpark() {
  const ratio = state.sparkTimer > 76 ? Math.min(1, (92 - state.sparkTimer) / 10) : Math.min(1, state.sparkTimer / 20);
  const halfW = 122 * Math.max(0.15, ratio);
  ctx.save(); ctx.globalCompositeOperation = "lighter";
  const g = ctx.createLinearGradient(p.x - halfW, 0, p.x + halfW, 0);
  g.addColorStop(0, "rgba(255,80,180,0)"); g.addColorStop(0.22, "rgba(110,210,255,0.75)");
  g.addColorStop(0.5, "rgba(255,255,255,0.98)"); g.addColorStop(0.78, "rgba(255,220,100,0.75)"); g.addColorStop(1, "rgba(255,80,180,0)");
  ctx.fillStyle = g; ctx.fillRect(p.x - halfW, 0, halfW * 2, p.y);
  ctx.restore();
}

function drawStageTitle() {
  const stSpec = getStageSpec();
  const a = Math.min(1, state.stageTitleTimer / 0.7, (3.8 - state.stageTitleTimer) / 0.55);
  if (a <= 0) return;
  ctx.save(); ctx.globalAlpha = a;
  const grad = ctx.createLinearGradient(0, 260, W, 260);
  grad.addColorStop(0, "rgba(10,6,18,0)"); grad.addColorStop(0.2, "rgba(10,6,18,0.76)");
  grad.addColorStop(0.8, "rgba(10,6,18,0.76)"); grad.addColorStop(1, "rgba(10,6,18,0)");
  ctx.fillStyle = grad; ctx.fillRect(0, 260, W, 108);
  ctx.textAlign = "center";
  ctx.fillStyle = stSpec.themeColor; ctx.font = "700 15px 'ZihunYoung','JetBrains Mono',monospace";
  ctx.fillText(`${stSpec.code} · ${stSpec.en}`, W / 2, 290);
  ctx.fillStyle = "#ffffff"; ctx.font = "700 32px 'ZihunYoungInline','ZihunBaige','ShimbashiGothic','Noto Serif SC',serif";
  ctx.shadowBlur = 16; ctx.shadowColor = stSpec.themeColor;
  ctx.fillText(stSpec.name, W / 2, 328);
  ctx.shadowBlur = 0; ctx.fillStyle = "#d9cde4"; ctx.font = "400 12px 'ShimbashiKana','Noto Sans SC',sans-serif";
  ctx.fillText(stSpec.subtitle, W / 2, 352);
  ctx.restore();
}

function drawBossCutin() {
  const ci = state.bossCutin;
  if (!ci) return;
  const faceMap = { cirno: SPRITES.cirnoFace, yuyuko: SPRITES.yuyukoFace, flandre: SPRITES.flandreFace };
  const faceImg = faceMap[ci.bossId] || SPRITES.flandreFace;
  const p0 = 1 - ci.timer / ci.max;
  const alpha = Math.min(1, ci.timer / 0.3, p0 / 0.14);
  ctx.save(); ctx.globalAlpha = Math.max(0, alpha);

  ctx.save(); ctx.translate(W / 2, 250); ctx.rotate(-0.055);
  ctx.fillStyle = "rgba(18, 6, 20, 0.80)"; ctx.fillRect(-W, -50, W * 2, 100);
  ctx.strokeStyle = "#ffe29a"; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(-W, -50); ctx.lineTo(W, -50); ctx.moveTo(-W, 50); ctx.lineTo(W, 50); ctx.stroke();
  ctx.restore();

  if (isImgReady(faceImg)) {
    const ease = Math.min(1, p0 * 4.2);
    const drawH = 250;
    const drawW = (faceImg.naturalWidth / faceImg.naturalHeight) * drawH;
    ctx.save();
    ctx.shadowBlur = 22; ctx.shadowColor = "#ff476e";
    ctx.drawImage(faceImg, W - drawW - 18 + (1 - ease) * 160, 118 + p0 * 18, drawW, drawH);
    ctx.restore();
  }
  ctx.textAlign = "left";
  ctx.fillStyle = "#ffe29a"; ctx.font = "700 14px 'ZihunYoung','JetBrains Mono',monospace";
  ctx.fillText("SPELL CARD DECLARATION", 32, 240);
  ctx.fillStyle = "#ffffff"; ctx.font = "700 27px 'ZihunYoungInline','ZihunBaige','ShimbashiGothic','Noto Serif SC',serif";
  ctx.shadowBlur = 16; ctx.shadowColor = "#ff476e";
  ctx.fillText(ci.text, 32, 274);
  ctx.restore();
}

function drawPlayerCutin() {
  const ci = state.playerCutin;
  if (!ci) return;
  const hero = PLAYABLE[ci.heroId] || PLAYABLE.reimu;
  const faceMap = { reimu: SPRITES.reimuFace, marisa: SPRITES.marisaFace, cirno: SPRITES.cirnoFace, yuyuko: SPRITES.yuyukoFace };
  const faceImg = faceMap[ci.heroId];
  const p0 = 1 - ci.timer / ci.max;
  const alpha = Math.min(1, ci.timer / 0.28, p0 / 0.14);
  ctx.save(); ctx.globalAlpha = Math.max(0, alpha);

  ctx.save(); ctx.translate(W / 2, 574); ctx.rotate(0.055);
  ctx.fillStyle = "rgba(14, 8, 24, 0.80)"; ctx.fillRect(-W, -50, W * 2, 100);
  ctx.strokeStyle = hero.color; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(-W, -50); ctx.lineTo(W, -50); ctx.moveTo(-W, 50); ctx.lineTo(W, 50); ctx.stroke();
  ctx.restore();

  if (isImgReady(faceImg)) {
    const ease = Math.min(1, p0 * 4.2);
    const drawH = 250;
    const drawW = (faceImg.naturalWidth / faceImg.naturalHeight) * drawH;
    ctx.save();
    ctx.shadowBlur = 22; ctx.shadowColor = hero.color;
    ctx.drawImage(faceImg, 22 - (1 - ease) * 150, 440 - p0 * 18, drawW, drawH);
    ctx.restore();
  }
  ctx.textAlign = "right";
  ctx.fillStyle = hero.color; ctx.font = "700 14px 'ZihunYoung','JetBrains Mono',monospace";
  ctx.fillText("SPELL CARD ACTIVATED", W - 32, 568);
  ctx.fillStyle = "#ffffff"; ctx.font = "700 27px 'ZihunYoungInline','ZihunBaige','ShimbashiGothic','Noto Serif SC',serif";
  ctx.shadowBlur = 16; ctx.shadowColor = hero.color;
  ctx.fillText(ci.text, W - 32, 602);
  ctx.restore();
}

function draw() {
  ctx.setTransform(canvasDpr, 0, 0, canvasDpr, 0, 0);
  ctx.clearRect(0, 0, W, H);
  ctx.save();
  if (stgSettings.screenShake && state.shakeTimer > 0) {
    const mag = state.shakeTimer * 0.42;
    ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
  }

  const hero = PLAYABLE[state.player] || PLAYABLE.reimu;
  const bgStage = (activeScreen === "title" || activeScreen === "music") ? 3 : state.stageId;
  STAGES_FX.drawStageBG(ctx, W, H, bgStage, state, hero, SPRITES, isImgReady, drawMagicCircle, stgSettings);

  if (state.running || state.paused) {
    // 回收线 PoC
    if (stgSettings.pocLine && (isFocusActive() || (p && p.y <= hero.pocY + 60) || state.time <= 3)) {
      ctx.save(); ctx.strokeStyle = "rgba(255,226,154,0.28)"; ctx.setLineDash([6, 6]);
      ctx.beginPath(); ctx.moveTo(20, hero.pocY); ctx.lineTo(W - 20, hero.pocY); ctx.stroke();
      ctx.fillStyle = "rgba(255,226,154,0.56)"; ctx.font = "600 10px 'JetBrains Mono',sans-serif";
      ctx.textAlign = "right"; ctx.fillText("ITEM GET BORDER", W - 24, hero.pocY - 5);
      ctx.restore();
    }

    // 冲击波
    ctx.save(); ctx.globalCompositeOperation = "lighter";
    for (const sw of shockwaves) {
      const a = Math.max(0, sw.life / sw.maxLife);
      ctx.globalAlpha = a * 0.78; ctx.strokeStyle = sw.color; ctx.lineWidth = sw.lineW * a + 0.8;
      ctx.beginPath(); ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.restore();

    if (state.sparkTimer > 0) drawMasterSpark();
    if (bombVisual > 0) {
      const r = bombVisual * 18;
      ctx.save(); ctx.globalAlpha = Math.max(0, 1 - bombVisual / 48) * 0.6;
      ctx.strokeStyle = hero.color; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
      bombVisual++; if (bombVisual > 48) bombVisual = 0;
    }

    if (boss) STAGES_FX.drawBossEntity(ctx, boss, state, SPRITES, isImgReady, drawMagicCircle);
    for (const it of items) drawItem(it);

    // 消弹星屑
    if (cancelStars.length) {
      ctx.save(); ctx.globalCompositeOperation = "lighter";
      for (const st of cancelStars) {
        ctx.globalAlpha = Math.min(1, st.life / 14) * 0.9;
        ctx.fillStyle = st.color;
        ctx.save(); ctx.translate(st.x, st.y); ctx.rotate(state.frame * 0.14);
        ctx.fillRect(-4, -1.2, 8, 2.4); ctx.fillRect(-1.2, -4, 2.4, 8);
        ctx.restore();
      }
      ctx.restore();
    }

    for (const e of enemies) drawEnemy(e);
    for (const l of lasers) drawLaser(l);
    if (laevateinn) drawLaevateinn();
    for (const s of shots) drawShot(s);
    for (const b of bullets) drawBullet(b);
    drawPlayer();

    // 打击火花 + 粒子
    ctx.save(); ctx.globalCompositeOperation = "lighter";
    for (const hs of hitSparks) {
      ctx.globalAlpha = Math.max(0, hs.life / hs.maxLife);
      ctx.strokeStyle = hs.color; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(hs.x, hs.y); ctx.lineTo(hs.x - hs.vx * 2.4, hs.y - hs.vy * 2.4); ctx.stroke();
    }
    for (const q of particles) {
      ctx.globalAlpha = Math.max(0, q.life / 36); ctx.fillStyle = q.color || "#fff";
      ctx.beginPath(); ctx.arc(q.x, q.y, 2.2, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();

    // 飘字
    for (const ft of floatTexts) {
      ctx.save(); ctx.globalAlpha = Math.min(1, ft.life / 18);
      ctx.font = "700 13px 'JetBrains Mono','Noto Sans SC',sans-serif";
      ctx.textAlign = "center"; ctx.fillStyle = ft.color;
      ctx.shadowBlur = 8; ctx.shadowColor = "#000";
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }
    if (state.freezeTimer > 0) {
      ctx.fillStyle = `rgba(200,245,255,${(state.freezeTimer / 32) * 0.22})`;
      ctx.fillRect(0, 0, W, H);
    }
    if (state.stageTitleTimer > 0) drawStageTitle();
    if (state.bossCutin) drawBossCutin();
    if (state.playerCutin) drawPlayerCutin();
  }
  ctx.restore();
}

/* ---------- 固定 60fps 主循环（菜单期间也保持舞台动画鲜活运转！） ---------- */
function updateGameplay(dt) {
  state.time += dt / 60;
  if (state.bannerTimer > 0) state.bannerTimer = Math.max(0, state.bannerTimer - dt / 60);
  if (state.shakeTimer > 0) state.shakeTimer = Math.max(0, state.shakeTimer - dt);
  if (state.stageTitleTimer > 0) state.stageTitleTimer = Math.max(0, state.stageTitleTimer - dt / 60);
  if (state.bossWarningTimer > 0) state.bossWarningTimer = Math.max(0, state.bossWarningTimer - dt / 60);
  if (state.playerCutin) { state.playerCutin.timer -= dt / 60; if (state.playerCutin.timer <= 0) state.playerCutin = null; }
  if (state.bossCutin) { state.bossCutin.timer -= dt / 60; if (state.bossCutin.timer <= 0) state.bossCutin = null; }

  const wantSpellBg = (boss && boss.currentSpec && boss.currentSpec.type === "spell") ? 1 : 0;
  state.spellBgAlpha += (wantSpellBg - state.spellBgAlpha) * 0.045 * dt;

  // 对话期间暂停弹幕推进，保留背景漂浮与 Boss 进场滑行
  if (state.inDialogue) {
    if (boss) {
      boss.x += (boss.targetX - boss.x) * 0.06 * dt;
      boss.y += (boss.targetY - boss.y) * 0.06 * dt;
    }
    syncUI();
    return;
  }

  if (p.deathWindow > 0) {
    p.deathWindow -= dt;
    if (p.deathWindow <= 0) { p.deathWindow = 0; loseLife(); if (!state.running) return; }
  }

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
      state.shakeTimer = 14; snd("slash", 0.42);
    }
  }

  if (state.sparkTimer > 0) {
    state.sparkTimer -= dt;
    state.shakeTimer = Math.max(state.shakeTimer, 6);
    const beamHalfW = 112;
    bullets = bullets.filter((b) => {
      if (b.y < p.y && Math.abs(b.x - p.x) < beamHalfW) {
        if (Math.random() < 0.35) cancelStars.push({ x: b.x, y: b.y, vx: (Math.random() - 0.5) * 2.4, vy: -1, life: 48, color: "#ffe07d" });
        addScore(20); return false;
      }
      return true;
    });
    for (const e of enemies) {
      if (e.y < p.y && Math.abs(e.x - p.x) < beamHalfW + e.r) {
        e.hp -= 4.4 * dt; e.hitFlash = 3;
        if (e.hp <= 0) onEnemyKilled(e);
      }
    }
    if (boss && boss.phaseIdx >= 0 && Math.abs(boss.x - p.x) < beamHalfW + 34) {
      boss.hp = Math.max(1, boss.hp - 3.2 * dt); boss.hitFlash = 3;
      if (state.frame % 3 === 0) spawnHitSparks(boss.x + (Math.random() - 0.5) * 28, boss.y + 10, "#ffe07d", 3);
      addScore(10);
    }
  }

  control(dt);
  playerShoot(dt);
  if (state.mode === "campaign" || state.mode === "stage") updateStage(dt);
  if (state.mode === "free") updateFree();
  if (boss) updateBoss(dt);
  updateObjects(dt);
  collisions();
  for (const q of particles) { q.x += q.vx * dt; q.y += q.vy * dt; q.life -= dt; }
  particles = particles.filter((q) => q.life > 0);
  syncUI();
}

function fmt(n) { return String(Math.max(0, Math.floor(n))).padStart(8, "0"); }
let lastLivesKey = "", lastBombsKey = "";

function syncUI() {
  const setTxt = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
  const scoreStr = fmt(state.score);
  const grazeStr = String(state.grazes).padStart(3, "0");
  setTxt("score", scoreStr);
  setTxt("sideScore", scoreStr);
  setTxt("hi", fmt(hi));
  setTxt("hudPower", state.power >= 4 ? "MAX" : state.power.toFixed(2));
  setTxt("graze", "GRZ " + grazeStr);
  setTxt("sideGraze", grazeStr);
  setTxt("powerText", state.power >= 4 ? "MAX (4.00)" : `${state.power.toFixed(2)} / 4.00`);
  const pb = document.querySelector("#powerBar i");
  if (pb) pb.style.width = `${(state.power / 4) * 100}%`;
  setTxt("ptValText", String(Math.round((400 + state.grazes * 5) * getDiff().scoreMul)));

  const maxSlots = Math.max(stgSettings.startLives, state.lives);
  const lKey = `${state.lives}/${maxSlots}`;
  if (lKey !== lastLivesKey) {
    lastLivesKey = lKey;
    const html = gameIcon("heart").repeat(Math.max(0, state.lives)) + gameIcon("heart-empty").repeat(Math.max(0, maxSlots - state.lives));
    const ml = document.getElementById("lives"), sl = document.getElementById("sideLives");
    if (ml) ml.innerHTML = html;
    if (sl) sl.innerHTML = html;
  }
  const bKey = String(state.bombs);
  if (bKey !== lastBombsKey) {
    lastBombsKey = bKey;
    const html = state.bombs > 0 ? gameIcon("spell-star").repeat(state.bombs) : "—";
    const mb = document.getElementById("bombs"), sb = document.getElementById("sideBombs");
    if (mb) mb.innerHTML = html;
    if (sb) sb.innerHTML = html;
  }

  const stSpec = getStageSpec();
  setTxt("stageCodeText", state.mode === "free" ? "SURVIVAL" : stSpec.code);
  setTxt("stageNameText", state.mode === "free" ? "自由耐久" : stSpec.name.split(" · ")[0]);
  const secLabel = state.mode === "free" ? `生存 ${Math.min(90, Math.floor(state.time))}s / 90s` : (stage ? stage.sectionName : "待机");
  const secProg = state.mode === "free" ? Math.min(100, (state.time / 90) * 100) : (stage ? stage.progress : 0);
  setTxt("stageSectionText", secLabel);
  const spBar = document.querySelector("#stageProgBar i");
  if (spBar) spBar.style.width = `${Math.max(0, Math.min(100, secProg))}%`;

  setTxt("timeText", `${String(Math.floor(state.time / 60)).padStart(2, "0")}:${String(Math.floor(state.time % 60)).padStart(2, "0")}`);
  setTxt("phaseText", boss && boss.phaseIdx >= 0 ? `${boss.phaseIdx + 1} / ${boss.phases.length}` : "—");
  setTxt("captureText", String(state.captures));

  // 顶部 Boss / 中 Boss 血条与底部追踪标
  const marker = document.getElementById("bossMarker");
  const bonusTag = document.getElementById("spellBonusTag");
  const starsEl = document.getElementById("bossSpStars");
  const bossBarI = document.querySelector("#bossBar i");
  const midboss = (!boss && enemies) ? enemies.find((e) => e.type === "midboss") : null;

  if (boss && (state.running || state.paused)) {
    if (bossBarI) bossBarI.style.width = `${Math.max(0, (boss.hp / boss.max) * 100)}%`;
    const isSpell = boss.currentSpec && boss.currentSpec.type === "spell";
    const remPhases = Math.max(0, boss.phases.length - Math.max(0, boss.phaseIdx) - 1);
    if (starsEl) starsEl.textContent = boss.onlySpellId ? "PRACTICE" : ("★".repeat(remPhases) || "FINAL");
    setTxt("bossName", boss.currentSpec ? boss.currentSpec.name : boss.bossName);
    const timerEl = document.getElementById("spellTimer");
    const remT = Math.max(0, boss.limit - boss.t);
    if (timerEl) {
      timerEl.textContent = boss.phaseIdx < 0 ? "READY" : remT.toFixed(1);
      timerEl.style.color = (boss.phaseIdx >= 0 && remT <= 5) ? "#ff5b7f" : "#ffe29a";
    }
    if (bonusTag) {
      const capPts = Math.round((22000 + state.stageId * 8000) * getDiff().scoreMul);
      bonusTag.textContent = !isSpell ? "" : (boss.spellFailed ? "SPELL BONUS FAILED" : `SPELL BONUS +${capPts}`);
      bonusTag.style.color = boss.spellFailed ? "#a89fb2" : "#ffe29a";
    }
    if (marker) { marker.style.display = "block"; marker.style.left = `${Math.max(8, Math.min(92, (boss.x / W) * 100))}%`; }
  } else if (midboss && (state.running || state.paused)) {
    if (bossBarI) bossBarI.style.width = `${Math.max(0, (midboss.hp / midboss.max) * 100)}%`;
    if (starsEl) starsEl.textContent = "MIDBOSS";
    setTxt("bossName", stSpec.midbossName);
    const timerEl = document.getElementById("spellTimer");
    const remT = Math.max(0, (midboss.limitFrames - midboss.t) / 60);
    if (timerEl) { timerEl.textContent = remT.toFixed(1); timerEl.style.color = remT <= 4 ? "#ff5b7f" : "#ffe29a"; }
    if (bonusTag) { bonusTag.textContent = "BREAK REWARD: BOMB +1"; bonusTag.style.color = "#ffe29a"; }
    if (marker) { marker.style.display = "block"; marker.style.left = `${Math.max(8, Math.min(92, (midboss.x / W) * 100))}%`; }
  } else {
    if (bossBarI) bossBarI.style.width = "0";
    if (starsEl) starsEl.textContent = "";
    setTxt("bossName", ""); setTxt("spellTimer", "");
    if (bonusTag) bonusTag.textContent = "";
    if (marker) marker.style.display = "none";
  }
}

function mainLoop(ts) {
  if (!lastTs) lastTs = ts;
  const delta = Math.min(100, ts - lastTs);
  lastTs = ts;

  // FPS 统计
  fpsFrames++; fpsTimer += delta;
  if (fpsTimer >= 400) {
    fpsValue = (fpsFrames * 1000) / fpsTimer;
    fpsFrames = 0; fpsTimer = 0;
    const fEl = document.getElementById("fpsPill");
    if (fEl && stgSettings.showFps) fEl.textContent = `${fpsValue.toFixed(1)} FPS`;
  }

  const STEP = 1000 / 60;
  acc += delta;
  while (acc >= STEP) {
    state.frame++;
    if (state.running) updateGameplay(1);
    acc -= STEP;
  }
  draw();
  requestAnimationFrame(mainLoop);
}

/* ---------- 启动初始化 ---------- */
applyHeroSelection(selectedPlayer, false);
applyDifficultySelection(selectedDiff);
syncOptionsUI();
syncTitleSelection();
initPlayEntities(false);
showScreen("title");
requestAnimationFrame(mainLoop);
