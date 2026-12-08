# 金融知识学习 · 课程站（Astro + MDX）

一个自用的金融课程阅读站：一课一个 MDX 文件，`npm run dev` 就能在浏览器里读、做自测、记进度。
没有账号、没有数据库、没有服务端；构建产物是纯静态文件。

当前进度：**0-2、1-1、1-2 三课正文已上站**，其余 9 课是占位（frontmatter 齐全、可通过 zod 校验），
点进去显示「本课正文待交付」。

---

## 1. 三条命令跑起来

环境要求：Node.js **≥ 22.23.4**（Astro 7 的要求），npm ≥ 9.6。

```bash
npm ci
npm run build      # 先 astro build，再用 Pagefind 生成搜索索引
npm run preview    # http://localhost:4321
```

- `npm run dev` 用于编辑时预览。 `npm run check` 运行 TypeScript 和 Astro 文件检查。
- 如果构建报 `EPERM ... AppData\Roaming\astro\Config`，说明当前环境不允许 Astro 写遥测配置，
  先设置环境变量 `ASTRO_TELEMETRY_DISABLED=1` 再跑命令即可。

## 2. 目录结构

```
src/
  content.config.ts          # 内容集合 + zod schema（契约在这里执行）
  content/courses/*.mdx      # 一课一个文件，文件名 = <课号>-<slug>.mdx
  components/Quiz.astro      # 唯一的内容组件：自测题
  components/Chart.astro     # 折线 / 柱状图，构建期渲染成 SVG
  layouts/BaseLayout.astro   # 全站布局：导航、页脚、客户端脚本入口
  lib/courses.ts             # 读取课程 + 跨文件校验（课号/order 唯一且连续）
  lib/site.ts                # 模块名、阶段名、页脚默认日期
  pages/index.astro          # 首页 = 课程地图
  pages/courses/[...id].astro# 课程页（面包屑、7 块正文、上一课/下一课）
  pages/review.astro         # 错题本
  pages/search.astro         # Pagefind 搜索
  pages/components.mdx       # KaTeX / Chart 组件示例页（/components/）
  scripts/site.ts            # 唯一客户端脚本：进度、判分、错题本、搜索挂载
  styles/global.css          # 全站样式（含 360px 移动端与深色模式）
public/favicon.svg
data/                        # TRIT-35 原始 JSON 快照，构建时按课程选取字段
```

## 3. 内容契约（不要自己发明字段）

`src/content.config.ts` 用 `z.strictObject` 校验 frontmatter：**少字段、类型不对、多写字段都会让 `npm run build` 失败**。

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `id` | string | 课号，形如 `1-1`，全局唯一 |
| `title` | string | 标题（就是一个问题） |
| `module` | number | 模块号 0–7 |
| `stage` | number | 学习阶段 1–4 |
| `order` | number | 全课程唯一排序，必须从 1 连续；决定上一课/下一课 |
| `concept` | string | 唯一主概念 |
| `minutes` | number | 预计阅读分钟 |
| `case` | string | 历史案例名 |
| `us_compare` | boolean | 是否含美股对照 |
| `as_of` | string | 内容校核日，`YYYY-MM-DD` |
| `sources` | string[] | 至少一条公开来源 |

正文只用固定二级标题表示 7 块，顺序不可变：

```
## 入口 → ## 人话解释 → ## 类比（内含 ### 这个类比在哪里失效）
→ ## 历史案例（内含可选的 ### 美股对照）
→ ## 你可能想错的三件事 → ## 自测 → ## 一句话记住
```

页脚不在内容文件里写，由 `src/layouts/BaseLayout.astro` 统一渲染。

## 4. 怎么加一课

1. 在 `src/content/courses/` 新建 `<课号>-<slug>.mdx`，把上面 11 个字段填全；
2. 正文按 7 块写，自测题用 3 个 `<Quiz>`（见下）；
3. `order` 取当前最大 order + 1（构建会检查连续性和唯一性）；
4. 把文件里「本课正文待交付」那段替换掉，`npm run dev` 打开对应页面检查。

占位文件判断规则：正文里没有 `## 入口` 就视为占位，课程页显示「本课正文待交付」并隐藏进度/错题按钮。
占位文件的 frontmatter 也必须能过 schema，所以新增占位时先把字段填全。

### `<Quiz>` 用法

```mdx
<Quiz
  id="1-1-q1"
  question="M2 的主体构成是什么？"
  options={["印出来的现金", "各类存款", "央行持有的外汇", "银行资本金"]}
  answer={1}
  explain="M2 里绝大多数是存款，现金只占很小一块。"
/>
```

- `id` 必须是 `<课号>-q1/q2/q3`，错题本按这个 id 去重；
- `answer` 是正确选项的 0 基下标；
- 构建时会校验 `id` 格式与 `answer` 是否越界；`options` 数量不限，A–H。
- 课程页统一提供 `Quiz` 组件，MDX 可直接使用。

### `<Chart>` 用法

```mdx
import Chart from '../../components/Chart.astro';

<Chart
  spec={{
    type: 'line',
    title: '你的图表标题',
    labels: ['2022', '2023', '2024'],
    series: [{ name: '序列名', values: [1, 2, 3] }],
    unit: '%',
  }}
/>
```

只支持 `line` 与 `bar`；`values` 长度必须和 `labels` 一致，否则构建报错。
图表在构建期渲染成纯 SVG，不加载图表库；以后若要换成 ECharts，只改 `Chart.astro`。

### 数学公式

`remark-math` + `rehype-katex` 已接好（Astro 7 需要显式把 `markdown.processor` 切回 `unified`，见 `astro.config.mjs`）：

- 行内：`$PV = \frac{FV}{(1+r)^n}$`
- 块级：`$$ ... $$`

示例页：`/components/`。

## 5. 进度、错题本与搜索

- 进度：`localStorage` 键 `fqs:progress:v1`，结构 `{ completed: { "0-2": 时间戳 } }`；
  课程页「标记已读完」，首页读 `x/12` 与每课状态同步。
- 错题本：键 `fqs:wrongbook:v1`，答错自动写入，`/review/` 按课聚合，可逐题「标记已掌握」，
  清空需要在 5 秒内点两次确认。
- 搜索：`npm run build` 末尾执行 `pagefind --site dist`，索引在 `dist/pagefind/`；
  页面 `lang="zh-CN"`，Pagefind 扩展版会对中文分词，标题与正文关键词都能命中。
  `npm run dev` 没有索引，`/search/` 会显示提示；用 `npm run build && npm run preview` 验证搜索。
- 数据只存在当前浏览器，换设备不同步（按 TRIT-31 的 D1 决策，不做后端）。

## 6. 验收对照（TRIT-55 的 12 项）

| # | 验收项 | 位置 / 演示方式 |
| --- | --- | --- |
| 1 | Astro + MDX + TS 严格模式；dev/build/preview 三条命令 | `package.json`、`tsconfig.json`；三条命令均已跑通 |
| 2 | 内容集合 + zod schema，字段缺失构建失败 | `src/content.config.ts`；删掉 `minutes` 后构建报 `InvalidContentEntryDataError` |
| 3 | 首页课程地图：按模块分组、按 order 排序、总进度 | `/` |
| 4 | 课程页 7 块正文、上一课/下一课、面包屑 | `/courses/0-2-money-flow/` |
| 5 | `<Quiz>` 即时判分 + 解析；答错写错题本；底部「待复习 n 题」 | 0-2 课底部「自测」 |
| 6 | `/review/` 按课聚合、标记已掌握、清空二次确认 | `/review/` |
| 7 | 进度存 localStorage，首页与课程页同步 | 课程页「标记已读完」后回首页 |
| 8 | KaTeX（行内 + 块级）与 `<Chart>`（折线 + 柱状） | `/components/` |
| 9 | Pagefind 构建后索引，`/search/` 可中文命中 | `npm run build && npm run preview` → `/search/` 搜「降准」 |
| 10 | 页脚在布局层统一渲染 | `BaseLayout.astro` |
| 11 | 360px 无横向滚动；正文 ≥ 16px；行宽 ≤ 72 字符 | 浏览器检查：360/768/1280 三档均无横向滚动，正文 19.1px / 68 字符 |
| 12 | `git init` + 首次提交；README；zip | 本仓库提交 + `finance-course-site.zip` |

## 7. 已知限制（有意为之）

- 不部署到公网，`npm run preview` 本地读；
- 不做账号 / 数据库 / 云同步；换设备进度丢失是可接受的；
- 不做 SEO、分享卡片、多语言、埋点；
- 其余 9 课待内容方交付。替换时沿用骨架的 1–12 排序；
- 搜索用 Pagefind 默认 UI，构建日志会有一条「可改用 Component UI」的提示（不影响功能）。

课末「数据快照」展示 0-2 的全国 CPI 同比和 1-1 的中国 M2 同比。观测月份见指标名称，`as_of` 沿用 TRIT-35 原字段。社融、CPI 分项及 1-2 的利率等缺项标「未接入」。贵州茅台与 Apple 的公司快照随源码保留，当前三课未引用。
