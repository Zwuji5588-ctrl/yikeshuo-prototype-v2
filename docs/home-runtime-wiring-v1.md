# Home Runtime Wiring v1

## 1. 概述

这是 Page Runtime Data Binding v1 之后的首页 runtime wiring。

它负责让首页优先读取 `window.PageRuntimeDataBinding` 提供的首页数据，并把这些数据映射成首页现有结构可消费的 ViewModel，覆盖继续学习、今日练习、今日阅读、复习词汇四个卡片区域。

## 2. 这不是什么

- 这不是 Content Expansion v1
- 这不是内容审批
- 这不是内容优化
- 这不生成新内容
- 这不改 UI
- 这不直接改 DOM

## 3. 当前内容状态（必须保持）

- requiresUserReview=true
- approvedForExpansion=false
- contentExpansionEnabled=false
- bulkGenerationEnabled=false
- canEnterContentExpansion=false

本层不做任何 approve 操作，不进入 Content Expansion v1。

## 4. 数据来源

HomeRuntimeWiring 优先读取 `window.PageRuntimeDataBinding`，调用或兼容以下接口：

- `getHomePageData()`
- `getContinueLearningData()`
- `getTodayEntryData()`
- `getPageApprovalState()`

如果 `window.PageRuntimeDataBinding` 不存在，必须安全降级：
- 不抛出页面级错误
- 返回 fallback home data
- `runtimeAvailable=false`
- `fallbackUsed=true`
- `validateHomeRuntimeWiring` 返回失败原因

不使用 fetch / XMLHttpRequest / WebSocket / 真实 API / 动态远程加载。

## 5. 首页 ViewModel

mapHomeRuntimeToViewModel() 至少返回：

- pageName: "home"
- runtimeAvailable
- fallbackUsed
- continueLearningCard: { title, subtitle, level, estimatedMinutes, courseId, canStart }
- todayPracticeCard: { title, type, skill, practiceId }
- todayReadingCard: { title, level, wordCount, readingId }
- reviewVocabularyCard: { count, words }
- progressSnapshot
- approvalState

## 6. 状态门禁

getHomeApprovalState() 返回或透传：
- requiresUserReview: true
- approvedForExpansion: false
- contentExpansionEnabled: false
- bulkGenerationEnabled: false
- canEnterContentExpansion: false

不生成 approve 函数。不把 approvedForExpansion 改成 true。不进入 Content Expansion v1。

## 7. Fallback 要求

getHomeFallbackData() 用于 PageRuntimeDataBinding 不存在时防止首页空白。

- fallback 数据必须是空结构或最小安全结构
- fallback 不得生成新课程内容
- fallback 不得生成新阅读内容
- fallback 不得生成新练习内容
- fallback 不得伪造 approved 状态
- fallback approvalState 仍为：requiresUserReview=true / approvedForExpansion=false / canEnterContentExpansion=false

## 8. 不改 UI / 不直接改 DOM

本任务只准备首页 view model 和 runtime wiring。

- 不直接改 DOM
- 不改 HTML 结构
- 不改 CSS
- 不改布局
- 不改颜色
- 不改首页卡片高度
- 不改 Tab
- 不新增按钮

后续如果要真正渲染首页，需要单独做 Home UI Data Integration v1。

## 9. 后续步骤

后续如果要真正渲染首页，需要单独做 Home UI Data Integration v1。当前只是让首页可以统一消费 runtime 数据，并提供 fallback 防止首页空白。

## 10. API 列表

- getHomeRuntimeWiringState()
- getRuntimeHomeData()
- getContinueLearningCardData()
- getTodayPracticeCardData()
- getTodayReadingCardData()
- getReviewVocabularyCardData()
- getHomeProgressSnapshot()
- getHomeApprovalState()
- getHomeFallbackData()
- mapHomeRuntimeToViewModel()
- validateHomeRuntimeWiring()
- resetHomeRuntimeWiring()

## 11. 验证范围

validateHomeRuntimeWiring() 至少检查：
1. HomeRuntimeWiring 是否挂载
2. PageRuntimeDataBinding 是否存在
3. PageRuntimeDataBinding 是否可读取
4. home runtime data 是否可生成
5. home view model 是否可生成
6. continueLearningCard 是否存在且有效
7. todayPracticeCard 是否存在且有效
8. todayReadingCard 是否存在且有效
9. reviewVocabularyCard 是否存在且 count=3
10. progressSnapshot 是否存在
11. 状态门禁（requiresUserReview=true / approvedForExpansion=false / canEnterContentExpansion=false）
12. fallback data 是否可生成
13. fallback 不 approve
14. 不使用 fetch / XMLHttpRequest / WebSocket
15. 不新增 tab、不修改 seed 内容、不直接改 DOM

## 12. 不负责范围

- 不负责 UI 渲染
- 不负责 DOM 修改
- 不负责页面布局
- 不负责样式
- 不负责真实后端接入
- 不负责真实 API 接入
- 不负责 AI 接入
- 不负责内容生成
- 不负责内容审批
- 不负责修改 seed 内容
- 不负责 Content Expansion v1
