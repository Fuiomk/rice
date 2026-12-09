(() => {
    'use strict';

    const HERO_CARDS = {
        flandre: {
            accent: 'reimu',
            art: './img/intro.webp',
            avatar: './img/intro-avatar.webp',
            name: '芙兰朵露 · 斯卡蕾特',
            sub: '红魔馆地下室的恶魔之妹',
            seal: '紅魔',
            quotes: [
                '今天也要和大家一起点饭、看烟花弹幕吗？不要让夜色孤单哦～',
                '禁忌「Four of a Kind」，一口气把菜单全看一遍吧！',
                '和大家一起玩的弹幕演舞，比待在地下室开心多啦～',
            ],
        },
        reimu: {
            accent: 'reimu',
            art: './img/reimu.webp',
            avatar: './img/reimu-avatar.webp',
            name: '博丽灵梦',
            sub: '乐园的巫女 · 博丽神社',
            seal: '博丽',
        },
        cirno: {
            accent: 'cirno',
            art: './img/cirno.webp',
            avatar: './img/cirno-avatar.webp',
            name: '琪露诺',
            sub: '湖上的冰精 · 最强 ⑨',
            seal: '氷精',
        },
        marisa: {
            accent: 'marisa',
            art: './img/marisa.webp',
            avatar: './img/marisa-avatar.webp',
            name: '雾雨魔理沙',
            sub: '普通的魔法使 · 八卦炉',
            seal: '魔理',
        },
        yuyuko: {
            accent: 'yuyuko',
            art: './img/yuyuko.webp',
            avatar: './img/yuyuko-avatar.webp',
            name: '西行寺幽幽子',
            sub: '冥界的亡灵公主 · 白玉楼',
            seal: '幽冥',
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

    function swapHeroImage(src, alt) {
        const wrap = $('heroBgWrap');
        const img = $('heroBackdropImg');
        if (!wrap || !img) return;
        if (img.getAttribute('src') === src) {
            img.alt = alt;
            wrap.classList.add('is-loaded');
            return;
        }
        wrap.classList.remove('is-loaded');
        const onReady = () => {
            wrap.classList.add('is-loaded');
        };
        img.onload = onReady;
        img.onerror = onReady;
        img.src = src;
        img.alt = alt;
        if (img.complete && img.naturalWidth > 0) onReady();
    }

    function updateQuoteDisplay(quotes, idx, animate = false) {
        const lineEl = $('pdLine');
        const hintEl = $('pdHint');
        if (hintEl) hintEl.textContent = `点我换台词 · ${idx + 1}/${quotes.length}`;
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

        document.querySelectorAll('#galleryRow .gal-thumb').forEach((btn) => {
            btn.setAttribute('aria-pressed', String(btn.dataset.hero === activeHero));
        });

        swapHeroImage(card.art, card.name);
        $('heroArtImg').src = card.avatar;
        $('heroArtImg').alt = card.name;
        $('heroArtName').textContent = card.name;
        $('heroArtSub').textContent = card.sub;
        $('heroArtSeal').textContent = card.seal;
        $('heroSeal').textContent = card.seal;

        $('pdAvatar').src = card.avatar;
        $('pdName').textContent = card.name;
        $('pdSeal').textContent = card.seal;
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
        const menu = cfg.MENU || [];
        const totalMembers = names.length || 9;

        const orderedSet = new Set(orders.map((o) => o.name));
        const orderedMembers = names.filter((n) => orderedSet.has(n)).length;
        const totalMoney = orders.reduce((sum, o) => sum + (Number(o.price) || 0), 0);
        const pct = Math.min(100, Math.round((orders.length / totalMembers) * 100));

        box.hidden = false;
        $('sideProgressText').textContent = `寝室进度 ${orderedMembers}/${totalMembers} 人`;
        $('sideTotalMoney').textContent = `¥${totalMoney}`;
        $('sideProgressFill').style.width = `${pct}%`;

        const counts = new Map();
        orders.forEach((o) => counts.set(o.food, (counts.get(o.food) || 0) + 1));
        const topFoods = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4);

        const chipsEl = $('sideDishChips');
        if (chipsEl) {
            chipsEl.innerHTML = topFoods.map(([foodName, cnt]) => {
                const item = menu.find((m) => m.name === foodName);
                const iconHtml = (item && utils.renderFoodIcon)
                    ? `<span class="dish-ic" data-kind="${esc(item.kind)}">${utils.renderFoodIcon(item)}</span>`
                    : '';
                return `<span class="side-dish-chip">${iconHtml}<span>${esc(foodName)}</span><span class="dish-cnt">×${cnt}</span></span>`;
            }).join('');
        }

        const hintEl = $('sideFeedHint');
        if (hintEl) {
            const missing = names.filter((n) => !orderedSet.has(n));
            const winText = (schedule && schedule.enabled && utils.formatScheduleWindows)
                ? `时段 ${esc(utils.formatScheduleWindows(schedule))}`
                : '';
            const mainHref = (window.RICE_DEMO && window.RICE_DEMO.enabled) ? './src/main.html?demo=1' : './src/main.html';

            if (!orders.length) {
                hintEl.innerHTML = `${winText ? winText + ' · ' : ''}今日暂无人点单，<a href="${mainHref}">去抢今日第一单 →</a>`;
            } else if (!missing.length) {
                const badge = window.GENSOKYO_ICONS ? window.GENSOKYO_ICONS.svg('celebrate') : '';
                hintEl.innerHTML = `<span style="display:inline-flex;align-items:center;gap:5px;color:var(--accent);font-weight:700;">${badge}<span>205 寝室全员已点齐！</span></span>`;
            } else {
                hintEl.textContent = `未点（${missing.length}人）：${missing.join('、')}`;
            }
        }
    }

    async function loadLiveOrderStatus() {
        if (loadingStatus) return;
        loadingStatus = true;

        const pill = $('liveOrderPill');
        const text = $('liveOrderText');
        const countEl = $('sideOrderCount');
        const stateEl = $('sideOrderState');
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

            if (countEl) countEl.textContent = `${count} 份`;
            renderSideOrderDetails(orders, schedule);

            if (schedule && schedule.enabled && !schedule.open) {
                pill.dataset.state = 'closed';
                text.textContent = `205 点饭 · ${schedule.message || '当前已封盘'}（今日已点 ${count} 份）`;
                if (stateEl) stateEl.textContent = '已封盘';
            } else {
                pill.dataset.state = 'open';
                text.textContent = count
                    ? `205 点饭开放中 · 今日已点 ${count} 份，点击参战`
                    : '205 点饭开放中 · 还没人点餐，抢个沙发 →';
                if (stateEl) stateEl.textContent = (window.RICE_DEMO && window.RICE_DEMO.enabled) ? '演示中' : '开放中';
            }
        } catch (_) {
            pill.dataset.state = 'open';
            text.textContent = '205 点饭系统 · 点击立即点餐 →';
            if (countEl) countEl.textContent = '--';
            if (stateEl) stateEl.textContent = '待连接';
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
                el.textContent = `单文件 Canvas 引擎 · 最高分 ${hi.toLocaleString('zh-CN')}`;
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

        $('galleryRow').addEventListener('click', (e) => {
            const btn = e.target.closest('.gal-thumb');
            if (!btn) return;
            applyHero(btn.dataset.hero, true);
        });

        document.addEventListener('gensokyo:themechange', (e) => {
            const detail = e.detail || {};
            const accent = detail.accent;
            if (!accent || !(accent in HERO_CARDS)) return;

            // 当用户点击顶栏角色头像或跨标签页切换角色时，即使当前是同为朱红色系的芙兰朵露也立刻切到灵梦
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

        $('portalDialogue').addEventListener('click', () => {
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

        // 入口卡微 3D 透视倾斜 + 跟随鼠标高光
        const finePointer = window.matchMedia && window.matchMedia('(pointer: fine)').matches;
        const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        if (finePointer && !reducedMotion) {
            document.querySelectorAll('.portal-entry').forEach((card) => {
                card.addEventListener('pointermove', (e) => {
                    const rect = card.getBoundingClientRect();
                    const px = (e.clientX - rect.left) / Math.max(1, rect.width);
                    const py = (e.clientY - rect.top) / Math.max(1, rect.height);
                    const rx = (0.5 - py) * 6;
                    const ry = (px - 0.5) * 7;
                    card.style.setProperty('--mx', `${Math.round(px * 100)}%`);
                    card.style.setProperty('--my', `${Math.round(py * 100)}%`);
                    card.style.transform = `perspective(900px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) translateY(-2px)`;
                });
                card.addEventListener('pointerleave', () => {
                    card.style.transform = '';
                });
            });
        }
    }

    document.addEventListener('DOMContentLoaded', init);
})();
