# Flutter Migration Blueprint v1

> 基线：commit `2caff80c45689ecb6baf376cfa30917610ba6363`
> 前置：Flutter Readiness & Remaining Feature Plan v1 已完成并 commit + push
> 性质：只读迁移蓝图文档，不改业务代码，不改 UI，不创建 Flutter 项目，不写 Dart 代码

---

## 1. 当前基础

以下阶段已经完成并闭合，作为本迁移蓝图的输入：

- flutter-readiness-remaining-feature-plan-v1
- app-development-status-audit-v1
- profile-runtime-wiring-v1
- lesson-runtime-wiring-v1
- vocabulary-runtime-wiring-v1
- reading-runtime-wiring-v1
- practice-runtime-wiring-v1
- home-runtime-wiring-v1
- page-runtime-data-binding-v1
- content-runtime-binding-v1
- small-content-seed-v1.1
- content-pack-registry-v1
- content-style-schema-standard-v1

---

## 2. 迁移目标

当前 JS 代码不会原样搬进 Flutter。

当前最有价值、需要迁移的不是 UI，而是以下已经稳定的抽象层：

- 内容模型
- 页面 ViewModel
- 数据关系
- approval gate
- fallback 规则
- 页面边界
- 业务边界

本 Blueprint 的目标，是把这些抽象层整理成 Flutter 后续生成代码时可直接遵循的迁移规范，而不是把 Web UI 搬过去。

---

## 3. 不做范围

本 Blueprint 明确不做以下事项：

- 不创建 Flutter 项目
- 不写 Dart 代码
- 不创建 pubspec.yaml
- 不创建 lib 目录
- 不迁移 UI
- 不改 Web UI
- 不改 JS 源文件
- 不进入 Content Expansion v1
- 不 approve
- 不生成新内容
- 不实现会员
- 不实现分享
- 不实现补签
- 不实现语音评测
- 不实现 AI
- 不接后端

---

## 4. Flutter 推荐目录结构

以下只是建议结构，本任务不实际创建任何文件：

```
lib/
  app/
  core/
  data/
  domain/
  features/
    home/
    practice/
    reading/
    vocabulary/
    lesson/
    profile/
  shared/
```

必须说明这只是建议结构，本任务不实际创建文件。

---

## 5. Content Seed 迁移方案

SmallContentSeedV1 后续建议迁移为：

- `assets/content/small_content_seed_v1.json`

优先建议 JSON asset，因为后期更方便审核和扩展。

必须迁移的内容实体：

- Course
- Practice
- Reading
- Vocabulary
- FeedbackRule

---

## 6. Dart Model 映射

以下列出 Flutter 端建议的 Dart Model，并说明关键字段来源：

- CourseModel：来源 `SmallContentSeedV1.getSeedCourses()`，字段包括 id / title / level / steps / vocabularyRefs / linkedReading
- LessonStepModel：来源 course.steps，字段包括 stepKey / title / instruction / expectedAction
- PracticeModel：来源 `SmallContentSeedV1.getSeedPractice()`，字段包括 id / title / type / skill / level / optionsBased / feedback
- ReadingModel：来源 `SmallContentSeedV1.getSeedReadings()`，字段包括 id / title / level / topic / wordCount / text / comprehensionChecks / speakingPrompt / keyVocabulary
- VocabularyModel：来源 `SmallContentSeedV1.getSeedVocabulary()`，字段包括 id / word / meaning / level / topic / example / exampleZh / isExpression
- FeedbackRuleModel：来源 `SmallContentSeedV1.getSeedFeedback()`，字段包括 id / trigger / message / nextAction / avoidWords
- ApprovalStateModel：来源各 runtime wiring 的 approvalState，字段包括 requiresUserReview / approvedForExpansion / contentExpansionEnabled / bulkGenerationEnabled / canEnterContentExpansion

---

## 7. Repository / Service 映射

以下列出 Flutter 端建议的 Repository / Service，并说明分别对应当前哪个 JS 模块：

- ContentRepository：对应 `SmallContentSeedV1`，负责读取 seed 内容实体
- ContentRuntimeService：对应 `ContentRuntimeBinding`，负责运行时内容聚合和审批状态
- PageRuntimeRepository：对应 `PageRuntimeDataBinding`，负责页面级数据绑定
- HomeRuntimeService：对应 `HomeRuntimeWiring`，负责首页 ViewModel 聚合
- PracticeRuntimeService：对应 `PracticeRuntimeWiring`，负责练习页 ViewModel 聚合
- ReadingRuntimeService：对应 `ReadingRuntimeWiring`，负责阅读页 ViewModel 聚合
- VocabularyRuntimeService：对应 `VocabularyRuntimeWiring`，负责词汇页 ViewModel 聚合
- LessonRuntimeService：对应 `LessonRuntimeWiring`，负责课程页 ViewModel 聚合
- ProfileRuntimeService：对应 `ProfileRuntimeWiring`，负责我的页 ViewModel 聚合

---

## 8. ViewModel / Controller 映射

以下列出 Flutter 端建议的 ViewModel，并说明对应当前哪个 JS 方法：

- HomeViewModel：对应 `HomeRuntimeWiring.mapHomeRuntimeToViewModel()`
- PracticeViewModel：对应 `PracticeRuntimeWiring.mapPracticeRuntimeToViewModel()`
- ReadingViewModel：对应 `ReadingRuntimeWiring.mapReadingRuntimeToViewModel()`
- VocabularyViewModel：对应 `VocabularyRuntimeWiring.mapVocabularyRuntimeToViewModel()`
- LessonViewModel：对应 `LessonRuntimeWiring.mapLessonRuntimeToViewModel()`
- ProfileViewModel：对应 `ProfileRuntimeWiring.mapProfileRuntimeToViewModel()`

---

## 9. 页面字段映射

### Home

- continueLearningCard
- todayPracticeCard
- todayReadingCard
- reviewVocabularyCard
- progressSnapshot
- approvalState

### Practice

- practiceCards
- sections
- recommendedPracticeCard
- stats
- approvalState

### Reading

- readingCards
- recommendedReadingCard
- stats
- approvalState

### Vocabulary

- vocabularyCards
- reviewVocabularyCards
- stats
- approvalState

### Lesson

- lessonCards
- currentLessonCard
- progressSummary
- stats
- approvalState

### Profile

- profileHeader
- membershipCard
- streakSummary
- weeklyLearningStats
- growthSummary
- badgeSummary
- achievementBadgeCards
- learningServiceEntries
- vocabularyReviewEntry
- settingsEntry
- shareEntry
- makeupCheckinEntry
- approvalState

---

## 10. 状态管理建议

Flutter 后续可选以下状态管理方案：

- Riverpod
- Provider
- Bloc

第一版建议 Riverpod 或 ChangeNotifier，不要过度复杂。

不要实际安装依赖。
不要实际写 pubspec.yaml。

---

## 11. Approval Gate 迁移规则

Flutter 端必须保留以下审批状态，不能默认打开 Content Expansion：

- requiresUserReview=true
- approvedForExpansion=false
- contentExpansionEnabled=false
- bulkGenerationEnabled=false
- canEnterContentExpansion=false

Flutter 端不能默认打开 Content Expansion。

---

## 12. Fallback 迁移规则

Flutter 端每个模块都必须有 fallback：

- Home fallback
- Practice fallback
- Reading fallback
- Vocabulary fallback
- Lesson fallback
- Profile fallback

fallback 只防止页面空白，不生成新内容，不伪造会员，不伪造徽章，不 approve。

---

## 13. UI 迁移边界

当前任务不迁移 UI。

后续 Flutter UI 只消费 ViewModel。

不要让 Flutter 页面直接读取 seed 原始数据。

不要让页面直接写业务判断。

页面只负责展示和交互入口。

---

## 14. 第一版 Flutter 生成顺序

建议顺序：

1. Flutter Project Scaffold v1
2. 建立 content asset
3. 建立 Dart models
4. 建立 repositories / services
5. 建立 view models
6. 建立页面骨架
7. 接入 Home 页面
8. 接入 Practice 页面
9. 接入 Reading 页面
10. 接入 Vocabulary 页面
11. 接入 Lesson 页面
12. 接入 Profile 页面
13. Flutter smoke test

---

## 15. 剩余真实功能迁移边界

以下功能不属于 Flutter Migration Blueprint v1 的实现范围，只能在后续专项阶段做：

- 课程学习完整交互
- 录音流程
- 语音播放
- 发音评分
- 音素级反馈
- AI 反馈策略
- 阅读长按查词
- 阅读收藏
- 单词间隔复习
- 错题本真实逻辑
- 每日挑战真实逻辑
- 会员策略
- 分享得会员策略
- 补签策略
- 设置页完整结构
- 登录
- 后端 API
- 云端同步
- 支付
- 真机测试
- 上架准备

---

## 16. 不能自动迁移的内容

以下内容仍需人工确认，不能自动迁移：

- UI 视觉风格
- 课程内容质量
- 阅读内容质量
- 练习内容质量
- 会员策略
- 分享策略
- 补签策略
- 上架文案
- 后端 API
- AI 接入方式
- 语音评测接口

---

## 17. 迁移完成定义

Flutter 第一阶段完成标准：

- 页面能读取 ViewModel
- 页面不空白
- seed 内容能展示
- approval gate 保持关闭
- content expansion 不能开启
- 没有自由对话入口
- 没有真实支付
- 没有真实分享
- 没有真实 AI 消耗
- 没有真实语音评测消耗

---

## 18. 后续 Codex / Trae 使用规则

后续让 Codex / Trae 生成 Flutter 时，必须先遵循本 Blueprint。

每一步只生成一个小模块。

每一步都必须验证。

不要一次性生成完整 App。

不要让 AI 自己改产品结构。

不要新增功能。

不要绕过 ViewModel 直接读取 seed。

不要默认打开 Content Expansion。

---

## 19. 风险说明

必须注意以下风险：

- JS runtime 不是最终 Flutter 架构
- ViewModel 可迁移，window 挂载不可迁移
- index.html script 顺序不可迁移
- Web 验证脚本不可直接迁移
- Web UI 不应继续深挖
- Flutter 项目开始后需要新的验证体系
- 真实交互功能需要后续专项 Blueprint
- 语音 / AI / 会员 / 后端不能在本 Blueprint 中假装完成

---

## 20. 下一步建议

下一步是：

- Flutter Project Scaffold v1

但本任务不执行。

---

## 附：内容状态锁定

当前内容状态仍然保持：

- `requiresUserReview=true`
- `approvedForExpansion=false`
- `contentExpansionEnabled=false`
- `bulkGenerationEnabled=false`
- `canEnterContentExpansion=false`

本 Blueprint 不改变任何内容状态，不 approve，不进入 Content Expansion v1，不生成新内容，不创建 Flutter 项目，不写 Dart 代码。
