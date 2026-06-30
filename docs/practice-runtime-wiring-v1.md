# Practice Runtime Wiring v1

## 1. 概述

Practice Runtime Wiring v1 是练习页 runtime wiring 层。

这是 Page Runtime Data Binding v1 之后的练习页 runtime wiring。

它把 PageRuntimeDataBinding 提供的练习页数据，接入练习页运行入口，让练习页可以读取真实 seed practice runtime 数据。

这一步只做练习页数据 ViewModel，不做 UI 改版，不做内容优化。

## 2. 这不是什么

- 这不是 Content Expansion v1
- 这不是内容审批
- 这不是内容优化
- 这不生成新内容
- 这不改 UI
- 这不直接改 DOM
- 这不修改练习卡片样式
- 这不修改布局
- 这不接真实后端
- 这不接真实 API
- 这不接真实 AI
- 这不自动 approve

## 3. 当前内容状态

当前仍 requiresUserReview=true。

当前仍 approvedForExpansion=false。

当前仍 contentExpansionEnabled=false。

当前仍 bulkGenerationEnabled=false。

canEnterContentExpansion=false。

这个 wiring 层不会改变以上任何状态。

## 4. 数据来源

PracticeRuntimeWiring 优先读取 window.PageRuntimeDataBinding。

必须调用或兼容以下接口：

- getPracticePageData()
- getPageApprovalState()

如果 window.PageRuntimeDataBinding 不存在，必须安全降级：

- 不抛出页面级错误
- 返回 fallback practice data
- runtimeAvailable=false
- fallbackUsed=true
- validatePracticeRuntimeWiring 返回失败原因

不使用 fetch。
不使用 XMLHttpRequest。
不使用 WebSocket。
不使用真实 API。
不使用动态远程加载。

## 5. 练习页 ViewModel

mapPracticeRuntimeToViewModel() 返回：

```
{
  pageName: "practice",
  runtimeAvailable,
  fallbackUsed,
  practiceCards,
  sections: {
    speaking,
    pronunciation,
    listening,
    review,
    optionsBased
  },
  recommendedPracticeCard,
  stats: {
    totalPractice,
    activePracticeCount,
    optionsBasedPracticeCount,
    speakingCount,
    pronunciationCount,
    listeningCount,
    reviewCount
  },
  approvalState
}
```

每个 practice card 至少包含：

```
{
  id,
  title,
  type,
  skill,
  level,
  linkedContentType,
  linkedContentId,
  optionsBased,
  canStart,
  source
}
```

## 6. 状态门禁

getPracticeApprovalState() 必须返回或透传：

```
{
  requiresUserReview: true,
  approvedForExpansion: false,
  contentExpansionEnabled: false,
  bulkGenerationEnabled: false,
  canEnterContentExpansion: false
}
```

不生成 approve 函数。
不把 approvedForExpansion 改成 true。
不进入 Content Expansion v1。

## 7. Fallback 要求

必须提供 getPracticeFallbackData()。

fallback 用于 PageRuntimeDataBinding 不存在时防止练习页空白。

要求：

- fallback 数据必须是空结构或最小安全结构。
- fallback 不得生成新练习内容。
- fallback 不得伪造 approved 状态。
- fallback approvalState 仍为：
    - requiresUserReview=true
    - approvedForExpansion=false
    - canEnterContentExpansion=false

## 8. 不改 UI / 不直接改 DOM

本任务只准备练习页 view model 和 runtime wiring。

不直接改 DOM。
不改 HTML 结构。
不改 CSS。
不改布局。
不改颜色。
不改练习卡片样式。
不改 Tab。
不新增按钮。

如果需要真实 DOM 渲染，留到后续 Practice UI Data Integration v1 再做。

## 9. 后续步骤

后续如果要真正渲染练习页，需要单独做 Practice UI Data Integration v1。

本 wiring 层只负责提供 ViewModel，不负责渲染。

## 10. API 列表

- getPracticeRuntimeWiringState()
- getRuntimePracticeData()
- getAllPracticeCards()
- getSpeakingPracticeCards()
- getPronunciationPracticeCards()
- getListeningPracticeCards()
- getReviewPracticeCards()
- getOptionsBasedPracticeCards()
- getRecommendedPracticeCard()
- getPracticeCardById(practiceId)
- getPracticeStats()
- getPracticeApprovalState()
- getPracticeFallbackData()
- mapPracticeRuntimeToViewModel()
- validatePracticeRuntimeWiring()
- resetPracticeRuntimeWiring()

## 11. 验证范围

验证脚本：scripts/verify-practice-runtime-wiring.mjs

验证范围包括：

- 文件存在性
- 语法检查
- 文档关键词
- window.PracticeRuntimeWiring 挂载
- module.exports 支持
- 16 个 API 函数存在性
- 运行时状态
- practice cards 数量与字段
- sections 完整性
- stats 正确性
- approval state 门禁
- fallback 安全性
- ViewModel 映射
- index.html 加载顺序
- 禁用项（fetch / XMLHttpRequest / WebSocket / API key / yikeshow）
- 源文件未修改
- 状态保持
- 没有生成新内容
- 没有直接 DOM 修改

## 12. 不负责范围

本 wiring 层不负责：

- 真实 DOM 渲染
- 练习页 UI 改版
- 练习内容优化
- 新增练习内容
- 修改练习文案
- 接真实后端
- 接真实 API
- 接真实 AI
- 内容审批
- 进入 Content Expansion v1
