/* =========================================================
   Admin Console v3
   - 鉴权前置验证（避免密码错误时闪现控制台）+ 并发拉取数据
   - 全部危险操作接入自定义无障碍弹窗 GENSOKYO_MODAL
   - 共享双色矢量餐品图标 & 菜系分类筛选
   - 小计按真实订单金额累加，支持复制老板报单与寝室分餐单
   ========================================================= */

const SHARED_CONFIG = window.RICE_CONFIG || {};
const UTILS = window.RICE_UTILS || {};
const DEMO = window.RICE_DEMO || { enabled: false };

const CONFIG = Object.freeze({
    API_URL: SHARED_CONFIG.API_URL || 'https://api.yukiom.us.ci/',
    REFRESH_INTERVAL: SHARED_CONFIG.REFRESH_INTERVAL || 15000,
    NAMES: SHARED_CONFIG.NAMES || Object.freeze(['周', '陈', '袁', '范', '祝', '何', '黄', '宋', '朱']),
    KIND_TABS: SHARED_CONFIG.KIND_TABS || Object.freeze([
        { id: 'all',      label: '全部' },
        { id: 'rice',     label: '米饭' },
        { id: 'soup',     label: '汤面' },
        { id: 'fry',      label: '炒拌' },
        { id: 'dumpling', label: '饺子' }
    ]),
    MENU: Object.freeze((SHARED_CONFIG.MENU || []).map(item => ({
        ...item,
        emojiIcon: item.emoji || '🍽️'
    })))
});

const state = {
    orders: [],
    loading: false,
    loggingIn: false,
    initialized: false,
    refreshTimer: null,
    requestId: 0,
    schedule: null,      // 服务端当前的定时状态
    stats: null,         // 最近 N 天的统计
    manualFoodIdx: null, // 「帮点一下」里选中的餐品下标
    manualName: null,    // 「帮点一下」里选中的名字
    manualKind: 'all'    // 「帮点一下」当前筛选菜系
};

const $ = (id) => document.getElementById(id);

const storage = {
    getPassword() {
        try { return sessionStorage.getItem('adminPassword') || ''; } catch (_) { return ''; }
    },
    setPassword(value) {
        try { sessionStorage.setItem('adminPassword', value); } catch (_) {}
    },
    clearPassword() {
        try { sessionStorage.removeItem('adminPassword'); } catch (_) {}
    },
    getDeviceToken() {
        try {
            let token = localStorage.getItem('deviceToken');
            if (!token) {
                token = crypto?.randomUUID?.() ||
                    `${Math.random().toString(36).slice(2)}${Date.now()}`;
                localStorage.setItem('deviceToken', token);
            }
            return token;
        } catch (_) {
            return `tmp-${Date.now()}`;
        }
    }
};

const session = {
    get password() {
        return storage.getPassword();
    },
    login(password) {
        storage.setPassword(password);
    },
    logout() {
        storage.clearPassword();
        state.orders = [];
        stopAutoRefresh();
        renderAll();
    },
    isAuthenticated() {
        return Boolean(this.password);
    }
};

const deviceToken = storage.getDeviceToken();

/* -------------------- Utilities -------------------- */

function escapeHtml(value) {
    const div = document.createElement('div');
    div.textContent = value == null ? '' : String(value);
    return div.innerHTML;
}

function formatMoney(value) {
    const number = Number(value) || 0;
    return `¥${number.toFixed(0)}`;
}

function formatTime(timestamp) {
    if (!timestamp) return '-';

    const date = new Date(timestamp);
    if (Number.isNaN(date.getTime())) return '-';

    return date.toLocaleTimeString('zh-CN', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: false
    });
}

function formatDateTime(timestamp) {
    if (!timestamp) return '-';

    const date = new Date(timestamp);
    if (Number.isNaN(date.getTime())) return '-';

    return date.toLocaleString('zh-CN');
}

function normalizeOrders(data) {
    if (UTILS.normalizeOrders) return UTILS.normalizeOrders(data);
    if (!Array.isArray(data)) return [];

    return data
        .filter(Boolean)
        .map((order) => ({
            name: String(order.name ?? '').trim(),
            food: String(order.food ?? '').trim(),
            price: Number(order.price) || 0,
            time: Number(order.time) || 0
        }))
        .filter(order => order.name && order.food);
}

function getMenuItem(foodName) {
    return CONFIG.MENU.find(item => item.name === foodName) || null;
}

function adminIcon(name, cls = '') {
    return window.GENSOKYO_ICONS ? window.GENSOKYO_ICONS.svg(name, cls) : '';
}

function renderDishVisual(item, sizeCls = 'cell-food-icon') {
    if (item && UTILS.renderFoodIcon && item.icon) {
        return `<span class="${sizeCls}" data-kind="${escapeHtml(item.kind || 'rice')}" aria-hidden="true">${UTILS.renderFoodIcon(item)}</span>`;
    }
    return `<span class="${sizeCls}" aria-hidden="true">${adminIcon('rice-bowl')}</span>`;
}

function getOrderTotal(orders = state.orders) {
    return orders.reduce((total, order) => total + (Number(order.price) || 0), 0);
}

function getFoodSummary(orders = state.orders) {
    const map = new Map();

    for (const order of orders) {
        const price = Number(order.price) || 0;
        const existing = map.get(order.food);

        if (existing) {
            existing.count += 1;
            existing.subtotal += price;
            existing.people.push(order.name);
        } else {
            const menu = getMenuItem(order.food);
            map.set(order.food, {
                food: order.food,
                count: 1,
                price,
                subtotal: price,
                menu,
                people: [order.name]
            });
        }
    }

    // 顺序跟菜单走：老板看报单时按熟悉的顺序找，未在菜单里的旧菜品垫底
    const order = CONFIG.MENU.map(m => m.name);
    const menuIdx = (name) => {
        const i = order.indexOf(name);
        return i === -1 ? 999 : i;
    };
    return [...map.values()].sort((a, b) => menuIdx(a.food) - menuIdx(b.food));
}

function getOrderedNames() {
    return new Set(state.orders.map(order => order.name));
}

async function askAdminConfirm(opts) {
    if (window.GENSOKYO_MODAL && typeof window.GENSOKYO_MODAL.confirm === 'function') {
        return window.GENSOKYO_MODAL.confirm(opts);
    }
    return window.confirm(opts.text || opts.title || '确认继续？');
}

/* -------------------- Toast -------------------- */

let toastTimer = null;

function showToast(message, type = 'ok') {
    const toast = $('toast');
    if (!toast) return;

    const level = type === true ? 'error' : (!type ? 'ok' : type);
    const iconName = level === 'error' ? 'alert' : (level === 'hint' ? 'bulb' : 'check-circle');

    toast.innerHTML = `<span class="toast-ic" aria-hidden="true">${adminIcon(iconName)}</span><span>${escapeHtml(message)}</span>`;
    toast.classList.toggle('error', level === 'error');
    toast.classList.toggle('hint', level === 'hint');
    toast.classList.add('show');

    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
        toast.classList.remove('show');
    }, 3000);
}

/* -------------------- API Layer -------------------- */

async function apiRequest(path = '', options = {}) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);
    const { onResponse, ...fetchOptions } = options;

    try {
        const fetcher = (DEMO.enabled && typeof DEMO.fetch === 'function')
            ? DEMO.fetch
            : window.fetch.bind(window);

        const response = await fetcher(CONFIG.API_URL + path, {
            ...fetchOptions,
            signal: controller.signal,
            headers: {
                ...(fetchOptions.body ? { 'Content-Type': 'application/json' } : {}),
                ...(fetchOptions.headers || {})
            }
        });

        if (typeof onResponse === 'function') {
            onResponse(response);
        }

        const contentType = response.headers.get('content-type') || '';
        const data = contentType.includes('application/json')
            ? await response.json()
            : await response.text();

        if (!response.ok) {
            const error = new Error(
                typeof data === 'string'
                    ? data || `HTTP ${response.status}`
                    : (data?.message || data?.error || `HTTP ${response.status}`)
            );
            error.status = response.status;
            error.data = data;
            throw error;
        }

        return data;
    } finally {
        clearTimeout(timeout);
    }
}

const API = {
    async getOrders() {
        let scheduleFromHeader = null;
        const data = await apiRequest('', {
            onResponse(res) {
                const raw = res.headers.get('X-Rice-Schedule');
                if (!raw) return;
                try {
                    scheduleFromHeader = JSON.parse(decodeURIComponent(raw));
                } catch (_) { /* 头部损坏就忽略 */ }
            }
        });
        if (scheduleFromHeader) {
            state.schedule = { ...(state.schedule || {}), ...scheduleFromHeader };
            syncSchedulePill();
        }
        return normalizeOrders(data);
    },

    async createOrder({ name, food, price }) {
        return apiRequest('', {
            method: 'POST',
            body: JSON.stringify({
                name,
                food,
                price,
                time: Date.now(),
                token: deviceToken
            })
        });
    },

    async deleteOrder(name) {
        return apiRequest('', {
            method: 'DELETE',
            body: JSON.stringify({
                name,
                adminPassword: session.password
            })
        });
    },

    async clearOrders() {
        return apiRequest('', {
            method: 'DELETE',
            body: JSON.stringify({
                adminPassword: session.password
            })
        });
    },

    /* ---- 定时设置 ---- */

    async getSettings(overridePassword) {
        const pwd = encodeURIComponent(overridePassword ?? session.password);
        return apiRequest(`settings?adminPassword=${pwd}`);
    },

    async updateSettings(patch) {
        return apiRequest('settings', {
            method: 'POST',
            body: JSON.stringify({ action: 'update', adminPassword: session.password, ...patch })
        });
    },

    async clearNowSettings() {
        return apiRequest('settings', {
            method: 'POST',
            body: JSON.stringify({ action: 'clearNow', adminPassword: session.password })
        });
    },

    async startNewDay() {
        return apiRequest('settings', {
            method: 'POST',
            body: JSON.stringify({ action: 'startNewDay', adminPassword: session.password })
        });
    },

    /** 最近 N 天的统计（每人次数与花费） */
    async getStats(days = 7) {
        const pwd = encodeURIComponent(session.password);
        return apiRequest(`stats?days=${days}&adminPassword=${pwd}`);
    }
};

/* -------------------- State / Data -------------------- */

function updateSyncChip(ok = true) {
    const chip = $('adminSyncChip');
    if (!chip) return;
    if (DEMO.enabled) {
        chip.textContent = `演示沙盒 · ${formatTime(Date.now())}`;
        chip.dataset.state = 'demo';
        return;
    }
    chip.dataset.state = ok ? 'ok' : 'error';
    chip.textContent = ok ? `已同步 ${formatTime(Date.now())}` : '同步异常';
}

async function fetchData({ silent = false } = {}) {
    if (state.loading) return;

    const currentRequest = ++state.requestId;
    state.loading = true;
    $('adminRefreshBtn')?.classList.add('is-spinning');

    if (!silent) {
        setLoadingState(true);
    }

    try {
        const orders = await API.getOrders();

        if (currentRequest !== state.requestId) return;

        state.orders = orders;
        renderAll();
        updateSyncChip(true);
    } catch (error) {
        updateSyncChip(false);
        if (!silent) {
            showToast(
                error.name === 'AbortError'
                    ? '请求超时'
                    : '无法获取订单数据',
                true
            );
        }
        console.error('[Admin] fetchData:', error);
    } finally {
        if (currentRequest === state.requestId) {
            state.loading = false;
            setLoadingState(false);
            setTimeout(() => $('adminRefreshBtn')?.classList.remove('is-spinning'), 220);
        }
    }
}

async function manualRefreshAll() {
    await Promise.all([
        fetchData({ silent: false }),
        fetchSettings(),
        fetchStats()
    ]);
    showToast('数据已刷新', 'hint');
}

function setLoadingState(isLoading) {
    const button = $('manualSubmitBtn');
    if (!button) return;

    button.disabled = isLoading;
    button.textContent = isLoading ? '同步中…' : '添加';
}

function startAutoRefresh() {
    stopAutoRefresh();

    state.refreshTimer = setInterval(() => {
        if (session.isAuthenticated() && !document.hidden) {
            fetchData({ silent: true });
        }
    }, CONFIG.REFRESH_INTERVAL);
}

function stopAutoRefresh() {
    if (state.refreshTimer) {
        clearInterval(state.refreshTimer);
        state.refreshTimer = null;
    }
}

/* -------------------- 定时设置 -------------------- */

function readWindows() {
    return [...document.querySelectorAll('#windowList .window-row')].map(row => ({
        start: row.querySelector('[data-role="start"]').value,
        end: row.querySelector('[data-role="end"]').value
    }));
}

function renderWindowRow(win, index) {
    const row = document.createElement('div');
    row.className = 'window-row';
    row.innerHTML = `
        <span class="widx">${index + 1}</span>
        <input type="time" data-role="start" value="${escapeHtml(win.start || '06:00')}"
               aria-label="第 ${index + 1} 个时间段开始时间">
        <span class="wsep">–</span>
        <input type="time" data-role="end" value="${escapeHtml(win.end || '10:30')}"
               aria-label="第 ${index + 1} 个时间段结束时间">
        <button class="wdel" type="button" data-role="del"
                aria-label="删除第 ${index + 1} 个时间段">${adminIcon('close')}</button>`;
    return row;
}

function renderWindowList(windows) {
    const box = $('windowList');
    box.innerHTML = '';

    if (!windows.length) {
        box.innerHTML = '<div class="window-empty">还没有时间段，添加一个才能限制点单时间</div>';
        return;
    }
    windows.forEach((w, i) => box.appendChild(renderWindowRow(w, i)));
}

function addWindow() {
    const box = $('windowList');
    const empty = box.querySelector('.window-empty');
    if (empty) empty.remove();

    const n = box.querySelectorAll('.window-row').length;
    const defaults = [
        { start: '06:00', end: '09:00' },
        { start: '10:00', end: '11:00' },
        { start: '17:00', end: '18:00' }
    ];
    box.appendChild(renderWindowRow(defaults[n % defaults.length], n));
}

function renderSchedule() {
    const s = state.schedule;
    if (!s) return;

    $('scheduleEnabled').checked = !!s.enabled;
    $('autoDailyReset').checked = !!s.autoDailyReset;
    $('keepHistory').checked = s.keepHistory !== false;
    $('closedMessage').value = s.message || '';

    const windows = Array.isArray(s.windows) && s.windows.length
        ? s.windows
        : [{ start: s.openTime || '06:00', end: s.closeTime || '10:30' }];
    renderWindowList(windows);

    $('resetTime').value = s.resetTime || '06:00';
    const next = s.nextResetAt ? new Date(s.nextResetAt) : null;
    $('nextResetAt').textContent = !s.autoDailyReset
        ? '已关闭自动清空'
        : (next
            ? `${next.getMonth() + 1}/${next.getDate()} ${String(next.getHours()).padStart(2, '0')}:${String(next.getMinutes()).padStart(2, '0')}`
            : '—');

    $('resetTime').disabled = !s.autoDailyReset;

    syncSchedulePill();

    document.querySelectorAll('#windowList input, #addWindowBtn').forEach(el => {
        el.disabled = !s.enabled;
    });

    renderMissing();
}

function syncSchedulePill() {
    const s = state.schedule;
    const pill = $('scheduleStatus');
    if (!s || !pill) return;

    if (!s.enabled) {
        pill.textContent = '未启用时段限制';
        pill.className = 'status-pill';
    } else if (s.open) {
        pill.textContent = '开放中';
        pill.className = 'status-pill is-open';
    } else {
        pill.textContent = '已封盘';
        pill.className = 'status-pill is-closed';
    }
}

function applySettingsPayload(data) {
    if (!data) return;
    if (data.settings) {
        state.schedule = { ...data.settings, ...(data.state || {}) };
    } else {
        state.schedule = data.state || null;
    }
    renderSchedule();
}

async function fetchSettings() {
    try {
        const data = await API.getSettings();
        applySettingsPayload(data);
    } catch (error) {
        if (error?.status === 403 || error?.status === 401) {
            handleAuthError(error);
            return;
        }
        $('scheduleStatus').textContent = '读取失败';
        $('scheduleStatus').className = 'status-pill is-closed';
        console.error('[Admin] fetchSettings:', error);
    }
}

async function saveSchedule() {
    const btn = $('saveScheduleBtn');
    const windows = readWindows();

    if ($('scheduleEnabled').checked && !windows.length) {
        return showToast('启用时段限制时至少要有一个时间段', 'error');
    }
    const badIdx = windows.findIndex(w => !w.start || !w.end);
    if (badIdx >= 0) return showToast(`第 ${badIdx + 1} 个时间段没填完整`, 'error');

    btn.disabled = true;
    btn.textContent = '保存中…';

    try {
        const res = await API.updateSettings({
            scheduleEnabled: $('scheduleEnabled').checked,
            autoDailyReset: $('autoDailyReset').checked,
            keepHistory: $('keepHistory').checked,
            windows,
            openTime: windows[0] ? windows[0].start : '06:00',
            closeTime: windows[0] ? windows[0].end : '10:30',
            resetTime: $('resetTime').value,
            closedMessage: $('closedMessage').value
        });
        showToast(res.message || '设置已保存');
        await Promise.all([fetchSettings(), fetchStats()]);
    } catch (error) {
        if (!handleAuthError(error)) showToast(error.message || '保存失败', 'error');
    } finally {
        btn.disabled = false;
        btn.textContent = '保存设置';
    }
}

async function startNewDay() {
    const ok = await askAdminConfirm({
        title: '开启新一天',
        html: '清空当前订单并记为<b>「今天」</b>？<br>通常用于手动开启新一天的点单。',
        confirmText: '开启新一天',
        cancelText: '取消',
        icon: 'sunrise'
    });
    if (!ok) return;
    try {
        const res = await API.startNewDay();
        showToast(res.message || '已开始新一天');
        await Promise.all([fetchData(), fetchSettings(), fetchStats()]);
    } catch (error) {
        if (!handleAuthError(error)) showToast(error.message || '操作失败', 'error');
    }
}

async function clearOrdersNow() {
    const ok = await askAdminConfirm({
        title: '只清空当前订单',
        html: '仅清空当前订单列表，<b>不改变日期记录</b>。<br>确定继续吗？',
        confirmText: '确认清空',
        cancelText: '再想想',
        icon: 'trash',
        danger: true
    });
    if (!ok) return;
    try {
        const res = await API.clearNowSettings();
        showToast(res.message || '已清空订单');
        await Promise.all([fetchData(), fetchSettings(), fetchStats()]);
    } catch (error) {
        if (!handleAuthError(error)) showToast(error.message || '操作失败', 'error');
    }
}

/* -------------------- Render Layer -------------------- */

function renderStats() {
    const count = state.orders.length;
    const total = getOrderTotal();
    $('statCount').textContent = count;
    $('statMoney').textContent = formatMoney(total);
    const msgEl = $('adminCharMsg');
    if (msgEl) {
        msgEl.textContent = count
            ? `「今日已汇总 ${count} 份订单（共 ${formatMoney(total)}），辛苦管饭啦～」`
            : '「结界内暂无人点单，可以发催单提醒大家哦～」';
    }
}

function renderMerchantSummary() {
    const tbody = $('merchantList');
    const summary = getFoodSummary();

    if (!summary.length) {
        tbody.innerHTML = `
            <tr>
                <td colspan="3" style="text-align:center;color:var(--text-tertiary);">
                    暂无数据
                </td>
            </tr>`;
        return;
    }

    tbody.innerHTML = summary.map(item => `
        <tr>
            <td data-label="菜品">
                <span class="cell-food">${renderDishVisual(item.menu, 'cell-food-icon')}<span>${escapeHtml(item.food)}</span></span>
            </td>
            <td data-label="数量"><span class="count-badge">×${item.count}</span></td>
            <td data-label="小计" style="font-weight:800;color:var(--accent-pink-deep);">
                ${formatMoney(item.subtotal)}
            </td>
        </tr>
    `).join('') + `
        <tr>
            <td data-label="菜品" style="font-weight:800;">合计</td>
            <td data-label="数量" style="font-weight:800;">
                ×${summary.reduce((n, i) => n + i.count, 0)}
            </td>
            <td data-label="小计" class="num" style="font-weight:800;color:var(--accent-pink-deep);">
                ${formatMoney(summary.reduce((n, i) => n + i.subtotal, 0))}
            </td>
        </tr>`;
}

function renderDetailedList() {
    const list = $('detailedList');

    if (!state.orders.length) {
        list.innerHTML = `
            <div style="text-align:center;padding:20px;color:var(--text-tertiary);">
                暂无数据
            </div>`;
        return;
    }

    const sorted = [...state.orders].sort((a, b) => b.time - a.time);

    list.innerHTML = sorted.map(order => {
        const menu = getMenuItem(order.food);
        return `
        <div class="order-row">
            <div class="order-row-left">
                ${renderDishVisual(menu, 'cell-food-icon is-lg')}
                <div class="order-main">
                    <span class="order-name">
                        ${escapeHtml(order.name)}
                        <span class="tag">
                            ${escapeHtml(order.food)} (${formatMoney(order.price)})
                        </span>
                    </span>
                    <span class="order-time">
                        <svg width="11" height="11" viewBox="0 0 24 24"
                             fill="none" stroke="currentColor" stroke-width="2.5"
                             stroke-linecap="round" stroke-linejoin="round">
                            <circle cx="12" cy="12" r="10"></circle>
                            <polyline points="12 6 12 12 16 14"></polyline>
                        </svg>
                        ${formatTime(order.time)}
                    </span>
                </div>
            </div>

            <div class="order-right">
                <button class="btn-delete"
                        type="button"
                        data-action="delete-order"
                        data-name="${escapeHtml(order.name)}"
                        title="撤销 ${escapeHtml(order.name)} 的订单"
                        aria-label="撤销 ${escapeHtml(order.name)}">
                    <svg width="13" height="13" viewBox="0 0 24 24"
                         fill="none" stroke="currentColor" stroke-width="2.5"
                         stroke-linecap="round" stroke-linejoin="round">
                        <line x1="18" y1="6" x2="6" y2="18"></line>
                        <line x1="6" y1="6" x2="18" y2="18"></line>
                    </svg>
                </button>
            </div>
        </div>`;
    }).join('');
}

/* -------------------- 帮点一下：名字平铺 -------------------- */

function renderNameChips() {
    const grid = $('manualNameGrid');
    const ordered = getOrderedNames();
    const sig = CONFIG.NAMES.join('|') + '#' + [...ordered].sort().join(',');

    if (grid.dataset.sig !== sig || !grid.children.length) {
        grid.dataset.sig = sig;
        grid.innerHTML = '';
        CONFIG.NAMES.forEach(name => {
            const el = document.createElement('button');
            el.type = 'button';
            el.className = 'name-item';
            el.dataset.name = name;
            el.innerHTML = `<span class="ni-name">${escapeHtml(name)}</span>
                            <span class="ni-food"></span>`;
            grid.appendChild(el);
        });
    }

    syncNameChipState();
}

function syncNameChipState() {
    const ordered = new Map(state.orders.map(o => [o.name, o]));

    $('manualNameGrid').querySelectorAll('.name-item').forEach(el => {
        const name = el.dataset.name;
        const order = ordered.get(name);
        const on = state.manualName === name;
        const taken = !!order;

        el.classList.toggle('active', on && !taken);
        el.classList.toggle('taken', taken);
        el.disabled = taken;
        el.setAttribute('aria-pressed', (on && !taken) ? 'true' : 'false');
        el.setAttribute('aria-label', taken
            ? `${name}，已点${order.food}，不可选择`
            : (on ? `${name}，已选择` : `选择 ${name}`));

        const food = el.querySelector('.ni-food');
        const next = taken ? order.food : '';
        if (food && food.textContent !== next) food.textContent = next;
    });

    $('manualNamePicked').textContent = state.manualName ? `已选：${state.manualName}` : '';
}

function selectManualName(name) {
    state.manualName = (state.manualName === name) ? null : name;
    syncNameChipState();
}

/* -------------------- 帮点一下：菜系筛选 + 矢量餐品卡片 -------------------- */

const MANUAL_PREVIEW = 4;

function renderManualKindTabs() {
    const box = $('manualKindTabs');
    if (!box || box.children.length) return;
    const countByKind = new Map();
    CONFIG.MENU.forEach((m) => countByKind.set(m.kind, (countByKind.get(m.kind) || 0) + 1));
    box.innerHTML = CONFIG.KIND_TABS.map((t) => {
        const cnt = t.id === 'all' ? CONFIG.MENU.length : (countByKind.get(t.id) || 0);
        const selected = state.manualKind === t.id;
        return `<button type="button" class="admin-kind-tab" role="tab" data-kind="${escapeHtml(t.id)}" aria-selected="${selected}">
            <span>${escapeHtml(t.label)}</span><span class="akt-cnt">${cnt}</span>
        </button>`;
    }).join('');
}

function setManualKind(kind) {
    if (!kind || state.manualKind === kind) return;
    state.manualKind = kind;
    // 选了具体分类时自动展开网格，避免过滤后的项因折叠规则被隐藏
    if (kind !== 'all') {
        $('manualFoodGrid')?.classList.remove('is-collapsed');
    }
    $('manualKindTabs')?.querySelectorAll('.admin-kind-tab').forEach((btn) => {
        btn.setAttribute('aria-selected', String(btn.dataset.kind === state.manualKind));
    });
    applyDeckCollapsed();
}

function renderFoodCards() {
    const grid = $('manualFoodGrid');
    const sig = CONFIG.MENU.map(m => m.name).join('|');

    if (grid.dataset.sig !== sig || !grid.children.length) {
        grid.dataset.sig = sig;
        grid.innerHTML = '';
        CONFIG.MENU.forEach((item, i) => {
            const el = document.createElement('button');
            el.type = 'button';
            el.className = 'food-item';
            el.dataset.idx = String(i);
            el.dataset.kind = item.kind || 'rice';
            el.setAttribute('aria-pressed', 'false');
            const svgVisual = UTILS.renderFoodIcon ? UTILS.renderFoodIcon(item) : item.emojiIcon;
            el.innerHTML = `
                <span class="fi-count" aria-hidden="true"></span>
                <span class="fi-icon" data-kind="${escapeHtml(item.kind || 'rice')}" aria-hidden="true">${svgVisual}</span>
                <span class="fi-name">${escapeHtml(item.name)}</span>
                <span class="fi-price">${formatMoney(item.price)}</span>`;
            grid.appendChild(el);
        });
    }

    syncFoodCardState();
}

function syncFoodCardState() {
    const counts = new Map();
    state.orders.forEach(o => counts.set(o.food, (counts.get(o.food) || 0) + 1));

    $('manualFoodGrid').querySelectorAll('.food-item').forEach(el => {
        const item = CONFIG.MENU[Number(el.dataset.idx)];
        if (!item) return;

        const on = state.manualFoodIdx === Number(el.dataset.idx);
        el.classList.toggle('active', on);
        el.setAttribute('aria-pressed', on ? 'true' : 'false');

        const n = counts.get(item.name) || 0;
        const badge = el.querySelector('.fi-count');
        const next = n > 0 ? `×${n}` : '';
        if (badge && badge.textContent !== next) badge.textContent = next;
    });

    const picked = state.manualFoodIdx === null ? null : CONFIG.MENU[state.manualFoodIdx];
    $('manualPicked').textContent = picked ? `已选：${picked.name} (${formatMoney(picked.price)})` : '';
}

function applyDeckCollapsed() {
    const grid = $('manualFoodGrid');
    const collapsed = grid.classList.contains('is-collapsed') && state.manualKind === 'all';

    let visibleIdx = 0;
    grid.querySelectorAll('.food-item').forEach((el) => {
        const matchKind = state.manualKind === 'all' || el.dataset.kind === state.manualKind;
        el.classList.toggle('is-filtered-out', !matchKind);
        if (matchKind) {
            el.classList.toggle('is-hidden', collapsed && visibleIdx >= MANUAL_PREVIEW);
            visibleIdx++;
        } else {
            el.classList.remove('is-hidden');
        }
    });

    const btn = $('manualDeckToggle');
    btn.classList.toggle('is-expanded', !collapsed);
    btn.setAttribute('aria-expanded', String(!collapsed));
    $('manualDeckToggleText').textContent = collapsed
        ? `全部 ${CONFIG.MENU.length} 项`
        : '收起';
}

function toggleManualDeck() {
    const grid = $('manualFoodGrid');
    if (state.manualKind !== 'all') {
        state.manualKind = 'all';
        $('manualKindTabs')?.querySelectorAll('.admin-kind-tab').forEach((btn) => {
            btn.setAttribute('aria-selected', String(btn.dataset.kind === 'all'));
        });
        grid.classList.add('is-collapsed');
    } else {
        grid.classList.toggle('is-collapsed');
    }
    applyDeckCollapsed();
}

function selectManualFood(idx) {
    state.manualFoodIdx = (state.manualFoodIdx === idx) ? null : idx;
    syncFoodCardState();
}

function renderManualForm() {
    renderManualKindTabs();
    renderNameChips();
    renderFoodCards();
    applyDeckCollapsed();
}

function renderAll() {
    renderStats();
    renderMerchantSummary();
    renderDetailedList();
    renderManualForm();
    renderMissing();
}

/* -------------------- Theme -------------------- */

function applyTheme() {
    const key = (window.GENSOKYO_THEME && window.GENSOKYO_THEME.getAccent())
        || document.documentElement.dataset.accent
        || 'reimu';
    const char = (window.GENSOKYO_CHARS && window.GENSOKYO_CHARS[key])
        || (window.GENSOKYO_CHARS && window.GENSOKYO_CHARS.reimu);
    if (!char) return;
    if ($('loginAvatar')) $('loginAvatar').src = `../img/${char.avatar}`;
    if ($('adminAvatar')) $('adminAvatar').src = `../img/${char.avatar}`;
    if ($('adminSeal')) $('adminSeal').textContent = char.seal;
}

document.addEventListener('gensokyo:themechange', applyTheme);

/* -------------------- Auth -------------------- */

function renderAuth() {
    const authenticated = session.isAuthenticated();

    $('loginOverlay').style.display = authenticated ? 'none' : 'flex';
    $('adminDashboard').style.display = authenticated ? 'block' : 'none';
}

function shakeLoginCard() {
    const card = document.querySelector('.login-card');
    if (!card) return;
    card.classList.remove('is-shaking');
    void card.offsetWidth;
    card.classList.add('is-shaking');
}

async function doLogin(event) {
    if (event) event.preventDefault();
    if (state.loggingIn) return;

    const input = $('pwdInput');
    const loginBtn = $('loginBtn');
    const password = input.value.trim();

    if (!password) {
        showToast('请输入管理员密码', true);
        shakeLoginCard();
        input.focus();
        return;
    }

    state.loggingIn = true;
    if (loginBtn) {
        loginBtn.disabled = true;
        loginBtn.textContent = '验证结界口令中…';
    }

    try {
        // 前置验证：先用受保护的 /settings 接口校验口令，防止密码错误时闪现控制台界面
        let preloadedSettings = null;
        try {
            preloadedSettings = await API.getSettings(password);
        } catch (err) {
            if (err?.status === 401 || err?.status === 403) {
                showToast('管理员密码无效，请重试', true);
                shakeLoginCard();
                input.select();
                return;
            }
            // 若旧版后端尚未部署 /settings (404)，则允许继续并在后续操作中由后端校验
            if (err?.status && err.status !== 404) {
                showToast(err.name === 'AbortError' ? '连接超时，请稍后重试' : (err.message || '无法连接后端'), true);
                return;
            }
        }

        session.login(password);
        input.value = '';

        renderAuth();
        await initApplication();

        if (preloadedSettings) {
            applySettingsPayload(preloadedSettings);
            await Promise.all([fetchData(), fetchStats()]);
        } else {
            await Promise.all([fetchData(), fetchSettings(), fetchStats()]);
        }
    } finally {
        state.loggingIn = false;
        if (loginBtn) {
            loginBtn.disabled = false;
            loginBtn.textContent = '解开结界 · 进入控制台';
        }
    }
}

function logout() {
    session.logout();
    renderAuth();
    $('pwdInput').value = '';
    $('pwdInput')?.focus();
}

function handleAuthError(error) {
    if (error?.status === 401 || error?.status === 403) {
        logout();
        showToast('管理员密码无效或已失效，请重新登录', true);
        return true;
    }
    return false;
}

/* -------------------- 统计与缺勤名单 -------------------- */

async function fetchStats() {
    const days = Number($('statsDays').value) || 7;
    try {
        state.stats = await API.getStats(days);
        renderStatsTable();
    } catch (error) {
        if (error?.status === 403 || error?.status === 401) {
            handleAuthError(error);
            return;
        }
        $('statsList').innerHTML =
            '<tr><td colspan="3"><div class="empty-state"><p>无法获取统计</p></div></td></tr>';
        console.error('[Admin] fetchStats:', error);
    }
}

function renderStatsTable() {
    const body = $('statsList');
    const s = state.stats;

    if (!s || !s.people || !s.people.length) {
        body.innerHTML = `<tr><td colspan="3"><div class="empty-state">
            <span class="empty-icon" aria-hidden="true">${adminIcon('chart')}</span><p>这段时间还没有记录</p>
        </div></td></tr>`;
        return;
    }

    const rows = s.people.map(p => `
        <tr>
            <td data-label="成员">${escapeHtml(p.name)}</td>
            <td data-label="次数">×${p.count}</td>
            <td class="num" data-label="应付" style="color:var(--accent-pink);font-weight:800;">
                ${formatMoney(p.money)}
            </td>
        </tr>`).join('');

    const foot = `
        <tr>
            <td data-label="成员" style="font-weight:800;">合计</td>
            <td data-label="次数" style="font-weight:800;">×${s.totalCount}</td>
            <td class="num" data-label="应付" style="font-weight:800;color:var(--accent-pink);">
                ${formatMoney(s.totalMoney)}
            </td>
        </tr>`;

    body.innerHTML = rows + foot;
}

function getMissingNames() {
    const ordered = getOrderedNames();
    return CONFIG.NAMES.filter(n => !ordered.has(n));
}

function renderMissing() {
    const box = $('missingBox');
    const missing = getMissingNames();

    if (!missing.length) {
        box.innerHTML = `<div class="miss-none">${adminIcon('celebrate')}<span>所有人都点过了</span></div>`;
        return;
    }
    box.innerHTML = '<div class="miss-list">' +
        missing.map(n => `<span class="miss-chip">${escapeHtml(n)}</span>`).join('') +
        '</div>';
}

async function copyMissing() {
    const missing = getMissingNames();
    if (!missing.length) return showToast('所有人都点过了', 'hint');

    const text = `【205点饭】还没点饭的：${missing.join('、')}（共 ${missing.length} 人）`;
    await copyText(text, '已复制，发群里就行');
}

/* -------------------- Actions -------------------- */

async function submitManualOrder() {
    const name = state.manualName;
    const food = state.manualFoodIdx === null ? null : CONFIG.MENU[state.manualFoodIdx];

    if (!name) return showToast('请先选名字', true);
    if (!food) return showToast('请先点一个餐品', true);

    if (getOrderedNames().has(name)) {
        showToast(`${name} 已经点过了`, true);
        renderManualForm();
        return;
    }

    try {
        setLoadingState(true);

        await API.createOrder({
            name,
            food: food.name,
            price: food.price
        });

        state.manualName = null;
        state.manualFoodIdx = null;
        syncNameChipState();
        syncFoodCardState();

        showToast(`已添加 ${name} 的 ${food.name}`);
        await Promise.all([fetchData({ silent: true }), fetchStats()]);
    } catch (error) {
        console.error('[Admin] submitManualOrder:', error);

        if (!handleAuthError(error)) {
            showToast(error.message || '添加失败，请稍后重试', true);
        }
    } finally {
        setLoadingState(false);
    }
}

async function forceDeleteOrder(name) {
    if (!name) return;
    const target = state.orders.find((o) => o.name === name);
    const detail = target ? `（${escapeHtml(target.food)} · ${formatMoney(target.price)}）` : '';
    const ok = await askAdminConfirm({
        title: '撤销成员订单',
        html: `确定撤销 <b>${escapeHtml(name)}</b> 的订单${detail}吗？`,
        confirmText: '确认撤销',
        cancelText: '取消',
        icon: 'trash',
        danger: true
    });
    if (!ok) return;

    try {
        await API.deleteOrder(name);

        state.orders = state.orders.filter(order => order.name !== name);
        renderAll();

        showToast(`已撤销 ${name}`);
        await Promise.all([fetchData({ silent: true }), fetchStats()]);
    } catch (error) {
        console.error('[Admin] forceDeleteOrder:', error);

        if (!handleAuthError(error)) {
            showToast('撤销失败，请稍后重试', true);
        }
    }
}

async function forceClearAll() {
    if (!state.orders.length) {
        showToast('当前没有订单', true);
        return;
    }

    const ok = await askAdminConfirm({
        title: '清空所有数据',
        html: `确认清空当前全部 <b>${state.orders.length} 份</b>订单吗？<br>此操作不可恢复。`,
        confirmText: '确认全部清空',
        cancelText: '取消',
        icon: 'trash',
        danger: true
    });
    if (!ok) return;

    try {
        await API.clearOrders();

        state.orders = [];
        renderAll();

        showToast('已清空全部数据');
        await Promise.all([fetchData({ silent: true }), fetchStats()]);
    } catch (error) {
        console.error('[Admin] forceClearAll:', error);

        if (!handleAuthError(error)) {
            showToast('清空失败，请稍后重试', true);
        }
    }
}

/* -------------------- Export / Clipboard -------------------- */

function buildMerchantText() {
    const summary = getFoodSummary();

    if (!summary.length) return '';

    const count = state.orders.length;
    const total = getOrderTotal();

    const lines = summary.map(item =>
        `${item.food} × ${item.count}份`
    );

    return [
        '老板，今日单：',
        '',
        ...lines,
        '',
        `共计: ${count}份，总价: ${formatMoney(total)}`
    ].join('\n');
}

function buildDistributionText() {
    const summary = getFoodSummary();
    if (!summary.length) return '';

    const lines = summary.map((item) =>
        `• ${item.food}（×${item.count}）：${item.people.join('、')}`
    );
    return [
        `【205分餐单】到餐分餐明细（共 ${state.orders.length} 份 / ${formatMoney(getOrderTotal())}）`,
        ...lines
    ].join('\n');
}

async function copyText(text, successMsg = '复制成功') {
    if (!text) {
        showToast('暂无数据', true);
        return false;
    }

    try {
        if (navigator.clipboard && window.isSecureContext) {
            await navigator.clipboard.writeText(text);
        } else {
            const textarea = document.createElement('textarea');
            textarea.value = text;
            textarea.style.cssText = 'position:fixed;left:-9999px;';
            document.body.appendChild(textarea);
            textarea.select();

            const success = document.execCommand('copy');
            textarea.remove();

            if (!success) throw new Error('clipboard fallback failed');
        }

        showToast(successMsg);
        return true;
    } catch (error) {
        console.error('[Admin] copy:', error);
        showToast('复制失败，请手动复制', true);
        return false;
    }
}

function copyMerchantOrder() {
    copyText(buildMerchantText(), '已复制老板报单');
}

function copyDistributionOrder() {
    copyText(buildDistributionText(), '已复制寝室分餐单');
}

function csvCell(value) {
    return `"${String(value ?? '').replace(/"/g, '""')}"`;
}

function exportCSV() {
    if (!state.orders.length) {
        showToast('暂无数据', true);
        return;
    }

    const rows = [
        ['姓名', '餐品', '价格', '下单时间'],
        ...[...state.orders]
            .sort((a, b) => b.time - a.time)
            .map(order => [
                order.name,
                order.food,
                `¥${order.price}`,
                formatDateTime(order.time)
            ])
    ];

    const csv = '\uFEFF' + rows
        .map(row => row.map(csvCell).join(','))
        .join('\r\n');

    const blob = new Blob([csv], {
        type: 'text/csv;charset=utf-8;'
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');

    link.href = url;
    link.download =
        `点餐明细_${new Date().getMonth() + 1}月${new Date().getDate()}日.csv`;

    document.body.appendChild(link);
    link.click();
    link.remove();

    setTimeout(() => URL.revokeObjectURL(url), 1000);

    showToast('CSV 导出成功');
}

/* -------------------- Events -------------------- */

function bindLoginEvents() {
    $('loginForm')?.addEventListener('submit', doLogin);
    $('pwdToggleBtn')?.addEventListener('click', () => {
        const input = $('pwdInput');
        if (!input) return;
        const show = input.type === 'password';
        input.type = show ? 'text' : 'password';
        const btn = $('pwdToggleBtn');
        btn.setAttribute('aria-pressed', String(show));
        btn.title = show ? '隐藏密码' : '显示密码';
        btn.innerHTML = adminIcon(show ? 'eye-off' : 'eye');
        input.focus();
    });
    if (DEMO.enabled && $('demoLoginHint')) {
        $('demoLoginHint').hidden = false;
    }
}

function bindEvents() {
    $('detailedList').addEventListener('click', (event) => {
        const button = event.target.closest('[data-action="delete-order"]');
        if (!button) return;

        forceDeleteOrder(button.dataset.name);
    });

    $('adminRefreshBtn')?.addEventListener('click', manualRefreshAll);

    document.addEventListener('visibilitychange', () => {
        if (!document.hidden && session.isAuthenticated()) {
            fetchData({ silent: true });
        }
    });

    window.addEventListener('online', () => {
        if (session.isAuthenticated()) {
            showToast('网络已恢复，正在同步');
            fetchData({ silent: true });
        }
    });

    window.addEventListener('offline', () => {
        updateSyncChip(false);
        showToast('网络连接已断开', true);
    });

    $('saveScheduleBtn').addEventListener('click', saveSchedule);
    $('startNewDayBtn').addEventListener('click', startNewDay);
    $('clearNowBtn').addEventListener('click', clearOrdersNow);
    $('addWindowBtn').addEventListener('click', addWindow);

    $('manualKindTabs')?.addEventListener('click', (e) => {
        const tab = e.target.closest('.admin-kind-tab');
        if (tab) setManualKind(tab.dataset.kind);
    });

    $('manualNameGrid').addEventListener('click', (e) => {
        const chip = e.target.closest('.name-item');
        if (chip && !chip.disabled) selectManualName(chip.dataset.name);
    });

    $('manualFoodGrid').addEventListener('click', (e) => {
        const card = e.target.closest('.food-item');
        if (card) selectManualFood(Number(card.dataset.idx));
    });

    $('manualDeckToggle').addEventListener('click', toggleManualDeck);
    $('manualSubmitBtn').addEventListener('click', submitManualOrder);

    $('windowList').addEventListener('click', (e) => {
        const del = e.target.closest('[data-role="del"]');
        if (!del) return;
        del.closest('.window-row').remove();
        if (!document.querySelector('#windowList .window-row')) {
            $('windowList').innerHTML =
                '<div class="window-empty">还没有时间段，添加一个才能限制点单时间</div>';
        }
        document.querySelectorAll('#windowList .window-row').forEach((row, i) => {
            row.querySelector('.widx').textContent = String(i + 1);
        });
    });

    $('statsDays').addEventListener('change', fetchStats);
    $('copyMissingBtn').addEventListener('click', copyMissing);

    $('scheduleEnabled').addEventListener('change', (e) => {
        document.querySelectorAll('#windowList input, #addWindowBtn').forEach(el => {
            el.disabled = !e.target.checked;
        });
    });
    $('autoDailyReset').addEventListener('change', (e) => {
        $('resetTime').disabled = !e.target.checked;
        if (!e.target.checked) $('nextResetAt').textContent = '已关闭自动清空';
    });
}

/* -------------------- Boot -------------------- */

async function initApplication() {
    if (state.initialized) {
        startAutoRefresh();
        return;
    }

    state.initialized = true;
    bindEvents();
    renderAll();
    startAutoRefresh();
}

async function boot() {
    applyTheme();
    bindLoginEvents();
    renderAuth();

    if (!session.isAuthenticated()) {
        $('pwdInput')?.focus();
        return;
    }

    await initApplication();
    await Promise.all([
        fetchData(),
        fetchSettings(),
        fetchStats()
    ]);
}

boot();
