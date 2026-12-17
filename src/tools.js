(() => {
    'use strict';

    const $ = (id) => document.getElementById(id);
    const ESC_MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
    const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ESC_MAP[c]);

    /* =====================================================================
       0. 通用 Toast / 剪贴板 / 草稿持久化 / 置顶导轨 / Ctrl+K / 快捷键
       ===================================================================== */
    let toastTimer = null;
    function showToast(msg) {
        const el = $('toolsToast');
        if (!el) return;
        el.textContent = msg;
        el.classList.add('is-show');
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => el.classList.remove('is-show'), 1900);
    }

    async function copyText(text, triggerBtn = null) {
        if (text === undefined || text === null) return;
        const raw = String(text);
        try {
            if (navigator.clipboard && window.isSecureContext) {
                await navigator.clipboard.writeText(raw);
            } else {
                const ta = document.createElement('textarea');
                ta.value = raw;
                ta.style.cssText = 'position:fixed;left:-9999px;top:0;';
                document.body.appendChild(ta);
                ta.select();
                document.execCommand('copy');
                ta.remove();
            }
            showToast('已复制到剪贴板');
            if (triggerBtn) {
                triggerBtn.classList.add('is-copied');
                const span = triggerBtn.querySelector('span:last-child');
                if (span) {
                    const old = span.textContent;
                    span.textContent = '已复制';
                    setTimeout(() => {
                        triggerBtn.classList.remove('is-copied');
                        if (old) span.textContent = old;
                    }, 1400);
                } else {
                    const old = triggerBtn.textContent;
                    triggerBtn.textContent = '已复制';
                    setTimeout(() => {
                        triggerBtn.classList.remove('is-copied');
                        if (old) triggerBtn.textContent = old;
                    }, 1400);
                }
            }
        } catch (_) {
            showToast('复制失败，请手动选中复制');
        }
    }

    // 本地草稿自动保存（防抖 + 单字段体积保护）
    const DRAFT_KEY = 'kappa_drafts_v1';
    const PINNED_KEY = 'kappa_pinned_tools';
    const RECENT_KEY = 'kappa_recent_tools';
    const WIDE_KEY = 'kappa_wide_mode';
    const LAST_TOOL_KEY = 'kappa_last_tool';
    const MAX_DRAFT_FIELD_LEN = 120000;

    let draftCache = {};
    try {
        const raw = localStorage.getItem(DRAFT_KEY);
        if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed && typeof parsed === 'object') draftCache = parsed;
        }
    } catch (_) {
        draftCache = {};
    }

    let draftSaveTimer = null;
    let savePulseTimer = null;
    function getDraft(key, fallback) {
        return Object.prototype.hasOwnProperty.call(draftCache, key) ? draftCache[key] : fallback;
    }
    function setDraft(key, value) {
        if (typeof value === 'string' && value.length > MAX_DRAFT_FIELD_LEN) return;
        draftCache[key] = value;
        const statusEl = $('wbSaveStatus');
        if (statusEl) {
            statusEl.classList.add('is-saving');
            clearTimeout(savePulseTimer);
            savePulseTimer = setTimeout(() => statusEl.classList.remove('is-saving'), 450);
        }
        clearTimeout(draftSaveTimer);
        draftSaveTimer = setTimeout(() => {
            try {
                localStorage.setItem(DRAFT_KEY, JSON.stringify(draftCache));
            } catch (_) {}
        }, 280);
    }

    function readJsonList(key) {
        try {
            const parsed = JSON.parse(localStorage.getItem(key) || '[]');
            return Array.isArray(parsed) ? parsed : [];
        } catch (_) {
            return [];
        }
    }

    const TOOLS_META = [
        { id: 'json', name: 'JSON 工具', desc: '高亮、树形视图、JSONPath、生成 Kotlin & TS', icon: 'braces', keywords: 'json kotlin data class serializable jackson typescript format minify tree jsonpath 格式化 压缩 树形 查询' },
        { id: 'codec', name: '编解码 & JWT', desc: 'JWT 解析与 HS256 验签、Base64、URL Query、Unicode / HTML', icon: 'key', keywords: 'jwt token hs256 verify sign base64 url query encode decode unicode html 编码 解码 转义 验签' },
        { id: 'crypto', name: '哈希 MD5 / SHA', desc: 'MD5、SHA-1/256/384/512、HMAC、摘要比对、文件校验、UUID', icon: 'hash', keywords: 'md5 hash sha1 sha256 sha512 hmac uuid ulid password token random crypto compare 哈希 摘要 校验 比对' },
        { id: 'time', name: '时间戳 & Cron', desc: '多时区 Unix 互转、Spring 6位 / Linux 5位 Cron 拆解推演', icon: 'clock', keywords: 'time timestamp unix cron spring scheduled date iso timezone 时间戳 日期 时区 定时任务' },
        { id: 'base', name: '进制转换', desc: '2/8/10/16 与自定义进制互转、交互式位翻转、存储单位', icon: 'binary', keywords: 'base radix hex bin oct dec binary bit toggle 进制 转换 二进制 十六进制 八进制 补码 位翻转 kb mb gb tb 存储' },
        { id: 'http', name: 'HTTP 状态码', desc: 'RFC 标准与 Nginx/CF 状态码速查、排查建议、HttpStatus', icon: 'globe', keywords: 'http status code 200 301 302 304 400 401 403 404 405 409 413 418 422 429 499 500 502 503 504 状态码 接口 报错' },
        { id: 'text', name: '文本处理', desc: '字数统计、命名转换、去重排序、SQL IN / JSON 数组', icon: 'text', keywords: 'text word count camel snake pascal kebab upper lower dedupe sort sql array 文本 字数 大小写 命名 去重 排序 全角 半角' },
        { id: 'diff', name: '文本对比', desc: '并排 / 统一 Diff、行内字符级高亮、仅看差异与 Patch 复制', icon: 'diff', keywords: 'diff compare split unified inline 对比 比较 差异 文本比对 并排 patch' },
        { id: 'regex', name: '正则测试', desc: '实时高亮匹配、捕获分组、提取全部、替换预览与预设', icon: 'regex', keywords: 'regex regexp 正则 匹配 替换 分组 kotlin semver' },
        { id: 'color', name: '颜色 & 配色', desc: 'HEX/RGB/HSL/OKLCH/Compose、自定义对比度、终端主题', icon: 'palette', keywords: 'color hex rgb hsl oklch compose ansi wcag terminal rice kitty alacritty catppuccin tokyo 颜色 配色 对比度' },
    ];

    const QUICK_ACTIONS = [
        { id: 'codec:base64', tool: 'codec', sub: 'base64', name: 'Base64 编解码', desc: '跳转到 编解码 → Base64', icon: 'key', keywords: 'base64 urlsafe dataurl' },
        { id: 'codec:url', tool: 'codec', sub: 'url', name: 'URL / Query 参数解析', desc: '跳转到 编解码 → URL / Query', icon: 'key', keywords: 'url query encodeuricomponent params' },
        { id: 'codec:unicode', tool: 'codec', sub: 'unicode', name: 'Unicode / HTML 实体转义', desc: '跳转到 编解码 → Unicode / HTML', icon: 'key', keywords: 'unicode html entity 转义' },
        { id: 'json:tree', tool: 'json', sub: 'tree', name: 'JSON 树形视图 & JSONPath', desc: '跳转到 JSON 工具 → 树形视图', icon: 'tree', keywords: 'json tree jsonpath 树形 折叠' },
        { id: 'diff:split', tool: 'diff', sub: 'split', name: '并排文本对比 (Side-by-Side)', desc: '跳转到 文本对比 → 并排视图', icon: 'columns', keywords: 'diff split side by side 并排 对比' },
    ];

    const toolResetters = [];
    const primaryOutputGetters = {};
    let jumpToHttpSearch = null;
    let jumpToSubMode = {};

    let pinnedTools = readJsonList(PINNED_KEY).filter((id) => TOOLS_META.some((t) => t.id === id));
    let recentTools = readJsonList(RECENT_KEY).filter((id) => TOOLS_META.some((t) => t.id === id));

    function syncPinnedRail() {
        const list = $('toolTabList');
        const pinnedGroup = $('railPinnedGroup');
        const pinnedSlot = $('railPinnedSlot');
        if (!list || !pinnedGroup || !pinnedSlot) return;

        const pinSet = new Set(pinnedTools);
        const rows = [...list.querySelectorAll('.wb-nav-row')];

        // 先将所有行按置顶与原始分组归位
        const unpinnedByGroup = { common: [], text: [], design: [] };
        rows.forEach((row) => {
            const id = row.dataset.toolRow;
            const pinBtn = row.querySelector('.wb-pin-btn');
            const isPinned = pinSet.has(id);
            if (pinBtn) {
                pinBtn.classList.toggle('is-pinned', isPinned);
                pinBtn.setAttribute('aria-pressed', String(isPinned));
                pinBtn.title = isPinned ? '取消置顶' : '置顶到顶部';
            }
            if (!isPinned) {
                const g = row.dataset.group || 'common';
                if (!unpinnedByGroup[g]) unpinnedByGroup[g] = [];
                unpinnedByGroup[g].push(row);
            }
        });

        // 放置置顶行（按用户置顶顺序）
        pinnedTools.forEach((id) => {
            const row = rows.find((r) => r.dataset.toolRow === id);
            if (row) pinnedSlot.appendChild(row);
        });
        const hasPinned = pinnedTools.length > 0;
        pinnedGroup.hidden = !hasPinned;
        pinnedSlot.hidden = !hasPinned;

        // 放置未置顶行并按 data-order 保持稳定顺序
        Object.entries(unpinnedByGroup).forEach(([group, groupRows]) => {
            const heading = list.querySelector(`[data-group-heading="${group}"]`);
            if (!heading) return;
            groupRows.sort((a, b) => Number(a.dataset.order) - Number(b.dataset.order));
            heading.hidden = groupRows.length === 0;
            let anchor = heading;
            groupRows.forEach((row) => {
                anchor.after(row);
                anchor = row;
            });
        });
    }

    function togglePinTool(toolId) {
        if (!TOOLS_META.some((t) => t.id === toolId)) return;
        const idx = pinnedTools.indexOf(toolId);
        if (idx >= 0) {
            pinnedTools.splice(idx, 1);
            showToast('已取消置顶');
        } else {
            pinnedTools.push(toolId);
            showToast('已置顶到侧栏顶部');
        }
        try { localStorage.setItem(PINNED_KEY, JSON.stringify(pinnedTools)); } catch (_) {}
        syncPinnedRail();
    }

    let activeTool = 'json';
    function switchTool(toolId, updateHash = true) {
        if (!TOOLS_META.some((t) => t.id === toolId)) toolId = 'json';
        activeTool = toolId;

        document.querySelectorAll('#toolTabList .wb-nav-item').forEach((btn) => {
            const on = btn.dataset.tool === toolId;
            btn.classList.toggle('is-active', on);
            btn.setAttribute('aria-selected', String(on));
            if (on && window.innerWidth <= 1020) {
                btn.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
            }
        });
        document.querySelectorAll('.wb-panel').forEach((panel) => {
            panel.classList.toggle('is-active', panel.id === `panel-${toolId}`);
        });

        recentTools = [toolId, ...recentTools.filter((x) => x !== toolId)].slice(0, 6);
        try {
            localStorage.setItem(RECENT_KEY, JSON.stringify(recentTools));
            localStorage.setItem(LAST_TOOL_KEY, toolId);
        } catch (_) {}

        if (updateHash && window.history && window.history.replaceState) {
            window.history.replaceState(null, '', `#${toolId}`);
        }
    }

    function initWorkbenchChrome() {
        // 宽屏工作区切换
        const shell = $('wbShell');
        const wideBtn = $('wbWideToggleBtn');
        function setWide(on, save = true) {
            shell?.classList.toggle('is-wide', on);
            wideBtn?.classList.toggle('is-active', on);
            wideBtn?.setAttribute('aria-pressed', String(on));
            if (save) {
                try { localStorage.setItem(WIDE_KEY, on ? '1' : '0'); } catch (_) {}
            }
        }
        try {
            if (localStorage.getItem(WIDE_KEY) === '1') setWide(true, false);
        } catch (_) {}
        wideBtn?.addEventListener('click', () => {
            const next = !shell?.classList.contains('is-wide');
            setWide(next);
            showToast(next ? '已开启宽屏工作区' : '已切回标准宽度');
        });

        // 快捷键弹窗
        const scModal = $('shortcutsModal');
        function openShortcuts() { if (scModal) scModal.hidden = false; }
        function closeShortcuts() { if (scModal) scModal.hidden = true; }
        $('shortcutsOpenBtn')?.addEventListener('click', openShortcuts);
        $('shortcutsCloseBtn')?.addEventListener('click', closeShortcuts);
        $('shortcutsBackdrop')?.addEventListener('click', closeShortcuts);

        // 重置本地草稿
        $('wbResetDraftsBtn')?.addEventListener('click', () => {
            draftCache = {};
            try { localStorage.removeItem(DRAFT_KEY); } catch (_) {}
            toolResetters.forEach((fn) => { try { fn(); } catch (_) {} });
            showToast('已清除本地草稿并恢复默认示例');
        });

        // 编辑器 Tab / Shift+Tab 缩进支持
        document.addEventListener('keydown', (e) => {
            const target = e.target;
            if (e.key === 'Tab' && target && target.classList && target.classList.contains('wb-editor')) {
                e.preventDefault();
                const start = target.selectionStart;
                const end = target.selectionEnd;
                const val = target.value;
                if (!e.shiftKey) {
                    target.value = val.slice(0, start) + '  ' + val.slice(end);
                    target.selectionStart = target.selectionEnd = start + 2;
                } else {
                    const lineStart = val.lastIndexOf('\n', start - 1) + 1;
                    if (val.slice(lineStart, lineStart + 2) === '  ') {
                        target.value = val.slice(0, lineStart) + val.slice(lineStart + 2);
                        target.selectionStart = Math.max(lineStart, start - 2);
                        target.selectionEnd = Math.max(lineStart, end - 2);
                    }
                }
                target.dispatchEvent(new Event('input', { bubbles: true }));
                return;
            }

            // 全局快捷键
            const tag = target ? target.tagName : '';
            const isTyping = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (target && target.isContentEditable);

            if (e.key === 'Escape' && scModal && !scModal.hidden) {
                closeShortcuts();
                return;
            }
            if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'c') {
                const getter = primaryOutputGetters[activeTool];
                if (getter) {
                    const out = getter();
                    if (out) {
                        e.preventDefault();
                        copyText(out);
                    }
                }
                return;
            }
            if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'f') {
                if (activeTool === 'json') {
                    e.preventDefault();
                    $('jsonFormatBtn')?.click();
                }
                return;
            }
            if (e.altKey && !e.ctrlKey && !e.metaKey) {
                if (e.key.toLowerCase() === 'w') {
                    e.preventDefault();
                    wideBtn?.click();
                    return;
                }
                if (/^[0-9]$/.test(e.key)) {
                    const idx = e.key === '0' ? 9 : Number(e.key) - 1;
                    const ordered = [...document.querySelectorAll('#toolTabList .wb-nav-item')];
                    if (ordered[idx]) {
                        e.preventDefault();
                        switchTool(ordered[idx].dataset.tool);
                    }
                    return;
                }
            }
            if (!isTyping && e.key === '?' && !e.ctrlKey && !e.metaKey && !e.altKey) {
                e.preventDefault();
                if (scModal?.hidden) openShortcuts(); else closeShortcuts();
            }
        });
    }

    function initCommandPalette() {
        const modal = $('cmdModal');
        const input = $('cmdSearchInput');
        const list = $('cmdResultList');
        if (!modal || !input || !list) return;

        let selectedIdx = 0;
        let entries = [];

        function buildEntries(q) {
            const pinSet = new Set(pinnedTools);
            const recentSet = new Set(recentTools.slice(0, 3));
            if (!q) {
                const pinned = TOOLS_META.filter((t) => pinSet.has(t.id)).map((t) => ({ kind: 'tool', id: t.id, name: t.name, desc: t.desc, icon: t.icon, tag: '置顶', kbd: `#${t.id}` }));
                const rest = TOOLS_META.filter((t) => !pinSet.has(t.id)).map((t) => ({ kind: 'tool', id: t.id, name: t.name, desc: t.desc, icon: t.icon, tag: recentSet.has(t.id) ? '最近' : '', kbd: `#${t.id}` }));
                return [...pinned, ...rest];
            }

            const out = [];
            TOOLS_META.forEach((t) => {
                if (t.name.toLowerCase().includes(q) || t.desc.toLowerCase().includes(q) || t.keywords.includes(q)) {
                    out.push({ kind: 'tool', id: t.id, name: t.name, desc: t.desc, icon: t.icon, tag: pinSet.has(t.id) ? '置顶' : '', kbd: `#${t.id}` });
                }
            });
            QUICK_ACTIONS.forEach((a) => {
                if (a.name.toLowerCase().includes(q) || a.desc.toLowerCase().includes(q) || a.keywords.includes(q)) {
                    out.push({ kind: 'sub', tool: a.tool, sub: a.sub, name: a.name, desc: a.desc, icon: a.icon, tag: '直达', kbd: `#${a.tool}` });
                }
            });
            // 同步匹配 HTTP 状态码（输入如 502 / 404 / 限流 时直接可跳）
            if (typeof HTTP_STATUSES !== 'undefined') {
                const httpHits = HTTP_STATUSES.filter((it) =>
                    String(it.code).includes(q) ||
                    it.name.toLowerCase().includes(q) ||
                    it.zh.toLowerCase().includes(q)
                ).slice(0, 5);
                httpHits.forEach((it) => {
                    out.push({
                        kind: 'http',
                        query: String(it.code),
                        name: `HTTP ${it.code} ${it.name}`,
                        desc: it.zh,
                        icon: 'globe',
                        tag: it.cat,
                        kbd: '#http',
                    });
                });
            }
            return out;
        }

        function renderList() {
            const q = input.value.trim().toLowerCase();
            entries = buildEntries(q);
            selectedIdx = Math.min(selectedIdx, Math.max(0, entries.length - 1));

            if (!entries.length) {
                list.innerHTML = `<div class="wb-empty">未找到匹配工具或状态码</div>`;
                return;
            }
            const iconFn = (n) => (window.GENSOKYO_ICONS ? window.GENSOKYO_ICONS.svg(n) : '');
            list.innerHTML = entries.map((t, idx) => `
                <button type="button" class="wb-modal-item${idx === selectedIdx ? ' is-selected' : ''}" data-cmd-idx="${idx}" role="option" aria-selected="${idx === selectedIdx}">
                    <span class="wb-modal-item-left">
                        <span class="wb-nav-ic">${iconFn(t.icon)}</span>
                        <span>
                            <div><strong>${esc(t.name)}</strong>${t.tag ? `<span class="wb-modal-tag">${esc(t.tag)}</span>` : ''}</div>
                            <div class="wb-modal-item-sub">${esc(t.desc)}</div>
                        </span>
                    </span>
                    <kbd class="wb-kbd">${esc(t.kbd)}</kbd>
                </button>
            `).join('');
        }

        function executeEntry(entry) {
            if (!entry) return;
            if (entry.kind === 'tool') {
                switchTool(entry.id);
            } else if (entry.kind === 'sub') {
                switchTool(entry.tool);
                if (jumpToSubMode[entry.tool]) jumpToSubMode[entry.tool](entry.sub);
            } else if (entry.kind === 'http') {
                switchTool('http');
                if (jumpToHttpSearch) jumpToHttpSearch(entry.query);
            }
            closeModal();
        }

        function openModal() {
            modal.hidden = false;
            input.value = '';
            selectedIdx = 0;
            renderList();
            requestAnimationFrame(() => input.focus());
        }
        function closeModal() {
            modal.hidden = true;
        }

        $('cmdOpenBtn')?.addEventListener('click', openModal);
        $('cmdBackdrop')?.addEventListener('click', closeModal);
        input.addEventListener('input', () => { selectedIdx = 0; renderList(); });

        list.addEventListener('click', (e) => {
            const btn = e.target.closest('[data-cmd-idx]');
            if (!btn) return;
            executeEntry(entries[Number(btn.dataset.cmdIdx)]);
        });

        input.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') { closeModal(); return; }
            if (!entries.length) return;
            if (e.key === 'ArrowDown') {
                e.preventDefault();
                selectedIdx = (selectedIdx + 1) % entries.length;
                renderList();
                list.querySelector('.is-selected')?.scrollIntoView({ block: 'nearest' });
            } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                selectedIdx = (selectedIdx - 1 + entries.length) % entries.length;
                renderList();
                list.querySelector('.is-selected')?.scrollIntoView({ block: 'nearest' });
            } else if (e.key === 'Enter') {
                e.preventDefault();
                executeEntry(entries[selectedIdx]);
            }
        });

        document.addEventListener('keydown', (e) => {
            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
                e.preventDefault();
                if (modal.hidden) openModal(); else closeModal();
            } else if (e.key === 'Escape' && !modal.hidden) {
                closeModal();
            }
        });
    }

    /* =====================================================================
       0.5 轻量代码语法高亮器（JSON / Kotlin / TypeScript）
       ===================================================================== */
    function highlightJson(str) {
        const rx = /("(?:\\.|[^"\\])*")\s*:|("(?:\\.|[^"\\])*")|\b(true|false)\b|\b(null)\b|(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)/g;
        let out = '';
        let last = 0;
        let m;
        while ((m = rx.exec(str)) !== null) {
            if (m.index > last) out += esc(str.slice(last, m.index));
            if (m[1]) out += `<span class="hl-key">${esc(m[1])}</span>:`;
            else if (m[2]) out += `<span class="hl-str">${esc(m[2])}</span>`;
            else if (m[3]) out += `<span class="hl-bool">${esc(m[3])}</span>`;
            else if (m[4]) out += `<span class="hl-null">${esc(m[4])}</span>`;
            else if (m[5]) out += `<span class="hl-num">${esc(m[5])}</span>`;
            last = rx.lastIndex;
        }
        if (last < str.length) out += esc(str.slice(last));
        return out;
    }

    function highlightKotlin(str) {
        const rx = /(\/\/[^\n]*)|("(?:\\.|[^"\\])*")|(@[A-Za-z_]\w*)|\b(import|package|data|class|val|var|typealias|object|null|true|false)\b|\b(String|Int|Long|Double|Float|Boolean|List|Map|Set|Any)\b/g;
        let out = '';
        let last = 0;
        let m;
        while ((m = rx.exec(str)) !== null) {
            if (m.index > last) out += esc(str.slice(last, m.index));
            if (m[1]) out += `<span class="hl-cmt">${esc(m[1])}</span>`;
            else if (m[2]) out += `<span class="hl-str">${esc(m[2])}</span>`;
            else if (m[3]) out += `<span class="hl-anno">${esc(m[3])}</span>`;
            else if (m[4]) out += `<span class="hl-kw">${esc(m[4])}</span>`;
            else if (m[5]) out += `<span class="hl-type">${esc(m[5])}</span>`;
            last = rx.lastIndex;
        }
        if (last < str.length) out += esc(str.slice(last));
        return out;
    }

    function highlightTypeScript(str) {
        const rx = /(\/\/[^\n]*)|("(?:\\.|[^"\\])*")|\b(export|interface|type|readonly)\b|\b(string|number|boolean|unknown|null|undefined|any)\b/g;
        let out = '';
        let last = 0;
        let m;
        while ((m = rx.exec(str)) !== null) {
            if (m.index > last) out += esc(str.slice(last, m.index));
            if (m[1]) out += `<span class="hl-cmt">${esc(m[1])}</span>`;
            else if (m[2]) out += `<span class="hl-str">${esc(m[2])}</span>`;
            else if (m[3]) out += `<span class="hl-kw">${esc(m[3])}</span>`;
            else if (m[4]) out += `<span class="hl-type">${esc(m[4])}</span>`;
            last = rx.lastIndex;
        }
        if (last < str.length) out += esc(str.slice(last));
        return out;
    }

    /* =====================================================================
       1. JSON ⇄ Kotlin data class & TypeScript & 树形视图 & JSONPath
       ===================================================================== */
    const KT_KEYWORDS = new Set([
        'as', 'break', 'class', 'continue', 'do', 'else', 'false', 'for', 'fun',
        'if', 'in', 'interface', 'is', 'null', 'object', 'package', 'return',
        'super', 'this', 'throw', 'true', 'try', 'typealias', 'typeof', 'val',
        'var', 'when', 'while', 'by', 'catch', 'constructor', 'delegate', 'dynamic',
        'field', 'file', 'finally', 'get', 'import', 'init', 'param', 'property',
        'receiver', 'set', 'setparam', 'value', 'where', 'data', 'enum', 'override',
    ]);

    const SAMPLE_JSON = JSON.stringify({
        status: 'ok',
        server_time: 1765761000000,
        incident_count: 3,
        barrier_integrity: 99.85,
        shrine_maiden: {
            id: 1001,
            display_name: '博丽灵梦',
            is_flying: true,
            donations_jpy: 0,
            tags: ['reimu', 'shrine', 'danmaku'],
        },
        spell_cards: [
            {
                card_id: 'sc_001',
                title: '灵符「梦想封印」',
                power_cost: 1.5,
                homing: true,
            },
            {
                card_id: 'sc_002',
                title: '恋符「Master Spark」',
                power_cost: 2.0,
                homing: false,
            },
        ],
    }, null, 2);

    function toPascalCase(str) {
        const cleaned = String(str || 'Model')
            .replace(/[^a-zA-Z0-9]+/g, ' ')
            .trim()
            .split(/\s+/)
            .filter(Boolean)
            .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
            .join('');
        if (!cleaned) return 'Model';
        return /^[0-9]/.test(cleaned) ? `N${cleaned}` : cleaned;
    }

    function toCamelCase(str) {
        const parts = String(str || 'field')
            .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
            .replace(/[^a-zA-Z0-9]+/g, ' ')
            .trim()
            .split(/\s+/)
            .filter(Boolean);
        if (!parts.length) return 'field';
        let res = parts[0].toLowerCase() + parts.slice(1).map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join('');
        if (/^[0-9]/.test(res)) res = `_${res}`;
        return res;
    }

    function singularize(name) {
        if (name.endsWith('ies') && name.length > 4) return name.slice(0, -3) + 'y';
        if (name.endsWith('s') && !name.endsWith('ss') && name.length > 3) return name.slice(0, -1);
        return name;
    }

    function mergeObjectList(arr) {
        const merged = {};
        const counts = {};
        arr.forEach((item) => {
            if (!item || typeof item !== 'object' || Array.isArray(item)) return;
            Object.keys(item).forEach((k) => {
                counts[k] = (counts[k] || 0) + 1;
                if (!(k in merged) || merged[k] === null) merged[k] = item[k];
            });
        });
        const optionalKeys = new Set(Object.keys(merged).filter((k) => counts[k] < arr.length));
        return { merged, optionalKeys };
    }

    function sortJsonKeysDeep(val) {
        if (Array.isArray(val)) return val.map(sortJsonKeysDeep);
        if (val && typeof val === 'object') {
            const out = {};
            Object.keys(val).sort((a, b) => a.localeCompare(b)).forEach((k) => {
                out[k] = sortJsonKeysDeep(val[k]);
            });
            return out;
        }
        return val;
    }

    function generateKotlin(rootVal, opts) {
        const classes = [];
        const usedNames = new Set();
        const kw = opts.useVar ? 'var' : 'val';
        let needSerialName = false;

        function allocName(hint) {
            const base = toPascalCase(hint);
            if (!usedNames.has(base)) {
                usedNames.add(base);
                return base;
            }
            let n = 2;
            while (usedNames.has(base + n)) n++;
            usedNames.add(base + n);
            return base + n;
        }

        function inferType(val, hintName) {
            if (val === null || val === undefined) return { type: 'Any?', defaultVal: 'null', nullable: true };
            if (typeof val === 'boolean') return { type: 'Boolean', defaultVal: 'false', nullable: false };
            if (typeof val === 'number') {
                if (Number.isInteger(val)) {
                    const isLong = val > 2147483647 || val < -2147483648;
                    return isLong
                        ? { type: 'Long', defaultVal: '0L', nullable: false }
                        : { type: 'Int', defaultVal: '0', nullable: false };
                }
                return { type: 'Double', defaultVal: '0.0', nullable: false };
            }
            if (typeof val === 'string') return { type: 'String', defaultVal: '""', nullable: false };
            if (Array.isArray(val)) {
                if (!val.length) return { type: 'List<Any>', defaultVal: 'emptyList()', nullable: false };
                const nonNull = val.filter((x) => x !== null && x !== undefined);
                if (!nonNull.length) return { type: 'List<Any?>', defaultVal: 'emptyList()', nullable: false };
                const allObj = nonNull.every((x) => typeof x === 'object' && !Array.isArray(x));
                if (allObj) {
                    const { merged, optionalKeys } = mergeObjectList(nonNull);
                    const clsName = buildClass(merged, singularize(hintName) || 'Item', optionalKeys);
                    return { type: `List<${clsName}>`, defaultVal: 'emptyList()', nullable: false };
                }
                const elemTypes = new Set(nonNull.map((x) => inferType(x, singularize(hintName)).type));
                const inner = elemTypes.size === 1 ? [...elemTypes][0] : (elemTypes.has('Double') && elemTypes.size === 2 && (elemTypes.has('Int') || elemTypes.has('Long')) ? 'Double' : 'Any');
                const hasNull = nonNull.length < val.length;
                return { type: `List<${inner}${hasNull && !inner.endsWith('?') ? '?' : ''}>`, defaultVal: 'emptyList()', nullable: false };
            }
            if (typeof val === 'object') {
                const clsName = buildClass(val, hintName);
                return { type: clsName, defaultVal: 'null', nullable: false };
            }
            return { type: 'Any?', defaultVal: 'null', nullable: true };
        }

        function buildClass(obj, hintName, optionalKeys = new Set()) {
            const clsName = allocName(hintName);
            const entries = Object.entries(obj);
            const lines = [];
            if (opts.annotation === 'kotlinx') lines.push('@Serializable');
            if (!entries.length) {
                lines.push(`class ${clsName}`);
                classes.push(lines.join('\n'));
                return clsName;
            }
            lines.push(`data class ${clsName}(`);
            entries.forEach(([rawKey, val], idx) => {
                const camel = toCamelCase(rawKey);
                const propName = KT_KEYWORDS.has(camel) ? `\`${camel}\`` : camel;
                const inferred = inferType(val, rawKey);
                const forceNull = opts.nullable || optionalKeys.has(rawKey) || inferred.nullable;
                const finalType = forceNull && !inferred.type.endsWith('?') ? `${inferred.type}?` : inferred.type;
                const defSuffix = opts.nullable
                    ? ` = null`
                    : (optionalKeys.has(rawKey) || inferred.nullable ? ' = null' : '');
                const comma = idx < entries.length - 1 ? ',' : '';

                let anno = '';
                if (opts.annotation === 'kotlinx' && camel !== rawKey) {
                    needSerialName = true;
                    anno = `    @SerialName("${rawKey.replace(/"/g, '\\"')}")\n`;
                } else if (opts.annotation === 'jackson') {
                    anno = `    @JsonProperty("${rawKey.replace(/"/g, '\\"')}")\n`;
                }
                lines.push(`${anno}    ${kw} ${propName}: ${finalType}${defSuffix}${comma}`);
            });
            lines.push(')');
            classes.push(lines.join('\n'));
            return clsName;
        }

        if (Array.isArray(rootVal)) {
            const allObj = rootVal.length && rootVal.every((x) => x && typeof x === 'object' && !Array.isArray(x));
            if (allObj) {
                const { merged, optionalKeys } = mergeObjectList(rootVal);
                buildClass(merged, opts.rootName || 'RootItem', optionalKeys);
            } else {
                const t = inferType(rootVal, opts.rootName || 'Root');
                return `typealias ${toPascalCase(opts.rootName || 'Root')} = ${t.type}`;
            }
        } else if (rootVal && typeof rootVal === 'object') {
            buildClass(rootVal, opts.rootName || 'GensokyoResponse');
        } else {
            const t = inferType(rootVal, opts.rootName || 'Root');
            return `typealias ${toPascalCase(opts.rootName || 'Root')} = ${t.type}`;
        }

        const imports = [];
        if (opts.annotation === 'kotlinx') {
            if (needSerialName) imports.push('import kotlinx.serialization.SerialName');
            imports.push('import kotlinx.serialization.Serializable');
        } else if (opts.annotation === 'jackson') {
            imports.push('import com.fasterxml.jackson.annotation.JsonProperty');
        }

        return (imports.length ? imports.join('\n') + '\n\n' : '') + classes.reverse().join('\n\n');
    }

    function generateTypeScript(rootVal, rootName) {
        const ifaces = [];
        const used = new Set();
        function alloc(hint) {
            const base = toPascalCase(hint);
            if (!used.has(base)) { used.add(base); return base; }
            let n = 2;
            while (used.has(base + n)) n++;
            used.add(base + n);
            return base + n;
        }
        function inferTs(val, hint) {
            if (val === null || val === undefined) return 'unknown';
            if (typeof val === 'string') return 'string';
            if (typeof val === 'number') return 'number';
            if (typeof val === 'boolean') return 'boolean';
            if (Array.isArray(val)) {
                if (!val.length) return 'unknown[]';
                const nonNull = val.filter((x) => x !== null && x !== undefined);
                if (nonNull.length && nonNull.every((x) => typeof x === 'object' && !Array.isArray(x))) {
                    const { merged, optionalKeys } = mergeObjectList(nonNull);
                    return `${buildIface(merged, singularize(hint) || 'Item', optionalKeys)}[]`;
                }
                const set = [...new Set(nonNull.map((x) => inferTs(x, singularize(hint))))];
                const inner = set.length > 1 ? `(${set.join(' | ')})` : (set[0] || 'unknown');
                return `${inner}[]`;
            }
            if (typeof val === 'object') return buildIface(val, hint);
            return 'unknown';
        }
        function buildIface(obj, hint, optionalKeys = new Set()) {
            const name = alloc(hint);
            const lines = [`export interface ${name} {`];
            Object.entries(obj).forEach(([k, v]) => {
                const safeKey = /^[a-zA-Z_$][a-zA-Z0-9_$]*$/.test(k) ? k : JSON.stringify(k);
                const opt = optionalKeys.has(k) ? '?' : '';
                lines.push(`    ${safeKey}${opt}: ${inferTs(v, k)};`);
            });
            lines.push('}');
            ifaces.push(lines.join('\n'));
            return name;
        }
        if (rootVal && typeof rootVal === 'object' && !Array.isArray(rootVal)) {
            buildIface(rootVal, rootName || 'GensokyoResponse');
            return ifaces.reverse().join('\n\n');
        }
        return `export type ${toPascalCase(rootName || 'Root')} = ${inferTs(rootVal, rootName || 'Root')};`;
    }

    function countJsonStats(val) {
        let keys = 0;
        let maxDepth = 0;
        function walk(node, depth) {
            if (depth > maxDepth) maxDepth = depth;
            if (Array.isArray(node)) {
                node.forEach((n) => walk(n, depth + 1));
            } else if (node && typeof node === 'object') {
                const ks = Object.keys(node);
                keys += ks.length;
                ks.forEach((k) => walk(node[k], depth + 1));
            }
        }
        walk(val, 0);
        return { keys, maxDepth };
    }

    // 轻量 JSONPath 查询器：支持 $、.key、..key、['key']、[idx]、[-1]、[*]、[start:end]
    function evaluateJsonPath(root, expr) {
        let s = String(expr || '').trim();
        if (!s || s === '$') return [root];
        if (s.startsWith('$')) s = s.slice(1);
        else if (!s.startsWith('.') && !s.startsWith('[')) s = '.' + s;

        const tokens = [];
        let i = 0;
        while (i < s.length) {
            if (s.startsWith('..', i)) {
                i += 2;
                if (s[i] === '*') { tokens.push({ type: 'deepWild' }); i++; continue; }
                const m = s.slice(i).match(/^([A-Za-z0-9_$\u4e00-\u9fa5-]+)/);
                if (!m) throw new Error(`JSONPath 语法错误（位置 ${i}）`);
                tokens.push({ type: 'deepKey', key: m[1] });
                i += m[1].length;
            } else if (s[i] === '.') {
                i++;
                if (s[i] === '*') { tokens.push({ type: 'wild' }); i++; continue; }
                const m = s.slice(i).match(/^([A-Za-z0-9_$\u4e00-\u9fa5-]+)/);
                if (!m) throw new Error(`JSONPath 语法错误（位置 ${i}）`);
                tokens.push({ type: 'key', key: m[1] });
                i += m[1].length;
            } else if (s[i] === '[') {
                const end = s.indexOf(']', i);
                if (end < 0) throw new Error('JSONPath 缺少闭合括号 ]');
                const inner = s.slice(i + 1, end).trim();
                if (inner === '*') {
                    tokens.push({ type: 'wild' });
                } else if (/^['"].*['"]$/.test(inner)) {
                    tokens.push({ type: 'key', key: inner.slice(1, -1) });
                } else if (inner.includes(':')) {
                    const [a, b] = inner.split(':').map((x) => (x.trim() === '' ? null : parseInt(x.trim(), 10)));
                    tokens.push({ type: 'slice', start: a, end: b });
                } else if (/^-?\d+$/.test(inner)) {
                    tokens.push({ type: 'index', index: parseInt(inner, 10) });
                } else {
                    throw new Error(`无法识别的下标 [${inner}]`);
                }
                i = end + 1;
            } else {
                throw new Error(`意外字符 "${s[i]}"`);
            }
        }

        function collectDeep(node, key, acc) {
            if (!node || typeof node !== 'object') return;
            if (Array.isArray(node)) {
                node.forEach((item) => collectDeep(item, key, acc));
            } else {
                if (key === null) {
                    Object.values(node).forEach((v) => acc.push(v));
                } else if (Object.prototype.hasOwnProperty.call(node, key)) {
                    acc.push(node[key]);
                }
                Object.values(node).forEach((v) => collectDeep(v, key, acc));
            }
        }

        let current = [root];
        tokens.forEach((tk) => {
            const next = [];
            current.forEach((node) => {
                if (tk.type === 'key') {
                    if (node && typeof node === 'object' && !Array.isArray(node) && Object.prototype.hasOwnProperty.call(node, tk.key)) {
                        next.push(node[tk.key]);
                    }
                } else if (tk.type === 'index') {
                    if (Array.isArray(node)) {
                        const idx = tk.index < 0 ? node.length + tk.index : tk.index;
                        if (idx >= 0 && idx < node.length) next.push(node[idx]);
                    }
                } else if (tk.type === 'slice') {
                    if (Array.isArray(node)) {
                        const sliced = node.slice(tk.start ?? 0, tk.end ?? node.length);
                        next.push(...sliced);
                    }
                } else if (tk.type === 'wild') {
                    if (Array.isArray(node)) next.push(...node);
                    else if (node && typeof node === 'object') next.push(...Object.values(node));
                } else if (tk.type === 'deepKey') {
                    collectDeep(node, tk.key, next);
                } else if (tk.type === 'deepWild') {
                    collectDeep(node, null, next);
                }
            });
            current = next;
        });
        return current;
    }

    function locateJsonError(raw, errMsg) {
        const posMatch = errMsg.match(/position\s+(\d+)/i);
        const lcMatch = errMsg.match(/line\s+(\d+)\s+column\s+(\d+)/i);
        if (lcMatch) {
            const line = Number(lcMatch[1]);
            const col = Number(lcMatch[2]);
            const snippet = (raw.split(/\r?\n/)[line - 1] || '').trim().slice(0, 80);
            return `第 ${line} 行，第 ${col} 列：${errMsg}${snippet ? `  →  ${snippet}` : ''}`;
        }
        if (posMatch) {
            const pos = Number(posMatch[1]);
            const prefix = raw.slice(0, pos);
            const lines = prefix.split(/\r?\n/);
            const line = lines.length;
            const col = lines[lines.length - 1].length + 1;
            const snippet = (raw.split(/\r?\n/)[line - 1] || '').trim().slice(0, 80);
            return `第 ${line} 行，第 ${col} 列：${errMsg}${snippet ? `  →  ${snippet}` : ''}`;
        }
        return errMsg;
    }

    function buildJsonTreeHtml(val, maxNodes = 1800) {
        let count = 0;
        let truncated = false;
        const pathStore = [];

        function fmtPrim(v) {
            if (typeof v === 'string') return `<span class="hl-str">${esc(JSON.stringify(v))}</span>`;
            if (typeof v === 'number') return `<span class="hl-num">${esc(String(v))}</span>`;
            if (typeof v === 'boolean') return `<span class="hl-bool">${esc(String(v))}</span>`;
            return `<span class="hl-null">null</span>`;
        }

        function formatChildPath(base, key, isArr) {
            if (isArr) return `${base}[${key}]`;
            return /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(key) ? `${base}.${key}` : `${base}[${JSON.stringify(key)}]`;
        }

        function walk(node, keyLabel, path, depth) {
            if (count >= maxNodes) { truncated = true; return ''; }
            count++;
            const storeIdx = pathStore.length;
            pathStore.push({ path, value: node });

            const keyHtml = keyLabel !== null ? `<span class="hl-key">${esc(keyLabel)}</span><span>:</span>` : '';
            const actionsHtml = `<span class="jt-actions"><button type="button" class="jt-mini-btn" data-jt-path="${storeIdx}">复制路径</button><button type="button" class="jt-mini-btn" data-jt-val="${storeIdx}">复制值</button></span>`;

            if (node !== null && typeof node === 'object') {
                const isArr = Array.isArray(node);
                const entries = isArr ? node.map((v, i) => [String(i), v]) : Object.entries(node);
                const openCh = isArr ? '[' : '{';
                const closeCh = isArr ? ']' : '}';
                const meta = isArr ? `${entries.length} items` : `${entries.length} keys`;
                const collapsed = depth >= 3;
                const collapsedCls = collapsed ? ' is-collapsed' : '';
                const childrenHtml = entries.map(([k, v]) =>
                    walk(v, isArr ? `[${k}]` : `"${k}"`, formatChildPath(path, k, isArr), depth + 1)
                ).join('');
                return `
                    <div class="jt-node${collapsedCls}">
                        <div class="jt-row">
                            <button type="button" class="jt-toggle" aria-label="展开或折叠" aria-expanded="${String(!collapsed)}">▾</button>
                            ${keyHtml}
                            <span>${openCh}${entries.length ? '' : closeCh}</span>
                            <span class="jt-meta">${meta}</span>
                            ${actionsHtml}
                        </div>
                        ${entries.length ? `<div class="jt-children">${childrenHtml}<div class="jt-row"><span class="jt-spacer"></span><span>${closeCh}</span></div></div>` : ''}
                    </div>
                `;
            }

            return `
                <div class="jt-node">
                    <div class="jt-row">
                        <span class="jt-spacer"></span>
                        ${keyHtml}
                        ${fmtPrim(node)}
                        ${actionsHtml}
                    </div>
                </div>
            `;
        }

        const html = walk(val, null, '$', 0) + (truncated ? `<div class="wb-empty">节点数超过 ${maxNodes}，已截断剩余展示（可使用 JSONPath 过滤子集）</div>` : '');
        return { html, pathStore };
    }

    function initJsonTool() {
        const input = $('jsonInput');
        const output = $('jsonOutput');
        const treeOut = $('jsonTreeOut');
        const status = $('jsonStatusBadge');
        const statsEl = $('jsonStatsMeta');
        const outLabel = $('jsonOutLabel');
        const ktOpts = $('kotlinOpts');
        const treeOpts = $('jsonTreeOpts');
        const pathInput = $('jsonPathInput');
        const pathBadge = $('jsonPathBadge');
        const pathClearBtn = $('jsonPathClearBtn');
        const errorBar = $('jsonErrorBar');
        if (!input || !output) return;

        let mode = getDraft('json_mode', 'kotlin');
        let lastRawOutput = '';
        let activeTreeStore = [];

        function setMode(nextMode, save = true) {
            mode = ['kotlin', 'typescript', 'pretty', 'tree'].includes(nextMode) ? nextMode : 'kotlin';
            document.querySelectorAll('#jsonModeSeg .wb-seg-btn').forEach((b) => {
                const on = b.dataset.jsonMode === mode;
                b.classList.toggle('is-active', on);
                b.setAttribute('aria-selected', String(on));
            });
            if (ktOpts) ktOpts.hidden = mode === 'pretty' || mode === 'tree';
            if (treeOpts) treeOpts.hidden = mode !== 'tree';
            if (output) output.hidden = mode === 'tree';
            if (treeOut) treeOut.hidden = mode !== 'tree';
            if (save) setDraft('json_mode', mode);
            run();
        }

        jumpToSubMode.json = (sub) => setMode(sub);

        function run() {
            const raw = input.value.trim();
            const qPath = (pathInput?.value || '').trim();
            if (pathClearBtn) pathClearBtn.hidden = !qPath;

            if (!raw) {
                status.textContent = '空输入';
                status.className = 'wb-badge';
                statsEl.textContent = '0 keys';
                output.textContent = '';
                if (treeOut) treeOut.innerHTML = '<div class="wb-empty">输入有效 JSON 后可交互式折叠浏览</div>';
                if (errorBar) errorBar.hidden = true;
                if (pathBadge) pathBadge.hidden = true;
                lastRawOutput = '';
                return;
            }
            try {
                const parsed = JSON.parse(raw);
                if (errorBar) errorBar.hidden = true;
                const { keys, maxDepth } = countJsonStats(parsed);
                const bytes = new TextEncoder().encode(raw).length;
                status.textContent = 'JSON 有效';
                status.className = 'wb-badge is-ok';
                statsEl.textContent = `${keys} keys · 深度 ${maxDepth} · ${bytes} B`;

                let targetData = parsed;
                if (qPath) {
                    try {
                        const hits = evaluateJsonPath(parsed, qPath);
                        if (pathBadge) {
                            pathBadge.hidden = false;
                            pathBadge.textContent = `${hits.length} 命中`;
                            pathBadge.className = hits.length ? 'wb-badge is-ok' : 'wb-badge is-warn';
                        }
                        targetData = hits.length === 1 ? hits[0] : hits;
                    } catch (pErr) {
                        if (pathBadge) {
                            pathBadge.hidden = false;
                            pathBadge.textContent = '路径无效';
                            pathBadge.className = 'wb-badge is-err';
                        }
                        lastRawOutput = `// JSONPath 错误: ${pErr.message}`;
                        output.innerHTML = `<span class="hl-cmt">${esc(lastRawOutput)}</span>`;
                        if (treeOut) treeOut.innerHTML = `<div class="wb-empty" style="color:#fb7185">${esc(pErr.message)}</div>`;
                        return;
                    }
                } else if (pathBadge) {
                    pathBadge.hidden = true;
                }

                if (mode === 'kotlin') {
                    outLabel.textContent = 'OUTPUT · KOTLIN';
                    lastRawOutput = generateKotlin(targetData, {
                        rootName: $('ktRootName')?.value.trim() || 'GensokyoResponse',
                        annotation: $('ktAnnotation')?.value || 'kotlinx',
                        nullable: Boolean($('ktNullable')?.checked),
                        useVar: Boolean($('ktVar')?.checked),
                    });
                    output.innerHTML = highlightKotlin(lastRawOutput);
                } else if (mode === 'typescript') {
                    outLabel.textContent = 'OUTPUT · TYPESCRIPT';
                    lastRawOutput = generateTypeScript(targetData, $('ktRootName')?.value.trim() || 'GensokyoResponse');
                    output.innerHTML = highlightTypeScript(lastRawOutput);
                } else if (mode === 'pretty') {
                    outLabel.textContent = qPath ? 'OUTPUT · JSONPath 结果' : 'OUTPUT · PRETTY JSON';
                    lastRawOutput = JSON.stringify(targetData, null, 2);
                    output.innerHTML = highlightJson(lastRawOutput);
                } else {
                    outLabel.textContent = qPath ? 'OUTPUT · TREE (已过滤)' : 'OUTPUT · INTERACTIVE TREE';
                    lastRawOutput = JSON.stringify(targetData, null, 2);
                    const { html, pathStore } = buildJsonTreeHtml(targetData);
                    activeTreeStore = pathStore;
                    if (treeOut) treeOut.innerHTML = html;
                }
            } catch (err) {
                status.textContent = '语法错误';
                status.className = 'wb-badge is-err';
                const detail = locateJsonError(raw, err.message);
                if (errorBar) {
                    errorBar.hidden = false;
                    errorBar.textContent = detail;
                }
                lastRawOutput = `// JSON 解析失败\n${detail}`;
                output.innerHTML = `<span class="hl-cmt">${esc(lastRawOutput)}</span>`;
                if (treeOut) treeOut.innerHTML = `<div class="wb-empty" style="color:#fb7185">${esc(detail)}</div>`;
            }
        }

        primaryOutputGetters.json = () => lastRawOutput;

        $('jsonCopyBtn')?.addEventListener('click', (e) => {
            copyText(lastRawOutput, e.currentTarget);
        });

        $('jsonModeSeg')?.addEventListener('click', (e) => {
            const btn = e.target.closest('[data-json-mode]');
            if (btn) setMode(btn.dataset.jsonMode);
        });

        treeOut?.addEventListener('click', (e) => {
            const toggle = e.target.closest('.jt-toggle');
            if (toggle) {
                const node = toggle.closest('.jt-node');
                if (node) {
                    const isCollapsed = node.classList.toggle('is-collapsed');
                    toggle.setAttribute('aria-expanded', String(!isCollapsed));
                }
                return;
            }
            const pathBtn = e.target.closest('[data-jt-path]');
            if (pathBtn) {
                const entry = activeTreeStore[Number(pathBtn.dataset.jtPath)];
                if (entry) copyText(entry.path);
                return;
            }
            const valBtn = e.target.closest('[data-jt-val]');
            if (valBtn) {
                const entry = activeTreeStore[Number(valBtn.dataset.jtVal)];
                if (entry) {
                    const txt = typeof entry.value === 'string' ? entry.value : JSON.stringify(entry.value, null, 2);
                    copyText(txt);
                }
            }
        });

        $('jsonTreeExpandAllBtn')?.addEventListener('click', () => {
            treeOut?.querySelectorAll('.jt-node.is-collapsed').forEach((n) => {
                n.classList.remove('is-collapsed');
                n.querySelector(':scope > .jt-row > .jt-toggle')?.setAttribute('aria-expanded', 'true');
            });
        });
        $('jsonTreeCollapseAllBtn')?.addEventListener('click', () => {
            treeOut?.querySelectorAll('.jt-children .jt-node').forEach((n) => {
                if (n.querySelector(':scope > .jt-children')) {
                    n.classList.add('is-collapsed');
                    n.querySelector(':scope > .jt-row > .jt-toggle')?.setAttribute('aria-expanded', 'false');
                }
            });
        });

        ['input', 'change'].forEach((ev) => {
            input.addEventListener(ev, () => { setDraft('json_in', input.value); run(); });
            pathInput?.addEventListener(ev, () => { setDraft('json_path', pathInput.value); run(); });
            $('ktRootName')?.addEventListener(ev, () => { setDraft('kt_root', $('ktRootName').value); run(); });
            $('ktAnnotation')?.addEventListener(ev, () => { setDraft('kt_anno', $('ktAnnotation').value); run(); });
            $('ktNullable')?.addEventListener(ev, () => { setDraft('kt_null', $('ktNullable').checked); run(); });
            $('ktVar')?.addEventListener(ev, () => { setDraft('kt_var', $('ktVar').checked); run(); });
        });

        pathClearBtn?.addEventListener('click', () => {
            if (pathInput) pathInput.value = '';
            setDraft('json_path', '');
            run();
            pathInput?.focus();
        });

        $('jsonSampleBtn')?.addEventListener('click', () => { input.value = SAMPLE_JSON; setDraft('json_in', SAMPLE_JSON); run(); });
        $('jsonFormatBtn')?.addEventListener('click', () => {
            try {
                input.value = JSON.stringify(JSON.parse(input.value), null, 2);
                setDraft('json_in', input.value);
                run();
                showToast('已格式化 JSON');
            } catch (_) { showToast('当前 JSON 存在语法错误，无法格式化'); }
        });
        $('jsonMinifyBtn')?.addEventListener('click', () => {
            try {
                input.value = JSON.stringify(JSON.parse(input.value));
                setDraft('json_in', input.value);
                run();
                showToast('已压缩 JSON');
            } catch (_) { showToast('当前 JSON 存在语法错误，无法压缩'); }
        });
        $('jsonSortKeysBtn')?.addEventListener('click', () => {
            try {
                input.value = JSON.stringify(sortJsonKeysDeep(JSON.parse(input.value)), null, 2);
                setDraft('json_in', input.value);
                run();
                showToast('已递归按字典序排序所有键名');
            } catch (_) { showToast('当前 JSON 存在语法错误，无法排序'); }
        });
        $('jsonUnescapeBtn')?.addEventListener('click', () => {
            const raw = input.value.trim();
            if (!raw) return;
            try {
                let candidate = raw;
                if (candidate.startsWith('"') && candidate.endsWith('"')) {
                    candidate = JSON.parse(candidate);
                } else {
                    candidate = candidate.replace(/\\"/g, '"').replace(/\\\\/g, '\\').replace(/\\n/g, '\n');
                }
                const parsed = typeof candidate === 'string' ? JSON.parse(candidate) : candidate;
                input.value = JSON.stringify(parsed, null, 2);
                setDraft('json_in', input.value);
                run();
                showToast('已反转义并格式化 JSON');
            } catch (_) {
                showToast('无法将当前内容作为转义 JSON 还原');
            }
        });
        $('jsonClearBtn')?.addEventListener('click', () => { input.value = ''; setDraft('json_in', ''); run(); });

        function restoreDefault() {
            input.value = SAMPLE_JSON;
            if (pathInput) pathInput.value = '';
            if ($('ktRootName')) $('ktRootName').value = 'GensokyoResponse';
            if ($('ktAnnotation')) $('ktAnnotation').value = 'kotlinx';
            if ($('ktNullable')) $('ktNullable').checked = false;
            if ($('ktVar')) $('ktVar').checked = false;
            setMode('kotlin', false);
        }
        toolResetters.push(restoreDefault);

        // 从草稿恢复
        input.value = getDraft('json_in', SAMPLE_JSON);
        if (pathInput) pathInput.value = getDraft('json_path', '');
        if ($('ktRootName')) $('ktRootName').value = getDraft('kt_root', 'GensokyoResponse');
        if ($('ktAnnotation')) $('ktAnnotation').value = getDraft('kt_anno', 'kotlinx');
        if ($('ktNullable')) $('ktNullable').checked = Boolean(getDraft('kt_null', false));
        if ($('ktVar')) $('ktVar').checked = Boolean(getDraft('kt_var', false));
        setMode(mode, false);
    }

    /* =====================================================================
       2. 编解码 & JWT 解析器（含 HS256 / HS384 / HS512 本地验签与签发）
       ===================================================================== */
    function bytesToBase64Url(bytes) {
        const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
        let bin = '';
        for (let i = 0; i < arr.length; i++) bin += String.fromCharCode(arr[i]);
        return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    }

    function base64ToBytes(b64) {
        let s = String(b64).trim().replace(/^data:[^;]+;base64,/i, '').replace(/-/g, '+').replace(/_/g, '/');
        while (s.length % 4) s += '=';
        const bin = atob(s);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        return bytes;
    }

    function utf8ToBase64(str, urlSafe = false) {
        const bytes = new TextEncoder().encode(str);
        let bin = '';
        for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
        let out = btoa(bin);
        if (urlSafe) out = out.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
        return out;
    }

    function base64ToUtf8(b64) {
        return new TextDecoder('utf-8', { fatal: false }).decode(base64ToBytes(b64));
    }

    const JWT_HMAC_MAP = { HS256: 'SHA-256', HS384: 'SHA-384', HS512: 'SHA-512' };

    async function signJwtHmac(signingInput, alg, secretStr, secretIsBase64 = false) {
        const hashAlg = JWT_HMAC_MAP[String(alg || '').toUpperCase()];
        if (!hashAlg || !(window.crypto && window.crypto.subtle)) return null;
        const keyBytes = secretIsBase64 ? base64ToBytes(secretStr) : new TextEncoder().encode(secretStr);
        if (!keyBytes.length) return null;
        const key = await crypto.subtle.importKey(
            'raw',
            keyBytes,
            { name: 'HMAC', hash: hashAlg },
            false,
            ['sign']
        );
        const sigBuf = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(signingInput));
        return bytesToBase64Url(sigBuf);
    }

    function buildSampleJwtParts() {
        const now = Math.floor(Date.now() / 1000);
        const h = utf8ToBase64(JSON.stringify({ alg: 'HS256', typ: 'JWT' }), true);
        const p = utf8ToBase64(JSON.stringify({
            sub: 'fuiomk@BNE',
            role: 'ADMIN_SHRINE',
            stack: ['Kotlin', 'Spring Boot', 'KMP'],
            iat: now - 1800,
            exp: now + 86400 * 7,
            iss: 'gensokyo-auth',
        }), true);
        return { h, p, fallback: `${h}.${p}.dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk` };
    }

    async function buildSignedSampleJwt(secret = 'gensokyo-secret-key') {
        const { h, p, fallback } = buildSampleJwtParts();
        try {
            const sig = await signJwtHmac(`${h}.${p}`, 'HS256', secret, false);
            if (sig) return `${h}.${p}.${sig}`;
        } catch (_) {}
        return fallback;
    }

    function formatLocalDateTime(ms) {
        const d = new Date(ms);
        if (Number.isNaN(d.getTime())) return '无效日期';
        const pad = (n, w = 2) => String(n).padStart(w, '0');
        return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
    }

    function formatRelative(ms) {
        const diff = Math.round((ms - Date.now()) / 1000);
        const abs = Math.abs(diff);
        const suffix = diff >= 0 ? '后' : '前';
        if (abs < 60) return `${abs} 秒${suffix}`;
        if (abs < 3600) return `${Math.floor(abs / 60)} 分钟${suffix}`;
        if (abs < 86400) return `${Math.floor(abs / 3600)} 小时 ${Math.floor((abs % 3600) / 60)} 分${suffix}`;
        return `${Math.floor(abs / 86400)} 天 ${Math.floor((abs % 86400) / 3600)} 小时${suffix}`;
    }

    function initCodecTool() {
        let activeSub = getDraft('codec_sub', 'jwt');
        function setSubTab(target, save = true) {
            if (!['jwt', 'base64', 'url', 'unicode'].includes(target)) target = 'jwt';
            activeSub = target;
            document.querySelectorAll('#codecSubSeg .wb-seg-btn').forEach((b) => {
                const on = b.dataset.codec === target;
                b.classList.toggle('is-active', on);
                b.setAttribute('aria-selected', String(on));
            });
            document.querySelectorAll('#panel-codec .wb-subpanel').forEach((p) => {
                p.classList.toggle('is-active', p.id === `codec-${target}`);
            });
            if (save) setDraft('codec_sub', target);
        }
        jumpToSubMode.codec = (sub) => setSubTab(sub);

        $('codecSubSeg')?.addEventListener('click', (e) => {
            const btn = e.target.closest('[data-codec]');
            if (btn) setSubTab(btn.dataset.codec);
        });

        // 2.1 JWT
        const jwtInput = $('jwtInput');
        const jwtVisual = $('jwtVisual');
        const jwtH = $('jwtHeaderOut');
        const jwtP = $('jwtPayloadOut');
        const jwtExp = $('jwtExpBadge');
        const jwtClaims = $('jwtClaimsGrid');
        const jwtSecretInput = $('jwtSecretInput');
        const jwtSecretB64 = $('jwtSecretB64');
        const jwtSigBadge = $('jwtSigBadge');
        let jwtVerifySeq = 0;

        async function verifyJwtSignature(parts, alg) {
            if (!jwtSigBadge) return;
            const seq = ++jwtVerifySeq;
            const upperAlg = String(alg || '').toUpperCase();
            if (!JWT_HMAC_MAP[upperAlg]) {
                jwtSigBadge.textContent = upperAlg ? `${upperAlg} 暂仅解析` : '未知算法';
                jwtSigBadge.className = 'wb-badge';
                return;
            }
            const secret = jwtSecretInput?.value || '';
            if (!secret) {
                jwtSigBadge.textContent = '输入密钥以验签';
                jwtSigBadge.className = 'wb-badge';
                return;
            }
            try {
                const expected = await signJwtHmac(`${parts[0]}.${parts[1]}`, upperAlg, secret, Boolean(jwtSecretB64?.checked));
                if (seq !== jwtVerifySeq) return;
                if (!expected) {
                    jwtSigBadge.textContent = '环境不支持 WebCrypto';
                    jwtSigBadge.className = 'wb-badge is-warn';
                    return;
                }
                if (expected === parts[2]) {
                    jwtSigBadge.textContent = `签名有效 (${upperAlg})`;
                    jwtSigBadge.className = 'wb-badge is-ok';
                } else {
                    jwtSigBadge.textContent = `签名不匹配 (${upperAlg})`;
                    jwtSigBadge.className = 'wb-badge is-err';
                }
            } catch (_) {
                if (seq !== jwtVerifySeq) return;
                jwtSigBadge.textContent = '密钥格式无效';
                jwtSigBadge.className = 'wb-badge is-err';
            }
        }

        function parseJwt() {
            const raw = (jwtInput?.value || '').trim().replace(/^Bearer\s+/i, '');
            if (!raw) {
                jwtVisual.innerHTML = '<span style="color:var(--k-ink-3)">等待输入 JWT…</span>';
                jwtH.textContent = '';
                jwtP.textContent = '';
                jwtExp.textContent = '—';
                jwtExp.className = 'wb-badge';
                jwtClaims.innerHTML = '';
                if (jwtSigBadge) { jwtSigBadge.textContent = '等待 Token'; jwtSigBadge.className = 'wb-badge'; }
                return;
            }
            const parts = raw.split('.');
            if (parts.length !== 3) {
                jwtVisual.innerHTML = `<span style="color:#fb7185">格式不完整：JWT 应包含 3 段（当前检测到 ${parts.length} 段）</span>`;
                jwtH.textContent = '';
                jwtP.textContent = '';
                jwtExp.textContent = '格式错误';
                jwtExp.className = 'wb-badge is-err';
                jwtClaims.innerHTML = '';
                if (jwtSigBadge) { jwtSigBadge.textContent = '格式错误'; jwtSigBadge.className = 'wb-badge is-err'; }
                return;
            }
            jwtVisual.innerHTML = `<span class="jwt-part-h">${esc(parts[0])}</span><span class="jwt-dot">.</span><span class="jwt-part-p">${esc(parts[1])}</span><span class="jwt-dot">.</span><span class="jwt-part-s">${esc(parts[2])}</span>`;

            try {
                const headerObj = JSON.parse(base64ToUtf8(parts[0]));
                const payloadObj = JSON.parse(base64ToUtf8(parts[1]));
                jwtH.innerHTML = highlightJson(JSON.stringify(headerObj, null, 2));
                jwtP.innerHTML = highlightJson(JSON.stringify(payloadObj, null, 2));

                verifyJwtSignature(parts, headerObj.alg);

                const claims = [];
                if (headerObj.alg) claims.push(['算法 (alg)', headerObj.alg]);
                if (payloadObj.sub) claims.push(['主体 (sub)', payloadObj.sub]);
                if (payloadObj.iss) claims.push(['签发者 (iss)', payloadObj.iss]);
                if (payloadObj.aud) claims.push(['受众 (aud)', Array.isArray(payloadObj.aud) ? payloadObj.aud.join(', ') : String(payloadObj.aud)]);
                if (typeof payloadObj.iat === 'number') claims.push(['签发时间 (iat)', `${formatLocalDateTime(payloadObj.iat * 1000)} (${formatRelative(payloadObj.iat * 1000)})`]);
                if (typeof payloadObj.nbf === 'number') claims.push(['生效时间 (nbf)', formatLocalDateTime(payloadObj.nbf * 1000)]);
                if (typeof payloadObj.exp === 'number') {
                    const expMs = payloadObj.exp * 1000;
                    const expired = expMs < Date.now();
                    jwtExp.textContent = expired ? `已过期 (${formatRelative(expMs)})` : `有效 (${formatRelative(expMs)})`;
                    jwtExp.className = expired ? 'wb-badge is-err' : 'wb-badge is-ok';
                    claims.push(['过期时间 (exp)', formatLocalDateTime(expMs)]);
                } else {
                    jwtExp.textContent = '无过期字段';
                    jwtExp.className = 'wb-badge';
                }

                jwtClaims.innerHTML = claims.map(([k, v]) => `
                    <button type="button" class="wb-kv-card" data-copy-raw="${esc(v)}" title="点击复制">
                        <span class="wb-kv-k">${esc(k)}</span>
                        <span class="wb-kv-v">${esc(v)}</span>
                    </button>
                `).join('');
            } catch (err) {
                jwtH.textContent = `// 解码失败: ${err.message}`;
                jwtP.textContent = '';
                jwtExp.textContent = '解码失败';
                jwtExp.className = 'wb-badge is-err';
                jwtClaims.innerHTML = '';
                if (jwtSigBadge) { jwtSigBadge.textContent = '解码失败'; jwtSigBadge.className = 'wb-badge is-err'; }
            }
        }

        jwtClaims?.addEventListener('click', (e) => {
            const card = e.target.closest('[data-copy-raw]');
            if (card) copyText(card.dataset.copyRaw);
        });

        jwtInput?.addEventListener('input', () => { setDraft('jwt_in', jwtInput.value); parseJwt(); });
        jwtSecretInput?.addEventListener('input', () => { setDraft('jwt_secret', jwtSecretInput.value); parseJwt(); });
        jwtSecretB64?.addEventListener('change', () => { setDraft('jwt_secret_b64', jwtSecretB64.checked); parseJwt(); });

        $('jwtResignBtn')?.addEventListener('click', async () => {
            const raw = (jwtInput?.value || '').trim().replace(/^Bearer\s+/i, '');
            const secret = jwtSecretInput?.value || '';
            if (!secret) { showToast('请先输入 HMAC 密钥'); return; }
            const parts = raw.split('.');
            if (parts.length < 2) { showToast('请先输入有效的 JWT（至少包含 Header.Payload）'); return; }
            try {
                const headerObj = JSON.parse(base64ToUtf8(parts[0]));
                const alg = JWT_HMAC_MAP[String(headerObj.alg || '').toUpperCase()] ? String(headerObj.alg).toUpperCase() : 'HS256';
                if (headerObj.alg !== alg) {
                    headerObj.alg = alg;
                    parts[0] = utf8ToBase64(JSON.stringify(headerObj), true);
                }
                const sig = await signJwtHmac(`${parts[0]}.${parts[1]}`, alg, secret, Boolean(jwtSecretB64?.checked));
                if (!sig) { showToast('当前环境不支持 WebCrypto 签名'); return; }
                jwtInput.value = `${parts[0]}.${parts[1]}.${sig}`;
                setDraft('jwt_in', jwtInput.value);
                parseJwt();
                showToast(`已使用 ${alg} 重新签发 JWT`);
            } catch (_) {
                showToast('无法签名：请检查 Header/Payload 及密钥格式');
            }
        });

        $('jwtSampleBtn')?.addEventListener('click', async () => {
            const sec = jwtSecretInput?.value || 'gensokyo-secret-key';
            jwtInput.value = await buildSignedSampleJwt(sec);
            setDraft('jwt_in', jwtInput.value);
            parseJwt();
            showToast('已生成已签名示例 Token');
        });
        $('jwtClearBtn')?.addEventListener('click', () => { jwtInput.value = ''; setDraft('jwt_in', ''); parseJwt(); });

        // 2.2 Base64
        const b64Plain = $('b64Plain');
        const b64Encoded = $('b64Encoded');
        const b64UrlSafe = $('b64UrlSafe');
        const b64Status = $('b64Status');
        const b64Meta = $('b64Meta');

        function updateB64Meta() {
            if (!b64Meta) return;
            const bytes = new TextEncoder().encode(b64Plain?.value || '').length;
            const chars = (b64Encoded?.value || '').length;
            b64Meta.textContent = `${bytes} B → ${chars} chars`;
        }
        function encodeB64() {
            try {
                b64Encoded.value = b64Plain.value ? utf8ToBase64(b64Plain.value, b64UrlSafe.checked) : '';
                b64Status.textContent = '编码成功';
                b64Status.className = 'wb-badge is-ok';
            } catch (_) {
                b64Status.textContent = '编码异常';
                b64Status.className = 'wb-badge is-err';
            }
            updateB64Meta();
            setDraft('b64_plain', b64Plain.value);
        }
        function decodeB64() {
            if (!b64Encoded.value.trim()) {
                b64Plain.value = '';
                b64Status.textContent = '双向同步';
                b64Status.className = 'wb-badge';
                updateB64Meta();
                return;
            }
            try {
                b64Plain.value = base64ToUtf8(b64Encoded.value);
                b64Status.textContent = '解码成功';
                b64Status.className = 'wb-badge is-ok';
                setDraft('b64_plain', b64Plain.value);
            } catch (_) {
                b64Status.textContent = '非法 Base64';
                b64Status.className = 'wb-badge is-err';
            }
            updateB64Meta();
        }
        b64Plain?.addEventListener('input', encodeB64);
        b64Encoded?.addEventListener('input', decodeB64);
        b64UrlSafe?.addEventListener('change', () => { setDraft('b64_safe', b64UrlSafe.checked); encodeB64(); });
        $('b64SampleBtn')?.addEventListener('click', () => { b64Plain.value = '幻想乡 · Kotlin & Spring Boot 开发者工具台'; encodeB64(); });
        $('b64ClearBtn')?.addEventListener('click', () => {
            b64Plain.value = '';
            b64Encoded.value = '';
            b64Status.textContent = '双向同步';
            b64Status.className = 'wb-badge';
            updateB64Meta();
            setDraft('b64_plain', '');
        });

        // 2.3 URL & Query
        const urlPlain = $('urlPlain');
        const urlEncoded = $('urlEncoded');
        const urlTable = $('urlParamsTable');
        const urlCount = $('urlParamCount');
        let lastQueryEntries = [];

        function renderQueryTable(raw) {
            const s = raw.trim();
            let params = null;
            try {
                if (/^https?:\/\//i.test(s)) {
                    params = new URL(s).searchParams;
                } else if (s.includes('?')) {
                    params = new URLSearchParams(s.slice(s.indexOf('?') + 1));
                } else if (s.includes('=')) {
                    params = new URLSearchParams(s);
                }
            } catch (_) {}

            lastQueryEntries = params ? [...params.entries()] : [];
            if (urlCount) urlCount.textContent = `${lastQueryEntries.length} params`;
            if (!lastQueryEntries.length) {
                urlTable.innerHTML = '<div class="wb-empty">未检测到 Query 参数（输入带 ?a=1&amp;b=2 的链接即可自动拆解）</div>';
                return;
            }
            urlTable.innerHTML = `<table class="wb-table"><thead><tr><th>KEY</th><th>VALUE</th></tr></thead><tbody>${lastQueryEntries.map(([k, v]) => `<tr><td class="is-copyable" data-copy-raw="${esc(k)}" title="点击复制 Key">${esc(k)}</td><td class="is-copyable" data-copy-raw="${esc(v)}" title="点击复制 Value">${esc(v)}</td></tr>`).join('')}</tbody></table>`;
        }

        urlTable?.addEventListener('click', (e) => {
            const cell = e.target.closest('[data-copy-raw]');
            if (cell) copyText(cell.dataset.copyRaw);
        });
        $('urlCopyJsonBtn')?.addEventListener('click', (e) => {
            if (!lastQueryEntries.length) { showToast('当前无可导出的 Query 参数'); return; }
            const obj = {};
            lastQueryEntries.forEach(([k, v]) => {
                if (Object.prototype.hasOwnProperty.call(obj, k)) {
                    obj[k] = Array.isArray(obj[k]) ? [...obj[k], v] : [obj[k], v];
                } else {
                    obj[k] = v;
                }
            });
            copyText(JSON.stringify(obj, null, 2), e.currentTarget);
        });

        urlPlain?.addEventListener('input', () => {
            urlEncoded.value = encodeURIComponent(urlPlain.value);
            renderQueryTable(urlPlain.value);
            setDraft('url_plain', urlPlain.value);
        });
        urlEncoded?.addEventListener('input', () => {
            try {
                urlPlain.value = decodeURIComponent(urlEncoded.value);
                renderQueryTable(urlPlain.value);
                setDraft('url_plain', urlPlain.value);
            } catch (_) {}
        });
        $('urlSampleBtn')?.addEventListener('click', () => {
            urlPlain.value = 'https://yukiom.us.ci/api/spell?character=博丽灵梦&stage=6&focus=true&tag=红魔乡';
            urlEncoded.value = encodeURIComponent(urlPlain.value);
            renderQueryTable(urlPlain.value);
            setDraft('url_plain', urlPlain.value);
        });

        // 2.4 Unicode / HTML
        const escPlain = $('escPlain');
        const escEncoded = $('escEncoded');
        let escMode = getDraft('esc_mode', 'unicode');

        function toUnicode(s) {
            let out = '';
            for (let i = 0; i < s.length; i++) {
                const code = s.charCodeAt(i);
                out += code > 127 ? '\\u' + code.toString(16).padStart(4, '0') : s[i];
            }
            return out;
        }
        function fromUnicode(s) {
            return s.replace(/\\u([0-9a-fA-F]{4})/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
        }
        function toHtmlEnt(s) {
            return s.replace(/[&<>"']/g, (c) => ESC_MAP[c]);
        }
        function fromHtmlEnt(s) {
            const ta = document.createElement('textarea');
            ta.innerHTML = s;
            return ta.value;
        }
        function syncEscForward() {
            escEncoded.value = escMode === 'unicode' ? toUnicode(escPlain.value) : toHtmlEnt(escPlain.value);
            setDraft('esc_plain', escPlain.value);
        }
        function syncEscBack() {
            escPlain.value = escMode === 'unicode' ? fromUnicode(escEncoded.value) : fromHtmlEnt(escEncoded.value);
            setDraft('esc_plain', escPlain.value);
        }

        $('escModeSeg')?.addEventListener('click', (e) => {
            const btn = e.target.closest('[data-esc-mode]');
            if (!btn) return;
            escMode = btn.dataset.escMode;
            document.querySelectorAll('#escModeSeg .wb-seg-btn').forEach((b) => b.classList.toggle('is-active', b === btn));
            setDraft('esc_mode', escMode);
            syncEscForward();
        });
        escPlain?.addEventListener('input', syncEscForward);
        escEncoded?.addEventListener('input', syncEscBack);

        primaryOutputGetters.codec = () => {
            if (activeSub === 'jwt') return jwtP?.textContent || jwtInput?.value || '';
            if (activeSub === 'base64') return b64Encoded?.value || '';
            if (activeSub === 'url') return urlEncoded?.value || '';
            return escEncoded?.value || '';
        };

        async function loadDefaults() {
            setSubTab('jwt', false);
            if (jwtSecretInput) jwtSecretInput.value = 'gensokyo-secret-key';
            if (jwtSecretB64) jwtSecretB64.checked = false;
            if (jwtInput) { jwtInput.value = await buildSignedSampleJwt('gensokyo-secret-key'); parseJwt(); }
            if (b64UrlSafe) b64UrlSafe.checked = false;
            if (b64Plain) { b64Plain.value = 'Done is better than perfect. 幻想乡'; encodeB64(); }
            if (urlPlain) {
                urlPlain.value = 'https://yukiom.us.ci/api/spell?character=博丽灵梦&stage=6&focus=true';
                urlEncoded.value = encodeURIComponent(urlPlain.value);
                renderQueryTable(urlPlain.value);
            }
            if (escPlain) { escPlain.value = '幻想乡 <Gensokyo> & "Kotlin"'; syncEscForward(); }
        }
        toolResetters.push(loadDefaults);

        // 恢复草稿或初始化默认
        setSubTab(activeSub, false);
        if (jwtSecretInput) jwtSecretInput.value = getDraft('jwt_secret', 'gensokyo-secret-key');
        if (jwtSecretB64) jwtSecretB64.checked = Boolean(getDraft('jwt_secret_b64', false));
        const savedJwt = getDraft('jwt_in', null);
        if (jwtInput) {
            if (savedJwt !== null) {
                jwtInput.value = savedJwt;
                parseJwt();
            } else {
                buildSignedSampleJwt(jwtSecretInput?.value || 'gensokyo-secret-key').then((tok) => {
                    if (!jwtInput.value) {
                        jwtInput.value = tok;
                        parseJwt();
                    }
                });
            }
        }
        if (b64UrlSafe) b64UrlSafe.checked = Boolean(getDraft('b64_safe', false));
        if (b64Plain) {
            b64Plain.value = getDraft('b64_plain', 'Done is better than perfect. 幻想乡');
            encodeB64();
        }
        if (urlPlain) {
            urlPlain.value = getDraft('url_plain', 'https://yukiom.us.ci/api/spell?character=博丽灵梦&stage=6&focus=true');
            urlEncoded.value = encodeURIComponent(urlPlain.value);
            renderQueryTable(urlPlain.value);
        }
        if (escPlain) {
            document.querySelectorAll('#escModeSeg .wb-seg-btn').forEach((b) => b.classList.toggle('is-active', b.dataset.escMode === escMode));
            escPlain.value = getDraft('esc_plain', '幻想乡 <Gensokyo> & "Kotlin"');
            syncEscForward();
        }
    }

    /* =====================================================================
       3. 正则实时实验室
       ===================================================================== */
    const REGEX_PRESETS = {
        email: {
            pattern: '(?<user>[\\w.+-]+)@(?<host>[\\w-]+(?:\\.[\\w-]+)+)',
            flags: 'gm',
            text: 'fuiomk@bne.dev\nreimu.hakurei@gensokyo.jp\ninvalid@localhost\nmarisa+spark@forest.magic.org',
            replace: '[$<user>] @ $<host>',
        },
        ipv4: {
            pattern: '\\b(?:(?:25[0-5]|2[0-4]\\d|[01]?\\d\\d?)\\.){3}(?:25[0-5]|2[0-4]\\d|[01]?\\d\\d?)\\b',
            flags: 'g',
            text: 'Local: 127.0.0.1\nLAN: 192.168.1.205\nDNS: 1.1.1.1 / 8.8.8.8\nInvalid: 999.10.0.1',
            replace: '[IP:$&]',
        },
        url: {
            pattern: 'https?:\\/\\/[\\w.-]+(?::\\d+)?(?:\\/[^\\s]*)?',
            flags: 'gi',
            text: 'Portal: https://yukiom.us.ci/index.html\nLocal dev: http://localhost:8080/api/v1/health\nDocs: https://kotlinlang.org/docs/home.html',
            replace: '<a href="$&">$&</a>',
        },
        kotlinVal: {
            pattern: '(?<mod>val|var)\\s+(?<name>[a-zA-Z_]\\w*)\\s*:\\s*(?<type>[A-Za-z0-9_<>?]+)',
            flags: 'gm',
            text: 'data class Player(\n    val name: String,\n    var power: Double,\n    val spellCards: List<String>?\n)',
            replace: '$<name> ($<type>)',
        },
        date: {
            pattern: '(?<year>\\d{4})-(?<month>0[1-9]|1[0-2])-(?<day>0[1-9]|[12]\\d|3[01])',
            flags: 'g',
            text: 'Log 1: 2026-05-29 23:15:04\nLog 2: 2026-12-15 00:48:00\nInvalid: 2026-13-45',
            replace: '$<year>年$<month>月$<day>日',
        },
        semver: {
            pattern: 'v?(?<major>0|[1-9]\\d*)\\.(?<minor>0|[1-9]\\d*)\\.(?<patch>0|[1-9]\\d*)(?:-(?<pre>[0-9A-Za-z.-]+))?',
            flags: 'g',
            text: 'Kotlin 2.1.20\nSpring Boot v3.4.2-RC1\nCompose 1.8.0-beta02\nInvalid 01.2.3',
            replace: 'v$<major>.$<minor>.$<patch>',
        },
        phone: {
            pattern: '(?<!\\d)(?<prefix>1[3-9]\\d)(?<mid>\\d{4})(?<tail>\\d{4})(?!\\d)',
            flags: 'g',
            text: '联系：13800138000 / 19912345678\n无效：12800138000 / 138001380001',
            replace: '$<prefix>****$<tail>',
        },
        cn: {
            pattern: '[\\u4e00-\\u9fa5]+',
            flags: 'g',
            text: '幻想乡 Nocturne Gensokyo — Kotlin 2.0 河童工坊',
            replace: '「$&」',
        },
    };

    function initRegexTool() {
        const patInput = $('regexPattern');
        const textInput = $('regexTestInput');
        const hlOut = $('regexHighlightOut');
        const tableOut = $('regexMatchesTable');
        const repInput = $('regexReplaceInput');
        const repOut = $('regexReplaceOut');
        const status = $('regexStatusBadge');
        const execMeta = $('regexExecMeta');
        const summary = $('regexMatchSummary');
        if (!patInput || !textInput) return;

        let lastMatches = [];

        function getFlags() {
            return [...document.querySelectorAll('#regexFlags .flag-btn.is-on')].map((b) => b.dataset.flag).join('');
        }
        function setFlags(flagStr) {
            document.querySelectorAll('#regexFlags .flag-btn').forEach((b) => {
                b.classList.toggle('is-on', flagStr.includes(b.dataset.flag));
            });
        }

        function run() {
            const pat = patInput.value;
            const text = textInput.value;
            const flags = getFlags();

            if (!pat) {
                lastMatches = [];
                status.textContent = '等待输入';
                status.className = 'wb-badge';
                hlOut.textContent = text;
                tableOut.innerHTML = '<div class="wb-empty">输入正则表达式即可实时查看匹配结果与分组</div>';
                repOut.textContent = text;
                summary.textContent = '0 matches';
                return;
            }

            let rx;
            const t0 = performance.now();
            try {
                rx = new RegExp(pat, flags);
            } catch (err) {
                lastMatches = [];
                status.textContent = '正则无效';
                status.className = 'wb-badge is-err';
                hlOut.innerHTML = `<span style="color:#fb7185">${esc(err.message)}</span>`;
                tableOut.innerHTML = '<div class="wb-empty">请修正正则表达式语法</div>';
                repOut.textContent = '';
                summary.textContent = 'syntax error';
                return;
            }

            const matches = [];
            const MAX_MATCHES = 300;
            if (flags.includes('g')) {
                let m;
                while ((m = rx.exec(text)) !== null && matches.length < MAX_MATCHES) {
                    matches.push({ index: m.index, text: m[0], groups: m.slice(1), named: m.groups || null });
                    if (m[0].length === 0) rx.lastIndex++;
                }
            } else {
                const m = rx.exec(text);
                if (m) matches.push({ index: m.index, text: m[0], groups: m.slice(1), named: m.groups || null });
            }
            lastMatches = matches;
            const elapsed = (performance.now() - t0).toFixed(2);
            execMeta.textContent = `${elapsed} ms`;
            status.textContent = `${matches.length}${matches.length >= MAX_MATCHES ? '+' : ''} 匹配`;
            status.className = matches.length ? 'wb-badge is-ok' : 'wb-badge';
            summary.textContent = `${matches.length} matches`;

            // 高亮渲染
            if (!matches.length) {
                hlOut.textContent = text;
            } else {
                let cursor = 0;
                let html = '';
                matches.forEach((m, idx) => {
                    if (m.index > cursor) html += esc(text.slice(cursor, m.index));
                    const end = m.index + m.text.length;
                    const cls = idx % 2 === 1 ? 'rx-mark is-alt' : 'rx-mark';
                    html += `<mark class="${cls}" data-match-idx="${idx}" title="Match #${idx + 1} [${m.index}, ${end}]">${esc(m.text || '∅')}</mark>`;
                    cursor = Math.max(cursor, end);
                });
                if (cursor < text.length) html += esc(text.slice(cursor));
                hlOut.innerHTML = html;
            }

            // 表格渲染（点击行可定位并高亮对应匹配）
            if (!matches.length) {
                tableOut.innerHTML = '<div class="wb-empty">暂无匹配项</div>';
            } else {
                tableOut.innerHTML = `<table class="wb-table"><thead><tr><th>#</th><th>位置</th><th>匹配文本</th><th>捕获分组</th></tr></thead><tbody>${matches.map((m, idx) => {
                    const gParts = [];
                    if (m.named) {
                        Object.entries(m.named).forEach(([k, v]) => gParts.push(`${k}=${v ?? 'undefined'}`));
                    } else {
                        m.groups.forEach((v, gi) => gParts.push(`$${gi + 1}=${v ?? 'undefined'}`));
                    }
                    return `<tr class="is-clickable" data-focus-match="${idx}" title="点击定位高亮"><td>${idx + 1}</td><td>${m.index}–${m.index + m.text.length}</td><td>${esc(m.text)}</td><td>${esc(gParts.join(' · ') || '—')}</td></tr>`;
                }).join('')}</tbody></table>`;
            }

            // 替换预览
            try {
                const repRx = new RegExp(pat, flags);
                repOut.textContent = repInput.value ? text.replace(repRx, repInput.value) : text;
            } catch (_) {
                repOut.textContent = text;
            }
        }

        primaryOutputGetters.regex = () => repOut?.textContent || lastMatches.map((m) => m.text).join('\n');

        tableOut?.addEventListener('click', (e) => {
            const row = e.target.closest('[data-focus-match]');
            if (!row) return;
            const idx = row.dataset.focusMatch;
            hlOut?.querySelectorAll('.rx-mark.is-focused').forEach((el) => el.classList.remove('is-focused'));
            const mark = hlOut?.querySelector(`[data-match-idx="${idx}"]`);
            if (mark) {
                mark.classList.add('is-focused');
                mark.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
            }
        });

        $('regexExtractBtn')?.addEventListener('click', (e) => {
            if (!lastMatches.length) { showToast('当前没有可提取的匹配项'); return; }
            copyText(lastMatches.map((m) => m.text).join('\n'), e.currentTarget);
        });

        $('regexFlags')?.addEventListener('click', (e) => {
            const btn = e.target.closest('.flag-btn');
            if (!btn) return;
            btn.classList.toggle('is-on');
            setDraft('rx_flags', getFlags());
            run();
        });

        $('regexPresets')?.addEventListener('click', (e) => {
            const chip = e.target.closest('[data-preset]');
            if (!chip) return;
            const p = REGEX_PRESETS[chip.dataset.preset];
            if (!p) return;
            patInput.value = p.pattern;
            setFlags(p.flags);
            textInput.value = p.text;
            repInput.value = p.replace;
            setDraft('rx_pat', p.pattern);
            setDraft('rx_flags', p.flags);
            setDraft('rx_text', p.text);
            setDraft('rx_rep', p.replace);
            run();
        });

        $('regexCopyKtBtn')?.addEventListener('click', () => {
            const pat = patInput.value;
            const flags = getFlags();
            const ktOpts = [];
            if (flags.includes('i')) ktOpts.push('RegexOption.IGNORE_CASE');
            if (flags.includes('m')) ktOpts.push('RegexOption.MULTILINE');
            if (flags.includes('s')) ktOpts.push('RegexOption.DOT_MATCHES_ALL');
            const snippet = ktOpts.length
                ? `Regex("""${pat}""", setOf(${ktOpts.join(', ')}))`
                : `Regex("""${pat}""")`;
            copyText(snippet);
        });

        $('regexClearTextBtn')?.addEventListener('click', () => { textInput.value = ''; setDraft('rx_text', ''); run(); });

        patInput.addEventListener('input', () => { setDraft('rx_pat', patInput.value); run(); });
        textInput.addEventListener('input', () => { setDraft('rx_text', textInput.value); run(); });
        repInput.addEventListener('input', () => { setDraft('rx_rep', repInput.value); run(); });

        function restoreDefault() {
            const def = REGEX_PRESETS.email;
            patInput.value = def.pattern;
            setFlags(def.flags);
            textInput.value = def.text;
            repInput.value = def.replace;
            run();
        }
        toolResetters.push(restoreDefault);

        const def = REGEX_PRESETS.email;
        patInput.value = getDraft('rx_pat', def.pattern);
        setFlags(getDraft('rx_flags', def.flags));
        textInput.value = getDraft('rx_text', def.text);
        repInput.value = getDraft('rx_rep', def.replace);
        run();
    }

    /* =====================================================================
       4. 时间戳 & Cron 表达式（5 位 Linux + 6 位 Spring）
       ===================================================================== */
    const DOW_MAP = { SUN: 0, MON: 1, TUE: 2, WED: 3, THU: 4, FRI: 5, SAT: 6 };
    const MON_MAP = { JAN: 1, FEB: 2, MAR: 3, APR: 4, MAY: 5, JUN: 6, JUL: 7, AUG: 8, SEP: 9, OCT: 10, NOV: 11, DEC: 12 };

    function parseCronField(expr, min, max, nameMap = null, isDow = false) {
        const clean = String(expr).trim().toUpperCase();
        if (clean === '*' || clean === '?') {
            const set = new Set();
            for (let i = min; i <= max; i++) set.add(i);
            return { set, isWild: true };
        }
        const set = new Set();
        const normVal = (token) => {
            if (nameMap && token in nameMap) return nameMap[token];
            if (!/^\d+$/.test(token)) throw new Error(`无法识别字段值 "${token}"`);
            let n = parseInt(token, 10);
            if (isDow && n === 7) n = 0;
            if (n < min || n > max) throw new Error(`数值 ${n} 超出范围 [${min}..${max}]`);
            return n;
        };

        clean.split(',').forEach((part) => {
            const [rangePart, stepPart] = part.split('/');
            const step = stepPart !== undefined ? parseInt(stepPart, 10) : 1;
            if (!Number.isInteger(step) || step <= 0) throw new Error(`步长 "${stepPart}" 无效`);

            let start, end;
            if (rangePart === '*' || rangePart === '?') {
                start = min;
                end = max;
            } else if (rangePart.includes('-')) {
                const [a, b] = rangePart.split('-');
                start = normVal(a);
                end = normVal(b);
                if (start > end) throw new Error(`区间 ${start}-${end} 起始大于结束`);
            } else {
                start = normVal(rangePart);
                end = stepPart !== undefined ? max : start;
            }
            for (let v = start; v <= end; v += step) set.add(v);
        });

        if (!set.size) throw new Error(`字段 "${expr}" 未匹配任何值`);
        return { set, isWild: false };
    }

    function computeCronNext(expr, count = 8) {
        const parts = expr.trim().split(/\s+/).filter(Boolean);
        if (parts.length !== 5 && parts.length !== 6) {
            throw new Error('Cron 必须为 5 位（Linux：分 时 日 月 周）或 6 位（Spring：秒 分 时 日 月 周）');
        }
        const isSpring = parts.length === 6;
        const [secE, minE, hourE, domE, monE, dowE] = isSpring ? parts : ['0', ...parts];

        const sec = parseCronField(secE, 0, 59);
        const min = parseCronField(minE, 0, 59);
        const hour = parseCronField(hourE, 0, 23);
        const dom = parseCronField(domE, 1, 31);
        const mon = parseCronField(monE, 1, 12, MON_MAP);
        const dow = parseCronField(dowE, 0, 6, DOW_MAP, true);

        const results = [];
        const d = new Date();
        d.setMilliseconds(0);
        d.setSeconds(d.getSeconds() + 1);

        const maxYear = d.getFullYear() + 5;
        let guard = 0;

        while (results.length < count && d.getFullYear() <= maxYear && guard++ < 500000) {
            if (!mon.set.has(d.getMonth() + 1)) {
                d.setMonth(d.getMonth() + 1, 1);
                d.setHours(0, 0, 0, 0);
                continue;
            }
            const dayMatch = (!dom.isWild && !dow.isWild)
                ? (dom.set.has(d.getDate()) || dow.set.has(d.getDay()))
                : (dom.set.has(d.getDate()) && dow.set.has(d.getDay()));
            if (!dayMatch) {
                d.setDate(d.getDate() + 1);
                d.setHours(0, 0, 0, 0);
                continue;
            }
            if (!hour.set.has(d.getHours())) {
                d.setHours(d.getHours() + 1, 0, 0, 0);
                continue;
            }
            if (!min.set.has(d.getMinutes())) {
                d.setMinutes(d.getMinutes() + 1, 0, 0);
                continue;
            }
            if (!sec.set.has(d.getSeconds())) {
                d.setSeconds(d.getSeconds() + 1, 0);
                continue;
            }
            results.push(new Date(d.getTime()));
            d.setSeconds(d.getSeconds() + 1, 0);
        }

        const descParts = [];
        if (monE !== '*') descParts.push(`${monE} 月`);
        if (dowE !== '*' && dowE !== '?') descParts.push(`周 ${dowE}`);
        else if (domE !== '*' && domE !== '?') descParts.push(`每月 ${domE} 日`);
        else descParts.push('每天');
        descParts.push(`${hourE === '*' ? '每小时' : `${hourE} 时`} · ${minE === '*' ? '每分' : `${minE} 分`}${isSpring ? ` · ${secE} 秒` : ''}`);

        return { isSpring, summary: descParts.join(' '), results };
    }

    function describeCronSlot(raw, label) {
        const s = String(raw || '').trim().toUpperCase();
        if (s === '*' || s === '?') return `任意${label}`;
        if (/^\*\/(\d+)$/.test(s)) return `每 ${RegExp.$1} ${label}`;
        if (/^(\d+)-(\d+)$/.test(s)) return `${RegExp.$1} 至 ${RegExp.$2}`;
        if (s.includes(',')) return `指定 ${s.split(',').length} 项`;
        return `第 ${s} ${label}`;
    }

    function formatInTimeZone(ms, tz) {
        if (!tz || tz === 'local') return formatLocalDateTime(ms);
        try {
            const d = new Date(ms);
            const parts = new Intl.DateTimeFormat('en-CA', {
                timeZone: tz,
                year: 'numeric', month: '2-digit', day: '2-digit',
                hour: '2-digit', minute: '2-digit', second: '2-digit',
                hour12: false,
            }).formatToParts(d);
            const map = {};
            parts.forEach((p) => { map[p.type] = p.value; });
            return `${map.year}-${map.month}-${map.day} ${map.hour === '24' ? '00' : map.hour}:${map.minute}:${map.second}`;
        } catch (_) {
            return formatLocalDateTime(ms);
        }
    }

    function initTimeTool() {
        let clockPaused = false;
        const liveLocal = $('liveLocalTime');
        const liveSec = $('liveUnixSec');
        const liveMs = $('liveUnixMs');
        const liveIso = $('liveIsoTime');

        function tickClock() {
            if (clockPaused) return;
            const now = Date.now();
            if (liveLocal) liveLocal.textContent = formatLocalDateTime(now);
            if (liveSec) liveSec.textContent = String(Math.floor(now / 1000));
            if (liveMs) liveMs.textContent = String(now);
            if (liveIso) liveIso.textContent = new Date(now).toISOString().replace(/\.\d{3}Z$/, 'Z');
        }
        tickClock();
        setInterval(tickClock, 500);

        $('clockPauseBtn')?.addEventListener('click', (e) => {
            clockPaused = !clockPaused;
            e.currentTarget.textContent = clockPaused ? '继续时钟' : '暂停时钟';
            if (!clockPaused) tickClock();
        });
        $('copyLiveSec')?.addEventListener('click', () => copyText(liveSec.textContent));
        $('copyLiveMs')?.addEventListener('click', () => copyText(liveMs.textContent));
        $('copyLiveIso')?.addEventListener('click', () => copyText(liveIso.textContent));

        // 时间戳互转
        const tsInput = $('tsInput');
        const tsGrid = $('tsResultGrid');
        const tsTzSelect = $('tsTzSelect');

        function parseTimestamp() {
            const raw = (tsInput?.value || '').trim();
            if (!raw) { tsGrid.innerHTML = ''; return; }
            let ms = NaN;
            if (/^-?\d{10}$/.test(raw)) ms = Number(raw) * 1000;
            else if (/^-?\d{13}$/.test(raw)) ms = Number(raw);
            else if (/^-?\d+$/.test(raw)) ms = Number(raw) * (raw.length <= 10 ? 1000 : 1);
            else {
                const normalized = raw.replace(/\//g, '-').replace(/^(\d{4}-\d{2}-\d{2})\s+(\d{2}:\d{2})/, '$1T$2');
                ms = Date.parse(normalized);
            }

            if (Number.isNaN(ms)) {
                tsGrid.innerHTML = `<div class="wb-kv-card"><span class="wb-kv-k">错误</span><span class="wb-kv-v" style="color:#fb7185">无法识别该时间格式</span></div>`;
                return;
            }
            const d = new Date(ms);
            const tz = tsTzSelect?.value || 'local';
            const tzLabel = tz === 'local' ? '本地时间' : `目标时区 (${tz})`;
            const weekdays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
            const rows = [
                [tzLabel, `${formatInTimeZone(ms, tz)}${tz === 'local' ? ` (${weekdays[d.getDay()]})` : ''}`],
                ['UTC 时间', d.toUTCString()],
                ['ISO-8601', d.toISOString()],
                ['Unix 秒 (s)', String(Math.floor(ms / 1000))],
                ['Unix 毫秒 (ms)', String(ms)],
                ['相对当前', formatRelative(ms)],
                ['Kotlin / Java', `Instant.ofEpochMilli(${ms}L)`],
            ];
            tsGrid.innerHTML = rows.map(([k, v], i) => `
                <button type="button" class="wb-kv-card${i === rows.length - 1 ? ' is-wide' : ''}" data-copy-raw="${esc(v)}" title="点击复制">
                    <span class="wb-kv-k">${esc(k)}</span>
                    <span class="wb-kv-v">${esc(v)}</span>
                </button>
            `).join('');
        }

        tsGrid?.addEventListener('click', (e) => {
            const card = e.target.closest('[data-copy-raw]');
            if (card) copyText(card.dataset.copyRaw);
        });
        tsInput?.addEventListener('input', () => { setDraft('ts_in', tsInput.value); parseTimestamp(); });
        tsTzSelect?.addEventListener('change', () => { setDraft('ts_tz', tsTzSelect.value); parseTimestamp(); });
        $('tsNowBtn')?.addEventListener('click', () => { tsInput.value = String(Date.now()); setDraft('ts_in', tsInput.value); parseTimestamp(); });
        $('tsMidnightBtn')?.addEventListener('click', () => {
            const d = new Date();
            d.setHours(0, 0, 0, 0);
            tsInput.value = String(d.getTime());
            setDraft('ts_in', tsInput.value);
            parseTimestamp();
        });

        // Cron
        const cronInput = $('cronInput');
        const cronBadge = $('cronKindBadge');
        const cronSummary = $('cronSummary');
        const cronNextList = $('cronNextList');
        const cronFieldsBar = $('cronFieldsBar');

        function renderCronFields(expr) {
            if (!cronFieldsBar) return;
            const parts = expr.trim().split(/\s+/).filter(Boolean);
            if (parts.length !== 5 && parts.length !== 6) {
                cronFieldsBar.innerHTML = '';
                return;
            }
            const defs = parts.length === 6
                ? [
                    { name: '秒', range: '0-59', min: 0, max: 59 },
                    { name: '分', range: '0-59', min: 0, max: 59 },
                    { name: '时', range: '0-23', min: 0, max: 23 },
                    { name: '日', range: '1-31', min: 1, max: 31 },
                    { name: '月', range: '1-12', min: 1, max: 12, map: MON_MAP },
                    { name: '周', range: '0-7', min: 0, max: 6, map: DOW_MAP, dow: true },
                ]
                : [
                    { name: '分', range: '0-59', min: 0, max: 59 },
                    { name: '时', range: '0-23', min: 0, max: 23 },
                    { name: '日', range: '1-31', min: 1, max: 31 },
                    { name: '月', range: '1-12', min: 1, max: 12, map: MON_MAP },
                    { name: '周', range: '0-7', min: 0, max: 6, map: DOW_MAP, dow: true },
                ];

            cronFieldsBar.innerHTML = defs.map((def, idx) => {
                const raw = parts[idx];
                let ok = true;
                let desc = describeCronSlot(raw, def.name);
                try {
                    parseCronField(raw, def.min, def.max, def.map || null, Boolean(def.dow));
                } catch (e) {
                    ok = false;
                    desc = e.message;
                }
                return `
                    <div class="cron-field-pill${ok ? '' : ' is-err'}">
                        <div class="cron-field-top"><span>${def.name}</span><span>${def.range}</span></div>
                        <div class="cron-field-val">${esc(raw)}</div>
                        <div class="cron-field-desc" title="${esc(desc)}">${esc(desc)}</div>
                    </div>
                `;
            }).join('');
        }

        function runCron() {
            const expr = (cronInput?.value || '').trim();
            renderCronFields(expr);
            if (!expr) {
                cronSummary.textContent = '请输入 5 位或 6 位 Cron 表达式';
                cronSummary.className = 'cron-summary';
                cronNextList.innerHTML = '';
                return;
            }
            try {
                const { isSpring, summary, results } = computeCronNext(expr, 8);
                cronBadge.textContent = isSpring ? '6 位 Spring' : '5 位 Linux';
                cronBadge.className = 'wb-badge is-ok';
                cronSummary.textContent = `触发规则：${summary}`;
                cronSummary.className = 'cron-summary';
                cronNextList.innerHTML = results.map((d, i) => `
                    <div class="cron-next-item">
                        <span><span class="cron-next-idx">#${i + 1}</span>${esc(formatLocalDateTime(d.getTime()))}</span>
                        <span class="cron-next-rel">${esc(formatRelative(d.getTime()))}</span>
                    </div>
                `).join('');
            } catch (err) {
                cronBadge.textContent = '表达式错误';
                cronBadge.className = 'wb-badge is-err';
                cronSummary.textContent = err.message;
                cronSummary.className = 'cron-summary is-err';
                cronNextList.innerHTML = '';
            }
        }

        primaryOutputGetters.time = () => liveSec?.textContent || '';

        cronInput?.addEventListener('input', () => { setDraft('cron_in', cronInput.value); runCron(); });
        $('cronPresets')?.addEventListener('click', (e) => {
            const chip = e.target.closest('[data-cron]');
            if (!chip) return;
            cronInput.value = chip.dataset.cron;
            setDraft('cron_in', cronInput.value);
            runCron();
        });

        function restoreDefault() {
            if (tsTzSelect) tsTzSelect.value = 'local';
            if (tsInput) { tsInput.value = String(Date.now()); parseTimestamp(); }
            if (cronInput) { cronInput.value = '0 0 3 * * *'; runCron(); }
        }
        toolResetters.push(restoreDefault);

        if (tsTzSelect) tsTzSelect.value = getDraft('ts_tz', 'local');
        if (tsInput) { tsInput.value = getDraft('ts_in', String(Date.now())); parseTimestamp(); }
        if (cronInput) { cronInput.value = getDraft('cron_in', '0 0 3 * * *'); runCron(); }
    }

    /* =====================================================================
       5. 哈希摘要 & 高熵随机凭据生成
       ===================================================================== */
    function bufToHex(buf, upper = false) {
        const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
        const hex = [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
        return upper ? hex.toUpperCase() : hex;
    }

    // 纯 JS RFC 1321 MD5（支持任意 Uint8Array / 文件字节流）
    const MD5_K = new Uint32Array(64);
    for (let i = 0; i < 64; i++) {
        MD5_K[i] = Math.floor(Math.abs(Math.sin(i + 1)) * 0x100000000) >>> 0;
    }
    const MD5_S = [
        7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22,
        5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20,
        4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23,
        6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21,
    ];

    function md5Bytes(input) {
        const msg = input instanceof Uint8Array ? input : new Uint8Array(input);
        const len = msg.length;
        const padLen = ((len + 8) >> 6) * 64 + 64;
        const buf = new Uint8Array(padLen);
        buf.set(msg);
        buf[len] = 0x80;

        const dv = new DataView(buf.buffer);
        const bitLenLo = (len * 8) >>> 0;
        const bitLenHi = Math.floor((len * 8) / 0x100000000) >>> 0;
        dv.setUint32(padLen - 8, bitLenLo, true);
        dv.setUint32(padLen - 4, bitLenHi, true);

        let a0 = 0x67452301;
        let b0 = 0xefcdab89;
        let c0 = 0x98badcfe;
        let d0 = 0x10325476;
        const M = new Uint32Array(16);

        for (let offset = 0; offset < padLen; offset += 64) {
            for (let j = 0; j < 16; j++) M[j] = dv.getUint32(offset + j * 4, true);
            let A = a0, B = b0, C = c0, D = d0;
            for (let i = 0; i < 64; i++) {
                let F, g;
                if (i < 16) {
                    F = (B & C) | (~B & D);
                    g = i;
                } else if (i < 32) {
                    F = (D & B) | (~D & C);
                    g = (5 * i + 1) & 15;
                } else if (i < 48) {
                    F = B ^ C ^ D;
                    g = (3 * i + 5) & 15;
                } else {
                    F = C ^ (B | ~D);
                    g = (7 * i) & 15;
                }
                const tmp = (A + F + MD5_K[i] + M[g]) >>> 0;
                const s = MD5_S[i];
                const rot = ((tmp << s) | (tmp >>> (32 - s))) >>> 0;
                A = D;
                D = C;
                C = B;
                B = (B + rot) >>> 0;
            }
            a0 = (a0 + A) >>> 0;
            b0 = (b0 + B) >>> 0;
            c0 = (c0 + C) >>> 0;
            d0 = (d0 + D) >>> 0;
        }

        const out = new Uint8Array(16);
        const outView = new DataView(out.buffer);
        outView.setUint32(0, a0, true);
        outView.setUint32(4, b0, true);
        outView.setUint32(8, c0, true);
        outView.setUint32(12, d0, true);
        return out;
    }

    function hmacMd5Bytes(keyBytes, dataBytes) {
        const blockSize = 64;
        let k = keyBytes.length > blockSize ? md5Bytes(keyBytes) : keyBytes;
        const keyBlock = new Uint8Array(blockSize);
        keyBlock.set(k);
        const oPad = new Uint8Array(blockSize);
        const iPad = new Uint8Array(blockSize);
        for (let i = 0; i < blockSize; i++) {
            oPad[i] = keyBlock[i] ^ 0x5c;
            iPad[i] = keyBlock[i] ^ 0x36;
        }
        const inner = new Uint8Array(blockSize + dataBytes.length);
        inner.set(iPad, 0);
        inner.set(dataBytes, blockSize);
        const innerHash = md5Bytes(inner);

        const outer = new Uint8Array(blockSize + innerHash.length);
        outer.set(oPad, 0);
        outer.set(innerHash, blockSize);
        return md5Bytes(outer);
    }

    function genUuidV4() {
        if (crypto.randomUUID) return crypto.randomUUID();
        const b = new Uint8Array(16);
        crypto.getRandomValues(b);
        b[6] = (b[6] & 0x0f) | 0x40;
        b[8] = (b[8] & 0x3f) | 0x80;
        const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
        return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
    }

    function genUlid() {
        const CROCKFORD = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
        let t = Date.now();
        let timeStr = '';
        for (let i = 0; i < 10; i++) {
            timeStr = CROCKFORD[t % 32] + timeStr;
            t = Math.floor(t / 32);
        }
        const rand = new Uint8Array(16);
        crypto.getRandomValues(rand);
        let randStr = '';
        for (let i = 0; i < 16; i++) randStr += CROCKFORD[rand[i] & 31];
        return timeStr + randStr;
    }

    function genSecureString(len, charset) {
        const out = [];
        const max = Math.floor(256 / charset.length) * charset.length;
        const buf = new Uint8Array(len * 2);
        while (out.length < len) {
            crypto.getRandomValues(buf);
            for (let i = 0; i < buf.length && out.length < len; i++) {
                if (buf[i] < max) out.push(charset[buf[i] % charset.length]);
            }
        }
        return out.join('');
    }

    function initCryptoTool() {
        const hashInput = $('hashInput');
        const hmacInput = $('hmacKeyInput');
        const compareInput = $('hashCompareInput');
        const compareBadge = $('hashCompareBadge');
        const upperCheck = $('hashUpperCheck');
        const hashList = $('hashList');
        const fileInput = $('hashFileInput');
        const fileBanner = $('hashFileBanner');
        const dropPane = $('hashDropPane');
        let activeFileBuf = null;
        let activeFileName = '';
        let lastHashRows = [];

        function renderHashRows(rows) {
            lastHashRows = rows;
            const target = (compareInput?.value || '').trim().toLowerCase();
            let matchedLabel = '';
            const copyIcon = window.GENSOKYO_ICONS ? window.GENSOKYO_ICONS.svg('copy') : '';

            hashList.innerHTML = rows.map((r) => {
                const isMatch = Boolean(target) && r.value.toLowerCase() === target;
                if (isMatch) matchedLabel = r.label;
                return `
                    <div class="hash-row${isMatch ? ' is-match' : ''}">
                        <div class="hash-row-head">
                            <span>${esc(r.label)}${isMatch ? ' · 已匹配' : ''}</span>
                            <button type="button" class="wb-copy-btn" data-copy-raw="${esc(r.value)}">${copyIcon}<span>复制</span></button>
                        </div>
                        <div class="hash-val">${esc(r.value)}</div>
                    </div>
                `;
            }).join('');

            if (compareBadge) {
                if (!target) {
                    compareBadge.hidden = true;
                } else if (matchedLabel) {
                    compareBadge.hidden = false;
                    compareBadge.textContent = `匹配 ${matchedLabel}`;
                    compareBadge.className = 'wb-badge is-ok';
                } else {
                    compareBadge.hidden = false;
                    compareBadge.textContent = '未匹配';
                    compareBadge.className = 'wb-badge is-err';
                }
            }
        }

        async function computeHashes() {
            const algos = ['SHA-1', 'SHA-256', 'SHA-384', 'SHA-512'];
            const upper = Boolean(upperCheck?.checked);
            const secret = hmacInput?.value || '';
            const encoder = new TextEncoder();
            const dataBytes = activeFileBuf ? new Uint8Array(activeFileBuf) : encoder.encode(hashInput?.value || '');
            const secretBytes = secret ? encoder.encode(secret) : null;

            const md5Raw = secretBytes ? hmacMd5Bytes(secretBytes, dataBytes) : md5Bytes(dataBytes);
            const rows = [
                { label: secret ? 'HMAC-MD5' : 'MD5', value: bufToHex(md5Raw, upper) },
            ];

            if (window.crypto && window.crypto.subtle) {
                const shaRows = await Promise.all(algos.map(async (alg) => {
                    let digest;
                    if (secretBytes) {
                        const key = await crypto.subtle.importKey(
                            'raw',
                            secretBytes,
                            { name: 'HMAC', hash: alg },
                            false,
                            ['sign']
                        );
                        digest = await crypto.subtle.sign('HMAC', key, dataBytes);
                    } else {
                        digest = await crypto.subtle.digest(alg, dataBytes);
                    }
                    return { label: secret ? `HMAC-${alg}` : alg, value: bufToHex(digest, upper) };
                }));
                rows.push(...shaRows);
            }
            renderHashRows(rows);
        }

        async function loadFileForHash(f) {
            if (!f) return;
            activeFileBuf = await f.arrayBuffer();
            const sizeText = f.size >= 1024 * 1024 ? `${(f.size / (1024 * 1024)).toFixed(2)} MB` : `${(f.size / 1024).toFixed(1)} KB`;
            activeFileName = `${f.name} (${sizeText})`;
            if (fileBanner) {
                fileBanner.hidden = false;
                fileBanner.innerHTML = `<span>正在校验文件：<strong>${esc(activeFileName)}</strong></span><button type="button" class="wb-btn wb-btn-xs" id="clearFileHashBtn">切回文本</button>`;
                $('clearFileHashBtn')?.addEventListener('click', () => {
                    activeFileBuf = null;
                    if (fileInput) fileInput.value = '';
                    fileBanner.hidden = true;
                    computeHashes();
                });
            }
            computeHashes();
            showToast(`已计算文件 ${f.name} 的全部摘要`);
        }

        hashList?.addEventListener('click', (e) => {
            const btn = e.target.closest('[data-copy-raw]');
            if (btn) copyText(btn.dataset.copyRaw, btn);
        });

        hashInput?.addEventListener('input', () => {
            if (activeFileBuf) {
                activeFileBuf = null;
                activeFileName = '';
                if (fileBanner) fileBanner.hidden = true;
            }
            setDraft('hash_in', hashInput.value);
            computeHashes();
        });
        hmacInput?.addEventListener('input', () => { setDraft('hash_hmac', hmacInput.value); computeHashes(); });
        compareInput?.addEventListener('input', () => { setDraft('hash_cmp', compareInput.value); renderHashRows(lastHashRows); });
        upperCheck?.addEventListener('change', () => { setDraft('hash_upper', upperCheck.checked); computeHashes(); });

        fileInput?.addEventListener('change', () => loadFileForHash(fileInput.files && fileInput.files[0]));

        if (dropPane) {
            ['dragenter', 'dragover'].forEach((ev) => {
                dropPane.addEventListener(ev, (e) => {
                    e.preventDefault();
                    dropPane.classList.add('is-dragover');
                });
            });
            ['dragleave', 'drop'].forEach((ev) => {
                dropPane.addEventListener(ev, (e) => {
                    e.preventDefault();
                    dropPane.classList.remove('is-dragover');
                });
            });
            dropPane.addEventListener('drop', (e) => {
                const f = e.dataTransfer?.files?.[0];
                if (f) loadFileForHash(f);
            });
        }

        // 随机生成器
        const genType = $('genType');
        const genCount = $('genCount');
        const genLen = $('genLen');
        const genLenWrap = $('genLenWrap');
        const charsetRow = $('genCharsetRow');
        const entropyEl = $('genEntropyText');
        const genOut = $('genOutput');

        function runGen() {
            const type = genType.value;
            const count = Math.max(1, Math.min(50, parseInt(genCount.value, 10) || 6));
            const len = Math.max(8, Math.min(128, parseInt(genLen.value, 10) || 24));
            const needLen = ['password', 'hex', 'base64'].includes(type);
            if (genLenWrap) genLenWrap.style.display = needLen ? 'inline-flex' : 'none';
            if (charsetRow) charsetRow.hidden = type !== 'password';

            const items = [];
            for (let i = 0; i < count; i++) {
                if (type === 'uuid') {
                    items.push(genUuidV4());
                } else if (type === 'ulid') {
                    items.push(genUlid());
                } else if (type === 'hex') {
                    const bytes = new Uint8Array(Math.ceil(len / 2));
                    crypto.getRandomValues(bytes);
                    items.push(bufToHex(bytes).slice(0, len));
                } else if (type === 'base64') {
                    const bytes = new Uint8Array(Math.ceil((len * 3) / 4) + 2);
                    crypto.getRandomValues(bytes);
                    let bin = '';
                    bytes.forEach((b) => { bin += String.fromCharCode(b); });
                    items.push(btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '').slice(0, len));
                } else {
                    let pool = '';
                    if ($('csUpper')?.checked) pool += 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
                    if ($('csLower')?.checked) pool += 'abcdefghijklmnopqrstuvwxyz';
                    if ($('csNum')?.checked) pool += '0123456789';
                    if ($('csSym')?.checked) pool += '!@#$%^&*()-_=+[]{}';
                    if (!pool) pool = 'abcdefghijklmnopqrstuvwxyz0123456789';
                    if (i === 0 && entropyEl) {
                        const bits = Math.round(len * Math.log2(pool.length));
                        entropyEl.textContent = `熵 ≈ ${bits} bits`;
                    }
                    items.push(genSecureString(len, pool));
                }
            }
            genOut.textContent = items.join('\n');
        }

        primaryOutputGetters.crypto = () => {
            const sha256 = lastHashRows.find((r) => r.label.includes('SHA-256'));
            return sha256 ? sha256.value : (genOut?.textContent || '');
        };

        [genType, genCount, genLen, $('csUpper'), $('csLower'), $('csNum'), $('csSym')].forEach((el) => {
            el?.addEventListener('change', () => {
                setDraft('gen_type', genType?.value);
                setDraft('gen_count', genCount?.value);
                setDraft('gen_len', genLen?.value);
                runGen();
            });
            el?.addEventListener('input', runGen);
        });
        $('genRefreshBtn')?.addEventListener('click', runGen);

        function restoreDefault() {
            activeFileBuf = null;
            if (fileBanner) fileBanner.hidden = true;
            if (hashInput) hashInput.value = 'gensokyo-workbench';
            if (hmacInput) hmacInput.value = '';
            if (compareInput) compareInput.value = '';
            if (upperCheck) upperCheck.checked = false;
            if (genType) genType.value = 'uuid';
            if (genCount) genCount.value = '6';
            if (genLen) genLen.value = '24';
            computeHashes();
            runGen();
        }
        toolResetters.push(restoreDefault);

        if (hashInput) hashInput.value = getDraft('hash_in', 'gensokyo-workbench');
        if (hmacInput) hmacInput.value = getDraft('hash_hmac', '');
        if (compareInput) compareInput.value = getDraft('hash_cmp', '');
        if (upperCheck) upperCheck.checked = Boolean(getDraft('hash_upper', false));
        if (genType) genType.value = getDraft('gen_type', 'uuid');
        if (genCount) genCount.value = getDraft('gen_count', '6');
        if (genLen) genLen.value = getDraft('gen_len', '24');
        computeHashes();
        runGen();
    }

    /* =====================================================================
       6. 配色 & Terminal Rice 调色板
       ===================================================================== */
    const RICE_THEMES = {
        nocturne: {
            name: 'Nocturne Gensokyo',
            bg: '#09090d',
            fg: '#f4f4f7',
            muted: '#6e7285',
            accent: '#f45b76',
            red: '#fb7185',
            green: '#34d399',
            yellow: '#fbbf24',
            blue: '#38bdf8',
            purple: '#c084fc',
            cyan: '#22d3ee',
        },
        catppuccin: {
            name: 'Catppuccin Mocha',
            bg: '#1e1e2e',
            fg: '#cdd6f4',
            muted: '#6c7086',
            accent: '#cba6f7',
            red: '#f38ba8',
            green: '#a6e3a1',
            yellow: '#f9e2af',
            blue: '#89b4fa',
            purple: '#cba6f7',
            cyan: '#94e2d5',
        },
        tokyo: {
            name: 'Tokyo Night',
            bg: '#1a1b26',
            fg: '#c0caf5',
            muted: '#565f89',
            accent: '#7aa2f7',
            red: '#f7768e',
            green: '#9ece6a',
            yellow: '#e0af68',
            blue: '#7aa2f7',
            purple: '#bb9af7',
            cyan: '#7dcfff',
        },
        dracula: {
            name: 'Dracula',
            bg: '#282a36',
            fg: '#f8f8f2',
            muted: '#6272a4',
            accent: '#ff79c6',
            red: '#ff5555',
            green: '#50fa7b',
            yellow: '#f1fa8c',
            blue: '#8be9fd',
            purple: '#bd93f9',
            cyan: '#8be9fd',
        },
        nord: {
            name: 'Nord',
            bg: '#2e3440',
            fg: '#eceff4',
            muted: '#616e88',
            accent: '#88c0d0',
            red: '#bf616a',
            green: '#a3be8c',
            yellow: '#ebcb8b',
            blue: '#81a1c1',
            purple: '#b48ead',
            cyan: '#88c0d0',
        },
        gruvbox: {
            name: 'Gruvbox Dark',
            bg: '#282828',
            fg: '#ebdbb2',
            muted: '#928374',
            accent: '#fe8019',
            red: '#fb4934',
            green: '#b8bb26',
            yellow: '#fabd2f',
            blue: '#83a598',
            purple: '#d3869b',
            cyan: '#8ec07c',
        },
    };

    function clamp(n, lo, hi) { return Math.min(hi, Math.max(lo, n)); }

    function rgbToHex(r, g, b) {
        return '#' + [r, g, b].map((v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('');
    }

    function rgbToHsl(r, g, b) {
        r /= 255; g /= 255; b /= 255;
        const max = Math.max(r, g, b), min = Math.min(r, g, b);
        let h = 0, s = 0;
        const l = (max + min) / 2;
        if (max !== min) {
            const d = max - min;
            s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
            if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
            else if (max === g) h = ((b - r) / d + 2) / 6;
            else h = ((r - g) / d + 4) / 6;
        }
        return [Math.round(h * 360), Math.round(s * 100), Math.round(l * 100)];
    }

    function hslToRgb(h, s, l) {
        h = ((h % 360) + 360) % 360 / 360;
        s = clamp(s, 0, 100) / 100;
        l = clamp(l, 0, 100) / 100;
        if (s === 0) {
            const v = Math.round(l * 255);
            return [v, v, v];
        }
        const hue2rgb = (p, q, t) => {
            if (t < 0) t += 1;
            if (t > 1) t -= 1;
            if (t < 1 / 6) return p + (q - p) * 6 * t;
            if (t < 1 / 2) return q;
            if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
            return p;
        };
        const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
        const p = 2 * l - q;
        return [Math.round(hue2rgb(p, q, h + 1 / 3) * 255), Math.round(hue2rgb(p, q, h) * 255), Math.round(hue2rgb(p, q, h - 1 / 3) * 255)];
    }

    function parseColorInput(str) {
        const s = String(str || '').trim();
        let m;
        if ((m = s.match(/^#?([0-9a-f]{3}|[0-9a-f]{6})$/i))) {
            let h = m[1];
            if (h.length === 3) h = h.split('').map((c) => c + c).join('');
            return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
        }
        if ((m = s.match(/^rgb\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\)$/i))) {
            return [clamp(+m[1], 0, 255), clamp(+m[2], 0, 255), clamp(+m[3], 0, 255)];
        }
        if ((m = s.match(/^hsl\(\s*(\d+)\s*,\s*(\d+)%?\s*,\s*(\d+)%?\s*\)$/i))) {
            return hslToRgb(+m[1], +m[2], +m[3]);
        }
        return null;
    }

    function luminance(r, g, b) {
        const toLin = (v) => {
            v /= 255;
            return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
        };
        return 0.2126 * toLin(r) + 0.7152 * toLin(g) + 0.0722 * toLin(b);
    }

    function contrastRatio(rgb1, rgb2) {
        const l1 = luminance(...rgb1);
        const l2 = luminance(...rgb2);
        return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
    }

    function wcagGrade(ratio) {
        if (ratio >= 7) return 'AAA';
        if (ratio >= 4.5) return 'AA';
        if (ratio >= 3) return 'AA Large';
        return 'Fail';
    }

    function rgbToOklch(r, g, b) {
        const toLin = (c) => {
            c /= 255;
            return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
        };
        const lr = toLin(r), lg = toLin(g), lb = toLin(b);
        const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
        const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
        const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);
        const L = 0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s;
        const a = 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s;
        const bk = 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s;
        const C = Math.sqrt(a * a + bk * bk);
        let H = (Math.atan2(bk, a) * 180) / Math.PI;
        if (H < 0) H += 360;
        return `oklch(${(L * 100).toFixed(1)}% ${C.toFixed(3)} ${C < 0.0005 ? 0 : H.toFixed(1)})`;
    }

    function initColorTool() {
        const nativePicker = $('colorNativePicker');
        const textInput = $('colorTextInput');
        const swatchFill = $('colorSwatchFill');
        const contrastRow = $('colorContrastRow');
        const formatsBox = $('colorFormats');
        const rampBox = $('colorRamp');
        const wcagBadge = $('colorWcagBadge');
        const bgPicker = $('colorBgPicker');
        const bgDot = $('colorBgDot');
        const customSample = $('colorCustomSample');
        const customBadge = $('colorCustomRatioBadge');
        if (!nativePicker || !textInput) return;

        let currentRgb = [244, 91, 118];

        function renderCustomContrast() {
            if (!bgPicker || !customSample || !customBadge) return;
            const bgHex = bgPicker.value || '#111218';
            const bgRgb = parseColorInput(bgHex) || [17, 18, 24];
            const fgHex = rgbToHex(...currentRgb);
            if (bgDot) bgDot.style.background = bgHex;
            customSample.style.background = bgHex;
            customSample.style.color = fgHex;
            const ratio = contrastRatio(currentRgb, bgRgb);
            const grade = wcagGrade(ratio);
            customBadge.textContent = `${ratio.toFixed(2)}:1 · ${grade}`;
            customBadge.className = ratio >= 4.5 ? 'wb-badge is-ok' : (ratio >= 3 ? 'wb-badge is-warn' : 'wb-badge is-err');
        }

        function renderColor(rgb, syncText = false, save = true) {
            currentRgb = rgb;
            const [r, g, b] = rgb;
            const hex = rgbToHex(r, g, b);
            const [h, s, l] = rgbToHsl(r, g, b);

            nativePicker.value = hex;
            swatchFill.style.background = hex;
            if (syncText) textInput.value = hex;
            if (save) setDraft('color_hex', hex);

            const darkRatio = contrastRatio(rgb, [9, 9, 13]);
            const lightRatio = contrastRatio(rgb, [246, 246, 244]);
            const best = Math.max(darkRatio, lightRatio);
            wcagBadge.textContent = `最佳 ${best.toFixed(2)}:1 · ${wcagGrade(best)}`;
            wcagBadge.className = best >= 4.5 ? 'wb-badge is-ok' : (best >= 3 ? 'wb-badge is-warn' : 'wb-badge is-err');

            contrastRow.innerHTML = `
                <div class="contrast-card" style="background:#09090d;color:${hex}">
                    <span>Dark #09090d</span>
                    <strong>${darkRatio.toFixed(2)}:1 (${wcagGrade(darkRatio)})</strong>
                </div>
                <div class="contrast-card" style="background:#f6f6f4;color:${hex}">
                    <span>Light #f6f6f4</span>
                    <strong>${lightRatio.toFixed(2)}:1 (${wcagGrade(lightRatio)})</strong>
                </div>
            `;

            renderCustomContrast();

            const hexUpper = hex.slice(1).toUpperCase();
            const copyIcon = window.GENSOKYO_ICONS ? window.GENSOKYO_ICONS.svg('copy') : '';
            const fmtRows = [
                ['HEX', hex],
                ['RGB', `rgb(${r}, ${g}, ${b})`],
                ['HSL', `hsl(${h}, ${s}%, ${l}%)`],
                ['OKLCH', rgbToOklch(r, g, b)],
                ['Compose', `Color(0xFF${hexUpper})`],
                ['ANSI 24b', `\\x1b[38;2;${r};${g};${b}m`],
            ];
            formatsBox.innerHTML = fmtRows.map(([k, v]) => `
                <div class="color-fmt-row">
                    <span class="color-fmt-k">${k}</span>
                    <span class="color-fmt-v">${esc(v)}</span>
                    <button type="button" class="wb-copy-btn" data-copy-raw="${esc(v)}">${copyIcon}<span>复制</span></button>
                </div>
            `).join('');

            const steps = [90, 80, 70, 60, 50, 40, 30, 20, 12];
            rampBox.innerHTML = steps.map((lv, idx) => {
                const cRgb = hslToRgb(h, s, lv);
                const cHex = rgbToHex(...cRgb);
                const ink = luminance(...cRgb) > 0.42 ? '#09090d' : '#f4f4f7';
                return `<button type="button" class="ramp-chip" style="background:${cHex};color:${ink}" data-copy-raw="${cHex}" title="点击复制 ${cHex}">${(idx + 1) * 100}</button>`;
            }).join('');
        }

        nativePicker.addEventListener('input', () => {
            const rgb = parseColorInput(nativePicker.value);
            if (rgb) renderColor(rgb, true);
        });
        textInput.addEventListener('input', () => {
            const rgb = parseColorInput(textInput.value);
            if (rgb) renderColor(rgb, false);
        });
        bgPicker?.addEventListener('input', () => {
            setDraft('color_bg', bgPicker.value);
            renderCustomContrast();
        });
        formatsBox?.addEventListener('click', (e) => {
            const btn = e.target.closest('[data-copy-raw]');
            if (btn) copyText(btn.dataset.copyRaw, btn);
        });
        rampBox?.addEventListener('click', (e) => {
            const chip = e.target.closest('[data-copy-raw]');
            if (!chip) return;
            copyText(chip.dataset.copyRaw);
            const rgb = parseColorInput(chip.dataset.copyRaw);
            if (rgb) renderColor(rgb, true);
        });

        $('colorRandomBtn')?.addEventListener('click', () => {
            const h = Math.floor(Math.random() * 360);
            const s = 68 + Math.floor(Math.random() * 24);
            const l = 50 + Math.floor(Math.random() * 18);
            renderColor(hslToRgb(h, s, l), true);
        });

        $('colorFromAccentBtn')?.addEventListener('click', () => {
            const val = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim();
            const rgb = parseColorInput(val);
            if (rgb) renderColor(rgb, true);
        });

        // Terminal Rice 预设
        const chipsBox = $('riceThemeChips');
        const previewBox = $('ricePreview');
        const exportSel = $('riceExportFormat');
        const exportOut = $('riceExportOut');
        let activeRice = getDraft('color_rice', 'nocturne');

        function buildRiceExport(t, fmt) {
            if (fmt === 'kitty') {
                return [
                    `# ${t.name} — Kitty Theme`,
                    `background ${t.bg}`,
                    `foreground ${t.fg}`,
                    `cursor ${t.accent}`,
                    `color0 ${t.bg}`,
                    `color1 ${t.red}`,
                    `color2 ${t.green}`,
                    `color3 ${t.yellow}`,
                    `color4 ${t.blue}`,
                    `color5 ${t.purple}`,
                    `color6 ${t.cyan}`,
                    `color7 ${t.fg}`,
                ].join('\n');
            }
            if (fmt === 'alacritty') {
                return [
                    `# ${t.name} — Alacritty`,
                    `[colors.primary]`,
                    `background = "${t.bg}"`,
                    `foreground = "${t.fg}"`,
                    ``,
                    `[colors.normal]`,
                    `red = "${t.red}"`,
                    `green = "${t.green}"`,
                    `yellow = "${t.yellow}"`,
                    `blue = "${t.blue}"`,
                    `magenta = "${t.purple}"`,
                    `cyan = "${t.cyan}"`,
                ].join('\n');
            }
            if (fmt === 'compose') {
                const toKt = (hex) => `Color(0xFF${hex.slice(1).toUpperCase()})`;
                return [
                    `// ${t.name} — Compose Multiplatform`,
                    `object ${toPascalCase(t.name)}Colors {`,
                    `    val Background = ${toKt(t.bg)}`,
                    `    val Foreground = ${toKt(t.fg)}`,
                    `    val Accent = ${toKt(t.accent)}`,
                    `    val Red = ${toKt(t.red)}`,
                    `    val Green = ${toKt(t.green)}`,
                    `    val Yellow = ${toKt(t.yellow)}`,
                    `    val Blue = ${toKt(t.blue)}`,
                    `    val Purple = ${toKt(t.purple)}`,
                    `    val Cyan = ${toKt(t.cyan)}`,
                    `}`,
                ].join('\n');
            }
            return [
                `/* ${t.name} — CSS Variables */`,
                `:root {`,
                `    --term-bg: ${t.bg};`,
                `    --term-fg: ${t.fg};`,
                `    --term-muted: ${t.muted};`,
                `    --term-accent: ${t.accent};`,
                `    --term-red: ${t.red};`,
                `    --term-green: ${t.green};`,
                `    --term-yellow: ${t.yellow};`,
                `    --term-blue: ${t.blue};`,
                `    --term-purple: ${t.purple};`,
                `    --term-cyan: ${t.cyan};`,
                `}`,
            ].join('\n');
        }

        function renderRice() {
            const t = RICE_THEMES[activeRice] || RICE_THEMES.nocturne;
            chipsBox.innerHTML = Object.entries(RICE_THEMES).map(([id, item]) => `
                <button type="button" class="wb-chip${id === activeRice ? ' is-active' : ''}" data-rice="${id}">${esc(item.name)}</button>
            `).join('');

            const swatchHexes = [t.accent, t.red, t.green, t.yellow, t.blue, t.purple, t.cyan];
            previewBox.style.background = t.bg;
            previewBox.style.color = t.fg;
            previewBox.innerHTML = `
                <div class="rice-win-bar" style="color:${t.muted}">
                    <span class="rice-dots">
                        <i style="background:${t.red}"></i>
                        <i style="background:${t.yellow}"></i>
                        <i style="background:${t.green}"></i>
                    </span>
                    <span>fuiomk@BNE — ${esc(t.name)}</span>
                </div>
                <div class="rice-win-body">
                    <div><span style="color:${t.green}">❯</span> <span style="color:${t.cyan}">~/workspace</span> <span style="color:${t.fg}">./gradlew bootRun</span></div>
                    <div style="color:${t.muted}">// Kotlin 2.0 · Spring Boot 3 · Compose</div>
                    <div><span style="color:${t.purple}">val</span> <span style="color:${t.blue}">theme</span> = <span style="color:${t.yellow}">"${esc(t.name)}"</span></div>
                    <div><span style="color:${t.green}">BUILD SUCCESSFUL</span> <span style="color:${t.accent}">in 412ms</span></div>
                    <div class="rice-swatches">
                        ${swatchHexes.map((hex) => `<button type="button" style="background:${hex}" data-inspect-hex="${hex}" title="点击检视并复制 ${hex}"></button>`).join('')}
                    </div>
                </div>
            `;

            exportOut.textContent = buildRiceExport(t, exportSel.value);
        }

        primaryOutputGetters.color = () => rgbToHex(...currentRgb);

        chipsBox?.addEventListener('click', (e) => {
            const btn = e.target.closest('[data-rice]');
            if (!btn) return;
            activeRice = btn.dataset.rice;
            setDraft('color_rice', activeRice);
            renderRice();
        });
        exportSel?.addEventListener('change', () => { setDraft('color_fmt', exportSel.value); renderRice(); });
        previewBox?.addEventListener('click', (e) => {
            const sw = e.target.closest('[data-inspect-hex]');
            if (!sw) return;
            const rgb = parseColorInput(sw.dataset.inspectHex);
            if (rgb) renderColor(rgb, true);
            copyText(sw.dataset.inspectHex);
        });

        function restoreDefault() {
            if (bgPicker) bgPicker.value = '#111218';
            activeRice = 'nocturne';
            if (exportSel) exportSel.value = 'kitty';
            renderColor([244, 91, 118], true, false);
            renderRice();
        }
        toolResetters.push(restoreDefault);

        if (bgPicker) bgPicker.value = getDraft('color_bg', '#111218');
        if (exportSel) exportSel.value = getDraft('color_fmt', 'kitty');
        const savedRgb = parseColorInput(getDraft('color_hex', '#f45b76')) || [244, 91, 118];
        renderColor(savedRgb, true, false);
        renderRice();
    }

    /* =====================================================================
       7. 进制转换 & 存储单位换算
       ===================================================================== */
    const RADIX_DIGITS = '0123456789abcdefghijklmnopqrstuvwxyz';

    function parseBigIntRadix(raw, radix) {
        if (radix < 2 || radix > 36) return null;
        let s = String(raw || '').trim();
        if (!s) return undefined; // 空输入
        let neg = false;
        if (s[0] === '-') { neg = true; s = s.slice(1).trim(); }
        else if (s[0] === '+') { s = s.slice(1).trim(); }

        s = s.replace(/[_\s,]/g, '');
        if (radix === 16 && /^0x/i.test(s)) s = s.slice(2);
        else if (radix === 2 && /^0b/i.test(s)) s = s.slice(2);
        else if (radix === 8 && /^0o/i.test(s)) s = s.slice(2);
        if (!s) return null;

        const low = s.toLowerCase();
        const r = BigInt(radix);
        let acc = 0n;
        for (let i = 0; i < low.length; i++) {
            const d = RADIX_DIGITS.indexOf(low[i]);
            if (d < 0 || d >= radix) return null;
            acc = acc * r + BigInt(d);
        }
        return neg ? -acc : acc;
    }

    function groupBinary(binStr) {
        const neg = binStr.startsWith('-');
        const body = neg ? binStr.slice(1) : binStr;
        const pad = body.length % 4 === 0 ? body : body.padStart(body.length + (4 - (body.length % 4)), '0');
        const grouped = pad.replace(/(.{4})(?=.)/g, '$1 ');
        return neg ? `-${grouped}` : grouped;
    }

    function initBaseTool() {
        const decEl = $('baseDec');
        const hexEl = $('baseHex');
        const binEl = $('baseBin');
        const octEl = $('baseOct');
        const customEl = $('baseCustom');
        const radixEl = $('baseCustomRadix');
        const upperCheck = $('baseUpperCheck');
        const badge = $('baseStatusBadge');
        const infoGrid = $('baseInfoGrid');
        const bitsGrid = $('baseBitsGrid');
        const bitWidthSeg = $('baseBitWidthSeg');
        if (!decEl) return;

        let currentVal = 255n;
        let bitWidth = Number(getDraft('base_bitw', 16)) || 16;

        function fmt(val, radix) {
            const s = val.toString(radix);
            return upperCheck?.checked ? s.toUpperCase() : s;
        }

        function renderBits(val) {
            if (!bitsGrid) return;
            const safeVal = val === undefined ? 0n : val;
            const masked = BigInt.asUintN(bitWidth, safeVal);
            const groups = [];
            for (let high = bitWidth - 1; high >= 0; high -= 4) {
                const btns = [];
                for (let b = high; b >= Math.max(0, high - 3); b--) {
                    const isOne = ((masked >> BigInt(b)) & 1n) === 1n;
                    btns.push(`
                        <button type="button" class="bit-btn${isOne ? ' is-one' : ''}" data-flip-bit="${b}" title="Bit ${b} (2^${b} = ${1n << BigInt(b)})">
                            <span class="bit-val">${isOne ? '1' : '0'}</span>
                            <span class="bit-idx">${b}</span>
                        </button>
                    `);
                }
                groups.push(`<div class="bit-group">${btns.join('')}</div>`);
            }
            bitsGrid.innerHTML = groups.join('');
        }

        function renderInfo(val) {
            if (!infoGrid) return;
            if (val === undefined) {
                infoGrid.innerHTML = '';
                return;
            }
            const abs = val < 0n ? -val : val;
            const binAbs = abs.toString(2);
            const bitLen = val === 0n ? 1 : binAbs.length;
            const byteLen = Math.ceil(bitLen / 8);
            const upper = Boolean(upperCheck?.checked);
            const hex32 = BigInt.asUintN(32, val).toString(16).padStart(8, '0');
            const hex64 = BigInt.asUintN(64, val).toString(16).padStart(16, '0');
            const h32 = '0x' + (upper ? hex32.toUpperCase() : hex32);
            const h64 = '0x' + (upper ? hex64.toUpperCase() : hex64);

            let ktLit;
            if (val >= -2147483648n && val <= 2147483647n) {
                ktLit = `${val.toString()} (Int)`;
            } else if (val >= -9223372036854775808n && val <= 9223372036854775807n) {
                ktLit = `${val.toString()}L (Long)`;
            } else {
                ktLit = `BigInteger("${val.toString()}")`;
            }

            const rows = [
                ['有效位宽 / 字节', `${bitLen} bits · ${byteLen} bytes`],
                ['32-bit 补码 HEX', h32],
                ['64-bit 补码 HEX', h64],
                ['Kotlin 字面量', ktLit],
                ['二进制 4 位分组', groupBinary(val.toString(2))],
            ];

            infoGrid.innerHTML = rows.map(([k, v], i) => `
                <button type="button" class="wb-kv-card${i === rows.length - 1 ? ' is-wide' : ''}" data-copy-raw="${esc(v)}" title="点击复制">
                    <span class="wb-kv-k">${esc(k)}</span>
                    <span class="wb-kv-v">${esc(v)}</span>
                </button>
            `).join('');
        }

        function syncAll(val, skipEl = null, save = true) {
            currentVal = val;
            const customRadix = Math.max(2, Math.min(36, parseInt(radixEl?.value, 10) || 36));
            if (val === undefined) {
                [decEl, hexEl, binEl, octEl, customEl].forEach((el) => {
                    if (el && el !== skipEl) el.value = '';
                });
                if (badge) { badge.textContent = '空'; badge.className = 'wb-badge'; }
                if (save) setDraft('base_val', '');
                renderBits(undefined);
                renderInfo(undefined);
                return;
            }
            if (decEl !== skipEl) decEl.value = fmt(val, 10);
            if (hexEl !== skipEl) hexEl.value = fmt(val, 16);
            if (binEl !== skipEl) binEl.value = fmt(val, 2);
            if (octEl !== skipEl) octEl.value = fmt(val, 8);
            if (customEl !== skipEl) customEl.value = fmt(val, customRadix);
            if (badge) { badge.textContent = '有效整数'; badge.className = 'wb-badge is-ok'; }
            if (save) setDraft('base_val', val.toString());
            renderBits(val);
            renderInfo(val);
        }

        function onBaseInput(el, getRadix) {
            const radix = getRadix();
            const parsed = parseBigIntRadix(el.value, radix);
            if (parsed === null) {
                if (badge) { badge.textContent = `${radix} 进制格式错误`; badge.className = 'wb-badge is-err'; }
                return;
            }
            syncAll(parsed, el);
        }

        primaryOutputGetters.base = () => hexEl?.value ? `0x${hexEl.value}` : (decEl?.value || '');

        bitsGrid?.addEventListener('click', (e) => {
            const btn = e.target.closest('[data-flip-bit]');
            if (!btn) return;
            const bit = BigInt(btn.dataset.flipBit);
            const baseVal = currentVal === undefined ? 0n : currentVal;
            const nextVal = baseVal >= 0n
                ? (baseVal ^ (1n << bit))
                : BigInt.asIntN(bitWidth, BigInt.asUintN(bitWidth, baseVal) ^ (1n << bit));
            syncAll(nextVal, null);
        });

        bitWidthSeg?.addEventListener('click', (e) => {
            const btn = e.target.closest('[data-bit-width]');
            if (!btn) return;
            bitWidth = Number(btn.dataset.bitWidth) || 16;
            bitWidthSeg.querySelectorAll('.wb-seg-btn').forEach((b) => {
                const on = b === btn;
                b.classList.toggle('is-active', on);
                b.setAttribute('aria-selected', String(on));
            });
            setDraft('base_bitw', bitWidth);
            renderBits(currentVal);
        });

        decEl.addEventListener('input', () => onBaseInput(decEl, () => 10));
        hexEl.addEventListener('input', () => onBaseInput(hexEl, () => 16));
        binEl.addEventListener('input', () => onBaseInput(binEl, () => 2));
        octEl.addEventListener('input', () => onBaseInput(octEl, () => 8));
        customEl?.addEventListener('input', () => onBaseInput(customEl, () => Math.max(2, Math.min(36, parseInt(radixEl?.value, 10) || 36))));
        radixEl?.addEventListener('input', () => {
            setDraft('base_radix', radixEl.value);
            if (currentVal !== undefined) syncAll(currentVal, null, false);
        });
        upperCheck?.addEventListener('change', () => {
            setDraft('base_upper', upperCheck.checked);
            if (currentVal !== undefined) syncAll(currentVal, null, false);
        });
        $('baseClearBtn')?.addEventListener('click', () => syncAll(undefined, null));

        $('basePresets')?.addEventListener('click', (e) => {
            const btn = e.target.closest('[data-base-val]');
            if (!btn) return;
            syncAll(BigInt(btn.dataset.baseVal), null);
        });

        infoGrid?.addEventListener('click', (e) => {
            const card = e.target.closest('[data-copy-raw]');
            if (card) copyText(card.dataset.copyRaw);
        });

        // 存储单位换算
        const sizeValEl = $('sizeValInput');
        const sizeUnitEl = $('sizeUnitSelect');
        const sizeGrid = $('sizeResultGrid');
        let sizeBase = Number(getDraft('size_base', 1024)) || 1024;

        function fmtSize(n) {
            if (!Number.isFinite(n)) return '—';
            if (n === 0) return '0';
            if (Math.abs(n) >= 1e15 || (Math.abs(n) > 0 && Math.abs(n) < 1e-6)) return n.toExponential(4);
            return Number(n.toFixed(6)).toLocaleString('en-US', { maximumFractionDigits: 6 });
        }

        function renderSize() {
            if (!sizeGrid || !sizeValEl || !sizeUnitEl) return;
            const raw = parseFloat(sizeValEl.value);
            if (!Number.isFinite(raw) || raw < 0) {
                sizeGrid.innerHTML = '<div class="wb-empty">请输入非负数值</div>';
                return;
            }
            const unitIdx = parseInt(sizeUnitEl.value, 10) || 0;
            const bytes = raw * Math.pow(sizeBase, unitIdx);
            const labels = sizeBase === 1024
                ? ['Bit (b)', 'Byte (B)', 'KiB (1024 B)', 'MiB (1024² B)', 'GiB (1024³ B)', 'TiB (1024⁴ B)']
                : ['Bit (b)', 'Byte (B)', 'KB (10³ B)', 'MB (10⁶ B)', 'GB (10⁹ B)', 'TB (10¹² B)'];
            const vals = [
                bytes * 8,
                bytes,
                bytes / Math.pow(sizeBase, 1),
                bytes / Math.pow(sizeBase, 2),
                bytes / Math.pow(sizeBase, 3),
                bytes / Math.pow(sizeBase, 4),
            ];
            sizeGrid.innerHTML = labels.map((lbl, i) => {
                const v = fmtSize(vals[i]);
                return `
                    <button type="button" class="wb-kv-card" data-copy-raw="${esc(v)}" title="点击复制">
                        <span class="wb-kv-k">${esc(lbl)}</span>
                        <span class="wb-kv-v">${esc(v)}</span>
                    </button>
                `;
            }).join('');
        }

        $('sizeStandardSeg')?.addEventListener('click', (e) => {
            const btn = e.target.closest('[data-size-base]');
            if (!btn) return;
            sizeBase = parseInt(btn.dataset.sizeBase, 10) || 1024;
            $('sizeStandardSeg').querySelectorAll('.wb-seg-btn').forEach((b) => {
                const on = b === btn;
                b.classList.toggle('is-active', on);
                b.setAttribute('aria-selected', String(on));
            });
            setDraft('size_base', sizeBase);
            renderSize();
        });
        sizeValEl?.addEventListener('input', () => { setDraft('size_val', sizeValEl.value); renderSize(); });
        sizeUnitEl?.addEventListener('change', () => { setDraft('size_unit', sizeUnitEl.value); renderSize(); });
        sizeGrid?.addEventListener('click', (e) => {
            const card = e.target.closest('[data-copy-raw]');
            if (card) copyText(card.dataset.copyRaw);
        });

        function restoreDefault() {
            bitWidth = 16;
            bitWidthSeg?.querySelectorAll('.wb-seg-btn').forEach((b) => {
                const on = Number(b.dataset.bitWidth) === 16;
                b.classList.toggle('is-active', on);
                b.setAttribute('aria-selected', String(on));
            });
            if (radixEl) radixEl.value = '36';
            if (upperCheck) upperCheck.checked = true;
            syncAll(255n, null, false);
            if (sizeValEl) sizeValEl.value = '1';
            if (sizeUnitEl) sizeUnitEl.value = '3';
            sizeBase = 1024;
            renderSize();
        }
        toolResetters.push(restoreDefault);

        // 恢复草稿
        bitWidthSeg?.querySelectorAll('.wb-seg-btn').forEach((b) => {
            const on = Number(b.dataset.bitWidth) === bitWidth;
            b.classList.toggle('is-active', on);
            b.setAttribute('aria-selected', String(on));
        });
        if (radixEl) radixEl.value = getDraft('base_radix', '36');
        if (upperCheck) upperCheck.checked = Boolean(getDraft('base_upper', true));
        const savedBase = getDraft('base_val', '255');
        if (savedBase === '') syncAll(undefined, null, false);
        else {
            try { syncAll(BigInt(savedBase), null, false); } catch (_) { syncAll(255n, null, false); }
        }
        if (sizeValEl) sizeValEl.value = getDraft('size_val', '1');
        if (sizeUnitEl) sizeUnitEl.value = getDraft('size_unit', '3');
        $('sizeStandardSeg')?.querySelectorAll('.wb-seg-btn').forEach((b) => {
            const on = Number(b.dataset.sizeBase) === sizeBase;
            b.classList.toggle('is-active', on);
            b.setAttribute('aria-selected', String(on));
        });
        renderSize();
    }

    /* =====================================================================
       8. HTTP 状态码速查
       ===================================================================== */
    const HTTP_STATUSES = [
        // 1xx
        { code: 100, cat: '1xx', name: 'Continue', zh: '继续发送请求体', tip: '客户端发送 Expect: 100-continue 探测大文件上传是否被服务端接受。', spring: 'CONTINUE' },
        { code: 101, cat: '1xx', name: 'Switching Protocols', zh: '切换协议', tip: '常见于 HTTP 升级为 WebSocket（Upgrade: websocket）。', spring: 'SWITCHING_PROTOCOLS' },
        { code: 102, cat: '1xx', name: 'Processing', zh: '处理中（WebDAV）', tip: '服务端已收到并正在处理耗时请求，防止客户端超时。', spring: 'PROCESSING' },
        { code: 103, cat: '1xx', name: 'Early Hints', zh: '提前提示预加载资源', tip: '在最终响应前先下发 Link 头，让浏览器提前 preload CSS/JS。', spring: 'EARLY_HINTS' },
        // 2xx
        { code: 200, cat: '2xx', name: 'OK', zh: '请求成功', tip: '最常见的成功响应，返回请求的数据或操作结果。', spring: 'OK' },
        { code: 201, cat: '2xx', name: 'Created', zh: '资源已创建', tip: 'RESTful POST 创建新资源成功，通常伴随 Location 响应头。', spring: 'CREATED' },
        { code: 202, cat: '2xx', name: 'Accepted', zh: '已接受，异步处理中', tip: '请求已入队但尚未完成，常用于异步任务/导出/批处理接口。', spring: 'ACCEPTED' },
        { code: 204, cat: '2xx', name: 'No Content', zh: '成功但无响应体', tip: '常用于 DELETE / PUT 更新成功或 CORS 预检 OPTIONS 响应。', spring: 'NO_CONTENT' },
        { code: 206, cat: '2xx', name: 'Partial Content', zh: '部分内容', tip: '配合 Range 请求头实现音视频拖动播放与断点续传。', spring: 'PARTIAL_CONTENT' },
        { code: 207, cat: '2xx', name: 'Multi-Status', zh: '多状态响应（WebDAV）', tip: '单次批量请求包含多个独立子操作的状态码。', spring: 'MULTI_STATUS' },
        // 3xx
        { code: 301, cat: '3xx', name: 'Moved Permanently', zh: '永久重定向', tip: '资源永久迁移至新 URL，浏览器与搜索引擎会缓存重定向；POST 可能被改为 GET。', spring: 'MOVED_PERMANENTLY' },
        { code: 302, cat: '3xx', name: 'Found', zh: '临时重定向', tip: '常见于未登录跳转登录页、OAuth 回调；不保证保留原请求方法。', spring: 'FOUND' },
        { code: 303, cat: '3xx', name: 'See Other', zh: '改用 GET 访问另一地址', tip: 'POST 提交表单后跳转结果页（PRG 模式）以防刷新重复提交。', spring: 'SEE_OTHER' },
        { code: 304, cat: '3xx', name: 'Not Modified', zh: '资源未修改（命中协商缓存）', tip: '匹配 ETag / Last-Modified，浏览器直接复用本地缓存。', spring: 'NOT_MODIFIED' },
        { code: 307, cat: '3xx', name: 'Temporary Redirect', zh: '临时重定向（保留方法）', tip: '与 302 类似，但严格保留原 HTTP 方法与请求体（POST 仍是 POST）。', spring: 'TEMPORARY_REDIRECT' },
        { code: 308, cat: '3xx', name: 'Permanent Redirect', zh: '永久重定向（保留方法）', tip: '与 301 类似，但严格保留原 HTTP 方法与请求体。', spring: 'PERMANENT_REDIRECT' },
        // 4xx
        { code: 400, cat: '4xx', name: 'Bad Request', zh: '请求参数或语法错误', tip: '排查 JSON 格式、必填字段、类型不匹配或请求头非法。', spring: 'BAD_REQUEST' },
        { code: 401, cat: '4xx', name: 'Unauthorized', zh: '未认证 / 登录失效', tip: '缺少 Authorization Token、JWT 过期或签名校验失败。', spring: 'UNAUTHORIZED' },
        { code: 402, cat: '4xx', name: 'Payment Required', zh: '需要付费 / 额度不足', tip: '保留状态码，部分 API 用来表示账户欠费或订阅到期。', spring: 'PAYMENT_REQUIRED' },
        { code: 403, cat: '4xx', name: 'Forbidden', zh: '已认证但无权限访问', tip: '排查角色权限、IP 白名单、CORS/CSRF 校验或 WAF 拦截。', spring: 'FORBIDDEN' },
        { code: 404, cat: '4xx', name: 'Not Found', zh: '资源不存在', tip: '检查路由路径、Nginx try_files / proxy_pass 斜杠、或数据库记录是否已删除。', spring: 'NOT_FOUND' },
        { code: 405, cat: '4xx', name: 'Method Not Allowed', zh: 'HTTP 方法不允许', tip: '如用 GET 请求了仅支持 POST 的接口，检查 Allow 响应头与 Controller 注解。', spring: 'METHOD_NOT_ALLOWED' },
        { code: 406, cat: '4xx', name: 'Not Acceptable', zh: '无法返回 Accept 要求的格式', tip: '检查请求头 Accept 与后端 produces / HttpMessageConverter 配置。', spring: 'NOT_ACCEPTABLE' },
        { code: 408, cat: '4xx', name: 'Request Timeout', zh: '客户端请求超时', tip: '客户端建立连接后迟迟未发完请求体，服务端主动断开。', spring: 'REQUEST_TIMEOUT' },
        { code: 409, cat: '4xx', name: 'Conflict', zh: '资源状态冲突', tip: '常见于唯一键重复（如用户名已注册）或乐观锁版本号冲突。', spring: 'CONFLICT' },
        { code: 410, cat: '4xx', name: 'Gone', zh: '资源已永久删除', tip: '比 404 更明确地告知客户端与搜索引擎该资源不会再恢复。', spring: 'GONE' },
        { code: 411, cat: '4xx', name: 'Length Required', zh: '缺少 Content-Length 头', tip: '服务端拒绝没有 Content-Length 的请求体。', spring: 'LENGTH_REQUIRED' },
        { code: 412, cat: '4xx', name: 'Precondition Failed', zh: '前置条件失败', tip: 'If-Match / If-Unmodified-Since 条件不满足，用于防并发覆盖。', spring: 'PRECONDITION_FAILED' },
        { code: 413, cat: '4xx', name: 'Content Too Large', zh: '请求体过大', tip: '检查 Nginx client_max_body_size 与 Spring multipart.max-file-size。', spring: 'PAYLOAD_TOO_LARGE' },
        { code: 414, cat: '4xx', name: 'URI Too Long', zh: 'URL 过长', tip: 'GET 查询参数太多超出服务器限制，建议改用 POST 放请求体。', spring: 'URI_TOO_LONG' },
        { code: 415, cat: '4xx', name: 'Unsupported Media Type', zh: '不支持的 Content-Type', tip: '如后端要 application/json 却发了 text/plain 或 form-urlencoded。', spring: 'UNSUPPORTED_MEDIA_TYPE' },
        { code: 416, cat: '4xx', name: 'Range Not Satisfiable', zh: 'Range 字节范围越界', tip: '断点续传请求的字节区间超出文件实际大小。', spring: 'REQUESTED_RANGE_NOT_SATISFIABLE' },
        { code: 418, cat: '4xx', name: "I'm a teapot", zh: '我是茶壶（彩蛋）', tip: '源自 RFC 2324 愚人节协议，部分站点用来拒绝爬虫或当彩蛋。', spring: 'I_AM_A_TEAPOT' },
        { code: 422, cat: '4xx', name: 'Unprocessable Content', zh: '语义校验失败', tip: 'JSON 语法合法但业务字段校验不通过（如手机号格式错误、余额不足）。', spring: 'UNPROCESSABLE_ENTITY' },
        { code: 426, cat: '4xx', name: 'Upgrade Required', zh: '需要升级协议', tip: '服务端要求客户端切换到 TLS / HTTP2 / WebSocket 等协议。', spring: 'UPGRADE_REQUIRED' },
        { code: 428, cat: '4xx', name: 'Precondition Required', zh: '要求携带条件头', tip: '服务端强制要求带 If-Match 等条件头以防止丢失更新。', spring: 'PRECONDITION_REQUIRED' },
        { code: 429, cat: '4xx', name: 'Too Many Requests', zh: '请求过于频繁（触发限流）', tip: '查看 Retry-After 响应头，实施指数退避或调整限流配额。', spring: 'TOO_MANY_REQUESTS' },
        { code: 431, cat: '4xx', name: 'Request Header Fields Too Large', zh: '请求头过大', tip: '常见于 Cookie 塞太满或 JWT 过长，清理 Cookie 或增大服务端 header 限制。', spring: 'REQUEST_HEADER_FIELDS_TOO_LARGE' },
        { code: 451, cat: '4xx', name: 'Unavailable For Legal Reasons', zh: '因法律原因不可用', tip: '地区合规或版权屏蔽；数字致敬小说《华氏 451 度》。', spring: 'UNAVAILABLE_FOR_LEGAL_REASONS' },
        // 5xx
        { code: 500, cat: '5xx', name: 'Internal Server Error', zh: '服务器内部错误', tip: '后端抛出未捕获异常（如 NPE / SQL 异常），直接查应用日志堆栈。', spring: 'INTERNAL_SERVER_ERROR' },
        { code: 501, cat: '5xx', name: 'Not Implemented', zh: '服务端未实现该功能', tip: '请求方法或能力尚未实现。', spring: 'NOT_IMPLEMENTED' },
        { code: 502, cat: '5xx', name: 'Bad Gateway', zh: '网关错误', tip: 'Nginx/网关连不上上游服务或上游进程崩溃重启，检查后端端口与进程存活。', spring: 'BAD_GATEWAY' },
        { code: 503, cat: '5xx', name: 'Service Unavailable', zh: '服务暂不可用', tip: '服务维护中、线程池/连接池打满或熔断器开启，可稍后重试。', spring: 'SERVICE_UNAVAILABLE' },
        { code: 504, cat: '5xx', name: 'Gateway Timeout', zh: '网关超时', tip: '上游处理时间超过 Nginx proxy_read_timeout / 网关超时阈值，排查慢 SQL 或外部调用。', spring: 'GATEWAY_TIMEOUT' },
        { code: 505, cat: '5xx', name: 'HTTP Version Not Supported', zh: '不支持该 HTTP 版本', tip: '客户端使用的 HTTP 协议版本不受服务器支持。', spring: 'HTTP_VERSION_NOT_SUPPORTED' },
        { code: 507, cat: '5xx', name: 'Insufficient Storage', zh: '服务端存储空间不足', tip: '磁盘满或存储配额耗尽。', spring: 'INSUFFICIENT_STORAGE' },
        { code: 508, cat: '5xx', name: 'Loop Detected', zh: '检测到死循环', tip: '反向代理或符号链接出现无限循环转发。', spring: 'LOOP_DETECTED' },
        { code: 511, cat: '5xx', name: 'Network Authentication Required', zh: '需要网络认证', tip: '常见于校园网/酒店 Wi-Fi 强制门户（Captive Portal）拦截。', spring: 'NETWORK_AUTHENTICATION_REQUIRED' },
        // 非标准（高频运维排障）
        { code: 499, cat: 'nonstd', name: 'Client Closed Request', zh: '客户端主动关闭连接（Nginx）', tip: '前端或调用方超时先断开了连接，而后端还没返回；排查接口耗时或前端超时配置。', spring: null, vendor: 'Nginx' },
        { code: 520, cat: 'nonstd', name: 'Web Server Returned an Unknown Error', zh: '源站返回未知错误（Cloudflare）', tip: '源站重置 TCP 连接或返回了异常响应头，查源站 Nginx/应用日志。', spring: null, vendor: 'Cloudflare' },
        { code: 521, cat: 'nonstd', name: 'Web Server Is Down', zh: '源站拒绝连接（Cloudflare）', tip: '源站 80/443 未监听或防火墙屏蔽了 Cloudflare 回源 IP。', spring: null, vendor: 'Cloudflare' },
        { code: 522, cat: 'nonstd', name: 'Connection Timed Out', zh: '回源连接超时（Cloudflare）', tip: 'TCP 握手超时，检查安全组放行、源站负载或跨区网络丢包。', spring: null, vendor: 'Cloudflare' },
        { code: 524, cat: 'nonstd', name: 'A Timeout Occurred', zh: '源站响应超过 100 秒（Cloudflare）', tip: 'TCP 已连上但源站 100s 内未发回响应头，建议改为异步任务或流式返回。', spring: null, vendor: 'Cloudflare' },
    ];

    function initHttpTool() {
        const searchEl = $('httpSearchInput');
        const clearBtn = $('httpClearSearchBtn');
        const chips = $('httpFilterChips');
        const grid = $('httpGrid');
        const countBadge = $('httpCountBadge');
        if (!grid) return;

        let activeCat = getDraft('http_cat', 'all');

        function highlightTerm(text, q) {
            const raw = String(text || '');
            if (!q) return esc(raw);
            const escapedQ = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            const rx = new RegExp(`(${escapedQ})`, 'gi');
            return raw.split(rx).map((part, idx) => (idx % 2 === 1 ? `<mark class="http-hl">${esc(part)}</mark>` : esc(part))).join('');
        }

        function setCat(cat, save = true) {
            activeCat = cat || 'all';
            chips?.querySelectorAll('[data-http-cat]').forEach((b) => {
                const on = b.dataset.httpCat === activeCat;
                b.classList.toggle('is-active', on);
                b.setAttribute('aria-selected', String(on));
            });
            if (save) setDraft('http_cat', activeCat);
            render();
        }

        function render() {
            const q = (searchEl?.value || '').trim().toLowerCase();
            if (clearBtn) clearBtn.hidden = !q;

            const list = HTTP_STATUSES.filter((item) => {
                if (activeCat !== 'all' && item.cat !== activeCat) return false;
                if (!q) return true;
                return (
                    String(item.code).includes(q) ||
                    item.name.toLowerCase().includes(q) ||
                    item.zh.toLowerCase().includes(q) ||
                    item.tip.toLowerCase().includes(q) ||
                    (item.spring && item.spring.toLowerCase().includes(q)) ||
                    (item.vendor && item.vendor.toLowerCase().includes(q))
                );
            });

            if (countBadge) countBadge.textContent = `${list.length} / ${HTTP_STATUSES.length} 条`;

            if (!list.length) {
                grid.innerHTML = '<div class="wb-empty" style="grid-column:1/-1">没有匹配的状态码，试试输入 404 / 502 / 限流 / 超时</div>';
                return;
            }

            grid.innerHTML = list.map((it) => `
                <div class="http-card">
                    <div class="http-card-head">
                        <div class="http-card-title">
                            <button type="button" class="http-code cat-${it.cat}" data-copy-raw="${it.code}" title="点击复制状态码 ${it.code}">${highlightTerm(it.code, q)}</button>
                            <button type="button" class="http-name" data-copy-raw="${esc(`${it.code} ${it.name}`)}" title="点击复制 ${esc(`${it.code} ${it.name}`)}">${highlightTerm(it.name, q)}</button>
                        </div>
                    </div>
                    <div class="http-desc">${highlightTerm(it.zh, q)}</div>
                    <div class="http-tip">${highlightTerm(it.tip, q)}</div>
                    <div class="http-card-foot">
                        ${it.spring
                            ? `<button type="button" class="http-spring-btn" data-copy-raw="HttpStatus.${it.spring}" title="点击复制 Spring 常量">HttpStatus.${highlightTerm(it.spring, q)}</button>`
                            : `<span class="http-tag-nonstd">${esc(it.vendor || 'Non-standard')} · 非标准扩展</span>`
                        }
                    </div>
                </div>
            `).join('');
        }

        jumpToHttpSearch = (query) => {
            if (searchEl) {
                searchEl.value = query;
                setDraft('http_q', query);
            }
            setCat('all', false);
            searchEl?.focus();
        };

        primaryOutputGetters.http = () => {
            const first = grid.querySelector('.http-spring-btn, .http-code');
            return first ? first.dataset.copyRaw : '';
        };

        searchEl?.addEventListener('input', () => { setDraft('http_q', searchEl.value); render(); });
        clearBtn?.addEventListener('click', () => {
            if (searchEl) searchEl.value = '';
            setDraft('http_q', '');
            render();
            searchEl?.focus();
        });
        chips?.addEventListener('click', (e) => {
            const btn = e.target.closest('[data-http-cat]');
            if (btn) setCat(btn.dataset.httpCat);
        });
        grid.addEventListener('click', (e) => {
            const btn = e.target.closest('[data-copy-raw]');
            if (btn) copyText(btn.dataset.copyRaw);
        });

        function restoreDefault() {
            if (searchEl) searchEl.value = '';
            setCat('all', false);
        }
        toolResetters.push(restoreDefault);

        if (searchEl) searchEl.value = getDraft('http_q', '');
        setCat(activeCat, false);
    }

    /* =====================================================================
       9. 文本处理 & 命名转换
       ===================================================================== */
    function splitIdentifierWords(str) {
        const normalized = toHalfWidth(String(str));
        const matches = normalized.match(/[A-Z]+(?=[A-Z][a-z]|\b)|[A-Z]?[a-z]+|[0-9]+|[\u4e00-\u9fa5]+/g);
        return matches || [];
    }

    function transformLineNaming(line, mode) {
        const trimmed = line.trim();
        if (!trimmed) return line;
        const words = splitIdentifierWords(trimmed);
        if (!words.length) return line;
        if (mode === 'camel') {
            return words.map((w, i) => {
                const low = w.toLowerCase();
                return i === 0 ? low : low.charAt(0).toUpperCase() + low.slice(1);
            }).join('');
        }
        if (mode === 'pascal') {
            return words.map((w) => {
                const low = w.toLowerCase();
                return low.charAt(0).toUpperCase() + low.slice(1);
            }).join('');
        }
        if (mode === 'snake') return words.map((w) => w.toLowerCase()).join('_');
        if (mode === 'kebab') return words.map((w) => w.toLowerCase()).join('-');
        if (mode === 'const') return words.map((w) => w.toUpperCase()).join('_');
        return line;
    }

    function toHalfWidth(str) {
        return str.replace(/[\uFF01-\uFF5E]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xFEE0))
            .replace(/\u3000/g, ' ');
    }

    const TEXT_SAMPLE = [
        '  user_profile_id  ',
        'orderItemCount',
        'HTTPResponseCode',
        'orderItemCount',
        '',
        'gensokyo-kappa-workshop',
        'Ｈｅｌｌｏ　幻想乡　２０２６！',
    ].join('\n');

    function initTextTool() {
        const input = $('textInput');
        const output = $('textOutput');
        const statsBar = $('textStatsBar');
        const inputMeta = $('textInputMeta');
        const outLabel = $('textOutLabel');
        const undoBtn = $('textUndoBtn');
        if (!input || !output) return;

        const undoStack = [];
        let lastOp = getDraft('text_op', 'camel');
        let lastOpLabel = getDraft('text_op_lbl', 'camelCase');

        function updateStats() {
            const s = input.value;
            const chars = [...s].length;
            const noWs = [...s.replace(/\s/g, '')].length;
            const cnChars = (s.match(/[\u4e00-\u9fa5]/g) || []).length;
            const enWords = (s.match(/[A-Za-z0-9]+(?:'[A-Za-z0-9]+)?/g) || []).length;
            const lines = s ? s.split(/\r?\n/).length : 0;
            const bytes = new TextEncoder().encode(s).length;

            if (inputMeta) inputMeta.textContent = `${lines} 行`;
            if (statsBar) {
                const items = [
                    ['总字符', chars],
                    ['不含空白', noWs],
                    ['中文字数', cnChars],
                    ['英文词数', enWords],
                    ['行数', lines],
                    ['UTF-8 字节', bytes],
                ];
                statsBar.innerHTML = items.map(([k, v]) => `
                    <div class="text-stat">
                        <span class="text-stat-k">${k}</span>
                        <span class="text-stat-v">${v.toLocaleString('en-US')}</span>
                    </div>
                `).join('');
            }
        }

        function applyOp(op, label, save = true) {
            lastOp = op;
            lastOpLabel = label;
            if (save) {
                setDraft('text_op', op);
                setDraft('text_op_lbl', label);
            }
            const raw = input.value;
            const lines = raw.split(/\r?\n/);
            const nonEmpty = lines.map((l) => l.trim()).filter(Boolean);
            let res = raw;
            switch (op) {
                case 'upper': res = raw.toUpperCase(); break;
                case 'lower': res = raw.toLowerCase(); break;
                case 'title': res = raw.replace(/\b[a-z]/g, (c) => c.toUpperCase()); break;
                case 'camel':
                case 'pascal':
                case 'snake':
                case 'kebab':
                case 'const':
                    res = lines.map((l) => transformLineNaming(l, op)).join('\n');
                    break;
                case 'trimLines': res = lines.map((l) => l.trim()).join('\n'); break;
                case 'collapseWs': res = lines.map((l) => l.replace(/[ \t]{2,}/g, ' ').trim()).join('\n'); break;
                case 'removeEmpty': res = lines.filter((l) => l.trim().length > 0).join('\n'); break;
                case 'dedupe': res = [...new Set(lines)].join('\n'); break;
                case 'sortAsc': res = [...lines].sort((a, b) => a.localeCompare(b, 'zh-CN')).join('\n'); break;
                case 'sortDesc': res = [...lines].sort((a, b) => b.localeCompare(a, 'zh-CN')).join('\n'); break;
                case 'reverseLines': res = [...lines].reverse().join('\n'); break;
                case 'joinLine': res = nonEmpty.join(' '); break;
                case 'toHalf': res = toHalfWidth(raw); break;
                case 'sqlIn':
                    res = `(${nonEmpty.map((x) => `'${x.replace(/'/g, "''")}'`).join(', ')})`;
                    break;
                case 'jsonArr':
                    res = JSON.stringify(nonEmpty, null, 2);
                    break;
                case 'commaJoin':
                    res = nonEmpty.join(', ');
                    break;
                case 'addLineNo': {
                    const width = String(lines.length).length;
                    res = lines.map((l, idx) => `${String(idx + 1).padStart(width, ' ')}. ${l}`).join('\n');
                    break;
                }
                default: break;
            }
            output.textContent = res;
            if (outLabel) outLabel.textContent = `OUTPUT · ${label}`;
        }

        primaryOutputGetters.text = () => output.textContent || '';

        input.addEventListener('input', () => {
            setDraft('text_in', input.value);
            updateStats();
            if (lastOp) applyOp(lastOp, lastOpLabel, false);
        });

        [$('textCaseBtns'), $('textLineBtns'), $('textDevBtns')].forEach((group) => {
            group?.addEventListener('click', (e) => {
                const btn = e.target.closest('[data-text-op]');
                if (!btn) return;
                applyOp(btn.dataset.textOp, btn.textContent.trim());
            });
        });

        $('textApplyBackBtn')?.addEventListener('click', () => {
            if (!output.textContent) return;
            undoStack.push(input.value);
            if (undoStack.length > 15) undoStack.shift();
            if (undoBtn) undoBtn.hidden = false;
            input.value = output.textContent;
            setDraft('text_in', input.value);
            updateStats();
            showToast('已回填到左侧原文');
        });
        undoBtn?.addEventListener('click', () => {
            if (!undoStack.length) return;
            input.value = undoStack.pop();
            undoBtn.hidden = undoStack.length === 0;
            setDraft('text_in', input.value);
            updateStats();
            if (lastOp) applyOp(lastOp, lastOpLabel, false);
            showToast('已撤销上次回填');
        });

        $('textSampleBtn')?.addEventListener('click', () => {
            input.value = TEXT_SAMPLE;
            setDraft('text_in', TEXT_SAMPLE);
            updateStats();
            applyOp('camel', 'camelCase');
        });
        $('textClearBtn')?.addEventListener('click', () => {
            input.value = '';
            output.textContent = '';
            if (outLabel) outLabel.textContent = 'OUTPUT · 处理结果';
            setDraft('text_in', '');
            updateStats();
        });

        function restoreDefault() {
            undoStack.length = 0;
            if (undoBtn) undoBtn.hidden = true;
            input.value = TEXT_SAMPLE;
            updateStats();
            applyOp('camel', 'camelCase', false);
        }
        toolResetters.push(restoreDefault);

        input.value = getDraft('text_in', TEXT_SAMPLE);
        updateStats();
        applyOp(lastOp, lastOpLabel, false);
    }

    /* =====================================================================
       10. 文本对比 (Line & Inline Diff · 并排 / 统一 / 字符级高亮 / 仅看差异)
       ===================================================================== */
    function computeLineDiff(aLines, bLines, opts = {}) {
        const n = aLines.length;
        const m = bLines.length;
        if (n * m > 4000000) return null;

        const norm = (s) => {
            let out = opts.ignoreWs ? s.trim() : s;
            if (opts.ignoreCase) out = out.toLowerCase();
            return out;
        };
        const aNorm = aLines.map(norm);
        const bNorm = bLines.map(norm);

        const cols = m + 1;
        const dp = new Int32Array((n + 1) * cols);
        for (let i = n - 1; i >= 0; i--) {
            const rowOff = i * cols;
            const nextOff = (i + 1) * cols;
            for (let j = m - 1; j >= 0; j--) {
                if (aNorm[i] === bNorm[j]) {
                    dp[rowOff + j] = dp[nextOff + j + 1] + 1;
                } else {
                    const down = dp[nextOff + j];
                    const right = dp[rowOff + j + 1];
                    dp[rowOff + j] = down >= right ? down : right;
                }
            }
        }

        const ops = [];
        let i = 0, j = 0;
        while (i < n && j < m) {
            if (aNorm[i] === bNorm[j]) {
                ops.push({ type: 'ctx', oldNo: i + 1, newNo: j + 1, oldText: aLines[i], newText: bLines[j], text: bLines[j] });
                i++; j++;
            } else if (dp[(i + 1) * cols + j] >= dp[i * cols + j + 1]) {
                ops.push({ type: 'del', oldNo: i + 1, newNo: '', text: aLines[i] });
                i++;
            } else {
                ops.push({ type: 'add', oldNo: '', newNo: j + 1, text: bLines[j] });
                j++;
            }
        }
        while (i < n) { ops.push({ type: 'del', oldNo: i + 1, newNo: '', text: aLines[i] }); i++; }
        while (j < m) { ops.push({ type: 'add', oldNo: '', newNo: j + 1, text: bLines[j] }); j++; }
        return ops;
    }

    // 行内词元/字符级 LCS 高亮（配对修改行时精确标出变化片段）
    function tokenizeInline(str) {
        return str.match(/[A-Za-z0-9_]+|\s+|[\u4e00-\u9fa5]|[^\sA-Za-z0-9_\u4e00-\u9fa5]/g) || [];
    }

    function computeInlineHighlight(oldStr, newStr) {
        const a = tokenizeInline(oldStr);
        const b = tokenizeInline(newStr);
        if (a.length * b.length > 40000) {
            return { oldHtml: esc(oldStr), newHtml: esc(newStr) };
        }
        const n = a.length, m = b.length, cols = m + 1;
        const dp = new Int32Array((n + 1) * cols);
        for (let i = n - 1; i >= 0; i--) {
            const ro = i * cols, no = (i + 1) * cols;
            for (let j = m - 1; j >= 0; j--) {
                dp[ro + j] = a[i] === b[j] ? dp[no + j + 1] + 1 : Math.max(dp[no + j], dp[ro + j + 1]);
            }
        }
        let oldHtml = '';
        let newHtml = '';
        let i = 0, j = 0;
        while (i < n && j < m) {
            if (a[i] === b[j]) {
                const t = esc(a[i]);
                oldHtml += t;
                newHtml += t;
                i++; j++;
            } else if (dp[(i + 1) * cols + j] >= dp[i * cols + j + 1]) {
                oldHtml += `<span class="diff-char-del">${esc(a[i])}</span>`;
                i++;
            } else {
                newHtml += `<span class="diff-char-add">${esc(b[j])}</span>`;
                j++;
            }
        }
        while (i < n) { oldHtml += `<span class="diff-char-del">${esc(a[i])}</span>`; i++; }
        while (j < m) { newHtml += `<span class="diff-char-add">${esc(b[j])}</span>`; j++; }
        return { oldHtml, newHtml };
    }

    // 将连续 del/add 块配对为行内对比行，支持统一视图与并排视图共享
    function buildDiffRows(ops) {
        const rows = [];
        let idx = 0;
        let modCount = 0;
        while (idx < ops.length) {
            if (ops[idx].type === 'ctx') {
                rows.push({ kind: 'ctx', left: ops[idx], right: ops[idx] });
                idx++;
                continue;
            }
            const dels = [];
            const adds = [];
            while (idx < ops.length && ops[idx].type !== 'ctx') {
                if (ops[idx].type === 'del') dels.push(ops[idx]);
                else adds.push(ops[idx]);
                idx++;
            }
            const pairLen = Math.min(dels.length, adds.length);
            modCount += pairLen;
            for (let k = 0; k < Math.max(dels.length, adds.length); k++) {
                const d = dels[k] || null;
                const a = adds[k] || null;
                if (d && a) {
                    const hl = computeInlineHighlight(d.text, a.text);
                    rows.push({
                        kind: 'mod',
                        left: { ...d, html: hl.oldHtml },
                        right: { ...a, html: hl.newHtml },
                    });
                } else if (d) {
                    rows.push({ kind: 'del', left: { ...d, html: esc(d.text) }, right: null });
                } else if (a) {
                    rows.push({ kind: 'add', left: null, right: { ...a, html: esc(a.text) } });
                }
            }
        }
        return { rows, modCount };
    }

    function applyContextFold(rows, onlyChanges, ctxRadius = 2) {
        if (!onlyChanges) return rows;
        const keep = new Uint8Array(rows.length);
        for (let i = 0; i < rows.length; i++) {
            if (rows[i].kind !== 'ctx') {
                const lo = Math.max(0, i - ctxRadius);
                const hi = Math.min(rows.length - 1, i + ctxRadius);
                for (let k = lo; k <= hi; k++) keep[k] = 1;
            }
        }
        const out = [];
        let skipped = 0;
        for (let i = 0; i < rows.length; i++) {
            if (keep[i]) {
                if (skipped > 0) {
                    out.push({ kind: 'fold', count: skipped });
                    skipped = 0;
                }
                out.push(rows[i]);
            } else {
                skipped++;
            }
        }
        if (skipped > 0) out.push({ kind: 'fold', count: skipped });
        return out;
    }

    const DIFF_SAMPLE_OLD = [
        'server:',
        '  port: 8080',
        '  shutdown: immediate',
        'spring:',
        '  application:',
        '    name: gensokyo-api',
        '  threads:',
        '    virtual:',
        '      enabled: false',
    ].join('\n');

    const DIFF_SAMPLE_NEW = [
        'server:',
        '  port: 8080',
        '  shutdown: graceful',
        '  compression:',
        '    enabled: true',
        'spring:',
        '  application:',
        '    name: kappa-workshop-api',
        '  threads:',
        '    virtual:',
        '      enabled: true',
    ].join('\n');

    function initDiffTool() {
        const oldEl = $('diffOldInput');
        const newEl = $('diffNewInput');
        const outEl = $('diffOutput');
        const ignoreWsEl = $('diffIgnoreWs');
        const ignoreCaseEl = $('diffIgnoreCase');
        const onlyChangesEl = $('diffOnlyChanges');
        const addStat = $('diffAddStat');
        const delStat = $('diffDelStat');
        const modStat = $('diffModStat');
        const oldMeta = $('diffOldLines');
        const newMeta = $('diffNewLines');
        const resultLabel = $('diffResultLabel');
        if (!oldEl || !newEl || !outEl) return;

        let viewMode = getDraft('diff_view', 'split');
        let lastUnifiedText = '';

        function setViewMode(mode, save = true) {
            viewMode = mode === 'unified' ? 'unified' : 'split';
            document.querySelectorAll('#diffViewSeg .wb-seg-btn').forEach((b) => {
                const on = b.dataset.diffView === viewMode;
                b.classList.toggle('is-active', on);
                b.setAttribute('aria-selected', String(on));
            });
            if (resultLabel) resultLabel.textContent = viewMode === 'split' ? 'DIFF 结果 · 并排视图' : 'DIFF 结果 · 统一视图';
            if (save) setDraft('diff_view', viewMode);
            render();
        }
        jumpToSubMode.diff = (sub) => setViewMode(sub);

        function render() {
            const aLines = oldEl.value === '' ? [] : oldEl.value.split(/\r?\n/);
            const bLines = newEl.value === '' ? [] : newEl.value.split(/\r?\n/);
            if (oldMeta) oldMeta.textContent = `${aLines.length} 行`;
            if (newMeta) newMeta.textContent = `${bLines.length} 行`;

            if (!aLines.length && !bLines.length) {
                if (addStat) addStat.textContent = '+0';
                if (delStat) delStat.textContent = '-0';
                if (modStat) modStat.textContent = '~0';
                lastUnifiedText = '';
                outEl.innerHTML = '<div class="wb-empty">在上方粘贴两段文本即可实时对比差异</div>';
                return;
            }

            const ops = computeLineDiff(aLines, bLines, {
                ignoreWs: Boolean(ignoreWsEl?.checked),
                ignoreCase: Boolean(ignoreCaseEl?.checked),
            });
            if (ops === null) {
                outEl.innerHTML = '<div class="wb-empty">文本行数过大（超过 2000×2000 矩阵上限），请分段对比</div>';
                return;
            }

            let adds = 0, dels = 0;
            const unified = ['--- original', '+++ modified'];
            ops.forEach((op) => {
                let sign = ' ';
                if (op.type === 'add') { adds++; sign = '+'; }
                else if (op.type === 'del') { dels++; sign = '-'; }
                unified.push(`${sign}${op.text}`);
            });

            const { rows: rawRows, modCount } = buildDiffRows(ops);
            if (addStat) addStat.textContent = `+${adds}`;
            if (delStat) delStat.textContent = `-${dels}`;
            if (modStat) modStat.textContent = `~${modCount} 修改`;
            lastUnifiedText = unified.join('\n');

            const banner = (adds === 0 && dels === 0)
                ? `<div class="wb-empty" style="color:#34d399">两段文本完全一致（共 ${aLines.length} 行）</div>`
                : '';

            const displayRows = applyContextFold(rawRows, Boolean(onlyChangesEl?.checked));

            if (viewMode === 'split') {
                const head = '<div class="diff-split-head"><span>ORIGINAL · 旧版本</span><span>MODIFIED · 新版本</span></div>';
                const body = displayRows.map((r) => {
                    if (r.kind === 'fold') {
                        return `<div class="diff-fold-row">··· 省略 ${r.count} 行相同内容 ···</div>`;
                    }
                    if (r.kind === 'ctx') {
                        const txt = esc(r.left.oldText ?? r.left.text);
                        return `<div class="diff-split-row"><div class="diff-split-cell"><span class="diff-ln">${r.left.oldNo}</span><span class="diff-sign"> </span><span class="diff-code">${txt}</span></div><div class="diff-split-cell"><span class="diff-ln">${r.right.newNo}</span><span class="diff-sign"> </span><span class="diff-code">${esc(r.right.text)}</span></div></div>`;
                    }
                    const lCell = r.left
                        ? `<div class="diff-split-cell is-del"><span class="diff-ln">${r.left.oldNo}</span><span class="diff-sign">-</span><span class="diff-code">${r.left.html}</span></div>`
                        : `<div class="diff-split-cell is-empty"><span class="diff-ln"></span><span class="diff-sign"></span><span class="diff-code"></span></div>`;
                    const rCell = r.right
                        ? `<div class="diff-split-cell is-add"><span class="diff-ln">${r.right.newNo}</span><span class="diff-sign">+</span><span class="diff-code">${r.right.html}</span></div>`
                        : `<div class="diff-split-cell is-empty"><span class="diff-ln"></span><span class="diff-sign"></span><span class="diff-code"></span></div>`;
                    return `<div class="diff-split-row">${lCell}${rCell}</div>`;
                }).join('');
                outEl.innerHTML = banner + head + body;
            } else {
                const body = displayRows.map((r) => {
                    if (r.kind === 'fold') {
                        return `<div class="diff-fold-row">··· 省略 ${r.count} 行相同内容 ···</div>`;
                    }
                    if (r.kind === 'ctx') {
                        return `<div class="diff-line is-ctx"><span class="diff-ln">${r.left.oldNo}</span><span class="diff-ln">${r.right.newNo}</span><span class="diff-sign"> </span><span class="diff-code">${esc(r.right.text)}</span></div>`;
                    }
                    let chunk = '';
                    if (r.left) {
                        chunk += `<div class="diff-line is-del"><span class="diff-ln">${r.left.oldNo}</span><span class="diff-ln"></span><span class="diff-sign">-</span><span class="diff-code">${r.left.html}</span></div>`;
                    }
                    if (r.right) {
                        chunk += `<div class="diff-line is-add"><span class="diff-ln"></span><span class="diff-ln">${r.right.newNo}</span><span class="diff-sign">+</span><span class="diff-code">${r.right.html}</span></div>`;
                    }
                    return chunk;
                }).join('');
                outEl.innerHTML = banner + body;
            }
        }

        primaryOutputGetters.diff = () => lastUnifiedText;

        $('diffViewSeg')?.addEventListener('click', (e) => {
            const btn = e.target.closest('[data-diff-view]');
            if (btn) setViewMode(btn.dataset.diffView);
        });

        oldEl.addEventListener('input', () => { setDraft('diff_old', oldEl.value); render(); });
        newEl.addEventListener('input', () => { setDraft('diff_new', newEl.value); render(); });
        ignoreWsEl?.addEventListener('change', () => { setDraft('diff_ws', ignoreWsEl.checked); render(); });
        ignoreCaseEl?.addEventListener('change', () => { setDraft('diff_case', ignoreCaseEl.checked); render(); });
        onlyChangesEl?.addEventListener('change', () => { setDraft('diff_only', onlyChangesEl.checked); render(); });

        $('diffSwapBtn')?.addEventListener('click', () => {
            const tmp = oldEl.value;
            oldEl.value = newEl.value;
            newEl.value = tmp;
            setDraft('diff_old', oldEl.value);
            setDraft('diff_new', newEl.value);
            render();
        });
        $('diffSampleBtn')?.addEventListener('click', () => {
            oldEl.value = DIFF_SAMPLE_OLD;
            newEl.value = DIFF_SAMPLE_NEW;
            setDraft('diff_old', DIFF_SAMPLE_OLD);
            setDraft('diff_new', DIFF_SAMPLE_NEW);
            render();
        });
        $('diffClearBtn')?.addEventListener('click', () => {
            oldEl.value = '';
            newEl.value = '';
            setDraft('diff_old', '');
            setDraft('diff_new', '');
            render();
        });
        $('diffCopyBtn')?.addEventListener('click', (e) => {
            copyText(lastUnifiedText, e.currentTarget);
        });

        function restoreDefault() {
            oldEl.value = DIFF_SAMPLE_OLD;
            newEl.value = DIFF_SAMPLE_NEW;
            if (ignoreWsEl) ignoreWsEl.checked = false;
            if (ignoreCaseEl) ignoreCaseEl.checked = false;
            if (onlyChangesEl) onlyChangesEl.checked = false;
            setViewMode('split', false);
        }
        toolResetters.push(restoreDefault);

        oldEl.value = getDraft('diff_old', DIFF_SAMPLE_OLD);
        newEl.value = getDraft('diff_new', DIFF_SAMPLE_NEW);
        if (ignoreWsEl) ignoreWsEl.checked = Boolean(getDraft('diff_ws', false));
        if (ignoreCaseEl) ignoreCaseEl.checked = Boolean(getDraft('diff_case', false));
        if (onlyChangesEl) onlyChangesEl.checked = Boolean(getDraft('diff_only', false));
        setViewMode(viewMode, false);
    }

    /* =====================================================================
       启动入口
       ===================================================================== */
    function init() {
        // 左侧导航切换与置顶按钮
        $('toolTabList')?.addEventListener('click', (e) => {
            const pinBtn = e.target.closest('[data-pin-tool]');
            if (pinBtn) {
                e.stopPropagation();
                togglePinTool(pinBtn.dataset.pinTool);
                return;
            }
            const btn = e.target.closest('[data-tool]');
            if (btn) switchTool(btn.dataset.tool);
        });
        syncPinnedRail();

        // 通用复制按钮委托
        document.addEventListener('click', (e) => {
            const btn = e.target.closest('[data-copy-target]');
            if (!btn) return;
            const target = $(btn.dataset.copyTarget);
            if (!target) return;
            const text = ('value' in target && target.tagName !== 'PRE') ? target.value : target.textContent;
            copyText(text, btn);
        });

        initWorkbenchChrome();
        initCommandPalette();
        initJsonTool();
        initCodecTool();
        initRegexTool();
        initTimeTool();
        initCryptoTool();
        initColorTool();
        initBaseTool();
        initHttpTool();
        initTextTool();
        initDiffTool();

        // URL Hash 深度链接（无 Hash 时恢复上次打开的工具）
        const hashId = (window.location.hash || '').replace(/^#/, '');
        let initialTool = 'json';
        if (hashId && TOOLS_META.some((t) => t.id === hashId)) {
            initialTool = hashId;
        } else {
            try {
                const last = localStorage.getItem(LAST_TOOL_KEY);
                if (last && TOOLS_META.some((t) => t.id === last)) initialTool = last;
            } catch (_) {}
        }
        switchTool(initialTool, false);

        window.addEventListener('hashchange', () => {
            const id = (window.location.hash || '').replace(/^#/, '');
            if (id && TOOLS_META.some((t) => t.id === id) && id !== activeTool) {
                switchTool(id, false);
            }
        });
    }

    document.addEventListener('DOMContentLoaded', init);
})();
