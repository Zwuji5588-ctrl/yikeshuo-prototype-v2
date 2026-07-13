# Vocabulary & Review Framework v1

## 背景

当前 App 还没有真实用户。当前目标是建立词库 / 错题 / 复习队列承载框架，为阅读查词、练习错题、课程弱点和成长摘要提供统一的 mock / memory 数据入口。

这不是正式内容扩展，不大规模生成内容，也不重做 UI。v1 只建立结构、状态操作和安全汇总占位。

## 负责范围

- 提供 savedWords、reviewQueue、mistakes、weaknesses 的统一 state。
- 提供默认 mock 数据和 registry / queue 构建能力。
- 提供收藏词、错题、复习任务和弱点的新增与查询操作。
- 提供 Reading、Practice、Lesson Session 的安全合并占位。
- 为 Profile Growth Summary 提供词汇与复习摘要来源。
- 提供 memory 更新、读取、重置和轻量渲染能力。

## 不负责范围

- 不接真实词典 API。
- 不接真实翻译 API。
- 不接真实 AI。
- 不接真实后端。
- 不写 localStorage / IndexedDB。
- 不做正式词库、课程、阅读或练习内容扩展。
- 不做会员、支付、分享或补签。
- 不负责真实复习算法、真实奖励发放或跨设备同步。

## 系统关系

### 与 Reading Module Framework 的关系

阅读页长按查词后产生的收藏词，后续可通过 `mergeReadingVocabularyLinks` 写入 savedWords。v1 仅读取 dictionary placeholder 中的 mock pending words，不改变阅读状态。

### 与 Practice Module Framework 的关系

练习页错题和复习入口后续可通过 `mergePracticeReviewLinks` 汇入 reviewQueue。v1 只读取安全的 reviewLinks 占位，不改变练习状态。

### 与 Lesson Session 的关系

课程低分、弱表达块和弱点记录后续可通过 `mergeLessonWeaknessLinks` 汇入 weaknesses，并关联 review item。v1 不改变 Lesson Session 和学习引擎。

### 与 Profile Growth Summary 的关系

Profile Growth Summary 后续可以读取词汇总数、已完成复习数、错题数和弱点数，形成“我的”页成长摘要。v1 不修改 Profile Growth Summary 源文件。

## State 结构

```js
{
  stateType: "vocabulary_review_framework",
  version: "1.0.0",
  userId: "mock-user",
  savedWords: [],
  reviewQueue: [],
  mistakes: [],
  weaknesses: [],
  today: {
    savedWordCount: 0,
    reviewCompletedCount: 0,
    mistakeCount: 0,
    weaknessCount: 0
  },
  summary: {
    totalSavedWords: 0,
    totalReviewItems: 0,
    totalMistakes: 0,
    totalWeaknesses: 0,
    dueReviewCount: 0
  },
  linkedSystems: ["reading", "practice", "lesson", "profile", "home"],
  source: "vocabulary_review_framework_v1",
  lastUpdatedAt: "ISO date"
}
```

savedWords / reviewQueue / mistakes / weaknesses 的 state 结构都使用稳定 id、来源、状态和关联字段，便于后续替换 mock 数据。

## Mock 数据

- savedWords 至少 8 项，覆盖阅读、课程和练习来源。
- reviewQueue 至少 6 项，包含 due、overdue 和 upcoming 状态。
- mistakes 至少 4 项，覆盖词汇、语法和发音类型。
- weaknesses 至少 4 项，包含关联复习任务和优先级。

## 后续本地持久化接入点

当前 state 只保存在内存。后续由 User Data System 或专门的 persistence adapter 接管序列化，保持现有 API 不变。

## 后续真实词库接入点

1. 由 Content Resource System 提供权威词条。
2. 由真实词典服务补充释义、音标和例句。
3. 由复习系统替换 dueStatus 的 mock 判断。
4. 由 Integration Contracts 接入 Reading、Practice、Lesson 和 Profile 数据流。

