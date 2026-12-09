(() => {
    'use strict';

    const HERO_CARDS = {
        flandre: {
            accent: 'reimu',
            art: './img/intro.webp',
            name: '芙兰朵露 · 斯卡蕾特',
            sub: '红魔馆地下室的恶魔之妹',
            quotes: [
                '今天也要和大家一起点饭、看烟花弹幕吗？不要让夜色孤单哦～',
                '禁忌「Four of a Kind」，一口气把菜单全看一遍吧！',
                '和大家一起玩的弹幕演舞，比待在地下室开心多啦～',
            ],
        },
        reimu: {
            accent: 'reimu',
            art: './img/reimu.webp',
            name: '博丽灵梦',
            sub: '乐园的巫女 · 博丽神社',
        },
        cirno: {
            accent: 'cirno',
            art: './img/cirno.webp',
            name: '琪露诺',
            sub: '湖上的冰精 · 最强 ⑨',
        },
        marisa: {
            accent: 'marisa',
            art: './img/marisa.webp',
            name: '雾雨魔理沙',
            sub: '普通的魔法使 · 八卦炉',
        },
        yuyuko: {
            accent: 'yuyuko',
            art: './img/yuyuko.webp',
            name: '西行寺幽幽子',
            sub: '冥界的亡灵公主 · 白玉楼',
        },
    };

    const $ = (id) => document.getElementById(id);
    const HTML_ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
    const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => HTML_ESC[c]);

    let activeHero = 'flandre';
    let quoteIndex = 0;
    let loadingStatus = false;

    function getQuotes(heroKey) {
        const card = HERO_CARDS[heroKey] || HERO_CARDS.flandre;
        if (card.quotes) return card.quotes;
        const shared = window.GENSOKYO_CHARS && window.GENSOKYO_CHARS[heroKey];
        return (shared && shared.quotes) || HERO_CARDS.flandre.quotes;
    }

    function swapCharacterVisual(src, alt) {
        const img = $('heroArtImg');
        if (!img) return;
        const frame = img.closest('.character-visual');
        if (img.getAttribute('src') === src) {
            img.alt = alt;
            return;
        }
        if (frame) frame.classList.add('is-swapping');
        const finish = () => {
            if (frame) frame.classList.remove('is-swapping');
        };
        img.onload = finish;
        img.onerror = finish;
        img.src = src;
        img.alt = alt;
        if (img.complete && img.naturalWidth > 0) finish();
    }

    function updateQuoteDisplay(quotes, idx, animate = false) {
        const lineEl = $('pdLine');
        const hintEl = $('pdHint');
        if (hintEl) hintEl.textContent = `点击切换台词 · ${idx + 1}/${quotes.length}`;
        if (!lineEl) return;
        if (!animate) {
            lineEl.textContent = `「${quotes[idx]}」`;
            return;
        }
        lineEl.classList.add('is-swapping');
        setTimeout(() => {
            lineEl.textContent = `「${quotes[idx]}」`;
            lineEl.classList.remove('is-swapping');
        }, 140);
    }

    function applyHero(heroKey, persist = false) {
        const card = HERO_CARDS[heroKey] || HERO_CARDS.flandre;
        activeHero = heroKey in HERO_CARDS ? heroKey : 'flandre';
        quoteIndex = 0;

        if (persist) {
            try { localStorage.setItem('portalHero', activeHero); } catch (_) {}
            if (window.GENSOKYO_THEME) {
                window.GENSOKYO_THEME.setAccent(card.accent, 'gallery');
            } else {
                document.documentElement.dataset.accent = card.accent;
            }
        } else {
            document.documentElement.dataset.accent = card.accent;
            if (window.GENSOKYO_THEME) window.GENSOKYO_THEME.syncUI();
        }

        document.querySelectorAll('#heroRelicSegment [data-hero], #galleryRow [data-hero]').forEach((btn) => {
            btn.setAttribute('aria-selected', String(btn.dataset.hero === activeHero));
        });

        swapCharacterVisual(card.art, card.name);
        if ($('heroArtName')) $('heroArtName').textContent = card.name;
        if ($('heroArtSub')) $('heroArtSub').textContent = card.sub;

        const quotes = getQuotes(activeHero);
        updateQuoteDisplay(quotes, 0, false);

        if (window.GENSOKYO_3D && typeof window.GENSOKYO_3D.setHero === 'function') {
            window.GENSOKYO_3D.setHero(activeHero);
        }
        document.dispatchEvent(new CustomEvent('gensokyo:herochange', { detail: { hero: activeHero } }));
    }

    function renderSideOrderDetails(orders, schedule) {
        const box = $('sideProgressBox');
        if (!box) return;

        const cfg = window.RICE_CONFIG || {};
        const utils = window.RICE_UTILS || {};
        const names = cfg.NAMES || [];
        const totalMembers = names.length || 9;

        const orderedSet = new Set(orders.map((o) => o.name));
        const orderedMembers = names.filter((n) => orderedSet.has(n)).length;
        const totalMoney = orders.reduce((sum, o) => sum + (Number(o.price) || 0), 0);
        const pct = Math.min(100, Math.round((orders.length / totalMembers) * 100));

        box.hidden = false;
        if ($('sideProgressText')) $('sideProgressText').textContent = `寝室进度 ${orderedMembers}/${totalMembers} 人`;
        if ($('sideTotalMoney')) $('sideTotalMoney').textContent = `¥${totalMoney}`;
        if ($('sideProgressFill')) $('sideProgressFill').style.width = `${pct}%`;

        const hintEl = $('sideFeedHint');
        if (hintEl) {
            const missing = names.filter((n) => !orderedSet.has(n));
            const winText = (schedule && schedule.enabled && utils.formatScheduleWindows)
                ? `开放时段 ${esc(utils.formatScheduleWindows(schedule))}`
                : '';
            const mainHref = (window.RICE_DEMO && window.RICE_DEMO.enabled) ? './src/main.html?demo=1' : './src/main.html';

            if (!orders.length) {
                hintEl.innerHTML = `${winText ? winText + ' · ' : ''}今日暂无人点单，<a href="${mainHref}">去抢今日第一单 →</a>`;
            } else if (!missing.length) {
                const badge = window.GENSOKYO_ICONS ? window.GENSOKYO_ICONS.svg('celebrate') : '';
                hintEl.innerHTML = `<span style="display:inline-flex;align-items:center;gap:6px;color:var(--accent);font-weight:600;">${badge}<span>205 寝室全员已点齐</span></span>`;
            } else {
                hintEl.textContent = `尚未点单（${missing.length}人）：${missing.join('、')}`;
            }
        }
    }

    async function loadLiveOrderStatus() {
        if (loadingStatus) return;
        loadingStatus = true;

        const text = $('liveOrderText');
        const refreshBtn = $('sideRefreshBtn');
        const api = window.RICE_CONFIG && window.RICE_CONFIG.API_URL;
        if (!api) {
            loadingStatus = false;
            return;
        }

        if (refreshBtn) refreshBtn.classList.add('is-spinning');
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 5000);
        try {
            const fetcher = (window.RICE_DEMO && window.RICE_DEMO.enabled)
                ? window.RICE_DEMO.fetch
                : window.fetch.bind(window);
            const res = await fetcher(api, { signal: ctrl.signal });
            if (!res.ok) throw new Error('HTTP ' + res.status);
            const rawOrders = await res.json();
            const orders = (window.RICE_UTILS && window.RICE_UTILS.normalizeOrders)
                ? window.RICE_UTILS.normalizeOrders(rawOrders)
                : (Array.isArray(rawOrders) ? rawOrders : []);
            const count = orders.length;

            let schedule = null;
            const raw = res.headers.get('X-Rice-Schedule');
            if (raw) {
                try { schedule = JSON.parse(decodeURIComponent(raw)); } catch (_) {}
            }

            renderSideOrderDetails(orders, schedule);

            if (text) {
                const modeSuffix = (window.RICE_DEMO && window.RICE_DEMO.enabled) ? '（演示沙盒）' : '';
                if (schedule && schedule.enabled && !schedule.open) {
                    text.textContent = `${schedule.message || '当前已封盘'} · 今日已点 ${count} 份${modeSuffix}`;
                } else {
                    text.textContent = count
                        ? `点单开放中 · 今日已点 ${count} 份${modeSuffix}`
                        : `点单开放中 · 等待今日第一单${modeSuffix}`;
                }
            }
        } catch (_) {
            if (text) text.textContent = '点单系统就绪 · 点击进入点餐';
        } finally {
            clearTimeout(timer);
            loadingStatus = false;
            if (refreshBtn) setTimeout(() => refreshBtn.classList.remove('is-spinning'), 220);
        }
    }

    function syncDanmakuHighScore() {
        try {
            const hi = Number(localStorage.getItem('gensokyo_danmaku_hi') || 0);
            const el = $('danmakuFootMeta');
            if (el && hi > 0) {
                el.textContent = `本地最高纪录 ${hi.toLocaleString('zh-CN')} · 支持键盘与触屏低速操控`;
            }
        } catch (_) {}
    }

    function resolveInitialHero() {
        let savedHero = null;
        let savedAccent = null;
        try {
            savedHero = localStorage.getItem('portalHero');
            savedAccent = localStorage.getItem('charTheme');
        } catch (_) {}

        if (savedHero && savedHero in HERO_CARDS) {
            if (!savedAccent || HERO_CARDS[savedHero].accent === savedAccent) {
                return savedHero;
            }
        }
        if (savedAccent && savedAccent in HERO_CARDS) {
            return savedAccent === 'reimu' && !savedHero ? 'flandre' : savedAccent;
        }
        return 'flandre';
    }

    function init() {
        applyHero(resolveInitialHero(), false);
        syncDanmakuHighScore();

        const bindHeroPick = (container) => {
            if (!container) return;
            container.addEventListener('click', (e) => {
                const btn = e.target.closest('[data-hero]');
                if (!btn) return;
                applyHero(btn.dataset.hero, true);
            });
        };
        bindHeroPick($('heroRelicSegment'));
        bindHeroPick($('galleryRow'));

        document.addEventListener('gensokyo:themechange', (e) => {
            const detail = e.detail || {};
            const accent = detail.accent;
            if (!accent || !(accent in HERO_CARDS)) return;

            if (detail.trigger === 'switcher' || detail.trigger === 'storage') {
                try { localStorage.setItem('portalHero', accent); } catch (_) {}
                if (activeHero !== accent) applyHero(accent, false);
                return;
            }

            const curCard = HERO_CARDS[activeHero];
            if (curCard && curCard.accent !== accent) {
                applyHero(accent, false);
            }
        });

        $('portalDialogue')?.addEventListener('click', () => {
            const quotes = getQuotes(activeHero);
            quoteIndex = (quoteIndex + 1) % quotes.length;
            updateQuoteDisplay(quotes, quoteIndex, true);
        });

        $('sideRefreshBtn')?.addEventListener('click', loadLiveOrderStatus);
        document.addEventListener('visibilitychange', () => {
            if (!document.hidden) {
                syncDanmakuHighScore();
                loadLiveOrderStatus();
            }
        });

        loadLiveOrderStatus();
    }

    document.addEventListener('DOMContentLoaded', init);
})();
