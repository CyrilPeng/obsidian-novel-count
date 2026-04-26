# Obsidian Novel Count

一款专为网文作者设计的 Obsidian 字数统计插件，优化了**网文字数**统计功能，预览字数与阅文“作家助手”中的字数统计保持一致。

## 核心特性

### 网文字数统计

专门为中文网文平台设计的字数统计口径，与起点、番茄等平台的计数方式对齐：

| 规则 | 示例 | 计数 |
|------|------|------|
| 每个中文字符计 1 字 | `你好世界` | 4 |
| 每个英文单词计 1 字 | `BOSS A` | 2 |
| 每个数字串计 1 字 | `123 456` | 2 |
| 每个标点符号计 1 字 | `[]` | 2 |
| 不计空格和换行 | `你 好\n世界` | 4 |

混合示例：`第1章 BOSS来了！` → 第(1) + 1(1) + 章(1) + BOSS(1) + 来(1) + 了(1) + ！(1) = **7 字**

### 四大展示位置

**1. 状态栏（编辑器底部）**

实时显示当前文件或选中文本的统计数据，20ms 防抖响应。完全可定制：

- 自由组合指标（网文字数、词数、字符数、句子数、页数等）
- 每个指标可设置前缀和后缀
- 支持当前文件 / 今日增量 / 全库总量 / 会话增量四种维度
- 编辑 Markdown 时显示主状态栏，其他视图显示替代状态栏

**2. 文件浏览器标签**

在文件名和文件夹名旁显示统计数据：

- **三层独立配置**：笔记、文件夹、仓库根目录各自最多 3 个数据槽位
- **文件夹聚合**：自动汇总所有子文件的统计，支持 `书 > 卷 > 章` 多层结构
- 三种对齐方式：内联、右对齐、下方
- 可调透明度

**3. 编辑器标题旁章节计数**

在 Markdown 标题旁内联显示该章节的统计数据：

- 显示 `本节 / 含子节总计` 格式（如 `1,200 / 5,400`）
- 可选指标：网文字数（默认）、词数、字符数
- 基于 CodeMirror 6 的增量更新，仅重算变更行

**4. 写作统计面板**

独立侧边栏面板，提供全面的写作数据概览：

- 今日写作量（需启用每日统计）
- 本次会话增量
- 当前文档详细数据（网文字数、词数、字符数、句子数、页数、阅读时间）
- 项目概览（按顶层文件夹汇总网文字数和笔记数）
- 每日趋势图（最近 30 天柱状图）

### 统计指标一览

| 指标 | 说明 |
|------|------|
| 网文字数 | 中文字 + 英文单词 + 数字串 + 标点，不计空格换行 |
| 词数 | CJK 字符（每字 1 词）+ 空格分词英文词数 |
| 字符数 | 全字符 / 非空白字符（可切换） |
| 句子数 | 基于句末标点匹配 |
| 页数 | 按词数或字符数计算（可配置每页字数） |
| 行数 | 换行符计数 |
| 阅读时间 | 空格语言和 CJK 语言分别配置阅读速度 |
| 脚注 / 引用数 | 常规脚注 + 行内脚注 / Pandoc 引用 |
| 链接 / 嵌入数 | 来自 Obsidian 元数据缓存 |
| 笔记数 | 文件夹聚合用 |
| 写作目标 | 通过 `word-goal` frontmatter 属性设置，显示完成百分比 |
| 会话追踪 | 显示本次启动以来的增量 |
| 创建 / 修改日期 | 可自定义日期格式 |
| 文件大小 | 人类可读格式 |
| 任意 Frontmatter 字段 | 在文件浏览器中显示任意 frontmatter 值 |

### 内容排除

可选择在计数前排除以下内容（互相独立开关）：

- **代码块**：` ```...``` `
- **注释**：`%%...%%` 和 `<!--...-->`
- **链接不可见部分**：`[文字](链接)` 中的链接、`[[笔记|别名]]` 中的笔记名
- **脚注**：脚注定义和引用

### 每日统计

启用后自动追踪每日写作量：

- 持久化到 `.obsidian/vault-stats.json`
- 仅计净增（删除不回退），适合网文写作场景
- 在状态栏和统计面板中显示今日增量
- 历史数据可用于趋势图展示

### 文件排除

支持多种方式排除不需要统计的文件：

- **Frontmatter**：设置 `wordcount: false`
- **标签**：添加 `#excalidraw` 或 `#exclude-from-word-count`
- **路径过滤**：在设置中指定包含/排除路径（逗号分隔，`!` 前缀排除）

### 支持的文件类型

Markdown (`.md`)、Canvas (`.canvas`)、纯文本 (`.txt`)、LaTeX (`.tex`)、剧本 (`.fountain`)、RTF (`.rtf`)、R/Q Markdown (`.rmd` / `.qmd`)

### 多语言

- 默认简体中文
- 支持英文
- 根据 Obsidian 语言设置自动切换

### 公开 API

其他插件可通过 API 调用计数功能：

```ts
const api = app.plugins.plugins["obsidian-novel-count"].api;
api.getNovelCharCount("你好，BOSS！");  // 6
api.getWordCount("你好 world");         // 3
await api.getNovelCharCountForPath("小说/第一章.md");
api.getDailyNovelChars();               // 今日网文字数增量
```

## 安装

### 从 Release 下载（推荐）

1. 前往 [Releases](../../releases) 页面，下载最新版本的 `obsidian-novel-count.zip`
2. 解压到你的 Obsidian 仓库的 `.obsidian/plugins/` 目录下（解压后应为 `.obsidian/plugins/obsidian-novel-count/` 文件夹，内含 `main.js`、`manifest.json`、`styles.css`）
3. 重启 Obsidian，在 设置 → 第三方插件 中启用 Novel Count

### 从源码构建

```bash
git clone <repo-url>
cd obsidian-novel-count
npm install --legacy-peer-deps
npm run build
```

构建产物为 `main.js`，与 `manifest.json` 和 `styles.css` 一起复制到插件目录即可。

## 发版

项目使用 GitHub Actions 自动构建发版。推送 tag 后会自动创建 Release 并上传构建产物。

```bash
# 1. 更新版本号（自动同步 package.json、manifest.json、versions.json）
npm version patch   # 0.1.0 → 0.1.1（小修复）
npm version minor   # 0.1.1 → 0.2.0（新功能）
npm version major   # 0.2.0 → 1.0.0（重大版本）

# 2. 推送代码和 tag 到远程仓库
git push origin master --tags
```

GitHub Actions 会自动：
- 安装依赖并构建
- 打包 `obsidian-novel-count.zip`（包含 `main.js`、`manifest.json`、`styles.css`）
- 创建 GitHub Release 并上传 zip 和三个单独文件

## 命令

| 命令 | 说明 |
|------|------|
| `Novel Count: 重新统计所有笔记 / 重置会话` | 重新扫描全库并重置会话快照 |
| `Novel Count: 打开写作统计面板` | 在侧边栏打开统计面板 |

## 项目结构

```
src/
  main.ts                       插件入口与生命周期
  counting/
    count-data.ts                统一数据接口 CountData
    parser.ts                    核心计数引擎（网文字数 + 词数 + 句子等）
    file-counter.ts              文件级计数（读取、解析、填充 CountData）
    folder-aggregator.ts         文件夹聚合（路径前缀匹配求和）
  display/
    status-bar.ts                状态栏
    node-label.ts                文件浏览器标签生成
    section-counts.ts            编辑器标题旁章节计数（CM6 ViewPlugin）
    statistics-view.ts           写作统计面板（ItemView）
  editor/
    editor-plugin.ts             CodeMirror 6 扩展注册
  events/
    event-helper.ts              Vault 事件处理（文件增删改重命名）
  stats/
    stats-manager.ts             每日统计持久化
    session-tracker.ts           会话增量追踪
  settings/
    settings.ts                  设置接口、枚举、默认值
    settings-tab.ts              设置 UI
  api/
    api.ts                       公开 API
  i18n/
    index.ts                     语言管理器
    zh-cn.ts                     简体中文
    en.ts                        英文
  utils/
    cancellation.ts              CancellationToken
    canvas.ts                    Canvas 文件解析
    debug.ts                     调试日志
    filesize.ts                  文件大小格式化
    locale-format.ts             本地化数字格式
    readtime.ts                  阅读时间格式化
```

## 技术细节

- **构建**：esbuild，零运行时依赖
- **编辑器集成**：CodeMirror 6 ViewPlugin，实时更新
- **更新策略**：状态栏 20ms 防抖（CM6 事件驱动）+ 文件浏览器 500ms 防抖（Vault 事件驱动）
- **网文字数算法**：单遍状态机扫描，O(n) 时间复杂度

## 致谢

本插件站在以下两个优秀项目的肩膀上：

- [Better Word Count](https://github.com/lukeleppan/better-word-count) by lukeleppan — 状态栏、章节计数、每日统计
- [Novel Word Count](https://github.com/isaaclyman/novel-word-count) by Isaac Lyman — 文件浏览器标签、文件夹聚合、内容排除、CJK 支持

## 许可证

MIT
