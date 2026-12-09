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
        return MODE_ORDER.includes(raw) ? raw : 'dark';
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

    function applyMode(mode, persist = false, trigger = 'api') {
        const nextMode = normalizeMode(mode);
        const resolved = resolveTheme(nextMode);
        const root = document.documentElement;
        root.dataset.themeMode = nextMode;
        root.dataset.theme = resolved;
        root.style.colorScheme = resolved;

        const meta = document.getElementById('themeColorMeta');
        if (meta) meta.content = resolved === 'dark' ? '#09090d' : '#f7f7f5';

        if (persist) store.set('riceThemeMode', nextMode);
        syncThemeButtons(nextMode, resolved);
        dispatchChange(trigger);
        return { mode: nextMode, theme: resolved };
    }

    function applyAccent(id, persist = false, trigger = 'api') {
        const key = CHARS[id] ? id : 'reimu';
        document.documentElement.dataset.accent = key;
        if (persist) store.set('charTheme', key);
        syncCharButtons(key);
        syncMascotAvatar(key);
        dispatchChange(trigger);
        return key;
    }

    function dispatchChange(trigger = 'api') {
        document.dispatchEvent(new CustomEvent('gensokyo:themechange', {
            detail: {
                mode: document.documentElement.dataset.themeMode || 'light',
                theme: document.documentElement.dataset.theme || 'light',
                accent: currentAccent(),
                trigger,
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

    function propagateDemoLinks() {
        let isDemo = false;
        try {
            isDemo = new URLSearchParams(window.location.search).get('demo') === '1';
        } catch (_) {}
        if (!isDemo) return;
        document.querySelectorAll('a[href]').forEach((a) => {
            const raw = a.getAttribute('href');
            if (!raw || raw.startsWith('#') || raw.startsWith('http') || raw.startsWith('mailto:')) return;
            if (raw.includes('demo=1')) return;
            const [base, hash] = raw.split('#');
            if (!base.endsWith('.html')) return;
            const sep = base.includes('?') ? '&' : '?';
            a.setAttribute('href', `${base}${sep}demo=1${hash ? '#' + hash : ''}`);
        });
    }

    function bindUI() {
        const isManagedSurface = document.body && document.body.classList.contains('k-surface');
        if (isManagedSurface) {
            const savedMode = normalizeMode(store.get('riceThemeMode'));
            const savedChar = CHARS[store.get('charTheme')] ? store.get('charTheme') : currentAccent();
            applyMode(savedMode, false, 'init');
            applyAccent(savedChar, false, 'init');
        } else {
            syncMascotAvatar(currentAccent());
        }

        document.querySelectorAll('[data-k-theme-toggle]').forEach((btn) => {
            if (btn.dataset.kBound) return;
            btn.dataset.kBound = '1';
            btn.addEventListener('click', () => {
                const cur = normalizeMode(document.documentElement.dataset.themeMode || store.get('riceThemeMode'));
                const next = MODE_ORDER[(MODE_ORDER.indexOf(cur) + 1) % MODE_ORDER.length];
                applyMode(next, true, 'toggle');
            });
        });

        document.querySelectorAll('[data-k-char-switcher]').forEach((box) => {
            if (box.dataset.kBound) return;
            box.dataset.kBound = '1';
            box.addEventListener('click', (e) => {
                const btn = e.target.closest('[data-char]');
                if (!btn) return;
                applyAccent(btn.dataset.char, true, 'switcher');
            });
        });

        if (mediaDark && isManagedSurface && !window.__gensokyoMediaBound) {
            window.__gensokyoMediaBound = true;
            mediaDark.addEventListener('change', () => {
                if ((document.documentElement.dataset.themeMode || store.get('riceThemeMode')) === 'auto') {
                    applyMode('auto', false, 'system');
                }
            });
        }

        if (!window.__gensokyoStorageBound) {
            window.__gensokyoStorageBound = true;
            window.addEventListener('storage', (e) => {
                if (e.key === 'riceThemeMode' && isManagedSurface) {
                    applyMode(e.newValue, false, 'storage');
                } else if (e.key === 'charTheme' && e.newValue && CHARS[e.newValue]) {
                    applyAccent(e.newValue, false, 'storage');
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

        propagateDemoLinks();
    }

    /* ---------- 共享无障碍确认弹窗（GENSOKYO_MODAL.confirm） ---------- */
    const modalState = { el: null, resolve: null, lastFocus: null };

    function ensureModal() {
        if (modalState.el) return modalState.el;
        const wrap = document.createElement('div');
        wrap.className = 'k-modal';
        wrap.id = 'gensokyoConfirmModal';
        wrap.hidden = true;
        wrap.innerHTML = `
            <div class="k-modal-backdrop" data-k-modal-cancel></div>
            <div class="k-modal-box" role="alertdialog" aria-modal="true" aria-labelledby="kModalTitle" aria-describedby="kModalDesc">
                <div class="k-modal-icon" id="kModalIcon" aria-hidden="true">✦</div>
                <h2 class="k-modal-title" id="kModalTitle">确认操作</h2>
                <p class="k-modal-desc" id="kModalDesc"></p>
                <div class="k-modal-actions">
                    <button type="button" class="k-modal-btn is-cancel" id="kModalCancelBtn">取消</button>
                    <button type="button" class="k-modal-btn is-confirm" id="kModalConfirmBtn">确认</button>
                </div>
            </div>`;
        document.body.appendChild(wrap);

        const close = (result) => {
            if (wrap.hidden) return;
            wrap.hidden = true;
            document.documentElement.style.removeProperty('overflow');
            if (modalState.lastFocus && typeof modalState.lastFocus.focus === 'function') {
                modalState.lastFocus.focus();
            }
            const res = modalState.resolve;
            modalState.resolve = null;
            if (res) res(result);
        };

        wrap.querySelector('[data-k-modal-cancel]').addEventListener('click', () => close(false));
        wrap.querySelector('#kModalCancelBtn').addEventListener('click', () => close(false));
        wrap.querySelector('#kModalConfirmBtn').addEventListener('click', () => close(true));

        document.addEventListener('keydown', (e) => {
            if (wrap.hidden) return;
            if (e.key === 'Escape') {
                e.preventDefault();
                close(false);
                return;
            }
            if (e.key === 'Tab') {
                const btns = [wrap.querySelector('#kModalCancelBtn'), wrap.querySelector('#kModalConfirmBtn')];
                const idx = btns.indexOf(document.activeElement);
                const next = idx < 0 ? 0 : (idx + (e.shiftKey ? -1 : 1) + btns.length) % btns.length;
                btns[next].focus();
                e.preventDefault();
            }
        });

        modalState.el = wrap;
        return wrap;
    }

    window.GENSOKYO_MODAL = {
        confirm({
            title = '确认操作',
            html = '',
            text = '',
            confirmText = '确认',
            cancelText = '取消',
            danger = false,
            icon = danger ? 'alert' : 'ofuda',
        } = {}) {
            const el = ensureModal();
            const box = el.querySelector('.k-modal-box');
            box.classList.toggle('is-danger', !!danger);
            const iconEl = el.querySelector('#kModalIcon');
            if (window.GENSOKYO_ICONS && /^[a-z0-9-]+$/i.test(String(icon))) {
                iconEl.innerHTML = window.GENSOKYO_ICONS.svg(icon);
            } else {
                iconEl.textContent = icon;
            }
            el.querySelector('#kModalTitle').textContent = title;
            const descEl = el.querySelector('#kModalDesc');
            if (html) descEl.innerHTML = html;
            else descEl.textContent = text;
            el.querySelector('#kModalCancelBtn').textContent = cancelText;
            el.querySelector('#kModalConfirmBtn').textContent = confirmText;

            modalState.lastFocus = document.activeElement;
            el.hidden = false;
            document.documentElement.style.overflow = 'hidden';
            requestAnimationFrame(() => el.querySelector('#kModalCancelBtn').focus());

            return new Promise((resolve) => {
                modalState.resolve = resolve;
            });
        },
    };

    window.GENSOKYO_THEME = {
        normalizeMode,
        resolveTheme,
        getMode: () => normalizeMode(document.documentElement.dataset.themeMode || store.get('riceThemeMode')),
        getTheme: () => (document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'),
        getAccent: currentAccent,
        setMode: (mode) => applyMode(mode, true, 'api'),
        setAccent: (id, trigger = 'api') => applyAccent(id, true, trigger),
        cycleMode: () => {
            const cur = normalizeMode(document.documentElement.dataset.themeMode || store.get('riceThemeMode'));
            const next = MODE_ORDER[(MODE_ORDER.indexOf(cur) + 1) % MODE_ORDER.length];
            return applyMode(next, true, 'api');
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
        if (document.body && document.body.dataset.noPetals === '1') {
            return;
        }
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

    function boot() {
        bindUI();
        initAmbientCanvas();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', boot);
    } else {
        boot();
    }
})();
