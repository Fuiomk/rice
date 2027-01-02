(() => {
    'use strict';

    // =========================================================================
    // QueStyle WebGL Shader Audio Visualizer & Local/Online Music Player
    // 3D ray-marched shaders & fluid mesh gradient adapted from QueMusic
    // (Apache-2.0, https://github.com/BroNekoX/QueMusic)
    // =========================================================================

    const DEMO_LRC = [
        { time: 0.0,  main: 'Sleepy Cat · 幻想乡音律空间', sub: '拖入本地 MP3 / FLAC / M4A / WAV 自动读本地标签并联网补全封面与歌词' },
        { time: 6.0,  main: 'あなたは許してくれない', sub: '你也从未允许（拖动画面可旋转 3D 视角 · 滚轮缩放 · 双击回正）' },
        { time: 13.0, main: '無垢に生きるため振り向かず', sub: '只为洁净地生存 便毅然不回头' },
        { time: 20.5, main: '背中向けて 去ってしまう', sub: '你便转身背对 离开我身边' },
        { time: 28.0, main: 'on the lonely rail', sub: '在孤单铁道上' },
        { time: 35.5, main: '私ついていくよ', sub: '我会追随你的' },
        { time: 43.0, main: 'どんな辛い世界の闇の中でさえ', sub: '无论在何等痛苦世界的黑暗中' },
    ];

    const DEMO_TRACK = {
        id: 'demo-sleepy-cat',
        title: 'Sleepy Cat · 午夜内置音轨',
        artist: 'Mixkit Chill · 幻想乡音律空间',
        album: '2027 Midnight',
        src: './assets/audio/bgm-sleepy-cat.mp3',
        cover: './img/ny-remilia-fireworks.jpg',
        isObjectUrl: false,
        hasLocalCover: false,
        hasOnlineCover: false,
        hasLocalLrc: false,
        hasOnlineLrc: false,
        duration: 0,
        ext: 'MP3',
        lyrics: DEMO_LRC,
    };

    const PRESETS = [
        { name: '方块场',   bg: 'cubes',      stage: 4, count: 3200 },
        { name: '平面星空', bg: 'stars',      stage: 4, count: 2600 },
        { name: '星尘',     bg: 'void',       stage: 0, count: 9000 },
        { name: '光隧',     bg: 'void',       stage: 1, count: 9000 },
        { name: '星环',     bg: 'void',       stage: 2, count: 9500 },
        { name: '舞台',     bg: 'stage',      stage: 3, count: 4200 },
        { name: '电弧 Hz',  bg: 'electricHz', stage: 4, count: 2600 },
    ];

    const HZ_STYLES = {
        balanced:   { name: '均衡电弧',   bars: 96,  ringAmt: 1.00, ringArc: 1.00, boltAmt: 0.75, chaos: 1.00, floorSpec: 0.45, disc: true },
        'pure-ring':{ name: '纯环绕 Hz',  bars: 108, ringAmt: 1.25, ringArc: 0.45, boltAmt: 0.00, chaos: 0.70, floorSpec: 0.00, disc: true },
        storm:      { name: '狂暴高压电', bars: 72,  ringAmt: 0.35, ringArc: 1.55, boltAmt: 1.55, chaos: 1.65, floorSpec: 0.85, disc: false },
    };

    const EQ_PRESETS = {
        flat:  { name: '原声',     low: 0,   mid: 0,   high: 0,   desc: '0 / 0 / 0 dB' },
        bass:  { name: '重低音',   low: 7.5, mid: -1,  high: 1.5, desc: '+7.5 / -1 / +1.5 dB' },
        vocal: { name: '清澈人声', low: -2,  mid: 4.5, high: 2.5, desc: '-2 / +4.5 / +2.5 dB' },
        airy:  { name: '夜樱空气', low: 2.5, mid: 1,   high: 6.0, desc: '+2.5 / +1 / +6 dB' },
    };

    const PALETTES = {
        cover:   { name: '封面自动取色', dynamic: true },
        sakura:  { name: '樱粉霓虹', c1: '#f472b6', c2: '#a855f7', fluid: ['#be185d', '#6d28d9', '#1e3a8a', '#ec4899'] },
        koharu:  { name: '晴空冰蓝', c1: '#38bdf8', c2: '#818cf8', fluid: ['#0284c7', '#4f46e5', '#0f766e', '#7dd3fc'] },
        emerald: { name: '翠绿赛博', c1: '#00ee66', c2: '#00b1ee', fluid: ['#059669', '#0284c7', '#1e293b', '#10b981'] },
    };

    const FALLBACK_COVERS = [
        './img/ny-remilia-fireworks.jpg',
        './img/ny-yuyuko-moon.jpg',
        './img/ny-reimu-shrine.jpg',
        './img/ny-reimu-festival.jpg',
    ];

    const AUDIO_EXT_RE = /\.(mp3|flac|wav|ogg|m4a|aac|opus|webm|oga)$/i;
    const IMG_EXT_RE = /\.(jpe?g|png|webp|bmp)$/i;
    const LOOP_MODES = ['list', 'one', 'shuffle'];
    const META_CACHE_KEY = 'riceQueVizMetaV1';

    // =========================================================================
    // 1. DOM 引用
    // =========================================================================
    const $ = (id) => document.getElementById(id);
    const els = {
        glCanvas: $('glCanvas'),
        modeTabs: $('modeTabs'),
        topSwitchModeBtn: $('topSwitchModeBtn'),
        topSearchBtn: $('topSearchBtn'),
        topPickAudioBtn: $('topPickAudioBtn'),
        studioBtn: $('studioBtn'),
        pureBtn: $('pureBtn'),
        exitPureBtn: $('exitPureBtn'),
        stageLyricsTrack: $('stageLyricsTrack'),
        fluidLyricsViewport: $('fluidLyricsViewport'),
        fluidLyricsTrack: $('fluidLyricsTrack'),
        fluidCoverCard: $('fluidCoverCard'),
        fluidCoverImg: $('fluidCoverImg'),
        hzDiscBtn: $('hzDiscBtn'),
        hzCoverImg: $('hzCoverImg'),
        hzDot: $('hzDot'),
        hzPeakVal: $('hzPeakVal'),
        hzDbVal: $('hzDbVal'),
        hzBandsVal: $('hzBandsVal'),
        fluidTitle: $('fluidTitle'),
        fluidArtist: $('fluidArtist'),
        badgeFormat: $('badgeFormat'),
        badgeMetaSource: $('badgeMetaSource'),
        fluidMatchBtn: $('fluidMatchBtn'),
        wfPickBtn: $('wfPickBtn'),
        wfPlayBtn: $('wfPlayBtn'),
        fabDiyBtn: $('fabDiyBtn'),
        fabToggleLyrics: $('fabToggleLyrics'),
        progressBar: $('progressBar'),
        progressFill: $('progressFill'),
        barCoverImg: $('barCoverImg'),
        barTitle: $('barTitle'),
        barArtist: $('barArtist'),
        barTime: $('barTime'),
        likeBtn: $('likeBtn'),
        barMatchBtn: $('barMatchBtn'),
        loopBtn: $('loopBtn'),
        prevBtn: $('prevBtn'),
        playBtn: $('playBtn'),
        nextBtn: $('nextBtn'),
        eqToggleBtn: $('eqToggleBtn'),
        barToneBtn: $('barToneBtn'),
        muteBtn: $('muteBtn'),
        volSlider: $('volSlider'),
        queueBtn: $('queueBtn'),
        queueDrawer: $('queueDrawer'),
        searchDrawer: $('searchDrawer'),
        studioDrawer: $('studioDrawer'),
        closeQueueBtn: $('closeQueueBtn'),
        closeSearchBtn: $('closeSearchBtn'),
        closeStudioBtn: $('closeStudioBtn'),
        pickFilesBtn: $('pickFilesBtn'),
        pickFolderBtn: $('pickFolderBtn'),
        pickCoverBtn: $('pickCoverBtn'),
        pickLrcBtn: $('pickLrcBtn'),
        playlistList: $('playlistList'),
        queueCount: $('queueCount'),
        clearQueueBtn: $('clearQueueBtn'),
        autoOnlineToggle: $('autoOnlineToggle'),
        searchQueryInput: $('searchQueryInput'),
        runOnlineSearchBtn: $('runOnlineSearchBtn'),
        coverResults: $('coverResults'),
        coverResultCount: $('coverResultCount'),
        lrcResults: $('lrcResults'),
        lrcResultCount: $('lrcResultCount'),
        lrcTextarea: $('lrcTextarea'),
        applyLrcBtn: $('applyLrcBtn'),
        presetChips: $('presetChips'),
        presetName: $('presetName'),
        eqChips: $('eqChips'),
        eqDesc: $('eqDesc'),
        palChips: $('palChips'),
        palDesc: $('palDesc'),
        lyricFontChips: $('lyricFontChips'),
        lyricFontDesc: $('lyricFontDesc'),
        brightSlider: $('brightSlider'),
        brightVal: $('brightVal'),
        audioSlider: $('audioSlider'),
        audioVal: $('audioVal'),
        fieldSlider: $('fieldSlider'),
        fieldVal: $('fieldVal'),
        camDistSlider: $('camDistSlider'),
        camDistVal: $('camDistVal'),
        hzStyleChips: $('hzStyleChips'),
        hzStyleName: $('hzStyleName'),
        hzBarsSlider: $('hzBarsSlider'),
        hzBarsVal: $('hzBarsVal'),
        hzRingSlider: $('hzRingSlider'),
        hzRingVal: $('hzRingVal'),
        ringArcSlider: $('ringArcSlider'),
        ringArcVal: $('ringArcVal'),
        boltAmtSlider: $('boltAmtSlider'),
        boltAmtVal: $('boltAmtVal'),
        arcChaosSlider: $('arcChaosSlider'),
        arcChaosVal: $('arcChaosVal'),
        floorSpecSlider: $('floorSpecSlider'),
        floorSpecVal: $('floorSpecVal'),
        toggleHzDiscBtn: $('toggleHzDiscBtn'),
        toggleHzHudBtn: $('toggleHzHudBtn'),
        fileInput: $('fileInput'),
        folderInput: $('folderInput'),
        lrcInput: $('lrcInput'),
        coverInput: $('coverInput'),
        dropOverlay: $('dropOverlay'),
        vizToast: $('vizToast'),
    };

    // =========================================================================
    // 2. 全局状态 & Web Audio 图谱
    // =========================================================================
    const state = {
        tracks: [{ ...DEMO_TRACK }],
        currentIndex: 0,
        isPlaying: false,
        mode: '3d', // '3d' | 'fluid'
        presetIdx: 6, // 默认进入融合版 电弧 Hz（顶部一键切 方块场 / 电弧 Hz / 流体歌词）
        hzBars: 96,
        hzRingAmt: 1.00,
        ringArcAmt: 1.00,
        boltAmt: 0.75,
        arcChaos: 1.00,
        floorSpecAmt: 0.45,
        showHzDisc: true,
        showHzHud: true,
        palette: 'cover',
        eq: 'flat',
        bright: 1.05,
        saturate: 1.45,
        audioGain: 1.20,
        fieldScale: 1.00,
        camRadius: 10.4,
        fov: 46,
        camTheta: 0,
        camPhi: 0.34,
        camTargetY: 0.30,
        velTheta: 0,
        velPhi: 0,
        dragging: false,
        resetAnim: null,
        autoOnline: true,
        loopMode: 'list',
        volume: 0.82,
        muted: false,
        isDraggingProgress: false,
        activeLyricIdx: -1,
        likedIds: new Set(),
        // 提取自当前封面的 4 组颜色（同时供流体着色器与 3D 主题色使用）
        coverColors: ['#d9468f', '#6366f1', '#1d4ed8', '#ec4899'],
        coverMain: '#f472b6',
        coverSecond: '#38bdf8',
    };

    const audio = new Audio();
    audio.crossOrigin = 'anonymous';
    audio.preload = 'metadata';
    audio.volume = state.volume;

    let audioCtx = null;
    let sourceNode = null;
    let eqLow = null;
    let eqMid = null;
    let eqHigh = null;
    let analyser = null;
    let freqData = null;
    let timeData = null;

    // 128x2 实时音频纹理（Row 0: 对数 Hz 频谱 R=平滑 G=峰值帽; Row 1: 实时示波波形）
    const AUDIO_BINS = 128;
    const audioTexData = new Uint8Array(AUDIO_BINS * 2 * 4);
    const audioDataTex = new THREE.DataTexture(audioTexData, AUDIO_BINS, 2, THREE.RGBAFormat, THREE.UnsignedByteType);
    audioDataTex.minFilter = THREE.LinearFilter;
    audioDataTex.magFilter = THREE.LinearFilter;
    audioDataTex.wrapS = THREE.ClampToEdgeWrapping;
    audioDataTex.wrapT = THREE.ClampToEdgeWrapping;
    audioDataTex.needsUpdate = true;
    const specSmooth = new Float32Array(AUDIO_BINS);
    const specPeak   = new Float32Array(AUDIO_BINS);
    let telemetryTick = 0;

    function ensureAudioGraph() {
        if (audioCtx) {
            if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
            return;
        }
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return;
        audioCtx = new Ctx();
        sourceNode = audioCtx.createMediaElementSource(audio);

        eqLow = audioCtx.createBiquadFilter();
        eqLow.type = 'lowshelf';
        eqLow.frequency.value = 110;

        eqMid = audioCtx.createBiquadFilter();
        eqMid.type = 'peaking';
        eqMid.frequency.value = 1400;
        eqMid.Q.value = 1.1;

        eqHigh = audioCtx.createBiquadFilter();
        eqHigh.type = 'highshelf';
        eqHigh.frequency.value = 8500;

        analyser = audioCtx.createAnalyser();
        analyser.fftSize = 2048;
        analyser.smoothingTimeConstant = 0.72;

        sourceNode.connect(eqLow);
        eqLow.connect(eqMid);
        eqMid.connect(eqHigh);
        eqHigh.connect(analyser);
        analyser.connect(audioCtx.destination);

        freqData = new Uint8Array(analyser.frequencyBinCount);
        timeData = new Uint8Array(analyser.fftSize);
        applyEqPreset(state.eq);
    }

    function applyEqPreset(key) {
        const p = EQ_PRESETS[key] || EQ_PRESETS.flat;
        state.eq = key;
        els.eqDesc.textContent = p.desc;
        if (eqLow && eqMid && eqHigh && audioCtx) {
            const t = audioCtx.currentTime;
            eqLow.gain.setTargetAtTime(p.low, t, 0.04);
            eqMid.gain.setTargetAtTime(p.mid, t, 0.04);
            eqHigh.gain.setTargetAtTime(p.high, t, 0.04);
        }
        els.eqChips.querySelectorAll('.s-chip').forEach((b) => b.classList.toggle('is-active', b.dataset.eq === key));
    }

    // =========================================================================
    // 3. QueMusic 音频特征提取（四频段峰值自适应归一化 + 非对称 EMA + 双槽涟漪）
    // =========================================================================
    const aud = {
        low: 0, mid: 0, high: 0, air: 0, level: 0, beat: 0,
        bassPeak: 0.08, midPeak: 0.07, trebPeak: 0.05, airPeak: 0.05,
        onsetPeak: 0.12,
        ripA: new THREE.Vector4(0, 0, -99, 0),
        ripB: new THREE.Vector4(0, 0, -99, 0),
        ripLast: -9,
    };

    function asymEma(prev, next, attack, release, dt) {
        const k = next > prev ? attack : release;
        return prev + (next - prev) * (1 - Math.pow(1 - k, dt * 60));
    }

    function updateAudioFeatures(animTime, dt) {
        let domFreq = 0;
        let maxRaw = 0;

        if (analyser && freqData && state.isPlaying) {
            analyser.getByteFrequencyData(freqData);
            if (timeData) analyser.getByteTimeDomainData(timeData);
            const n = freqData.length;
            const nyquist = (audioCtx ? audioCtx.sampleRate : 44100) / 2;

            // 主频检测
            let maxIdx = 0;
            for (let i = 1; i < n * 0.65; i++) {
                if (freqData[i] > maxRaw) { maxRaw = freqData[i]; maxIdx = i; }
            }
            domFreq = Math.round((maxIdx / n) * nyquist);

            // 写入 128-bin 对数 Hz 频谱到 DataTexture Row 0
            const logMin = Math.log(30);
            const logMax = Math.log(Math.min(16000, nyquist));
            for (let i = 0; i < AUDIO_BINS; i++) {
                const f0 = Math.exp(logMin + (i / AUDIO_BINS) * (logMax - logMin));
                const f1 = Math.exp(logMin + ((i + 1) / AUDIO_BINS) * (logMax - logMin));
                const b0 = Math.max(0, Math.floor((f0 / nyquist) * n));
                const b1 = Math.min(n - 1, Math.max(b0, Math.ceil((f1 / nyquist) * n)));
                let pk = 0;
                for (let b = b0; b <= b1; b++) if (freqData[b] > pk) pk = freqData[b];
                const tilt = 0.84 + (i / AUDIO_BINS) * 0.48;
                const val = Math.min(1.0, (pk / 255) * tilt * state.audioGain);
                specSmooth[i] += (val - specSmooth[i]) * (val > specSmooth[i] ? 0.42 : 0.16);
                specPeak[i] = Math.max(specSmooth[i], specPeak[i] - 0.008);
                const off = i * 4;
                audioTexData[off]     = Math.round(specSmooth[i] * 255);
                audioTexData[off + 1] = Math.round(specPeak[i] * 255);
                audioTexData[off + 2] = 0;
                audioTexData[off + 3] = 255;
            }
            // 写入实时时域波形到 DataTexture Row 1
            if (timeData) {
                const row1 = AUDIO_BINS * 4;
                for (let i = 0; i < AUDIO_BINS; i++) {
                    const ti = Math.floor((i / AUDIO_BINS) * timeData.length);
                    const wv = timeData[ti];
                    const off = row1 + i * 4;
                    audioTexData[off] = wv;
                    audioTexData[off + 1] = wv;
                    audioTexData[off + 2] = wv;
                    audioTexData[off + 3] = 255;
                }
            }
            audioDataTex.needsUpdate = true;

            const avg = (s, e) => {
                let sum = 0, cnt = 0;
                for (let i = s; i < e && i < n; i++) { sum += freqData[i] / 255; cnt++; }
                return cnt ? sum / cnt : 0;
            };
            const rawBass = avg(1, 14);
            const rawMid  = avg(14, 64);
            const rawHigh = avg(64, 190);
            const rawAir  = avg(190, 420);

            aud.bassPeak = Math.max(0.06, aud.bassPeak * 0.994, rawBass);
            aud.midPeak  = Math.max(0.05, aud.midPeak  * 0.993, rawMid);
            aud.trebPeak = Math.max(0.04, aud.trebPeak * 0.992, rawHigh);
            aud.airPeak  = Math.max(0.03, aud.airPeak  * 0.995, rawAir);

            const nb = Math.min(1, Math.pow(rawBass / aud.bassPeak, 0.78));
            const nm = Math.min(1, Math.pow(rawMid  / aud.midPeak,  0.86));
            const nh = Math.min(1, Math.pow(rawHigh / aud.trebPeak, 0.92));
            const ne = Math.min(1, Math.pow(rawAir  / aud.airPeak,  0.82));

            aud.low  = asymEma(aud.low,  nb, 0.30, 0.08, dt);
            aud.mid  = asymEma(aud.mid,  nm, 0.20, 0.065, dt);
            aud.high = asymEma(aud.high, nh, 0.20, 0.06, dt);
            aud.air  = asymEma(aud.air,  ne, 0.18, 0.06, dt);
            aud.level = (aud.low + aud.mid + aud.high + aud.air) * 0.25;

            if (nb > aud.onsetPeak * 1.15 && nb > 0.32) {
                aud.beat = Math.max(aud.beat, Math.min(1.0, nb * 1.08));
                aud.onsetPeak = nb;
            }
            if (aud.beat > 0.54 && animTime - aud.ripLast > 1.75) {
                aud.ripLast = animTime;
                const ang = animTime * 2.39996;
                const rr = 1.4 + Math.abs(Math.sin(animTime * 1.7)) * 5.2;
                const v = new THREE.Vector4(Math.cos(ang) * rr, Math.sin(ang) * rr, animTime, Math.min(1.0, 0.55 + aud.beat * 0.65));
                if (aud.ripA.z < aud.ripB.z) aud.ripA.copy(v);
                else aud.ripB.copy(v);
            }
            aud.onsetPeak = Math.max(0.10, aud.onsetPeak * Math.pow(0.90, dt * 16));
        } else {
            // 暂停时的温柔待机频谱 + 轻呼吸示波，让环绕 Hz 和雷电电流静态也活着！
            const row1 = AUDIO_BINS * 4;
            for (let i = 0; i < AUDIO_BINS; i++) {
                const t = i / AUDIO_BINS;
                const idleS = 0.08 + 0.07 * Math.abs(Math.sin(animTime * 1.6 + t * 9.0) * Math.cos(animTime * 0.8 - t * 4.5));
                specSmooth[i] += (idleS - specSmooth[i]) * 0.08;
                specPeak[i] = Math.max(specSmooth[i], specPeak[i] * 0.97);
                const off = i * 4;
                audioTexData[off]     = Math.round(specSmooth[i] * 255);
                audioTexData[off + 1] = Math.round(specPeak[i] * 255);
                audioTexData[off + 2] = 0;
                audioTexData[off + 3] = 255;

                const wv = Math.round((0.5 + 0.14 * Math.sin(animTime * 3.8 + t * 14.0) * Math.sin(t * Math.PI)) * 255);
                const wOff = row1 + i * 4;
                audioTexData[wOff] = wv; audioTexData[wOff + 1] = wv; audioTexData[wOff + 2] = wv; audioTexData[wOff + 3] = 255;
            }
            audioDataTex.needsUpdate = true;

            const dec = 1 - Math.pow(0.18, dt * 60);
            aud.low  += (0.14 - aud.low)  * dec;
            aud.mid  += (0.10 - aud.mid)  * dec;
            aud.high += (0.08 - aud.high) * dec;
            aud.air  += (0.06 - aud.air)  * dec;
            aud.level = (aud.low + aud.mid + aud.high + aud.air) * 0.25;
        }
        aud.beat *= Math.pow(0.36, dt);
        if (aud.beat < 0.002) aud.beat = 0;

        // 实时 Hz / dB 顶栏遥测更新
        telemetryTick++;
        if (telemetryTick % 4 === 0 && els.hzPeakVal) {
            if (state.isPlaying) {
                els.hzPeakVal.textContent = domFreq >= 1000 ? `${(domFreq / 1000).toFixed(2)} kHz` : `${domFreq} Hz`;
                els.hzDbVal.textContent = maxRaw > 1 ? `${(20 * Math.log10(maxRaw / 255)).toFixed(1)} dB` : '-∞ dB';
                els.hzBandsVal.textContent = `${Math.round(aud.low * 99)} / ${Math.round(aud.mid * 99)} / ${Math.round(aud.high * 99)}`;
                els.hzDot.style.transform = `scale(${(1 + aud.beat * 0.7).toFixed(2)})`;
            } else {
                els.hzPeakVal.textContent = 'STANDBY';
                els.hzDbVal.textContent = '-∞ dB';
                els.hzBandsVal.textContent = '0 / 0 / 0';
                els.hzDot.style.transform = 'scale(1)';
            }
        }
    }

    // =========================================================================
    // 4. WebGL 着色器库（QueMusic 移植版：方块场 / 平面星空 / 舞台 / 虚空 / 流体渐变 + 3D 点云）
    // =========================================================================
    const FULLSCREEN_VERT = `
        varying vec2 vUv;
        void main() {
            vUv = uv;
            gl_Position = vec4(position.xy, 0.0, 1.0);
        }
    `;

    // ① QueMusic 预设 0：DDA 实时光线步进 3D 立方体音域地形 + 浮空方块 + 节拍涟漪 + 顶面发光描边
    const BG_CUBES_FRAG = `
        precision highp float;
        varying vec2 vUv;
        uniform vec3  uColor;
        uniform vec3  uColor2;
        uniform vec2  uResolution;
        uniform float uCamTheta;
        uniform float uCamPhi;
        uniform float uTime;
        uniform float uLow;
        uniform float uMid;
        uniform float uHigh;
        uniform float uAir;
        uniform float uLevel;
        uniform float uBright;
        uniform float uAudio;
        uniform float uField;
        uniform float uCamRadius;
        uniform float uFocal;
        uniform float uCamTargetY;
        uniform float uBeat;
        uniform vec4  uRipA;
        uniform vec4  uRipB;

        const float kBaseY = -2.30;
        const float kMaxH = 2.45;
        const float kRMax = 10.6;
        const float kBoxFill = 0.85;

        float hash21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        vec2 hash22(float k) { return vec2(hash21(vec2(k, 1.7)), hash21(vec2(k, 9.3))); }

        float vnoise(vec2 p) {
            vec2 i = floor(p), f = fract(p);
            vec2 u = f * f * (3.0 - 2.0 * f);
            return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
                       mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x), u.y);
        }

        mat3 lookAt(vec3 ro, vec3 ta) {
            vec3 cw = normalize(ta - ro);
            vec3 cu = normalize(cross(cw, vec3(0.0, 1.0, 0.0)));
            return mat3(cu, cross(cu, cw), cw);
        }

        vec3 rippleAt(vec2 q) {
            vec3 acc = vec3(0.0);
            for (int s = 0; s < 2; s++) {
                vec4 rp = (s == 0) ? uRipA : uRipB;
                if (rp.w < 0.01) continue;
                float age = uTime - rp.z;
                if (age < 0.0 || age > 4.8) continue;
                float d = length(q - rp.xy) - age * 2.30;
                float prof = exp(-d * d / (0.95 * 0.95));
                float fade = exp(-age * 2.30 / 8.0) * (1.0 - smoothstep(2.10, 4.80, age));
                float p = prof * fade * rp.w;
                acc += vec3(p * 0.58, p * 1.30, 0.0);
            }
            return acc;
        }

        float columnHeight(vec2 idx, float cell, out float rndOut) {
            vec2 p = idx * cell;
            float r = length(p);
            float rnd = hash21(idx + 0.5);
            rndOut = rnd;
            if (r > kRMax) return 0.0;

            float fall = smoothstep(kRMax, kRMax * 0.42, r);
            float aud = max(uAudio, 0.0);

            float dome = smoothstep(5.0, 0.0, r) * (0.55 + 0.45 * vnoise(p * 0.22));
            float nb = vnoise(p * 0.62 - vec2(0.0, uTime * 0.10)) * 2.0 - 1.0;
            float ring = smoothstep(8.2, 1.2, r + nb * 1.7);
            float gate = smoothstep(0.0, 1.0, rnd + clamp(uAudio, 0.0, 2.0) * 0.28);
            float hills = vnoise(p * 0.34 + vec2(uTime * 0.05, 0.0));
            float flow = max(0.0, sin(p.x * 1.05 + p.y * 1.05 + vnoise(p * 0.5) * 2.4 - uTime * 2.2));
            float spike = (rnd > 0.80) ? smoothstep(3.0, 8.0, r) * fract(rnd * 7.7) : 0.0;

            float sb = clamp(uLow * 0.30 + uBeat * 0.55, 0.0, 1.30);
            float ba = clamp(uLow * 0.85 + uBeat * 0.45, 0.0, 1.40);
            float lm = clamp(uMid * 0.55 + uLow * 0.25, 0.0, 1.20);
            float md = clamp(uMid * 0.95, 0.0, 1.20);
            float hm = clamp(uHigh * 0.75 + uMid * 0.20, 0.0, 1.20);

            float e = dome * 1.25 * sb
                    + ring * 1.95 * ba * gate
                    + hills * 0.85 * lm
                    + flow * 1.25 * md
                    + spike * 1.30 * hm;
            e = max(0.0, e * aud - 0.16);
            if (rnd > 0.988) e += 2.0 * uLevel * aud;

            float idle = mix(vnoise(p * 0.30 + vec2(uTime * 0.05, 0.0)),
                             sin(p.x * 0.55 + p.y * 0.42 - uTime * 0.55) * 0.5 + 0.5, 0.45) * 0.22;
            e += idle + rippleAt(p).x * 0.85;
            e = kMaxH * (1.0 - exp(-e * 0.85 / kMaxH));
            return e * fall;
        }

        void floatBlock(int b, out vec3 c, out float s, out float rot) {
            vec2 h = hash22(float(b) * 3.77);
            float ang = uTime * 0.22 + h.x * 6.2832;
            float rad = 2.2 + h.y * 5.4;
            c = vec3(-1.6 - (0.35 + h.x * 0.85) * rad,
                     kBaseY + 1.55 + h.x * 1.70 + sin(uTime * 0.55 + h.y * 6.2832) * 0.20 + uBeat * 0.75,
                     cos(ang) * rad * 0.85);
            s = (0.115 + h.y * 0.155) * (0.58 + 0.72 * clamp(uBeat, 0.0, 1.0));
            rot = uTime * (0.16 + h.x * 0.22) + h.y * 6.2832;
        }

        float topEdge(vec2 luv) {
            float e = smoothstep(0.075, 0.020, luv.x) + smoothstep(0.925, 0.980, luv.x)
                    + smoothstep(0.075, 0.020, luv.y) + smoothstep(0.925, 0.980, luv.y);
            return min(e, 1.0);
        }

        void main() {
            vec2 sp = (vUv * uResolution * 2.0 - uResolution) / max(uResolution.y, 1.0);
            float fs = clamp(uField, 0.45, 2.0);
            float cell = 0.300 / fs;
            float rmax = kRMax * fs;

            vec3 ta = vec3(0.0, uCamTargetY + 0.75 * uLevel, 0.0);
            vec3 ro = ta + uCamRadius * vec3(cos(uCamPhi) * cos(uCamTheta), sin(uCamPhi), cos(uCamPhi) * sin(uCamTheta));
            mat3 cb = lookAt(ro, ta);
            vec3 rd = normalize(cb * vec3(sp, max(uFocal, 0.6)));
            vec3 safeRd = vec3(
                abs(rd.x) < 1e-5 ? (rd.x >= 0.0 ? 1e-5 : -1e-5) : rd.x,
                abs(rd.y) < 1e-5 ? (rd.y >= 0.0 ? 1e-5 : -1e-5) : rd.y,
                abs(rd.z) < 1e-5 ? (rd.z >= 0.0 ? 1e-5 : -1e-5) : rd.z
            );

            vec3 base = uColor;
            vec3 acc = mix(uColor2, vec3(1.0), 0.14);
            vec3 hot = mix(acc, vec3(1.0), 0.42);
            vec3 body = vec3(0.012, 0.018, 0.032) + base * 0.026;
            vec3 kLight = normalize(vec3(0.35, 0.80, 0.45));

            vec3 col = vec3(0.0);
            float alpha = 0.0;
            float tMax = 1e3;

            // ① 浮空方块
            float ft = 1e3;
            vec3 fn = vec3(0.0, 1.0, 0.0);
            vec2 fuv = vec2(0.5);
            int fHit = -1;
            for (int b = 0; b < 12; b++) {
                vec3 bc; float bs; float brot;
                floatBlock(b, bc, bs, brot);
                float ca = cos(brot), sa = sin(brot);
                vec3 o = ro - bc;
                vec3 d = safeRd;
                o.xz = vec2(o.x * ca + o.z * sa, -o.x * sa + o.z * ca);
                d.xz = vec2(d.x * ca + d.z * sa, -d.x * sa + d.z * ca);
                vec3 sd = vec3(abs(d.x)<1e-5?1e-5:d.x, abs(d.y)<1e-5?1e-5:d.y, abs(d.z)<1e-5?1e-5:d.z);
                vec3 inv = 1.0 / sd;
                vec3 a = (-bs - o) * inv;
                vec3 k = (bs - o) * inv;
                vec3 lo = min(a, k), hi = max(a, k);
                float t0 = max(max(lo.x, lo.y), lo.z);
                float t1 = min(min(hi.x, hi.y), hi.z);
                if (t0 <= t1 && t1 > 0.4 && t0 < tMax) {
                    float th = max(t0, 0.4);
                    tMax = th; fHit = b; ft = th;
                    vec3 pn = o + sd * th;
                    vec3 an = abs(pn) / max(bs, 1e-4);
                    fn = (an.x > an.y && an.x > an.z) ? vec3(sign(pn.x), 0.0, 0.0)
                         : (an.y > an.z) ? vec3(0.0, sign(pn.y), 0.0) : vec3(0.0, 0.0, sign(pn.z));
                    fn.xz = vec2(fn.x * ca - fn.z * sa, fn.x * sa + fn.z * ca);
                    fuv = (an.y > an.z && an.y > an.x) ? pn.xz : (an.x > an.z ? pn.zy : pn.xy);
                    fuv = fuv / max(bs, 1e-4) * 0.5 + 0.5;
                }
            }

            // ② DDA 逐格真盒子求交
            const float bh = 0.5 * kBoxFill;
            float tHit = 1e3;
            vec3 nHit = vec3(0.0, 1.0, 0.0);
            vec2 luv = vec2(0.5);
            float hHit = 0.0;
            float rndHit = 0.0;

            vec2 rdd = safeRd.xz / cell;
            float lim = rmax + cell;
            vec3 blo = vec3(-lim, kBaseY, -lim);
            vec3 bhi = vec3(lim, kBaseY + kMaxH + 0.05, lim);
            vec3 ia = (blo - ro) / safeRd, ib = (bhi - ro) / safeRd;
            vec3 l2 = min(ia, ib), h2 = max(ia, ib);
            float te = max(max(l2.x, l2.y), l2.z);
            float tx = min(min(h2.x, h2.y), h2.z);
            te = max(te, 0.35);

            if (te < tx && te < tMax) {
                vec3 ps = ro + safeRd * te;
                vec2 rid = ps.xz / cell;
                float fi = floor(rid.x), fj = floor(rid.y);
                float si = rdd.x > 0.0 ? 1.0 : -1.0;
                float sj = rdd.y > 0.0 ? 1.0 : -1.0;
                float t = te;
                for (int st = 0; st < 140; st++) {
                    if (t > tx || t > tMax) break;
                    float rnd;
                    vec2 cc = vec2(fi + 0.5, fj + 0.5);
                    float h = columnHeight(cc, cell, rnd);
                    if (h > 1e-3) {
                        float y0 = kBaseY, y1 = kBaseY + h;
                        vec2 sa2 = (cc - bh - rid) / rdd + te;
                        vec2 sb2 = (cc + bh - rid) / rdd + te;
                        vec2 mn = min(sa2, sb2), mx = max(sa2, sb2);
                        float x0 = max(mn.x, mn.y), x1 = min(mx.x, mx.y);
                        float ya = (y0 - ro.y) / safeRd.y, yb = (y1 - ro.y) / safeRd.y;
                        float ylo = min(ya, yb), yhi = max(ya, yb);
                        float t0 = max(x0, ylo), t1 = min(x1, yhi);
                        if (t0 <= t1 && t0 >= t - 1e-4 && t1 > 0.35 && t0 < tMax) {
                            float th = max(t0, 0.35);
                            if (x0 > ylo) {
                                nHit = (mn.x > mn.y) ? vec3(rdd.x > 0.0 ? -1.0 : 1.0, 0.0, 0.0)
                                                     : vec3(0.0, 0.0, rdd.y > 0.0 ? -1.0 : 1.0);
                            } else {
                                nHit = vec3(0.0, safeRd.y > 0.0 ? -1.0 : 1.0, 0.0);
                            }
                            tHit = th; hHit = h; rndHit = rnd;
                            vec3 ph = ro + safeRd * th;
                            vec2 f = ph.xz / cell - cc;
                            luv = nHit.y > 0.5 ? (f / kBoxFill + 0.5)
                                               : (abs(nHit.x) > 0.5 ? vec2(f.y / kBoxFill + 0.5, 0.0)
                                                                    : vec2(f.x / kBoxFill + 0.5, 0.0));
                            break;
                        }
                    }
                    float tNextX = te + (fi + (si > 0.0 ? 1.0 : 0.0) - rid.x) / rdd.x;
                    float tNextY = te + (fj + (sj > 0.0 ? 1.0 : 0.0) - rid.y) / rdd.y;
                    if (tNextX < tNextY) { t = tNextX; fi += si; }
                    else { t = tNextY; fj += sj; }
                }
            }

            // ③ 着色
            if (fHit >= 0 && ft <= tHit) {
                float rnd = hash21(vec2(float(fHit) * 5.31, 2.0));
                vec3 glow = mix(mix(base, acc, 0.45), mix(acc, hot, 0.5), 0.30 + fract(rnd * 11.0) * 0.55);
                float lum = 0.85 + 0.45 * max(dot(fn, kLight), 0.0);
                if (fn.y > 0.5) {
                    col = body + glow * uBright * lum + mix(glow, hot, 0.50) * topEdge(fuv) * 1.1 * uBright;
                } else {
                    float side = mix(0.32, 1.0, fuv.y);
                    col = body * side + glow * uBright * lum * side * 1.15;
                    col += glow * smoothstep(0.10, 0.0, 1.0 - fuv.y) * 0.55 * uBright;
                }
                alpha = 0.96;
            } else if (tHit < 1e3) {
                vec3 ph = ro + safeRd * tHit;
                vec2 q = ph.xz;
                float r = length(q);
                float normE = clamp((hHit - 0.25) / 1.65, 0.0, 1.0);
                float relY = clamp((ph.y - kBaseY) / max(hHit, 1e-3), 0.0, 1.0);
                bool isTop = nHit.y > 0.5;

                float centerMix = 1.0 - clamp(r / (rmax * 0.95), 0.0, 1.0);
                vec3 glow = mix(mix(base, acc, 0.35), mix(acc, hot, 0.50),
                                clamp(centerMix * 0.85 + fract(rndHit * 11.0) * 0.20, 0.0, 1.0));
                float distFade = 1.0 - smoothstep(rmax * 0.75, rmax, r);
                vec3 rip = rippleAt(q);
                vec3 ripCol = mix(uColor2, vec3(1.0), 0.35);
                glow = mix(glow, ripCol, clamp(rip.y * 0.85, 0.0, 0.85));

                vec3 lit = mix(body, glow, smoothstep(0.08, 0.70, normE));
                float lum = 0.74 + 0.55 * max(dot(nHit, kLight), 0.0);
                vec3 c;
                if (isTop) {
                    float topI = smoothstep(0.08, 0.48, normE);
                    c = body + lit * 0.78 * topI * uBright * lum;
                    c += mix(lit, hot, 0.48) * topEdge(luv) * 1.15 * uBright * smoothstep(0.02, 0.38, normE);
                    c += mix(lit, hot, 0.65) * pow(normE, 2.0) * 0.30 * uBright;
                    if (fract(rndHit * 53.0) > 0.980) {
                        float tw = 0.5 + 0.5 * sin(uTime * 30.0 + rndHit * 90.0);
                        c += mix(vec3(1.0), vec3(0.55, 1.0, 1.0), rndHit) * tw * (0.25 + uAir * 0.85);
                    }
                } else {
                    float side = smoothstep(0.45, 0.0, 1.0 - relY) * smoothstep(0.04, 0.52, normE);
                    c = mix(body * mix(0.45, 1.0, relY), lit * 0.92 * uBright * lum, side * 1.32);
                    c += lit * smoothstep(0.05, 0.0, 1.0 - relY) * smoothstep(0.10, 0.58, normE) * uBright;
                }
                c += ripCol * rip.y * 0.45;
                c = mix(c, mix(body, glow, 0.35) * 0.6, smoothstep(rmax * 0.60, rmax * 1.05, r) * 0.55);
                col = c;
                alpha = distFade;
            }

            // ④ 天空渐变 + 地平线辉光 + 稀疏星点
            if (alpha < 0.999) {
                float hUp = rd.y * 0.5 + 0.5;
                vec3 sky = mix(vec3(0.022, 0.028, 0.052) * uBright,
                               vec3(0.005, 0.007, 0.016) * uBright, smoothstep(0.24, 0.95, hUp));
                sky += uColor2 * pow(max(0.0, 1.0 - abs(rd.y) * 2.2), 3.0) * 0.17 * uBright;
                sky += uColor * pow(max(0.0, 1.0 - abs(rd.y) * 3.4), 5.0) * 0.12 * uBright;
                vec2 sq = rd.xz / max(0.35, abs(rd.y) + 0.45) * 3.0;
                vec2 gi = floor(sq * 5.0), gf = fract(sq * 5.0) - 0.5;
                float sh = hash21(gi);
                if (sh > 0.88 && rd.y > -0.02) {
                    vec2 off = (vec2(hash21(gi + 3.1), hash21(gi + 7.7)) - 0.5) * 0.6;
                    float d = length(gf - off);
                    sky += mix(uColor, vec3(0.85, 0.92, 1.0), 0.5) * exp(-d * d * 90.0) * (sh - 0.88) * 9.0 * smoothstep(0.0, 0.25, rd.y);
                }
                col = mix(sky, col, alpha);
            }
            gl_FragColor = vec4(col, 1.0);
        }
    `;

    // ② QueMusic 预设 1：平面星空（5 层视差星点 + FBM 银河带 + 十字星芒）
    const BG_STARS_FRAG = `
        precision highp float;
        varying vec2 vUv;
        uniform vec3  uColor;
        uniform vec3  uColor2;
        uniform vec2  uResolution;
        uniform float uCamTheta;
        uniform float uCamPhi;
        uniform float uTime;
        uniform float uLevel;
        uniform float uBright;
        uniform float uSaturate;
        uniform float uAudio;

        float hash13(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
        vec2 hash23(vec3 c) { float h = hash13(c); return fract(vec2(h, h * 7.31)); }
        float h21f(vec2 p) {
            p = fract(p * vec2(123.34, 456.21));
            p += dot(p, p + 45.32);
            return fract(p.x * p.y);
        }
        float fbm2(vec2 p) {
            float a = 0.5, s = 0.0;
            for (int k = 0; k < 3; k++) {
                vec2 i = floor(p), f = fract(p);
                f = f * f * (3.0 - 2.0 * f);
                s += a * mix(mix(h21f(i), h21f(i + vec2(1.0, 0.0)), f.x),
                             mix(h21f(i + vec2(0.0, 1.0)), h21f(i + vec2(1.0, 1.0)), f.x), f.y);
                p = p * 2.07 + 11.3;
                a *= 0.5;
            }
            return s;
        }

        void main() {
            vec2 uv = (vUv * uResolution * 2.0 - uResolution) / max(uResolution.y, 1.0);
            float aspect = uResolution.x / max(uResolution.y, 1.0);
            vec2 sp = vec2(uv.x * aspect, uv.y);
            vec3 col = vec3(0.0);

            float band = exp(-pow((sp.y - 0.35 * sp.x + 0.15) / 0.42, 2.0));
            vec2 nq = sp * 2.5 + vec2(uCamTheta * 0.50, (uCamPhi - 0.30) * 0.80) + vec2(0.0, uTime * 0.020);
            float grain = pow(fbm2(nq + fbm2(nq * 1.35 + 3.7) * 1.10), 1.6);
            col += mix(uColor, uColor2, 0.6) * band * (0.30 + 0.90 * grain) * 0.18 * (0.55 + 0.85 * uLevel * uAudio);

            for (int L = 0; L < 5; L++) {
                float fl = float(L);
                float depth = 0.35 + 0.75 * fl;
                float scale = 30.0 / depth;
                vec2 q = sp * scale + vec2(uCamTheta, uCamPhi - 0.30) * 6.0 + uTime * vec2(0.10, -0.07);
                vec2 ip = floor(q);
                vec2 fp = fract(q) - 0.5;
                float h = hash13(vec3(ip, fl * 3.13));
                if (h > 0.78) {
                    vec2 off = (hash23(vec3(ip, fl * 5.7)) - 0.5) * 0.72;
                    float d = length(fp - off);
                    float rad = 0.05 + 0.045 * fract(h * 9.13);
                    float tw = 0.65 + 0.35 * sin(uTime * (1.3 + 2.0 * h) + h * 33.0);
                    col += mix(uColor2, vec3(1.0), 0.45 + 0.45 * fract(h * 3.1))
                           * pow(max(0.0, 1.0 - d / rad), 4.0)
                           * (0.45 + 0.85 * uLevel * uAudio) * tw * (1.0 - fl * 0.13);
                    if (h > 0.988) {
                        float flare = pow(max(0.0, 1.0 - abs(fp.x - off.x) * 30.0), 3.0) * exp(-abs(fp.y - off.y) * 3.2)
                                    + pow(max(0.0, 1.0 - abs(fp.y - off.y) * 30.0), 3.0) * exp(-abs(fp.x - off.x) * 3.2);
                        col += vec3(1.0) * flare * (0.35 + 0.75 * uLevel * uAudio);
                    }
                }
            }
            col *= uBright * 1.4;
            float lum = dot(col, vec3(0.299, 0.587, 0.114));
            col = mix(vec3(lum), col, clamp(uSaturate, 1.0, 2.2));
            col = col / (1.0 + col) * 1.7;
            col *= clamp(1.0 - 0.26 * dot(uv, uv), 0.3, 1.0);
            gl_FragColor = vec4(pow(max(col, 0.0), vec3(0.4545)), 1.0);
        }
    `;

    // ③ QueMusic 预设 2/3/4 底色：深邃虚空星云（配合 3D 点云星尘/光隧/星环）
    const BG_VOID_FRAG = `
        precision highp float;
        varying vec2 vUv;
        uniform vec3  uColor;
        uniform vec3  uColor2;
        uniform vec2  uResolution;
        uniform float uLevel;
        uniform float uBright;

        void main() {
            vec2 uv = (vUv * uResolution * 2.0 - uResolution) / max(uResolution.y, 1.0);
            float r = length(uv);
            vec3 col = mix(vec3(0.025, 0.028, 0.055), vec3(0.004, 0.006, 0.014), smoothstep(0.0, 1.4, r));
            col += uColor * exp(-r * r * 1.6) * (0.14 + uLevel * 0.22) * uBright;
            col += uColor2 * exp(-pow(r - 0.55, 2.0) * 4.5) * (0.08 + uLevel * 0.14) * uBright;
            gl_FragColor = vec4(col, 1.0);
        }
    `;

    // ④ QueMusic 预设 5：光晕舞台（照亮圆台 + 6 条旋转霓虹丝环）
    const BG_STAGE_FRAG = `
        precision highp float;
        varying vec2 vUv;
        uniform vec3  uColor;
        uniform vec3  uColor2;
        uniform vec2  uResolution;
        uniform float uCamTheta;
        uniform float uCamPhi;
        uniform float uTime;
        uniform float uAir;
        uniform float uLevel;
        uniform float uBright;
        uniform float uField;
        uniform float uCamRadius;
        uniform float uFocal;
        uniform float uCamTargetY;

        const float kFloorY = -2.05;
        const float kFloorR = 8.6;

        mat3 lookAt(vec3 ro, vec3 ta) {
            vec3 cw = normalize(ta - ro);
            vec3 cu = normalize(cross(cw, vec3(0.0, 1.0, 0.0)));
            return mat3(cu, cross(cu, cw), cw);
        }
        float sdCylinder(vec3 p, float r, float h) {
            vec2 d = vec2(length(p.xz) - r, abs(p.y) - h);
            return min(max(d.x, d.y), 0.0) + length(max(d, 0.0));
        }
        float sdTorus(vec3 p, float R, float r) {
            return length(vec2(length(p.xz) - R, p.y)) - r;
        }
        vec2 rot2(vec2 v, float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c) * v; }
        float hash11(float k) { return fract(sin(k * 127.1) * 43758.5453); }

        float mapStage(vec3 p, out float ring) {
            float d = sdCylinder(p - vec3(0.0, kFloorY + 0.34, 0.0), 1.90 * uField, 0.34);
            d = min(d, sdCylinder(p - vec3(0.0, kFloorY + 0.62, 0.0), 1.35 * uField, 0.14));
            ring = 0.0;
            for (int i = 0; i < 6; i++) {
                float fi = float(i);
                float h1 = hash11(fi + 1.7), h2 = hash11(fi * 3.1 + 5.3), h3 = hash11(fi * 7.7 + 9.1);
                float R = (0.55 + h1 * 1.35) * uField;
                float rr = (0.022 + h2 * 0.024) * (1.0 + 0.35 * uAir) + 0.016;
                float ang = uTime * (0.25 + h3 * 0.35) + h1 * 6.2832;
                float yy = kFloorY + 1.0 + h2 * 1.85 + 0.18 * sin(uTime * (0.6 + h3) + fi * 2.1);
                float rad = 1.0 + h3 * 2.3;
                vec3 c = vec3(cos(ang) * rad, yy, sin(ang) * rad * 0.85);
                vec3 q = p - c;
                q.xz = rot2(q.xz, -ang * 1.6 + fi);
                q.yz = rot2(q.yz, (h1 - 0.5) * 1.1 + 0.18 * sin(uTime * 0.5 + fi));
                q.xy = rot2(q.xy, (h3 - 0.5) * 0.9);
                float dt = sdTorus(q, R, rr);
                if (dt < d) { d = dt; ring = 1.0; }
            }
            return d;
        }

        void main() {
            vec2 sp = (vUv * uResolution * 2.0 - uResolution) / max(uResolution.y, 1.0);
            vec3 ta = vec3(0.0, uCamTargetY + 0.55 * uLevel, 0.0);
            vec3 ro = ta + uCamRadius * vec3(cos(uCamPhi) * cos(uCamTheta), sin(uCamPhi), cos(uCamPhi) * sin(uCamTheta));
            vec3 rd = normalize(lookAt(ro, ta) * vec3(sp, max(uFocal, 0.6)));

            vec3 col = vec3(0.010, 0.014, 0.024) * uBright;
            col += uColor2 * pow(max(0.0, 1.0 - abs(rd.y) * 2.4), 3.0) * 0.16 * uBright;

            float tFloor = 1e3;
            if (rd.y < -1e-4) {
                float tf = (kFloorY - ro.y) / rd.y;
                if (tf > 0.3) tFloor = tf;
            }

            float t = 0.4;
            float hitRing = 0.0;
            bool hit = false;
            for (int k = 0; k < 56; k++) {
                if (t > min(tFloor, 26.0)) break;
                float r;
                float d = mapStage(ro + rd * t, r);
                if (d < 0.006) { hit = true; hitRing = r; break; }
                t += d * 0.85;
            }

            if (hit) {
                vec3 p = ro + rd * t;
                vec2 e = vec2(0.004, -0.004);
                float rtmp;
                vec3 n = normalize(
                    e.xyy * mapStage(p + e.xyy, rtmp) +
                    e.yyx * mapStage(p + e.yyx, rtmp) +
                    e.yxy * mapStage(p + e.yxy, rtmp) +
                    e.xxx * mapStage(p + e.xxx, rtmp)
                );
                float diff = 0.4 + 0.6 * max(dot(n, normalize(vec3(0.3, 0.9, 0.4))), 0.0);
                float fres = pow(1.0 - max(dot(n, -rd), 0.0), 3.0);
                if (hitRing > 0.5) {
                    col = mix(uColor, uColor2, 0.5) * (0.9 + uLevel * 1.4) * uBright + vec3(1.0) * fres * 0.9;
                } else {
                    col = vec3(0.10, 0.12, 0.18) * diff + mix(uColor, vec3(1.0), 0.5) * fres * 0.85 * uBright;
                }
            } else if (tFloor < 1e3) {
                vec3 pf = ro + rd * tFloor;
                float rf = length(pf.xz);
                float spot = exp(-rf * rf / (kFloorR * 1.9)) * (0.75 + uLevel * 0.7);
                float ringLine = smoothstep(0.04, 0.0, abs(fract(rf * 0.5) - 0.5)) * 0.12 * spot;
                col += (mix(vec3(0.95), uColor, 0.28) * spot * 0.62 + uColor2 * ringLine) * uBright;
            }
            gl_FragColor = vec4(col, 1.0);
        }
    `;

    // ⑤ QueMusic 同款封面流体渐变着色器（fluid.frag — 8 色斑 + 域扭曲 + 旋涡 + 暗角）
    const FLUID_FRAG = `
        precision highp float;
        varying vec2 vUv;
        uniform float u_time;
        uniform vec2  u_resolution;
        uniform vec3  u_c0;
        uniform vec3  u_c1;
        uniform vec3  u_c2;
        uniform vec3  u_c3;
        uniform float uLevel;

        mat2 rotate2d(float a) { float s = sin(a), c = cos(a); return mat2(c, -s, s, c); }

        vec2 getPosition(int i, float t) {
            float fi = float(i);
            float a = fi * 0.37;
            float b = 0.6 + fract(fi / 3.0) * 0.9;
            float c = 0.8 + fract((fi + 1.0) / 4.0);
            return 0.5 + 0.5 * vec2(sin(t * b + a), cos(t * c + a * 1.5));
        }

        vec3 pickColor(int i) {
            int m = i - (i / 4) * 4;
            if (m == 0) return u_c0;
            if (m == 1) return u_c1;
            if (m == 2) return u_c2;
            return u_c3;
        }

        void main() {
            const float distortion = 0.8;
            const float swirl = 0.1;
            float aspect = u_resolution.x / max(u_resolution.y, 1.0);
            vec2 mid = vec2(0.5 * aspect, 0.5);
            vec2 uv = vec2(vUv.x * aspect, vUv.y);
            float t = 0.22 * (u_time + 41.5);

            float radius = smoothstep(0.0, 1.0, length(uv - mid));
            float center = 1.0 - radius;
            for (int k = 1; k <= 2; k++) {
                float i = float(k);
                uv.x += distortion * center / i * sin(t + i * 0.4 * smoothstep(0.0, 1.0, uv.y))
                        * cos(0.2 * t + i * 2.4 * smoothstep(0.0, 1.0, uv.y));
                uv.y += distortion * center / i * cos(t + i * 2.0 * smoothstep(0.0, 1.0, uv.x));
            }
            vec2 rotated = rotate2d(-3.0 * swirl * radius) * (uv - mid) + mid;

            vec3 color = vec3(0.0);
            float totalWeight = 0.0;
            for (int i = 0; i < 8; i++) {
                vec2 pos = getPosition(i < 4 ? i : i + 4, t);
                pos.x *= aspect;
                float weight = 1.0 / (pow(length(rotated - pos), 4.0) + 1e-3);
                color += pickColor(i) * weight;
                totalWeight += weight;
            }
            color /= max(totalWeight, 1e-4);
            float dist = distance(vUv, vec2(0.5));
            color *= (0.64 + 0.36 * smoothstep(0.88, 0.22, dist)) * (0.95 + uLevel * 0.18);
            gl_FragColor = vec4(color, 1.0);
        }
    `;

    // ⑤B 预设 6（融合终极版）：电弧 Hz —— 360° 环绕对数 Hz 频谱 + 环形电晕示波 + 横贯高压分支闪电弧 + 底部反射（全部参数可在设置页实时精调！）
    const BG_ELECTRIC_HZ_FRAG = `
        precision highp float;
        varying vec2 vUv;
        uniform sampler2D uAudioTex;
        uniform vec3  uColor;
        uniform vec3  uColor2;
        uniform vec2  uResolution;
        uniform float uTime;
        uniform float uLow;
        uniform float uMid;
        uniform float uHigh;
        uniform float uLevel;
        uniform float uBeat;
        uniform float uBright;
        uniform float uField;
        // 电弧 Hz 专属可调参数
        uniform float uHzBars;
        uniform float uHzRingAmt;
        uniform float uRingArcAmt;
        uniform float uBoltAmt;
        uniform float uArcChaos;
        uniform float uFloorSpecAmt;

        float h11(float p) { return fract(sin(p * 127.1) * 43758.5453); }
        float noise1(float x) {
            float i = floor(x), f = fract(x);
            f = f * f * (3.0 - 2.0 * f);
            return mix(h11(i), h11(i + 1.0), f);
        }
        float fbmBolt(float x, float t) {
            float s = 0.0, a = 0.52;
            for (int k = 0; k < 5; k++) {
                s += a * (noise1(x + t) * 2.0 - 1.0);
                x = x * 2.18 + 13.7;
                t *= 1.42;
                a *= 0.52;
            }
            return s;
        }

        void main() {
            vec2 sp = (vUv * uResolution * 2.0 - uResolution) / max(uResolution.y, 1.0);
            float u = clamp(vUv.x, 0.0, 1.0);
            float symU = abs(u * 2.0 - 1.0);
            float edgeEnv = smoothstep(0.0, 0.14, u) * smoothstep(1.0, 0.86, u);

            float r = length(sp);
            float ang = atan(sp.y, sp.x);
            float normAng = fract(ang / 6.2831853 + 0.25);
            float specU = abs(normAng * 2.0 - 1.0);
            float wavePolarU = fract(normAng + uTime * 0.055);

            vec4 texSpec = texture2D(uAudioTex, vec2(specU, 0.25));
            float spec = texSpec.r;
            float peak = texSpec.g;
            float floorSpec = texture2D(uAudioTex, vec2(symU, 0.25)).r;
            float wavePolar = texture2D(uAudioTex, vec2(wavePolarU, 0.75)).r * 2.0 - 1.0;
            float waveHoriz = texture2D(uAudioTex, vec2(u, 0.75)).r * 2.0 - 1.0;

            float scale = clamp(uField, 0.65, 1.5);
            float chaos = clamp(uArcChaos, 0.4, 2.2);
            float baseR = (0.315 + uLow * 0.024 + uBeat * 0.016) * scale;
            float maxBar = 0.35 * scale * max(uHzRingAmt, 0.05);

            // 深空电场氛围底色
            vec3 col = mix(vec3(0.020, 0.024, 0.044), vec3(0.003, 0.005, 0.011), smoothstep(0.16, 1.38, r));
            col += uColor * exp(-pow((r - baseR) * 2.4, 2.0)) * (0.18 + uLow * 0.38 + uBeat * 0.26) * uBright;
            col += uColor2 * exp(-pow((r - baseR - 0.18) * 2.8, 2.0)) * (0.09 + uMid * 0.25) * uBright;

            // ══ 1. 环绕 Hz 放射频谱柱 + 悬浮峰值星点 + 精密刻度环（uHzRingAmt 控制）══
            if (uHzRingAmt > 0.01) {
                float barCount = max(24.0, uHzBars);
                float barPhase = fract(normAng * barCount);
                float barMask = smoothstep(0.14, 0.28, barPhase) * smoothstep(0.86, 0.72, barPhase);
                float barLen = (0.014 + spec * 0.35 * scale) * uHzRingAmt;
                float inBar = smoothstep(baseR - 0.004, baseR + 0.006, r) * smoothstep(baseR + barLen + 0.008, baseR + barLen - 0.006, r);
                vec3 barCol = mix(uColor, uColor2, specU * 0.85);
                barCol = mix(barCol, vec3(1.0), smoothstep(0.55, 1.0, spec) * 0.55);
                col += barCol * inBar * barMask * (1.22 + uLevel * 0.65) * uBright;

                float barGlow = smoothstep(baseR - 0.03, baseR + 0.02, r) * smoothstep(baseR + barLen + 0.08, baseR, r);
                col += barCol * barGlow * (0.20 + spec * 0.42) * min(uHzRingAmt, 1.2) * uBright;

                float peakR = baseR + 0.024 + peak * 0.35 * scale * uHzRingAmt;
                float peakDot = exp(-pow((r - peakR) / 0.0072, 2.0)) * barMask;
                col += mix(uColor2, vec3(1.0), 0.65) * peakDot * (0.85 + uHigh * 0.75) * uBright;

                float ringOuter = exp(-pow((r - (baseR + maxBar + 0.05)) / 0.0026, 2.0));
                float ringInner = exp(-pow((r - (baseR - 0.008)) / 0.0025, 2.0));
                float ticks = smoothstep(0.42, 0.50, abs(fract((normAng + uTime * 0.008) * 60.0) - 0.5));
                float tickBand = smoothstep(0.013, 0.0, abs(r - (baseR + maxBar + 0.068)));
                col += mix(uColor2, vec3(1.0), 0.4) * (ringOuter * 0.30 + ringInner * 0.50 + ticks * tickBand * 0.26) * min(uHzRingAmt, 1.2) * uBright;
            }

            // ══ 2. 环形示波电流 + 特斯拉电晕电弧（uRingArcAmt 控制）══
            if (uRingArcAmt > 0.01) {
                float waveR = baseR - 0.020 + wavePolar * 0.062 * scale;
                float waveLine = 0.0034 / (abs(r - waveR) + 0.0022);
                col += mix(uColor2, vec3(1.0), 0.58) * waveLine * 0.38 * (0.55 + uLevel * 0.85) * uRingArcAmt * uBright;

                float arcN1 = fbmBolt(normAng * (10.0 * chaos), uTime * (6.5 * chaos)) * (0.065 + uHigh * 0.14 + uBeat * 0.10) * chaos;
                float arcN2 = fbmBolt(normAng * (16.0 * chaos) + 11.3, -uTime * (9.2 * chaos)) * (0.048 + uMid * 0.11) * chaos;
                float arcR1 = baseR + 0.05 + spec * maxBar * 0.82 + arcN1;
                float arcR2 = baseR + 0.09 + spec * maxBar * 0.55 + arcN2;
                float bolt1 = 0.0028 / (abs(r - arcR1) + 0.0022);
                float bolt2 = 0.0020 / (abs(r - arcR2) + 0.0026);
                col += mix(uColor, vec3(0.85, 0.97, 1.0), 0.62) * bolt1 * (0.30 + uHigh * 0.62 + uBeat * 0.50) * uRingArcAmt * uBright;
                col += mix(uColor2, vec3(1.0), 0.48) * bolt2 * (0.20 + uMid * 0.48) * uRingArcAmt * uBright;
            }

            // ══ 3. 横贯全屏高压分支闪电弧（uBoltAmt 控制，直接跟随实测示波波形！）══
            if (uBoltAmt > 0.01) {
                float amp = (0.30 + uLow * 0.34 + uBeat * 0.20) * scale;
                float j1 = fbmBolt(sp.x * (3.2 * chaos), uTime * (8.8 * chaos)) * (0.12 + uHigh * 0.28 + uBeat * 0.18) * chaos * edgeEnv;
                float y1 = waveHoriz * amp * edgeEnv + j1;
                float d1 = abs(sp.y - y1);
                col += mix(uColor2, vec3(1.0), 0.80) * (0.0046 / (d1 + 0.0022)) * 0.72 * uBoltAmt * uBright;
                col += uColor * (0.020 / (d1 + 0.022)) * 0.26 * uBoltAmt * uBright;

                float j2 = fbmBolt(sp.x * (5.0 * chaos) + 19.3, -uTime * (11.5 * chaos)) * (0.15 + uMid * 0.32) * chaos * edgeEnv;
                float y2 = -waveHoriz * amp * 0.68 * edgeEnv + j2 + sin(sp.x * 4.0 - uTime * 3.8) * 0.045 * edgeEnv;
                float d2 = abs(sp.y - y2);
                col += mix(uColor, vec3(0.65, 0.96, 1.0), 0.55) * (0.0032 / (d2 + 0.0025)) * (0.48 + uHigh * 0.68) * uBoltAmt * uBright;

                float j3 = fbmBolt(sp.x * (7.2 * chaos) + 41.1, uTime * (14.0 * chaos)) * (0.20 + uBeat * 0.36 + uHigh * 0.25) * chaos * edgeEnv;
                float y3 = (waveHoriz * 0.40 + (floorSpec - 0.35) * 0.26) * scale * edgeEnv + j3;
                float d3 = abs(sp.y - y3);
                col += mix(uColor2, vec3(1.0, 0.9, 1.0), 0.45) * (0.0024 / (d3 + 0.0028)) * (0.30 + uLevel * 0.75) * uBoltAmt * uBright;
            }

            // ══ 4. 底部对称 Hz 能量柱地平线反射（uFloorSpecAmt 控制）══
            if (uFloorSpecAmt > 0.01) {
                float fPhase = fract(u * 84.0);
                float fMask = smoothstep(0.16, 0.30, fPhase) * smoothstep(0.84, 0.70, fPhase);
                float fY = -0.86;
                float hBar = floorSpec * 0.32 * scale * uFloorSpecAmt;
                float inF = smoothstep(fY - 0.01, fY + 0.01, sp.y) * smoothstep(fY + hBar + 0.02, fY + hBar - 0.01, sp.y);
                col += mix(uColor, uColor2, symU) * inF * fMask * 0.52 * min(uFloorSpecAmt, 1.2) * uBright;
            }

            col = col / (1.0 + col * 0.38);
            col *= clamp(1.0 - 0.16 * dot(sp, sp), 0.45, 1.0);
            gl_FragColor = vec4(col, 1.0);
        }
    `;

    // ⑥ QueMusic 3D 点云舞台着色器（GPU 直接按点序号计算星尘 / 光隧 / 星环 / 舞台星屑！）
    const STAGE_POINTS_VERT = `
        precision highp float;
        attribute float aIndex;
        uniform vec3  uColor;
        uniform vec3  uColor2;
        uniform vec2  uResolution;
        uniform float uCamTheta;
        uniform float uCamPhi;
        uniform float uCamRadius;
        uniform float uFocal;
        uniform float uCamTargetY;
        uniform float uTime;
        uniform float uPreset;
        uniform float uAudio;
        uniform float uLevel;

        varying vec4 vColor;

        float hash11(float n) { return fract(sin(n) * 43758.5453123); }
        vec3 hash31(float n) { return vec3(hash11(n), hash11(n + 7.13), hash11(n + 19.77)); }

        vec3 pointPos(float i) {
            vec3 h = hash31(i * 0.7919);
            float t = uTime;
            float aud = uLevel * uAudio;
            if (uPreset < 0.5) { // 0 星尘
                float ang = h.x * 6.2831853 + t * 0.08;
                float rad = 1.0 + 4.4 * pow(h.y, 0.6);
                float yy = (h.z - 0.5) * 5.0 + sin(t * 0.35 + i * 0.013) * 0.35;
                return vec3(cos(ang) * rad, yy, sin(ang) * rad);
            } else if (uPreset < 1.5) { // 1 光隧
                float ang = h.x * 6.2831853;
                float zz = fract(h.y + t * (0.045 + 0.09 * aud)) * 18.0 - 9.0;
                float rad = 2.5 + 0.40 * sin(ang * 4.0 + zz * 0.7 + t * 0.9);
                return vec3(cos(ang) * rad, sin(ang) * rad * 0.85, zz);
            } else if (uPreset < 2.5) { // 2 星环
                if (h.z > 0.62) {
                    float ang = h.x * 6.2831853 + t * 0.28;
                    float rr = 3.9 + 0.55 * sin(ang * 6.0 + t * 1.2);
                    return vec3(cos(ang) * rr, (h.y - 0.5) * 0.32, sin(ang) * rr);
                }
                float th = h.x * 6.2831853 + t * 0.10;
                float ph = acos(clamp(h.y * 2.0 - 1.0, -1.0, 1.0));
                float rr = 2.7 * (1.0 + 0.08 * aud);
                return vec3(rr * sin(ph) * cos(th), rr * cos(ph), rr * sin(ph) * sin(th));
            } else if (uPreset < 3.5) { // 3 舞台环绕星尘
                float ang = h.x * 6.2831853 + t * 0.05;
                float ph = acos(clamp(h.y * 2.0 - 1.0, -1.0, 1.0));
                float rr = 6.0 + 4.2 * h.z + 0.5 * sin(t * 0.5 + ang * 3.0);
                return vec3(rr * sin(ph) * cos(ang), rr * cos(ph) * 0.60, rr * sin(ph) * sin(ang));
            }
            // 4 舞台星屑（方块场 / 平面星空周围漂浮的微光星屑）
            float ang = h.x * 6.2831853 + t * 0.03;
            float rad = 0.65 + 4.2 * pow(h.y, 0.72);
            float zz = (h.z - 0.5) * 6.8;
            float yy = (h.x - 0.5) * 4.8 + sin(t * 0.30 + i * 0.07) * 0.16;
            return vec3(cos(ang) * rad, yy + 0.45, zz);
        }

        void main() {
            vec3 ta = vec3(0.0, uCamTargetY + 0.75 * uLevel * uAudio, 0.0);
            vec3 ro = ta + uCamRadius * vec3(cos(uCamPhi) * cos(uCamTheta), sin(uCamPhi), cos(uCamPhi) * sin(uCamTheta));
            vec3 cw = normalize(ta - ro);
            vec3 cu = normalize(cross(cw, vec3(0.0, 1.0, 0.0)));
            vec3 cv = cross(cu, cw);

            vec3 p = pointPos(aIndex);
            vec3 rel = p - ro;
            float depth = dot(rel, cw);
            if (depth < 0.3) {
                gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
                gl_PointSize = 0.0;
                vColor = vec4(0.0);
                return;
            }
            vec2 ndc = vec2(dot(rel, cu), dot(rel, cv)) * (max(uFocal, 0.6) / depth);
            float aspect = uResolution.x / max(uResolution.y, 1.0);
            gl_Position = vec4(ndc.x / aspect, ndc.y, 0.0, 1.0);
            float base = 0.030 + 0.024 * hash11(aIndex * 1.37);
            gl_PointSize = clamp(base * uResolution.y / max(depth, 0.6) * 2.0, 1.6, 8.5);
            float atten = 1.0 / (1.0 + 0.022 * depth * depth);
            vec3 col = mix(uColor, uColor2, hash11(aIndex * 3.71));
            float a = atten * (0.36 + 1.05 * uLevel * uAudio);
            vColor = vec4(col, a);
        }
    `;

    const STAGE_POINTS_FRAG = `
        precision highp float;
        varying vec4 vColor;
        void main() {
            vec2 d = gl_PointCoord * 2.0 - 1.0;
            float r = length(d);
            if (r > 1.0) discard;
            float core = 1.0 - smoothstep(0.28, 0.55, r);
            float halo = pow(max(0.0, 1.0 - r), 4.0) * 0.32;
            gl_FragColor = vec4(vColor.rgb, (core + halo) * vColor.a);
        }
    `;

    // =========================================================================
    // 5. Three.js WebGL 渲染管线初始化
    // =========================================================================
    let renderer, scene, camera, bgQuad, stagePoints;
    const sharedUniforms = {
        uColor:      { value: new THREE.Color('#f472b6') },
        uColor2:     { value: new THREE.Color('#38bdf8') },
        uResolution: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
        uCamTheta:   { value: 0 },
        uCamPhi:     { value: 0.34 },
        uTime:       { value: 0 },
        uLow:        { value: 0 },
        uMid:        { value: 0 },
        uHigh:       { value: 0 },
        uAir:        { value: 0 },
        uLevel:      { value: 0 },
        uBright:     { value: state.bright },
        uSaturate:   { value: state.saturate },
        uAudio:      { value: state.audioGain },
        uField:      { value: state.fieldScale },
        uCamRadius:  { value: state.camRadius },
        uFocal:      { value: 1.0 / Math.tan(state.fov * Math.PI / 360) },
        uCamTargetY: { value: state.camTargetY },
        uBeat:       { value: 0 },
        uRipA:       { value: aud.ripA },
        uRipB:       { value: aud.ripB },
        // Fluid shader uniforms
        u_time:       { value: 0 },
        u_resolution: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
        u_c0:         { value: new THREE.Color('#be185d') },
        u_c1:         { value: new THREE.Color('#6d28d9') },
        u_c2:         { value: new THREE.Color('#1e3a8a') },
        u_c3:         { value: new THREE.Color('#ec4899') },
        // Points & Live Audio Texture & Electric-Hz uniforms
        uPreset:       { value: 4.0 },
        uAudioTex:     { value: audioDataTex },
        uHzBars:       { value: state.hzBars },
        uHzRingAmt:    { value: state.hzRingAmt },
        uRingArcAmt:   { value: state.ringArcAmt },
        uBoltAmt:      { value: state.boltAmt },
        uArcChaos:     { value: state.arcChaos },
        uFloorSpecAmt: { value: state.floorSpecAmt },
    };

    const bgMaterials = {};

    function initWebGL() {
        renderer = new THREE.WebGLRenderer({ canvas: els.glCanvas, antialias: false, alpha: false, powerPreference: 'high-performance' });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
        renderer.setSize(window.innerWidth, window.innerHeight, false);

        scene = new THREE.Scene();
        camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 10);

        const makeBgMat = (frag) => new THREE.ShaderMaterial({
            vertexShader: FULLSCREEN_VERT,
            fragmentShader: frag,
            uniforms: sharedUniforms,
            depthTest: false,
            depthWrite: false,
        });

        bgMaterials.cubes      = makeBgMat(BG_CUBES_FRAG);
        bgMaterials.stars      = makeBgMat(BG_STARS_FRAG);
        bgMaterials.void       = makeBgMat(BG_VOID_FRAG);
        bgMaterials.stage      = makeBgMat(BG_STAGE_FRAG);
        bgMaterials.electricHz = makeBgMat(BG_ELECTRIC_HZ_FRAG);
        bgMaterials.fluid      = makeBgMat(FLUID_FRAG);

        bgQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), bgMaterials.cubes);
        bgQuad.frustumCulled = false;
        scene.add(bgQuad);

        // GPU 点云舞台（最多 10000 颗粒子，按预设动态调整 drawRange）
        const MAX_PTS = 10000;
        const idxArr = new Float32Array(MAX_PTS);
        const posArr = new Float32Array(MAX_PTS * 3);
        for (let i = 0; i < MAX_PTS; i++) idxArr[i] = i;
        const ptGeo = new THREE.BufferGeometry();
        ptGeo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
        ptGeo.setAttribute('aIndex', new THREE.BufferAttribute(idxArr, 1));
        const ptMat = new THREE.ShaderMaterial({
            vertexShader: STAGE_POINTS_VERT,
            fragmentShader: STAGE_POINTS_FRAG,
            uniforms: sharedUniforms,
            transparent: true,
            depthTest: false,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
        });
        stagePoints = new THREE.Points(ptGeo, ptMat);
        stagePoints.frustumCulled = false;
        scene.add(stagePoints);

        applyPreset(state.presetIdx);
        syncColorsToShaders();
    }

    function applyPreset(idx) {
        state.presetIdx = Math.max(0, Math.min(PRESETS.length - 1, idx));
        const p = PRESETS[state.presetIdx];
        document.body.dataset.preset = String(state.presetIdx);
        els.presetName.textContent = p.name;
        els.presetChips.querySelectorAll('.s-chip').forEach((b) => {
            b.classList.toggle('is-active', Number(b.dataset.preset) === state.presetIdx);
        });
        syncTopQuickTabs();
        if (bgQuad) {
            bgQuad.material = state.mode === 'fluid' ? bgMaterials.fluid : bgMaterials[p.bg];
        }
        if (stagePoints) {
            stagePoints.visible = state.mode === '3d';
            sharedUniforms.uPreset.value = p.stage;
            stagePoints.geometry.setDrawRange(0, p.count);
        }
        setTimeout(() => updateActiveLyric(audio.currentTime || 0, true), 40);
    }

    function syncTopQuickTabs() {
        const curQuick = state.mode === 'fluid'
            ? 'fluid'
            : (state.presetIdx === 6 ? 'electric-hz' : (state.presetIdx === 0 ? 'cubes' : ''));
        els.modeTabs.querySelectorAll('.mode-tab').forEach((b) => {
            const active = b.dataset.quick === curQuick;
            b.classList.toggle('is-active', active);
            b.setAttribute('aria-selected', String(active));
        });
    }

    function syncHzUniformsAndUI() {
        sharedUniforms.uHzBars.value       = state.hzBars;
        sharedUniforms.uHzRingAmt.value    = state.hzRingAmt;
        sharedUniforms.uRingArcAmt.value   = state.ringArcAmt;
        sharedUniforms.uBoltAmt.value      = state.boltAmt;
        sharedUniforms.uArcChaos.value     = state.arcChaos;
        sharedUniforms.uFloorSpecAmt.value = state.floorSpecAmt;

        els.hzBarsSlider.value = String(state.hzBars);
        els.hzBarsVal.textContent = `${state.hzBars} 柱`;
        els.hzRingSlider.value = String(state.hzRingAmt);
        els.hzRingVal.textContent = state.hzRingAmt.toFixed(2);
        els.ringArcSlider.value = String(state.ringArcAmt);
        els.ringArcVal.textContent = state.ringArcAmt.toFixed(2);
        els.boltAmtSlider.value = String(state.boltAmt);
        els.boltAmtVal.textContent = state.boltAmt.toFixed(2);
        els.arcChaosSlider.value = String(state.arcChaos);
        els.arcChaosVal.textContent = state.arcChaos.toFixed(2);
        els.floorSpecSlider.value = String(state.floorSpecAmt);
        els.floorSpecVal.textContent = state.floorSpecAmt.toFixed(2);

        document.body.classList.toggle('hide-hz-disc', !state.showHzDisc);
        document.body.classList.toggle('hide-hz-hud', !state.showHzHud);
        els.toggleHzDiscBtn.classList.toggle('is-active', state.showHzDisc);
        els.toggleHzDiscBtn.textContent = `中心唱片：${state.showHzDisc ? '开' : '关'}`;
        els.toggleHzHudBtn.classList.toggle('is-active', state.showHzHud);
        els.toggleHzHudBtn.textContent = `顶部 Hz 读数：${state.showHzHud ? '开' : '关'}`;
    }

    function applyHzStyle(key) {
        const st = HZ_STYLES[key];
        if (!st) return;
        state.hzBars       = st.bars;
        state.hzRingAmt    = st.ringAmt;
        state.ringArcAmt   = st.ringArc;
        state.boltAmt      = st.boltAmt;
        state.arcChaos     = st.chaos;
        state.floorSpecAmt = st.floorSpec;
        state.showHzDisc   = st.disc;
        els.hzStyleName.textContent = st.name;
        els.hzStyleChips.querySelectorAll('.s-chip').forEach((b) => b.classList.toggle('is-active', b.dataset.hzstyle === key));
        syncHzUniformsAndUI();
        if (state.mode !== '3d' || state.presetIdx !== 6) {
            state.mode = '3d';
            document.body.dataset.mode = '3d';
            applyPreset(6);
        }
    }

    function syncColorsToShaders() {
        let c1, c2, fl;
        if (state.palette === 'cover') {
            c1 = state.coverMain;
            c2 = state.coverSecond;
            fl = state.coverColors;
        } else {
            const p = PALETTES[state.palette] || PALETTES.sakura;
            c1 = p.c1;
            c2 = p.c2;
            fl = p.fluid;
        }
        sharedUniforms.uColor.value.set(c1);
        sharedUniforms.uColor2.value.set(c2);
        sharedUniforms.u_c0.value.set(fl[0]);
        sharedUniforms.u_c1.value.set(fl[1]);
        sharedUniforms.u_c2.value.set(fl[2]);
        sharedUniforms.u_c3.value.set(fl[3]);

        // 同步强调色到按钮与进度条
        const cObj = new THREE.Color(c1);
        const r = Math.round(cObj.r * 255), g = Math.round(cObj.g * 255), b = Math.round(cObj.b * 255);
        document.documentElement.style.setProperty('--accent', c1);
        document.documentElement.style.setProperty('--accent-rgb', `${r}, ${g}, ${b}`);
    }

    // =========================================================================
    // 6. 专辑封面智能取色（支持本地 Blob + iTunes CORS 图片）
    // =========================================================================
    const sampleCanvas = document.createElement('canvas');
    sampleCanvas.width = 24;
    sampleCanvas.height = 24;
    const sampleCtx = sampleCanvas.getContext('2d', { willReadFrequently: true });

    function rgbToHex(r, g, b) {
        return '#' + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
    }

    function extractCoverColors(url) {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
            try {
                sampleCtx.drawImage(img, 0, 0, 24, 24);
                const data = sampleCtx.getImageData(0, 0, 24, 24).data;
                const quads = [0, 1, 2, 3].map(() => ({ r: 0, g: 0, b: 0, w: 0 }));
                for (let y = 0; y < 24; y++) {
                    for (let x = 0; x < 24; x++) {
                        const i = (y * 24 + x) * 4;
                        const r = data[i], g = data[i + 1], b = data[i + 2];
                        const max = Math.max(r, g, b), min = Math.min(r, g, b);
                        const sat = max > 0 ? (max - min) / max : 0;
                        const w = 0.2 + sat * 2.6;
                        const q = (y >= 12 ? 2 : 0) + (x >= 12 ? 1 : 0);
                        quads[q].r += r * w; quads[q].g += g * w; quads[q].b += b * w; quads[q].w += w;
                    }
                }
                const fluidHex = quads.map((q) => {
                    const r = q.w ? q.r / q.w : 120;
                    const g = q.w ? q.g / q.w : 80;
                    const b = q.w ? q.b / q.w : 180;
                    return rgbToHex(r * 0.95 + 14, g * 0.95 + 12, b * 0.95 + 18);
                });
                // 选出最鲜艳的两个点作为 3D 方块主副色并提亮
                const ranked = quads.map((q) => {
                    const r = q.w ? q.r / q.w : 200, g = q.w ? q.g / q.w : 120, b = q.w ? q.b / q.w : 200;
                    const sat = Math.max(r, g, b) - Math.min(r, g, b);
                    return { r, g, b, sat };
                }).sort((a, b) => b.sat - a.sat);

                const boost = (c) => rgbToHex(Math.min(255, c.r * 1.18 + 38), Math.min(255, c.g * 1.18 + 34), Math.min(255, c.b * 1.18 + 42));
                state.coverColors = fluidHex;
                state.coverMain = boost(ranked[0]);
                state.coverSecond = boost(ranked[1] || ranked[0]);
                syncColorsToShaders();
            } catch (_) {}
        };
        img.src = url;
    }

    // =========================================================================
    // 7. LRC 解析（支持双语同时间戳合并）+ 本地元数据（MP3/FLAC/M4A）+ 自动联网补全
    // =========================================================================
    function parseLrc(text) {
        if (!text || typeof text !== 'string') return [];
        const raw = [];
        const tagRe = /\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\]/g;
        for (const line of text.split(/\r?\n/)) {
            const times = [];
            let m;
            tagRe.lastIndex = 0;
            while ((m = tagRe.exec(line)) !== null) {
                times.push(parseInt(m[1], 10) * 60 + parseInt(m[2], 10) + parseInt((m[3] || '0').padEnd(3, '0').slice(0, 3), 10) / 1000);
            }
            if (!times.length) continue;
            const content = line.replace(tagRe, '').trim();
            if (!content) continue;
            for (const t of times) raw.push({ time: t, text: content });
        }
        raw.sort((a, b) => a.time - b.time);
        const merged = [];
        for (const item of raw) {
            const prev = merged[merged.length - 1];
            if (prev && Math.abs(prev.time - item.time) <= 0.07 && !prev.sub) prev.sub = item.text;
            else merged.push({ time: item.time, main: item.text, sub: '' });
        }
        return merged;
    }

    function parsePlainLyrics(text, duration) {
        const lines = (text || '').split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
        if (!lines.length) return [];
        const step = (duration > 10 ? duration : lines.length * 4) / (lines.length + 1);
        return lines.map((line, i) => ({ time: i * step, main: line, sub: '' }));
    }

    function loadMetaCache() { try { return JSON.parse(localStorage.getItem(META_CACHE_KEY) || '{}'); } catch (_) { return {}; } }
    function saveMetaCache(key, patch) {
        try {
            const db = loadMetaCache();
            db[key] = { ...(db[key] || {}), ...patch, ts: Date.now() };
            localStorage.setItem(META_CACHE_KEY, JSON.stringify(db));
        } catch (_) {}
    }

    function readSyncSafeInt(dv, off) {
        return ((dv.getUint8(off) & 0x7f) << 21) | ((dv.getUint8(off + 1) & 0x7f) << 14) | ((dv.getUint8(off + 2) & 0x7f) << 7) | (dv.getUint8(off + 3) & 0x7f);
    }
    function decodeTextFrame(bytes, enc) {
        if (!bytes || !bytes.length) return '';
        try {
            if (enc === 0) return new TextDecoder('iso-8859-1').decode(bytes).replace(/\0+$/g, '').trim();
            if (enc === 1) {
                if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder('utf-16be').decode(bytes.subarray(2)).replace(/\0+$/g, '').trim();
                if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder('utf-16le').decode(bytes.subarray(2)).replace(/\0+$/g, '').trim();
                return new TextDecoder('utf-16le').decode(bytes).replace(/\0+$/g, '').trim();
            }
            if (enc === 2) return new TextDecoder('utf-16be').decode(bytes).replace(/\0+$/g, '').trim();
            return new TextDecoder('utf-8').decode(bytes).replace(/\0+$/g, '').trim();
        } catch (_) { return ''; }
    }

    function parseId3v2(buffer) {
        const meta = { title: '', artist: '', album: '', coverUrl: '', lrcText: '' };
        const dv = new DataView(buffer);
        if (dv.byteLength < 10 || dv.getUint8(0) !== 0x49 || dv.getUint8(1) !== 0x44 || dv.getUint8(2) !== 0x33) return meta;
        const ver = dv.getUint8(3);
        const limit = Math.min(dv.byteLength, 10 + readSyncSafeInt(dv, 6));
        let pos = 10;
        if (dv.getUint8(5) & 0x40 && pos + 4 <= limit) pos += (ver === 4 ? readSyncSafeInt(dv, pos) : dv.getUint32(pos) + 4);
        const bytes = new Uint8Array(buffer);
        while (pos + 10 <= limit) {
            const id = String.fromCharCode(bytes[pos], bytes[pos + 1], bytes[pos + 2], bytes[pos + 3]);
            if (!/^[A-Z0-9]{4}$/.test(id)) break;
            const size = ver === 4 ? readSyncSafeInt(dv, pos + 4) : dv.getUint32(pos + 4);
            if (size <= 0 || pos + 10 + size > limit) break;
            const fb = bytes.subarray(pos + 10, pos + 10 + size);
            if (id === 'TIT2' && !meta.title) meta.title = decodeTextFrame(fb.subarray(1), fb[0]);
            else if (id === 'TPE1' && !meta.artist) meta.artist = decodeTextFrame(fb.subarray(1), fb[0]);
            else if (id === 'TALB' && !meta.album) meta.album = decodeTextFrame(fb.subarray(1), fb[0]);
            else if (id === 'USLT' && !meta.lrcText && fb.length > 6) {
                const enc = fb[0]; let i = 4;
                if (enc === 1 || enc === 2) { while (i + 1 < fb.length && !(fb[i] === 0 && fb[i + 1] === 0)) i += 2; i += 2; }
                else { while (i < fb.length && fb[i] !== 0) i++; i++; }
                if (i < fb.length) meta.lrcText = decodeTextFrame(fb.subarray(i), enc);
            } else if (id === 'APIC' && !meta.coverUrl && fb.length > 16) {
                const enc = fb[0]; let i = 1, mime = '';
                while (i < fb.length && fb[i] !== 0) mime += String.fromCharCode(fb[i++]);
                i += 2;
                if (enc === 1 || enc === 2) { while (i + 1 < fb.length && !(fb[i] === 0 && fb[i + 1] === 0)) i += 2; i += 2; }
                else { while (i < fb.length && fb[i] !== 0) i++; i++; }
                if (i < fb.length) meta.coverUrl = URL.createObjectURL(new Blob([fb.subarray(i)], { type: mime.includes('/') ? mime : 'image/jpeg' }));
            }
            pos += 10 + size;
        }
        return meta;
    }

    function parseFlacMeta(buffer) {
        const meta = { title: '', artist: '', album: '', coverUrl: '', lrcText: '' };
        const dv = new DataView(buffer);
        const bytes = new Uint8Array(buffer);
        if (dv.byteLength < 12 || String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]) !== 'fLaC') return meta;
        let pos = 4;
        while (pos + 4 <= dv.byteLength) {
            const h = bytes[pos], last = (h & 0x80) !== 0, type = h & 0x7f;
            const len = (bytes[pos + 1] << 16) | (bytes[pos + 2] << 8) | bytes[pos + 3];
            pos += 4;
            if (pos + len > dv.byteLength) break;
            if (type === 4) {
                try {
                    let p = pos + 4 + dv.getUint32(pos, true);
                    const cnt = dv.getUint32(p, true); p += 4;
                    const dec = new TextDecoder('utf-8');
                    for (let i = 0; i < cnt && p + 4 <= pos + len; i++) {
                        const cl = dv.getUint32(p, true); p += 4;
                        if (p + cl > pos + len) break;
                        const s = dec.decode(bytes.subarray(p, p + cl)); p += cl;
                        const eq = s.indexOf('=');
                        if (eq > 0) {
                            const k = s.slice(0, eq).toUpperCase(), v = s.slice(eq + 1).trim();
                            if (k === 'TITLE' && !meta.title) meta.title = v;
                            if (k === 'ARTIST' && !meta.artist) meta.artist = v;
                            if (k === 'ALBUM' && !meta.album) meta.album = v;
                            if ((k === 'LYRICS' || k === 'UNSYNCEDLYRICS') && !meta.lrcText) meta.lrcText = v;
                        }
                    }
                } catch (_) {}
            } else if (type === 6 && !meta.coverUrl) {
                try {
                    let p = pos + 4;
                    const ml = dv.getUint32(p, false); p += 4;
                    const mime = new TextDecoder('ascii').decode(bytes.subarray(p, p + ml)) || 'image/jpeg'; p += ml;
                    const dl = dv.getUint32(p, false); p += 4 + dl + 16;
                    const dataLen = dv.getUint32(p, false); p += 4;
                    if (p + dataLen <= pos + len && dataLen > 32) meta.coverUrl = URL.createObjectURL(new Blob([bytes.subarray(p, p + dataLen)], { type: mime }));
                } catch (_) {}
            }
            pos += len;
            if (last) break;
        }
        return meta;
    }

    function parseMp4Meta(buffer) {
        const meta = { title: '', artist: '', album: '', coverUrl: '', lrcText: '' };
        const dv = new DataView(buffer);
        const bytes = new Uint8Array(buffer);
        const dec = new TextDecoder('utf-8');
        const nameAt = (o) => String.fromCharCode(bytes[o], bytes[o + 1], bytes[o + 2], bytes[o + 3]);
        function walk(start, end, d) {
            if (d > 8) return;
            let pos = start;
            while (pos + 8 <= end) {
                let sz = dv.getUint32(pos, false);
                const tp = nameAt(pos + 4);
                let hl = 8;
                if (sz === 1 && pos + 16 <= end) { sz = Number(dv.getBigUint64(pos + 8, false)); hl = 16; }
                else if (sz === 0) sz = end - pos;
                if (sz < hl || pos + sz > end) break;
                const bs = pos + hl, be = pos + sz;
                if (tp === 'moov' || tp === 'udta' || tp === 'ilst') walk(bs, be, d + 1);
                else if (tp === 'meta') walk(bs + 4, be, d + 1);
                else if (tp === '\xa9nam' || tp === '\xa9ART' || tp === '\xa9alb' || tp === '\xa9lyr' || tp === 'covr') {
                    let p = bs;
                    while (p + 16 <= be) {
                        const ds = dv.getUint32(p, false);
                        if (ds < 16 || p + ds > be) break;
                        if (nameAt(p + 4) === 'data') {
                            const flags = dv.getUint32(p + 8, false) & 0x00ffffff;
                            const pay = bytes.subarray(p + 16, p + ds);
                            if (tp === 'covr' && !meta.coverUrl && pay.length > 32) meta.coverUrl = URL.createObjectURL(new Blob([pay], { type: flags === 14 ? 'image/png' : 'image/jpeg' }));
                            else if (tp === '\xa9nam' && !meta.title) meta.title = dec.decode(pay).trim();
                            else if (tp === '\xa9ART' && !meta.artist) meta.artist = dec.decode(pay).trim();
                            else if (tp === '\xa9alb' && !meta.album) meta.album = dec.decode(pay).trim();
                            else if (tp === '\xa9lyr' && !meta.lrcText) meta.lrcText = dec.decode(pay).trim();
                        }
                        p += ds;
                    }
                }
                pos = be;
            }
        }
        if (dv.byteLength > 12 && nameAt(4) === 'ftyp') walk(0, dv.byteLength, 0);
        return meta;
    }

    async function extractLocalMeta(file) {
        try {
            const buf = await file.slice(0, Math.min(file.size, 4 * 1024 * 1024)).arrayBuffer();
            const u8 = new Uint8Array(buf, 0, Math.min(12, buf.byteLength));
            if (u8[0] === 0x49 && u8[1] === 0x44 && u8[2] === 0x33) return parseId3v2(buf);
            if (u8[0] === 0x66 && u8[1] === 0x4c && u8[2] === 0x61 && u8[3] === 0x43) return parseFlacMeta(buf);
            if (u8.length >= 8 && String.fromCharCode(u8[4], u8[5], u8[6], u8[7]) === 'ftyp') return parseMp4Meta(buf);
        } catch (_) {}
        return { title: '', artist: '', album: '', coverUrl: '', lrcText: '' };
    }

    function cleanSearchTitle(raw) {
        return (raw || '')
            .replace(/^\d{1,3}[\s._-]+/, '')
            .replace(/\[[^\]]*\]|\([^)]*(flac|mp3|320k|hires|hi-res|24bit|lossless|remaster|ver\.?|feat\.?)[^)]*\)/gi, '')
            .replace(/\s+/g, ' ').trim();
    }

    function parseFilename(name) {
        const clean = name.replace(/\.[^.]+$/, '').trim();
        const ext = (name.match(/\.([^.]+)$/) || ['', 'AUDIO'])[1].toUpperCase();
        const parts = clean.split(/\s+[-–—]\s+/);
        if (parts.length >= 2) return { base: clean.toLowerCase(), artist: parts[0].trim(), title: parts.slice(1).join(' - ').trim(), ext };
        return { base: clean.toLowerCase(), artist: '', title: clean || '未命名音轨', ext };
    }

    async function searchOnlineCovers(query, title, artist) {
        const out = [];
        try {
            const res = await fetch(`https://itunes.apple.com/search?term=${encodeURIComponent(query)}&entity=song&limit=6`, { signal: AbortSignal.timeout(6500) });
            if (res.ok) {
                const json = await res.json();
                (json.results || []).forEach((item) => {
                    if (!item.artworkUrl100) return;
                    out.push({
                        title: item.trackName || query,
                        artist: item.artistName || '',
                        album: item.collectionName || '',
                        cover: item.artworkUrl100.replace('100x100bb', '600x600bb'),
                        source: 'iTunes',
                    });
                });
            }
        } catch (_) {}
        if (title || query) {
            const t = title || query, a = artist || '';
            out.push({
                title: t,
                artist: a || '网易云 / LrcApi 自动匹配',
                album: '直链封面源',
                cover: `https://api.lrc.cx/cover?title=${encodeURIComponent(t)}${a ? '&artist=' + encodeURIComponent(a) : ''}`,
                source: 'NetEase',
            });
        }
        return out;
    }

    async function searchOnlineLyrics(query, title, artist, durationSec) {
        const results = [];
        const urls = [];
        if (title && artist) urls.push(`https://lrclib.net/api/search?track_name=${encodeURIComponent(title)}&artist_name=${encodeURIComponent(artist)}`);
        urls.push(`https://lrclib.net/api/search?q=${encodeURIComponent(query)}`);
        const seen = new Set();
        for (const u of urls) {
            try {
                const res = await fetch(u, { signal: AbortSignal.timeout(6500) });
                if (!res.ok) continue;
                const list = await res.json();
                if (!Array.isArray(list)) continue;
                for (const item of list) {
                    if (seen.has(item.id) || (!item.syncedLyrics && !item.plainLyrics)) continue;
                    seen.add(item.id);
                    const diff = durationSec > 5 && item.duration ? Math.abs(item.duration - durationSec) : 30;
                    results.push({
                        id: item.id,
                        title: item.trackName || item.name || query,
                        artist: item.artistName || '',
                        album: item.albumName || '',
                        duration: item.duration || 0,
                        syncedLyrics: item.syncedLyrics || '',
                        plainLyrics: item.plainLyrics || '',
                        score: (item.syncedLyrics ? 100 : 20) - Math.min(diff, 60),
                    });
                }
                if (results.some((r) => r.syncedLyrics)) break;
            } catch (_) {}
        }
        results.sort((a, b) => b.score - a.score);
        return results.slice(0, 8);
    }

    async function autoEnrichTrack(track) {
        if (!state.autoOnline || !track || track.id === DEMO_TRACK.id) return;
        const needCover = !track.hasLocalCover && !track.hasOnlineCover;
        const needLrc = !track.hasLocalLrc && !track.hasOnlineLrc && (!track.lyrics || !track.lyrics.length);
        if (!needCover && !needLrc) return;

        const cleanTitle = cleanSearchTitle(track.title);
        const cleanArtist = (track.artist && track.artist !== '本地音轨') ? track.artist.trim() : '';
        const query = [cleanTitle, cleanArtist].filter(Boolean).join(' ');
        if (!query) return;

        const cacheKey = query.toLowerCase();
        const cached = loadMetaCache()[cacheKey];
        if (cached) {
            let applied = false;
            if (needCover && cached.cover) { track.cover = cached.cover; track.hasOnlineCover = true; applied = true; }
            if (needLrc && cached.lrc) {
                const parsed = parseLrc(cached.lrc);
                if (parsed.length) { track.lyrics = parsed; track.hasOnlineLrc = true; applied = true; }
            }
            if (applied && state.tracks[state.currentIndex] === track) { syncTrackVisuals(track); return; }
        }

        if (state.tracks[state.currentIndex] === track) els.badgeMetaSource.textContent = '联网匹配中…';

        const [covers, lrcs] = await Promise.all([
            needCover ? searchOnlineCovers(query, cleanTitle, cleanArtist) : Promise.resolve([]),
            needLrc ? searchOnlineLyrics(query, cleanTitle, cleanArtist, track.duration) : Promise.resolve([]),
        ]);

        let gotCover = false, gotLrc = false;
        const patch = {};
        if (needCover && covers.length) {
            track.cover = covers[0].cover; track.hasOnlineCover = true;
            if (!cleanArtist && covers[0].artist) track.artist = covers[0].artist;
            patch.cover = covers[0].cover; gotCover = true;
        }
        if (needLrc && lrcs.length) {
            const best = lrcs[0];
            const parsed = best.syncedLyrics ? parseLrc(best.syncedLyrics) : parsePlainLyrics(best.plainLyrics, track.duration || best.duration);
            if (parsed.length) {
                track.lyrics = parsed; track.hasOnlineLrc = true;
                if (best.syncedLyrics) patch.lrc = best.syncedLyrics;
                gotLrc = true;
            }
        }
        if (gotCover || gotLrc) {
            saveMetaCache(cacheKey, patch);
            if (state.tracks[state.currentIndex] === track) {
                syncTrackVisuals(track);
                showToast(gotCover && gotLrc ? '已自动联网匹配高清封面与同步歌词' : (gotCover ? '已自动匹配高清封面' : '已自动匹配同步歌词'));
            }
            renderPlaylist();
        } else if (state.tracks[state.currentIndex] === track) {
            updateMetaBadge(track);
        }
    }

    async function runManualSearch() {
        const q = els.searchQueryInput.value.trim();
        if (!q) { showToast('请输入歌名或歌手关键词'); return; }
        els.coverResults.innerHTML = '<div class="hint-line">正在检索高清封面…</div>';
        els.lrcResults.innerHTML = '<div class="hint-line">正在检索 LRCLIB 同步歌词…</div>';

        const cur = state.tracks[state.currentIndex];
        const parts = q.split(/\s+/);
        const [covers, lrcs] = await Promise.all([
            searchOnlineCovers(q, parts[0], parts.slice(1).join(' ')),
            searchOnlineLyrics(q, q, '', cur ? cur.duration : 0),
        ]);

        els.coverResultCount.textContent = String(covers.length);
        els.coverResults.innerHTML = covers.length ? '' : '<div class="hint-line">未找到封面，可缩短关键词或点队列“换封面”</div>';
        covers.forEach((c) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'sr-card';
            btn.innerHTML = `<img class="sr-img" src="${c.cover}" alt=""><div class="sr-meta"><div class="sr-t"></div><div class="sr-s"></div></div><span class="sr-tag">${c.source}</span>`;
            btn.querySelector('.sr-t').textContent = c.title;
            btn.querySelector('.sr-s').textContent = [c.artist, c.album].filter(Boolean).join(' · ');
            btn.addEventListener('click', () => {
                const track = state.tracks[state.currentIndex];
                if (!track) return;
                track.cover = c.cover; track.hasOnlineCover = true;
                syncTrackVisuals(track); renderPlaylist();
                saveMetaCache(q.toLowerCase(), { cover: c.cover });
                showToast(`已应用 ${c.source} 封面`);
            });
            els.coverResults.appendChild(btn);
        });

        els.lrcResultCount.textContent = String(lrcs.length);
        els.lrcResults.innerHTML = lrcs.length ? '' : '<div class="hint-line">未搜到歌词，可尝试纯歌名或导入本地 .lrc</div>';
        lrcs.forEach((l) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'sr-card';
            btn.innerHTML = `<div class="sr-meta"><div class="sr-t"></div><div class="sr-s"></div></div><span class="sr-tag">${l.syncedLyrics ? 'LRC 同步' : '纯文本'} · ${formatTime(l.duration)}</span>`;
            btn.querySelector('.sr-t').textContent = l.title;
            btn.querySelector('.sr-s').textContent = [l.artist, l.album].filter(Boolean).join(' · ');
            btn.addEventListener('click', () => {
                const track = state.tracks[state.currentIndex];
                if (!track) return;
                const parsed = l.syncedLyrics ? parseLrc(l.syncedLyrics) : parsePlainLyrics(l.plainLyrics, track.duration || l.duration);
                track.lyrics = parsed; track.hasOnlineLrc = true;
                renderLyricsDOM(parsed); updateMetaBadge(track);
                if (l.syncedLyrics) saveMetaCache(q.toLowerCase(), { lrc: l.syncedLyrics });
                showToast(`已应用同步歌词（${parsed.length} 行）`);
            });
            els.lrcResults.appendChild(btn);
        });
    }

    // =========================================================================
    // 8. 歌词渲染、弹簧滚动 & QueMusic 卡拉 OK 逐字平滑扫光
    // =========================================================================
    const JP_KANA_RE = /[\u3040-\u30FF\u31F0-\u31FF]/;
    const CJK_RE = /[\u3400-\u9FFF\uF900-\uFAFF]/;
    const LYRIC_FONT_LABELS = {
        auto: '智能混排',
        baige: '白鸽行书',
        memo: '梅干手写',
        gothic: '新桥黑体',
    };

    function classifyLyricLang(text) {
        if (!text) return '';
        if (JP_KANA_RE.test(text)) return 'is-jp-line';
        if (!CJK_RE.test(text) && /[A-Za-z0-9]/.test(text)) return 'is-en-line';
        return '';
    }

    function applyLyricFont(mode) {
        const key = LYRIC_FONT_LABELS[mode] ? mode : 'auto';
        document.body.dataset.lyricFont = key;
        if (els.lyricFontDesc) els.lyricFontDesc.textContent = LYRIC_FONT_LABELS[key];
        if (els.lyricFontChips) {
            els.lyricFontChips.querySelectorAll('.s-chip').forEach((x) => {
                x.classList.toggle('is-active', x.dataset.lfont === key);
            });
        }
        try { localStorage.setItem('riceVizLyricFont', key); } catch (_) {}
    }

    function renderLyricsDOM(lyrics) {
        state.activeLyricIdx = -1;
        const list = (lyrics && lyrics.length) ? lyrics : [
            { time: 0, main: '纯音乐，请欣赏', sub: '点击顶部搜索图标可联网匹配歌词，或直接拖入本地 .lrc' },
        ];
        els.stageLyricsTrack.innerHTML = '';
        els.fluidLyricsTrack.innerHTML = '';
        list.forEach((item) => {
            const langCls = classifyLyricLang(item.main);
            const s = document.createElement('div');
            s.className = langCls ? `sl-line ${langCls}` : 'sl-line';
            s.innerHTML = `<div class="sl-main"></div>${item.sub ? '<div class="sl-sub"></div>' : ''}`;
            s.querySelector('.sl-main').textContent = item.main;
            if (item.sub) s.querySelector('.sl-sub').textContent = item.sub;
            s.addEventListener('click', () => seekToTime(item.time));
            els.stageLyricsTrack.appendChild(s);

            const f = document.createElement('div');
            f.className = langCls ? `fl-line ${langCls}` : 'fl-line';
            f.innerHTML = `<div class="fl-main"></div>${item.sub ? '<div class="fl-sub"></div>' : ''}`;
            f.querySelector('.fl-main').textContent = item.main;
            if (item.sub) f.querySelector('.fl-sub').textContent = item.sub;
            f.addEventListener('click', () => seekToTime(item.time));
            els.fluidLyricsTrack.appendChild(f);
        });
        updateActiveLyric(audio.currentTime || 0, true);
    }

    let isUserScrollingLyrics = false;
    let lyricScrollTimer = null;

    function scrollFluidToIndex(idx, smooth = true) {
        const vp = els.fluidLyricsViewport;
        const el = els.fluidLyricsTrack.children[idx];
        if (!vp || !el) return;
        const vpH = vp.clientHeight || 540;
        const targetTop = Math.max(0, el.offsetTop - vpH * 0.44 + el.offsetHeight * 0.5);
        vp.scrollTo({ top: targetTop, behavior: smooth ? 'smooth' : 'auto' });
    }

    function markUserScrollingLyrics() {
        isUserScrollingLyrics = true;
        document.body.classList.add('is-lyric-scrolling');
        clearTimeout(lyricScrollTimer);
        lyricScrollTimer = setTimeout(() => {
            isUserScrollingLyrics = false;
            document.body.classList.remove('is-lyric-scrolling');
            if (state.activeLyricIdx >= 0) scrollFluidToIndex(state.activeLyricIdx, true);
        }, 3200);
    }

    els.fluidLyricsViewport.addEventListener('wheel', markUserScrollingLyrics, { passive: true });
    els.fluidLyricsViewport.addEventListener('touchstart', markUserScrollingLyrics, { passive: true });
    els.fluidLyricsViewport.addEventListener('touchmove', markUserScrollingLyrics, { passive: true });

    function updateActiveLyric(currentSec, force = false) {
        const track = state.tracks[state.currentIndex];
        const list = (track && track.lyrics && track.lyrics.length) ? track.lyrics : null;
        if (!list) {
            els.stageLyricsTrack.style.transform = 'translateY(0px)';
            if (els.fluidLyricsViewport) els.fluidLyricsViewport.scrollTop = 0;
            if (els.stageLyricsTrack.children[0]) els.stageLyricsTrack.children[0].classList.add('is-active');
            if (els.fluidLyricsTrack.children[0]) els.fluidLyricsTrack.children[0].classList.add('is-active');
            return;
        }

        let active = 0;
        for (let i = 0; i < list.length; i++) {
            if (currentSec + 0.12 >= list[i].time) active = i;
            else break;
        }

        // 实时逐字扫光进度（驱动流体页 --sweep 渐变，还原 QueMusic lyric2.jpg！）
        const curLine = list[active];
        const nextLine = list[active + 1];
        const lineDur = nextLine ? Math.max(0.8, nextLine.time - curLine.time) : Math.max(3.5, (audio.duration || curLine.time + 5) - curLine.time);
        const sweepPct = Math.max(0, Math.min(100, ((currentSec - curLine.time) / lineDur) * 100));
        const activeFluidEl = els.fluidLyricsTrack.children[active];
        if (activeFluidEl) activeFluidEl.style.setProperty('--sweep', `${sweepPct.toFixed(1)}%`);

        if (active === state.activeLyricIdx && !force) return;
        state.activeLyricIdx = active;

        const sCh = els.stageLyricsTrack.children;
        const fCh = els.fluidLyricsTrack.children;
        for (let i = 0; i < sCh.length; i++) {
            const d = Math.abs(i - active);
            sCh[i].classList.toggle('is-active', d === 0);
            sCh[i].classList.toggle('is-near', d === 1);
            fCh[i].classList.toggle('is-active', d === 0);
            fCh[i].classList.toggle('is-near', d === 1);
        }
        if (sCh[active]) {
            const centerOff = (state.mode === '3d' && state.presetIdx === 6) ? 56 : 180;
            els.stageLyricsTrack.style.transform = `translateY(${-(sCh[active].offsetTop - centerOff + sCh[active].offsetHeight * 0.5)}px)`;
        }
        if (fCh[active] && !isUserScrollingLyrics) {
            scrollFluidToIndex(active, !force);
        }
    }

    function seekToTime(sec) {
        if (!Number.isFinite(sec)) return;
        // 点击任意歌词行跳转时立刻恢复自动跟随与聚焦
        isUserScrollingLyrics = false;
        clearTimeout(lyricScrollTimer);
        document.body.classList.remove('is-lyric-scrolling');
        if (!state.isPlaying) playAudio();
        if (Number.isFinite(audio.duration) && audio.duration > 0) {
            audio.currentTime = Math.max(0, Math.min(audio.duration, sec));
            updateActiveLyric(audio.currentTime, true);
        }
    }

    // =========================================================================
    // 9. 队列与本地文件导入
    // =========================================================================
    let toastTimer = null;
    function showToast(msg) {
        els.vizToast.textContent = msg;
        els.vizToast.classList.add('is-show');
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => els.vizToast.classList.remove('is-show'), 2600);
    }
    function formatTime(sec) {
        if (!Number.isFinite(sec) || sec < 0) return '00:00';
        const s = Math.floor(sec);
        return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
    }
    function updateMetaBadge(t) {
        const p = [];
        if (t.hasLocalCover) p.push('本地封面'); else if (t.hasOnlineCover) p.push('联网封面');
        if (t.hasLocalLrc) p.push('本地歌词'); else if (t.hasOnlineLrc) p.push('联网歌词');
        els.badgeMetaSource.textContent = p.length ? p.join(' · ') : (t.id === DEMO_TRACK.id ? '内置曲目' : '默认封面');
    }
    function syncTrackVisuals(track) {
        els.barTitle.textContent = track.title;
        els.barArtist.textContent = track.artist || '本地音轨';
        els.fluidTitle.textContent = track.title;
        els.fluidArtist.textContent = track.artist || '本地音轨';
        els.badgeFormat.textContent = track.ext || 'LOCAL';
        els.barCoverImg.src = track.cover;
        els.fluidCoverImg.src = track.cover;
        if (els.hzCoverImg) els.hzCoverImg.src = track.cover;
        extractCoverColors(track.cover);
        updateMetaBadge(track);
        renderLyricsDOM(track.lyrics);
    }

    async function importFiles(fileList) {
        const all = Array.from(fileList || []);
        const audioFiles = all.filter((f) => (f.type && f.type.startsWith('audio/')) || AUDIO_EXT_RE.test(f.name));
        const lrcFiles = all.filter((f) => /\.(lrc|txt)$/i.test(f.name));
        const imgFiles = all.filter((f) => (f.type && f.type.startsWith('image/')) || IMG_EXT_RE.test(f.name));

        const lrcMap = new Map();
        for (const lf of lrcFiles) {
            try {
                const parsed = parseLrc(await lf.text());
                if (parsed.length) lrcMap.set(lf.name.replace(/\.[^.]+$/, '').trim().toLowerCase(), parsed);
            } catch (_) {}
        }
        const imgMap = new Map();
        let folderCover = '';
        for (const imf of imgFiles) {
            const url = URL.createObjectURL(imf);
            const base = imf.name.replace(/\.[^.]+$/, '').trim().toLowerCase();
            imgMap.set(base, url);
            if (!folderCover && /^(cover|folder|front|album|artwork)$/.test(base)) folderCover = url;
        }

        if (!audioFiles.length && imgFiles.length && !lrcFiles.length) {
            const cur = state.tracks[state.currentIndex];
            if (cur) { cur.cover = imgMap.values().next().value; cur.hasLocalCover = true; syncTrackVisuals(cur); renderPlaylist(); showToast('已应用本地封面'); }
            return;
        }
        if (!audioFiles.length && lrcFiles.length) {
            const cur = state.tracks[state.currentIndex];
            const first = lrcMap.values().next().value;
            if (first && cur) { cur.lyrics = first; cur.hasLocalLrc = true; syncTrackVisuals(cur); renderPlaylist(); showToast(`已载入本地歌词（${first.length} 行）`); }
            else showToast('未检测到有效 [mm:ss] LRC 歌词');
            return;
        }
        if (!audioFiles.length) { showToast('未找到支持的音频文件'); return; }

        const replaceDemo = state.tracks.length === 1 && state.tracks[0].id === DEMO_TRACK.id && !state.isPlaying;
        const startIdx = replaceDemo ? 0 : state.tracks.length;
        if (replaceDemo) state.tracks = [];

        for (let i = 0; i < audioFiles.length; i++) {
            const file = audioFiles[i];
            const parsed = parseFilename(file.name);
            const meta = await extractLocalMeta(file);
            const sideImg = imgMap.get(parsed.base) || folderCover || '';
            const chosenCover = meta.coverUrl || sideImg || FALLBACK_COVERS[(startIdx + i) % FALLBACK_COVERS.length];
            let lyrics = lrcMap.get(parsed.base) || [];
            let hasLocalLrc = lyrics.length > 0;
            if (!hasLocalLrc && meta.lrcText) {
                const elrc = parseLrc(meta.lrcText);
                if (elrc.length) { lyrics = elrc; hasLocalLrc = true; }
            }
            state.tracks.push({
                id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
                title: meta.title || parsed.title,
                artist: meta.artist || parsed.artist || '本地音轨',
                album: meta.album || '',
                src: URL.createObjectURL(file),
                cover: chosenCover,
                isObjectUrl: true,
                hasLocalCover: Boolean(meta.coverUrl || sideImg),
                hasOnlineCover: false,
                hasLocalLrc,
                hasOnlineLrc: false,
                duration: 0,
                ext: parsed.ext,
                lyrics,
            });
        }
        document.body.classList.add('has-interacted');
        renderPlaylist();
        showToast(`已导入 ${audioFiles.length} 首本地音轨`);
        loadTrack(startIdx, true);
    }

    function loadTrack(index, autoPlay = false) {
        if (!state.tracks.length) return;
        const idx = ((index % state.tracks.length) + state.tracks.length) % state.tracks.length;
        state.currentIndex = idx;
        const track = state.tracks[idx];
        audio.src = track.src;
        audio.load();
        syncTrackVisuals(track);
        els.likeBtn.classList.toggle('is-active', state.likedIds.has(track.id));
        els.barTime.textContent = `00:00 / ${track.duration ? formatTime(track.duration) : '00:00'}`;
        els.progressFill.style.width = '0%';
        els.searchQueryInput.value = [cleanSearchTitle(track.title), track.artist === '本地音轨' ? '' : track.artist].filter(Boolean).join(' ');
        renderPlaylist();
        if (autoPlay) playAudio();
        autoEnrichTrack(track);
    }

    async function playAudio() {
        if (!state.tracks.length) return;
        if (!audio.src) loadTrack(state.currentIndex, false);
        ensureAudioGraph();
        try {
            await audio.play();
            state.isPlaying = true;
            document.body.classList.add('is-playing', 'has-interacted');
            syncPlayIcon();
        } catch (_) { showToast('请点击播放按钮以解锁音频'); }
    }
    function pauseAudio() { audio.pause(); state.isPlaying = false; document.body.classList.remove('is-playing'); syncPlayIcon(); }
    function togglePlay() { if (state.isPlaying) pauseAudio(); else playAudio(); }
    function nextTrack(fromEnded = false) {
        if (!state.tracks.length) return;
        if (fromEnded && state.loopMode === 'one') { audio.currentTime = 0; playAudio(); return; }
        let n = state.currentIndex + 1;
        if (state.loopMode === 'shuffle' && state.tracks.length > 1) {
            do { n = Math.floor(Math.random() * state.tracks.length); } while (n === state.currentIndex);
        }
        loadTrack(n, true);
    }
    function prevTrack() {
        if (!state.tracks.length) return;
        if (audio.currentTime > 3) { audio.currentTime = 0; return; }
        loadTrack(state.currentIndex - 1, true);
    }
    function removeTrack(idx) {
        const t = state.tracks[idx];
        if (!t) return;
        if (t.isObjectUrl) URL.revokeObjectURL(t.src);
        if (t.hasLocalCover && t.cover.startsWith('blob:')) URL.revokeObjectURL(t.cover);
        state.tracks.splice(idx, 1);
        if (!state.tracks.length) { pauseAudio(); state.tracks = [{ ...DEMO_TRACK }]; loadTrack(0, false); return; }
        if (idx === state.currentIndex) loadTrack(Math.min(idx, state.tracks.length - 1), state.isPlaying);
        else { if (idx < state.currentIndex) state.currentIndex--; renderPlaylist(); }
    }
    function syncPlayIcon() {
        els.playBtn.innerHTML = `<i class="ic ic-lg" data-lucide="${state.isPlaying ? 'pause' : 'play'}"></i>`;
        refreshIcons();
    }
    function renderPlaylist() {
        els.queueCount.textContent = `${state.tracks.length} 首`;
        els.playlistList.innerHTML = '';
        const frag = document.createDocumentFragment();
        state.tracks.forEach((t, i) => {
            const row = document.createElement('div');
            row.className = 'pl-row' + (i === state.currentIndex ? ' is-active' : '');
            row.innerHTML = `<img class="pl-cover" src="${t.cover}" alt=""><div class="pl-info"><div class="pl-name"></div><div class="pl-sub"></div></div><span class="pl-dur">${t.duration ? formatTime(t.duration) : t.ext}</span><button type="button" class="pl-del" aria-label="移除"><i class="ic ic-sm" data-lucide="x"></i></button>`;
            row.querySelector('.pl-name').textContent = t.title;
            row.querySelector('.pl-sub').textContent = [t.artist, t.lyrics && t.lyrics.length ? 'LRC' : ''].filter(Boolean).join(' · ');
            row.addEventListener('click', (e) => {
                if (e.target.closest('.pl-del')) return;
                if (i === state.currentIndex) togglePlay(); else loadTrack(i, true);
            });
            row.querySelector('.pl-del').addEventListener('click', (e) => { e.stopPropagation(); removeTrack(i); });
            frag.appendChild(row);
        });
        els.playlistList.appendChild(frag);
        refreshIcons();
    }
    function refreshIcons() { if (window.lucide && typeof window.lucide.createIcons === 'function') window.lucide.createIcons(); }

    // =========================================================================
    // 10. 模式切换、3D 轨道拖拽（按住转 + 松手甩动惯性 + 滚轮缩放 + 双击回正）
    // =========================================================================
    function setMode(mode) {
        state.mode = mode === 'fluid' ? 'fluid' : '3d';
        document.body.dataset.mode = state.mode;
        applyPreset(state.presetIdx);
        setTimeout(() => updateActiveLyric(audio.currentTime || 0, true), 60);
    }

    function toggleDrawer(which) {
        const map = { queue: els.queueDrawer, search: els.searchDrawer, studio: els.studioDrawer };
        const opening = which !== 'none' && map[which] && !map[which].classList.contains('is-open');
        Object.entries(map).forEach(([k, el]) => el.classList.toggle('is-open', opening && k === which));
        els.queueBtn.classList.toggle('is-active', opening && which === 'queue');
        els.topSearchBtn.classList.toggle('is-active', opening && which === 'search');
        els.barMatchBtn.classList.toggle('is-active', opening && which === 'search');
        els.studioBtn.classList.toggle('is-active', opening && which === 'studio');
        els.eqToggleBtn.classList.toggle('is-active', opening && which === 'studio');
        els.fabDiyBtn.classList.toggle('is-active', opening && which === 'studio');
        if (opening && which === 'search' && !els.coverResults.children.length && !els.lrcResults.children.length) runManualSearch();
    }

    // 3D 轨道拖动交互（严格复刻 QueMusic Lyrics3D.qml 手感！）
    let dragLastX = 0, dragLastY = 0, dragLastTs = 0;
    els.glCanvas.addEventListener('pointerdown', (e) => {
        if (state.mode !== '3d' || e.button !== 0) return;
        state.dragging = true;
        state.resetAnim = null;
        state.velTheta = 0; state.velPhi = 0;
        dragLastX = e.clientX; dragLastY = e.clientY; dragLastTs = performance.now();
        els.glCanvas.setPointerCapture(e.pointerId);
    });
    els.glCanvas.addEventListener('pointermove', (e) => {
        if (!state.dragging) return;
        const now = performance.now();
        const dt = Math.max(0.008, (now - dragLastTs) / 1000);
        const dx = e.clientX - dragLastX;
        const dy = e.clientY - dragLastY;
        const sens = 0.0044;
        state.camTheta += dx * sens;
        state.camPhi = Math.max(-1.25, Math.min(1.25, state.camPhi + dy * sens));
        state.velTheta = Math.max(-6, Math.min(6, (dx * sens) / dt));
        state.velPhi = Math.max(-6, Math.min(6, (dy * sens) / dt));
        dragLastX = e.clientX; dragLastY = e.clientY; dragLastTs = now;
    });
    const endOrbit = () => { state.dragging = false; };
    els.glCanvas.addEventListener('pointerup', endOrbit);
    els.glCanvas.addEventListener('pointercancel', endOrbit);
    els.glCanvas.addEventListener('dblclick', () => {
        if (state.mode !== '3d') return;
        state.velTheta = 0; state.velPhi = 0;
        state.resetAnim = { t0: performance.now(), th0: state.camTheta, ph0: state.camPhi };
        showToast('视角已平滑回正');
    });
    els.glCanvas.addEventListener('wheel', (e) => {
        if (state.mode !== '3d') return;
        e.preventDefault();
        state.camRadius = Math.max(5.5, Math.min(14.0, state.camRadius + e.deltaY * 0.004));
        els.camDistSlider.value = state.camRadius.toFixed(1);
        els.camDistVal.textContent = state.camRadius.toFixed(1);
    }, { passive: false });

    // =========================================================================
    // 11. 主渲染循环（60FPS 同步着色器 + 惯性相机 + 逐字歌词扫光）
    // =========================================================================
    let lastFrameMs = performance.now();
    let animTime = 0;

    function handleResize() {
        const w = window.innerWidth, h = window.innerHeight;
        const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
        renderer.setPixelRatio(dpr);
        renderer.setSize(w, h, false);
        sharedUniforms.uResolution.value.set(w * dpr, h * dpr);
        sharedUniforms.u_resolution.value.set(w * dpr, h * dpr);
    }

    function animate(nowMs) {
        const dt = Math.min(0.05, Math.max(0.001, (nowMs - lastFrameMs) / 1000));
        lastFrameMs = nowMs;
        animTime += dt;

        updateAudioFeatures(animTime, dt);

        // 相机双击回正或松手甩动惯性
        if (state.resetAnim) {
            const p = Math.min(1, (nowMs - state.resetAnim.t0) / 600);
            const ease = 1 - Math.pow(1 - p, 3);
            let dTh = -state.resetAnim.th0;
            dTh -= Math.PI * 2 * Math.round(dTh / (Math.PI * 2));
            state.camTheta = state.resetAnim.th0 + dTh * ease;
            state.camPhi = state.resetAnim.ph0 + (0.34 - state.resetAnim.ph0) * ease;
            if (p >= 1) state.resetAnim = null;
        } else if (!state.dragging && (Math.abs(state.velTheta) > 0.004 || Math.abs(state.velPhi) > 0.004)) {
            state.camTheta += state.velTheta * dt;
            state.camPhi = Math.max(-1.25, Math.min(1.25, state.camPhi + state.velPhi * dt));
            const damp = Math.pow(0.90, dt * 60);
            state.velTheta *= damp;
            state.velPhi *= damp;
        }

        const breath = state.dragging ? 0.25 : 1.0;
        sharedUniforms.uCamTheta.value = state.camTheta + Math.sin(animTime * 0.14) * 0.04 * breath;
        sharedUniforms.uCamPhi.value   = state.camPhi   + Math.sin(animTime * 0.10 + 1.0) * 0.015 * breath;
        sharedUniforms.uCamRadius.value = state.camRadius;
        sharedUniforms.uTime.value = animTime;
        sharedUniforms.u_time.value = animTime;
        sharedUniforms.uLow.value = aud.low;
        sharedUniforms.uMid.value = aud.mid;
        sharedUniforms.uHigh.value = aud.high;
        sharedUniforms.uAir.value = aud.air;
        sharedUniforms.uLevel.value = aud.level;
        sharedUniforms.uBeat.value = aud.beat;
        sharedUniforms.uBright.value = state.bright;
        sharedUniforms.uAudio.value = state.audioGain;
        sharedUniforms.uField.value = state.fieldScale;

        renderer.render(scene, camera);

        if (state.isPlaying) {
            updateActiveLyric(audio.currentTime);
        }
        if (state.mode === 'fluid') {
            els.fluidCoverCard.style.transform = `scale(${(1 + aud.low * 0.032).toFixed(3)})`;
        } else if (state.presetIdx === 6 && els.hzDiscBtn) {
            els.hzDiscBtn.style.transform = `scale(${(1 + aud.low * 0.075 + aud.beat * 0.045).toFixed(3)})`;
        }
        requestAnimationFrame(animate);
    }

    // =========================================================================
    // 12. 全部按钮与键盘事件绑定
    // =========================================================================
    audio.addEventListener('loadedmetadata', () => {
        const t = state.tracks[state.currentIndex];
        if (t && Number.isFinite(audio.duration)) {
            t.duration = audio.duration;
            els.barTime.textContent = `${formatTime(audio.currentTime)} / ${formatTime(audio.duration)}`;
            renderPlaylist();
        }
    });
    audio.addEventListener('timeupdate', () => {
        if (state.isDraggingProgress) return;
        const dur = audio.duration;
        if (Number.isFinite(dur) && dur > 0) {
            const pct = Math.min(100, (audio.currentTime / dur) * 100);
            els.progressFill.style.width = `${pct}%`;
            els.barTime.textContent = `${formatTime(audio.currentTime)} / ${formatTime(dur)}`;
        }
    });
    audio.addEventListener('ended', () => nextTrack(true));
    audio.addEventListener('play', () => { state.isPlaying = true; document.body.classList.add('is-playing', 'has-interacted'); syncPlayIcon(); });
    audio.addEventListener('pause', () => { state.isPlaying = false; document.body.classList.remove('is-playing'); syncPlayIcon(); });

    const updateScrub = (cx) => {
        const r = els.progressBar.getBoundingClientRect();
        const ratio = Math.max(0, Math.min(1, (cx - r.left) / r.width));
        els.progressFill.style.width = `${ratio * 100}%`;
        if (Number.isFinite(audio.duration) && audio.duration > 0) els.barTime.textContent = `${formatTime(ratio * audio.duration)} / ${formatTime(audio.duration)}`;
        return ratio;
    };
    els.progressBar.addEventListener('pointerdown', (e) => {
        state.isDraggingProgress = true; els.progressBar.classList.add('is-dragging');
        els.progressBar.setPointerCapture(e.pointerId); updateScrub(e.clientX);
    });
    els.progressBar.addEventListener('pointermove', (e) => { if (state.isDraggingProgress) updateScrub(e.clientX); });
    const endScrub = (e) => {
        if (!state.isDraggingProgress) return;
        const ratio = updateScrub(e.clientX);
        state.isDraggingProgress = false; els.progressBar.classList.remove('is-dragging');
        if (Number.isFinite(audio.duration) && audio.duration > 0) { audio.currentTime = ratio * audio.duration; updateActiveLyric(audio.currentTime, true); }
    };
    els.progressBar.addEventListener('pointerup', endScrub);
    els.progressBar.addEventListener('pointercancel', endScrub);

    els.playBtn.addEventListener('click', togglePlay);
    els.fluidCoverCard.addEventListener('click', togglePlay);
    if (els.hzDiscBtn) els.hzDiscBtn.addEventListener('click', togglePlay);
    els.barCoverImg.addEventListener('click', () => setMode(state.mode === 'fluid' ? '3d' : 'fluid'));
    els.topSwitchModeBtn.addEventListener('click', () => setMode(state.mode === 'fluid' ? '3d' : 'fluid'));
    els.prevBtn.addEventListener('click', prevTrack);
    els.nextBtn.addEventListener('click', () => nextTrack(false));

    els.likeBtn.addEventListener('click', () => {
        const t = state.tracks[state.currentIndex];
        if (!t) return;
        if (state.likedIds.has(t.id)) state.likedIds.delete(t.id); else state.likedIds.add(t.id);
        els.likeBtn.classList.toggle('is-active', state.likedIds.has(t.id));
    });
    els.loopBtn.addEventListener('click', () => {
        state.loopMode = LOOP_MODES[(LOOP_MODES.indexOf(state.loopMode) + 1) % LOOP_MODES.length];
        const map = { list: ['repeat', '列表循环'], one: ['repeat-1', '单曲循环'], shuffle: ['shuffle', '随机播放'] }[state.loopMode];
        els.loopBtn.title = map[1]; els.loopBtn.classList.toggle('is-active', state.loopMode !== 'list');
        els.loopBtn.innerHTML = `<i class="ic" data-lucide="${map[0]}"></i>`;
        refreshIcons(); showToast(`播放模式：${map[1]}`);
    });

    function syncVolumeUI() {
        audio.volume = state.muted ? 0 : state.volume;
        els.volSlider.value = String(state.muted ? 0 : state.volume);
        const ic = state.muted || state.volume === 0 ? 'volume-x' : (state.volume < 0.45 ? 'volume-1' : 'volume-2');
        els.muteBtn.innerHTML = `<i class="ic" data-lucide="${ic}"></i>`;
        refreshIcons();
    }
    els.volSlider.addEventListener('input', () => { state.volume = parseFloat(els.volSlider.value); state.muted = state.volume === 0; syncVolumeUI(); });
    els.muteBtn.addEventListener('click', () => { state.muted = !state.muted; if (!state.muted && state.volume === 0) state.volume = 0.6; syncVolumeUI(); });

    els.modeTabs.addEventListener('click', (e) => {
        const b = e.target.closest('.mode-tab');
        if (!b || !b.dataset.quick) return;
        const q = b.dataset.quick;
        if (q === 'fluid') setMode('fluid');
        else if (q === 'cubes') { state.mode = '3d'; document.body.dataset.mode = '3d'; applyPreset(0); }
        else if (q === 'electric-hz') { state.mode = '3d'; document.body.dataset.mode = '3d'; applyPreset(6); }
    });
    els.fabDiyBtn.addEventListener('click', () => toggleDrawer('studio'));
    els.fabToggleLyrics.addEventListener('click', () => {
        const off = document.body.classList.toggle('lyrics-off');
        els.fabToggleLyrics.classList.toggle('is-active', !off);
    });
    els.barToneBtn.addEventListener('click', () => {
        document.body.classList.toggle('bar-dark');
        showToast(document.body.classList.contains('bar-dark') ? '底栏：深夜磨砂' : '底栏：冰霜清透');
    });

    els.queueBtn.addEventListener('click', () => toggleDrawer('queue'));
    els.closeQueueBtn.addEventListener('click', () => toggleDrawer('none'));
    els.topSearchBtn.addEventListener('click', () => toggleDrawer('search'));
    els.barMatchBtn.addEventListener('click', () => toggleDrawer('search'));
    els.fluidMatchBtn.addEventListener('click', () => toggleDrawer('search'));
    els.closeSearchBtn.addEventListener('click', () => toggleDrawer('none'));
    els.studioBtn.addEventListener('click', () => toggleDrawer('studio'));
    els.eqToggleBtn.addEventListener('click', () => toggleDrawer('studio'));
    els.closeStudioBtn.addEventListener('click', () => toggleDrawer('none'));

    const togglePure = () => document.body.classList.toggle('is-pure');
    els.pureBtn.addEventListener('click', togglePure);
    els.exitPureBtn.addEventListener('click', togglePure);

    els.autoOnlineToggle.addEventListener('click', () => {
        state.autoOnline = !state.autoOnline;
        els.autoOnlineToggle.classList.toggle('is-active', state.autoOnline);
        els.autoOnlineToggle.textContent = state.autoOnline ? '已开启' : '仅本地';
    });
    els.runOnlineSearchBtn.addEventListener('click', runManualSearch);
    els.searchQueryInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') runManualSearch(); });
    els.applyLrcBtn.addEventListener('click', () => {
        const parsed = parseLrc(els.lrcTextarea.value);
        if (!parsed.length) { showToast('请输入带 [mm:ss] 时间戳的 LRC'); return; }
        const cur = state.tracks[state.currentIndex];
        if (cur) { cur.lyrics = parsed; cur.hasLocalLrc = true; syncTrackVisuals(cur); showToast(`已应用 ${parsed.length} 行歌词`); }
    });

    els.presetChips.addEventListener('click', (e) => {
        const b = e.target.closest('.s-chip');
        if (b && b.dataset.preset !== undefined) {
            if (state.mode !== '3d') setMode('3d');
            applyPreset(Number(b.dataset.preset));
        }
    });
    els.eqChips.addEventListener('click', (e) => { const b = e.target.closest('.s-chip'); if (b && b.dataset.eq) applyEqPreset(b.dataset.eq); });
    els.palChips.addEventListener('click', (e) => {
        const b = e.target.closest('.s-chip');
        if (!b || !b.dataset.pal) return;
        state.palette = b.dataset.pal;
        els.palDesc.textContent = PALETTES[state.palette].name;
        els.palChips.querySelectorAll('.s-chip').forEach((x) => x.classList.toggle('is-active', x === b));
        syncColorsToShaders();
    });
    if (els.lyricFontChips) {
        try { applyLyricFont(localStorage.getItem('riceVizLyricFont') || 'auto'); } catch (_) { applyLyricFont('auto'); }
        els.lyricFontChips.addEventListener('click', (e) => {
            const b = e.target.closest('.s-chip');
            if (b && b.dataset.lfont) applyLyricFont(b.dataset.lfont);
        });
    }
    els.brightSlider.addEventListener('input', () => { state.bright = parseFloat(els.brightSlider.value); els.brightVal.textContent = `${state.bright.toFixed(2)}x`; });
    els.audioSlider.addEventListener('input', () => { state.audioGain = parseFloat(els.audioSlider.value); els.audioVal.textContent = `${state.audioGain.toFixed(2)}x`; });
    els.fieldSlider.addEventListener('input', () => { state.fieldScale = parseFloat(els.fieldSlider.value); els.fieldVal.textContent = `${state.fieldScale.toFixed(2)}x`; });
    els.camDistSlider.addEventListener('input', () => { state.camRadius = parseFloat(els.camDistSlider.value); els.camDistVal.textContent = state.camRadius.toFixed(1); });

    // 电弧 Hz 专属参数联动
    els.hzStyleChips.addEventListener('click', (e) => {
        const b = e.target.closest('.s-chip');
        if (b && b.dataset.hzstyle) applyHzStyle(b.dataset.hzstyle);
    });
    const markCustomHz = () => {
        els.hzStyleName.textContent = '自定义';
        els.hzStyleChips.querySelectorAll('.s-chip').forEach((b) => b.classList.remove('is-active'));
        if (state.mode !== '3d' || state.presetIdx !== 6) {
            state.mode = '3d'; document.body.dataset.mode = '3d'; applyPreset(6);
        }
        syncHzUniformsAndUI();
    };
    els.hzBarsSlider.addEventListener('input', () => { state.hzBars = parseInt(els.hzBarsSlider.value, 10); markCustomHz(); });
    els.hzRingSlider.addEventListener('input', () => { state.hzRingAmt = parseFloat(els.hzRingSlider.value); markCustomHz(); });
    els.ringArcSlider.addEventListener('input', () => { state.ringArcAmt = parseFloat(els.ringArcSlider.value); markCustomHz(); });
    els.boltAmtSlider.addEventListener('input', () => { state.boltAmt = parseFloat(els.boltAmtSlider.value); markCustomHz(); });
    els.arcChaosSlider.addEventListener('input', () => { state.arcChaos = parseFloat(els.arcChaosSlider.value); markCustomHz(); });
    els.floorSpecSlider.addEventListener('input', () => { state.floorSpecAmt = parseFloat(els.floorSpecSlider.value); markCustomHz(); });
    els.toggleHzDiscBtn.addEventListener('click', () => { state.showHzDisc = !state.showHzDisc; markCustomHz(); });
    els.toggleHzHudBtn.addEventListener('click', () => { state.showHzHud = !state.showHzHud; markCustomHz(); });

    const openPicker = () => els.fileInput.click();
    els.topPickAudioBtn.addEventListener('click', openPicker);
    els.pickFilesBtn.addEventListener('click', openPicker);
    els.wfPickBtn.addEventListener('click', openPicker);
    els.pickFolderBtn.addEventListener('click', () => els.folderInput.click());
    els.pickLrcBtn.addEventListener('click', () => els.lrcInput.click());
    els.pickCoverBtn.addEventListener('click', () => els.coverInput.click());
    els.wfPlayBtn.addEventListener('click', () => playAudio());
    els.clearQueueBtn.addEventListener('click', () => {
        state.tracks.forEach((t) => {
            if (t.isObjectUrl) URL.revokeObjectURL(t.src);
            if (t.hasLocalCover && t.cover.startsWith('blob:')) URL.revokeObjectURL(t.cover);
        });
        pauseAudio(); state.tracks = [{ ...DEMO_TRACK }]; loadTrack(0, false); showToast('队列已重置');
    });

    els.fileInput.addEventListener('change', (e) => { importFiles(e.target.files); e.target.value = ''; });
    els.folderInput.addEventListener('change', (e) => { importFiles(e.target.files); e.target.value = ''; });
    els.lrcInput.addEventListener('change', (e) => { importFiles(e.target.files); e.target.value = ''; });
    els.coverInput.addEventListener('change', (e) => { importFiles(e.target.files); e.target.value = ''; });

    let dragDepth = 0;
    window.addEventListener('dragenter', (e) => {
        if (!e.dataTransfer || !Array.from(e.dataTransfer.types || []).includes('Files')) return;
        e.preventDefault(); dragDepth++; els.dropOverlay.classList.add('is-visible');
    });
    window.addEventListener('dragover', (e) => { if (dragDepth > 0) e.preventDefault(); });
    window.addEventListener('dragleave', () => { dragDepth = Math.max(0, dragDepth - 1); if (dragDepth === 0) els.dropOverlay.classList.remove('is-visible'); });
    window.addEventListener('drop', (e) => {
        e.preventDefault(); dragDepth = 0; els.dropOverlay.classList.remove('is-visible');
        if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length) importFiles(e.dataTransfer.files);
    });

    window.addEventListener('keydown', (e) => {
        if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
        if (e.code === 'Space') { e.preventDefault(); togglePlay(); }
        else if (e.key >= '1' && e.key <= '7') { state.mode = '3d'; document.body.dataset.mode = '3d'; applyPreset(Number(e.key) - 1); }
        else if (e.key === 'f' || e.key === 'F') setMode(state.mode === 'fluid' ? '3d' : 'fluid');
        else if (e.key === 'h' || e.key === 'H') togglePure();
        else if (e.key === 'l' || e.key === 'L') els.fabToggleLyrics.click();
        else if (e.key === 'm' || e.key === 'M') { state.muted = !state.muted; syncVolumeUI(); }
        else if (e.key === 'ArrowRight' && Number.isFinite(audio.duration)) audio.currentTime = Math.min(audio.duration, audio.currentTime + 5);
        else if (e.key === 'ArrowLeft') audio.currentTime = Math.max(0, audio.currentTime - 5);
    });

    window.addEventListener('resize', handleResize);

    // =========================================================================
    // 13. 启动
    // =========================================================================
    initWebGL();
    syncHzUniformsAndUI();
    handleResize();
    refreshIcons();
    loadTrack(0, false);
    requestAnimationFrame(animate);
})();
