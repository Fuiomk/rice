(() => {
    'use strict';

    const CHARS = Object.freeze({
        reimu: Object.freeze({
            id: 'reimu',
            name: '博丽灵梦',
            title: '乐园的巫女',
            seal: '博丽',
            avatar: 'reimu-avatar.webp',
            portrait: 'reimu.webp',
            color: '#dc2645',
            darkColor: '#f45b76',
            rgb: '220, 38, 69',
            quotes: Object.freeze([
                '赛钱箱空空如也呢…先点份热腾腾的饭吧？',
                '博丽大结界今日安稳运行中，想吃什么尽管选～',
                '偶尔也要好好吃饭，才有灵力解决异变嘛。',
                '茶点之外，再来碗热汤粉也很不错哦。',
            ]),
        }),
        cirno: Object.freeze({
            id: 'cirno',
            name: '琪露诺',
            title: '湖上的冰精',
            seal: '氷精',
            avatar: 'cirno-avatar.webp',
            portrait: 'cirno.webp',
            color: '#0284c7',
            darkColor: '#38bdf8',
            rgb: '2, 132, 199',
            quotes: Object.freeze([
                '本小姐可是最强的！点饭速度也要拿第一！',
                '冰凉凉的雾气配热炒饭，才叫究极平衡！',
                '选不出来的话就点抽签，⑨ 都会帮你选对！',
                '才、才不是忘了点饭呢！只是在思考菜单而已！',
            ]),
        }),
        marisa: Object.freeze({
            id: 'marisa',
            name: '雾雨魔理沙',
            title: '普通的魔法使',
            seal: '魔理',
            avatar: 'marisa-avatar.webp',
            portrait: 'marisa.webp',
            color: '#d97706',
            darkColor: '#fbbf24',
            rgb: '217, 119, 6',
            quotes: Object.freeze([
                '星符已就绪！今天也来一发火力全开的点餐吧 DA☆ZE！',
                '干饭可是魔法使最重要的魔力补给环节啊～',
                '犹豫不决的话，不如交给八卦炉抽签决定！',
                '趁还没封盘赶紧下单，不然可就要吃空气咯！',
            ]),
        }),
        yuyuko: Object.freeze({
            id: 'yuyuko',
            name: '西行寺幽幽子',
            title: '冥界的亡灵公主',
            seal: '幽冥',
            avatar: 'yuyuko-avatar.webp',
            portrait: 'yuyuko.webp',
            color: '#7c3aed',
            darkColor: '#a78bfa',
            rgb: '124, 58, 237',
            quotes: Object.freeze([
                '啊啦～夜樱飘落时节，最适合慢慢享用一顿美食了呢。',
                '不管是水饺还是炒河粉，我都好想全都要呀～',
                '妖梦说今天也要按时点饭呢，不要错过时段哦。',
                '花开花落间，再来一份加蛋热汤粉如何？',
            ]),
        }),
    });

    window.GENSOKYO_CHARS = CHARS;

    const MODE_ORDER = ['light', 'dark', 'auto'];
    const MODE_META = {
        light: { label: '浅色', title: '当前浅色模式，点击切换到深色' },
        dark:  { label: '深色', title: '当前深色模式，点击切换到跟随系统' },
        auto:  { label: '自动', title: '当前跟随系统，点击切换到浅色' },
    };

    const ICON_PATHS = {
        sun:  '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.5M12 19v2.5M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M2.5 12H5M19 12h2.5M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8"/>',
        moon: '<path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5z"/>',
        auto: '<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5a8.5 8.5 0 0 0 0 17z" fill="currentColor" stroke="none"/>',
    };

    const store = {
        get(k) { try { return localStorage.getItem(k); } catch (_) { return null; } },
        set(k, v) { try { localStorage.setItem(k, v); } catch (_) {} },
    };

    const mediaDark = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

    function normalizeMode(raw) {
        return MODE_ORDER.includes(raw) ? raw : 'light';
    }

    function resolveTheme(mode) {
        if (mode === 'auto') {
            return mediaDark && mediaDark.matches ? 'dark' : 'light';
        }
        return mode === 'dark' ? 'dark' : 'light';
    }

    function currentAccent() {
        const key = document.documentElement.dataset.accent;
        return CHARS[key] ? key : 'reimu';
    }

    function applyMode(mode, persist = false) {
        const nextMode = normalizeMode(mode);
        const resolved = resolveTheme(nextMode);
        const root = document.documentElement;
        root.dataset.themeMode = nextMode;
        root.dataset.theme = resolved;
        root.style.colorScheme = resolved;

        const meta = document.getElementById('themeColorMeta');
        if (meta) meta.content = resolved === 'dark' ? '#0f1012' : '#f7f7f5';

        if (persist) store.set('riceThemeMode', nextMode);
        syncThemeButtons(nextMode, resolved);
        dispatchChange();
        return { mode: nextMode, theme: resolved };
    }

    function applyAccent(id, persist = false) {
        const key = CHARS[id] ? id : 'reimu';
        document.documentElement.dataset.accent = key;
        if (persist) store.set('charTheme', key);
        syncCharButtons(key);
        syncMascotAvatar(key);
        dispatchChange();
        return key;
    }

    function dispatchChange() {
        document.dispatchEvent(new CustomEvent('gensokyo:themechange', {
            detail: {
                mode: document.documentElement.dataset.themeMode || 'light',
                theme: document.documentElement.dataset.theme || 'light',
                accent: currentAccent(),
            },
        }));
    }

    function syncThemeButtons(mode, resolved) {
        const meta = MODE_META[mode] || MODE_META.light;
        const iconName = mode === 'auto' ? 'auto' : (resolved === 'dark' ? 'moon' : 'sun');
        document.querySelectorAll('[data-k-theme-toggle]').forEach((btn) => {
            btn.setAttribute('title', meta.title);
            btn.setAttribute('aria-label', meta.title);
            btn.dataset.mode = mode;
            const svg = btn.querySelector('svg');
            if (svg && ICON_PATHS[iconName]) svg.innerHTML = ICON_PATHS[iconName];
            const label = btn.querySelector('.k-theme-label');
            if (label) label.textContent = meta.label;
        });
    }

    function syncCharButtons(accent) {
        document.querySelectorAll('[data-k-char-switcher] [data-char]').forEach((btn) => {
            btn.setAttribute('aria-pressed', String(btn.dataset.char === accent));
        });
    }

    function syncMascotAvatar(accent) {
        const char = CHARS[accent] || CHARS.reimu;
        document.querySelectorAll('.k-float-mascot').forEach((btn) => {
            const img = btn.querySelector('img');
            if (!img) return;
            const prefix = btn.dataset.imgPrefix || './img/';
            img.src = prefix + char.avatar;
            img.alt = `${char.name} · 返回顶部`;
        });
    }

    function bindUI() {
        const isManagedSurface = document.body && document.body.classList.contains('k-surface');
        if (isManagedSurface) {
            const savedMode = normalizeMode(store.get('riceThemeMode'));
            const savedChar = CHARS[store.get('charTheme')] ? store.get('charTheme') : currentAccent();
            applyMode(savedMode, false);
            applyAccent(savedChar, false);
        } else {
            syncMascotAvatar(currentAccent());
        }

        document.querySelectorAll('[data-k-theme-toggle]').forEach((btn) => {
            if (btn.dataset.kBound) return;
            btn.dataset.kBound = '1';
            btn.addEventListener('click', (e) => {
                const cur = normalizeMode(document.documentElement.dataset.themeMode || store.get('riceThemeMode'));
                const next = MODE_ORDER[(MODE_ORDER.indexOf(cur) + 1) % MODE_ORDER.length];
                runCircularTransition(e, () => applyMode(next, true));
            });
        });

        document.querySelectorAll('[data-k-char-switcher]').forEach((box) => {
            if (box.dataset.kBound) return;
            box.dataset.kBound = '1';
            box.addEventListener('click', (e) => {
                const btn = e.target.closest('[data-char]');
                if (!btn) return;
                runCircularTransition(e, () => applyAccent(btn.dataset.char, true));
            });
        });

        if (mediaDark && isManagedSurface && !window.__gensokyoMediaBound) {
            window.__gensokyoMediaBound = true;
            mediaDark.addEventListener('change', () => {
                if ((document.documentElement.dataset.themeMode || store.get('riceThemeMode')) === 'auto') {
                    applyMode('auto', false);
                }
            });
        }

        // Kizumi 盒装吸顶导航 + 悬浮看板娘回顶按钮
        const overHeroHeader = document.querySelector('.k-header--over-hero');
        const mascot = document.querySelector('.k-float-mascot');

        if (overHeroHeader || mascot) {
            const onScroll = () => {
                const y = window.scrollY || document.documentElement.scrollTop || 0;
                if (overHeroHeader) overHeroHeader.classList.toggle('is-scrolled', y > 48);
                if (mascot) mascot.classList.toggle('is-visible', y > 220);
            };
            window.addEventListener('scroll', onScroll, { passive: true });
            onScroll();
        }

        if (mascot && !mascot.dataset.kBound) {
            mascot.dataset.kBound = '1';
            mascot.addEventListener('click', () => {
                window.scrollTo({ top: 0, behavior: 'smooth' });
            });
        }
    }

    window.GENSOKYO_THEME = {
        normalizeMode,
        resolveTheme,
        getMode: () => normalizeMode(document.documentElement.dataset.themeMode || store.get('riceThemeMode')),
        getTheme: () => (document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'),
        getAccent: currentAccent,
        setMode: (mode) => applyMode(mode, true),
        setAccent: (id) => applyAccent(id, true),
        cycleMode: () => {
            const cur = normalizeMode(document.documentElement.dataset.themeMode || store.get('riceThemeMode'));
            const next = MODE_ORDER[(MODE_ORDER.indexOf(cur) + 1) % MODE_ORDER.length];
            return applyMode(next, true);
        },
        syncUI: () => {
            const mode = normalizeMode(document.documentElement.dataset.themeMode || store.get('riceThemeMode'));
            syncThemeButtons(mode, resolveTheme(mode));
            syncCharButtons(currentAccent());
            syncMascotAvatar(currentAccent());
        },
    };

    function isDarkSurface() {
        if (document.body && document.body.classList.contains('k-surface')) {
            return document.documentElement.dataset.theme === 'dark';
        }
        return true;
    }

    function initAmbientCanvas() {
        if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
            return;
        }
        if (document.getElementById('gensokyo-petals')) return;

        const canvas = document.createElement('canvas');
        canvas.id = 'gensokyo-petals';
        canvas.className = 'gensokyo-petals';
        canvas.setAttribute('aria-hidden', 'true');
        document.body.prepend(canvas);

        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        let width = 0;
        let height = 0;
        let dpr = 1;
        let rafId = 0;
        let lastTime = 0;
        let theme = currentAccent();
        let dark = isDarkSurface();

        const DARK_PALETTES = {
            reimu:  ['#ff91bd', '#ff6e9c', '#ffc2da', '#ffe29a'],
            cirno:  ['#8deaff', '#c8f5ff', '#ffffff', '#9dc6ff'],
            marisa: ['#ffe29a', '#ffd06b', '#d9a2ff', '#fff4cc'],
            yuyuko: ['#d9a2ff', '#ff9fd6', '#ebd1ff', '#ffb8e0'],
        };

        const LIGHT_PALETTES = {
            reimu:  ['#f47290', '#fb9ab2', '#e85d75', '#f5b77b'],
            cirno:  ['#38bdf8', '#7dd3fc', '#60a5fa', '#93c5fd'],
            marisa: ['#f59e0b', '#fbbf24', '#c084fc', '#fb923c'],
            yuyuko: ['#a78bfa', '#f472b6', '#c084fc', '#f9a8d4'],
        };

        const COUNT = window.innerWidth < 640 ? 14 : 22;
        const particles = [];

        function getPalette() {
            const set = dark ? DARK_PALETTES : LIGHT_PALETTES;
            return set[theme] || set.reimu;
        }

        function spawn(randomY = false) {
            const palette = getPalette();
            const color = palette[Math.floor(Math.random() * palette.length)];
            const isMote = Math.random() < 0.25;
            const alphaBase = dark ? (isMote ? 0.32 : 0.28) : (isMote ? 0.24 : 0.22);
            return {
                x: Math.random() * (width || window.innerWidth),
                y: randomY ? Math.random() * (height || window.innerHeight) : -18 - Math.random() * 60,
                size: isMote ? (1.6 + Math.random() * 1.8) : (4.5 + Math.random() * 4.5),
                vx: -0.35 + Math.random() * 0.75,
                vy: (isMote ? 0.25 : 0.42) + Math.random() * 0.6,
                rot: Math.random() * Math.PI * 2,
                vrot: (Math.random() - 0.5) * 0.03,
                swayAmp: 0.25 + Math.random() * 0.45,
                swayPhase: Math.random() * Math.PI * 2,
                alpha: alphaBase + Math.random() * 0.28,
                color,
                mote: isMote,
                butterfly: !isMote && theme === 'yuyuko' && Math.random() < 0.32,
            };
        }

        function resize() {
            dpr = Math.min(window.devicePixelRatio || 1, 1.5);
            width = window.innerWidth;
            height = window.innerHeight;
            canvas.width = Math.floor(width * dpr);
            canvas.height = Math.floor(height * dpr);
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        }

        function recolor() {
            theme = currentAccent();
            dark = isDarkSurface();
            const palette = getPalette();
            for (const p of particles) {
                p.color = palette[Math.floor(Math.random() * palette.length)];
                p.butterfly = !p.mote && theme === 'yuyuko' && Math.random() < 0.32;
            }
        }

        function drawPetal(p) {
            ctx.beginPath();
            ctx.moveTo(0, -p.size);
            ctx.bezierCurveTo(p.size * 0.9, -p.size * 0.4, p.size * 0.75, p.size * 0.7, 0, p.size * 0.95);
            ctx.bezierCurveTo(-p.size * 0.75, p.size * 0.7, -p.size * 0.9, -p.size * 0.4, 0, -p.size);
            ctx.fill();
        }

        function drawSnowflake(p) {
            const r = p.size * 0.85;
            ctx.strokeStyle = p.color;
            ctx.lineWidth = 1.1;
            ctx.beginPath();
            for (let i = 0; i < 3; i++) {
                const a = (i * Math.PI) / 3;
                const dx = Math.cos(a) * r;
                const dy = Math.sin(a) * r;
                ctx.moveTo(-dx, -dy);
                ctx.lineTo(dx, dy);
            }
            ctx.stroke();
        }

        function drawStar(p) {
            const r = p.size * 0.95;
            const ir = r * 0.32;
            ctx.beginPath();
            for (let i = 0; i < 8; i++) {
                const rad = i % 2 === 0 ? r : ir;
                const a = (i * Math.PI) / 4;
                const x = Math.cos(a) * rad;
                const y = Math.sin(a) * rad;
                if (i === 0) ctx.moveTo(x, y);
                else ctx.lineTo(x, y);
            }
            ctx.closePath();
            ctx.fill();
        }

        function drawButterfly(p) {
            const s = p.size * 0.9;
            const flap = 0.65 + 0.35 * Math.sin(p.swayPhase * 3);
            ctx.beginPath();
            ctx.ellipse(-s * 0.45 * flap, -s * 0.15, s * 0.55 * flap, s * 0.38, -0.35, 0, Math.PI * 2);
            ctx.ellipse(s * 0.45 * flap, -s * 0.15, s * 0.55 * flap, s * 0.38, 0.35, 0, Math.PI * 2);
            ctx.ellipse(-s * 0.32 * flap, s * 0.3, s * 0.35 * flap, s * 0.25, 0.3, 0, Math.PI * 2);
            ctx.ellipse(s * 0.32 * flap, s * 0.3, s * 0.35 * flap, s * 0.25, -0.3, 0, Math.PI * 2);
            ctx.fill();
        }

        function tick(now) {
            if (document.hidden) {
                rafId = 0;
                return;
            }
            const dt = lastTime ? Math.min(2.5, (now - lastTime) / 16.6667) : 1;
            lastTime = now;

            ctx.clearRect(0, 0, width, height);

            for (let i = 0; i < particles.length; i++) {
                const p = particles[i];
                p.swayPhase += 0.022 * dt;
                p.x += (p.vx + Math.sin(p.swayPhase) * p.swayAmp) * dt;
                p.y += p.vy * dt;
                p.rot += p.vrot * dt;

                if (p.y > height + 24 || p.x < -30 || p.x > width + 30) {
                    particles[i] = spawn(false);
                    continue;
                }

                ctx.save();
                ctx.globalAlpha = p.alpha;
                ctx.fillStyle = p.color;
                ctx.translate(p.x, p.y);
                ctx.rotate(p.rot);

                if (p.mote) {
                    ctx.beginPath();
                    ctx.arc(0, 0, p.size, 0, Math.PI * 2);
                    ctx.fill();
                } else if (p.butterfly) {
                    drawButterfly(p);
                } else if (theme === 'cirno') {
                    drawSnowflake(p);
                } else if (theme === 'marisa') {
                    drawStar(p);
                } else {
                    drawPetal(p);
                }

                ctx.restore();
            }

            rafId = requestAnimationFrame(tick);
        }

        resize();
        for (let i = 0; i < COUNT; i++) particles.push(spawn(true));

        window.addEventListener('resize', resize, { passive: true });
        document.addEventListener('visibilitychange', () => {
            if (!document.hidden && !rafId) {
                lastTime = performance.now();
                rafId = requestAnimationFrame(tick);
            }
        });

        const observer = new MutationObserver(() => {
            const nextAccent = currentAccent();
            const nextDark = isDarkSurface();
            if (nextAccent !== theme || nextDark !== dark) recolor();
        });
        observer.observe(document.documentElement, {
            attributes: true,
            attributeFilter: ['data-accent', 'data-theme'],
        });

        lastTime = performance.now();
        rafId = requestAnimationFrame(tick);
    }

    /* astro-koharu 同款点击坐标圆形涟漪扩散切换 */
    function runCircularTransition(evt, mutator) {
        const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        if (reduced || typeof document.startViewTransition !== 'function') {
            mutator();
            return;
        }
        let x = window.innerWidth / 2;
        let y = 28;
        if (evt && typeof evt.clientX === 'number' && (evt.clientX || evt.clientY)) {
            x = evt.clientX;
            y = evt.clientY;
        } else if (evt && evt.currentTarget && evt.currentTarget.getBoundingClientRect) {
            const r = evt.currentTarget.getBoundingClientRect();
            x = r.left + r.width / 2;
            y = r.top + r.height / 2;
        }
        const maxR = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
        const vt = document.startViewTransition(() => { mutator(); });
        vt.ready.then(() => {
            document.documentElement.animate(
                { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${maxR}px at ${x}px ${y}px)`] },
                { duration: 480, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', pseudoElement: '::view-transition-new(root)' }
            );
        }).catch(() => {});
    }

    /* .k-nav 滑动指示胶囊 */
    function initSlidingNav() {
        document.querySelectorAll('.k-nav').forEach((nav) => {
            if (nav.dataset.pillInit) return;
            const links = nav.querySelectorAll('.k-nav-link');
            if (!links.length) return;
            nav.dataset.pillInit = '1';
            nav.classList.add('has-pill');

            const pill = document.createElement('span');
            pill.className = 'k-nav-pill';
            pill.setAttribute('aria-hidden', 'true');
            nav.prepend(pill);

            const moveTo = (el) => {
                if (!el) return;
                const nr = nav.getBoundingClientRect();
                const er = el.getBoundingClientRect();
                if (!er.width) return;
                pill.style.width = `${er.width}px`;
                pill.style.transform = `translateX(${er.left - nr.left}px)`;
                pill.style.opacity = '1';
            };
            const snapActive = () => {
                const act = nav.querySelector('.k-nav-link.is-active') || links[0];
                moveTo(act);
            };
            links.forEach((lnk) => lnk.addEventListener('mouseenter', () => moveTo(lnk)));
            nav.addEventListener('mouseleave', snapActive);
            window.addEventListener('resize', snapActive, { passive: true });
            requestAnimationFrame(snapActive);
        });
    }

    /* 交互卡片鼠标聚光灯 + 顶部阅读进度光丝 */
    function initSurfaceEnhancements() {
        if (!document.body || !document.body.classList.contains('k-surface')) return;
        document.querySelectorAll('.k-card--interactive').forEach((card) => {
            card.addEventListener('pointermove', (e) => {
                const r = card.getBoundingClientRect();
                card.style.setProperty('--mx', `${(e.clientX - r.left).toFixed(1)}px`);
                card.style.setProperty('--my', `${(e.clientY - r.top).toFixed(1)}px`);
            }, { passive: true });
        });

        if (!document.querySelector('.k-read-progress')) {
            const bar = document.createElement('div');
            bar.className = 'k-read-progress';
            bar.setAttribute('aria-hidden', 'true');
            document.body.appendChild(bar);
            const onScroll = () => {
                const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
                const ratio = Math.min(1, Math.max(0, (window.scrollY || 0) / max));
                bar.style.transform = `scaleX(${ratio.toFixed(4)})`;
            };
            window.addEventListener('scroll', onScroll, { passive: true });
            onScroll();
        }
    }

    /* 幻想乡差异化点击粒子迸发（按当前角色变花瓣/冰晶/星芒/灵蝶，空闲零开销） */
    function initClickBurst() {
        if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        if (document.getElementById('gensokyo-burst')) return;

        const c = document.createElement('canvas');
        c.id = 'gensokyo-burst';
        c.className = 'gensokyo-burst';
        c.setAttribute('aria-hidden', 'true');
        document.body.appendChild(c);
        const ctx = c.getContext('2d');
        if (!ctx) return;

        let w = 0, h = 0, dpr = 1, raf = 0;
        const pts = [];
        const PALETTES = {
            reimu:  ['#f45b76', '#ff8fa3', '#fcd34d'],
            cirno:  ['#38bdf8', '#bae6fd', '#818cf8'],
            marisa: ['#fbbf24', '#fde68a', '#f472b6'],
            yuyuko: ['#c084fc', '#f9a8d4', '#e9d5ff'],
        };

        function resize() {
            dpr = Math.min(window.devicePixelRatio || 1, 1.5);
            w = window.innerWidth;
            h = window.innerHeight;
            c.width = Math.floor(w * dpr);
            c.height = Math.floor(h * dpr);
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        }

        function tick() {
            ctx.clearRect(0, 0, w, h);
            for (let i = pts.length - 1; i >= 0; i--) {
                const p = pts[i];
                p.age++;
                if (p.age >= p.life) { pts.splice(i, 1); continue; }
                p.vx *= 0.94;
                p.vy = p.vy * 0.94 + 0.08;
                p.x += p.vx;
                p.y += p.vy;
                p.rot += p.vrot;
                const alpha = 1 - p.age / p.life;

                ctx.save();
                ctx.globalAlpha = alpha;
                ctx.translate(p.x, p.y);
                ctx.rotate(p.rot);
                ctx.fillStyle = p.col;
                ctx.strokeStyle = p.col;

                if (p.kind === 'cirno') {
                    ctx.lineWidth = 1.3;
                    ctx.beginPath();
                    for (let k = 0; k < 3; k++) {
                        const a = (k * Math.PI) / 3;
                        ctx.moveTo(-Math.cos(a) * p.r, -Math.sin(a) * p.r);
                        ctx.lineTo(Math.cos(a) * p.r, Math.sin(a) * p.r);
                    }
                    ctx.stroke();
                } else if (p.kind === 'marisa') {
                    ctx.beginPath();
                    for (let k = 0; k < 10; k++) {
                        const rad = k % 2 === 0 ? p.r : p.r * 0.42;
                        const a = (k * Math.PI) / 5;
                        const px = Math.cos(a) * rad, py = Math.sin(a) * rad;
                        if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
                    }
                    ctx.closePath();
                    ctx.fill();
                } else if (p.kind === 'yuyuko') {
                    const f = 0.6 + 0.4 * Math.sin(p.age * 0.5);
                    ctx.beginPath();
                    ctx.ellipse(-p.r * 0.5 * f, 0, p.r * 0.55 * f, p.r * 0.36, -0.3, 0, Math.PI * 2);
                    ctx.ellipse(p.r * 0.5 * f, 0, p.r * 0.55 * f, p.r * 0.36, 0.3, 0, Math.PI * 2);
                    ctx.fill();
                } else {
                    ctx.beginPath();
                    ctx.moveTo(0, -p.r);
                    ctx.bezierCurveTo(p.r * 0.9, -p.r * 0.3, p.r * 0.7, p.r * 0.7, 0, p.r);
                    ctx.bezierCurveTo(-p.r * 0.7, p.r * 0.7, -p.r * 0.9, -p.r * 0.3, 0, -p.r);
                    ctx.fill();
                }
                ctx.restore();
            }
            if (pts.length) raf = requestAnimationFrame(tick);
            else raf = 0;
        }

        resize();
        window.addEventListener('resize', resize, { passive: true });
        document.addEventListener('pointerdown', (e) => {
            if (e.button && e.button !== 0) return;
            if (!e.target || !e.target.closest('a, button, .k-card--interactive')) return;
            const kind = currentAccent();
            const cols = PALETTES[kind] || PALETTES.reimu;
            for (let i = 0; i < 7; i++) {
                const a = (Math.PI * 2 * i) / 7 + (Math.random() - 0.5) * 0.4;
                const sp = 1.6 + Math.random() * 2.4;
                pts.push({
                    x: e.clientX, y: e.clientY,
                    vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 1.1,
                    r: 3.4 + Math.random() * 2.6,
                    rot: Math.random() * Math.PI * 2,
                    vrot: (Math.random() - 0.5) * 0.14,
                    age: 0, life: 24 + Math.floor(Math.random() * 14),
                    col: cols[i % cols.length], kind,
                });
            }
            if (!raf) raf = requestAnimationFrame(tick);
        }, { passive: true });
    }

    /* =================================================================
       年度跨年定时器：平时自动隐藏跨年入口，每年 12/31 00:00 自动现身、
       每年 1/1 00:00:00 零点触发年份 +1 庆祝、1/1 01:00 后自动隐藏并重武装下一年
       （支持 URL ?ny=1 随时预览）
       ================================================================= */
    function initAnnualNewYearScheduler() {
        const MAX_TIMEOUT = 2147483647; // 防止 32-bit setTimeout 溢出导致立即触发
        let armedTimer = null;

        function scheduleAt(targetTs, cb) {
            clearTimeout(armedTimer);
            const step = () => {
                const diff = targetTs - Date.now();
                if (diff <= 0) {
                    cb();
                } else {
                    armedTimer = setTimeout(step, Math.min(diff, MAX_TIMEOUT));
                }
            };
            step();
        }

        function computeState(now = new Date()) {
            const y = now.getFullYear();
            const m = now.getMonth();
            const d = now.getDate();
            const h = now.getHours();
            let preview = false;
            try {
                preview = new URLSearchParams(window.location.search).get('ny') === '1';
            } catch (_) {}

            const isDec31 = (m === 11 && d === 31);
            const isJan1FirstHour = (m === 0 && d === 1 && h === 0);
            const isSeasonOpen = preview || isDec31 || isJan1FirstHour;
            const targetYear = isJan1FirstHour ? y : y + 1;
            const targetTs = new Date(targetYear, 0, 1, 0, 0, 0, 0).getTime();

            // 下一次状态切换时间点
            let nextEventTs;
            if (isDec31) {
                nextEventTs = new Date(y + 1, 0, 1, 0, 0, 0, 0).getTime(); // 零点触发 +1
            } else if (isJan1FirstHour) {
                nextEventTs = new Date(y, 0, 1, 1, 0, 0, 0).getTime();     // 01:00 自动收起
            } else {
                nextEventTs = new Date(y, 11, 31, 0, 0, 0, 0).getTime();   // 当年 12/31 00:00 现身
            }
            return { isSeasonOpen, isJan1FirstHour, targetYear, prevYear: targetYear - 1, targetTs, nextEventTs };
        }

        function applyState(fromMidnight = false) {
            const st = computeState(new Date());
            window.GENSOKYO_NY = st;
            document.documentElement.classList.toggle('is-ny-season', st.isSeasonOpen);
            document.querySelectorAll('[data-ny-year]').forEach((el) => {
                el.textContent = String(st.targetYear);
            });
            document.querySelectorAll('[data-ny-prev-year]').forEach((el) => {
                el.textContent = String(st.prevYear);
            });
            document.dispatchEvent(new CustomEvent('gensokyo:nychange', { detail: { ...st, fromMidnight } }));

            scheduleAt(st.nextEventTs, () => {
                const hit = new Date();
                const hitMidnight = hit.getMonth() === 0 && hit.getDate() === 1 && hit.getHours() === 0;
                applyState(hitMidnight);
            });
        }

        applyState(false);
    }

    function boot() {
        initAnnualNewYearScheduler();
        bindUI();
        initSlidingNav();
        initSurfaceEnhancements();
        initAmbientCanvas();
        initClickBurst();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', boot);
    } else {
        boot();
    }
})();
