"use strict";

/* ============================================================
 * 幻想乡 · 弹幕演舞 — 核心数据、关卡定义、符卡图鉴、设置与存档
 * ============================================================ */
window.STG_DATA = (() => {
  const PLAYABLE = {
    reimu: {
      id: "reimu",
      name: "博丽灵梦",
      en: "REIMU HAKUREI",
      title: "乐园的巫女",
      seal: "博丽",
      avatar: "./img/reimu-avatar.webp",
      portrait: "./th_res/sprites/reimu_face.png",
      color: "#ff7fa8",
      orbColor: "#ff5c7c",
      speed: 4.85,
      focusSpeed: 2.05,
      magnetBonus: 0,
      pocY: 230,
      stats: { spd: 72, pwr: 78, rng: 90 },
      shotType: "诱导灵札 · 均衡追踪",
      spellName: "灵符「梦想封印」",
      desc: "阴阳玉发射自动追踪诱导弹，道中清杂轻松，Bomb 释放六色梦想封印光玉全屏轰击。",
    },
    marisa: {
      id: "marisa",
      name: "雾雨魔理沙",
      en: "MARISA KIRISAME",
      title: "普通的魔法使",
      seal: "雾雨",
      avatar: "./img/marisa-avatar.webp",
      portrait: "./th_res/sprites/marisa_face.png",
      color: "#ffe07d",
      orbColor: "#ffd06b",
      speed: 5.55,
      focusSpeed: 2.45,
      magnetBonus: 8,
      pocY: 225,
      stats: { spd: 96, pwr: 96, rng: 68 },
      shotType: "贯通星炮 · 极速爆发",
      spellName: "恋符「Master Spark」",
      desc: "全角色最高移速与单体输出，八卦炉发射贯通星光束，Bomb 倾泻彩虹极限魔炮。",
    },
    cirno: {
      id: "cirno",
      name: "琪露诺",
      en: "CIRNO",
      title: "湖上的冰精",
      seal: "氷精",
      avatar: "./img/cirno-avatar.webp",
      portrait: "./th_res/sprites/cirno_face.png",
      color: "#8deaff",
      orbColor: "#74dfff",
      speed: 5.05,
      focusSpeed: 2.18,
      magnetBonus: 18,
      pocY: 230,
      stats: { spd: 82, pwr: 74, rng: 95 },
      shotType: "冰锥扇面 · 广域压制",
      spellName: "冰符「Perfect Freeze」",
      desc: "七向冰锥覆盖宽广，Bomb 将满屏弹幕急冻成白冰后粉碎化星，防守反击极强。",
    },
    yuyuko: {
      id: "yuyuko",
      name: "西行寺幽幽子",
      en: "YUYUKO SAIGYOUJI",
      title: "幽冥楼阁的亡灵少女",
      seal: "幽冥",
      avatar: "./img/yuyuko-avatar.webp",
      portrait: "./th_res/sprites/yuyuko_face.png",
      color: "#d9a2ff",
      orbColor: "#e8b4ff",
      speed: 4.55,
      focusSpeed: 1.92,
      magnetBonus: 82,
      pocY: 288,
      stats: { spd: 64, pwr: 84, rng: 92 },
      shotType: "返魂幽蝶 · 超低吸点线",
      spellName: "死符「华胥的永眠」",
      desc: "超大吸点磁力与更低道具回收线，幽蝶自动绕敌，Bomb 展开返魂蝶巨扇消弹化分。",
    },
  };

  const DIFFICULTY = {
    easy:    { id: "easy",    label: "EASY",    cn: "入门", bulletMul: 0.70, speedMul: 0.80, cdMul: 1.26, hpMul: 0.84, scoreMul: 0.75 },
    normal:  { id: "normal",  label: "NORMAL",  cn: "标准", bulletMul: 1.00, speedMul: 1.00, cdMul: 1.00, hpMul: 1.00, scoreMul: 1.00 },
    hard:    { id: "hard",    label: "HARD",    cn: "困难", bulletMul: 1.22, speedMul: 1.12, cdMul: 0.86, hpMul: 1.14, scoreMul: 1.30 },
    lunatic: { id: "lunatic", label: "LUNATIC", cn: "疯狂", bulletMul: 1.42, speedMul: 1.22, cdMul: 0.74, hpMul: 1.26, scoreMul: 1.65 },
  };

  /* ---------- 8 张命名符卡图鉴（全 3 位 Boss） ---------- */
  const SPELL_CATALOG = [
    {
      id: "cirno_1", stageId: 1, bossId: "cirno", bossName: "琪露诺",
      name: "冰符「Icicle Fall」", sub: "ICICLE FALL",
      hp: 820, limit: 28, color: "#8deaff",
    },
    {
      id: "cirno_2", stageId: 1, bossId: "cirno", bossName: "琪露诺",
      name: "冻符「Perfect Freeze」", sub: "PERFECT FREEZE",
      hp: 960, limit: 32, color: "#c2f6ff",
    },
    {
      id: "yuyuko_1", stageId: 2, bossId: "yuyuko", bossName: "西行寺幽幽子",
      name: "冥符「黄泉平坂行路」", sub: "ROAD TO YOMOTSU",
      hp: 960, limit: 32, color: "#d9a2ff",
    },
    {
      id: "yuyuko_2", stageId: 2, bossId: "yuyuko", bossName: "西行寺幽幽子",
      name: "樱符「完全墨染的樱花」", sub: "PERFECT INK-BLACK CHERRY BLOSSOM",
      hp: 1180, limit: 38, color: "#ff9ed2",
    },
    {
      id: "flandre_1", stageId: 3, bossId: "flandre", bossName: "芙兰朵露·斯卡雷特",
      name: "禁忌「Cranberry Trap」", sub: "CRANBERRY TRAP",
      hp: 1020, limit: 30, color: "#ff5c8a",
    },
    {
      id: "flandre_2", stageId: 3, bossId: "flandre", bossName: "芙兰朵露·斯卡雷特",
      name: "禁忌「Laevateinn」", sub: "LAEVATEINN",
      hp: 1180, limit: 34, color: "#ff8c42",
    },
    {
      id: "flandre_3", stageId: 3, bossId: "flandre", bossName: "芙兰朵露·斯卡雷特",
      name: "禁忌「Four of a Kind」", sub: "FOUR OF A KIND",
      hp: 1320, limit: 38, color: "#ff477e",
    },
    {
      id: "flandre_4", stageId: 3, bossId: "flandre", bossName: "芙兰朵露·斯卡雷特",
      name: "秘弹「之后就一个人都没有了吗？」", sub: "AND THEN WILL THERE BE NONE?",
      hp: 1520, limit: 46, color: "#ffe29a",
    },
  ];

  const SPELL_MAP = Object.fromEntries(SPELL_CATALOG.map((s) => [s.id, s]));

  /* ---------- 3 个完整关卡定义（雾之湖 / 白玉楼 / 红魔馆） ---------- */
  const STAGES = [
    {
      id: 1,
      code: "STAGE 1",
      name: "雾之湖 · 冰晶之夜",
      en: "MISTY LAKE — FROZEN CRESCENT",
      subtitle: "月映寒湖，湖面冻雾凝结成刃",
      themeColor: "#8deaff",
      stageBgm: "stage",
      bossBgm: "stage",
      midbossName: "冰精守卫 · 大妖精",
      bossId: "cirno",
      bossName: "琪露诺",
      bossTitle: "湖上的冰精",
      bossPortrait: "./th_res/sprites/cirno_face.png",
      phases: [
        { type: "nonspell", pattern: "cirno_ns1", name: "琪露诺", hp: 620, limit: 22 },
        { type: "spell", spellId: "cirno_1" },
        { type: "nonspell", pattern: "cirno_ns2", name: "琪露诺", hp: 700, limit: 24 },
        { type: "spell", spellId: "cirno_2" },
      ],
      dialogue: {
        reimu: [
          { side: "right", speaker: "琪露诺", text: "站住！大晚上路过雾之湖的家伙，全都要被咱冻成冰棍！" },
          { side: "left",  speaker: "博丽灵梦", text: "哈？这大冷天的，你挡在路中间才是真的碍事吧。" },
          { side: "right", speaker: "琪露诺", text: "哼哼，老娘可是幻想乡最强！接招吧——完美冻结！" },
        ],
        marisa: [
          { side: "right", speaker: "琪露诺", text: "黑白魔法使！今晚雾之湖归咱管，留下过路费！" },
          { side: "left",  speaker: "雾雨魔理沙", text: "哟，这不是⑨吗？正好拿你热热身，一炮轰融化了事 DA☆ZE！" },
          { side: "right", speaker: "琪露诺", text: "谁是⑨啊！让你尝尝冻结一切的冰柱弹幕！" },
        ],
        cirno: [
          { side: "right", speaker: "琪露诺", text: "咦？雾里怎么冒出另一个咱？冒牌货别抢最强宝座！" },
          { side: "left",  speaker: "琪露诺", text: "胡说！咱才是真货！谁冻得更硬谁说了算！" },
          { side: "right", speaker: "琪露诺", text: "好啊，那就来一场最强对决，把整片湖都冻穿！" },
        ],
        yuyuko: [
          { side: "right", speaker: "琪露诺", text: "那边的亡灵小姐！就算你是幽灵，咱也能把你冻住！" },
          { side: "left",  speaker: "西行寺幽幽子", text: "哎呀，刨冰味的冰精吗？正好赏樱前吃点甜品呢~" },
          { side: "right", speaker: "琪露诺", text: "才不是刨冰！看咱用冰锥把你赶回冥界去！" },
        ],
      },
    },
    {
      id: 2,
      code: "STAGE 2",
      name: "白玉楼 · 墨染夜樱",
      en: "HAKUGYOKUROU — BORDER OF PETALS",
      subtitle: "幽冥石阶尽头，西行妖的花瓣静静飘落",
      themeColor: "#d9a2ff",
      stageBgm: "stage",
      bossBgm: "boss",
      midbossName: "幽冥侍魂 · 白玉门卫",
      bossId: "yuyuko",
      bossName: "西行寺幽幽子",
      bossTitle: "幽冥楼阁的亡灵少女",
      bossPortrait: "./th_res/sprites/yuyuko_face.png",
      phases: [
        { type: "nonspell", pattern: "yuyuko_ns1", name: "西行寺幽幽子", hp: 780, limit: 24 },
        { type: "spell", spellId: "yuyuko_1" },
        { type: "nonspell", pattern: "yuyuko_ns2", name: "西行寺幽幽子", hp: 860, limit: 26 },
        { type: "spell", spellId: "yuyuko_2" },
      ],
      dialogue: {
        reimu: [
          { side: "right", speaker: "西行寺幽幽子", text: "呀，博丽的巫女这么晚还爬上白玉楼，是来赏樱的吗？" },
          { side: "left",  speaker: "博丽灵梦", text: "总觉得这片樱花雪里混着红魔馆的异变气息，别装傻了。" },
          { side: "right", speaker: "西行寺幽幽子", text: "既然来了，就在返魂蝶的舞步下好好陪我玩一局吧~" },
        ],
        marisa: [
          { side: "right", speaker: "西行寺幽幽子", text: "带着星光的魔法使，要顺便留下来喝杯幽冥茶吗？" },
          { side: "left",  speaker: "雾雨魔理沙", text: "茶可以等打完再喝，先把你背后那把大扇子借我开开眼！" },
          { side: "right", speaker: "西行寺幽幽子", text: "呵呵，那就让墨染之樱替你照亮回程的路吧。" },
        ],
        cirno: [
          { side: "right", speaker: "西行寺幽幽子", text: "哎呀，从雾之湖飞上来的小冰精，这儿可比湖上冷清多了哦。" },
          { side: "left",  speaker: "琪露诺", text: "哼，幽灵也好樱花也好，看咱一口气全给冻成冰雕！" },
          { side: "right", speaker: "西行寺幽幽子", text: "真有精神呢，小心别迷失在花瓣里了哦。" },
        ],
        yuyuko: [
          { side: "right", speaker: "西行寺幽幽子", text: "镜花水月映出的另一个我吗……连茶点都要分两份呢。" },
          { side: "left",  speaker: "西行寺幽幽子", text: "那可不行，西行妖下的位置只能留给真正的楼阁主人呀。" },
          { side: "right", speaker: "西行寺幽幽子", text: "就用这曲返魂之舞，分个高下吧~" },
        ],
      },
    },
    {
      id: 3,
      code: "FINAL STAGE",
      name: "红魔馆地下室 · 猩红狂宴",
      en: "SCARLET DEVIL BASEMENT — SCARLET REQUIEM",
      subtitle: "血月笼罩哥特回廊，禁忌的七彩之翼苏醒",
      themeColor: "#ff5c8a",
      stageBgm: "stage",
      bossBgm: "boss",
      midbossName: "红魔馆门卫 · 暗黑大妖精",
      bossId: "flandre",
      bossName: "芙兰朵露·斯卡雷特",
      bossTitle: "恶魔之妹",
      bossPortrait: "./th_res/sprites/flandre_face.png",
      phases: [
        { type: "nonspell", pattern: "flandre_ns1", name: "芙兰朵露·斯卡雷特", hp: 840, limit: 24 },
        { type: "spell", spellId: "flandre_1" },
        { type: "spell", spellId: "flandre_2" },
        { type: "spell", spellId: "flandre_3" },
        { type: "spell", spellId: "flandre_4" },
      ],
      dialogue: {
        reimu: [
          { side: "right", speaker: "芙兰朵露", text: "哇！终于有新的玩具自己跑进地下室啦！" },
          { side: "left",  speaker: "博丽灵梦", text: "红魔馆的地下室每次来都没好事……你姐姐没看着你吗？" },
          { side: "right", speaker: "芙兰朵露", text: "别提姐姐啦，快陪芙兰玩弹幕游戏，弄坏了也不算我错哦！" },
        ],
        marisa: [
          { side: "right", speaker: "芙兰朵露", text: "是之前那个爱放炮的魔法使！这次不会一下子碎掉吧？" },
          { side: "left",  speaker: "雾雨魔理沙", text: "别小看人啊！今晚就把你那把大火焰剑轰成烟花 DA☆ZE！" },
          { side: "right", speaker: "芙兰朵露", text: "嘻嘻，那就来试试看能不能从「四重存在」里逃出去！" },
        ],
        cirno: [
          { side: "right", speaker: "芙兰朵露", text: "蓝色的妖精？冰冰凉凉的，捏碎一定很脆吧！" },
          { side: "left",  speaker: "琪露诺", text: "少瞧不起人！管你是吸血鬼还是恶魔，在咱面前全都是冻货！" },
          { side: "right", speaker: "芙兰朵露", text: "好呀好呀，来玩吧——之后就一个人都没有了吗？" },
        ],
        yuyuko: [
          { side: "right", speaker: "芙兰朵露", text: "咦，幽灵不会碎掉吗？那我可以放心使出全力咯！" },
          { side: "left",  speaker: "西行寺幽幽子", text: "真是个精力过剩的妹妹呢，让我用扇风帮你降降温吧~" },
          { side: "right", speaker: "芙兰朵露", text: "才不要降温！莱瓦汀要烧起来啦！" },
        ],
      },
    },
  ];

  const BGM_TRACKS = [
    {
      key: "stage",
      src: "./th_res/bgm/stage_ex.ogg",
      title: "魔法少女達の百年祭",
      sub: "东方红魔乡 · Extra 道中曲",
      note: "轻快却藏着妖异张力的红魔馆夜曲。疾驰的钢琴与弦乐铺开弹幕序幕，适合从雾之湖一路闯进红魔馆回廊。",
    },
    {
      key: "boss",
      src: "./th_res/bgm/boss_flandre.ogg",
      title: "U.N.オーエンは彼女なのか？",
      sub: "东方红魔乡 · 芙兰朵露主题曲",
      note: "狂气与华丽并存的禁忌圆舞曲。骤急的旋律节拍正适合迎战白玉楼与红魔馆深处的终极符卡连战。",
    },
  ];

  /* ---------- 持久化设置 + 自定义键位 + 符卡击破记录 ---------- */
  const SETTINGS_KEY = "gensokyo_stg_settings_v2";
  const SPELL_STATS_KEY = "gensokyo_stg_spell_stats_v2";
  const HI_KEY = "gensokyo_danmaku_hi";

  const DEFAULT_SETTINGS = {
    startLives: 3,       // 1..7
    startBombs: 3,       // 2..5
    autoFire: true,
    skipDialogue: false,
    deathbombFrames: 10, // 0, 10, 16
    hitboxMode: "focus", // "focus" | "always" | "contrast"
    bgDim: 0.78,         // 0.25..1.00
    shotAlpha: 0.72,     // 0.30..1.00
    bulletContrast: true,
    screenShake: true,
    pocLine: true,
    showFps: false,
    bgmVol: 0.70,
    sfxVol: 0.75,
    keys: {
      shoot: "z",
      focus: "shift",
      bomb: "x",
      pause: "escape",
    },
  };

  function cloneDefaults() {
    return { ...DEFAULT_SETTINGS, keys: { ...DEFAULT_SETTINGS.keys } };
  }

  function loadSettings() {
    const s = cloneDefaults();
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      if (!raw) return s;
      const p = JSON.parse(raw);
      if (typeof p.startLives === "number") s.startLives = Math.max(1, Math.min(7, Math.round(p.startLives)));
      if (typeof p.startBombs === "number") s.startBombs = Math.max(2, Math.min(5, Math.round(p.startBombs)));
      if (typeof p.autoFire === "boolean") s.autoFire = p.autoFire;
      if (typeof p.skipDialogue === "boolean") s.skipDialogue = p.skipDialogue;
      if ([0, 10, 16].includes(p.deathbombFrames)) s.deathbombFrames = p.deathbombFrames;
      if (["focus", "always", "contrast"].includes(p.hitboxMode)) s.hitboxMode = p.hitboxMode;
      if (typeof p.bgDim === "number" && !Number.isNaN(p.bgDim)) s.bgDim = Math.max(0.25, Math.min(1, p.bgDim));
      if (typeof p.shotAlpha === "number" && !Number.isNaN(p.shotAlpha)) s.shotAlpha = Math.max(0.3, Math.min(1, p.shotAlpha));
      if (typeof p.bulletContrast === "boolean") s.bulletContrast = p.bulletContrast;
      if (typeof p.screenShake === "boolean") s.screenShake = p.screenShake;
      if (typeof p.pocLine === "boolean") s.pocLine = p.pocLine;
      if (typeof p.showFps === "boolean") s.showFps = p.showFps;
      if (typeof p.bgmVol === "number" && !Number.isNaN(p.bgmVol)) s.bgmVol = Math.max(0, Math.min(1, p.bgmVol));
      if (typeof p.sfxVol === "number" && !Number.isNaN(p.sfxVol)) s.sfxVol = Math.max(0, Math.min(1, p.sfxVol));
      if (p.keys && typeof p.keys === "object") {
        for (const k of ["shoot", "focus", "bomb", "pause"]) {
          if (typeof p.keys[k] === "string" && p.keys[k].length > 0) s.keys[k] = p.keys[k].toLowerCase();
        }
      }
    } catch (_) {}
    return s;
  }

  function saveSettings(s) {
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(s)); } catch (_) {}
  }

  function loadSpellStats() {
    try {
      const raw = localStorage.getItem(SPELL_STATS_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch (_) {
      return {};
    }
  }

  function saveSpellStats(stats) {
    try { localStorage.setItem(SPELL_STATS_KEY, JSON.stringify(stats)); } catch (_) {}
  }

  function recordSpellResult(spellId, captured) {
    if (!spellId) return;
    const stats = loadSpellStats();
    const cur = stats[spellId] || { cap: 0, att: 0 };
    cur.att++;
    if (captured) cur.cap++;
    stats[spellId] = cur;
    saveSpellStats(stats);
    return cur;
  }

  function clearSaveData() {
    try {
      localStorage.removeItem(SPELL_STATS_KEY);
      localStorage.removeItem(HI_KEY);
    } catch (_) {}
  }

  function formatKeyLabel(key) {
    if (!key) return "—";
    const map = {
      " ": "SPACE",
      escape: "ESC",
      shift: "SHIFT",
      control: "CTRL",
      enter: "ENTER",
      arrowup: "↑",
      arrowdown: "↓",
      arrowleft: "←",
      arrowright: "→",
    };
    return map[key.toLowerCase()] || key.toUpperCase();
  }

  return {
    PLAYABLE,
    DIFFICULTY,
    STAGES,
    SPELL_CATALOG,
    SPELL_MAP,
    BGM_TRACKS,
    DEFAULT_SETTINGS,
    HI_KEY,
    cloneDefaults,
    loadSettings,
    saveSettings,
    loadSpellStats,
    recordSpellResult,
    clearSaveData,
    formatKeyLabel,
  };
})();
