(() => {
    'use strict';

    /* =================================================================
       2027 · 幻想乡跨年动效应用
       集成开源库：GSAP 3.12 + fireworks-js + canvas-confetti
       ================================================================= */

    const $ = (id) => document.getElementById(id);
    const pick = (arr) => arr[(Math.random() * arr.length) | 0];
    const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
    const reduceMotion = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);

    /* ---------------- 1. 音频系统：跨年 BGM + 现代清脆 UI/实录烟花 ---------------- */
    const SFX_MAP = {
        click:   './assets/audio/ui-click.mp3',
        sparkle: './assets/audio/ui-sparkle.mp3',
        whoosh:  './assets/audio/ui-whoosh.mp3',
        ring:    './assets/audio/ui-ring.mp3',
        happy:   './assets/audio/bell-happy.mp3',
        crystal: './assets/audio/chime-crystal.mp3',
    };

    const sfx = {
        enabled: true,
        last: new Map(),
        play(key, vol = 0.25) {
            if (!this.enabled || !SFX_MAP[key]) return;
            const now = performance.now();
            if (now - (this.last.get(key) || 0) < 120) return;
            this.last.set(key, now);
            try {
                const a = new Audio(SFX_MAP[key]);
                a.volume = clamp(vol, 0, 1);
                a.play().catch(() => {});
            } catch (_) {}
        },
    };

    const bgm = new Audio('./assets/audio/bgm-sleepy-cat.mp3');
    bgm.loop = true;
    bgm.volume = 0.34;

    const musicIsland = $('musicIsland');
    const musicState = $('musicState');
    musicIsland.addEventListener('click', () => {
        if (bgm.paused) {
            bgm.play().then(() => {
                musicIsland.classList.add('is-playing');
                musicIsland.setAttribute('aria-pressed', 'true');
                musicState.textContent = '正在播放 · 循环中';
            }).catch(() => showToast('浏览器拦截了自动播放，请再点一次'));
        } else {
            bgm.pause();
            musicIsland.classList.remove('is-playing');
            musicIsland.setAttribute('aria-pressed', 'false');
            musicState.textContent = '已暂停 · 点击播放';
        }
        sfx.play('click', 0.2);
    });

    function showToast(msg) {
        const el = $('toast');
        el.textContent = msg;
        el.classList.add('is-show');
        clearTimeout(showToast._t);
        showToast._t = setTimeout(() => el.classList.remove('is-show'), 2200);
    }

    /* ---------------- 2. 4K 场景配置 + 48° 斜切百叶窗 GSAP 转场 ---------------- */
    const SCENES = {
        remilia: {
            src: './img/ny-remilia-fireworks.jpg',
            alt: '蕾米莉亚湖畔手持仙女棒赏烟花',
            pos: 'center 26%',
            vinyl: './img/intro-avatar.webp',
            hue: { min: 320, max: 52 },
            confettiColors: ['#ff6b8b', '#fcd34d', '#ffffff', '#f472b6'],
        },
        yuyuko: {
            src: './img/ny-yuyuko-moon.jpg',
            alt: '西行寺幽幽子满月夜樱赏蝶',
            pos: 'center 24%',
            vinyl: './img/yuyuko-avatar.webp',
            hue: { min: 265, max: 345 },
            confettiColors: ['#d8b4fe', '#f9a8d4', '#ffffff', '#c084fc'],
        },
        shrine: {
            src: './img/ny-reimu-shrine.jpg',
            alt: '博丽灵梦星夜鸟居俯瞰万家灯火',
            pos: 'center 22%',
            vinyl: './img/reimu-avatar.webp',
            hue: { min: 168, max: 230 },
            confettiColors: ['#38bdf8', '#5eead4', '#fef08a', '#ffffff'],
        },
        festival: {
            src: './img/ny-reimu-festival.jpg',
            alt: '博丽灵梦与伊吹萃香灯笼锦鲤祭典夜空',
            pos: 'center 22%',
            vinyl: './img/marisa-avatar.webp',
            hue: { min: 15, max: 58 },
            confettiColors: ['#fbbf24', '#fb7185', '#fde68a', '#ffffff'],
        },
    };

    let currentScene = 'remilia';
    let isTransitioning = false;
    const blades = document.querySelectorAll('#shutterStage .shutter-blade');

    function playShutterIntro() {
        if (!window.gsap || reduceMotion) return;
        window.gsap.set(blades, { scaleY: 1 });
        window.gsap.to(blades, {
            scaleY: 0,
            duration: 0.72,
            stagger: 0.055,
            ease: 'power4.inOut',
            delay: 0.06,
        });
        window.gsap.from(['#hudTop', '.clock-shell', '#dockWrap'], {
            y: 18,
            opacity: 0,
            duration: 0.7,
            stagger: 0.09,
            ease: 'power3.out',
            delay: 0.35,
            clearProps: 'transform,opacity',
        });
    }

    /* astro-koharu 同款点击坐标圆形扩散转场 */
    function runRippleTransition(evt, mutator) {
        if (reduceMotion || typeof document.startViewTransition !== 'function') {
            mutator();
            return;
        }
        let x = window.innerWidth / 2;
        let y = window.innerHeight / 2;
        if (evt && typeof evt.clientX === 'number' && (evt.clientX || evt.clientY)) {
            x = evt.clientX;
            y = evt.clientY;
        } else if (evt && evt.getBoundingClientRect) {
            const r = evt.getBoundingClientRect();
            x = r.left + r.width / 2;
            y = r.top + r.height / 2;
        }
        const maxR = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
        const vt = document.startViewTransition(() => { mutator(); });
        vt.ready.then(() => {
            document.documentElement.animate(
                { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${maxR}px at ${x}px ${y}px)`] },
                { duration: 540, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', pseudoElement: '::view-transition-new(root)' }
            );
        }).catch(() => {});
    }

    function switchScene(key, originEvt) {
        if (!SCENES[key] || key === currentScene || isTransitioning) return;
        const sc = SCENES[key];
        currentScene = key;
        document.documentElement.dataset.scene = key;
        document.querySelectorAll('#sceneBar .scene-thumb').forEach((b) => {
            b.setAttribute('aria-pressed', String(b.dataset.scene === key));
        });

        const apply = () => {
            const img = $('bgArt');
            img.src = sc.src;
            img.alt = sc.alt;
            img.style.objectPosition = sc.pos;
            $('vinylCover').src = sc.vinyl;
            if (fw) fw.updateOptions({ hue: sc.hue });
        };

        sfx.play('whoosh', 0.24);
        if (typeof document.startViewTransition === 'function' && !reduceMotion) {
            runRippleTransition(originEvt, apply);
            return;
        }
        if (!window.gsap || reduceMotion) {
            apply();
            return;
        }

        isTransitioning = true;
        const tl = window.gsap.timeline({ onComplete: () => { isTransitioning = false; } });
        tl.to(blades, { scaleY: 1, duration: 0.34, stagger: 0.035, ease: 'power3.in' })
          .add(apply)
          .to(blades, { scaleY: 0, duration: 0.48, stagger: 0.04, ease: 'power4.out' });
    }

    $('sceneBar').addEventListener('click', (e) => {
        const b = e.target.closest('.scene-thumb');
        if (!b) return;
        switchScene(b.dataset.scene, e);
    });

    // 柔和 2.5D 鼠标景深
    if (!reduceMotion) {
        const bgImg = $('bgArt');
        window.addEventListener('pointermove', (e) => {
            const nx = (e.clientX / window.innerWidth - 0.5) * -18;
            const ny = (e.clientY / window.innerHeight - 0.5) * -12;
            bgImg.style.transform = `scale(1.04) translate3d(${nx}px, ${ny}px, 0)`;
        }, { passive: true });
    }

    /* ---------------- 3. fireworks-js 物理烟花 + canvas-confetti 礼炮 ---------------- */
    const fwContainer = $('fireworksStage');
    const FireworksCtor = window.Fireworks && (window.Fireworks.Fireworks || window.Fireworks.default);
    let fw = null;

    if (FireworksCtor) {
        fw = new FireworksCtor(fwContainer, {
            autoresize: true,
            opacity: 0.32,
            acceleration: 1.03,
            friction: 0.96,
            gravity: 1.35,
            particles: 78,
            traceLength: 3,
            traceSpeed: 9,
            explosion: 6,
            intensity: reduceMotion ? 4 : 14,
            flickering: 45,
            lineStyle: 'round',
            hue: SCENES.remilia.hue,
            delay: { min: 34, max: 66 },
            rocketsPoint: { min: 20, max: 80 },
            lineWidth: { explosion: { min: 1.2, max: 3.2 }, trace: { min: 1, max: 2 } },
            brightness: { min: 55, max: 86 },
            decay: { min: 0.014, max: 0.028 },
            mouse: { click: true, move: false, max: 3 },
            sound: {
                enabled: true,
                files: ['./assets/audio/firework-small.mp3', './assets/audio/firework-clear.mp3'],
                volume: { min: 10, max: 22 },
            },
        });
        fw.start();
    }

    function fireConfettiCannon(big = false) {
        if (typeof window.confetti !== 'function') return;
        const colors = SCENES[currentScene].confettiColors;
        const count = big ? 75 : 48;
        window.confetti({ particleCount: count, angle: 60, spread: 62, origin: { x: 0, y: 0.85 }, colors });
        window.confetti({ particleCount: count, angle: 120, spread: 62, origin: { x: 1, y: 0.85 }, colors });
        if (big) {
            setTimeout(() => {
                window.confetti({ particleCount: 90, spread: 100, origin: { x: 0.5, y: 0.42 }, colors });
            }, 340);
        }
    }

    $('confettiBtn').addEventListener('click', () => {
        sfx.play('sparkle', 0.28);
        fireConfettiCannon(false);
        if (fw) fw.launch(5);
    });

    $('sfxToggle').addEventListener('click', () => {
        sfx.enabled = !sfx.enabled;
        const btn = $('sfxToggle');
        btn.setAttribute('aria-pressed', String(sfx.enabled));
        if (fw) fw.updateOptions({ sound: { enabled: sfx.enabled } });
        if (sfx.enabled) sfx.play('crystal', 0.22);
        // ui-moments Bell Toggle 物理摆动动画
        btn.querySelectorAll('svg').forEach((svg) => {
            svg.classList.remove('bell-swing');
            void svg.offsetWidth;
            svg.classList.add('bell-swing');
        });
    });

    /* ---------------- 4. 动态年度 3D 机械翻页时钟 + 每年零点自动年份 +1 ---------------- */
    function resolveTargetYear(now = new Date()) {
        const y = now.getFullYear();
        // 元旦 00:00–00:59 庆祝刚跨入的新年；其余时间自动瞄准下一年零点（每年自动 +1）
        return (now.getMonth() === 0 && now.getDate() === 1 && now.getHours() === 0) ? y : (y + 1);
    }

    let TARGET_YEAR = resolveTargetYear(new Date());
    let PREV_YEAR = TARGET_YEAR - 1;
    let YEAR_START = new Date(PREV_YEAR, 0, 1, 0, 0, 0, 0).getTime();
    let TARGET_TS = new Date(TARGET_YEAR, 0, 1, 0, 0, 0, 0).getTime();

    const CN_DIGITS = '〇一二三四五六七八九';
    const cnYear = (y) => String(y).split('').map((d) => CN_DIGITS[Number(d)] || d).join('');

    function syncYearLabels() {
        document.title = `${TARGET_YEAR} · 幻想乡跨年倒计时`;
        document.querySelectorAll('.js-ny-year').forEach((el) => { el.textContent = String(TARGET_YEAR); });
        document.querySelectorAll('.js-ny-prev').forEach((el) => { el.textContent = String(PREV_YEAR); });
    }
    syncYearLabels();

    // 32-bit 安全链式年度零点定时器：每年 1/1 00:00:00 触发庆祝，01:00 后自动滚到下一年 (+1)
    let annualTimer = null;
    function scheduleAnnualRollover() {
        const MAX_MS = 2147483647;
        clearTimeout(annualTimer);
        const now = new Date();
        const isFirstHour = (now.getMonth() === 0 && now.getDate() === 1 && now.getHours() === 0);
        const nextTs = isFirstHour
            ? new Date(now.getFullYear(), 0, 1, 1, 0, 0, 0).getTime()
            : new Date(now.getFullYear() + 1, 0, 1, 0, 0, 0, 0).getTime();
        const wait = () => {
            const d = nextTs - Date.now();
            if (d <= 0) {
                const n = new Date();
                TARGET_YEAR = resolveTargetYear(n);
                PREV_YEAR = TARGET_YEAR - 1;
                YEAR_START = new Date(PREV_YEAR, 0, 1, 0, 0, 0, 0).getTime();
                TARGET_TS = new Date(TARGET_YEAR, 0, 1, 0, 0, 0, 0).getTime();
                celebrated = false;
                syncYearLabels();
                if (n.getMonth() === 0 && n.getDate() === 1 && n.getHours() === 0) {
                    triggerMidnight();
                } else {
                    $('clockInner').classList.remove('is-celebrating');
                    setRibbon(`幻想乡 ${TARGET_YEAR} 跨年倒计时`, false);
                }
                scheduleAnnualRollover();
            } else {
                annualTimer = setTimeout(wait, Math.min(d, MAX_MS));
            }
        };
        wait();
    }
    scheduleAnnualRollover();

    const slots = {};
    document.querySelectorAll('.flip-card[data-slot]').forEach((card) => {
        slots[card.dataset.slot] = { card, digit: card.querySelector('.flip-digit'), val: '' };
    });

    let offsetMs = 0;
    let rehearsing = false;
    let celebrated = false;
    let lastClimaxSec = -1;

    const pad2 = (n) => String(Math.max(0, Math.floor(n))).padStart(2, '0');

    function setSlot(key, ch) {
        const s = slots[key];
        if (!s || s.val === ch) return;
        s.val = ch;
        s.digit.textContent = ch;
        s.card.classList.remove('is-flipping');
        void s.card.offsetWidth;
        s.card.classList.add('is-flipping');
    }

    function setRibbon(text, showRestore) {
        const ribbon = $('acgRibbon');
        $('ribbonText').textContent = text;
        const old = ribbon.querySelector('.ribbon-back');
        if (old) old.remove();
        if (showRestore) {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'ribbon-back';
            b.textContent = '恢复实时';
            b.addEventListener('click', exitRehearsal);
            ribbon.appendChild(b);
        }
    }

    function popClimax(sec) {
        const el = $('climaxPop');
        el.textContent = String(sec);
        if (window.gsap && !reduceMotion) {
            window.gsap.fromTo(el,
                { opacity: 0, scale: 1.45, filter: 'blur(8px)' },
                { opacity: 0.96, scale: 1, filter: 'blur(0px)', duration: 0.28, ease: 'power3.out',
                  onComplete: () => window.gsap.to(el, { opacity: 0, scale: 0.86, duration: 0.56, delay: 0.08 }) }
            );
        }
        sfx.play(sec <= 3 ? 'ring' : 'crystal', sec <= 3 ? 0.3 : 0.2);
        if (fw) fw.launch(sec <= 3 ? 3 : 1);
    }

    function triggerMidnight() {
        celebrated = true;
        $('clockInner').classList.add('is-celebrating');
        $('ypFill').style.width = '100%';
        $('ypPct').textContent = '100.00%';
        setRibbon(rehearsing ? `零点彩排 · ${TARGET_YEAR} 已到达` : `${TARGET_YEAR} 新年快乐`, rehearsing);

        sfx.play('happy', 0.34);
        fireConfettiCannon(true);
        if (fw) {
            fw.updateOptions({ intensity: 42, delay: { min: 14, max: 28 } });
            fw.launch(8);
            setTimeout(() => {
                if (fw) fw.updateOptions({ intensity: reduceMotion ? 4 : 14, delay: { min: 34, max: 66 } });
            }, 9000);
        }
        setTimeout(() => fireConfettiCannon(false), 1800);
        launchDanmaku(`${TARGET_YEAR} 新年快乐，幻想乡常伴无忧`, 'reimu', true);
    }

    function exitRehearsal() {
        sfx.play('click', 0.2);
        rehearsing = false;
        offsetMs = 0;
        lastClimaxSec = -1;
        celebrated = Date.now() >= TARGET_TS;
        $('clockInner').classList.toggle('is-celebrating', celebrated);
        if (!celebrated) setRibbon('幻想乡跨年倒计时', false);
        if (fw) fw.updateOptions({ intensity: reduceMotion ? 4 : 14, delay: { min: 34, max: 66 } });
    }

    function tickClock() {
        const vnow = Date.now() + offsetMs;
        const diff = TARGET_TS - vnow;
        if (diff <= 0) {
            if (!celebrated) triggerMidnight();
            return;
        }

        const totalSec = Math.floor(diff / 1000);
        const totalHours = Math.floor(totalSec / 3600);
        if (totalHours >= 100) {
            const dd = pad2(Math.min(99, Math.floor(totalSec / 86400)));
            const hh = pad2(Math.floor((totalSec % 86400) / 3600));
            const mm = pad2(Math.floor((totalSec % 3600) / 60));
            if ($('unitLbl0')) $('unitLbl0').textContent = 'DAYS';
            if ($('unitLbl1')) $('unitLbl1').textContent = 'HOURS';
            if ($('unitLbl2')) $('unitLbl2').textContent = 'MINUTES';
            setSlot('h0', dd[0]); setSlot('h1', dd[1]);
            setSlot('m0', hh[0]); setSlot('m1', hh[1]);
            setSlot('s0', mm[0]); setSlot('s1', mm[1]);
        } else {
            const hh = pad2(totalHours);
            const mm = pad2(Math.floor((totalSec % 3600) / 60));
            const ss = pad2(totalSec % 60);
            if ($('unitLbl0')) $('unitLbl0').textContent = 'HOURS';
            if ($('unitLbl1')) $('unitLbl1').textContent = 'MINUTES';
            if ($('unitLbl2')) $('unitLbl2').textContent = 'SECONDS';
            setSlot('h0', hh[0]); setSlot('h1', hh[1]);
            setSlot('m0', mm[0]); setSlot('m1', mm[1]);
            setSlot('s0', ss[0]); setSlot('s1', ss[1]);
        }

        const pct = rehearsing
            ? clamp(99 + (1 - diff / 10500), 99, 100)
            : clamp(((vnow - YEAR_START) / (TARGET_TS - YEAR_START)) * 100, 0, 100);
        $('ypFill').style.width = `${pct.toFixed(3)}%`;
        $('ypPct').textContent = `${pct.toFixed(2)}%`;

        if (diff <= 10000) {
            const s = Math.ceil(diff / 1000);
            if (s !== lastClimaxSec && s >= 1 && s <= 10) {
                lastClimaxSec = s;
                popClimax(s);
            }
        }
    }

    function triggerRehearsal() {
        sfx.play('sparkle', 0.28);
        rehearsing = true;
        celebrated = false;
        lastClimaxSec = -1;
        $('clockInner').classList.remove('is-celebrating');
        offsetMs = TARGET_TS - 10400 - Date.now();
        stopRibbonTypewriter();
        setRibbon('零点彩排 · 最后 10 秒', true);
    }

    // ui-moments Hold to Confirm：长按 0.55s 充能触发零点彩排（快速连点两次也可直接触发）
    (() => {
        const btn = $('rehearseBtn');
        const fill = $('holdFill');
        let holdAnim = null;
        let heldDone = false;
        let lastTap = 0;

        function cancelHold() {
            if (holdAnim) { holdAnim.kill(); holdAnim = null; }
            if (window.gsap) window.gsap.to(fill, { scaleX: 0, duration: 0.22, ease: 'power2.out' });
            else fill.style.transform = 'scaleX(0)';
        }

        btn.addEventListener('pointerdown', (e) => {
            if (e.button && e.button !== 0) return;
            heldDone = false;
            sfx.play('click', 0.16);
            if (window.gsap && !reduceMotion) {
                holdAnim = window.gsap.fromTo(fill, { scaleX: 0 }, {
                    scaleX: 1,
                    duration: 0.55,
                    ease: 'none',
                    onComplete: () => {
                        heldDone = true;
                        cancelHold();
                        triggerRehearsal();
                    },
                });
            } else {
                heldDone = true;
                triggerRehearsal();
            }
        });

        const endHold = () => {
            if (!heldDone && holdAnim) {
                cancelHold();
                const now = performance.now();
                if (now - lastTap < 420) {
                    triggerRehearsal();
                } else {
                    lastTap = now;
                    btn.classList.remove('is-nudge');
                    void btn.offsetWidth;
                    btn.classList.add('is-nudge');
                    showToast('按住 0.5 秒蓄力彩排零点（或双击立即触发）');
                }
            }
        };
        btn.addEventListener('pointerup', endHold);
        btn.addEventListener('pointerleave', () => { if (!heldDone && holdAnim) cancelHold(); });
        btn.addEventListener('pointercancel', () => { if (!heldDone && holdAnim) cancelHold(); });
    })();

    // ACG-Home 同款跨年标语打字机（年份动态递增）
    const getRibbonQuotes = () => [
        `幻想乡 ${TARGET_YEAR} 跨年倒计时`,
        '点击夜空释放物理烟花 · 下拉右绳切纯享',
        `把 ${PREV_YEAR} 留给过去，${TARGET_YEAR} 满血开局`,
        '祝 205 与所有访客新一年顺遂无忧',
    ];
    let ribbonTimer = 0;
    function stopRibbonTypewriter() { clearTimeout(ribbonTimer); }
    function startRibbonTypewriter() {
        const el = $('ribbonText');
        if (!el || reduceMotion) return;
        let qi = 0, ci = 0, del = false;
        const step = () => {
            if (rehearsing || celebrated) return;
            const list = getRibbonQuotes();
            const cur = list[qi % list.length];
            if (!del) {
                ci++;
                el.textContent = cur.slice(0, ci);
                if (ci >= cur.length) { del = true; ribbonTimer = setTimeout(step, 2800); return; }
                ribbonTimer = setTimeout(step, 62);
            } else {
                ci--;
                el.textContent = cur.slice(0, ci);
                if (ci <= 0) { del = false; qi = (qi + 1) % list.length; ribbonTimer = setTimeout(step, 320); return; }
                ribbonTimer = setTimeout(step, 28);
            }
        };
        el.textContent = '';
        ribbonTimer = setTimeout(step, 500);
    }

    /* ---------------- 5. 纯享倒数模式 + ui-moments 神社物理拉绳 ---------------- */
    function setCleanMode(on, originEvt) {
        const apply = () => {
            document.body.classList.toggle('is-clean', on);
            $('hudTop').style.opacity = on ? '0' : '1';
            $('hudTop').style.transform = on ? 'translateY(-80px)' : 'translateY(0)';
            $('dockWrap').style.opacity = on ? '0' : '1';
            $('dockWrap').style.transform = on ? 'translateY(90px)' : 'translateY(0)';
            $('hudTop').style.pointerEvents = on ? 'none' : '';
            $('dockWrap').style.pointerEvents = on ? 'none' : '';
        };
        sfx.play('crystal', 0.22);
        if (originEvt && typeof document.startViewTransition === 'function' && !reduceMotion) {
            runRippleTransition(originEvt, apply);
        } else if (window.gsap && !reduceMotion) {
            document.body.classList.toggle('is-clean', on);
            window.gsap.to('#hudTop', { y: on ? -80 : 0, opacity: on ? 0 : 1, duration: 0.38, ease: 'power3.out' });
            window.gsap.to('#dockWrap', { y: on ? 90 : 0, opacity: on ? 0 : 1, duration: 0.38, ease: 'power3.out' });
            $('hudTop').style.pointerEvents = on ? 'none' : '';
            $('dockWrap').style.pointerEvents = on ? 'none' : '';
        } else {
            apply();
        }
    }

    $('cleanToggle').addEventListener('click', (e) => setCleanMode(true, e));
    $('cleanRestore').addEventListener('click', (e) => setCleanMode(false, e));

    // Pull Cord 物理弹性拉绳交互
    (() => {
        const cord = $('shrineCord');
        const line = $('cordLine');
        const knob = $('cordKnob');
        if (!cord || !line || !knob) return;
        let dragging = false, startY = 0, pull = 0;

        function renderCord(dy) {
            line.setAttribute('y2', String(112 + dy));
            knob.setAttribute('transform', `translate(17, ${118 + dy})`);
        }

        cord.addEventListener('pointerdown', (e) => {
            dragging = true;
            startY = e.clientY;
            pull = 0;
            cord.setPointerCapture(e.pointerId);
            sfx.play('click', 0.16);
        });
        cord.addEventListener('pointermove', (e) => {
            if (!dragging) return;
            const raw = Math.max(0, e.clientY - startY);
            // 阻尼橡皮筋拉伸曲线
            pull = Math.min(72, raw * 0.68);
            renderCord(pull);
        });
        const releaseCord = (e) => {
            if (!dragging) return;
            dragging = false;
            const triggered = pull >= 32;
            const state = { y: pull };
            if (window.gsap && !reduceMotion) {
                window.gsap.to(state, {
                    y: 0,
                    duration: 0.72,
                    ease: 'elastic.out(1.15, 0.36)',
                    onUpdate: () => renderCord(state.y),
                });
            } else {
                renderCord(0);
            }
            if (triggered) {
                setCleanMode(!document.body.classList.contains('is-clean'), e);
            }
        };
        cord.addEventListener('pointerup', releaseCord);
        cord.addEventListener('pointercancel', releaseCord);
        cord.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setCleanMode(!document.body.classList.contains('is-clean'), cord);
            }
        });
    })();

    /* ---------------- 6. 飘屏跨年心愿弹幕系统 ---------------- */
    const CHARS = {
        reimu:   { name: '博丽灵梦', avatar: './img/reimu-avatar.webp', quote: `「${TARGET_YEAR} 就祝你顺顺利利、少碰异变，赛钱箱顺手投一枚也行哦。」` },
        marisa:  { name: '雾雨魔理沙', avatar: './img/marisa-avatar.webp', quote: '「跨年烟花就得华丽才行 DA☆ZE！新一年想开的新坑直接冲！」' },
        cirno:   { name: '琪露诺', avatar: './img/cirno-avatar.webp', quote: `「本小姐宣布 ${TARGET_YEAR} 年我依然是最强的！难题和 Bug 统统完美冻结！」` },
        flandre: { name: '芙兰朵露', avatar: './img/intro-avatar.webp', quote: `「把 ${PREV_YEAR} 不开心的东西全部咔嚓捏碎，换成七彩大烟花吧～」` },
        yuyuko:  { name: '西行寺幽幽子', avatar: './img/yuyuko-avatar.webp', quote: `「啊啦～冬夜里放烟花赏夜樱真惬意，${TARGET_YEAR} 也要按时好好吃饭哦。」` },
    };

    const DM_KEY = `gensokyo${TARGET_YEAR}Danmaku`;
    const DEFAULT_DMS = [
        { text: `${TARGET_YEAR} 赛钱箱爆满，异变退散！`, char: 'reimu' },
        { text: '新一年火力全开 DA☆ZE', char: 'marisa' },
        { text: `${TARGET_YEAR} 继续当幻想乡最强 ⑨！`, char: 'cirno' },
        { text: '205 点饭顿顿加蛋加肉！', char: 'yuyuko' },
        { text: '把去年的烦恼全捏碎看烟花～', char: 'flandre' },
        { text: `提前祝 ${TARGET_YEAR} 新年快乐，代码零 Bug！`, char: 'reimu' },
    ];

    let dmPool = (() => {
        try {
            const raw = JSON.parse(localStorage.getItem(DM_KEY) || 'null');
            if (Array.isArray(raw) && raw.length) return raw;
        } catch (_) {}
        return DEFAULT_DMS.slice();
    })();

    const dmLayer = $('danmakuLayer');
    let dmTrack = 0;

    function launchDanmaku(text, charId = 'reimu', isMine = false) {
        if (document.body.classList.contains('is-danmaku-off') || document.hidden) return;
        const ch = CHARS[charId] || CHARS.reimu;
        const el = document.createElement('div');
        el.className = 'dm-item' + (isMine ? ' is-mine' : '');
        const img = document.createElement('img');
        img.src = ch.avatar;
        img.alt = '';
        const span = document.createElement('span');
        span.textContent = text;
        el.append(img, span);

        const lanes = 5;
        const lane = dmTrack++ % lanes;
        el.style.top = `${8 + lane * 44}px`;
        dmLayer.appendChild(el);

        const dist = window.innerWidth + el.offsetWidth + 80;
        const dur = (isMine ? 10.5 : 12 + Math.random() * 5);

        if (window.gsap && !reduceMotion) {
            window.gsap.to(el, {
                x: -dist,
                duration: dur,
                ease: 'none',
                onComplete: () => el.remove(),
            });
        } else {
            el.style.transition = `transform ${dur}s linear`;
            requestAnimationFrame(() => { el.style.transform = `translateX(${-dist}px)`; });
            setTimeout(() => el.remove(), dur * 1000 + 200);
        }
    }

    let dmIdx = 0;
    setInterval(() => {
        if (document.hidden || document.body.classList.contains('is-danmaku-off') || document.body.classList.contains('is-clean')) return;
        const item = dmPool[dmIdx++ % dmPool.length];
        launchDanmaku(item.text, item.char, false);
    }, 2800);

    $('danmakuToggle').addEventListener('click', () => {
        const on = document.body.classList.toggle('is-danmaku-off');
        $('danmakuToggle').setAttribute('aria-pressed', String(!on));
        sfx.play('click', 0.18);
    });

    /* ---------------- 7. 模态抽屉管理（弹幕 / 御神签 / 全员 3D 贺卡） ---------------- */
    function openModal(id) {
        const el = $(id);
        el.hidden = false;
        sfx.play('click', 0.2);
        if (window.gsap && !reduceMotion) {
            window.gsap.fromTo(el.querySelector('.modal-card'),
                { y: 22, scale: 0.95, opacity: 0 },
                { y: 0, scale: 1, opacity: 1, duration: 0.34, ease: 'power3.out' }
            );
        }
    }
    function closeAllModals() {
        document.querySelectorAll('.modal-layer').forEach((m) => { m.hidden = true; });
    }
    document.querySelectorAll('.modal-layer').forEach((m) => {
        m.addEventListener('click', (e) => {
            if (e.target.closest('[data-close]')) {
                m.hidden = true;
                sfx.play('click', 0.16);
            }
        });
    });

    // 弹幕发射抽屉
    let dmChar = 'reimu';
    $('openDanmakuBtn').addEventListener('click', () => {
        openModal('danmakuModal');
        setTimeout(() => $('dmInput').focus(), 80);
    });
    $('dmCharRow').addEventListener('click', (e) => {
        const b = e.target.closest('.dm-char-btn');
        if (!b) return;
        dmChar = b.dataset.char;
        document.querySelectorAll('#dmCharRow .dm-char-btn').forEach((btn) => {
            btn.setAttribute('aria-pressed', String(btn.dataset.char === dmChar));
        });
        sfx.play('click', 0.18);
    });
    $('dmPresets').addEventListener('click', (e) => {
        const b = e.target.closest('.dm-preset');
        if (!b) return;
        $('dmInput').value = b.textContent.trim();
        $('dmInput').focus();
    });
    $('dmForm').addEventListener('submit', (e) => {
        e.preventDefault();
        const text = $('dmInput').value.trim();
        if (!text) return;
        dmPool.unshift({ text, char: dmChar });
        dmPool = dmPool.slice(0, 18);
        try { localStorage.setItem(DM_KEY, JSON.stringify(dmPool)); } catch (_) {}

        // ui-moments Paper Plane Send 纸飞机离弦飞出动效
        const plane = $('dmSubmitBtn').querySelector('svg');
        sfx.play('sparkle', 0.25);
        const finishSend = () => {
            $('dmInput').value = '';
            $('danmakuModal').hidden = true;
            document.body.classList.remove('is-danmaku-off');
            $('danmakuToggle').setAttribute('aria-pressed', 'true');
            launchDanmaku(text, dmChar, true);
            showToast('心愿弹幕已发射上天');
        };
        if (plane && window.gsap && !reduceMotion) {
            window.gsap.to(plane, {
                x: 68, y: -38, rotation: -18, opacity: 0, duration: 0.34, ease: 'power2.in',
                onComplete: () => {
                    window.gsap.set(plane, { x: 0, y: 0, rotation: 0, opacity: 1 });
                    finishSend();
                },
            });
        } else {
            finishSend();
        }
    });

    // 御神签抽屉
    const OMIKUJI = [
        { rank: '大吉', who: 'reimu', quote: '结界稳稳当当，异变懒得上门。新一年按自己的步调把想做的事做完就好。', luck: ['顺遂', '极佳', '上佳', '平稳'], yi: '宜 早睡早起', ji: '忌 半夜改线上' },
        { rank: '大吉', who: 'marisa', quote: '灵感抢先到手才算赢。看到想学的、想做的，别犹豫直接冲吧！', luck: ['极佳', '顺遂', '极佳', '平稳'], yi: '宜 开新项目', ji: '忌 犹豫太久' },
        { rank: '最强吉', who: 'cirno', quote: `本小姐说你 ${TARGET_YEAR} 是最强的就一定是最强的！难题全冻住踢飞！`, luck: ['极佳', '极佳', '极佳', '极佳'], yi: '宜 大胆提交', ji: '忌 数错下标' },
        { rank: '中吉', who: 'flandre', quote: '把去年烦心事全咔嚓捏碎啦。今年多陪陪身边的人，多看大烟花。', luck: ['上佳', '顺遂', '极佳', '上佳'], yi: '宜 看跨年花火', ji: '忌 独自憋着' },
        { rank: '吉', who: 'yuyuko', quote: '花开有时不必着急。先好好吃饭睡觉，好消息会像夜樱一样准时开放。', luck: ['平稳', '极佳', '顺遂', '上佳'], yi: '宜 汤粉加蛋', ji: '忌 饿着写代码' },
    ];
    const LUCK_LBL = ['学业', '干饭', '抽卡', '摸鱼'];
    const CN = '〇一二三四五六七八九';
    const cnNum = (n) => (n < 10 ? CN[n] : (n >= 20 ? CN[Math.floor(n / 10)] : '') + '十' + (n % 10 ? CN[n % 10] : ''));
    let currentSlip = null;

    $('openOmikujiBtn').addEventListener('click', () => openModal('omikujiModal'));
    $('drawOmiBtn').addEventListener('click', () => {
        const coin = $('saiCoin');
        const btn = $('drawOmiBtn');
        $('omiIntro').hidden = false;
        $('omiSlip').hidden = true;
        $('saveOmiBtn').hidden = true;
        btn.disabled = true;
        sfx.play('crystal', 0.26);

        // ui-moments 3D Flip Coin 抛博丽五円赛钱硬币抛物线翻转
        if (coin && window.gsap && !reduceMotion) {
            const tl = window.gsap.timeline();
            tl.fromTo(coin,
                { y: 0, rotateY: 0, scale: 1 },
                { y: -56, rotateY: 720, scale: 1.18, duration: 0.38, ease: 'power2.out' }
            ).to(coin, { y: 0, rotateY: 1440, scale: 1, duration: 0.36, ease: 'bounce.out' });
        }

        setTimeout(() => {
            btn.disabled = false;
            const o = pick(OMIKUJI);
            const ch = CHARS[o.who];
            const num = 1 + Math.floor(Math.random() * 99);
            currentSlip = { ...o, ch, num };

            $('omiRank').textContent = o.rank;
            $('omiNo').textContent = `${cnYear(TARGET_YEAR)} · 第${cnNum(num)}番`;
            $('omiWho').textContent = ch.name;
            $('omiImg').src = ch.avatar;
            $('omiQuote').textContent = o.quote;
            $('omiLuck').innerHTML = LUCK_LBL.map((l, i) => `<div><span>${l}</span><b>${o.luck[i]}</b></div>`).join('');
            $('omiYi').textContent = o.yi;
            $('omiJi').textContent = o.ji;

            $('omiIntro').hidden = true;
            $('omiSlip').hidden = false;
            $('saveOmiBtn').hidden = false;
            btn.textContent = '再抛一枚赛钱';
            sfx.play('happy', 0.28);
            if (typeof window.confetti === 'function') {
                window.confetti({ particleCount: 40, spread: 68, origin: { y: 0.62 }, colors: SCENES[currentScene].confettiColors });
            }
        }, 760);
    });

    $('saveOmiBtn').addEventListener('click', () => {
        if (!currentSlip) return;
        const o = currentSlip;
        const c = document.createElement('canvas');
        c.width = 720; c.height = 960;
        const g = c.getContext('2d');
        g.fillStyle = '#fbf7ef'; g.fillRect(0, 0, c.width, c.height);
        g.strokeStyle = '#c21f2c'; g.lineWidth = 5; g.strokeRect(28, 28, c.width - 56, c.height - 56);
        g.fillStyle = '#1b1519'; g.font = '700 38px "ZihunYoungInline", "ZihunBaige", "Noto Serif SC", serif'; g.textAlign = 'center';
        g.fillText(`博丽神社 · ${TARGET_YEAR} 御神签`, c.width / 2, 110);
        g.fillStyle = '#6b5750'; g.font = '500 22px "ShimbashiKana", "Noto Sans SC", sans-serif';
        g.fillText(`第${cnNum(o.num)}番 · ${o.ch.name}`, c.width / 2, 154);
        g.fillStyle = '#c21f2c'; g.font = '700 108px "ZihunBaige", "Noto Serif SC", serif';
        g.fillText(o.rank, c.width / 2, 290);
        g.fillStyle = '#1b1519'; g.font = '500 30px "ZihunBaige", "Noto Serif SC", serif'; g.textAlign = 'left';
        let line = '', y = 390;
        for (const ch of o.quote) {
            if (g.measureText(line + ch).width > c.width - 160) { g.fillText(line, 80, y); line = ch; y += 46; }
            else line += ch;
        }
        if (line) g.fillText(line, 80, y);
        g.font = '700 26px "Noto Sans SC", sans-serif';
        LUCK_LBL.forEach((lbl, idx) => {
            const lx = idx % 2 === 0 ? 90 : 390, ly = 650 + Math.floor(idx / 2) * 58;
            g.fillStyle = '#5c4d47'; g.fillText(lbl, lx, ly);
            g.fillStyle = '#c21f2c'; g.fillText(o.luck[idx], lx + 120, ly);
        });
        g.fillStyle = '#6b5750'; g.font = '500 22px "Noto Sans SC", sans-serif'; g.textAlign = 'center';
        g.fillText(`${o.yi}    ${o.ji}`, c.width / 2, 835);
        g.fillText('幻想乡 · yukiom.us.ci', c.width / 2, 895);
        try {
            const a = document.createElement('a');
            a.download = `gensokyo-${TARGET_YEAR}-${o.rank}.png`;
            a.href = c.toDataURL('image/png');
            a.click();
            sfx.play('sparkle', 0.24);
            showToast(`${TARGET_YEAR} 签文卡片已保存`);
        } catch (_) { showToast('请直接截图保存'); }
    });

    // 全员 3D 烫金贺卡抽屉
    function selectHolo(id, play = false) {
        const ch = CHARS[id] || CHARS.flandre;
        document.querySelectorAll('#holoGrid .holo-card').forEach((card) => {
            card.setAttribute('aria-pressed', String(card.dataset.char === id));
        });
        $('holoQuoteBar').textContent = `${ch.name}：${ch.quote}`;
        if (play) sfx.play('click', 0.2);
    }
    $('openHoloBtn').addEventListener('click', () => openModal('holoModal'));
    document.querySelectorAll('#holoGrid .holo-card').forEach((card) => {
        card.addEventListener('click', () => selectHolo(card.dataset.char, true));
        if (!reduceMotion) {
            card.addEventListener('pointermove', (e) => {
                const r = card.getBoundingClientRect();
                const px = (e.clientX - r.left) / r.width;
                const py = (e.clientY - r.top) / r.height;
                card.style.setProperty('--mx', `${(px * 100).toFixed(1)}%`);
                card.style.setProperty('--my', `${(py * 100).toFixed(1)}%`);
                card.style.transform = `rotateX(${(0.5 - py) * 16}deg) rotateY(${(px - 0.5) * 16}deg) translateY(-4px)`;
            });
            card.addEventListener('pointerleave', () => { card.style.transform = ''; });
        }
    });

    // 全局快捷键
    window.addEventListener('keydown', (e) => {
        if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
        if (e.key === 'h' || e.key === 'H') setCleanMode(!document.body.classList.contains('is-clean'));
        else if (e.key === 'Escape') { closeAllModals(); if (document.body.classList.contains('is-clean')) setCleanMode(false); }
        else if (e.key === 'm' || e.key === 'M') $('sfxToggle').click();
        else if (e.code === 'Space') { e.preventDefault(); $('confettiBtn').click(); }
    });

    /* ---------------- 8. 启动 ---------------- */
    if (window.lucide && typeof window.lucide.createIcons === 'function') {
        window.lucide.createIcons();
    }
    selectHolo('flandre', false);
    tickClock();
    setInterval(tickClock, 250);
    playShutterIntro();
    startRibbonTypewriter();

    setTimeout(() => {
        launchDanmaku(dmPool[0].text, dmPool[0].char, false);
    }, 1200);
})();
