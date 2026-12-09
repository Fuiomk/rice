# 🍚 205 点饭系统

寝室点饭用的小页面。打开、点名字、点餐品、提交，就这样。

- **点饭页**（`src/main.html`）—— 给同学用，手机上打开就能点
- **后台**（`src/admin.html`）—— 给管饭的人用，看汇总、报单、改开关时间

后端跑在 Cloudflare Worker 上，数据存在 KV。零成本，不用服务器。

---

## 给同学

1. 打开点饭页
2. **点自己的名字**（已经点过的人会是灰的，点他会提示你换一个）
3. **点想吃的**（支持按米饭/汤面/炒拌/饺子筛选，选不出也能点「手气抽签」，还会提示你「上次」点的菜）
4. 点 **「提交订单」**

点错了想改？提交后按钮会变成 **「撤销订单」**，点一下就重来，不用找人帮忙。右侧还能直接看**谁还没点**并一键复制催单文案。

> 页面每 15 秒自动刷新（也可点顶部同步胶囊手动刷新）。有人刚下单会弹一条提示，不用手动刷。

---

## 给管饭的人

后台地址：`你的域名/src/admin.html`　点饭页：`你的域名/src/main.html`　密码：**`123`**（没改过的话）

上面能看：

- **实时汇总** —— 一共多少份、多少钱
- **后厨报单 & 分餐单** —— 按菜品统计，点「复制发给老板」直接报单；餐到了点「复制分餐单」按菜品看谁吃哪份
- **谁还没点** —— 列出来，点一下就复制成催单文案
- **近期统计** —— 谁这周点了几次、该给你多少钱
- **帮点一下** —— 替不会用手机的同学补单：选名字 → 按分类挑餐品 → 添加

### 想改开关时间

后台最下面的 **「定时设置」**：

- **点单时段** —— 可以设多组，比如早饭 `06:00–09:00`、午饭 `10:00–11:00`（点饭页顶栏会完整展示所有时段）
- **清空时刻** —— 设成 `03:00`，就等于每天凌晨 3 点自动清掉昨天的单
- 改完点保存，**立刻生效，不用重新部署**

不在时段内的时候，点饭页会显示「今天点单已结束」，大家点不了 —— 但**已经点过的人仍然可以撤销自己的订单**，不会把人锁死。

---

## 部署

> 只需要做一次。之后改设置都在后台点，不用碰这里。

**1. 建 KV 命名空间**　Cloudflare 后台 → Workers & Pages → KV → 创建

**2. 绑到 Worker**　Worker 的 Settings → Variables → KV Namespace Bindings

| 变量名 | 值 |
|---|---|
| `Rice` | 选刚建的命名空间 |

⚠️ 名字**必须正好是 `Rice`**，代码里写死了，绑错所有接口都会报错。

**3. 设密码**（建议）　同一个页面加环境变量：

| 变量名 | 值 |
|---|---|
| `ADMIN_PASSWORD` | 你自己想一个 |

不设的话密码就是公开的 `123`，谁都能进后台清空数据。**设完记得告诉同学新密码。**

**4. 传文件**　把静态文件上传到托管目录（确保 `src/config.js`、`src/main.html`、`src/main.css`、`src/main.js`、`src/admin.html` 在同一目录下）。

**5. 改后端地址**　直接改 `src/config.js`（前后端页面共用同一份配置）：

```js
API_URL: 'https://你的worker域名/',
```

> 本地调试或无后端预览时，可在任意页面地址后加 `?demo=1`（如 `index.html?demo=1`、`src/main.html?demo=1`、`src/admin.html?demo=1`，沙盒后台密码 `123` 或 `demo`），所有操作均运行在浏览器本地沙盒中，不会污染线上 KV 数据。

---

## 文件说明

| 文件 | 是什么 |
|---|---|
| `index.html` / `src/portal.css` / `portal.js` / `gensokyo-3d.js` | 幻想乡 · 结界之扉门户（含 Three.js 3D 结界星仪/五角色专属圣物/全屏 360° 观赏、今日 205 实时点单进度） |
| `src/vendor/three.module.min.js` | 本地打包的 Three.js r187 精简 ES Module（无外部 CDN 依赖，零构建离线可用） |
| `game.html` / `src/game.css` / `game.js` | 幻想乡 · 弹幕演舞 STG（支持灵梦/魔理沙/琪露诺/幽幽子四自机、阴阳玉僚机、决死结界与 Web Audio 音效） |
| `src/icons.js` | 全站自定义 24×24 双色线框矢量 SVG 图标集（33 枚图标，替代原生 Emoji，联动明暗与角色主题色） |
| `src/config.js` | 前端共用配置、48×48 双色矢量餐品 SVG 图标库与可选 `?demo=1` 本地沙盒 |
| `src/gensokyo.css` / `src/gensokyo.js` | 幻想乡和风二次元共用样式、三态明暗/角色主题引擎、自定义弹窗与粒子画布 |
| `src/main.html` / `main.css` / `main.js` | 同学用的点饭工作台 |
| `src/admin.html` / `admin.css` / `admin.js` | 后台管理御札控制台 |
| `Web/intro.html` / `intro.css` / `intro.js` / `src/intro-3d.js` | fuiomk 个人开发终端（含 Three.js 3D 几何星网背景与交互式 `shell.sh` 命令行模拟器） |
| `rice_api.js` | 后端，Cloudflare Worker（部署在 Cloudflare，未在本仓库） |
| `img/` | 封面 + 角色立绘与头像（全部压缩为轻量 WebP） |

所有页面均无构建步骤 —— 改完直接上传即可。

---

## 出问题了怎么办

<details>
<summary><b>点饭页一直显示「离线」</b></summary>

后端连不上。检查：

1. `src/config.js` 里的 `API_URL` 对不对
2. Worker 是不是在运行
3. KV 绑定的名字是不是正好 `Rice`（绑错会返回「KV 綁定 Rice 不存在」）
</details>

<details>
<summary><b>封面和人物卡片是空白的</b></summary>

图片路径不对。`src/main.html` 和 `Web/intro.html` 里写的是 `../img/xxx.webp`，确认 `img/` 目录位置一致。
</details>

<details>
<summary><b>后台登录进去了但什么都看不到</b></summary>

密码错了会被踢回登录页。如果确认密码对，检查 Worker 的 `ADMIN_PASSWORD` 环境变量是不是和你输入的一致。
</details>

<details>
<summary><b>同学说点不了，但时段明明是开的</b></summary>

让后台的人看一眼「定时设置」右上角的**状态标签**：

- **开放中**（绿）＝ 能点
- **已封盘**（粉）＝ 不在时段内

如果显示「已封盘」但你觉得时间设得对，检查**是不是有多个时段** —— 只有落在**某一个**时段内才能点。
</details>

<details>
<summary><b>昨天的订单没清掉</b></summary>

清空是**惰性触发**的：到了「清空时刻」之后，要等**第一个人打开页面**才会清。

如果一整天没人打开，就会留到第二天。想立刻清，后台点「开始新一天」。
</details>

<details>
<summary><b>同学换手机后撤销不了自己的订单</b></summary>

撤销靠的是浏览器里存的一个随机标识。换设备、换浏览器、清缓存之后就对不上了。

让管饭的人在后台帮他撤掉。这是为了不要求登录而做的取舍。
</details>

---

## 想改代码

<details>
<summary><b>几个容易踩的坑</b></summary>

**菜单与名单写在两个地方，改要一起改**

点饭页（`src/main.html`）与后台（`src/admin.html`）现已共用 `src/config.js`；修改名单或菜品时，只需同步更新 `src/config.js` 和 Cloudflare Worker 里的 `rice_api.js` 即可。

**折叠用的隐藏标记必须带父级限定**

```css
/* ✅ */
.food-grid.is-collapsed .food-item.is-hidden { display: none; }

/* ❌ 标记一旦打上就永久生效，展开也回不来 */
.food-item.is-hidden { display: none; }
```

**轮询靠比对去重，别无条件重建页面**

每 15 秒拉一次数据，内容没变就不重建。新增渲染逻辑时如果无条件重建，正在看页面的人会看到列表闪一下。**选中状态要记在 `state` 上，不要只放在 DOM 里。**

**别在 CSS 选择器里用 `var()`**

浏览器能跑，但 VS Code 会报 `Term expected`。要动态控制显示数量，让 JS 给元素打 class。

**前端置灰只是体验，真正的拦截在后端**

比如「不能重复下单」：前端把格子禁用了，后端也要校验。
</details>

<details>
<summary><b>本地想试后端</b></summary>

后端是标准 ES Module，可用 Wrangler 本地运行：

```bash
npx wrangler dev rice_api.js
```

</details>

<details>
<summary><b>接口细节</b></summary>

| 路径 | 方法 | 要密码 | 说明 |
|---|---|:--:|---|
| `/` | GET | — | 取订单。**响应体是裸数组**，定时状态在响应头 `X-Rice-Schedule` |
| `/` | POST | — | 下单，公开 |
| `/` | DELETE | 视情况 | 撤销单条 / 清空全部 |
| `/settings` | GET/POST | ✅ | 读写定时设置 |
| `/stats` | GET | ✅ | 近 N 天统计 |

用响应头而不是改成 `{orders, schedule}`，是为了让**旧版前端不会因为后端升级而立刻坏掉**。

`POST /settings` 的 `action` 三选一：`update`（改设置）、`clearNow`（只清订单）、`startNewDay`（清空+记为今天）。

时间字段格式必须是 `HH:MM`，写错返回 400 并说明是哪一项 —— **不会静默接受然后退回「全天开放」**，那样用户以为设了限制、其实没有。
</details>

<details>
<summary><b>为什么不用账号体系</b></summary>

后台只有一个共享密码。

对 9 个人的寝室来说，多账号、多角色是负担而不是帮助。代价是**看不出「是谁清空了数据」**。如果哪天需要区分操作人，再引入不迟。
</details>
