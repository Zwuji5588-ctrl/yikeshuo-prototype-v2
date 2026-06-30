# Reading Runtime Wiring v1

## 1. 定位

Reading Runtime Wiring v1 是 Page Runtime Data Binding v1 之后的阅读页 runtime wiring 层。

它负责让阅读页优先读取：

```
window.PageRuntimeDataBinding.getReadingPageData()
```

并把读取到的 seed reading runtime 数据映射成阅读页后续可消费的 ViewModel。

## 2. 范围声明

- 这不是 Content Expansion v1。
- 这不是内容审批。
- 这不是内容优化。
- 这不生成新内容。
- 这不改 UI。
- 这不直接改 DOM。
- 这不改布局 / 配色 / 样式。
- 这不新增阅读、不修改阅读文案、不修改阅读文章。
- 这不接真实后端 / 真实 API / 真实 AI。
- 这不自动 approve。

## 3. 当前内容状态

当前内容状态仍然是：

- requiresUserReview=true
- approvedForExpansion=false
- contentExpansionEnabled=false
- bulkGenerationEnabled=false
- canEnterContentExpansion=false

本 wiring 层不改变上述任何状态，不生成 approve 函数，不把 `approvedForExpansion` 改成 `true`，不进入 Content Expansion v1。

## 4. 数据来源

ReadingRuntimeWiring 优先读取 `window.PageRuntimeDataBinding`，调用或兼容以下接口：

- `getReadingPageData()`
- `getPageApprovalState()`

当 `window.PageRuntimeDataBinding` 不存在时，安全降级：

- 不抛出页面级错误
- 返回 fallback reading data
- `runtimeAvailable=false`
- `fallbackUsed=true`
- `validateReadingRuntimeWiring()` 返回失败原因

不使用 `fetch` / `XMLHttpRequest` / `WebSocket` / 真实 API / 动态远程加载。

## 5. 阅读页 ViewModel

`mapReadingRuntimeToViewModel()` 至少返回：

```js
{
  pageName: "reading",
  runtimeAvailable,
  fallbackUsed,
  readingCards,
  recommendedReadingCard,
  stats: {
    readingCount,
    levelSummary
  },
  approvalState
}
```

每个 reading card 至少包含：

```js
{
  id,
  title,
  level,
  topic,
  wordCount,
  textPreview,
  keyVocabulary,
  comprehensionCheckCount,
  hasSpeakingPrompt,
  canStart,
  source
}
```

本 wiring 层为阅读页提供 `readingCards` / `recommendedReading` / `levelSummary` / `comprehensionChecks` / `speakingPrompt` 的 ViewModel。

## 6. fallback

`getReadingFallbackData()` 用于 `PageRuntimeDataBinding` 不存在时防止阅读页空白。

要求：

- fallback 数据必须是空结构或最小安全结构。
- fallback 不得生成新阅读内容。
- fallback 不得伪造 approved 状态。
- fallback `approvalState` 仍为：
    - `requiresUserReview=true`
    - `approvedForExpansion=false`
    - `canEnterContentExpansion=false`

## 7. UI 与 DOM

本任务只准备阅读页 view model 和 runtime wiring。

- 不直接改 DOM。
- 不改 HTML 结构。
- 不改 CSS。
- 不改布局 / 颜色 / 阅读卡片样式 / Tab。
- 不新增按钮。

后续如果要真正渲染阅读页，需要单独做 Reading UI Data Integration v1。

## 8. 挂载与导出

- 挂载：`window.ReadingRuntimeWiring`
- 同时支持 `module.exports`

## 9. API 列表

| API | 说明 |
| --- | --- |
| `getReadingRuntimeWiringState()` | 返回 wiring 层运行时状态，`runtimeName=reading_runtime_wiring_v1` |
| `getRuntimeReadingData()` | 读取 PageRuntimeDataBinding 的阅读页数据 |
| `getAllReadingCards()` | 返回全部 reading card ViewModel 列表 |
| `getRecommendedReadingCard()` | 返回推荐 reading card ViewModel |
| `getReadingCardById(readingId)` | 按 id 返回 reading card ViewModel，不存在返回 `null` |
| `getReadingTextById(readingId)` | 按 id 返回阅读正文 text，不存在返回空字符串 |
| `getReadingComprehensionChecks(readingId)` | 按 id 返回 comprehensionChecks 数组，不存在返回空数组 |
| `getReadingSpeakingPrompt(readingId)` | 按 id 返回 speakingPrompt 字符串，不存在返回空字符串 |
| `getReadingLevelSummary()` | 返回 levelSummary 对象 |
| `getReadingStats()` | 返回阅读统计 |
| `getReadingApprovalState()` | 返回或透传 approval state |
| `getReadingFallbackData()` | 返回 fallback 阅读页数据 |
| `mapReadingRuntimeToViewModel()` | 返回阅读页 ViewModel |
| `validateReadingRuntimeWiring()` | 返回 `{ passed, errors }` |
| `resetReadingRuntimeWiring()` | 返回运行时状态 |

## 10. 验证范围

验证脚本：`scripts/verify-reading-runtime-wiring.mjs`

至少覆盖：

1. 文件存在性（docs / js / scripts 三份文件）。
2. `reading-runtime-wiring.js` 语法通过。
3. 文档关键词（定位、非范围、状态门禁、fallback）。
4. `window.ReadingRuntimeWiring` 挂载与 `module.exports` 支持。
5. 15 个 API 存在。
6. `getReadingRuntimeWiringState` 返回 `runtimeName=reading_runtime_wiring_v1`。
7. `readingCards` 数量为 2。
8. `recommendedReadingCard` 存在。
9. `getReadingCardById` 对存在/不存在 id 的返回。
10. `getReadingTextById` 对存在/不存在 id 的返回。
11. `getReadingComprehensionChecks` / `getReadingSpeakingPrompt` 对存在 id 的返回。
12. reading stats `readingCount=2`，`levelSummary` 存在。
13. 每个 reading card 字段完整（id/title/level/topic/wordCount/textPreview/comprehensionCheckCount/canStart）。
14. approval state 保持 `requiresUserReview=true` / `approvedForExpansion=false` / `canEnterContentExpansion=false`。
15. fallback 可生成、不 approve、`canEnterContentExpansion=false`。
16. `mapReadingRuntimeToViewModel` 返回 `pageName=reading` 且不生成新内容。
17. `validateReadingRuntimeWiring` 返回 `passed=true`。
18. `index.html` 已加载 `reading-runtime-wiring.js`，且在 `page-runtime-data-binding.js` 之后、`app.js` 之前。
19. 无 `fetch` / `XMLHttpRequest` / `WebSocket` / API key / `yikeshow`。
20. 未新增 tab。
21. 未修改 PageRuntimeDataBinding / ContentRuntimeBinding / SmallContentSeedV1 / 业务模块 / app.js / styles.css 源文件。
22. 未进入 Content Expansion v1、未 approve、未生成新内容、未直接改 DOM、无 `document.querySelector` / `innerHTML`、未改阅读页布局。

成功输出：`All reading runtime wiring v1 checks passed`

## 11. 不负责范围

- 不负责阅读页 UI 渲染（留给 Reading UI Data Integration v1）。
- 不负责阅读页 DOM 改造。
- 不负责内容审批或内容优化。
- 不负责新增 / 修改阅读内容。
- 不负责接真实后端 / API / AI。
- 不负责 Content Expansion v1。
- 不负责改变任何 approval 状态。
