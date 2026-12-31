(() => {
'use strict';

/* =====================================================================
   205 点饭系统 · 核心逻辑
   ===================================================================== */

/* ---------- 1. 配置与常量 ---------- */
const SHARED = window.RICE_CONFIG || {};
const CONFIG = {
    API_URL: SHARED.API_URL || 'https://api.yukiom.us.ci/',
    REFRESH_INTERVAL: SHARED.REFRESH_INTERVAL || 15000,
    NAMES: SHARED.NAMES || ['周', '陈', '袁', '范', '祝', '何', '黄', '宋', '朱'],
};

const MENU = SHARED.MENU || [
    { name: '饭',     price: 6, icon: 'rice-plate',     kind: 'rice' },
    { name: '汤粉',   price: 5, icon: 'soup-noodle',    kind: 'soup' },
    { name: '炒饭',   price: 6, icon: 'fried-rice',     kind: 'rice' },
    { name: '炒粉',   price: 7, icon: 'fried-noodle',   kind: 'fry' },
    { name: '炒河粉', price: 6, icon: 'hofan',          kind: 'fry' },
    { name: '面',     price: 5, icon: 'noodle',         kind: 'soup' },
    { name: '面+蛋',  price: 6, icon: 'noodle',         kind: 'soup', extra: 'egg' },
    { name: '汤粉+蛋', price: 6, icon: 'soup-noodle',   kind: 'soup', extra: 'egg' },
    { name: '白饭',   price: 2, icon: 'rice',           kind: 'rice' },
    { name: '拌面',   price: 6, icon: 'mix-noodle',     kind: 'fry' },
    { name: '拌粉',   price: 6, icon: 'mix-vermicelli', kind: 'fry' },
    { name: '水饺',   price: 6, icon: 'dumpling',       kind: 'dumpling' },
    { name: '混沌',   price: 6, icon: 'wonton',         kind: 'soup' },
];

const KIND_TABS = [
    { id: 'all',      label: '全部' },
    { id: 'rice',     label: '米饭' },
    { id: 'soup',     label: '汤面' },
    { id: 'fry',      label: '炒拌' },
    { id: 'dumpling', label: '饺子' },
];

const CHAR_THEMES = {
    reimu:  {
        name: '博丽灵梦',
        seal: '博丽',
        avatar: '../img/reimu-avatar.webp',
        bg: '../img/reimu.webp',
        quotes: [
            '「赛钱箱空空如也呢…先点份热腾腾的饭吧？」',
            '「博丽大结界今日安稳运行中，想吃什么尽管选～」',
            '「茶点之外，再来碗热汤粉也很不错哦。」',
        ],
    },
    cirno:  {
        name: '琪露诺',
        seal: '氷精',
        avatar: '../img/cirno-avatar.webp',
        bg: '../img/cirno.webp',
        quotes: [
            '「本小姐可是最强的！点饭速度也要拿第一！」',
            '「冰凉凉的雾气配热炒饭，才叫究极平衡！」',
            '「选不出来的话就点抽签，⑨ 都会帮你选对！」',
        ],
    },
    marisa: {
        name: '雾雨魔理沙',
        seal: '魔理',
        avatar: '../img/marisa-avatar.webp',
        bg: '../img/marisa.webp',
        quotes: [
            '「星符已就绪！今天也来一发火力全开的点餐吧 DA☆ZE！」',
            '「干饭可是魔法使最重要的魔力补给环节啊～」',
            '「趁还没封盘赶紧下单，不然可就要吃空气咯！」',
        ],
    },
    yuyuko: {
        name: '西行寺幽幽子',
        seal: '幽冥',
        avatar: '../img/yuyuko-avatar.webp',
        bg: '../img/yuyuko.webp',
        quotes: [
            '「啊啦～不管是水饺还是炒河粉，我都好想全都要呀～」',
            '「夜樱飘落时节，最适合慢慢享用一顿热腾腾的美食了呢。」',
            '「花开花落间，再来一份加蛋热汤粉如何？」',
        ],
    },
};

/* ---------- 2. 工具函数 ---------- */
const $ = (id) => document.getElementById(id);
const pad = (n) => String(n).padStart(2, '0');
const hhmm = (d) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

const HTML_ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => HTML_ESC[c]);

function replay(el, cls) {
    el.classList.remove(cls);
    void el.offsetWidth;
    el.classList.add(cls);
}

function tap(ms = 8) {
    if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
    try { if (navigator.vibrate) navigator.vibrate(ms); } catch (_) { /* 静默跳过 */ }
}

const icon = (name, cls = '') =>
    `<svg class="ic ${cls}" aria-hidden="true"><use href="#i-${name}"/></svg>`;

const foodIcon = (item) =>
    `<svg class="ic ic-food" viewBox="0 0 48 48" aria-hidden="true"><use href="#f-${item.icon}"/>` +
    `${item.extra ? `<use href="#p-${item.extra}"/>` : ''}</svg>`;

const store = {
    get(k) { try { return localStorage.getItem(k); } catch (_) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (_) { /* 静默跳过 */ } },
    del(k) { try { localStorage.removeItem(k); } catch (_) { /* 静默跳过 */ } },
};

const me = {
    get name() { return store.get('myOrderName'); },
    set name(v) { if (v) store.set('myOrderName', v); else store.del('myOrderName'); },
};

function getDeviceToken() {
    let t = store.get('deviceToken');
    if (!t) {
        t = Math.random().toString(36).slice(2) + Date.now().toString(36);
        store.set('deviceToken', t);
    }
    return t;
}
const deviceToken = getDeviceToken();

/* ---------- 3. 状态 ---------- */
const state = {
    orders: [],
    prevOrders: [],
    schedule: null,
    selectedFoodIdx: null,
    selectedName: null,
    activeKind: 'all',
    submitting: false,
    firstLoad: true,
    polling: false,
    sig: { orders: null, names: null },
};

const menuItem = (name) => MENU.find((m) => m.name === name);
const isClosed = () => !!(state.schedule && state.schedule.enabled && !state.schedule.open);

function foodCounts() {
    const counts = new Map();
    state.orders.forEach((o) => counts.set(o.food, (counts.get(o.food) || 0) + 1));
    return counts;
}

const ordersSignature = (orders) =>
    orders.map((o) => `${o.name}|${o.food}|${o.price}`).sort().join(';');

function formatTime(ts) {
    return ts ? hhmm(new Date(ts)) : '未知';
}

/* ---------- 4. 网络接口 ---------- */
async function fetchWithTimeout(url, options = {}, ms = 10000) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), ms);
    try {
        return await fetch(url, { ...options, signal: controller.signal });
    } finally {
        clearTimeout(timer);
    }
}

async function fetchOrders() {
    try {
        const res = await fetchWithTimeout(CONFIG.API_URL);
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const orders = await res.json();

        let schedule = null;
        const raw = res.headers.get('X-Rice-Schedule');
        if (raw) {
            try { schedule = JSON.parse(decodeURIComponent(raw)); } catch (_) { /* 忽略损坏头部 */ }
        }
        return { orders, schedule };
    } catch (e) {
        console.error('Fetch error:', e);
        return null;
    }
}

async function sendOrder(method, body, fallbackMsg) {
    let res;
    try {
        res = await fetchWithTimeout(CONFIG.API_URL, {
            method,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
        });
    } catch (e) {
        if (e.name === 'AbortError') throw new Error('请求超时，请稍后重试');
        throw e;
    }
    if (res.ok) return;
    let msg = fallbackMsg;
    try { msg = (await res.json()).error || msg; } catch (_) { /* 忽略非 JSON 响应 */ }
    throw new Error(msg);
}

const submitOrderToServer = (data) => sendOrder('POST', data, '提交失败');
const deleteOrderFromServer = (name) => sendOrder('DELETE', { name, token: deviceToken }, '撤销失败');

/* ---------- 5. Toast 与确认弹窗 ---------- */
const TOAST_ICON = { ok: 'check-circle', error: 'alert', hint: 'bulb' };

function showToast(msg, type = 'ok') {
    const el = $('toast');
    el.innerHTML = `<span class="toast-icon" aria-hidden="true">${icon(TOAST_ICON[type] || TOAST_ICON.ok)}</span>`;
    const text = document.createElement('span');
    text.textContent = msg;
    el.append(text);
    el.classList.toggle('error', type === 'error');
    el.classList.toggle('hint', type === 'hint');
    el.classList.add('show');
    clearTimeout(showToast.timer);
    showToast.timer = setTimeout(() => el.classList.remove('show'), 2800);
}

const modal = { resolve: null, lastFocus: null };

function closeModal(result) {
    const el = $('modal');
    if (el.hidden) return;
    el.hidden = true;
    document.documentElement.style.removeProperty('overflow');
    if (modal.lastFocus && modal.lastFocus.focus) modal.lastFocus.focus();
    const resolve = modal.resolve;
    modal.resolve = null;
    if (resolve) resolve(result);
}

function askConfirm(descHtml, confirmText = '确认撤销') {
    $('modalDesc').innerHTML = descHtml;
    $('modalConfirm').textContent = confirmText;
    modal.lastFocus = document.activeElement;
    $('modal').hidden = false;
    document.documentElement.style.overflow = 'hidden';
    requestAnimationFrame(() => $('modalCancel').focus());
    return new Promise((resolve) => { modal.resolve = resolve; });
}

function initModal() {
    $('modalCancel').addEventListener('click', () => closeModal(false));
    $('modalConfirm').addEventListener('click', () => closeModal(true));
    $('modal').querySelector('.modal-backdrop').addEventListener('click', () => closeModal(false));
    document.addEventListener('keydown', (e) => {
        if ($('modal').hidden) return;
        if (e.key === 'Escape') return closeModal(false);
        if (e.key === 'Tab') {
            const btns = [$('modalCancel'), $('modalConfirm')];
            const at = btns.indexOf(document.activeElement);
            const next = at < 0 ? 0 : (at + (e.shiftKey ? -1 : 1) + btns.length) % btns.length;
            btns[next].focus();
            e.preventDefault();
        }
    });
}

/* ---------- 6. 菜单与分类筛选 ---------- */
function renderKindTabs() {
    const wrap = $('kindTabs');
    if (!wrap) return;
    const countByKind = new Map();
    MENU.forEach((m) => countByKind.set(m.kind, (countByKind.get(m.kind) || 0) + 1));

    wrap.innerHTML = KIND_TABS.map((t) => {
        const cnt = t.id === 'all' ? MENU.length : (countByKind.get(t.id) || 0);
        const selected = state.activeKind === t.id;
        return `<button type="button" class="kind-tab" role="tab" data-kind="${t.id}" aria-selected="${selected}">
            <span>${t.label}</span><span class="kind-tab-count">${cnt}</span>
        </button>`;
    }).join('');
}

function applyKindFilter() {
    $('kindTabs')?.querySelectorAll('.kind-tab').forEach((btn) => {
        btn.setAttribute('aria-selected', String(btn.dataset.kind === state.activeKind));
    });
    $('foodGrid').querySelectorAll('.food-item').forEach((el) => {
        const show = state.activeKind === 'all' || el.dataset.kind === state.activeKind;
        el.classList.toggle('is-filtered-out', !show);
    });
}

function setActiveKind(kind) {
    if (state.activeKind === kind) return;
    state.activeKind = kind;
    applyKindFilter();
    tap(6);
}

function renderFoodGrid() {
    const grid = $('foodGrid');
    if (!grid.children.length) {
        grid.innerHTML = MENU.map((m, i) => `
            <button type="button" class="food-item" data-idx="${i}" data-kind="${m.kind}" aria-pressed="false">
                <span class="food-count" aria-hidden="true"></span>
                <span class="food-check" aria-hidden="true">${icon('check')}</span>
                <span class="food-icon" aria-hidden="true">${foodIcon(m)}</span>
                <span class="food-name">${esc(m.name)}</span>
                <span class="food-price">¥${m.price}</span>
            </button>
        `).join('');
        applyKindFilter();
    }
    updateFoodCounts();
    syncFoodSelection();
}

function updateFoodCounts() {
    const counts = foodCounts();
    $('foodGrid').querySelectorAll('.food-item').forEach((el) => {
        const name = MENU[Number(el.dataset.idx)].name;
        const n = counts.get(name) || 0;
        const badge = el.querySelector('.food-count');
        const next = n > 0 ? `×${n}` : '';
        if (badge.textContent !== next) badge.textContent = next;
    });
}

function syncFoodSelection() {
    $('foodGrid').querySelectorAll('.food-item').forEach((el) => {
        const on = state.selectedFoodIdx === Number(el.dataset.idx);
        el.classList.toggle('active', on);
        el.setAttribute('aria-pressed', String(on));
    });
    updateOrderDock();
}

function selectFood(i) {
    if (me.name) return showToast('已经点过餐啦，想改请先撤销订单', 'hint');
    if (isClosed()) return showToast(state.schedule.message || '当前不在点单时间内', 'error');
    if (state.selectedFoodIdx === i) return;

    state.selectedFoodIdx = i;
    syncFoodSelection();
    tap(8);
}

function randomPickFood() {
    if (me.name) return showToast('已经点过餐啦，想改请先撤销订单', 'hint');
    if (isClosed()) return showToast(state.schedule.message || '当前不在点单时间内', 'error');

    const pool = MENU
        .map((m, i) => ({ m, i }))
        .filter(({ m }) => state.activeKind === 'all' || m.kind === state.activeKind)
        .map(({ i }) => i);

    if (!pool.length) return;
    let pick = pool[Math.floor(Math.random() * pool.length)];
    if (pool.length > 1 && pick === state.selectedFoodIdx) {
        pick = pool[(pool.indexOf(pick) + 1) % pool.length];
    }

    selectFood(pick);
    showToast(`抽中「${MENU[pick].name}」¥${MENU[pick].price}`, 'hint');

    if (!reducedMotion()) {
        replay($('randomBtn'), 'spin');
        const el = $('foodGrid').querySelector(`.food-item[data-idx="${pick}"]`);
        if (el) replay(el, 'rolled');
    }
    tap(12);
}

/* ---------- 7. 名字与操作底栏 ---------- */
function renderNameGrid() {
    const grid = $('nameGrid');
    const myName = me.name;
    const byName = new Map(state.orders.map((o) => [o.name, o]));

    const sig = CONFIG.NAMES.join('|') + '#' + state.orders.map((o) => o.name + o.food).sort().join(',') + '#' + myName;
    if (sig !== state.sig.names || !grid.children.length) {
        state.sig.names = sig;
        grid.innerHTML = CONFIG.NAMES.map((name) => {
            const info = byName.get(name);
            return `<button type="button" class="name-btn" data-name="${esc(name)}">
                <span class="nm">${esc(name)}</span>
                <span class="nf">${info ? esc(info.food) : ''}</span>
                ${icon('check', 'nb-check')}
            </button>`;
        }).join('');
    }

    grid.querySelectorAll('.name-btn').forEach((btn) => {
        const name = btn.dataset.name;
        const info = byName.get(name);
        const picked = state.selectedName === name;
        const isMine = myName === name;
        const taken = !!info && !isMine;

        btn.classList.toggle('active', picked || isMine);
        btn.classList.toggle('taken', taken);

        if (taken) {
            btn.removeAttribute('aria-pressed');
            btn.setAttribute('aria-disabled', 'true');
            btn.setAttribute('aria-label', `${name}，已点${info.food}，不可选择`);
            btn.title = `${name} 已点 ${info.food}`;
        } else {
            btn.removeAttribute('aria-disabled');
            btn.setAttribute('aria-pressed', String(picked || isMine));
            btn.setAttribute('aria-label', picked || isMine ? `${name}，已选择` : `选择 ${name}`);
            btn.removeAttribute('title');
        }
    });

    const orderedCount = CONFIG.NAMES.filter((n) => byName.has(n)).length;
    if ($('nameProgress')) {
        $('nameProgress').textContent = `已点 ${orderedCount}/${CONFIG.NAMES.length}`;
    }

    updateOrderDock();
}

function selectName(name) {
    if (me.name) return showToast('已经点过餐啦，想改请先撤销订单', 'hint');
    if (isClosed()) return showToast(state.schedule.message || '当前不在点单时间内', 'error');
    const taken = state.orders.find((o) => o.name === name);
    if (taken) return showToast(`${name} 已经点了 ${taken.food}，换一个名字吧`, 'hint');
    if (state.selectedName === name) return;
    state.selectedName = name;
    tap(8);
    renderNameGrid();
}

function setSubmit({ icon: name, text, danger = false, disabled = false, label = null, spin = false }) {
    const btn = $('submitBtn');
    btn.classList.toggle('danger', danger);
    btn.disabled = disabled;
    btn.innerHTML = `${icon(name, spin ? 'ic-spin' : '')}<span></span>`;
    btn.lastElementChild.textContent = text;
    if (label) btn.setAttribute('aria-label', label);
    else btn.removeAttribute('aria-label');
}

function updateOrderDock() {
    const myName = me.name;
    const dockLabel = $('dockLabel');
    const dockValue = $('dockValue');

    if (myName) {
        const myOrder = state.orders.find((o) => o.name === myName);
        if (dockLabel) dockLabel.textContent = '本机已下单';
        if (dockValue) {
            dockValue.innerHTML = myOrder
                ? `<span>${esc(myName)} · ${esc(myOrder.food)}</span><span class="dock-price">¥${myOrder.price || 0}</span>`
                : `<span>${esc(myName)}</span>`;
        }
        setSubmit({ icon: 'undo', text: `撤销订单（${myName}）`, danger: true, label: `撤销 ${myName} 的订单` });
        return;
    }

    if (isClosed()) {
        if (dockLabel) dockLabel.textContent = '点单状态';
        if (dockValue) dockValue.textContent = state.schedule.message || '当前不在点单时间内';
        setSubmit({ icon: 'moon', text: '暂未开放', disabled: true });
        return;
    }

    const food = state.selectedFoodIdx !== null ? MENU[state.selectedFoodIdx] : null;
    if (dockLabel) dockLabel.textContent = '当前选择';
    if (dockValue) {
        if (state.selectedName && food) {
            dockValue.innerHTML = `<span>${esc(state.selectedName)} · ${esc(food.name)}</span><span class="dock-price">¥${food.price}</span>`;
        } else if (state.selectedName) {
            dockValue.textContent = `${state.selectedName} · 请选择餐品`;
        } else if (food) {
            dockValue.innerHTML = `<span>请选择名字 · ${esc(food.name)}</span><span class="dock-price">¥${food.price}</span>`;
        } else {
            dockValue.textContent = '请选择名字与餐品';
        }
    }

    if (state.submitting) {
        setSubmit({ icon: 'loader', text: '提交中…', disabled: true, spin: true });
    } else {
        setSubmit({ icon: 'spark', text: '提交订单' });
    }
}

/* ---------- 8. 汇总与点单记录 ---------- */
function buildFoodSummary() {
    const map = new Map();
    const orderIdx = MENU.map((m) => m.name);
    const rank = (name) => {
        const i = orderIdx.indexOf(name);
        return i === -1 ? 999 : i;
    };

    let total = 0;
    let totalCount = 0;
    for (const o of state.orders) {
        if (!o || !o.food) continue;
        const m = menuItem(o.food) || null;
        const price = Number(o.price) || (m ? m.price : 0);
        total += price;
        totalCount += 1;

        const existing = map.get(o.food);
        if (existing) {
            existing.count += 1;
            existing.amount += price;
        } else {
            map.set(o.food, { name: o.food, count: 1, amount: price, menu: m });
        }
    }

    const rows = [...map.values()].sort((a, b) => rank(a.name) - rank(b.name));
    return { rows, total, totalCount };
}

function renderSummary() {
    const { rows, total, totalCount } = buildFoodSummary();
    const maxCount = Math.max(0, ...rows.map((r) => r.count));

    $('totalCount').textContent = `${totalCount} 份`;
    $('totalPrice').textContent = `¥${total}`;

    $('summaryList').innerHTML = rows.length
        ? rows.map(({ name, count, amount, menu: m }) => {
            const pct = totalCount ? Math.round((count * 100) / totalCount) : 0;
            return `<div class="summary-row">
                <span class="summary-icon"${m ? ` data-kind="${m.kind}"` : ''} aria-hidden="true">${m ? foodIcon(m) : icon('utensils')}</span>
                <div class="summary-main">
                    <span class="summary-name">${esc(name)}</span>
                    <span class="share-bar${count === maxCount ? ' lead' : ''}"><i style="width:${pct}%"></i></span>
                </div>
                <span class="count-badge">×${count}</span>
                <span class="sub-amount">¥${amount}</span>
            </div>`;
        }).join('')
        : `<div class="empty-state">
                <span class="empty-icon" aria-hidden="true">${icon('sofa')}</span>
                <p>还没有人点餐</p>
           </div>`;
}

function renderOrderList() {
    const list = $('orderDetailList');
    if ($('recordsCount')) {
        $('recordsCount').textContent = `${state.orders.length} 人`;
    }

    if (!state.orders.length) {
        list.innerHTML = `<div class="empty-state">
            <span class="empty-icon" aria-hidden="true">${icon('receipt')}</span>
            <p>暂无点单记录</p>
        </div>`;
        return;
    }

    const myName = me.name;
    list.innerHTML = [...state.orders]
        .sort((a, b) => (b.time || 0) - (a.time || 0))
        .map((o) => {
            const mine = myName === o.name;
            const initial = Array.from(String(o.name || '?'))[0] || '?';
            return `<div class="order-row${mine ? ' is-mine' : ''}" role="listitem">
                <span class="order-avatar" aria-hidden="true">${esc(initial)}</span>
                <div class="order-main">
                    <span class="order-name">
                        <span>${esc(o.name)}</span>
                        <span class="tag">${esc(o.food)}</span>
                        ${mine ? '<span class="me-chip">我</span>' : ''}
                    </span>
                    <span class="order-time">${icon('clock')}${formatTime(o.time)}</span>
                </div>
                <div class="order-right">
                    <span class="order-price">¥${o.price || 0}</span>
                    ${mine ? `<button class="btn-delete" type="button" data-name="${esc(o.name)}" title="撤销订单" aria-label="撤销 ${esc(o.name)} 的订单">${icon('x')}</button>` : ''}
                </div>
            </div>`;
        }).join('');
}

function refreshUI() {
    renderSummary();
    renderOrderList();
}

/* ---------- 9. 时段控制与同步状态 ---------- */
function updateSyncStatus(ok) {
    $('statusBar').dataset.state = ok ? 'ok' : 'error';
    $('syncText').textContent = ok ? `同步 ${hhmm(new Date())}` : '离线';
}

function untilText(ts) {
    const mins = Math.round(Math.max(0, ts - Date.now()) / 60000);
    if (mins < 1) return '马上';
    if (mins < 60) return `约 ${mins} 分钟后`;
    const h = Math.floor(mins / 60), m = mins % 60;
    return m ? `约 ${h} 小时 ${m} 分钟后` : `约 ${h} 小时后`;
}

function applySchedule(schedule) {
    if (!schedule) return;

    const prev = state.schedule;
    const changed = !prev || prev.open !== schedule.open
        || prev.openTime !== schedule.openTime || prev.closeTime !== schedule.closeTime;
    state.schedule = schedule;

    const banner = $('scheduleBanner');
    const grid = $('foodGrid');

    if (!schedule.enabled) {
        banner.hidden = true;
        grid.classList.remove('is-closed');
    } else {
        const open = !!schedule.open;
        banner.hidden = false;
        banner.classList.toggle('is-open', open);
        banner.classList.toggle('is-closed', !open);
        grid.classList.toggle('is-closed', !open);

        const range = `<b>${esc(schedule.openTime)} – ${esc(schedule.closeTime)}</b>`;
        const next = schedule.nextChangeAt ? ` · ${untilText(schedule.nextChangeAt)}${open ? '截止' : '开放'}` : '';
        banner.innerHTML = `<span class="sb-icon" aria-hidden="true">${icon(open ? 'clock' : 'moon')}</span>
            <div class="sb-text">
                <span class="sb-title">${open ? '点单开放中' : esc(schedule.message || '当前不在点单时间内')}</span>
                <span class="sb-sub">时段 ${range}${next}</span>
            </div>`;

        if (!open && state.selectedFoodIdx !== null) {
            state.selectedFoodIdx = null;
            syncFoodSelection();
        }
    }

    updateOrderDock();
    if (changed) tap(6);
}

/* ---------- 10. 核心流程 ---------- */
function checkDeviceLock() {
    const myName = me.name;
    if (myName && !state.orders.some((o) => o.name === myName)) {
        me.name = null;
        state.selectedFoodIdx = null;
        state.selectedName = null;
        syncFoodSelection();
        return true;
    }
    return false;
}

async function fetchData() {
    state.polling = true;
    try {
        const result = await fetchOrders();
        if (result === null) {
            updateSyncStatus(false);
            return;
        }

        applySchedule(result.schedule);
        state.orders = result.orders;
        const unlocked = checkDeviceLock();

        if (!me.name) {
            if (state.selectedName && state.orders.some((o) => o.name === state.selectedName)) {
                state.selectedName = null;
            }
            if (!state.selectedName && !isClosed()) {
                const last = store.get('lastUsedName');
                if (last && CONFIG.NAMES.includes(last) && !state.orders.some((o) => o.name === last)) {
                    state.selectedName = last;
                }
            }
        }

        const sig = ordersSignature(state.orders);
        if (sig !== state.sig.orders) {
            const prevNames = new Set(state.prevOrders.map((o) => o.name));
            state.sig.orders = sig;
            refreshUI();
            updateFoodCounts();
            if (!state.firstLoad) notifyNewOrders(prevNames, state.orders);
            state.prevOrders = [...state.orders];
        } else if (unlocked) {
            updateOrderDock();
        }

        renderNameGrid();
        updateSyncStatus(true);
        state.firstLoad = false;
    } finally {
        state.polling = false;
    }
}

function notifyNewOrders(prevNames, orders) {
    const fresh = orders.filter((o) => !prevNames.has(o.name) && o.name !== me.name);
    if (!fresh.length) return;
    showToast(fresh.length === 1
        ? `${fresh[0].name} 点了 ${fresh[0].food}`
        : `新增 ${fresh.length} 份订单：${fresh.map((o) => `${o.name}·${o.food}`).join('、')}`);
}

async function submitOrder() {
    if (state.submitting) return;
    if (isClosed()) return showToast(state.schedule.message || '当前不在点单时间内', 'error');
    if (me.name) return showToast('已经点过餐啦', 'error');

    const name = state.selectedName;
    if (!name) return showToast('请先选择你的名字', 'error');
    if (state.selectedFoodIdx === null) return showToast('请先选择餐品', 'error');

    const food = MENU[state.selectedFoodIdx];
    state.submitting = true;
    updateOrderDock();

    try {
        await submitOrderToServer({ name, food: food.name, price: food.price, time: Date.now(), token: deviceToken });
        showToast(`点餐成功：${name} · ${food.name}`);
        me.name = name;
        store.set('lastUsedName', name);
        await fetchData();
    } catch (e) {
        showToast(e.message || '提交失败', 'error');
    } finally {
        state.submitting = false;
        updateOrderDock();
    }
}

async function cancelPersonalOrder(name) {
    if (!name) return;
    const ok = await askConfirm(`确定撤销 <b>${esc(name)}</b> 的订单吗？<br>撤销后需要重新点餐。`);
    if (!ok) return;
    try {
        await deleteOrderFromServer(name);
        showToast(`已撤销 ${name} 的订单`);
        if (me.name === name) {
            me.name = null;
            state.selectedFoodIdx = null;
            state.selectedName = null;
            syncFoodSelection();
            renderNameGrid();
        }
        await fetchData();
    } catch (e) {
        showToast(e.message || '撤销失败', 'error');
    }
}

const handlePrimaryAction = () => (me.name ? cancelPersonalOrder(me.name) : submitOrder());

function copySummaryText() {
    if (!state.orders.length) return showToast('还没有点单数据', 'error');

    const { rows, total, totalCount } = buildFoodSummary();
    let text = `今日点饭汇总 (${hhmm(new Date())})\n═══════════════════\n`;
    rows.forEach(({ name, count, amount }) => {
        text += `${name} × ${count}份 = ¥${amount}\n`;
    });
    text += `───────────────────\n总金额: ¥${total}（共${totalCount}份）\n\n详细：\n`;
    [...state.orders].sort((a, b) => (b.time || 0) - (a.time || 0))
        .forEach((o) => { text += `  ${o.name} → ${o.food}\n`; });

    const fallback = () => {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.cssText = 'position:fixed;left:-9999px;';
        document.body.appendChild(ta);
        ta.select();
        try { document.execCommand('copy'); showToast('已复制汇总文本'); }
        catch (_) { showToast('复制失败', 'error'); }
        ta.remove();
    };

    if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(text).then(() => showToast('已复制汇总文本')).catch(fallback);
    } else {
        fallback();
    }
}

/* ---------- 11. 主题模式（浅色 / 深色 / 自动）与角色强调色 ---------- */
const THEME_MODES = ['light', 'dark', 'auto'];
const THEME_LABELS = {
    light: '当前浅色模式，点击切换到深色模式',
    dark:  '当前深色模式，点击切换到跟随系统',
    auto:  '当前跟随系统，点击切换到浅色模式',
};

function resolveThemeMode(mode) {
    if (mode === 'auto') {
        return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }
    return mode === 'dark' ? 'dark' : 'light';
}

function applyThemeMode(mode) {
    const nextMode = THEME_MODES.includes(mode) ? mode : 'light';
    const resolved = resolveThemeMode(nextMode);
    document.documentElement.dataset.themeMode = nextMode;
    document.documentElement.dataset.theme = resolved;
    document.documentElement.style.colorScheme = resolved;

    const meta = $('themeColorMeta');
    if (meta) meta.content = resolved === 'dark' ? '#0f1012' : '#f7f7f5';

    const btn = $('themeToggle');
    if (btn) {
        const tip = THEME_LABELS[nextMode] || THEME_LABELS.light;
        const iconName = nextMode === 'auto' ? 'auto' : (resolved === 'dark' ? 'moon' : 'sun');
        btn.dataset.mode = nextMode;
        btn.setAttribute('aria-pressed', String(resolved === 'dark'));
        btn.setAttribute('aria-label', tip);
        btn.title = tip;
        btn.innerHTML = icon(iconName);
    }
}

function runCircularRipple(e, applyFn) {
    if (!document.startViewTransition || reducedMotion()) {
        applyFn();
        return;
    }
    const x = e && typeof e.clientX === 'number' ? e.clientX : window.innerWidth / 2;
    const y = e && typeof e.clientY === 'number' ? e.clientY : 28;
    const maxR = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
    const t = document.startViewTransition(applyFn);
    t.ready.then(() => {
        document.documentElement.animate(
            { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${maxR}px at ${x}px ${y}px)`] },
            { duration: 480, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', pseudoElement: '::view-transition-new(root)' }
        );
    }).catch(() => {});
}

function initThemeMode() {
    const saved = store.get('riceThemeMode');
    applyThemeMode(THEME_MODES.includes(saved) ? saved : 'light');

    $('themeToggle')?.addEventListener('click', (e) => {
        const cur = document.documentElement.dataset.themeMode || 'light';
        const next = THEME_MODES[(THEME_MODES.indexOf(cur) + 1) % THEME_MODES.length];
        runCircularRipple(e, () => {
            applyThemeMode(next);
            store.set('riceThemeMode', next);
        });
        tap(6);
    });

    if (window.matchMedia) {
        window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
            if ((document.documentElement.dataset.themeMode || store.get('riceThemeMode')) === 'auto') {
                applyThemeMode('auto');
            }
        });
    }
}

let quoteIdx = 0;
function updateHeroChar(key) {
    const c = CHAR_THEMES[key] || CHAR_THEMES.reimu;
    if ($('heroCharAvatar')) $('heroCharAvatar').src = c.avatar;
    if ($('heroStripBg')) $('heroStripBg').src = c.bg;
    if ($('ambientCharBg')) $('ambientCharBg').src = c.bg;
    if ($('heroCharName')) $('heroCharName').textContent = `${c.name} · 今日值班`;
    if ($('heroCharSeal')) $('heroCharSeal').textContent = c.seal;
    if ($('heroQuoteText')) $('heroQuoteText').textContent = c.quotes[quoteIdx % c.quotes.length];
}

function applyCharTheme(id) {
    const key = CHAR_THEMES[id] ? id : 'reimu';
    document.documentElement.dataset.accent = key;
    document.querySelectorAll('#charSwitcher .char-dot').forEach((btn) => {
        btn.setAttribute('aria-pressed', String(btn.dataset.char === key));
    });
    updateHeroChar(key);
}

function initCharTheme() {
    const saved = store.get('charTheme');
    applyCharTheme(CHAR_THEMES[saved] ? saved : 'reimu');

    $('charSwitcher')?.addEventListener('click', (e) => {
        const btn = e.target.closest('.char-dot');
        if (!btn) return;
        const next = btn.dataset.char;
        if (!CHAR_THEMES[next] || next === document.documentElement.dataset.accent) return;
        quoteIdx = 0;
        runCircularRipple(e, () => {
            applyCharTheme(next);
            store.set('charTheme', next);
        });
        showToast(`已切换「${CHAR_THEMES[next].name}」主题色`, 'hint');
        tap(8);
    });

    $('heroQuoteBtn')?.addEventListener('click', () => {
        quoteIdx++;
        updateHeroChar(document.documentElement.dataset.accent || 'reimu');
        tap(6);
    });
    $('heroRandomProxy')?.addEventListener('click', randomPickFood);
}

/* ---------- 12. 年度跨年自动显隐定时器 + 初始化 ---------- */
function initSeasonalNewYear() {
    const MAX_MS = 2147483647;
    let timer = null;
    const arm = (ts, fn) => {
        clearTimeout(timer);
        const tick = () => {
            const d = ts - Date.now();
            if (d <= 0) fn(); else timer = setTimeout(tick, Math.min(d, MAX_MS));
        };
        tick();
    };
    const sync = () => {
        const now = new Date();
        const y = now.getFullYear(), m = now.getMonth(), d = now.getDate(), h = now.getHours();
        let preview = false;
        try { preview = new URLSearchParams(location.search).get('ny') === '1'; } catch (_) {}
        const isDec31 = (m === 11 && d === 31);
        const isJan1 = (m === 0 && d === 1 && h === 0);
        document.documentElement.classList.toggle('is-ny-season', preview || isDec31 || isJan1);
        const nextTs = isDec31
            ? new Date(y + 1, 0, 1, 0, 0, 0, 0).getTime()
            : (isJan1 ? new Date(y, 0, 1, 1, 0, 0, 0).getTime() : new Date(y, 11, 31, 0, 0, 0, 0).getTime());
        arm(nextTs, sync);
    };
    sync();
}

function init() {
    initSeasonalNewYear();
    initModal();
    initThemeMode();
    initCharTheme();
    renderKindTabs();
    renderFoodGrid();
    renderNameGrid();

    $('submitBtn').addEventListener('click', handlePrimaryAction);
    $('copyBtn').addEventListener('click', copySummaryText);
    $('randomBtn').addEventListener('click', randomPickFood);

    $('kindTabs')?.addEventListener('click', (e) => {
        const tab = e.target.closest('.kind-tab');
        if (tab) setActiveKind(tab.dataset.kind);
    });

    $('foodGrid').addEventListener('click', (e) => {
        const item = e.target.closest('.food-item');
        if (item) selectFood(Number(item.dataset.idx));
    });

    $('nameGrid').addEventListener('click', (e) => {
        const btn = e.target.closest('.name-btn');
        if (btn) selectName(btn.dataset.name);
    });

    $('orderDetailList').addEventListener('click', (e) => {
        const btn = e.target.closest('.btn-delete');
        if (btn) cancelPersonalOrder(btn.dataset.name);
    });

    document.addEventListener('visibilitychange', () => {
        if (!document.hidden) fetchData();
    });
    setInterval(() => {
        if (!document.hidden && !state.polling) fetchData();
    }, CONFIG.REFRESH_INTERVAL);

    fetchData();
}

document.addEventListener('DOMContentLoaded', init);
})();
