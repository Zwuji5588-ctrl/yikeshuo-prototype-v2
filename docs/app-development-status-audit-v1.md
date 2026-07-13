# App Development Status Audit v1

> 审计基线：tag `profile-runtime-wiring-v1`（commit `ae269fd69f897e2432541bc80528ae0d21f14539`）
> 审计范围：yikeshuo-prototype-v2 Web 原型当前真实开发状态盘点
> 审计性质：只读审计，不改业务代码，不改 UI，不新增功能

---

## 1. 当前结论摘要

当前 App 不能认为“功能已经完成”。

当前完成的是：
- 内容标准
- 内容种子
- 数据模型
- Runtime 数据层
- 页面 ViewModel 层

当前还没有完成：
- 真实 UI 数据接入
- 真实学习流程
- 真实交互
- 语音评测
- AI
- 后端
- 会员
- 分享
- 补签
- 设置完整功能
- Flutter 真机 App

---

## 2. 当前实际产品结构

当前实际底部 Tab 是：

- 首页
- 练习
- 阅读
- 我的

说明：

Lesson / 课程学习流程不是独立底部 Tab，而是学习流程 / 课程入口的数据层。课程内容通过首页或学习流程入口进入，不作为独立 Tab 存在。

---

## 3. 已经完成并闭合的稳定点

以下 tag / 阶段已经完成并闭合：

- `app-feature-completion-roadmap-v1`
- `home-learning-state-v1`
- `practice-module-framework-v1`
- `reading-module-framework-v1`
- `profile-growth-summary-v1`
- `vocabulary-review-framework-v1`
- `local-persistence-adapter-v1`
- `user-data-binding-v1`
- `content-style-schema-standard-v1`
- `small-content-seed-framework-v1`
- `content-pack-registry-v1`
- `small-content-seed-v1`
- `small-content-seed-v1.1`
- `content-runtime-binding-v1`
- `page-runtime-data-binding-v1`
- `home-runtime-wiring-v1`
- `practice-runtime-wiring-v1`
- `reading-runtime-wiring-v1`
- `vocabulary-runtime-wiring-v1`
- `lesson-runtime-wiring-v1`
- `profile-runtime-wiring-v1`

---

## 4. 当前已经真正完成的部分

归类说明：

- **内容标准草案完成**：`content-style-schema-standard-v1` 已闭合，定义了内容样式与字段规范。
- **小内容种子完成**：`small-content-seed-v1` / `small-content-seed-v1.1` 已闭合，包含 2 课程 / 2 阅读 / 12 单词 / 10 练习 / 8 反馈的种子内容。
- **内容包注册完成**：`content-pack-registry-v1` 已闭合，支持内容包注册与查询。
- **内容 Runtime 数据层完成**：`content-runtime-binding-v1` 已闭合，提供 `getRuntimeCourses` / `getRuntimeReadings` / `getLessonRuntimeContent` 等 API。
- **页面 Runtime 数据绑定完成**：`page-runtime-data-binding-v1` 已闭合，提供 `getLessonPageData` / `getReadingPageData` / `getVocabularyPageData` / `getPageApprovalState` 等 API。
- **首页 ViewModel 完成**：`home-runtime-wiring-v1` 已闭合，提供 `getHomeProgressSnapshot` 等 ViewModel。
- **练习页 ViewModel 完成**：`practice-runtime-wiring-v1` 已闭合。
- **阅读页 ViewModel 完成**：`reading-runtime-wiring-v1` 已闭合。
- **词汇模块 ViewModel 完成**：`vocabulary-runtime-wiring-v1` 已闭合。
- **课程学习流程 ViewModel 完成**：`lesson-runtime-wiring-v1` 已闭合。
- **我的页面汇总 ViewModel 完成**：`profile-runtime-wiring-v1` 已闭合，聚合 Home / Practice / Reading / Vocabulary / Lesson Runtime Wiring。
- **关键 approval gate 保持关闭**：`requiresUserReview=true`、`approvedForExpansion=false`、`contentExpansionEnabled=false`、`bulkGenerationEnabled=false`、`canEnterContentExpansion=false` 全部保持关闭状态。
- **fallback 机制已经建立**：所有 Runtime Wiring 模块均提供 `getXxxFallbackData()`，不生成新内容、不 approve、不伪造会员与徽章。

---

## 5. 当前只是"数据层完成"，不是"功能完成"的部分

必须明确列出：

- 首页 UI 还没有真实读取 HomeRuntimeWiring
- 练习页 UI 还没有真实读取 PracticeRuntimeWiring
- 阅读页 UI 还没有真实读取 ReadingRuntimeWiring
- 词汇页 UI 还没有真实读取 VocabularyRuntimeWiring
- 课程页 UI 还没有真实读取 LessonRuntimeWiring
- 我的页面 UI 还没有真实读取 ProfileRuntimeWiring

说明：

**Runtime Wiring 完成不等于页面功能完成。**

Runtime Wiring 只是提供只读的 ViewModel 聚合层，UI 层尚未真正消费这些 ViewModel，页面上的数据仍是静态 / mock / 占位状态，真实学习流程与交互并未打通。

---

## 6. 还没完成的核心 App 功能

以下功能尚未完成：

- 真实课程学习流程
- 听懂 → 理解 → 模仿 → 开口 → 反馈 的完整页面交互
- 录音
- 语音播放
- 发音评分
- 音素级反馈
- 听力播放
- 单词复习真实交互
- 阅读长按查词
- 阅读收藏
- 阅读进度
- 错题本真实逻辑
- 每日挑战真实逻辑
- 补签真实逻辑
- 分享得会员真实逻辑
- 会员状态真实逻辑
- 支付
- 设置页完整功能
- 用户登录
- 本地持久化真实启用
- 云端同步
- 后端 API
- AI 接入
- 语音评测接口
- 真机测试
- 上架准备

---

## 7. 页面状态矩阵

### 首页

- 数据层：完成
- ViewModel：完成
- UI 接入：未完成
- 真实交互：未完成
- Flutter 迁移价值：高

### 练习

- 数据层：完成
- ViewModel：完成
- UI 接入：未完成
- 真实练习交互：未完成
- Flutter 迁移价值：高

### 阅读

- 数据层：完成
- ViewModel：完成
- UI 接入：未完成
- 长按查词 / 收藏 / 进度：未完成
- Flutter 迁移价值：高

### 词汇

- 数据层：完成
- ViewModel：完成
- UI 接入：未完成
- 真实复习交互：未完成
- Flutter 迁移价值：高

### 课程 / Lesson

- 数据层：完成
- ViewModel：完成
- UI 接入：未完成
- 学习闭环交互：未完成
- Flutter 迁移价值：非常高

### 我的页面

- 数据层：完成
- ViewModel：完成
- UI 接入：未完成
- 会员 / 分享 / 补签功能：未完成
- Flutter 迁移价值：高

---

## 8. Flutter 迁移价值判断

当前 Web / JS 代码不应原样搬进 Flutter。

当前最有价值的是：

- 内容模型
- ViewModel 字段
- 数据关系
- approval gate
- fallback 规则
- 页面边界
- 业务边界

当前不值得继续深挖的是：

- Web DOM 渲染
- HTML 页面结构
- CSS 细节
- index.html script 方案
- window.xxx 挂载方式
- Web UI 动画
- Web 端复杂交互

---

## 9. 是否应该继续 Web UI 接入

判断：

如果目标是 Flutter 正式 App，**不建议继续深挖 Web UI**。

可以最多做少量 smoke test / 数据链路审计。
不建议投入大量时间把 Web 页面完整接入 UI。
真正页面 UI 应该在 Flutter 阶段做。

---

## 10. 是否应该马上 Flutter 生成完整 App

判断：

**不应该一次性生成完整 Flutter App。**

下一步更适合先做 Flutter Migration Blueprint v1。
然后再做 Flutter Project Scaffold v1。
然后逐步生成：

- content asset
- Dart models
- repositories
- services
- view models
- 页面骨架
- 页面接入

---

## 11. Flutter 前还缺什么

Flutter 迁移前还缺：

- Flutter Migration Blueprint v1
- Flutter Project Scaffold v1
- Flutter content asset 方案
- Dart model 定义
- Repository / Service 定义
- ViewModel / Controller 定义
- Flutter 页面生成顺序
- Flutter 验证体系
- 真机测试计划

---

## 12. 功能完成度估算

区分两种完成度：

### 按数据层 / ViewModel 层

- 可估算为较高，例如 **80% - 90%**

### 按真实可上架 App

- 不能高估
- 应估算为 **50% - 65%**

原因：

真实 UI 接入、交互、语音、AI、后端、会员、设置、测试、上架都还没做。数据层完成度高不代表 App 可上架完成度高。

---

## 13. 下一步建议

明确下一步建议：

- **先做 Flutter Migration Blueprint v1。**
- 不要直接生成完整 Flutter App。
- 不要继续深挖 Web UI。
- 不要进入 Content Expansion v1。
- 不要 approve 内容扩展。

---

## 14. 当前禁止事项

当前必须保持：

- 不 approve
- 不进入 Content Expansion v1
- 不生成新内容
- 不新增课程
- 不新增单词
- 不新增阅读
- 不新增练习
- 不实现会员
- 不实现分享
- 不实现补签
- 不改 UI
- 不改 DOM
- 不创建 Flutter 项目
- 不写 Dart 代码

---

## 15. 审计结论

当前项目已经完成"内容种子 + runtime 数据层 + 页面 ViewModel 层"的重要基础，但还没有完成真实 App 功能；下一步应先做 Flutter Migration Blueprint v1，再进入 Flutter 项目结构生成。

---

## 附：内容状态锁定

当前内容状态仍然保持：

- `requiresUserReview=true`
- `approvedForExpansion=false`
- `contentExpansionEnabled=false`
- `bulkGenerationEnabled=false`
- `canEnterContentExpansion=false`

本审计不改变任何内容状态，不 approve，不进入 Content Expansion v1，不生成新内容，不创建 Flutter 项目，不写 Dart 代码。
