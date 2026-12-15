(() => {
    'use strict';

    const $ = (id) => document.getElementById(id);
    const ESC_MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
    const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ESC_MAP[c]);

    /* =====================================================================
       0. 通用 Toast / 剪贴板 / 工具导航 / Ctrl+K 面板
       ===================================================================== */
    let toastTimer = null;
    function showToast(msg) {
        const el = $('toolsToast');
        if (!el) return;
        el.textContent = msg;
        el.classList.add('is-show');
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => el.classList.remove('is-show'), 1800);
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
                const old = span ? span.textContent : '';
                if (span) span.textContent = '已复制';
                setTimeout(() => {
                    triggerBtn.classList.remove('is-copied');
                    if (span && old) span.textContent = old;
                }, 1400);
            }
        } catch (_) {
            showToast('复制失败，请手动选中复制');
        }
    }

    const TOOLS_META = [
        { id: 'json', name: 'JSON / Kotlin data class', desc: '格式化、校验、生成 Kotlin data class & TS 接口', icon: 'braces', keywords: 'json kotlin data class serializable jackson typescript format minify' },
        { id: 'codec', name: '编解码 & JWT 解析器', desc: 'JWT 令牌解析、Base64、URL Query、Unicode / HTML', icon: 'key', keywords: 'jwt token base64 url query encode decode unicode html' },
        { id: 'regex', name: '正则实时实验室', desc: '实时高亮匹配、捕获分组、替换预览与 Kotlin Regex', icon: 'regex', keywords: 'regex regexp 正则 匹配 替换 分组 kotlin' },
        { id: 'time', name: '时间戳 & Cron 表达式', desc: 'Unix 秒/毫秒互转、Spring 6位 / Linux 5位 Cron 推演', icon: 'clock', keywords: 'time timestamp unix cron spring scheduled date iso' },
        { id: 'crypto', name: '哈希 & 随机凭据生成', desc: 'SHA-256/512、HMAC、本地文件校验、UUID/ULID/密码', icon: 'hash', keywords: 'hash sha256 sha512 hmac uuid ulid password token random crypto' },
        { id: 'color', name: '配色 & 终端 Rice 调色板', desc: 'HEX/RGB/HSL/Compose/ANSI、WCAG 对比度、Kitty/Alacritty', icon: 'palette', keywords: 'color hex rgb hsl compose ansi wcag terminal rice kitty alacritty catppuccin tokyo' },
    ];

    let activeTool = 'json';
    function switchTool(toolId, updateHash = true) {
        if (!TOOLS_META.some((t) => t.id === toolId)) toolId = 'json';
        activeTool = toolId;

        document.querySelectorAll('#toolTabList .wb-nav-item').forEach((btn) => {
            const on = btn.dataset.tool === toolId;
            btn.classList.toggle('is-active', on);
            btn.setAttribute('aria-selected', String(on));
        });
        document.querySelectorAll('.wb-panel').forEach((panel) => {
            panel.classList.toggle('is-active', panel.id === `panel-${toolId}`);
        });

        if (updateHash && window.history && window.history.replaceState) {
            window.history.replaceState(null, '', `#${toolId}`);
        }
    }

    function initCommandPalette() {
        const modal = $('cmdModal');
        const input = $('cmdSearchInput');
        const list = $('cmdResultList');
        if (!modal || !input || !list) return;

        let selectedIdx = 0;
        let filtered = TOOLS_META.slice();

        function renderList() {
            const q = input.value.trim().toLowerCase();
            filtered = !q
                ? TOOLS_META.slice()
                : TOOLS_META.filter((t) =>
                    t.name.toLowerCase().includes(q) ||
                    t.desc.toLowerCase().includes(q) ||
                    t.keywords.includes(q)
                );
            selectedIdx = Math.min(selectedIdx, Math.max(0, filtered.length - 1));

            if (!filtered.length) {
                list.innerHTML = `<div class="wb-empty">未找到匹配工具</div>`;
                return;
            }
            const iconFn = (n) => (window.GENSOKYO_ICONS ? window.GENSOKYO_ICONS.svg(n) : '');
            list.innerHTML = filtered.map((t, idx) => `
                <button type="button" class="wb-modal-item${idx === selectedIdx ? ' is-selected' : ''}" data-pick="${t.id}" role="option" aria-selected="${idx === selectedIdx}">
                    <span class="wb-modal-item-left">
                        <span class="wb-nav-ic">${iconFn(t.icon)}</span>
                        <span>
                            <div><strong>${esc(t.name)}</strong></div>
                            <div class="wb-modal-item-sub">${esc(t.desc)}</div>
                        </span>
                    </span>
                    <kbd class="wb-kbd">#${t.id}</kbd>
                </button>
            `).join('');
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
            const btn = e.target.closest('[data-pick]');
            if (!btn) return;
            switchTool(btn.dataset.pick);
            closeModal();
        });

        input.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') { closeModal(); return; }
            if (!filtered.length) return;
            if (e.key === 'ArrowDown') {
                e.preventDefault();
                selectedIdx = (selectedIdx + 1) % filtered.length;
                renderList();
            } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                selectedIdx = (selectedIdx - 1 + filtered.length) % filtered.length;
                renderList();
            } else if (e.key === 'Enter') {
                e.preventDefault();
                switchTool(filtered[selectedIdx].id);
                closeModal();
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
       1. JSON ⇄ Kotlin data class & TypeScript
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

    function initJsonTool() {
        const input = $('jsonInput');
        const output = $('jsonOutput');
        const status = $('jsonStatusBadge');
        const statsEl = $('jsonStatsMeta');
        const outLabel = $('jsonOutLabel');
        const ktOpts = $('kotlinOpts');
        if (!input || !output) return;

        let mode = 'kotlin';

        function run() {
            const raw = input.value.trim();
            if (!raw) {
                status.textContent = '空输入';
                status.className = 'wb-badge';
                statsEl.textContent = '0 keys';
                output.textContent = '';
                return;
            }
            try {
                const parsed = JSON.parse(raw);
                const { keys, maxDepth } = countJsonStats(parsed);
                const bytes = new TextEncoder().encode(raw).length;
                status.textContent = 'JSON 有效';
                status.className = 'wb-badge is-ok';
                statsEl.textContent = `${keys} keys · 深度 ${maxDepth} · ${bytes} B`;

                if (mode === 'kotlin') {
                    outLabel.textContent = 'OUTPUT · KOTLIN';
                    output.textContent = generateKotlin(parsed, {
                        rootName: $('ktRootName')?.value.trim() || 'GensokyoResponse',
                        annotation: $('ktAnnotation')?.value || 'kotlinx',
                        nullable: Boolean($('ktNullable')?.checked),
                        useVar: Boolean($('ktVar')?.checked),
                    });
                } else if (mode === 'typescript') {
                    outLabel.textContent = 'OUTPUT · TYPESCRIPT';
                    output.textContent = generateTypeScript(parsed, $('ktRootName')?.value.trim() || 'GensokyoResponse');
                } else {
                    outLabel.textContent = 'OUTPUT · PRETTY JSON';
                    output.textContent = JSON.stringify(parsed, null, 2);
                }
            } catch (err) {
                status.textContent = '语法错误';
                status.className = 'wb-badge is-err';
                output.textContent = `// JSON 解析失败\n${err.message}`;
            }
        }

        $('jsonModeSeg')?.addEventListener('click', (e) => {
            const btn = e.target.closest('[data-json-mode]');
            if (!btn) return;
            mode = btn.dataset.jsonMode;
            document.querySelectorAll('#jsonModeSeg .wb-seg-btn').forEach((b) => {
                const on = b === btn;
                b.classList.toggle('is-active', on);
                b.setAttribute('aria-selected', String(on));
            });
            if (ktOpts) ktOpts.style.display = mode === 'pretty' ? 'none' : 'flex';
            run();
        });

        ['input', 'change'].forEach((ev) => {
            input.addEventListener(ev, run);
            $('ktRootName')?.addEventListener(ev, run);
            $('ktAnnotation')?.addEventListener(ev, run);
            $('ktNullable')?.addEventListener(ev, run);
            $('ktVar')?.addEventListener(ev, run);
        });

        $('jsonSampleBtn')?.addEventListener('click', () => { input.value = SAMPLE_JSON; run(); });
        $('jsonFormatBtn')?.addEventListener('click', () => {
            try { input.value = JSON.stringify(JSON.parse(input.value), null, 2); run(); }
            catch (_) { showToast('当前 JSON 存在语法错误，无法格式化'); }
        });
        $('jsonMinifyBtn')?.addEventListener('click', () => {
            try { input.value = JSON.stringify(JSON.parse(input.value)); run(); }
            catch (_) { showToast('当前 JSON 存在语法错误，无法压缩'); }
        });
        $('jsonClearBtn')?.addEventListener('click', () => { input.value = ''; run(); });

        input.value = SAMPLE_JSON;
        run();
    }

    /* =====================================================================
       2. 编解码 & JWT 解析器
       ===================================================================== */
    function utf8ToBase64(str, urlSafe = false) {
        const bytes = new TextEncoder().encode(str);
        let bin = '';
        bytes.forEach((b) => { bin += String.fromCharCode(b); });
        let out = btoa(bin);
        if (urlSafe) out = out.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
        return out;
    }

    function base64ToUtf8(b64) {
        let s = String(b64).trim().replace(/-/g, '+').replace(/_/g, '/');
        while (s.length % 4) s += '=';
        const bin = atob(s);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        return new TextDecoder('utf-8', { fatal: false }).decode(bytes);
    }

    function buildSampleJwt() {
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
        return `${h}.${p}.dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk`;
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
        // 子标签切换
        $('codecSubSeg')?.addEventListener('click', (e) => {
            const btn = e.target.closest('[data-codec]');
            if (!btn) return;
            const target = btn.dataset.codec;
            document.querySelectorAll('#codecSubSeg .wb-seg-btn').forEach((b) => {
                const on = b === btn;
                b.classList.toggle('is-active', on);
                b.setAttribute('aria-selected', String(on));
            });
            document.querySelectorAll('#panel-codec .wb-subpanel').forEach((p) => {
                p.classList.toggle('is-active', p.id === `codec-${target}`);
            });
        });

        // 2.1 JWT
        const jwtInput = $('jwtInput');
        const jwtVisual = $('jwtVisual');
        const jwtH = $('jwtHeaderOut');
        const jwtP = $('jwtPayloadOut');
        const jwtExp = $('jwtExpBadge');
        const jwtClaims = $('jwtClaimsGrid');

        function parseJwt() {
            const raw = (jwtInput?.value || '').trim().replace(/^Bearer\s+/i, '');
            if (!raw) {
                jwtVisual.innerHTML = '<span style="color:var(--k-ink-3)">等待输入 JWT…</span>';
                jwtH.textContent = '';
                jwtP.textContent = '';
                jwtExp.textContent = '—';
                jwtExp.className = 'wb-badge';
                jwtClaims.innerHTML = '';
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
                return;
            }
            jwtVisual.innerHTML = `<span class="jwt-part-h">${esc(parts[0])}</span><span class="jwt-dot">.</span><span class="jwt-part-p">${esc(parts[1])}</span><span class="jwt-dot">.</span><span class="jwt-part-s">${esc(parts[2])}</span>`;

            try {
                const headerObj = JSON.parse(base64ToUtf8(parts[0]));
                const payloadObj = JSON.parse(base64ToUtf8(parts[1]));
                jwtH.textContent = JSON.stringify(headerObj, null, 2);
                jwtP.textContent = JSON.stringify(payloadObj, null, 2);

                const claims = [];
                if (headerObj.alg) claims.push(['算法 (alg)', headerObj.alg]);
                if (payloadObj.sub) claims.push(['主体 (sub)', payloadObj.sub]);
                if (payloadObj.iss) claims.push(['签发者 (iss)', payloadObj.iss]);
                if (typeof payloadObj.iat === 'number') claims.push(['签发时间 (iat)', formatLocalDateTime(payloadObj.iat * 1000)]);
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
                    <div class="wb-kv-card">
                        <span class="wb-kv-k">${esc(k)}</span>
                        <span class="wb-kv-v">${esc(v)}</span>
                    </div>
                `).join('');
            } catch (err) {
                jwtH.textContent = `// 解码失败: ${err.message}`;
                jwtP.textContent = '';
                jwtExp.textContent = '解码失败';
                jwtExp.className = 'wb-badge is-err';
                jwtClaims.innerHTML = '';
            }
        }

        jwtInput?.addEventListener('input', parseJwt);
        $('jwtSampleBtn')?.addEventListener('click', () => { jwtInput.value = buildSampleJwt(); parseJwt(); });
        $('jwtClearBtn')?.addEventListener('click', () => { jwtInput.value = ''; parseJwt(); });
        if (jwtInput) { jwtInput.value = buildSampleJwt(); parseJwt(); }

        // 2.2 Base64
        const b64Plain = $('b64Plain');
        const b64Encoded = $('b64Encoded');
        const b64UrlSafe = $('b64UrlSafe');
        const b64Status = $('b64Status');

        function encodeB64() {
            try {
                b64Encoded.value = b64Plain.value ? utf8ToBase64(b64Plain.value, b64UrlSafe.checked) : '';
                b64Status.textContent = '编码成功';
                b64Status.className = 'wb-badge is-ok';
            } catch (_) {
                b64Status.textContent = '编码异常';
                b64Status.className = 'wb-badge is-err';
            }
        }
        function decodeB64() {
            if (!b64Encoded.value.trim()) { b64Plain.value = ''; b64Status.textContent = '双向同步'; b64Status.className = 'wb-badge'; return; }
            try {
                b64Plain.value = base64ToUtf8(b64Encoded.value);
                b64Status.textContent = '解码成功';
                b64Status.className = 'wb-badge is-ok';
            } catch (_) {
                b64Status.textContent = '非法 Base64';
                b64Status.className = 'wb-badge is-err';
            }
        }
        b64Plain?.addEventListener('input', encodeB64);
        b64Encoded?.addEventListener('input', decodeB64);
        b64UrlSafe?.addEventListener('change', encodeB64);
        $('b64SampleBtn')?.addEventListener('click', () => { b64Plain.value = '幻想乡 · Kotlin & Spring Boot 开发者工具台'; encodeB64(); });
        $('b64ClearBtn')?.addEventListener('click', () => { b64Plain.value = ''; b64Encoded.value = ''; b64Status.textContent = '双向同步'; b64Status.className = 'wb-badge'; });
        if (b64Plain) { b64Plain.value = 'Done is better than perfect. 幻想乡'; encodeB64(); }

        // 2.3 URL & Query
        const urlPlain = $('urlPlain');
        const urlEncoded = $('urlEncoded');
        const urlTable = $('urlParamsTable');
        const urlCount = $('urlParamCount');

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

            const entries = params ? [...params.entries()] : [];
            if (urlCount) urlCount.textContent = `${entries.length} params`;
            if (!entries.length) {
                urlTable.innerHTML = '<div class="wb-empty">未检测到 Query 参数（输入带 ?a=1&amp;b=2 的链接即可自动拆解）</div>';
                return;
            }
            urlTable.innerHTML = `<table class="wb-table"><thead><tr><th>KEY</th><th>VALUE</th></tr></thead><tbody>${entries.map(([k, v]) => `<tr><td>${esc(k)}</td><td>${esc(v)}</td></tr>`).join('')}</tbody></table>`;
        }

        urlPlain?.addEventListener('input', () => {
            urlEncoded.value = encodeURIComponent(urlPlain.value);
            renderQueryTable(urlPlain.value);
        });
        urlEncoded?.addEventListener('input', () => {
            try {
                urlPlain.value = decodeURIComponent(urlEncoded.value);
                renderQueryTable(urlPlain.value);
            } catch (_) {}
        });
        $('urlSampleBtn')?.addEventListener('click', () => {
            urlPlain.value = 'https://yukiom.us.ci/api/spell?character=博丽灵梦&stage=6&focus=true&tag=红魔乡';
            urlEncoded.value = encodeURIComponent(urlPlain.value);
            renderQueryTable(urlPlain.value);
        });
        if (urlPlain) {
            urlPlain.value = 'https://yukiom.us.ci/api/spell?character=博丽灵梦&stage=6&focus=true';
            urlEncoded.value = encodeURIComponent(urlPlain.value);
            renderQueryTable(urlPlain.value);
        }

        // 2.4 Unicode / HTML
        const escPlain = $('escPlain');
        const escEncoded = $('escEncoded');
        let escMode = 'unicode';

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
        }
        function syncEscBack() {
            escPlain.value = escMode === 'unicode' ? fromUnicode(escEncoded.value) : fromHtmlEnt(escEncoded.value);
        }

        $('escModeSeg')?.addEventListener('click', (e) => {
            const btn = e.target.closest('[data-esc-mode]');
            if (!btn) return;
            escMode = btn.dataset.escMode;
            document.querySelectorAll('#escModeSeg .wb-seg-btn').forEach((b) => b.classList.toggle('is-active', b === btn));
            syncEscForward();
        });
        escPlain?.addEventListener('input', syncEscForward);
        escEncoded?.addEventListener('input', syncEscBack);
        if (escPlain) { escPlain.value = '幻想乡 <Gensokyo> & "Kotlin"'; syncEscForward(); }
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
        cn: {
            pattern: '[\\u4e00-\\u9fa5]+',
            flags: 'g',
            text: '幻想乡 Nocturne Gensokyo — Kotlin 2.0 极客工具台',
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
                    html += `<mark class="${cls}" title="Match #${idx + 1} [${m.index}, ${end}]">${esc(m.text || '∅')}</mark>`;
                    cursor = Math.max(cursor, end);
                });
                if (cursor < text.length) html += esc(text.slice(cursor));
                hlOut.innerHTML = html;
            }

            // 表格渲染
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
                    return `<tr><td>${idx + 1}</td><td>${m.index}–${m.index + m.text.length}</td><td>${esc(m.text)}</td><td>${esc(gParts.join(' · ') || '—')}</td></tr>`;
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

        $('regexFlags')?.addEventListener('click', (e) => {
            const btn = e.target.closest('.flag-btn');
            if (!btn) return;
            btn.classList.toggle('is-on');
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

        $('regexClearTextBtn')?.addEventListener('click', () => { textInput.value = ''; run(); });

        patInput.addEventListener('input', run);
        textInput.addEventListener('input', run);
        repInput.addEventListener('input', run);

        // 载入默认示例
        const def = REGEX_PRESETS.email;
        patInput.value = def.pattern;
        setFlags(def.flags);
        textInput.value = def.text;
        repInput.value = def.replace;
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
            const weekdays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
            const rows = [
                ['本地时间', `${formatLocalDateTime(ms)} (${weekdays[d.getDay()]})`],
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
        tsInput?.addEventListener('input', parseTimestamp);
        $('tsNowBtn')?.addEventListener('click', () => { tsInput.value = String(Date.now()); parseTimestamp(); });
        $('tsMidnightBtn')?.addEventListener('click', () => {
            const d = new Date();
            d.setHours(0, 0, 0, 0);
            tsInput.value = String(d.getTime());
            parseTimestamp();
        });
        if (tsInput) { tsInput.value = String(Date.now()); parseTimestamp(); }

        // Cron
        const cronInput = $('cronInput');
        const cronBadge = $('cronKindBadge');
        const cronSummary = $('cronSummary');
        const cronNextList = $('cronNextList');

        function runCron() {
            const expr = (cronInput?.value || '').trim();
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

        cronInput?.addEventListener('input', runCron);
        $('cronPresets')?.addEventListener('click', (e) => {
            const chip = e.target.closest('[data-cron]');
            if (!chip) return;
            cronInput.value = chip.dataset.cron;
            runCron();
        });
        runCron();
    }

    /* =====================================================================
       5. 哈希摘要 & 高熵随机凭据生成
       ===================================================================== */
    function bufToHex(buf, upper = false) {
        const hex = [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
        return upper ? hex.toUpperCase() : hex;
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
        const upperCheck = $('hashUpperCheck');
        const hashList = $('hashList');
        const fileInput = $('hashFileInput');
        const fileBanner = $('hashFileBanner');
        let activeFileBuf = null;
        let activeFileName = '';

        async function computeHashes() {
            const algos = ['SHA-1', 'SHA-256', 'SHA-384', 'SHA-512'];
            const upper = Boolean(upperCheck?.checked);
            const secret = hmacInput?.value || '';
            const dataBuf = activeFileBuf || new TextEncoder().encode(hashInput?.value || '');

            if (!window.crypto || !window.crypto.subtle) {
                hashList.innerHTML = '<div class="wb-empty">当前环境不支持 Web Crypto API（需 HTTPS 或 localhost）</div>';
                return;
            }

            const rows = await Promise.all(algos.map(async (alg) => {
                let digest;
                if (secret) {
                    const key = await crypto.subtle.importKey(
                        'raw',
                        new TextEncoder().encode(secret),
                        { name: 'HMAC', hash: alg },
                        false,
                        ['sign']
                    );
                    digest = await crypto.subtle.sign('HMAC', key, dataBuf);
                } else {
                    digest = await crypto.subtle.digest(alg, dataBuf);
                }
                return { label: secret ? `HMAC-${alg}` : alg, value: bufToHex(digest, upper) };
            }));

            hashList.innerHTML = rows.map((r) => `
                <div class="hash-row">
                    <div class="hash-row-head">
                        <span>${esc(r.label)}</span>
                        <button type="button" class="wb-copy-btn" data-copy-raw="${esc(r.value)}">复制</button>
                    </div>
                    <div class="hash-val">${esc(r.value)}</div>
                </div>
            `).join('');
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
            computeHashes();
        });
        hmacInput?.addEventListener('input', computeHashes);
        upperCheck?.addEventListener('change', computeHashes);

        fileInput?.addEventListener('change', async () => {
            const f = fileInput.files && fileInput.files[0];
            if (!f) return;
            activeFileBuf = await f.arrayBuffer();
            activeFileName = `${f.name} (${(f.size / 1024).toFixed(1)} KB)`;
            if (fileBanner) {
                fileBanner.hidden = false;
                fileBanner.innerHTML = `<span>正在校验文件：<strong>${esc(activeFileName)}</strong></span><button type="button" class="wb-btn wb-btn-xs" id="clearFileHashBtn">切回文本</button>`;
                $('clearFileHashBtn')?.addEventListener('click', () => {
                    activeFileBuf = null;
                    fileInput.value = '';
                    fileBanner.hidden = true;
                    computeHashes();
                });
            }
            computeHashes();
        });

        if (hashInput) {
            hashInput.value = 'gensokyo-workbench';
            computeHashes();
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

        [genType, genCount, genLen, $('csUpper'), $('csLower'), $('csNum'), $('csSym')].forEach((el) => {
            el?.addEventListener('change', runGen);
            el?.addEventListener('input', runGen);
        });
        $('genRefreshBtn')?.addEventListener('click', runGen);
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

    function initColorTool() {
        const nativePicker = $('colorNativePicker');
        const textInput = $('colorTextInput');
        const swatchFill = $('colorSwatchFill');
        const contrastRow = $('colorContrastRow');
        const formatsBox = $('colorFormats');
        const rampBox = $('colorRamp');
        const wcagBadge = $('colorWcagBadge');
        if (!nativePicker || !textInput) return;

        function renderColor(rgb, syncText = false) {
            const [r, g, b] = rgb;
            const hex = rgbToHex(r, g, b);
            const [h, s, l] = rgbToHsl(r, g, b);

            nativePicker.value = hex;
            swatchFill.style.background = hex;
            if (syncText) textInput.value = hex;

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

            const hexUpper = hex.slice(1).toUpperCase();
            const fmtRows = [
                ['HEX', hex],
                ['RGB', `rgb(${r}, ${g}, ${b})`],
                ['HSL', `hsl(${h}, ${s}%, ${l}%)`],
                ['Compose', `Color(0xFF${hexUpper})`],
                ['ANSI 24b', `\\x1b[38;2;${r};${g};${b}m`],
            ];
            formatsBox.innerHTML = fmtRows.map(([k, v]) => `
                <div class="color-fmt-row">
                    <span class="color-fmt-k">${k}</span>
                    <span class="color-fmt-v">${esc(v)}</span>
                    <button type="button" class="wb-copy-btn" data-copy-raw="${esc(v)}">复制</button>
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
        let activeRice = 'nocturne';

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

        chipsBox?.addEventListener('click', (e) => {
            const btn = e.target.closest('[data-rice]');
            if (!btn) return;
            activeRice = btn.dataset.rice;
            renderRice();
        });
        exportSel?.addEventListener('change', renderRice);
        previewBox?.addEventListener('click', (e) => {
            const sw = e.target.closest('[data-inspect-hex]');
            if (!sw) return;
            const rgb = parseColorInput(sw.dataset.inspectHex);
            if (rgb) renderColor(rgb, true);
            copyText(sw.dataset.inspectHex);
        });

        renderColor([244, 91, 118], true);
        renderRice();
    }

    /* =====================================================================
       启动入口
       ===================================================================== */
    function init() {
        // 左侧导航切换
        $('toolTabList')?.addEventListener('click', (e) => {
            const btn = e.target.closest('[data-tool]');
            if (btn) switchTool(btn.dataset.tool);
        });

        // 通用复制按钮委托
        document.addEventListener('click', (e) => {
            const btn = e.target.closest('[data-copy-target]');
            if (!btn) return;
            const target = $(btn.dataset.copyTarget);
            if (!target) return;
            const text = ('value' in target && target.tagName !== 'PRE') ? target.value : target.textContent;
            copyText(text, btn);
        });

        // URL Hash 深度链接
        const hashId = (window.location.hash || '').replace(/^#/, '');
        if (hashId && TOOLS_META.some((t) => t.id === hashId)) {
            switchTool(hashId, false);
        }
        window.addEventListener('hashchange', () => {
            const id = (window.location.hash || '').replace(/^#/, '');
            if (id && TOOLS_META.some((t) => t.id === id) && id !== activeTool) {
                switchTool(id, false);
            }
        });

        initCommandPalette();
        initJsonTool();
        initCodecTool();
        initRegexTool();
        initTimeTool();
        initCryptoTool();
        initColorTool();
    }

    document.addEventListener('DOMContentLoaded', init);
})();
