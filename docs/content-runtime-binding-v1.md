# Content Runtime Binding v1

## 1. 概述

Content Runtime Binding v1 是 Small Content Seed v1.1 之后的运行时内容绑定层。

它把已经稳定的 Small Content Seed v1.1 内容包，接入一个 App 运行时可读取的内容绑定层，让 App 后续可以从统一入口读取真实 seed 内容。

## 2. 这不是什么

- 这不是 Content Expansion v1。
- 这不是内容审批。
- 这不是内容优化。
- 这不生成新内容。
- 这不修改 seed 内容文本。
- 这不接后端/API/AI。
- 这不改 UI。
- 这不自动 approve。

## 3. 当前内容状态

当前仍保持：

- requiresUserReview=true
- approvedForExpansion=false
- contentExpansionEnabled=false
- bulkGenerationEnabled=false
- canEnterContentExpansion=false

当前只是让 App 可以统一消费 seed 内容。

后续如果用户批准内容扩展，才进入 Content Expansion v1。

## 4. 数据来源

Content Runtime Binding v1 优先读取 `window.SmallContentSeedV1`。

它调用或兼容以下接口：

- getSmallContentSeedPack()
- getSeedCourses()
- getSeedReadings()
- getSeedVocabulary()
- getSeedPractice()
- getSeedFeedback()
- getSeedContentPackRecord()
- getSeedReviewSummary()

如果 `window.SmallContentSeedV1` 不存在，安全降级：

- 不抛出页面级错误
- activePackAvailable=false
- 返回空数组
- validateRuntimeBinding 返回失败原因

## 5. 统一数据入口

Content Runtime Binding v1 为首页、练习、阅读、词库、课程运行时提供统一数据：

- 首页：getHomeRuntimeContent()
- 练习：getPracticeRuntimeContent()
- 阅读：getReadingRuntimeContent()
- 词库：getVocabularyRuntimeContent()
- 课程：getLessonRuntimeContent(courseId)

## 6. 推荐逻辑

推荐逻辑是 deterministic，不随机，不 AI。

规则：

- continueCourse = 第一个 course
- todayPractice = 第一个 speaking 或 pronunciation practice
- todayReading = 第一篇 reading
- reviewVocabulary = 前 3 个 vocabulary
- recommendedReading = 第一篇 reading

## 7. Content Expansion 门禁

canEnterContentExpansion() 必须返回 false。

getContentApprovalState() 返回：

```
{
  requiresUserReview: true,
  approvedForExpansion: false,
  contentExpansionEnabled: false,
  bulkGenerationEnabled: false,
  canEnterContentExpansion: false,
  reason: "Small Content Seed v1.1 is stable but not approved for expansion."
}
```

不要把 approvedForExpansion 改成 true。
不要生成 approve 函数。
不要自动 approve。
不要进入 Content Expansion v1。

## 8. 运行时状态

getContentRuntimeState() 返回：

```
{
  runtimeName: "content_runtime_binding_v1",
  version: "1.0.0",
  status: "seed_bound_for_runtime",
  sourcePack: "small-content-seed-v1.1",
  realContentEnabled: true,
  requiresUserReview: true,
  approvedForExpansion: false,
  contentExpansionEnabled: false,
  bulkGenerationEnabled: false,
  activePackAvailable: true,
  counts: { courses, readings, vocabulary, practice, feedback },
  linkedSystems: [
    "small_content_seed_v1",
    "content_pack_registry",
    "small_content_seed_framework",
    "content_style_schema_standard"
  ]
}
```

## 9. 页面消费数据结构

### getHomeRuntimeContent()

- continueCourse
- todayPractice
- todayReading
- reviewVocabulary
- progressSnapshot
- approvalState

### getPracticeRuntimeContent()

- allPractice
- speakingPractice
- pronunciationPractice
- listeningPractice
- reviewPractice
- optionsBasedPracticeCount
- activePracticeCount

### getReadingRuntimeContent()

- allReadings
- recommendedReading
- readingCount
- levelSummary

### getVocabularyRuntimeContent()

- allVocabulary
- reviewVocabulary
- vocabularyCount
- expressionCount
- levelSummary

### getLessonRuntimeContent(courseId)

- course
- linkedVocabulary
- linkedPractice
- linkedFeedback
- canStartLesson
- requiresUserReview

## 10. API 列表

| API | 说明 |
|-----|------|
| getContentRuntimeState() | 运行时状态 |
| getActiveContentPack() | 活跃内容包 |
| getActiveContentPackRecord() | 内容包记录 |
| getRuntimeCourses() | 全部课程 |
| getRuntimeReadings() | 全部阅读 |
| getRuntimeVocabulary() | 全部词汇 |
| getRuntimePractice() | 全部练习 |
| getRuntimeFeedback() | 全部反馈 |
| getRuntimeLessonById(id) | 按 id 获取课程 |
| getRuntimeReadingById(id) | 按 id 获取阅读 |
| getRuntimeVocabularyById(id) | 按 id 获取词汇 |
| getRuntimePracticeById(id) | 按 id 获取练习 |
| getRuntimeFeedbackById(id) | 按 id 获取反馈 |
| getTodayRecommendedContent() | 今日推荐 |
| getHomeRuntimeContent() | 首页运行时内容 |
| getPracticeRuntimeContent() | 练习运行时内容 |
| getReadingRuntimeContent() | 阅读运行时内容 |
| getVocabularyRuntimeContent() | 词库运行时内容 |
| getLessonRuntimeContent(courseId) | 课程运行时内容 |
| getContentApprovalState() | 审批状态 |
| canEnterContentExpansion() | 能否进入扩展（始终 false） |
| validateRuntimeBinding() | 验证绑定 |
| resetContentRuntimeBinding() | 重置绑定 |

## 11. 验证范围

validateRuntimeBinding() 检查：

1. SmallContentSeedV1 是否存在。
2. pack 是否可读取。
3. courses 数量是否为 2。
4. readings 数量是否为 2。
5. vocabulary 数量是否为 12。
6. practice 数量是否为 10。
7. feedback 数量是否为 8。
8. requiresUserReview 是否为 true。
9. approvedForExpansion 是否为 false。
10. contentExpansionEnabled 是否为 false。
11. bulkGenerationEnabled 是否为 false。
12. canEnterContentExpansion 是否为 false。
13. home runtime content 是否可生成。
14. practice runtime content 是否可生成。
15. reading runtime content 是否可生成。
16. vocabulary runtime content 是否可生成。
17. lesson runtime content 是否可按 courseId 生成。
18. 所有 getById 方法对存在 id 返回正确对象。
19. 所有 getById 方法对不存在 id 返回 null。
20. 不使用 fetch / XMLHttpRequest / WebSocket。

## 12. 不负责范围

Content Runtime Binding v1 不负责：

- 不负责内容扩展
- 不负责内容审批
- 不负责生成新内容
- 不负责修改 seed 内容
- 不负责接后端/API/AI
- 不负责改 UI
- 不负责改页面布局
- 不负责改 tab
- 不负责默认启用 localStorage
- 不负责默认启用 IndexedDB
- 不负责会员/支付/分享/补签
- 不负责自动进入 Content Expansion v1

## 13. 下一步

1. 用户人工验收 Small Content Seed v1.1 内容
2. 如果不满意，先修改 Content Style & Schema Standard v1
3. 如果满意，才允许进入 Content Expansion v1

注意：canEnterContentExpansion=false。在用户明确满意之前，不允许进入 Content Expansion v1。
