"use strict";

/* ============================================================
 * 幻想乡 · 弹幕演舞 — 三大独立舞台背景渲染 + 三位 Boss 弹幕引擎
 * Stage 1: 雾之湖 (琪露诺)
 * Stage 2: 白玉楼 (西行寺幽幽子 + 巨大返魂妖扇)
 * Stage 3: 红魔馆地下室 (芙兰朵露·斯卡雷特)
 * ============================================================ */
window.STG_STAGES = (() => {
  /* ---------- Stage 1: 雾之湖 · 冰晶之夜 ---------- */
  function drawMistyLakeBG(ctx, W, H, state, spellA, hero, drawMagicCircle) {
    const f = state.frame;
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, "#051026");
    sky.addColorStop(0.32, "#0a2042");
    sky.addColorStop(0.68, "#081730");
    sky.addColorStop(1, "#040a18");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    // 极光冷雾幕帘
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    const aurY = 125 + Math.sin(f * 0.012) * 18;
    const aur = ctx.createRadialGradient(W * 0.5, aurY, 20, W * 0.5, aurY, 390);
    aur.addColorStop(0, `rgba(110, 232, 255, ${0.26 * (1 - spellA * 0.45)})`);
    aur.addColorStop(0.5, `rgba(72, 148, 255, ${0.14 * (1 - spellA * 0.45)})`);
    aur.addColorStop(1, "rgba(10, 30, 70, 0)");
    ctx.fillStyle = aur;
    ctx.fillRect(0, 0, W, 380);
    ctx.restore();

    // 湖上冰月
    ctx.save();
    const mx = W * 0.5, my = 148;
    const mGlow = ctx.createRadialGradient(mx, my, 24, mx, my, 175);
    mGlow.addColorStop(0, "rgba(220, 250, 255, 0.58)");
    mGlow.addColorStop(0.45, "rgba(120, 220, 255, 0.22)");
    mGlow.addColorStop(1, "rgba(20, 60, 120, 0)");
    ctx.fillStyle = mGlow;
    ctx.beginPath(); ctx.arc(mx, my, 175, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "rgba(235, 252, 255, 0.84)";
    ctx.beginPath(); ctx.arc(mx, my, 46, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    // 3D 透视冰湖水面滚动波纹
    const horizonY = 248;
    const scroll = (f * 0.014) % 1;
    ctx.save();
    ctx.globalAlpha = Math.max(0.24, 1 - spellA * 0.55);
    const water = ctx.createLinearGradient(0, horizonY, 0, H);
    water.addColorStop(0, "rgba(14, 44, 84, 0.35)");
    water.addColorStop(0.3, "rgba(10, 36, 72, 0.86)");
    water.addColorStop(1, "rgba(5, 16, 36, 0.96)");
    ctx.fillStyle = water;
    ctx.fillRect(0, horizonY, W, H - horizonY);

    // 湖面月光倒影柱
    const refl = ctx.createLinearGradient(0, horizonY, 0, H);
    refl.addColorStop(0, "rgba(160, 242, 255, 0.28)");
    refl.addColorStop(0.55, "rgba(100, 200, 255, 0.10)");
    refl.addColorStop(1, "rgba(80, 160, 255, 0)");
    ctx.fillStyle = refl;
    ctx.beginPath();
    ctx.moveTo(W / 2 - 42, horizonY);
    ctx.lineTo(W / 2 + 42, horizonY);
    ctx.lineTo(W / 2 + 190, H);
    ctx.lineTo(W / 2 - 190, H);
    ctx.closePath();
    ctx.fill();

    // 湖面波光横线 + 冰晶浮冰
    for (let i = 0; i < 16; i++) {
      const z = (i + scroll) / 16;
      const persp = z * z;
      const y = horizonY + persp * (H - horizonY);
      const shimmer = 0.06 + persp * 0.22;
      ctx.strokeStyle = `rgba(165, 238, 255, ${shimmer})`;
      ctx.lineWidth = 1 + persp * 1.4;
      const wave = Math.sin(f * 0.04 + i * 1.3) * (10 + persp * 26);
      ctx.beginPath();
      ctx.moveTo(W / 2 - 70 - persp * 260 + wave, y);
      ctx.lineTo(W / 2 + 70 + persp * 260 + wave, y);
      ctx.stroke();

      if (i % 3 === 0) {
        const span = 120 + persp * 230;
        [-1, 1].forEach((side) => {
          const ix = W / 2 + side * span;
          const sz = 6 + persp * 24;
          ctx.fillStyle = `rgba(195, 246, 255, ${0.14 * persp})`;
          ctx.beginPath();
          ctx.moveTo(ix, y - sz * 0.45);
          ctx.lineTo(ix + sz, y);
          ctx.lineTo(ix, y + sz * 0.45);
          ctx.lineTo(ix - sz, y);
          ctx.closePath();
          ctx.fill();
        });
      }
    }
    ctx.restore();

    // 湖面水平雾气融合层
    const fog = ctx.createLinearGradient(0, horizonY - 52, 0, horizonY + 88);
    fog.addColorStop(0, "rgba(12, 34, 68, 0)");
    fog.addColorStop(0.45, "rgba(18, 48, 86, 0.85)");
    fog.addColorStop(1, "rgba(12, 34, 68, 0)");
    ctx.fillStyle = fog;
    ctx.fillRect(0, horizonY - 52, W, 140);

    // 琪露诺符卡冰晶领域
    if (spellA > 0.02) {
      ctx.save();
      ctx.globalAlpha = spellA * 0.65;
      const sg = ctx.createRadialGradient(W / 2, 280, 30, W / 2, 360, 520);
      sg.addColorStop(0, "rgba(64, 188, 255, 0.55)");
      sg.addColorStop(0.6, "rgba(14, 48, 108, 0.75)");
      sg.addColorStop(1, "rgba(5, 14, 34, 0.90)");
      ctx.fillStyle = sg;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
      drawMagicCircle(W / 2, 300, 230, f * 0.006, "#8deaff", spellA * 0.24);
      drawMagicCircle(W / 2, 300, 155, -f * 0.009, "#ffffff", spellA * 0.22);
    }

    // 漂浮六角雪晶
    for (let i = 0; i < 36; i++) {
      const px = (i * 107 + Math.sin(f * 0.015 + i) * 34 + W) % W;
      const py = (i * 131 + f * (0.7 + (i % 4) * 0.22)) % H;
      const r = 1.6 + (i % 3) * 1.1;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(f * 0.02 + i);
      ctx.globalAlpha = 0.28 + (i % 4) * 0.08;
      ctx.fillStyle = i % 3 === 0 ? "#ffffff" : "#9befff";
      ctx.fillRect(-r, -0.7, r * 2, 1.4);
      ctx.fillRect(-0.7, -r, 1.4, r * 2);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  /* ---------- Stage 2: 白玉楼 · 西行妖夜樱 ---------- */
  function drawHakugyokurouBG(ctx, W, H, state, spellA, hero, SPRITES, isImgReady, drawMagicCircle) {
    const f = state.frame;
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, "#190c2b");
    sky.addColorStop(0.36, "#23123a");
    sky.addColorStop(0.7, "#120a20");
    sky.addColorStop(1, "#07040e");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    // 冥界樱色霞光
    ctx.save();
    const mist = ctx.createRadialGradient(W / 2, 170, 20, W / 2, 240, 420);
    mist.addColorStop(0, `rgba(244, 152, 224, ${0.26 * (1 - spellA * 0.3)})`);
    mist.addColorStop(0.55, `rgba(148, 86, 210, ${0.15 * (1 - spellA * 0.3)})`);
    mist.addColorStop(1, "rgba(18, 8, 34, 0)");
    ctx.fillStyle = mist;
    ctx.fillRect(0, 0, W, 560);
    ctx.restore();

    // 透视上升的白玉楼石阶 + 两侧灯笼灵火
    const horizonY = 232;
    const scroll = (f * 0.015) % 1;
    ctx.save();
    ctx.globalAlpha = Math.max(0.22, 1 - spellA * 0.6);

    const cloudFloor = ctx.createLinearGradient(0, horizonY, 0, H);
    cloudFloor.addColorStop(0, "rgba(38, 22, 62, 0.16)");
    cloudFloor.addColorStop(0.3, "rgba(28, 16, 48, 0.85)");
    cloudFloor.addColorStop(1, "rgba(12, 7, 22, 0.96)");
    ctx.fillStyle = cloudFloor;
    ctx.fillRect(0, horizonY, W, H - horizonY);

    // 玉石阶梯中道
    const stairGrad = ctx.createLinearGradient(0, horizonY, 0, H);
    stairGrad.addColorStop(0, "rgba(218, 198, 240, 0.12)");
    stairGrad.addColorStop(0.5, "rgba(185, 158, 220, 0.22)");
    stairGrad.addColorStop(1, "rgba(120, 96, 156, 0.28)");
    ctx.fillStyle = stairGrad;
    ctx.beginPath();
    ctx.moveTo(W / 2 - 58, horizonY);
    ctx.lineTo(W / 2 + 58, horizonY);
    ctx.lineTo(W / 2 + 250, H);
    ctx.lineTo(W / 2 - 250, H);
    ctx.closePath();
    ctx.fill();

    // 石阶台阶线 + 两侧漂浮幽冥人魂灯火
    const steps = 16;
    for (let i = 0; i < steps; i++) {
      const z = (i + scroll) / steps;
      const persp = z * z;
      const y = horizonY + persp * (H - horizonY);
      const halfW = 58 + persp * 192;
      ctx.strokeStyle = `rgba(246, 206, 255, ${0.06 + persp * 0.22})`;
      ctx.lineWidth = 1 + persp * 1.6;
      ctx.beginPath();
      ctx.moveTo(W / 2 - halfW, y);
      ctx.lineTo(W / 2 + halfW, y);
      ctx.stroke();

      if (i % 2 === 0) {
        const span = halfW + 32 + persp * 54;
        const glowR = 14 + persp * 34;
        const bob = Math.sin(f * 0.08 + i * 1.6) * (4 + persp * 10);
        [-1, 1].forEach((side) => {
          const px = W / 2 + side * span;
          const g = ctx.createRadialGradient(px, y + bob, 1, px, y + bob, glowR);
          g.addColorStop(0, `rgba(176, 232, 255, ${0.38 * persp})`);
          g.addColorStop(0.45, `rgba(215, 142, 255, ${0.22 * persp})`);
          g.addColorStop(1, "rgba(120, 60, 180, 0)");
          ctx.fillStyle = g;
          ctx.beginPath(); ctx.arc(px, y + bob, glowR, 0, Math.PI * 2); ctx.fill();
        });
      }
    }
    ctx.restore();

    // 云海水平柔雾衔接层
    const mistBand = ctx.createLinearGradient(0, horizonY - 48, 0, horizonY + 86);
    mistBand.addColorStop(0, "rgba(28, 14, 48, 0)");
    mistBand.addColorStop(0.45, "rgba(32, 16, 54, 0.88)");
    mistBand.addColorStop(1, "rgba(28, 14, 48, 0)");
    ctx.fillStyle = mistBand;
    ctx.fillRect(0, horizonY - 48, W, 134);

    // 幽幽子符卡领域：西行妖樱色结界 + 官方巨大妖扇背景辉光
    if (spellA > 0.02) {
      ctx.save();
      ctx.globalAlpha = spellA * 0.72;
      const sg = ctx.createRadialGradient(W / 2, 280, 35, W / 2, 360, 560);
      sg.addColorStop(0, "rgba(196, 72, 168, 0.62)");
      sg.addColorStop(0.55, "rgba(62, 18, 92, 0.80)");
      sg.addColorStop(1, "rgba(12, 4, 22, 0.92)");
      ctx.fillStyle = sg;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();

      if (isImgReady(SPRITES.yuyukoFan)) {
        const open = 0.85 + Math.sin(f * 0.022) * 0.06;
        const fw = 620 * open;
        const fh = 310 * open;
        ctx.save();
        ctx.globalCompositeOperation = "screen";
        ctx.globalAlpha = spellA * 0.42;
        ctx.translate(W / 2, 250);
        ctx.drawImage(SPRITES.yuyukoFan, -fw / 2, -fh / 2, fw, fh);
        ctx.restore();
      }
      drawMagicCircle(W / 2, 290, 240, f * 0.005, "#ff9ed2", spellA * 0.2);
      drawMagicCircle(W / 2, 290, 175, -f * 0.007, "#d9a2ff", spellA * 0.18);
    }

    // 漫天飞舞的樱花花瓣
    for (let i = 0; i < 34; i++) {
      const px = (i * 127 + Math.sin(f * 0.018 + i) * 44 - f * 0.35 + W * 4) % W;
      const py = (i * 109 + f * (0.75 + (i % 4) * 0.22)) % H;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(f * 0.03 + i * 0.9);
      ctx.globalAlpha = 0.36 + (i % 3) * 0.12;
      ctx.fillStyle = i % 3 === 0 ? "#ffd6ef" : i % 3 === 1 ? "#ff9ed2" : "#e3b8ff";
      ctx.beginPath();
      ctx.ellipse(0, 0, 5.2, 2.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  /* ---------- Stage 3: 红魔馆地下室 · 猩红狂宴 ---------- */
  function drawScarletMansionBG(ctx, W, H, state, spellA, hero, SPRITES, isImgReady, drawMagicCircle) {
    const f = state.frame;
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, "#1c0617");
    sky.addColorStop(0.32, "#130516");
    sky.addColorStop(0.68, "#09030e");
    sky.addColorStop(1, "#040207");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    // 猩红之月 + 柔和外光晕
    if (isImgReady(SPRITES.scarletMoon)) {
      const moonScale = 1 + Math.sin(f * 0.01) * 0.02;
      const mSize = 274 * moonScale;
      const mCx = W / 2, mCy = 148;
      ctx.save();
      const moonHalo = ctx.createRadialGradient(mCx, mCy, mSize * 0.22, mCx, mCy, mSize * 0.74);
      moonHalo.addColorStop(0, `rgba(210, 26, 66, ${0.34 * (1 - spellA * 0.38)})`);
      moonHalo.addColorStop(0.55, `rgba(116, 12, 42, ${0.16 * (1 - spellA * 0.38)})`);
      moonHalo.addColorStop(1, "rgba(18, 4, 16, 0)");
      ctx.fillStyle = moonHalo;
      ctx.beginPath(); ctx.arc(mCx, mCy, mSize * 0.74, 0, Math.PI * 2); ctx.fill();
      ctx.globalCompositeOperation = "screen";
      ctx.globalAlpha = 0.68 * (1 - spellA * 0.35);
      ctx.beginPath(); ctx.arc(mCx, mCy, mSize * 0.47, 0, Math.PI * 2); ctx.clip();
      ctx.drawImage(SPRITES.scarletMoon, mCx - mSize / 2, mCy - mSize / 2, mSize, mSize);
      ctx.restore();
    }

    // 哥特长廊：两侧彩窗光束 + 拱柱 + 绯红天鹅绒地毯
    const horizonY = 236;
    const scroll = (f * 0.016) % 1;
    ctx.save();
    ctx.globalAlpha = Math.max(0.18, 1 - spellA * 0.62);

    const floorGrad = ctx.createLinearGradient(0, horizonY, 0, H);
    floorGrad.addColorStop(0, "rgba(24,6,18,0.12)");
    floorGrad.addColorStop(0.28, "rgba(38,10,24,0.86)");
    floorGrad.addColorStop(1, "rgba(16,4,13,0.96)");
    ctx.fillStyle = floorGrad;
    ctx.fillRect(0, horizonY, W, H - horizonY);

    // 绯红地毯 + 金线镶边
    ctx.fillStyle = "rgba(122, 16, 42, 0.56)";
    ctx.beginPath();
    ctx.moveTo(W / 2 - 46, horizonY);
    ctx.lineTo(W / 2 + 46, horizonY);
    ctx.lineTo(W / 2 + 210, H);
    ctx.lineTo(W / 2 - 210, H);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = "rgba(255, 206, 120, 0.34)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(W / 2 - 42, horizonY); ctx.lineTo(W / 2 - 196, H);
    ctx.moveTo(W / 2 + 42, horizonY); ctx.lineTo(W / 2 + 196, H);
    ctx.stroke();

    // 纵向透视石砖 + 两侧哥特彩窗斜光束 & 烛台
    const rows = 14;
    for (let i = 0; i < rows; i++) {
      const z = (i + scroll) / rows;
      const persp = z * z;
      const y = horizonY + persp * (H - horizonY);
      ctx.strokeStyle = `rgba(255, 185, 155, ${0.04 + persp * 0.14})`;
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();

      if (i % 2 === 0) {
        const halfSpan = 104 + persp * 265;
        const glowR = 14 + persp * 46;
        const flicker = 0.86 + Math.sin(f * 0.2 + i * 1.7) * 0.14;
        [-1, 1].forEach((side) => {
          const px = W / 2 + side * halfSpan;
          // 哥特柱影
          const colW = 6 + persp * 18;
          ctx.fillStyle = `rgba(12, 3, 12, ${0.35 + persp * 0.35})`;
          ctx.fillRect(px - colW / 2, y - 40 - persp * 90, colW, 44 + persp * 95);
          // 烛光暖晕
          const cg = ctx.createRadialGradient(px, y, 1, px, y, glowR);
          cg.addColorStop(0, `rgba(255, 196, 112, ${0.30 * persp * flicker})`);
          cg.addColorStop(1, "rgba(255, 80, 60, 0)");
          ctx.fillStyle = cg;
          ctx.beginPath(); ctx.arc(px, y, glowR, 0, Math.PI * 2); ctx.fill();
        });
      }
    }
    ctx.restore();

    // 无缝地平线红雾层
    const mistGrad = ctx.createLinearGradient(0, horizonY - 48, 0, horizonY + 86);
    mistGrad.addColorStop(0, "rgba(20, 6, 20, 0)");
    mistGrad.addColorStop(0.42, `rgba(22, 6, 20, ${0.88 * (1 - spellA * 0.45)})`);
    mistGrad.addColorStop(1, "rgba(22, 6, 20, 0)");
    ctx.fillStyle = mistGrad;
    ctx.fillRect(0, horizonY - 48, W, 134);

    // 芙兰朵露符卡领域
    if (spellA > 0.02) {
      ctx.save();
      ctx.globalAlpha = spellA * 0.72;
      const sg = ctx.createRadialGradient(W / 2, 300, 40, W / 2, 380, 560);
      sg.addColorStop(0, "rgba(136, 14, 44, 0.72)");
      sg.addColorStop(0.55, "rgba(44, 6, 24, 0.82)");
      sg.addColorStop(1, "rgba(8, 2, 10, 0.92)");
      ctx.fillStyle = sg;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();

      if (isImgReady(SPRITES.flandreSpellBg)) {
        const pulse = 1 + Math.sin(f * 0.028) * 0.05;
        const size = 590 * pulse;
        ctx.save();
        ctx.globalCompositeOperation = "screen";
        ctx.globalAlpha = spellA * (0.58 + Math.sin(f * 0.03) * 0.08);
        ctx.translate(W / 2, 345 + Math.sin(f * 0.015) * 16);
        ctx.drawImage(SPRITES.flandreSpellBg, -size / 2, -size / 2, size, size);
        ctx.restore();
      }
      drawMagicCircle(350, 310, 240, f * 0.004, "#ff476e", spellA * 0.16);
      drawMagicCircle(350, 310, 170, -f * 0.006, "#ffe29a", spellA * 0.14);
    }

    // 漂浮绯红星尘与玫瑰瓣
    ctx.fillStyle = "#fff";
    for (let i = 0; i < 42; i++) {
      const x = (i * 97) % W, y = (i * 149 + f * 0.18) % H;
      ctx.globalAlpha = 0.16 + ((i * 17) % 40) / 100;
      ctx.fillRect(x, y, 1.5, 1.5);
    }
    for (let i = 0; i < 18; i++) {
      const px = (i * 137 + Math.sin(f * 0.016 + i) * 32 + W) % W;
      const py = (i * 113 + f * (0.65 + (i % 4) * 0.18)) % H;
      ctx.save(); ctx.translate(px, py); ctx.rotate(f * 0.025 + i);
      ctx.globalAlpha = 0.28;
      ctx.fillStyle = i % 3 === 0 ? "#ffe29a" : (spellA > 0.3 ? "#ff476e" : hero.color);
      ctx.beginPath(); ctx.ellipse(0, 0, 4.4, 2.2, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  function drawStageBG(ctx, W, H, stageId, state, hero, SPRITES, isImgReady, drawMagicCircle, stgSettings) {
    const spellA = Math.max(0, Math.min(1, state.spellBgAlpha));
    if (stageId === 1) {
      drawMistyLakeBG(ctx, W, H, state, spellA, hero, drawMagicCircle);
    } else if (stageId === 2) {
      drawHakugyokurouBG(ctx, W, H, state, spellA, hero, SPRITES, isImgReady, drawMagicCircle);
    } else {
      drawScarletMansionBG(ctx, W, H, state, spellA, hero, SPRITES, isImgReady, drawMagicCircle);
    }

    // 弹幕对比度压暗层（在 Options 视觉页实时可调）
    if (stgSettings && stgSettings.bgDim < 0.99) {
      ctx.fillStyle = `rgba(4, 2, 10, ${(1 - stgSettings.bgDim).toFixed(3)})`;
      ctx.fillRect(0, 0, W, H);
    }
  }

  /* ---------- 3 位 Boss 专属弹幕样式引擎 ---------- */
  function updateBossPattern(boss, phaseSpec, dt, api) {
    const { state, p, df, bullets, makeBullet, ringAt, aimedAt, spiralAt, laserBurst, addShockwave, snd, setLaevateinn, getLaevateinn, W } = api;
    const f = state.frame;
    const patternId = phaseSpec.type === "spell" ? phaseSpec.spellId : phaseSpec.pattern;

    /* ===== STAGE 1 BOSS: 琪露诺 ===== */
    if (patternId === "cirno_ns1" || patternId === "cirno_ns2") {
      const cd1 = Math.max(18, Math.round((patternId === "cirno_ns2" ? 26 : 32) * df.cdMul));
      if (f % cd1 === 0) {
        ringAt(boss.x, boss.y, Math.max(10, Math.round(14 * df.bulletMul)), 2.1 * df.speedMul, f * 0.04, "ice", "rice");
      }
      const cd2 = Math.max(46, Math.round(68 * df.cdMul));
      if (f % cd2 === 0) {
        aimedAt(boss.x, boss.y, Math.max(5, Math.round(7 * df.bulletMul)), 0.12, 3.0 * df.speedMul, "blue", "kunai");
      }
      return;
    }

    if (patternId === "cirno_1") {
      // 冰符「Icicle Fall」— 经典双翼斜切冰柱帘 + 中路冷压狙击弹
      boss.targetX = W / 2 + Math.sin(boss.t * 0.9) * 85;
      boss.targetY = 148;
      const cdCurtain = Math.max(20, Math.round(32 * df.cdMul));
      if (f % cdCurtain === 0) {
        const layers = Math.max(4, Math.round(6 * df.bulletMul));
        [-1, 1].forEach((side) => {
          for (let i = 0; i < layers; i++) {
            const ang = Math.PI / 2 - side * (0.26 + i * 0.13);
            const sp = (2.15 + i * 0.24) * df.speedMul;
            bullets.push(makeBullet(boss.x + side * 36, boss.y + 8, Math.cos(ang) * sp, Math.sin(ang) * sp, i % 2 === 0 ? "ice" : "blue", "icicle"));
          }
        });
        snd("bullet", 0.11);
      }
      const cdAim = Math.max(52, Math.round(74 * df.cdMul));
      if (f % cdAim === 0) {
        aimedAt(boss.x, boss.y, Math.max(3, Math.round(5 * df.bulletMul)), 0.14, 2.75 * df.speedMul, "gold", "orb");
      }
      return;
    }

    if (patternId === "cirno_2") {
      // 冻符「Perfect Freeze」— 彩色乱射 → 急冻变白悬停 → 碎裂随机四散！
      boss.pfCycle = (boss.pfCycle || 0) + dt / 60;
      const cyc = boss.pfCycle % 5.4;
      if (cyc < 1.65) {
        // 阶段 A：疯狂发射彩弹
        const cdSpray = Math.max(6, Math.round(9 * df.cdMul));
        if (f % cdSpray === 0) {
          const cols = ["red", "gold", "ice", "blue", "pink", "purple"];
          const n = Math.max(4, Math.round(6 * df.bulletMul));
          for (let i = 0; i < n; i++) {
            const a = Math.random() * Math.PI * 2;
            const sp = (1.9 + Math.random() * 1.9) * df.speedMul;
            const b = makeBullet(boss.x, boss.y, Math.cos(a) * sp, Math.sin(a) * sp, cols[i % cols.length], "orb");
            b.pfTag = true;
            bullets.push(b);
          }
          snd("bullet", 0.08);
        }
        boss.pfFrozen = false;
        boss.pfThawed = false;
      } else if (cyc < 3.0) {
        // 阶段 B：急冻瞬间！所有弹幕变白并悬停
        if (!boss.pfFrozen) {
          boss.pfFrozen = true;
          for (const b of bullets) {
            if (b.pfTag) {
              b.vx = 0; b.vy = 0;
              b.color = "ice";
              b.pfLocked = true;
            }
          }
          addShockwave(boss.x, boss.y, 320, "#c8f8ff", 4, 26);
          snd("kira", 0.36);
        }
        // 急冻期间发两波自机狙冰锥逼走位
        const cdIce = Math.max(26, Math.round(36 * df.cdMul));
        if (f % cdIce === 0) {
          aimedAt(boss.x, boss.y, Math.max(3, Math.round(5 * df.bulletMul)), 0.11, 3.1 * df.speedMul, "blue", "icicle");
        }
      } else {
        // 阶段 C：解冻！白冰弹朝随机方向崩散
        if (!boss.pfThawed) {
          boss.pfThawed = true;
          for (const b of bullets) {
            if (b.pfLocked) {
              const a = Math.random() * Math.PI * 2;
              const sp = (1.45 + Math.random() * 1.15) * df.speedMul;
              b.vx = Math.cos(a) * sp;
              b.vy = Math.sin(a) * sp;
              b.pfLocked = false;
            }
          }
          snd("slash", 0.32);
        }
      }
      return;
    }

    /* ===== STAGE 2 BOSS: 西行寺幽幽子 ===== */
    if (patternId === "yuyuko_ns1" || patternId === "yuyuko_ns2") {
      const cd1 = Math.max(18, Math.round((patternId === "yuyuko_ns2" ? 24 : 30) * df.cdMul));
      if (f % cd1 === 0) {
        const alt = Math.floor(f / cd1) % 2 === 0;
        ringAt(boss.x, boss.y, Math.max(12, Math.round(16 * df.bulletMul)), 1.95 * df.speedMul, alt ? f * 0.035 : -f * 0.035, alt ? "pink" : "purple", "butterfly");
      }
      const cd2 = Math.max(54, Math.round(78 * df.cdMul));
      if (f % cd2 === 0) {
        aimedAt(boss.x, boss.y, Math.max(5, Math.round(7 * df.bulletMul)), 0.13, 2.75 * df.speedMul, "ice", "rice");
      }
      return;
    }

    if (patternId === "yuyuko_1") {
      // 冥符「黄泉平坂行路」— 双旋幽蝶流 + 冥界引路交叉蝶阵
      boss.targetX = W / 2 + Math.sin(boss.t * 0.7) * 120;
      boss.targetY = 148 + Math.cos(boss.t * 1.1) * 18;
      const cdWing = Math.max(14, Math.round(22 * df.cdMul));
      if (f % cdWing === 0) {
        const n = Math.max(10, Math.round(14 * df.bulletMul));
        const off = Math.sin(boss.t * 1.4) * 0.8;
        ringAt(boss.x, boss.y, n, 2.05 * df.speedMul, off, "purple", "butterfly");
        ringAt(boss.x, boss.y, Math.max(8, Math.round(10 * df.bulletMul)), 1.6 * df.speedMul, -off, "ice", "rice");
      }
      const cdStream = Math.max(44, Math.round(64 * df.cdMul));
      if (f % cdStream === 0) {
        [-1, 1].forEach((side) => {
          aimedAt(boss.x + side * 95, boss.y + 18, Math.max(3, Math.round(5 * df.bulletMul)), 0.095, 2.9 * df.speedMul, "pink", "butterfly");
        });
        snd("kira", 0.22);
      }
      return;
    }

    if (patternId === "yuyuko_2") {
      // 樱符「完全墨染的樱花」— 巨型妖扇盛放 + 层叠樱吹雪花瓣浪潮
      boss.targetX = W / 2 + Math.sin(boss.t * 0.55) * 70;
      boss.targetY = 158;
      const cdWave = Math.max(22, Math.round(32 * df.cdMul));
      if (f % cdWave === 0) {
        const step = Math.floor(f / cdWave);
        const col = step % 3 === 0 ? "pink" : step % 3 === 1 ? "purple" : "ice";
        const count = Math.max(16, Math.round(22 * df.bulletMul));
        const dir = step % 2 === 0 ? 1 : -1;
        for (let i = 0; i < count; i++) {
          const a = (i * Math.PI * 2) / count + step * 0.19 * dir;
          const sp = (1.65 + (i % 2) * 0.52) * df.speedMul;
          const b = makeBullet(boss.x, boss.y, Math.cos(a) * sp, Math.sin(a) * sp, col, i % 2 === 0 ? "butterfly" : "rice");
          b.spinCurve = dir * 0.0085;
          bullets.push(b);
        }
        snd("bullet", 0.12);
      }
      const cdBloom = Math.max(66, Math.round(92 * df.cdMul));
      if (f % cdBloom === 0) {
        ringAt(boss.x, boss.y, Math.max(10, Math.round(14 * df.bulletMul)), 1.45 * df.speedMul, f * 0.05, "pink", "big");
        addShockwave(boss.x, boss.y, 260, "#ff9ed2", 3, 28);
        snd("kira", 0.28);
      }
      return;
    }

    /* ===== STAGE 3 BOSS: 芙兰朵露·斯卡雷特 ===== */
    if (patternId === "flandre_ns1") {
      const cd1 = Math.max(18, Math.round(28 * df.cdMul));
      if (f % cd1 === 0) {
        ringAt(boss.x, boss.y, Math.max(14, Math.round(18 * df.bulletMul)), 2.15 * df.speedMul, f * 0.04, "red", "star");
      }
      const cd2 = Math.max(48, Math.round(68 * df.cdMul));
      if (f % cd2 === 0) {
        aimedAt(boss.x, boss.y, Math.max(5, Math.round(7 * df.bulletMul)), 0.11, 3.2 * df.speedMul, "gold", "knife");
      }
      return;
    }

    if (patternId === "flandre_1") {
      // 禁忌「Cranberry Trap」
      boss.clones = [];
      const cdMain = Math.max(16, Math.round(28 * df.cdMul));
      const cdTrap = Math.max(56, Math.round(86 * df.cdMul));
      if (f % cdMain === 0) {
        const alt = Math.floor(f / cdMain) % 2 === 0;
        const count = Math.max(12, Math.round(18 * df.bulletMul));
        const sp = (alt ? 2.0 : 1.75) * df.speedMul;
        const off = alt ? f * 0.025 : -f * 0.025;
        ringAt(boss.x, boss.y, count, sp, off, alt ? "red" : "blue", alt ? "rice" : "orb");
      }
      if (f % cdTrap === 0) {
        const n = Math.max(6, Math.round(9 * df.bulletMul));
        [-1, 1].forEach((side) => {
          const sx = boss.x + side * 88, sy = boss.y + 18;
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
      return;
    }

    if (patternId === "flandre_2") {
      // 禁忌「Laevateinn」
      boss.clones = [];
      boss.swordCd -= dt / 60;
      if (boss.swordCd <= 0 && !getLaevateinn()) {
        boss.swordCd = 3.7 * df.cdMul;
        const dir = Math.random() < 0.5 ? 1 : -1;
        setLaevateinn({
          x: boss.x, y: boss.y + 8,
          startAngle: Math.PI / 2 - dir * 1.02,
          endAngle: Math.PI / 2 + dir * 1.02,
          angle: Math.PI / 2 - dir * 1.02,
          t: 0, chargeFrames: 42, sweepFrames: 54, len: 760,
        });
        addShockwave(boss.x, boss.y, 140, "#ffe07d", 3.5, 26);
        snd("charge", 0.42);
      }
      const cdFire = Math.max(24, Math.round(38 * df.cdMul));
      if (f % cdFire === 0) ringAt(boss.x, boss.y, Math.max(10, Math.round(14 * df.bulletMul)), 1.95 * df.speedMul, f * 0.04, "red", "fire");
      const cdStar = Math.max(46, Math.round(68 * df.cdMul));
      if (f % cdStar === 0) aimedAt(boss.x, boss.y, Math.max(5, Math.round(7 * df.bulletMul)), 0.11, 3.05 * df.speedMul, "gold", "star");
      return;
    }

    if (patternId === "flandre_3") {
      // 禁忌「Four of a Kind」
      if (boss.clones.length !== 3) {
        boss.clones = [{ x: boss.x, y: boss.y }, { x: boss.x, y: boss.y }, { x: boss.x, y: boss.y }];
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
        for (const em of emitters) ringAt(em.x, em.y, Math.max(6, Math.round(8 * df.bulletMul)), 1.85 * df.speedMul, f * 0.03, "pink", "orb");
      }
      if (f % Math.round(135 * df.cdMul) === 0) laserBurst(boss.x, boss.y);
      return;
    }

    // 秘弹「之后就一个人都没有了吗？」(flandre_4)
    boss.clones = [];
    boss.teleportCd -= dt / 60;
    const cycle = boss.t % 4.4;
    if (cycle < 1.1) boss.alpha = Math.max(0.16, boss.alpha - 0.04 * dt);
    else boss.alpha = Math.min(1, boss.alpha + 0.06 * dt);
    if (boss.teleportCd <= 0) {
      boss.teleportCd = 3.2 * df.cdMul;
      addShockwave(boss.x, boss.y, 120, "#ff8fbd", 3, 24);
      boss.targetX = 140 + Math.random() * 420;
      boss.targetY = 120 + Math.random() * 90;
      boss.x = boss.targetX; boss.y = boss.targetY;
      addShockwave(boss.x, boss.y, 150, "#ffe29a", 3.5, 26);
      const colors = ["red", "gold", "ice", "blue", "purple", "pink"];
      const col = colors[Math.floor(boss.t) % colors.length];
      ringAt(boss.x, boss.y, Math.max(18, Math.round(26 * df.bulletMul)), 2.2 * df.speedMul, f * 0.05, col, "star");
      ringAt(boss.x, boss.y, Math.max(10, Math.round(14 * df.bulletMul)), 1.55 * df.speedMul, -f * 0.04, "pink", "big");
      snd("kira", 0.3);
    }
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

  /* ---------- 3 位 Boss 实体渲染（含幽幽子展开大扇 + 经典环状血条） ---------- */
  function drawBossEntity(ctx, boss, state, SPRITES, isImgReady, drawMagicCircle) {
    if (!boss) return;
    const bAlpha = boss.alpha !== undefined ? boss.alpha : 1;
    const f = state.frame;
    const accent = boss.bossId === "cirno" ? "#8deaff" : boss.bossId === "yuyuko" ? "#d9a2ff" : "#ff476e";

    // 幽幽子标志性巨大返魂妖扇（符卡期间展开在身后！）
    if (boss.bossId === "yuyuko" && isImgReady(SPRITES.yuyukoFan)) {
      const isSpell = boss.currentSpec && boss.currentSpec.type === "spell";
      const fanScale = (isSpell ? 0.56 : 0.34) + Math.sin(f * 0.05) * 0.025;
      const fw = 512 * fanScale;
      const fh = 256 * fanScale;
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      ctx.globalAlpha = (isSpell ? 0.85 : 0.45) * bAlpha;
      ctx.translate(boss.x, boss.y - 8);
      ctx.drawImage(SPRITES.yuyukoFan, -fw / 2, -fh / 2, fw, fh);
      ctx.restore();
    }

    // 通用气场魔法阵
    if (isImgReady(SPRITES.effects)) {
      const aura = 148 + Math.sin(f * 0.08) * 16;
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = 0.5 * bAlpha;
      ctx.translate(boss.x, boss.y);
      ctx.rotate(f * 0.024);
      ctx.drawImage(SPRITES.effects, 0, 0, 64, 64, -aura / 2, -aura / 2, aura, aura);
      ctx.restore();
    }
    drawMagicCircle(boss.x, boss.y, 82, -f * 0.015, accent, 0.52 * bAlpha);
    drawMagicCircle(boss.x, boss.y, 56, f * 0.022, "#ffe29a", 0.42 * bAlpha);

    // 经典东方正作 Boss 环状血条（区分非符淡金 / 符卡绯红）
    if (boss.phaseIdx >= 0 && boss.max > 0) {
      const ratio = Math.max(0, Math.min(1, boss.hp / boss.max));
      const isSpell = boss.currentSpec && boss.currentSpec.type === "spell";
      const lowHp = ratio < 0.25;
      ctx.save();
      ctx.translate(boss.x, boss.y);
      ctx.strokeStyle = "rgba(255,255,255,0.14)";
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(0, 0, 58, 0, Math.PI * 2); ctx.stroke();

      ctx.strokeStyle = boss.hitFlash > 0
        ? "#ffffff"
        : lowHp
          ? (Math.floor(f / 5) % 2 === 0 ? "#ff2e55" : "#ffe29a")
          : (isSpell ? accent : "#ffe29a");
      ctx.shadowBlur = 10;
      ctx.shadowColor = lowHp ? "#ff2e55" : accent;
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.arc(0, 0, 58, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ratio);
      ctx.stroke();
      ctx.restore();
    }

    // 芙兰「Four of a Kind」分身
    if (boss.bossId === "flandre" && boss.clones && boss.clones.length && isImgReady(SPRITES.flandre)) {
      for (const c of boss.clones) {
        drawMagicCircle(c.x, c.y, 44, f * 0.03, "#ff5b8a", 0.35);
        ctx.save();
        ctx.globalAlpha = 0.72;
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(SPRITES.flandre, 128, 80, 64, 80, c.x - 34, c.y - 42, 68, 85);
        ctx.restore();
      }
    }

    // Boss 本体精灵图
    ctx.save();
    ctx.globalAlpha = bAlpha;
    ctx.translate(boss.x, boss.y + Math.sin(f * 0.07) * 4);
    if (boss.hitFlash > 0) {
      ctx.shadowBlur = 16;
      ctx.shadowColor = "#ffffff";
    }
    ctx.imageSmoothingEnabled = false;
    const moving = Math.abs(boss.vx || 0) > 0.65;

    if (boss.bossId === "cirno" && isImgReady(SPRITES.cirno)) {
      if (moving && boss.vx > 0) ctx.scale(-1, 1);
      if (!moving) {
        const idleX = [80, 128, 176][Math.floor(f * 0.14) % 3];
        ctx.drawImage(SPRITES.cirno, idleX, 0, 48, 64, -34, -44, 68, 90);
      } else {
        const fr = Math.floor(f * 0.16) % 2;
        const [sx, sw] = fr === 0 ? [0, 36] : [38, 42];
        ctx.drawImage(SPRITES.cirno, sx, 0, sw, 64, -sw * 0.8, -44, sw * 1.6, 90);
      }
    } else if (boss.bossId === "yuyuko" && isImgReady(SPRITES.yuyuko)) {
      if (moving && boss.vx > 0) ctx.scale(-1, 1);
      const fr = Math.floor(f * 0.14) % 3;
      const sy = moving ? 80 : 0;
      ctx.drawImage(SPRITES.yuyuko, fr * 48, sy, 48, 80, -32, -52, 64, 106);
    } else if (isImgReady(SPRITES.flandre)) {
      if (moving) {
        if (boss.vx > 0) ctx.scale(-1, 1);
        const fr = Math.floor(f * 0.14) % 2;
        ctx.drawImage(SPRITES.flandre, fr * 64, 80, 64, 80, -38, -48, 76, 95);
      } else {
        const fr = Math.floor(f * 0.16) % 4;
        ctx.drawImage(SPRITES.flandre, fr * 64, 0, 64, 80, -38, -48, 76, 95);
      }
    } else {
      ctx.fillStyle = accent;
      ctx.beginPath(); ctx.arc(0, 0, 24, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  return {
    drawStageBG,
    updateBossPattern,
    drawBossEntity,
  };
})();
