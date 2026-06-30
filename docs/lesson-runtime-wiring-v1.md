# Lesson Runtime Wiring v1

## 1. 定位

这是 Page Runtime Data Binding v1 之后的课程/学习流程 runtime wiring。

它负责让课程/学习流程优先读取：

```
window.PageRuntimeDataBinding
```

并兼容已有的 lesson / course runtime 数据结构，把这些数据映射成课程学习页、课程详情页、后续 Flutter Lesson 模块可消费的 ViewModel。

## 2. 范围声明

- 这不是 Content Expansion v1。
- 这不是内容审批。
- 这不是内容优化。
- 这不生成新内容。
- 这不新增课程。
- 这不新增课文。
- 这不修改课程文案。
- 这不修改学习步骤。
- 这不改 UI。
- 这不直接改 DOM。
- 这不改布局 / 配色 / 样式。
- 这不接真实后端 / 真实 API / 真实 AI。
- 这不自动 approve。

## 3. 当前内容状态

当前仍 requiresUserReview=true。
当前仍 approvedForExpansion=false。
当前仍 contentExpansionEnabled=false。
当前仍 bulkGenerationEnabled=false。
canEnterContentExpansion=false。

本 wiring 层不改变上述任何状态，不生成 approve 函数，不把 `approvedForExpansion` 改成 `true`，不进入 Content Expansion v1。

## 4. 数据来源

LessonRuntimeWiring 优先读取 `window.PageRuntimeDataBinding`，调用或兼容以下接口：

- `getCoursePageData()`（若存在则优先使用；当前不存在时兼容降级）
- `getLessonPageData(courseId)`
- `getReadingPageData()`（用于派生 linkedReading）
- `getPageApprovalState()`

由于 PageRuntimeDataBinding 当前未暴露 `getCoursePageData()`，本 wiring 层兼容降级：课程列表从 `ContentRuntimeBinding.getRuntimeCourses()` 读取，每课程详情通过 `PageRuntimeDataBinding.getLessonPageData(courseId)` 读取。这不修改 PageRuntimeDataBinding 源文件。

linkedReading 通过课程 `vocabularyRefs` 与 reading `keyVocabulary` 的交集派生，不生成新内容。

当 `window.PageRuntimeDataBinding` 不存在时，安全降级：

- 不抛出页面级错误
- 返回 fallback lesson data
- `runtimeAvailable=false`
- `fallbackUsed=true`
- `validateLessonRuntimeWiring()` 返回失败原因

不使用 `fetch` / `XMLHttpRequest` / `WebSocket` / 真实 API / 动态远程加载。

## 5. 课程 ViewModel

`mapLessonRuntimeToViewModel()` 至少返回：

```js
{
  pageName: "lesson",
  runtimeAvailable,
  fallbackUsed,
  lessonCards,
  currentLessonCard,
  progressSummary,
  stats: {
    totalLessons,
    availableLessons,
    completedLessons,
    estimatedTotalMinutes
  },
  approvalState
}
```

每个 lesson card 至少包含：

```js
{
  id,
  title,
  subtitle,
  level,
  estimatedMinutes,
  steps,
  linkedVocabulary,
  linkedPractice,
  linkedReading,
  canStart,
  source
}
```

steps 至少表达课程学习流程：listen / understand / imitate / speak / feedback（字段名称根据现有 course 数据映射，不新增真实内容）。

本 wiring 层为课程模块提供 lessonCards / currentLessonCard / linkedVocabulary / linkedPractice / linkedReading / progressSummary 的 ViewModel。

## 6. fallback

`getLessonFallbackData()` 用于 PageRuntimeDataBinding 不存在时防止课程入口空白。

要求：

- fallback 数据必须是空结构或最小安全结构。
- fallback 不得生成新课程。
- fallback 不得生成新课文。
- fallback 不得生成新学习步骤文案。
- fallback 不得伪造 approved 状态。
- fallback approvalState 仍为：
    - `requiresUserReview=true`
    - `approvedForExpansion=false`
    - `canEnterContentExpansion=false`

fallback 只防止课程入口空白，不伪造内容。

## 7. UI 与 DOM

本任务只准备课程 view model 和 runtime wiring。

- 不直接改 DOM。
- 不改 HTML 结构。
- 不改 CSS。
- 不改布局 / 颜色 / 课程卡片样式 / Tab。
- 不新增按钮。

后续如果要真正渲染课程页，需要单独做 Lesson UI Data Integration v1。

## 8. 挂载与导出

- 挂载：`window.LessonRuntimeWiring`
- 同时支持 `module.exports`

## 9. API 列表

| API | 说明 |
| --- | --- |
| `getLessonRuntimeWiringState()` | 返回 wiring 层运行时状态，`runtimeName=lesson_runtime_wiring_v1` |
| `getRuntimeLessonData()` | 读取课程/学习流程 runtime 数据 |
| `getAllLessonCards()` | 返回全部 lesson card ViewModel 列表 |
| `getCurrentLessonCard()` | 返回当前 lesson card ViewModel |
| `getLessonCardById(lessonId)` | 按 id 返回 lesson card ViewModel，不存在返回 `null` |
| `getLessonStepsById(lessonId)` | 按 id 返回学习步骤数组 |
| `getLessonLinkedVocabulary(lessonId)` | 按 id 返回关联词汇数组 |
| `getLessonLinkedPractice(lessonId)` | 按 id 返回关联练习数组 |
| `getLessonLinkedReading(lessonId)` | 按 id 返回关联阅读数组 |
| `getLessonProgressSummary()` | 返回课程进度摘要 |
| `getLessonStats()` | 返回课程统计 |
| `getLessonApprovalState()` | 返回或透传 approval state |
| `getLessonFallbackData()` | 返回 fallback 课程页数据 |
| `mapLessonRuntimeToViewModel()` | 返回课程页 ViewModel |
| `validateLessonRuntimeWiring()` | 返回 `{ passed, errors }` |
| `resetLessonRuntimeWiring()` | 返回运行时状态 |

## 10. 验证范围

验证脚本：`scripts/verify-lesson-runtime-wiring.mjs`

至少覆盖：

1. 文件存在性（docs / js / scripts 三份文件）。
2. `lesson-runtime-wiring.js` 语法通过。
3. 文档关键词（定位、非范围、状态门禁、fallback）。
4. `window.LessonRuntimeWiring` 挂载与 `module.exports` 支持。
5. 16 个 API 存在。
6. `getLessonRuntimeWiringState` 返回 `runtimeName=lesson_runtime_wiring_v1`。
7. `lessonCards` 数量为 2。
8. `getAllLessonCards` 数量为 2。
9. `currentLessonCard` 存在。
10. `getLessonCardById` / `getLessonStepsById` / `getLessonLinkedVocabulary` / `getLessonLinkedPractice` / `getLessonLinkedReading` 对存在/不存在 id 的返回。
11. lesson stats `totalLessons=2`。
12. `progressSummary` 存在。
13. 每个 lesson card 字段完整（id/title/level/estimatedMinutes/steps/canStart/source）。
14. approval state 保持 `requiresUserReview=true` / `approvedForExpansion=false` / `canEnterContentExpansion=false`。
15. fallback 可生成、不 approve、`canEnterContentExpansion=false`。
16. `mapLessonRuntimeToViewModel` 返回 `pageName=lesson` 且不生成新内容。
17. `validateLessonRuntimeWiring` 返回 `passed=true`。
18. `index.html` 已加载 `lesson-runtime-wiring.js`，且在 `page-runtime-data-binding.js` 与 `vocabulary-runtime-wiring.js` 之后、`app.js` 之前。
19. 无 `fetch` / `XMLHttpRequest` / `WebSocket` / API key / `yikeshow`。
20. 未新增 tab。
21. 未修改 PageRuntimeDataBinding / ContentRuntimeBinding / SmallContentSeedV1 / 业务模块 / app.js / styles.css 源文件。
22. 未进入 Content Expansion v1、未 approve、未生成新内容、未新增课程、未直接改 DOM、无 `document.querySelector` / `innerHTML`、未改课程页布局。

成功输出：`All lesson runtime wiring v1 checks passed`

## 11. 不负责范围

- 不负责课程页 UI 渲染（留给 Lesson UI Data Integration v1）。
- 不负责课程页 DOM 改造。
- 不负责内容审批或内容优化。
- 不负责新增 / 修改课程、课文、学习步骤文案。
- 不负责接真实后端 / API / AI。
- 不负责 Content Expansion v1。
- 不负责改变任何 approval 状态。
