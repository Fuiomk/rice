const TAB_ORDER = ["about", "stack", "motto", "think", "shell"];
const commandMap = {
    about: "cat about.kt",
    stack: "cat build.gradle.kts",
    motto: "cat motto.txt",
    think: "cat thoughts.txt",
    shell: "./shell.sh --interactive"
};

let currentTab = "about";
let typeTimer = null;

function switchTab(event, tab, focusTabBtn = false) {
    if (!commandMap[tab]) return;
    currentTab = tab;
    clearTimeout(typeTimer);

    document.querySelectorAll(".tab").forEach(btn => {
        const isMatch = btn.dataset.tab === tab;
        btn.classList.toggle("active", isMatch);
        btn.setAttribute("aria-selected", String(isMatch));
        btn.setAttribute("tabindex", isMatch ? "0" : "-1");
        if (isMatch && focusTabBtn) btn.focus();
    });

    // 立即切换内容面板，杜绝打字期间右侧高度塌陷与空白闪烁
    document.querySelectorAll(".tab-content").forEach(content => {
        content.classList.toggle("active", content.id === tab);
    });

    if (tab === "shell") {
        requestAnimationFrame(() => document.getElementById("shellInput")?.focus());
    }

    const command = commandMap[tab];
    const commandText = document.getElementById("command-text");
    const reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (reduced) {
        commandText.textContent = command;
        return;
    }

    commandText.textContent = "";
    let i = 0;
    function type() {
        if (i < command.length) {
            commandText.textContent += command.charAt(i);
            i++;
            typeTimer = setTimeout(type, 18);
        }
    }
    type();
}

(() => {
    "use strict";

    // 1. Tab 事件委托与键盘左右方向键无障碍切换
    const tabList = document.querySelector(".tabs");
    if (tabList) {
        tabList.addEventListener("keydown", (e) => {
            if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) return;
            const idx = TAB_ORDER.indexOf(currentTab);
            let next = idx;
            if (e.key === "ArrowRight") next = (idx + 1) % TAB_ORDER.length;
            else if (e.key === "ArrowLeft") next = (idx - 1 + TAB_ORDER.length) % TAB_ORDER.length;
            else if (e.key === "Home") next = 0;
            else if (e.key === "End") next = TAB_ORDER.length - 1;
            e.preventDefault();
            switchTab(e, TAB_ORDER[next], true);
        });
    }

    document.getElementById("cliPromptBar")?.addEventListener("click", (e) => {
        switchTab(e, "shell");
    });

    // 2. 代码块一键复制
    const renderBtnIcon = (name) => (window.GENSOKYO_ICONS ? window.GENSOKYO_ICONS.svg(name) : "");
    document.querySelectorAll("[data-copy-code]").forEach((btn) => {
        btn.addEventListener("click", () => {
            const pre = btn.closest(".code-wrap")?.querySelector("pre.code");
            if (!pre) return;
            const raw = pre.textContent || "";
            const done = () => {
                btn.innerHTML = `${renderBtnIcon("check-circle")}<span>Copied</span>`;
                btn.classList.add("is-copied");
                setTimeout(() => {
                    btn.innerHTML = `${renderBtnIcon("copy")}<span>Copy</span>`;
                    btn.classList.remove("is-copied");
                }, 1600);
            };
            if (navigator.clipboard && window.isSecureContext) {
                navigator.clipboard.writeText(raw).then(done).catch(() => {});
            } else {
                const ta = document.createElement("textarea");
                ta.value = raw;
                ta.style.cssText = "position:fixed;left:-9999px;";
                document.body.appendChild(ta);
                ta.select();
                try { document.execCommand("copy"); done(); } catch (_) {}
                ta.remove();
            }
        });
    });

    // 3. 角色强调色同步
    const ids = ["reimu", "cirno", "marisa", "yuyuko"];
    function syncIntroTheme(id) {
        const next = ids.includes(id) ? id : "reimu";
        document.querySelectorAll("#charSwitcher .cs-btn").forEach(btn => {
            btn.classList.toggle("is-active", btn.dataset.char === next);
        });
    }

    const initial = (window.GENSOKYO_THEME && window.GENSOKYO_THEME.getAccent())
        || document.documentElement.dataset.accent
        || "reimu";
    syncIntroTheme(initial);

    const box = document.getElementById("charSwitcher");
    if (box) {
        box.addEventListener("click", e => {
            const btn = e.target.closest(".cs-btn");
            if (!btn) return;
            if (window.GENSOKYO_THEME) {
                window.GENSOKYO_THEME.setAccent(btn.dataset.char);
            } else {
                document.documentElement.dataset.accent = btn.dataset.char;
                try { localStorage.setItem("charTheme", btn.dataset.char); } catch (_) {}
            }
            syncIntroTheme(btn.dataset.char);
        });
    }

    document.addEventListener("gensokyo:themechange", e => {
        if (e.detail && e.detail.accent) syncIntroTheme(e.detail.accent);
    });

    // 4. 交互式 Shell 模拟器
    const shellOutput = document.getElementById("shellOutput");
    const shellForm = document.getElementById("shellForm");
    const shellInput = document.getElementById("shellInput");
    const shellBox = document.getElementById("shellBox");
    const history = [];
    let histIdx = 0;

    const COMMANDS = [
        "help", "fastfetch", "neofetch", "ls", "cat", "./gradlew run",
        "kotlinc about.kt", "theme", "char", "open", "whoami", "uname -a", "date", "echo", "clear"
    ];

    function esc(s) {
        return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
    }

    function appendLine(html, cls = "") {
        if (!shellOutput) return;
        const div = document.createElement("div");
        div.className = "shell-line" + (cls ? " " + cls : "");
        div.innerHTML = html;
        shellOutput.appendChild(div);
        shellOutput.scrollTop = shellOutput.scrollHeight;
    }

    function printBanner() {
        appendLine(`<span class="cm">// Gensokyo Dev Shell v2.0 (Kotlin 2.0.0-JVM) — 输入 <b>help</b> 查看可用指令</span>`);
    }

    function execCommand(rawCmd) {
        const trimmed = rawCmd.trim();
        appendLine(`<span class="prompt">fuiomk@BNE</span>:<span class="path">~/workspace</span>$ ${esc(trimmed)}`);
        if (!trimmed) return;

        history.push(trimmed);
        histIdx = history.length;

        const parts = trimmed.split(/\s+/);
        const cmd = parts[0].toLowerCase();
        const arg = (parts[1] || "").toLowerCase();

        if (cmd === "clear") {
            shellOutput.innerHTML = "";
            return;
        }
        if (cmd === "help") {
            appendLine([
                `<b>Available Commands:</b>`,
                `  <span class="fn">fastfetch</span>            查看 fuiomk@BNE 系统与主题状态`,
                `  <span class="fn">ls [-la]</span>             列出工作区文件与传送门`,
                `  <span class="fn">cat &lt;file&gt;</span>           跳转到对应代码/随想标签页`,
                `  <span class="fn">./gradlew run</span>        编译并运行 about.kt`,
                `  <span class="fn">theme &lt;light|dark|auto&gt;</span> 切换全站浅色/深色/跟随系统`,
                `  <span class="fn">char &lt;reimu|cirno|marisa|yuyuko&gt;</span> 切换东方角色主题色`,
                `  <span class="fn">open &lt;home|tools|game&gt;</span> 前往门户 / 极客工具台 / 弹幕演舞`,
                `  <span class="fn">clear</span>                清空当前终端屏幕`
            ].join("\n"), "is-pre");
            return;
        }
        if (cmd === "ls") {
            if (arg.includes("l")) {
                appendLine([
                    `-rw-r--r-- 1 fuiomk bne  612 May 29 23:15 <span class="fn">about.kt</span>`,
                    `-rw-r--r-- 1 fuiomk bne  784 May 29 23:15 <span class="fn">build.gradle.kts</span>`,
                    `-rw-r--r-- 1 fuiomk bne  218 May 29 23:15 <span class="str">motto.txt</span>`,
                    `-rw-r--r-- 1 fuiomk bne 1420 May 29 23:15 <span class="str">thoughts.txt</span>`,
                    `lrwxrwxrwx 1 fuiomk bne   16 Dec 15 01:00 <span class="typ">tools</span> -&gt; ../tools.html`,
                    `lrwxrwxrwx 1 fuiomk bne   15 Dec 09 09:00 <span class="typ">danmaku</span> -&gt; ../game.html`
                ].join("\n"), "is-pre");
            } else {
                appendLine(`<span class="fn">about.kt</span>  <span class="fn">build.gradle.kts</span>  <span class="str">motto.txt</span>  <span class="str">thoughts.txt</span>  <span class="typ">tools@</span>  <span class="typ">danmaku@</span>`);
            }
            return;
        }
        if (cmd === "cat") {
            const map = {
                "about.kt": "about",
                "about": "about",
                "build.gradle.kts": "stack",
                "gradle": "stack",
                "motto.txt": "motto",
                "motto": "motto",
                "thoughts.txt": "think",
                "thoughts": "think"
            };
            if (map[arg]) {
                appendLine(`<span class="cm">Opening ${esc(arg)}...</span>`);
                setTimeout(() => switchTab(null, map[arg]), 160);
            } else {
                appendLine(`cat: ${esc(parts[1] || "(missing file)")}: No such file. Try: about.kt, build.gradle.kts, motto.txt, thoughts.txt`, "is-err");
            }
            return;
        }
        if (cmd === "fastfetch" || cmd === "neofetch") {
            const mode = window.GENSOKYO_THEME ? window.GENSOKYO_THEME.getMode() : "light";
            const accent = window.GENSOKYO_THEME ? window.GENSOKYO_THEME.getAccent() : "reimu";
            appendLine([
                `<span class="typ">   _  __     _   _ _       </span>  <b>fuiomk@BNE</b>`,
                `<span class="typ">  | |/ /___ | |_| (_)_ __  </span>  ──────────────────────`,
                `<span class="typ">  | ' // _ \\| __| | | '_ \\ </span>  <b>OS</b>: Windows &amp;&amp; Linux`,
                `<span class="typ">  | . \\ (_) | |_| | | | | |</span>  <b>IDE</b>: IntelliJ IDEA`,
                `<span class="typ">  |_|\\_\\___/ \\__|_|_|_| |_|</span>  <b>Stack</b>: Kotlin 2.0 / Spring Boot / KMP`,
                `                             <b>Theme</b>: ${esc(mode)} · accent=${esc(accent)}`,
                `                             <b>Motto</b>: "Done is better than perfect."`
            ].join("\n"), "is-pre");
            return;
        }
        if (trimmed === "./gradlew run" || cmd === "kotlinc" || cmd === "gradle") {
            appendLine([
                `<span class="cm">&gt; Task :compileKotlinJvm</span>`,
                `<span class="cm">&gt; Task :run</span>`,
                `Developer(name=fuiomk, age=17, mainStack=[Kotlin, Spring Boot, Compose Multiplatform], philosophy=Done is better than perfect.)`,
                `<span class="prompt">BUILD SUCCESSFUL</span> in 418ms (2 actionable tasks: 2 executed)`
            ].join("\n"), "is-pre");
            return;
        }
        if (cmd === "theme") {
            if (["light", "dark", "auto"].includes(arg) && window.GENSOKYO_THEME) {
                window.GENSOKYO_THEME.setMode(arg);
                appendLine(`Switched color mode to <b>${esc(arg)}</b>.`);
            } else {
                appendLine(`Usage: theme &lt;light|dark|auto&gt;`, "is-err");
            }
            return;
        }
        if (cmd === "char") {
            if (ids.includes(arg) && window.GENSOKYO_THEME) {
                window.GENSOKYO_THEME.setAccent(arg);
                appendLine(`Switched Gensokyo accent to <b>${esc(arg)}</b>.`);
            } else {
                appendLine(`Usage: char &lt;reimu|cirno|marisa|yuyuko&gt;`, "is-err");
            }
            return;
        }
        if (cmd === "open") {
            const routes = { home: "../index.html", portal: "../index.html", tools: "../tools.html", lab: "../tools.html", game: "../game.html", danmaku: "../game.html" };
            if (routes[arg]) {
                appendLine(`Navigating to ${esc(routes[arg])}...`);
                window.location.href = routes[arg];
            } else {
                appendLine(`Usage: open &lt;home|tools|game&gt;`, "is-err");
            }
            return;
        }
        if (cmd === "whoami") {
            appendLine(`fuiomk — High school student &amp; Kotlin backend developer @ BNE`);
            return;
        }
        if (cmd === "uname") {
            appendLine(`Linux BNE-workstation 6.8.0-gensokyo #205 SMP PREEMPT_DYNAMIC x86_64 GNU/Linux`);
            return;
        }
        if (cmd === "date") {
            appendLine(esc(new Date().toString()));
            return;
        }
        if (cmd === "echo") {
            appendLine(esc(trimmed.slice(4).trim()));
            return;
        }

        appendLine(`zsh: command not found: ${esc(cmd)} (输入 <b>help</b> 查看支持指令)`, "is-err");
    }

    if (shellForm && shellInput) {
        printBanner();
        execCommand("fastfetch");

        shellForm.addEventListener("submit", (e) => {
            e.preventDefault();
            const val = shellInput.value;
            shellInput.value = "";
            execCommand(val);
        });

        shellInput.addEventListener("keydown", (e) => {
            if (e.key === "ArrowUp") {
                if (!history.length) return;
                e.preventDefault();
                histIdx = Math.max(0, histIdx - 1);
                shellInput.value = history[histIdx] || "";
            } else if (e.key === "ArrowDown") {
                if (!history.length) return;
                e.preventDefault();
                histIdx = Math.min(history.length, histIdx + 1);
                shellInput.value = history[histIdx] || "";
            } else if (e.key === "Tab") {
                const cur = shellInput.value.trim().toLowerCase();
                if (!cur) return;
                const hit = COMMANDS.find((c) => c.startsWith(cur));
                if (hit) {
                    e.preventDefault();
                    shellInput.value = hit + (["cat", "theme", "char", "open"].includes(hit) ? " " : "");
                }
            }
        });

        shellBox?.addEventListener("click", (e) => {
            const chip = e.target.closest(".shell-chip");
            if (chip) {
                execCommand(chip.dataset.cmd || "");
                shellInput.focus();
                return;
            }
            if (window.getSelection()?.toString()) return;
            shellInput.focus();
        });
    }
})();
