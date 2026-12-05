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
            color: '#ff91bd',
            rgb: '255, 145, 189',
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
            color: '#8deaff',
            rgb: '141, 234, 255',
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
            avatar: 'marisa.webp',
            portrait: 'marisa.webp',
            color: '#ffe29a',
            rgb: '255, 226, 154',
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
            color: '#d9a2ff',
            rgb: '217, 162, 255',
            quotes: Object.freeze([
                '啊啦～夜樱飘落时节，最适合慢慢享用一顿美食了呢。',
                '不管是水饺还是炒河粉，我都好想全都要呀～',
                '妖梦说今天也要按时点饭呢，不要错过时段哦。',
                '花开花落间，再来一份加蛋热汤粉如何？',
            ]),
        }),
    });

    window.GENSOKYO_CHARS = CHARS;

    function currentAccent() {
        const key = document.documentElement.dataset.accent;
        return CHARS[key] ? key : 'reimu';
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

        const PALETTES = {
            reimu:  ['#ff91bd', '#ff6e9c', '#ffc2da', '#ffe29a'],
            cirno:  ['#8deaff', '#c8f5ff', '#ffffff', '#9dc6ff'],
            marisa: ['#ffe29a', '#ffd06b', '#d9a2ff', '#fff4cc'],
            yuyuko: ['#d9a2ff', '#ff9fd6', '#ebd1ff', '#ffb8e0'],
        };

        const COUNT = window.innerWidth < 640 ? 18 : 28;
        const particles = [];

        function spawn(randomY = false) {
            const palette = PALETTES[theme] || PALETTES.reimu;
            const color = palette[Math.floor(Math.random() * palette.length)];
            const isMote = Math.random() < 0.25;
            return {
                x: Math.random() * (width || window.innerWidth),
                y: randomY ? Math.random() * (height || window.innerHeight) : -18 - Math.random() * 60,
                size: isMote ? (1.6 + Math.random() * 1.8) : (4.5 + Math.random() * 5),
                vx: -0.35 + Math.random() * 0.75,
                vy: (isMote ? 0.25 : 0.45) + Math.random() * 0.65,
                rot: Math.random() * Math.PI * 2,
                vrot: (Math.random() - 0.5) * 0.03,
                swayAmp: 0.25 + Math.random() * 0.45,
                swayPhase: Math.random() * Math.PI * 2,
                alpha: isMote ? (0.35 + Math.random() * 0.35) : (0.28 + Math.random() * 0.35),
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
            const palette = PALETTES[theme] || PALETTES.reimu;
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
            const next = currentAccent();
            if (next !== theme) recolor();
        });
        observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-accent'] });

        lastTime = performance.now();
        rafId = requestAnimationFrame(tick);
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initAmbientCanvas);
    } else {
        initAmbientCanvas();
    }
})();
