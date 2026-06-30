# Flutter Readiness & Remaining Feature Plan v1

> 基线：commit `acb192c89c1c699b39a01e7b4170272d610e435d`
> 前置：App Development Status Audit v1 已完成并 commit + push
> 性质：只读计划文档，不改业务代码，不改 UI，不创建 Flutter 项目，不写 Dart 代码

---

## 1. 当前结论摘要

当前不应该一次性生成完整 Flutter App。

当前也不应该继续深挖 Web UI。

当前应该先把剩余功能分层，再进入 Flutter Migration Blueprint v1。

Flutter Migration Blueprint v1 只能迁移已有数据层 / ViewModel / 边界，**不能假装功能已完成**。

---

## 2. 当前已完成基础

以下阶段已经完成并闭合：

- App Development Status Audit v1
- Profile Runtime Wiring v1
- Lesson Runtime Wiring v1
- Vocabulary Runtime Wiring v1
- Reading Runtime Wiring v1
- Practice Runtime Wiring v1
- Home Runtime Wiring v1
- Page Runtime Data Binding v1
- Content Runtime Binding v1
- Small Content Seed v1.1
- Content Pack Registry v1
- Content Style Schema Standard v1

---

## 3. 当前还不是完整 App 的原因

必须明确列出以下尚未完成的部分：

- UI 接入未完成
- 真实交互未完成
- 录音未完成
- 语音播放未完成
- 发音评分未完成
- 音素级反馈未完成
- AI 接入未完成
- 后端 API 未完成
- 登录未完成
- 会员未完成
- 分享未完成
- 补签未完成
- 设置页完整功能未完成
- 本地持久化真实启用未完成
- 云端同步未完成
- 真机测试未完成
- 上架准备未完成

---

## 4. 功能分层计划

### A. Flutter 第一阶段必须做

- Flutter Project Scaffold
- content asset
- Dart models
- repositories / services
- ViewModel / Controller
- 页面骨架
- Home 页面读取 ViewModel
- Practice 页面读取 ViewModel
- Reading 页面读取 ViewModel
- Vocabulary 页面读取 ViewModel
- Lesson 页面读取 ViewModel
- Profile 页面读取 ViewModel
- Flutter smoke test

### B. Flutter 第二阶段做真实交互

- 课程学习流程
- 听懂 → 理解 → 模仿 → 开口 → 反馈
- 单词复习交互
- 阅读进度
- 阅读收藏
- 练习模块交互
- 错题本基础逻辑
- 每日挑战基础逻辑

### C. 需要专项规格后再做

- 录音流程
- 发音评分
- 音素级反馈
- AI 反馈策略
- 会员策略
- 分享得会员策略
- 补签策略
- 设置页完整结构

### D. 需要后端 / 第三方接口后再做

- 用户登录
- 云端同步
- 后端 API
- 语音评测接口
- TTS
- ASR
- AI 接入
- 支付
- 会员状态同步

### E. 上架前再做

- 真机测试
- 崩溃收集
- 性能优化
- 隐私政策
- 用户协议
- App Store / 安卓商店素材
- 上架文案
- 审核合规检查

---

## 5. 每个页面剩余工作

### Home 首页

已完成：

- 数据层
- ViewModel

未完成：

- Flutter UI
- 继续学习真实跳转
- 今日任务真实状态
- 进度真实持久化

### Practice 练习

已完成：

- 数据层
- ViewModel
- practiceCards 分类

未完成：

- Flutter UI
- 练习交互
- 录音
- 评分
- 错题记录
- 每日挑战

### Reading 阅读

已完成：

- 数据层
- ViewModel
- readingCards
- comprehensionChecks
- speakingPrompt

未完成：

- Flutter UI
- 长按查词
- 阅读进度
- 收藏
- 阅读详情交互

### Vocabulary 词汇

已完成：

- 数据层
- ViewModel
- reviewVocabularyCards

未完成：

- Flutter UI
- 认识 / 不认识交互
- 复习队列
- 间隔复习
- 错词追踪

### Lesson 课程

已完成：

- 数据层
- ViewModel
- lessonCards
- linkedVocabulary
- linkedPractice
- linkedReading

未完成：

- Flutter UI
- 听懂 → 理解 → 模仿 → 开口 → 反馈完整流程
- 语音播放
- 录音
- 反馈展示
- 完成状态持久化

### Profile 我的

已完成：

- 数据层
- ViewModel
- profileHeader
- membershipCard
- streakSummary
- growthSummary
- badgeSummary
- learningServiceEntries

未完成：

- Flutter UI
- 会员功能
- 分享功能
- 补签功能
- 设置页
- 徽章真实解锁规则
- 用户资料真实编辑

---

## 6. 哪些不应该继续在 Web 做

不建议继续在 Web 深挖：

- Web UI 完整接入
- Web DOM 交互
- Web CSS 细节
- Web 录音流程
- Web 语音评分
- Web 会员支付
- Web 分享
- Web 补签
- Web 动画
- Web 页面重构

原因：

这些到 Flutter 阶段都要重做，继续深挖会浪费时间。

---

## 7. 哪些可以在 Web 阶段少量补

只允许少量补：

- 文档审计
- 数据链路 smoke test
- ViewModel 字段补漏
- Flutter 迁移前检查
- 功能边界说明

**不要继续做 Web UI 深度实现。**

---

## 8. Flutter Migration Blueprint v1 的定位

Flutter Migration Blueprint v1 不是最终完整功能蓝图。

它只是把当前已经稳定的：

- 内容模型
- ViewModel
- Repository / Service 映射
- approval gate
- fallback
- 页面边界
- 业务边界

整理成 Flutter 第一阶段迁移规范。

---

## 9. 是否需要以后更新 Blueprint

需要。

后续当语音评测、AI、会员、分享、补签、后端等规格完成后，需要追加新的专项 Blueprint。

但 Flutter Migration Blueprint v1 不需要等待所有功能完成，因为它只覆盖当前已稳定的数据层和 ViewModel 层。

---

## 10. 后续 Blueprint 拆分建议

- Flutter Migration Blueprint v1
- Flutter Project Scaffold v1
- Flutter Content Asset v1
- Flutter Data Models v1
- Flutter Runtime Services v1
- Flutter ViewModels v1
- Flutter Page Skeleton v1
- Flutter Lesson Interaction Blueprint v1
- Flutter Speech Evaluation Blueprint v1
- Flutter AI Feedback Blueprint v1
- Flutter Membership Blueprint v1
- Flutter Share & Makeup Checkin Blueprint v1
- Flutter Backend Integration Blueprint v1
- Flutter Release QA Blueprint v1

---

## 11. 推荐下一步

下一步建议做 **Flutter Migration Blueprint v1**。

但范围必须限定为：

- 不创建 Flutter 项目
- 不写 Dart 代码
- 不做完整功能设计
- 只整理已有数据层 / ViewModel / 迁移边界

---

## 12. 当前禁止事项

- 不创建 Flutter 项目
- 不写 Dart
- 不创建 lib 目录
- 不创建 pubspec.yaml
- 不继续深挖 Web UI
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

## 13. 审计结论

当前项目适合进入 Flutter Migration Blueprint v1，但这个 Blueprint 只用于迁移已完成的数据层 / ViewModel / 业务边界；真实功能应在 Flutter 阶段分批实现，而不是继续在 Web 阶段补完所有功能。

---

## 附：内容状态锁定

当前内容状态仍然保持：

- `requiresUserReview=true`
- `approvedForExpansion=false`
- `contentExpansionEnabled=false`
- `bulkGenerationEnabled=false`
- `canEnterContentExpansion=false`

本计划不改变任何内容状态，不 approve，不进入 Content Expansion v1，不生成新内容，不创建 Flutter 项目，不写 Dart 代码。
