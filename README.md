# 金融知识学习（Finance Course Site · Astro + MDX）

> **在线阅读（GitHub Pages）**：**[https://zkkk817.github.io/finance-course/](https://zkkk817.github.io/finance-course/)**
> （全站搜索：[https://zkkk817.github.io/finance-course/search/](https://zkkk817.github.io/finance-course/search/) · 错题本：[https://zkkk817.github.io/finance-course/review/](https://zkkk817.github.io/finance-course/review/)）

一个面向中文学习者的开源系统性金融与股票知识文档站。全站采用 **Astro 7 + MDX + KaTeX + Pagefind** 构建为纯静态网站：**72 课完整上线（M0–M7 八大模块）**、**216 道即时判分自测题**、**5 个轻量金融交互计算器**与 **3 张响应式机制结构图**，零后端、零账号依赖，学习进度与错题记录全部保留在当前浏览器本地。

---

## 核心特性

- **完整 72 课体系（零占位）**：覆盖金融体系导航、货币利率与杠杆、核心金融品种、盘面与技术边界、宏观经济与政策、风险组合与行为决策、公司财报与估值、综合实战复盘，每课聚焦一个核心概念，配历史案例、美股对照、边界 Callout 与 3 道自测题。
- **12 课最短入门路径**：首页 `/` 与单课页提供 12 课精选入门路径（`0-2 / 1-1 / 1-2 / 1-4 / 2-1 / 2-2 / 2-5 / 2-7 / 3-1 / 3-2 / 5-2 / 5-3`），引导零基础读者按最短闭环建立金融直觉。
- **极简三栏流式排版 + 双主题切换**：左栏 72 课大纲（支持一键收起/拉出与移动端抽屉）、中间流式正文（`1366px` 小窗与 `1920px` / `2560px` 全屏等比适配，搭配顶部阅读进度条与 Callout 容器）、右栏页内目录（TOC 实时高亮与旧锚点兼容跳转），默认黑底白字并支持一键切换浅色模式。
- **5 个纯前端交互计算器 + 3 张 SVG 机制图**：无需任何后端或第三方图表库，在课程内直接动手调节参数验证数学机制，并支持深/浅双主题 CSS 变量联动。
- **静态全文检索与离线可用**：构建期通过 Pagefind 对 72 课正文建立 `zh-cn` 静态索引（排除侧栏/TOC/沙盒控件），支持 `Ctrl/⌘ + K` 快捷唤起搜索；KaTeX 公式与自定义 SVG 图表在构建期静态渲染。

---

## 课程体系总览（M0–M7 共 72 课）

| 模块 | 主题 | 课数 | 涵盖核心内容 |
| --- | --- | ---: | --- |
| **M0** | [学习导航与金融体系](https://zkkk817.github.io/finance-course/modules/m0/) | 3 | 证据分层与风险预算、货币循环、银行/券商/基金/保险/清算系统地图 |
| **M1** | [金融基础：货币、时间与风险](https://zkkk817.github.io/finance-course/modules/m1/) | 7 | 货币与 M2、利息与基准利率、复利与现值、通胀与实际利率、风险溢价、杠杆与强平、流动性与信用 |
| **M2** | [核心金融品种与关键指标](https://zkkk817.github.io/finance-course/modules/m2/) | 20 | 股票、债券、基金、指数与 ETF、分红、可转债、交易规则、盘口成本、期权、期货、外汇、黄金商品、REITs 与现金工具 |
| **M3** | [盘面数据与技术分析边界](https://zkkk817.github.io/finance-course/modules/m3/) | 9 | 技术分析边界、K 线与分时、成交量、趋势与支撑阻力、均线、MACD、RSI/KDJ/布林带、盘口与龙虎榜、策略验证与过拟合 |
| **M4** | [宏观经济、政策与关键数据](https://zkkk817.github.io/finance-course/modules/m4/) | 16 | GDP、高频增长、PMI、CPI/PPI/PCE、非农与就业、社融与信贷脉冲、收益率曲线、中国与美联储工具、五渠道传导、财政政策、国际收支、美元周期、事件四步映射、三周期仪表盘 |
| **M5** | [风险、组合与决策](https://zkkk817.github.io/finance-course/modules/m5/) | 6 | 行为偏差与反脆弱清单、不确定性与仓位、投资决策日志、组合风险度量、分散与相关性、资产配置与再平衡 |
| **M6** | [公司、财报与估值](https://zkkk817.github.io/finance-course/modules/m6/) | 7 | 商业模式与 ROIC、三张财务报表勾稽、利润质量、现金流与偿债、杜邦分析、相对估值（PE/PB/PS/EV-EBITDA）、DCF 与敏感性分析 |
| **M7** | [综合案例与实战复盘](https://zkkk817.github.io/finance-course/modules/m7/) | 4 | 公司研究案例、美国宏观案例、中国政策案例、亏损归因案例 |

---

## 交互计算器与机制图清单

### 5 个金融交互计算器（`<InteractiveSandbox />`）

| 所属课程 | 组件标识 | 交互功能与算例边界 |
| --- | --- | --- |
| `1-3` [复利与现值](https://zkkk817.github.io/finance-course/courses/1-3-compound-pv/) | `compound-pv` | 调节本金、年化利率、年限与折现率，实时对比复利 vs 单利终值曲线与今日现值 |
| `1-6` [杠杆与强平](https://zkkk817.github.io/finance-course/courses/1-6-leverage/) | `leverage` | 调节初始保证金、杠杆倍数、标的价格变动与维持保证金门槛，精确区分安全缓冲、接近追保、触发强平、权益归零、穿仓负权益与低初始保证金开仓告警 |
| `2-12` [基金指标](https://zkkk817.github.io/finance-course/courses/2-12-fund-metrics/) | `fund-dca` | 调节月定投金额、持有年限、费前收益与高费率方案，以 `0.20%` 指数基线对比费率复利侵蚀差额 |
| `2-17` [期权入门](https://zkkk817.github.io/finance-course/courses/2-17-options/) | `options-payoff` | 切换 Call/Put 与 Long/Short，调节行权价、权利金与到期标的价格（横轴随平衡点动态扩展，完整标注盈亏平衡点） |
| `6-7` [DCF 估值](https://zkkk817.github.io/finance-course/courses/6-7-dcf/) | `dcf` | 调节 WACC 与永续增长率 `g`（含 `WACC <= g` 防错保护），实时联动每股内在价值、终值占比与 5×5 敏感性矩阵 |

### 3 张响应式机制结构图（`<MechanismDiagram />`）

| 所属课程 | 组件标识 | 机制图内容 |
| --- | --- | --- |
| `4-5` [美国就业数据](https://zkkk817.github.io/finance-course/courses/4-5-nonfarm/) | `nonfarm` | 非农预期差（CES/CPS 口径核对）→ 美联储利率路径 → 美债名义/实际利率 → 债/股/汇/黄金四资产条件传导与三周期否证回路 |
| `4-10` [货币政策传导](https://zkkk817.github.io/finance-course/courses/4-10-policy-transmission/) | `policy-transmission` | 央行政策操作 → 利率/信贷/资产价格/汇率/预期五渠道并发传导 → 实体与资产反馈回路 |
| `6-2` [三张财务报表](https://zkkk817.github.io/finance-course/courses/6-2-financial-statements/) | `financial-statements` | 利润表 ↔ 现金流量表 ↔ 资产负债表四大核心勾稽桥（间接法调节、留存收益、货币资金、营运资本与折旧桥） |

---

## 本地快速启动

### 环境要求

- **Node.js ≥ 22.23.4**，**npm ≥ 9.6**
- **Python ≥ 3.12**（仅用于运行 `scripts/verify_course_data.py` 数据严格校验）

### 一键构建与本地预览

```bash
npm ci && npm run build && npm run preview
```

默认预览地址：`http://localhost:4321/finance-course/`（已配置 `base: '/finance-course'`，全站检索请访问 `http://localhost:4321/finance-course/search/`）。

- **开发模式（热重载）**：`npm run dev`（访问 `http://localhost:4321/finance-course/`；注意：`dev` 模式尚未运行 Pagefind，`/finance-course/search/` 会显示构建提示，检索功能请用 `npm run build && npm run preview` 验证）
- **遥测权限提示**：若在受限环境构建报 `EPERM ... astro\Config`，请先设置环境变量 `ASTRO_TELEMETRY_DISABLED=1` 再执行上述命令。
- **GitHub Pages 自动部署**：仓库已内置 `.github/workflows/deploy.yml` 与 `public/.nojekyll`。在 GitHub 仓库的 **Settings → Pages → Build and deployment → Source** 选择 **GitHub Actions**，推送至 `main` 分支（或手动触发 `workflow_dispatch`）即可在跑通全部 4 项质量门禁后自动发布至 `https://zkkk817.github.io/finance-course/`。

---

## 四项质量门禁命令

提交内容或样式修改后，请在仓库根目录依次跑通以下全部四项门禁（任一项失败即阻断发布）：

```bash
node scripts/check-course.mjs                  # 校验 72 课双向目录、7 节顺序、类比失效小节、美股对照、216 题 Quiz ID 与 1500–2500 汉字契约
npm run check                                  # 运行 astro check + TypeScript 严格类型诊断（0 errors）
npm run build                                  # 复验脚本 + Astro 84 页静态构建 + Pagefind 中文全文索引（仅索引 courses/*）
python scripts/verify_course_data.py . --strict # 严格核验数据快照、来源域名、unavailable 声明与页脚观测期/校核日（0 errors, 0 warnings）
```

预期终端核心指标：
- `check-course.mjs` → `RESULT catalog_total=72 published=72 planned=0 mdx=72 failures=0`
- `npm run check` → `0 errors, 0 warnings, 0 hints`
- `npm run build` → `84 page(s) built`，Pagefind `Indexed 72 pages` / `Indexed 1 language: zh-cn`
- `verify_course_data.py . --strict` → `RESULT courses=72 errors=0 warnings=0 strict=True exit=0`

---

## 目录结构

```text
.
├── .github/workflows/deploy.yml     # GitHub Pages 自动校验与构建部署工作流
├── astro.config.mjs                 # Astro 7 配置（site/base、unified + remark-math + rehype-katex + callouts + base-links）
├── package.json / tsconfig.json     # 构建脚本与 TypeScript 严格配置
├── data/                            # 静态宏观/样本数据 JSON 快照（0-2、1-1、4-5 等课程数据源）
├── public/
│   ├── .nojekyll                    # 避免 GitHub Pages 忽略 _astro/ 静态资源目录
│   └── favicon.svg                  # 站点图标
├── scripts/
│   ├── check-course.mjs             # 72 课内容结构、Quiz ID、汉字数与目录双向门禁
│   └── verify_course_data.py        # 构建产物数据快照、来源、unavailable 与页脚严格核验
└── src/
    ├── content.config.ts            # Astro 内容集合 + z.strictObject schema
    ├── content/courses/*.mdx        # 72 门课程 MDX 正文（文件名 = <课号>-<slug>.mdx）
    ├── data/course-catalog.json     # M0–M7 统一目录与 12 课 introPath 契约
    ├── layouts/BaseLayout.astro     # 顶栏、移动抽屉、流式三栏骨架、阅读进度条与页脚
    ├── components/
    │   ├── Chart.astro              # 构建期纯 SVG 折线 / 柱状图组件
    │   ├── InteractiveSandbox.astro # 5 个轻量金融交互计算器容器（data-pagefind-ignore）
    │   ├── MechanismDiagram.astro   # 3 张构建期响应式 SVG 核心机制图（data-pagefind-ignore）
    │   ├── Quiz.astro               # 单课自测题组件（即时判分、解析与错题归集）
    │   ├── Sidebar.astro            # 72 课可折叠大纲侧栏
    │   └── TableOfContents.astro    # 右侧页内目录与滚动监听联动
    ├── lib/
    │   ├── catalog-core.mjs / .d.mts# 目录与 MDX 双向校验共享核心
    │   ├── course-snapshots.ts      # 数值快照与 unavailable 缺项声明登记
    │   ├── courses.ts               # 目录合并、上下课与入门路径解析
    │   ├── rehype-base-links.mjs    # 零依赖 Rehype 插件（为 MDX 站内根路径链接自动补齐 base 前缀）
    │   ├── rehype-course-callouts.mjs# 零依赖 Rehype 插件（为类比失效与常见误区注入 Callout 容器）
    │   └── site.ts                  # 站点标题、子路径前缀工具、学习阶段常量与默认校核日期
    ├── pages/
    │   ├── index.astro              # 首页：12 课入门路径 + M0–M7 模块总览
    │   ├── modules/[slug].astro     # M0–M7 模块概览页
    │   ├── courses/[...id].astro    # 72 课正文、数据快照、来源与上下课导航
    │   ├── review.astro             # 错题本（按课聚合、已掌握移除与二次清空确认）
    │   ├── search.astro             # Pagefind 静态全文检索页
    │   └── components.mdx           # KaTeX 公式与 Chart 图表组件示例页
    ├── scripts/
    │   ├── site.ts                  # 主题、侧栏、抽屉、TOC（含旧锚点映射）、进度条、Quiz、错题本、搜索挂载
    │   └── sandboxes.ts             # 5 个交互计算器纯前端 DOM / SVG 运行时逻辑
    └── styles/global.css            # 黑底白字默认 + 浅色切换 Token 与流式响应式样式
```

---

## 内容契约与本地状态约定

- **Frontmatter 严格校验（11 个必填字段）**：`id`、`title`、`module`（0–7）、`stage`（1–4）、`order`（1–72 唯一连续）、`concept`、`minutes`、`case`、`us_compare`、`as_of`、`sources`。
- **课程正文 7 节结构（顺序不可变）**：
  `## 引言` → `## 核心概念` → `## 直觉类比`（含 `### 这个类比在哪里失效`）→ `## 历史案例`（含 `### 美股对照` 当 `us_compare: true`）→ `## 常见误区` → `## 课后自测`（恰好 3 个 `<Quiz id="<课号>-q1/q2/q3" />`）→ `## 本课小结`。
- **本地存储键值（纯浏览器端）**：
  - `fqs:progress:v1`：已读完课程进度（`{ completed: { [courseId]: timestamp } }`）
  - `fqs:wrongbook:v1`：错题本记录列表
  - `fqs:theme:v1`：`dark` / `light` 主题偏好
  - `fqs:sidebar:v1`：`expanded` / `collapsed` 桌面大纲栏折叠状态
- **数据快照边界**：`0-2`（中国 CPI 同比 `2026-10`）、`1-1`（中国 M2 同比 `2026-10`）与 `4-5`（美国非农/失业率/劳动参与率 `2020-05` 初值案例）嵌入结构化公开快照并显示「数据观测期」；其余课程声明明确 `unavailable` 缺项并标注「内容校核日」。

---

## 教育免责声明

本站全部课程内容、纯教学交互算例、历史案例复盘、机制图解与外部参考链接均仅用于**金融知识学习与分析方法训练**，**不构成任何投资建议、收益承诺、产品推荐或个人适当性判断**。任何涉及真实资金配置、杠杆交易与金融产品购买的决策，请以官方/法定披露为准并结合自身风险承受能力审慎评估。
