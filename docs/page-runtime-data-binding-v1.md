# Page Runtime Data Binding v1

## 1. 概述

这是 Content Runtime Binding v1 之后的页面数据绑定层。

它负责把 `window.ContentRuntimeBinding` 暴露的统一数据接口，转换成现有页面/模块可直接消费的页面数据结构，让首页、练习、阅读、词库/复习、课程流程都能从统一入口读取真实 seed 内容。

## 2. 这不是什么

- 这不是 Content Expansion v1
- 这不是内容审批
- 这不是内容优化
- 这不生成新内容
- 这不是 UI 改版
- 这不是页面重排
- 这不接真实后端 / API / AI

## 3. 当前内容状态（必须保持）

- requiresUserReview=true
- approvedForExpansion=false
- contentExpansionEnabled=false
- bulkGenerationEnabled=false
- canEnterContentExpansion=false

本层不做任何 approve 操作，不进入 Content Expansion v1。

## 4. 数据来源

PageRuntimeDataBinding 优先读取 `window.ContentRuntimeBinding`，调用或兼容以下接口：

- `getContentRuntimeState()`
- `getHomeRuntimeContent()`
- `getPracticeRuntimeContent()`
- `getReadingRuntimeContent()`
- `getVocabularyRuntimeContent()`
- `getLessonRuntimeContent(courseId)`
- `getContentApprovalState()`
- `canEnterContentExpansion()`
- `getRuntimeCourses()`

如果 `window.ContentRuntimeBinding` 不存在，必须安全降级：
- 不抛出页面级错误
- 返回 fallback data
- `runtimeAvailable=false`
- `validatePageRuntimeDataBinding` 返回失败原因

不使用 fetch / XMLHttpRequest / WebSocket / 真实 API / 动态远程加载。

## 5. 页面数据结构

### getHomePageData()
返回：
- pageName: "home"
- runtimeAvailable
- continueLearning
- todayPractice
- todayReading
- reviewVocabulary
- progressSnapshot
- approvalState
- source: "content_runtime_binding_v1"
- fallbackUsed

### getPracticePageData()
返回：
- pageName: "practice"
- runtimeAvailable
- allPractice
- speakingPractice
- pronunciationPractice
- listeningPractice
- reviewPractice
- optionsBasedPracticeCount
- activePracticeCount
- approvalState
- fallbackUsed

### getReadingPageData()
返回：
- pageName: "reading"
- runtimeAvailable
- allReadings
- recommendedReading
- readingCount
- levelSummary
- approvalState
- fallbackUsed

### getVocabularyPageData()
返回：
- pageName: "vocabulary"
- runtimeAvailable
- allVocabulary
- reviewVocabulary
- vocabularyCount
- expressionCount
- levelSummary
- approvalState
- fallbackUsed

### getLessonPageData(courseId)
返回：
- pageName: "lesson"
- runtimeAvailable
- course
- linkedVocabulary
- linkedPractice
- linkedFeedback
- canStartLesson
- requiresUserReview
- approvalState
- fallbackUsed

## 6. 状态门禁

getPageApprovalState() 返回或透传：
- requiresUserReview: true
- approvedForExpansion: false
- contentExpansionEnabled: false
- bulkGenerationEnabled: false
- canEnterContentExpansion: false

不生成 approve 函数。不把 approvedForExpansion 改成 true。不进入 Content Expansion v1。

## 7. Fallback 要求

getPageFallbackData(pageName) 用于 runtime 不存在时防止页面空白。

- fallback 数据必须是空结构或最小安全结构
- fallback 不得生成新课程内容
- fallback 不得生成新阅读内容
- fallback 不得生成新练习内容
- fallback 不得伪造 approved 状态
- fallback approvalState 仍为：requiresUserReview=true / approvedForExpansion=false / canEnterContentExpansion=false

## 8. 不改 UI

本层只提供数据结构，不修改任何页面 DOM、样式、布局。后续若要真正渲染页面，必须再做 UI/页面接入任务。

## 9. 不接后端/API/AI

本层不接真实后端、不调真实 API、不接 AI、不做个性化推荐。所有数据均来自 ContentRuntimeBinding 的 deterministic 推荐。

## 10. 后续步骤

后续若要真正渲染页面，必须再做 UI/页面接入任务。当前只是让 App 可以统一消费 seed 内容，并提供 fallback 防止页面空白。

## 11. API 列表

- getPageRuntimeState()
- getHomePageData()
- getPracticePageData()
- getReadingPageData()
- getVocabularyPageData()
- getLessonPageData(courseId)
- getTodayEntryData()
- getContinueLearningData()
- getRuntimeCardData()
- getPageFallbackData(pageName)
- getPageApprovalState()
- validatePageRuntimeDataBinding()
- resetPageRuntimeDataBinding()

## 12. 验证范围

validatePageRuntimeDataBinding() 至少检查：
1. PageRuntimeDataBinding 是否挂载
2. ContentRuntimeBinding 是否存在
3. ContentRuntimeBinding 是否可读取
4. home page data 是否可生成
5. practice page data 是否可生成
6. reading page data 是否可生成
7. vocabulary page data 是否可生成
8. lesson page data 是否可按 courseId 生成
9. continueLearning / todayPractice / todayReading / reviewVocabulary 是否存在
10. practice 数量是否为 10
11. reading 数量是否为 2
12. vocabulary 数量是否为 12
13. optionsBasedPracticeCount 是否为 3
14. activePracticeCount 是否为 10
15. expressionCount 是否为 2
16. 状态门禁（requiresUserReview=true / approvedForExpansion=false / contentExpansionEnabled=false / bulkGenerationEnabled=false / canEnterContentExpansion=false）
17. fallback data 是否可生成
18. fallback 不生成新内容、不 approve
19. 不使用 fetch / XMLHttpRequest / WebSocket
20. 不新增 tab、不修改 seed 内容

## 13. 不负责范围

- 不负责 UI 渲染
- 不负责页面布局
- 不负责样式
- 不负责真实后端接入
- 不负责真实 API 接入
- 不负责 AI 接入
- 不负责内容生成
- 不负责内容审批
- 不负责修改 seed 内容
- 不负责 Content Expansion v1
