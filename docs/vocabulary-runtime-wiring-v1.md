# Vocabulary Runtime Wiring v1

## 1. 定位

Vocabulary Runtime Wiring v1 是 Page Runtime Data Binding v1 之后的词汇 runtime wiring 层。

它负责让词汇页/词库入口优先读取：

```
window.PageRuntimeDataBinding.getVocabularyPageData()
```

并把读取到的 seed vocabulary runtime 数据映射成词汇页、复习词汇、Flutter 词汇模块后续可消费的 ViewModel。

## 2. 范围声明

- 这不是 Content Expansion v1。
- 这不是内容审批。
- 这不是内容优化。
- 这不生成新内容。
- 这不新增单词。
- 这不修改单词释义。
- 这不修改例句。
- 这不改 UI。
- 这不直接改 DOM。
- 这不改布局 / 配色 / 样式。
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

VocabularyRuntimeWiring 优先读取 `window.PageRuntimeDataBinding`，调用或兼容以下接口：

- `getVocabularyPageData()`
- `getPageApprovalState()`

当 `window.PageRuntimeDataBinding` 不存在时，安全降级：

- 不抛出页面级错误
- 返回 fallback vocabulary data
- `runtimeAvailable=false`
- `fallbackUsed=true`
- `validateVocabularyRuntimeWiring()` 返回失败原因

不使用 `fetch` / `XMLHttpRequest` / `WebSocket` / 真实 API / 动态远程加载。

## 5. 词汇 ViewModel

`mapVocabularyRuntimeToViewModel()` 至少返回：

```js
{
  pageName: "vocabulary",
  runtimeAvailable,
  fallbackUsed,
  vocabularyCards,
  reviewVocabularyCards,
  stats: {
    totalVocabulary,
    reviewVocabularyCount,
    levelSummary,
    topicSummary
  },
  approvalState
}
```

每个 vocabulary card 至少包含：

```js
{
  id,
  word,
  meaning,
  phonetic,
  level,
  topic,
  example,
  linkedContentType,
  linkedContentId,
  needsReview,
  canReview,
  source
}
```

本 wiring 层为词汇模块提供 `vocabularyCards` / `reviewVocabularyCards` / `levelSummary` / `topicSummary` 的 ViewModel。

## 6. fallback

`getVocabularyFallbackData()` 用于 `PageRuntimeDataBinding` 不存在时防止词汇页/词库入口空白。

要求：

- fallback 数据必须是空结构或最小安全结构。
- fallback 不得生成新单词。
- fallback 不得生成新释义。
- fallback 不得生成新例句。
- fallback 不得伪造 approved 状态。
- fallback `approvalState` 仍为：
    - `requiresUserReview=true`
    - `approvedForExpansion=false`
    - `canEnterContentExpansion=false`

## 7. UI 与 DOM

本任务只准备词汇 view model 和 runtime wiring。

- 不直接改 DOM。
- 不改 HTML 结构。
- 不改 CSS。
- 不改布局 / 颜色 / 词汇卡片样式 / Tab。
- 不新增按钮。

后续如果要真正渲染词汇页，需要单独做 Vocabulary UI Data Integration v1。

## 8. 挂载与导出

- 挂载：`window.VocabularyRuntimeWiring`
- 同时支持 `module.exports`

## 9. API 列表

| API | 说明 |
| --- | --- |
| `getVocabularyRuntimeWiringState()` | 返回 wiring 层运行时状态，`runtimeName=vocabulary_runtime_wiring_v1` |
| `getRuntimeVocabularyData()` | 读取 PageRuntimeDataBinding 的词汇页数据 |
| `getAllVocabularyCards()` | 返回全部 vocabulary card ViewModel 列表 |
| `getReviewVocabularyCards()` | 返回复习 vocabulary card ViewModel 列表 |
| `getVocabularyCardById(vocabularyId)` | 按 id 返回 vocabulary card ViewModel，不存在返回 `null` |
| `getVocabularyCardByWord(word)` | 按 word 返回 vocabulary card ViewModel，不存在返回 `null` |
| `getVocabularyLevelSummary()` | 返回 levelSummary 对象 |
| `getVocabularyTopicSummary()` | 返回 topicSummary 对象 |
| `getVocabularyStats()` | 返回词汇统计 |
| `getVocabularyApprovalState()` | 返回或透传 approval state |
| `getVocabularyFallbackData()` | 返回 fallback 词汇页数据 |
| `mapVocabularyRuntimeToViewModel()` | 返回词汇页 ViewModel |
| `validateVocabularyRuntimeWiring()` | 返回 `{ passed, errors }` |
| `resetVocabularyRuntimeWiring()` | 返回运行时状态 |

## 10. 验证范围

验证脚本：`scripts/verify-vocabulary-runtime-wiring.mjs`

至少覆盖：

1. 文件存在性（docs / js / scripts 三份文件）。
2. `vocabulary-runtime-wiring.js` 语法通过。
3. 文档关键词（定位、非范围、状态门禁、fallback）。
4. `window.VocabularyRuntimeWiring` 挂载与 `module.exports` 支持。
5. 14 个 API 存在。
6. `getVocabularyRuntimeWiringState` 返回 `runtimeName=vocabulary_runtime_wiring_v1`。
7. `vocabularyCards` 数量为 12。
8. `getAllVocabularyCards` 数量为 12。
9. `reviewVocabularyCards` 存在且数量为 3。
10. `getVocabularyCardById` / `getVocabularyCardByWord` 对存在/不存在 id/word 的返回。
11. vocabulary stats `totalVocabulary=12`、`reviewVocabularyCount=3`。
12. `levelSummary` 与 `topicSummary` 存在。
13. 每个 vocabulary card 字段完整（id/word/meaning/level/canReview/source）。
14. approval state 保持 `requiresUserReview=true` / `approvedForExpansion=false` / `canEnterContentExpansion=false`。
15. fallback 可生成、不 approve、`canEnterContentExpansion=false`。
16. `mapVocabularyRuntimeToViewModel` 返回 `pageName=vocabulary` 且不生成新内容。
17. `validateVocabularyRuntimeWiring` 返回 `passed=true`。
18. `index.html` 已加载 `vocabulary-runtime-wiring.js`，且在 `page-runtime-data-binding.js` 与 `reading-runtime-wiring.js` 之后、`app.js` 之前。
19. 无 `fetch` / `XMLHttpRequest` / `WebSocket` / API key / `yikeshow`。
20. 未新增 tab。
21. 未修改 PageRuntimeDataBinding / ContentRuntimeBinding / SmallContentSeedV1 / 业务模块 / app.js / styles.css 源文件。
22. 未进入 Content Expansion v1、未 approve、未生成新内容、未新增单词、未直接改 DOM、无 `document.querySelector` / `innerHTML`、未改词汇页布局。

成功输出：`All vocabulary runtime wiring v1 checks passed`

## 11. 不负责范围

- 不负责词汇页 UI 渲染（留给 Vocabulary UI Data Integration v1）。
- 不负责词汇页 DOM 改造。
- 不负责内容审批或内容优化。
- 不负责新增 / 修改单词、释义、例句。
- 不负责接真实后端 / API / AI。
- 不负责 Content Expansion v1。
- 不负责改变任何 approval 状态。
