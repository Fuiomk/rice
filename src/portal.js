(() => {
    'use strict';

    const HERO_CARDS = {
        flandre: {
            accent: 'reimu',
            art: './img/intro.webp',
            name: '芙兰朵露 · 斯卡蕾特',
            sub: '红魔馆地下室的恶魔之妹',
            quotes: [
                '今晚也要一起看烟花弹幕吗？不要让夜色孤单哦～',
                '禁忌「Four of a Kind」，要不要来符卡战陪我玩一会儿？',
                '和大家一起玩的弹幕演舞，比待在地下室开心多啦～',
            ],
        },
        reimu: {
            accent: 'reimu',
            art: './img/reimu.webp',
            name: '博丽灵梦',
            sub: '乐园的巫女 · 博丽神社',
            quotes: [
                '博丽大结界今日安稳运行中，随便逛逛吧～',
                '赛钱箱还是空空如也呢…不过先喝杯热茶再说。',
                '又有异变的话就交给我吧，灵札随时准备好了。',
            ],
        },
        cirno: {
            accent: 'cirno',
            art: './img/cirno.webp',
            name: '琪露诺',
            sub: '湖上的冰精 · 最强 ⑨',
            quotes: [
                '本小姐可是最强的！弹幕演舞也要拿最高分！',
                '雾之湖的冰晶在夜里闪闪发光，帅呆了吧！',
                '才、才没有被符卡打中呢！刚刚只是擦弹而已！',
            ],
        },
        marisa: {
            accent: 'marisa',
            art: './img/marisa.webp',
            name: '雾雨魔理沙',
            sub: '普通的魔法使 · 八卦炉',
            quotes: [
                '星符已就绪！今晚也来一发火力全开的魔炮吧 DA☆ZE！',
                '终端里写的代码和魔法书一样，越折腾越有意思。',
                '八卦炉已经预热完毕，随时可以出击！',
            ],
        },
        yuyuko: {
            accent: 'yuyuko',
            art: './img/yuyuko.webp',
            name: '西行寺幽幽子',
            sub: '冥界的亡灵公主 · 白玉楼',
            quotes: [
                '啊啦～夜樱飘落时节，最适合在庭院里慢慢散步了呢。',
                '幽蝶随风起舞，要不要来弹幕里试试接住它们？',
                '花开花落间，星灯点亮夜色的风景真是百看不厌呢。',
            ],
        },
    };

    const $ = (id) => document.getElementById(id);

    let activeHero = 'flandre';
    let quoteIndex = 0;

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

        document.addEventListener('visibilitychange', () => {
            if (!document.hidden) {
                syncDanmakuHighScore();
            }
        });
    }

    document.addEventListener('DOMContentLoaded', init);
})();
