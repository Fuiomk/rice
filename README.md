# 幻想乡 · 个人空间

纯静态零构建的个人空间与开发工具站（`yukiom.us.ci`），采用 Nocturne Gensokyo 明暗双态与东方四角色主题系统，改完直接推送即可部署。

## 公开站点模块

| 模块 | 入口 | 说明 |
|---|---|---|
| **主站门户** | `index.html` | 全屏 Three.js 3D 结界舞台（五角色专属圣物切换）与全站三界入口 |
| **河童工坊** | `tools.html` | 10 款常用开发者工具箱，全部在浏览器本地运算、零数据上传，支持 `Ctrl+K` 搜索与 `#hash` 直达 |
| **弹幕演舞 STG** | `game.html` | 红魔馆地下室主题东方弹幕射击：3D 透视卷轴长廊与血月、三档难度、四位自机官方立绘符卡 Cut-in 与 Sound Room 切歌、芙兰朵露四阶段经典符卡（含莱瓦汀烈焰巨剑与四重存在分身），完整集成官方像素精灵、弹幕/道具贴图与 OGG BGM |
| **个人开发终端** | `Web/intro.html` | 交互式 `shell.sh` 命令行个人页与 Three.js 3D 几何星网背景 |

---

## 河童工坊（`tools.html`）

左侧导轨按 **已置顶 / 常用 / 文本 / 设计** 分组，支持工具收藏置顶、本地输入草稿自动保存与一键重置、宽屏工作区（`Alt+W`）、`Ctrl+K` 跨工具与 HTTP 状态码直达、`Alt+1..0` / `?` 快捷键及移动端吸顶横向导轨：

- **常用**
  - **JSON 工具**（`#json`）：实时校验与错误行列定位、语法高亮、可折叠交互树形视图（一键复制节点 JSONPath / 值）、JSONPath 实时过滤、递归键名排序、反转义，以及一键推导 Kotlin `data class`（kotlinx / Jackson / 纯 Kotlin）与 TypeScript 接口
  - **编解码 & JWT**（`#codec`）：JWT 令牌三段拆解、语法高亮、过期校验与 Web Crypto `HS256 / HS384 / HS512` 本地验签/重新签发；Base64（URL-Safe、字节比与 Data URL 兼容）；URL / Query 参数点击复制与转 JSON；Unicode & HTML 实体互转
  - **哈希 MD5 / SHA**（`#crypto`）：纯 JS RFC 1321 MD5 / HMAC-MD5 与 Web Crypto SHA-1/256/384/512 / HMAC，支持本地文件拖拽校验和与期望摘要自动比对，以及 UUID v4 / ULID / 高熵密码 / Token 生成
  - **时间戳 & Cron**（`#time`）：实时系统时钟、多时区 Unix 秒/毫秒与日期双向解析、Linux 5 位与 Spring `@Scheduled` 6 位 Cron 字段可视化拆解与触发倒计时推演
  - **进制转换**（`#base`）：基于 `BigInt` 的 2 / 8 / 10 / 16 及自定义 2–36 进制实时联动（自动忽略前缀与下划线，支持负数），附带 8 / 16 / 32-bit 交互式位翻转器、补码 HEX、Kotlin 字面量与 1024/1000 存储容量换算
  - **HTTP 状态码**（`#http`）：收录 53 条 RFC 9110 标准状态码与 Nginx（499）/ Cloudflare（520/521/522/524）常见非标码，支持关键词高亮检索、分类筛选、排查建议与一键复制状态码 / Spring `HttpStatus` 常量
- **文本**
  - **文本处理**（`#text`）：实时统计总字符、不含空白、中文字数、英文词数、行数与 UTF-8 字节；支持大小写、`camelCase` / `PascalCase` / `snake_case` / `kebab-case` / `CONSTANT_CASE`、去空行/合并空格、行去重、升降序排序、SQL `IN (...)` / JSON 数组 / 逗号拼接 / 添加行号、全角转半角及支持撤销的回填原文
  - **文本对比**（`#diff`）：基于 LCS 的**并排视图（Side-by-Side）**与**统一视图**切换，支持行内字符/词元级差异高亮、仅看差异上下文折叠、忽略空白/大小写、左右互换与标准 Unified Patch 复制
  - **正则测试**（`#regex`）：实时高亮匹配、点击行定位高亮、提取全部匹配、捕获分组表、`$1` / `$<name>` 替换预览与常用预设（含 SemVer / 手机号）
- **设计**
  - **颜色 & 配色**（`#color`）：HEX / RGB / HSL / OKLCH / Compose `Color()` / ANSI TrueColor 互转、自定义双色 WCAG 对比度检测、随机灵感色、明度色阶与 Kitty / Alacritty / CSS / Compose 终端配色导出

---

## 文件说明

| 文件 | 说明 |
|---|---|
| `index.html` / `src/portal.css` / `src/portal.js` / `src/gensokyo-3d.js` | 幻想乡主站门户（含 Three.js 3D 结界星仪、五角色圣物与三界入口） |
| `tools.html` / `src/tools.css` / `src/tools.js` | 河童工坊离线开发者工具箱（10 大模块 + `Ctrl+K` 命令面板） |
| `game.html` / `src/game.css` / `src/game.js` | 幻想乡 · 弹幕演舞 STG |
| `Web/intro.html` / `Web/intro.css` / `Web/intro.js` / `src/intro-3d.js` | fuiomk 个人开发终端与 3D 几何星网背景 |
| `src/gensokyo.css` / `src/gensokyo.js` | 全站共用设计 Token、三态明暗与角色主题引擎、通用弹窗与粒子画布 |
| `src/icons.js` | 全站自定义 24×24 双色线框矢量 SVG 图标集（44 枚图标，联动明暗与角色主题色） |
| `src/vendor/three.module.min.js` | 本地打包的 Three.js r187 精简 ES Module（无外部 CDN 依赖，零构建离线可用） |
| `src/main.*` / `src/admin.*` / `src/config.js` | 原 205 寝室点饭页与管理后台（**已从公开导航撤下，文件保留**，仍可通过直链访问） |
| `img/` / `th_res/` | 封面、角色立绘与头像（WebP 压缩）及东方弹幕素材 |

所有页面均无构建步骤 —— 本地预览可用任意静态服务器（如 `python3 -m http.server`），改完直接推送即可。

---

## 归档模块：205 点饭系统

> 原 205 寝室点饭页（`src/main.html`）与后台（`src/admin.html`）已从全站导航与首页撤下，但代码与接口说明完整保留在仓库中，如需重新启用可直接访问对应路径。

<details>
<summary><b>展开查看 205 点饭系统使用、部署与排查说明</b></summary>

### 页面与后端

- **点饭页**（`src/main.html`）—— 同学选名、选餐、提交/撤销订单，每 15 秒轮询同步
- **后台**（`src/admin.html`）—— 查看汇总、复制后厨报单/分餐单、催单、代点、定时开关（默认密码 `123`）
- 后端跑在 Cloudflare Worker（`rice_api.js`，部署在 Cloudflare，未在本仓库），数据存在 KV 命名空间 `Rice`
- 本地调试可在地址后加 `?demo=1`（如 `src/main.html?demo=1`、`src/admin.html?demo=1`，沙盒密码 `123` 或 `demo`）

### Cloudflare 部署

1. 创建 KV 命名空间并绑定到 Worker，变量名必须为 `Rice`
2. 配置环境变量 `ADMIN_PASSWORD`（不设则默认 `123`）
3. 在 `src/config.js` 中修改 `API_URL` 指向你的 Worker 域名

### 常见问题

- **一直显示「离线」**：检查 `src/config.js` 的 `API_URL`、Worker 运行状态与 KV 绑定名 `Rice`
- **图片空白**：确认 `img/` 与 `src/`、`Web/` 相对路径一致
- **后台被踢回登录页**：核对 Worker 的 `ADMIN_PASSWORD`
- **定时已开却显示「已封盘」**：检查多组点单时段是否覆盖当前时间；昨日订单清空为惰性触发，可在后台点「开始新一天」立即清空
- **换手机无法撤销**：撤销凭证存于本地浏览器，换设备后可由后台代撤

### 开发备忘与接口

- 修改名单或菜品时需同步更新 `src/config.js` 与 Worker 端 `rice_api.js`
- 折叠隐藏 class 需带父级限定（如 `.food-grid.is-collapsed .food-item.is-hidden`）
- 轮询比对去重后再更新 DOM，选中状态保存在 `state` 中

| 路径 | 方法 | 要密码 | 说明 |
|---|---|:--:|---|
| `/` | GET | — | 获取订单（裸数组），定时状态在响应头 `X-Rice-Schedule` |
| `/` | POST | — | 提交订单 |
| `/` | DELETE | 视情况 | 撤销单条 / 清空全部 |
| `/settings` | GET/POST | ✅ | 读写定时设置（`action`: `update` / `clearNow` / `startNewDay`） |
| `/stats` | GET | ✅ | 近 N 天统计 |

</details>
