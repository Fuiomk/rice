(() => {
    'use strict';

    const MENU = Object.freeze([
        Object.freeze({ name: '饭',     price: 6, icon: 'rice-plate',     emoji: '🍛', kind: 'rice' }),
        Object.freeze({ name: '汤粉',   price: 5, icon: 'soup-noodle',    emoji: '🍲', kind: 'soup' }),
        Object.freeze({ name: '炒饭',   price: 6, icon: 'fried-rice',     emoji: '🍚', kind: 'rice' }),
        Object.freeze({ name: '炒粉',   price: 7, icon: 'fried-noodle',   emoji: '🍜', kind: 'fry' }),
        Object.freeze({ name: '炒河粉', price: 6, icon: 'hofan',          emoji: '🍝', kind: 'fry' }),
        Object.freeze({ name: '面',     price: 5, icon: 'noodle',         emoji: '🍜', kind: 'soup' }),
        Object.freeze({ name: '面+蛋',  price: 6, icon: 'noodle',         emoji: '🍜', kind: 'soup', extra: 'egg' }),
        Object.freeze({ name: '汤粉+蛋', price: 6, icon: 'soup-noodle',   emoji: '🍲', kind: 'soup', extra: 'egg' }),
        Object.freeze({ name: '白饭',   price: 2, icon: 'rice',           emoji: '🍚', kind: 'rice' }),
        Object.freeze({ name: '拌面',   price: 6, icon: 'mix-noodle',     emoji: '🍜', kind: 'fry' }),
        Object.freeze({ name: '拌粉',   price: 6, icon: 'mix-vermicelli', emoji: '🍜', kind: 'fry' }),
        Object.freeze({ name: '水饺',   price: 6, icon: 'dumpling',       emoji: '🥟', kind: 'dumpling' }),
        Object.freeze({ name: '混沌',   price: 6, icon: 'wonton',         emoji: '🍜', kind: 'soup' }),
    ]);

    const KIND_TABS = Object.freeze([
        Object.freeze({ id: 'all',      label: '全部' }),
        Object.freeze({ id: 'rice',     label: '米饭' }),
        Object.freeze({ id: 'soup',     label: '汤面' }),
        Object.freeze({ id: 'fry',      label: '炒拌' }),
        Object.freeze({ id: 'dumpling', label: '饺子' }),
    ]);

    const NAMES = Object.freeze(['周', '陈', '袁', '范', '祝', '何', '黄', '宋', '朱']);

    window.RICE_CONFIG = Object.freeze({
        API_URL: 'https://api.yukiom.us.ci/',
        REFRESH_INTERVAL: 15000,
        PREVIEW_ROWS: 2,
        NAMES,
        MENU,
        KIND_TABS,
    });

    /* ---------- 共享双色矢量餐品 SVG Sprite（供后台与门户复用） ---------- */
    const FOOD_SPRITE_INNER = `
<defs>
    <g id="p-steam" class="k-a" opacity=".8" stroke-width="1.6">
        <path d="M18.5 9.5c-2-1.8 2-3.5 0-5.5"/><path d="M24 8.5c-2-1.8 2-3.5 0-5.5"/><path d="M29.5 9.5c-2-1.8 2-3.5 0-5.5"/>
    </g>
    <g id="p-bowl-flat">
        <path d="M7 27h34a17 12 0 0 1-34 0z"/><path d="M19 38.4v4h10v-4"/>
    </g>
    <g id="p-bowl-soup">
        <path d="M7 26a17 4 0 0 1 5-2.8M36 23.2a17 4 0 0 1 5 2.8"/>
        <path d="M7 26a17 4 0 0 0 34 0"/><path d="M7 26a17 13 0 0 0 34 0"/><path d="M19 38.8v3.7h10v-3.7"/>
    </g>
    <g id="p-egg">
        <path class="k-egg" d="M31.4 10.6c-.9-3.7 2.3-6.2 5.4-5.3 2.9-1.2 6.4.8 6 4.5.9 3-1.7 6-5.8 6s-6.5-2.4-5.6-5.2z"/>
        <circle class="k-yolk" cx="37.3" cy="10.4" r="2.7"/>
    </g>
</defs>
<symbol id="f-rice" viewBox="0 0 48 48">
    <use href="#p-steam"/>
    <path class="k-af" d="M10.5 27c0-7.5 5.8-13 13.5-13s13.5 5.5 13.5 13z"/>
    <path class="k-a" stroke-width="1.6" d="M19 20l1.8 1.8M26.5 18.5l1.8 1.8M30.5 23.5l1.8 1.8M15.5 24l1.8 1.8"/>
    <use href="#p-bowl-flat"/>
    <path class="k-b" stroke-width="1.6" d="M12 32h24"/>
</symbol>
<symbol id="f-fried-rice" viewBox="0 0 48 48">
    <use href="#p-steam"/>
    <path class="k-af" d="M10.5 27c0-7.5 5.8-13 13.5-13s13.5 5.5 13.5 13z"/>
    <circle class="k-as" cx="17.5" cy="22.5" r="1.6"/><circle class="k-bs" cx="25" cy="18.5" r="1.6"/>
    <circle class="k-as" cx="31" cy="21.5" r="1.6"/><circle class="k-bs" cx="22" cy="24.2" r="1.4"/>
    <circle class="k-cs" cx="28" cy="24.6" r="1.4"/><circle class="k-cs" cx="20" cy="18" r="1.2"/>
    <use href="#p-bowl-flat"/>
    <path class="k-b" stroke-width="1.6" d="M12 32h24"/>
</symbol>
<symbol id="f-rice-plate" viewBox="0 0 48 48">
    <use href="#p-steam" transform="translate(-6 6)"/>
    <ellipse cx="24" cy="35" rx="20" ry="7"/>
    <path class="k-af" d="M8 33c0-8 5-14 11-14s11 6 11 14z"/>
    <path class="k-a" stroke-width="1.6" d="M15 25l1.7 1.7M21.5 23.5l1.7 1.7M12 29.5l1.5 1.5"/>
    <path class="k-bf" d="M30.5 33c.6-4 3.4-6.6 6.8-6.6s6 2.6 6.4 6.6z"/>
    <path class="k-c" stroke-width="1.7" d="M36.5 26.4c-.3-3 1.4-5 4.4-5.4.3 3-1.4 5.2-4.4 5.4z"/>
</symbol>
<symbol id="f-soup-noodle" viewBox="0 0 48 48">
    <use href="#p-steam"/>
    <path class="k-af" d="M11 26c0-6.5 5.8-11 13-11s13 4.5 13 11z"/>
    <path class="k-a" stroke-width="1.6" d="M16 20q1.75-3 3.5 0t3.5 0 3.5 0 3.5 0"/>
    <path class="k-a" stroke-width="1.6" d="M13.5 24q1.9-3 3.8 0t3.8 0 3.8 0 3.8 0 3.8 0"/>
    <use href="#p-bowl-soup"/>
    <circle class="k-bs" cx="33.5" cy="28" r="1.5"/>
</symbol>
<symbol id="f-noodle" viewBox="0 0 48 48">
    <path class="k-af" d="M12 26c0-5.5 5-9.5 12-9.5s12 4 12 9.5z"/>
    <path class="k-a" stroke-width="1.6" d="M17 20q1.6-2.8 3.2 0t3.2 0 3.2 0 3.2 0"/>
    <path class="k-a" stroke-width="1.6" d="M14.5 24q1.8-2.8 3.6 0t3.6 0 3.6 0 3.6 0 3.6 0"/>
    <use href="#p-bowl-soup"/>
    <path d="M32 3L22 21.5M37 6L27 23.5"/>
</symbol>
<symbol id="f-mix-noodle" viewBox="0 0 48 48">
    <path class="k-af" d="M10.5 27c0-6.5 5.8-11 13.5-11s13.5 4.5 13.5 11z"/>
    <path class="k-a" stroke-width="1.6" d="M14 23.5q2-3 4 0t4 0 4 0 4 0 4 0"/>
    <path class="k-a" stroke-width="1.6" d="M17.5 19.8q1.75-2.8 3.5 0t3.5 0 3.5 0 3.5 0"/>
    <circle class="k-bs" cx="24" cy="14.5" r="3.2"/>
    <path class="k-c" stroke-width="1.7" d="M16.5 14.5l2.2 1.2M30.5 13.2l2.3-1M29 17.2l2.2.8"/>
    <use href="#p-bowl-flat"/>
    <path class="k-b" stroke-width="1.6" d="M12 32h24"/>
</symbol>
<symbol id="f-mix-vermicelli" viewBox="0 0 48 48">
    <path class="k-af" d="M11 27c0-6.5 5.5-11 13-11s13 4.5 13 11z"/>
    <path class="k-a" stroke-width="1.4" d="M14.5 26c1-4.5 4.7-7.5 9.5-7.5s8.5 3 9.5 7.5M18 26c.8-3 3-4.8 6-4.8s5.2 1.8 6 4.8M12.5 23.5c4-1 7 2 11.5 0s7-3 11.5-.5"/>
    <path class="k-bs" d="M29.5 11.2c3-1.4 7-.4 8.4 3.2-3.4 1.2-7.1.2-8.4-3.2z"/>
    <path class="k-b" stroke-width="1.6" d="M29.5 11.2l-1.8-1.6"/>
    <circle class="k-cs" cx="19.5" cy="14.5" r="1.3"/><circle class="k-cs" cx="24.5" cy="12.8" r="1.3"/>
    <use href="#p-bowl-flat"/>
    <path class="k-b" stroke-width="1.6" d="M12 32h24"/>
</symbol>
<symbol id="f-fried-noodle" viewBox="0 0 48 48">
    <ellipse cx="24" cy="36" rx="20" ry="7"/>
    <path class="k-af" d="M9 35c0-7 6-12 15-12s15 5 15 12z"/>
    <path class="k-a" stroke-width="1.8" d="M12 31.5c0-3 4-3 4 0s4 3 4 0 4-3 4 0 4 3 4 0 4-3 4 0 4 3 4 0"/>
    <path class="k-a" stroke-width="1.8" d="M16 26.5c0-2.6 3.6-2.6 3.6 0s3.6 2.6 3.6 0 3.6-2.6 3.6 0 3.6 2.6 3.6 0"/>
    <circle class="k-bs" cx="19" cy="20.5" r="1.6"/><circle class="k-bs" cx="30" cy="19.5" r="1.6"/><circle class="k-bs" cx="25" cy="15.5" r="1.4"/>
    <path class="k-c" stroke-width="1.7" d="M33 25l2 1.6M13 27.5l2 1.2"/>
</symbol>
<symbol id="f-hofan" viewBox="0 0 48 48">
    <ellipse cx="24" cy="37" rx="20" ry="7"/>
    <path class="k-a" stroke-width="5.4" opacity=".5" d="M10 34c1-9 7-14 13-12s3 8 8 7 6-5 9-4"/>
    <path class="k-a" stroke-width="5.4" opacity=".5" d="M14 36c4-4 9-4 12-1s8 0 11-3"/>
    <path stroke-width="1.5" d="M10 34c1-9 7-14 13-12s3 8 8 7 6-5 9-4M14 36c4-4 9-4 12-1s8 0 11-3"/>
    <circle class="k-bs" cx="19" cy="18.5" r="1.7"/><circle class="k-bs" cx="33" cy="23" r="1.7"/>
    <path class="k-c" stroke-width="1.7" d="M26 17.5l2.2 1.6M12 27l2-1.2"/>
</symbol>
<symbol id="f-dumpling" viewBox="0 0 48 48">
    <use href="#p-steam" transform="translate(0 -1)"/>
    <path class="k-af" d="M4 31C7 22 14 16 24 16s17 6 20 15c-4 5-12 7-20 7S8 36 4 31z"/>
    <path class="k-a" stroke-width="1.7" d="M11.6 23.6l2 3.2M17 19.4l1.2 4M24 17.6v4.2M31 19.4l-1.2 4M36.6 23.6l-2 3.2"/>
    <path d="M7 41.5c4 2.2 10 3 17 3s13-.8 17-3"/>
</symbol>
<symbol id="f-wonton" viewBox="0 0 48 48">
    <use href="#p-steam"/>
    <path class="k-af" d="M12 25c0-4.8 3-8.5 7-8.5s7 3.7 7 8.5c-2.4 1.6-11.6 1.6-14 0z"/>
    <path class="k-af" d="M25 25c0-4.4 2.6-7.5 6.5-7.5s6.5 3.1 6.5 7.5c-2.2 1.4-10.8 1.4-13 0z"/>
    <path class="k-a" d="M12.2 24.4c-2-.2-3.6-1.4-4.2-3.4M37.8 24.2c1.8-.2 3.2-1.2 3.8-3"/>
    <path class="k-a" stroke-width="1.5" d="M15.5 21.5c2.2 1 4.4 1 7 0"/>
    <use href="#p-bowl-soup"/>
    <circle class="k-cs" cx="19" cy="28.6" r="1.2"/><circle class="k-cs" cx="29.5" cy="29" r="1.2"/>
</symbol>`;

    function ensureFoodSprite() {
        if (document.getElementById('f-rice') || !document.body) return;
        const wrap = document.createElement('div');
        wrap.innerHTML = `<svg id="riceFoodSprite" xmlns="http://www.w3.org/2000/svg" width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false">${FOOD_SPRITE_INNER}</svg>`;
        document.body.prepend(wrap.firstElementChild);
    }

    function renderFoodIcon(item, cls = '') {
        if (!item || !item.icon) return '';
        ensureFoodSprite();
        const extra = item.extra ? `<use href="#p-${item.extra}"/>` : '';
        return `<svg class="ic ic-food${cls ? ' ' + cls : ''}" viewBox="0 0 48 48" aria-hidden="true"><use href="#f-${item.icon}"/>${extra}</svg>`;
    }

    /* ---------- 共享数据清洗与时段格式化工具 ---------- */
    function normalizeOrders(data) {
        if (!Array.isArray(data)) return [];
        return data
            .filter(Boolean)
            .map((o) => ({
                name: String(o.name ?? '').trim(),
                food: String(o.food ?? '').trim(),
                price: Number(o.price) || 0,
                time: Number(o.time) || 0,
            }))
            .filter((o) => o.name && o.food);
    }

    function formatScheduleWindows(schedule) {
        if (!schedule) return '';
        if (Array.isArray(schedule.windows) && schedule.windows.length > 0) {
            const valid = schedule.windows.filter((w) => w && w.start && w.end);
            if (valid.length > 0) {
                return valid.map((w) => `${w.start}–${w.end}`).join(' / ');
            }
        }
        if (schedule.openTime && schedule.closeTime) {
            return `${schedule.openTime}–${schedule.closeTime}`;
        }
        return '全天开放';
    }

    window.RICE_UTILS = Object.freeze({
        ensureFoodSprite,
        renderFoodIcon,
        normalizeOrders,
        formatScheduleWindows,
    });

    /* ---------- 本地沙盒演示模式（仅在 URL 携带 ?demo=1 时启用，零侵入正式后端） ---------- */
    const isDemo = (() => {
        try {
            return new URLSearchParams(window.location.search).get('demo') === '1';
        } catch (_) {
            return false;
        }
    })();

    if (isDemo) {
        const DEMO_KEY = 'riceDemoSandbox_v1';
        const now = Date.now();

        function loadDemoState() {
            try {
                const raw = sessionStorage.getItem(DEMO_KEY);
                if (raw) return JSON.parse(raw);
            } catch (_) {}
            const initial = {
                password: '123',
                orders: [
                    { name: '周', food: '炒粉',   price: 7, time: now - 18 * 60000, token: 'demo-other-1' },
                    { name: '陈', food: '汤粉+蛋', price: 6, time: now - 14 * 60000, token: 'demo-other-2' },
                    { name: '范', food: '炒饭',   price: 6, time: now - 11 * 60000, token: 'demo-other-3' },
                    { name: '黄', food: '水饺',   price: 6, time: now - 6 * 60000,  token: 'demo-other-4' },
                    { name: '宋', food: '炒粉',   price: 7, time: now - 3 * 60000,  token: 'demo-other-5' },
                ],
                settings: {
                    enabled: true,
                    scheduleEnabled: true,
                    autoDailyReset: true,
                    keepHistory: true,
                    windows: [
                        { start: '00:00', end: '23:59' },
                    ],
                    openTime: '00:00',
                    closeTime: '23:59',
                    resetTime: '04:00',
                    message: '今天点单已结束',
                    closedMessage: '今天点单已结束',
                },
                historyBase: [
                    { name: '周', count: 5, money: 33 },
                    { name: '陈', count: 5, money: 30 },
                    { name: '袁', count: 4, money: 24 },
                    { name: '范', count: 5, money: 31 },
                    { name: '祝', count: 3, money: 18 },
                    { name: '何', count: 4, money: 24 },
                    { name: '黄', count: 5, money: 30 },
                    { name: '宋', count: 4, money: 27 },
                    { name: '朱', count: 3, money: 17 },
                ],
            };
            saveDemoState(initial);
            return initial;
        }

        function saveDemoState(st) {
            try { sessionStorage.setItem(DEMO_KEY, JSON.stringify(st)); } catch (_) {}
        }

        function parseHHMM(str) {
            const m = /^(\d{1,2}):(\d{2})$/.exec(String(str || '').trim());
            if (!m) return null;
            const hh = Number(m[1]), mm = Number(m[2]);
            if (hh < 0 || hh > 23 || mm < 0 || mm > 59) return null;
            return hh * 60 + mm;
        }

        function computeScheduleState(settings) {
            const d = new Date();
            const curMins = d.getHours() * 60 + d.getMinutes();
            const windows = Array.isArray(settings.windows) && settings.windows.length
                ? settings.windows
                : [{ start: settings.openTime || '06:00', end: settings.closeTime || '10:30' }];

            let open = true;
            if (settings.enabled) {
                open = windows.some((w) => {
                    const s = parseHHMM(w.start);
                    const e = parseHHMM(w.end);
                    if (s === null || e === null) return true;
                    if (s === e) return true;
                    return s < e ? (curMins >= s && curMins < e) : (curMins >= s || curMins < e);
                });
            }

            const resetMins = parseHHMM(settings.resetTime || '04:00') ?? 240;
            const nextReset = new Date(d);
            nextReset.setHours(Math.floor(resetMins / 60), resetMins % 60, 0, 0);
            if (nextReset.getTime() <= d.getTime()) nextReset.setDate(nextReset.getDate() + 1);

            return {
                enabled: !!settings.enabled,
                open,
                windows,
                openTime: windows[0]?.start || '06:00',
                closeTime: windows[0]?.end || '23:59',
                message: settings.closedMessage || settings.message || '今天点单已结束',
                autoDailyReset: !!settings.autoDailyReset,
                keepHistory: settings.keepHistory !== false,
                resetTime: settings.resetTime || '04:00',
                nextResetAt: nextReset.getTime(),
            };
        }

        function jsonResponse(body, status = 200, extraHeaders = {}) {
            return new Response(JSON.stringify(body), {
                status,
                headers: {
                    'Content-Type': 'application/json; charset=utf-8',
                    ...extraHeaders,
                },
            });
        }

        function checkPwd(pwd, st) {
            return pwd === st.password || pwd === 'demo';
        }

        async function demoFetch(urlStr, options = {}) {
            await new Promise((r) => setTimeout(r, 70));
            const st = loadDemoState();
            const u = new URL(urlStr, window.location.origin);
            const path = u.pathname.replace(/^\/+/, '');
            const method = (options.method || 'GET').toUpperCase();
            const sched = computeScheduleState(st.settings);
            const schedHeader = { 'X-Rice-Schedule': encodeURIComponent(JSON.stringify(sched)) };

            if (!path) {
                if (method === 'GET') {
                    const pub = st.orders.map(({ name, food, price, time }) => ({ name, food, price, time }));
                    return jsonResponse(pub, 200, schedHeader);
                }
                const body = options.body ? JSON.parse(options.body) : {};
                if (method === 'POST') {
                    if (sched.enabled && !sched.open) {
                        return jsonResponse({ error: sched.message || '当前不在点单时间内' }, 403);
                    }
                    if (!body.name || !body.food) {
                        return jsonResponse({ error: '名字和餐品不能为空' }, 400);
                    }
                    if (st.orders.some((o) => o.name === body.name)) {
                        return jsonResponse({ error: `${body.name} 已经点过了` }, 409);
                    }
                    const item = MENU.find((m) => m.name === body.food);
                    st.orders.push({
                        name: body.name,
                        food: body.food,
                        price: item ? item.price : (Number(body.price) || 0),
                        time: Date.now(),
                        token: body.token || '',
                    });
                    saveDemoState(st);
                    return jsonResponse({ ok: true }, 200);
                }
                if (method === 'DELETE') {
                    if (body.name) {
                        const idx = st.orders.findIndex((o) => o.name === body.name);
                        if (idx < 0) return jsonResponse({ error: '未找到该订单' }, 404);
                        const isAdmin = body.adminPassword && checkPwd(body.adminPassword, st);
                        if (!isAdmin && body.adminPassword) {
                            return jsonResponse({ message: '管理员密码错误' }, 403);
                        }
                        if (!isAdmin && st.orders[idx].token && st.orders[idx].token !== body.token) {
                            return jsonResponse({ error: '只能撤销本机提交的订单' }, 403);
                        }
                        st.orders.splice(idx, 1);
                        saveDemoState(st);
                        return jsonResponse({ ok: true }, 200);
                    }
                    if (!checkPwd(body.adminPassword, st)) {
                        return jsonResponse({ message: '管理员密码错误' }, 403);
                    }
                    st.orders = [];
                    saveDemoState(st);
                    return jsonResponse({ ok: true }, 200);
                }
            }

            if (path === 'settings') {
                if (method === 'GET') {
                    const pwd = u.searchParams.get('adminPassword') || '';
                    if (!checkPwd(pwd, st)) return jsonResponse({ message: '管理员密码无效' }, 403);
                    return jsonResponse({ settings: st.settings, state: sched }, 200);
                }
                if (method === 'POST') {
                    const body = options.body ? JSON.parse(options.body) : {};
                    if (!checkPwd(body.adminPassword, st)) return jsonResponse({ message: '管理员密码无效' }, 403);
                    if (body.action === 'clearNow' || body.action === 'startNewDay') {
                        st.orders = [];
                        saveDemoState(st);
                        return jsonResponse({
                            message: body.action === 'startNewDay' ? '已开启新一天（演示沙盒）' : '已清空当前订单（演示沙盒）',
                        }, 200);
                    }
                    st.settings = {
                        ...st.settings,
                        enabled: !!body.scheduleEnabled,
                        scheduleEnabled: !!body.scheduleEnabled,
                        autoDailyReset: !!body.autoDailyReset,
                        keepHistory: body.keepHistory !== false,
                        windows: Array.isArray(body.windows) ? body.windows : st.settings.windows,
                        openTime: body.openTime || '06:00',
                        closeTime: body.closeTime || '23:59',
                        resetTime: body.resetTime || '04:00',
                        closedMessage: body.closedMessage || '今天点单已结束',
                        message: body.closedMessage || '今天点单已结束',
                    };
                    saveDemoState(st);
                    return jsonResponse({ message: '演示沙盒设置已保存' }, 200);
                }
            }

            if (path === 'stats' && method === 'GET') {
                const pwd = u.searchParams.get('adminPassword') || '';
                if (!checkPwd(pwd, st)) return jsonResponse({ message: '管理员密码无效' }, 403);
                const days = Number(u.searchParams.get('days')) || 7;
                const factor = days === 1 ? 0 : (days >= 30 ? 3 : 1);
                const byMember = new Map();
                if (factor > 0) {
                    st.historyBase.forEach((p) => {
                        byMember.set(p.name, { name: p.name, count: p.count * factor, money: p.money * factor });
                    });
                }
                st.orders.forEach((o) => {
                    const cur = byMember.get(o.name) || { name: o.name, count: 0, money: 0 };
                    cur.count += 1;
                    cur.money += Number(o.price) || 0;
                    byMember.set(o.name, cur);
                });
                const people = [...byMember.values()].filter((p) => p.count > 0).sort((a, b) => b.money - a.money);
                const totalCount = people.reduce((s, p) => s + p.count, 0);
                const totalMoney = people.reduce((s, p) => s + p.money, 0);
                return jsonResponse({ people, totalCount, totalMoney }, 200);
            }

            return jsonResponse({ error: 'Not found' }, 404);
        }

        window.RICE_DEMO = Object.freeze({
            enabled: true,
            fetch: demoFetch,
        });
    } else {
        window.RICE_DEMO = Object.freeze({ enabled: false });
    }
})();
