# 亦可说 Web 原型 Flutter 迁移前交接文档

更新时间：2026-07-22

## 1. 当前代码状态

- 仓库路径：`C:\Users\13\Documents\Codex\2026-06-23\l\yikeshuo-codex-lesson-growth`
- 当前分支：`codex/lesson-ability-growth-badge-v1`
- 基础提交：`94d334d629b4235c035b1cfd50404e01f8d1ad06`
- 当前提交：`153d2528858e56275ef98568d6ad2c8dbfd9eb1a`
- 远端分支：`origin/codex/lesson-ability-growth-badge-v1`
- 本地 SHA 与远端 SHA：一致
- 未合并：`feature-profile`
- 未创建 PR

当前最后一次提交：

```text
153d252 feat: complete pre-flutter readiness gates
```

## 2. 最终验证状态

最终干净工作树验证结果：

```text
node scripts/verify-pre-flutter-readiness-v1.mjs
PASS 35 | FAIL 0 | BLOCKED 0

node scripts/verify-all.mjs
Total 79 | Passed 79 | Failed 0

git diff --check
exit code 0
```

说明：

- 自动化验证全部通过。
- 自动化用户走查已完成。
- 用户人工视觉和主观体验验收尚未执行，不能称为人工验收完成。

## 3. 产品定位和不可变决策

亦可说当前定位为陪伴式英语成长 App。

核心用户价值：

- 打开就知道今天学什么；
- 说了就知道哪里需要改进；
- 每天能够看到真实进步；
- 跟着阶段路径持续成长。

当前固定信息架构：

- 首页
- 练习
- 阅读
- 我的

明确不恢复第五个“学习”Tab。

当前学习闭环：

```text
听懂 -> 模仿 -> 表达 -> 反馈 -> 应用或复盘
```

当前不伪装外部能力：

- 不伪造真实 ASR；
- 不伪造音素级评分；
- 不伪造后端保存；
- 不伪造登录；
- 不伪造支付；
- 不伪造云同步。

## 4. 已完成的页面功能

### 4.1 首页

已完成并通过验证：

- 四 Tab 导航入口；
- 首页继续学习入口；
- 当前课程解析；
- 下一课推进；
- 首页学习状态投影；
- 首页能力成长值读取统一运行时数据；
- 完成课程后首页刷新；
- 草稿恢复和已完成课程草稿清理；
- 无旧课程自循环 fallback。

相关 verifier：

- `verify-home-learning-state.mjs`
- `verify-home-runtime-wiring.mjs`
- `verify-home-page-information-integration.mjs`
- `verify-app-wide-feature-linkage-runtime.mjs`

### 4.2 课程页

已完成并通过验证：

- 正式课程 shell；
- 课程顶部关闭按钮；
- 课程任务位置和阶段能力条契约；
- Lesson Page Display Contract；
- 上一步、慢速、提示、解析；
- 课程草稿保存与恢复；
- 任务完成 evidence；
- 课程完成事务；
- 唯一完成页；
- 下一课解析；
- 课程资源生命周期清理；
- 课程可访问性和交互语义。

相关 verifier：

- `verify-lesson-page-single-action-layout.mjs`
- `verify-lesson-session-shell.mjs`
- `verify-lesson-review-navigation-v1.mjs`
- `verify-lesson-slow-hint-runtime-v1.mjs`
- `verify-lesson-completion-finalization-v1.mjs`
- `verify-top-progress-stage-ability-contract-v1.mjs`
- `verify-resource-lifecycle-v1.mjs`
- `verify-accessibility-interaction-contract-v1.mjs`

### 4.3 练习页

已完成并通过验证：

- 练习模块框架；
- 练习 runtime wiring；
- 练习资源池绑定；
- 练习推荐与学习状态绑定；
- 听力切片 practice runtime adapter；
- 推荐资源去重、优先级和可用性边界。

相关 verifier：

- `verify-practice-module-framework.mjs`
- `verify-practice-runtime-wiring.mjs`
- `verify-practice-page-information-integration.mjs`
- `verify-practice-resource-pool-binding.mjs`
- `verify-practice-resource-registry.mjs`
- `verify-practice-runtime-adapter-listening-slice.mjs`

### 4.4 阅读页

已完成并通过验证：

- 阅读数据统一；
- 阅读 runtime wiring；
- 阅读筛选 runtime；
- 阅读词汇练习流水线；
- 生词和 todayNewWords 相关验证；
- 词汇 runtime wiring。

相关 verifier：

- `verify-reading-data-unification.mjs`
- `verify-reading-runtime-wiring.mjs`
- `verify-reading-filter-runtime-v1.mjs`
- `verify-reading-vocabulary-practice-pipeline.mjs`
- `verify-vocabulary-runtime-wiring.mjs`

### 4.5 我的页面

已完成并通过验证：

- profile 数据统一；
- profile runtime wiring；
- 能力成长摘要；
- 用户数据绑定；
- 成长值读取统一 `RuntimeProgressSummary`。

相关 verifier：

- `verify-profile-data-unification.mjs`
- `verify-profile-growth-summary.mjs`
- `verify-profile-runtime-wiring.mjs`
- `verify-user-data-binding.mjs`

## 5. 已完成的课程功能

当前正式课程运行时已覆盖：

- 正式课程数据完整性；
- 正式任务可执行性；
- task id、task type、completion condition；
- task started / completed / reassessment evidence；
- 听力、选择、点击理解、录音、替换、场景表达等任务路径；
- 慢速播放和提示系数；
- task growth 防重复发放；
- 重练表现提升只补差值；
- lesson completion finalization；
- next lesson 非自循环解析。

咖啡课相关关键 verifier：

- `verify-coffee-lesson-executable-runtime-v1.mjs`
- `verify-formal-course-executable-contract-v1.mjs`
- `verify-lesson-completion-finalization-v1.mjs`

注意：

- 当前 Web 原型保留 browser native / mock boundary。
- 没有接入真实 ASR。
- 没有伪造发音分数。

## 6. 学习引擎完成情况

### 6.1 A1 1000 分模型

能力成长总分模型已通过验证。

维度预算：

```text
course: 500
vocabulary: 180
grammar: 150
reinforcement: 120
challenge: 50
total: 1000
```

已验证规则：

- 总分不超过 1000；
- 分数不为负；
- 维度预算总和为 1000；
- 课程贡献不重复刷分；
- 同一课程重复完成只保留历史最佳贡献；
- 更高表现只补差值；
- 不使用 legacy XP 作为正式能力值。

相关 verifier：

- `verify-ability-growth-score-runtime.mjs`
- `verify-real-runtime-data-display-binding.mjs`

### 6.2 Memory Scheduling

已完成并通过验证：

- 首次学习；
- 成功回忆；
- 困难回忆；
- 失败；
- 使用提示；
- 连续成功；
- 逾期；
- 新词和旧词；
- nextReviewAt、interval、stability、difficulty、lapse、mastery；
- 测试时钟注入；
- 非法数据安全迁移。

相关 verifier：

- `verify-memory-scheduling.mjs`
- `verify-memory-scheduling-phase-1.mjs`
- `verify-memory-scheduling-phase-2a.mjs`
- `verify-memory-scheduling-phase-2b.mjs`
- `verify-memory-scheduling-phase-2c.mjs`
- `verify-memory-scheduling-phase-2d.mjs`

### 6.3 Curriculum-aware Reinforcement

已完成并通过验证：

- 根据阶段、已学课程、weakness、mastery、overdue memory、资源可用性选择强化内容；
- 不推荐未学且无先修依据的内容；
- 高风险弱项优先；
- 冷却、去重和选择原因；
- 无资源时安全返回。

相关 verifier：

- `verify-curriculum-aware-reinforcement.mjs`
- `verify-adaptive-reinforcement-scheduler.mjs`

### 6.4 Cross-Lesson Recall Network

已完成并通过验证：

- 跨课程召回节点；
- source lesson / target lesson；
- prerequisite 约束；
- recall strength / due；
- 成功失败 evidence；
- 循环检测；
- 去重。

相关 verifier：

- `verify-cross-lesson-recall-network.mjs`

### 6.5 Practice Resource Pool Binding

已完成并通过验证：

- weakness 到练习资源；
- memory due 到复习资源；
- 错题到题目资源；
- 低分发音项到音标资源；
- 课程表达和听辨、替换、口语资源映射；
- 资源去重、优先级、cooldown、无资源降级。

相关 verifier：

- `verify-practice-resource-pool-binding.mjs`
- `verify-practice-resource-registry.mjs`
- `verify-candidate-materializer-practice-session.mjs`

### 6.6 Stage / Weakness / Practice Engine

已完成并通过验证：

- stage 进入和完成条件；
- stage challenge；
- weakness 派生、衰减、恢复；
- practice engine 消费正式 weakness；
- 练习完成后回写；
- 不创建平行 engine。

相关 verifier：

- `verify-stage-progression-reinforcement-flow.mjs`
- `verify-learning-engines.mjs`
- `verify-reinforcement-reassessment-state-machine.mjs`

## 7. Evidence Pipeline

已完成并通过验证：

- `lesson_started`
- `task_started`
- `task_completed`
- `task_reassessment_completed`
- `lesson_completed`
- `practice_completed`
- reading evidence
- hint evidence
- recall evidence

验证覆盖：

- eventId；
- 时间；
- subjectId；
- lessonId / taskId；
- evidence type；
- payload schema；
- 幂等性；
- 不重复写入；
- 不绕过 evidence。

相关 verifier：

- `verify-learning-evidence-event-pipeline.mjs`
- `verify-evidence-attribution-guard.mjs`
- `verify-learning-evidence-contract-calibration-lite.mjs`

## 8. Mock Capability Boundary

已完成并通过验证。

当前能力边界：

- TTS：browser native / mock boundary；
- audio asset：可用性状态；
- MediaRecorder：真实浏览器录音能力，不等于发音评分；
- ASR：未正式接入；
- pronunciation scoring：未正式接入；
- AI explanation / recommendation：边界明确；
- login / membership / payment / cloud sync：未正式接入，不伪造成功。

相关 verifier：

- `verify-mock-capability-boundary.mjs`
- `verify-speech-capability-adapter.mjs`

## 9. Flutter-ready Model Extraction

已完成并通过验证。

当前已抽象或验证的模型边界：

- Lesson；
- LessonTask；
- LessonSessionState；
- TaskProgress；
- EvidenceEvent；
- LessonResult；
- AbilityGrowth；
- Weakness；
- MemorySchedule；
- ReinforcementCandidate；
- RecallNode；
- PracticeResource；
- StageProgress；
- ReadingProgress；
- UserProgressSummary。

约束：

- 不创建 Flutter 工程；
- 不创建 Dart 文件；
- 领域模型不直接操作 DOM；
- localStorage、audio、recording、clock 等通过 adapter 或边界隔离。

相关 verifier：

- `verify-flutter-ready-model-extraction.mjs`

## 10. 新增 Pre-Flutter Gate

新增总完成验证器：

- `scripts/verify-pre-flutter-readiness-v1.mjs`

当前 gate：

```text
PF-01 当前工作区和架构基线
PF-02 四 Tab 和导航
PF-03 首页完整性
PF-04 Lesson Page Display Contract
PF-05 所有正式课程数据完整性
PF-06 所有正式课程可执行性
PF-07 课程导航、回退和草稿
PF-08 音频、录音、提示和解析
PF-09 课程完成事务
PF-10 全局能力值
PF-11 A1 1000 分模型
PF-12 顶部任务位置和阶段能力条
PF-13 Evidence Pipeline
PF-14 Memory Scheduling
PF-15 Curriculum-aware Reinforcement
PF-16 Cross-Lesson Recall Network
PF-17 Practice Resource Pool Binding
PF-18 Stage、Weakness、Practice Engine
PF-19 练习页全部暴露模块
PF-20 阅读和词汇流水线
PF-21 我的页面和成长数据
PF-22 状态持久化和数据迁移
PF-23 Mock Capability Boundary
PF-24 Flutter-ready Model Extraction
PF-25 移动端布局和安全区
PF-26 可访问性和交互语义
PF-27 性能与资源生命周期
PF-28 空状态、错误状态和加载状态
PF-29 全部可点击元素行为
PF-30 自动化用户完整走查
PF-31 产品经理第一轮优化
PF-32 必要时第二轮优化
PF-33 所有专项 verifier
PF-34 verify-all
PF-35 git 和最终推送条件
```

最终状态：

```text
PASS 35 | FAIL 0 | BLOCKED 0
```

## 11. 本轮新增或强化的 verifier

新增：

- `verify-accessibility-interaction-contract-v1.mjs`
- `verify-resource-lifecycle-v1.mjs`
- `verify-ui-state-contract-v1.mjs`
- `verify-clickable-behavior-contract-v1.mjs`
- `verify-automated-user-walkthrough-v1.mjs`
- `verify-product-optimization-round-v1.mjs`
- `verify-product-optimization-round-2-v1.mjs`

同步更新：

- `verify-all.mjs`
- `verify-verify-all-runner.mjs`

当前 runner：

```text
Total: 79
Passed: 79
Failed: 0
```

## 12. 本轮修复的主要逻辑问题

### 12.1 顶部进度 verifier 误判

问题：

- `getListenChoiceViewState` 函数体比对受 CRLF / LF 影响，产生错误失败。

修复：

- 对函数体比较增加换行规范化。
- 未修改 `getListenChoiceViewState` 业务逻辑。

### 12.2 课程资源生命周期

问题：

- 课程销毁、退出、切课、前进/后退时，存在音频停止但录音状态未统一释放的风险。

修复：

- 增加统一资源清理入口。
- 覆盖：
  - advance task；
  - previous navigation；
  - lesson exit；
  - next lesson；
  - shell destroy。

### 12.3 会员法律入口死链接

问题：

- 法律入口使用 `href="#"`，属于不可解释的点击目标。

修复：

- 改为 disabled button；
- 明确尚未接入；
- 保持视觉为轻量文本链接样式。

### 12.4 可访问性和交互语义

强化：

- 四 Tab aria-label；
- 按钮 disabled 与真实行为一致；
- 课程主按钮和 helper action guard；
- decorative SVG 隐藏；
- 无问号占位符和 replacement character；
- dialog / overlay 语义。

### 12.5 自动化用户走查和产品优化

新增：

- 自动化用户走查 verifier；
- 第一轮 PM 优化 verifier；
- 第二轮是否必要 verifier。

结论：

- 第一轮接受项已完成；
- 第二轮 blocker/high/可解决 medium 为 0；
- 外部能力延后，不伪装。

## 13. 第一轮用户身份建议与 PM 结论

自动化走查发现并被 PM 接受的项：

| 建议 | 页面/流程 | PM 结论 | 处理 |
| --- | --- | --- | --- |
| 法律链接不要是无效 `#` | 会员/权益入口 | 接受 | 改为 disabled button |
| 课程退出和切课应释放录音状态 | 课程运行时 | 接受 | 增加统一资源清理 |
| 用户可见源码不应有问号占位 | 全局 UI 文案 | 接受 | 加 verifier 守卫 |
| disabled 按钮不能只靠视觉 | 全部点击元素 | 接受 | 加语义和行为守卫 |

延后项：

- 真实 ASR；
- 后端账号；
- 支付；
- 云同步；
- Flutter 页面生成；
- 大规模视觉重构；
- Rive / 动画舞台。

拒绝项：

- 恢复第五个 Tab；
- 无边界自由聊天；
- 伪造学习数据；
- 伪造发音评分。

第二轮结论：

- 不需要继续第二轮产品优化；
- blocker = 0；
- high = 0；
- 当前可解决 medium = 0。

## 14. 后续规划

### 14.1 需要用户人工验收

自动化通过后，建议用户人工检查：

- 首页整体观感；
- 课程页移动端视觉；
- 咖啡课完整学习体验；
- 练习推荐是否符合直觉；
- 阅读筛选和文章体验；
- 我的页面成长数据是否容易理解；
- 文案是否贴近产品气质。

### 14.2 后续外部能力接入

需要后续正式接入：

- 真实 ASR；
- 发音评分；
- AI 解释服务；
- AI 推荐服务；
- 登录；
- 会员；
- 支付；
- 云同步；
- 后端持久化。

### 14.3 Flutter 迁移建议

迁移时优先复用：

- Course Content Domain；
- Lesson Task Model；
- LearningState 语义；
- RuntimeProgressSummary 语义；
- Evidence Event Pipeline；
- Ability Growth Model；
- Memory Scheduling；
- Practice Resource Pool；
- Mock Capability Boundary。

迁移时不要直接复制：

- DOM renderer；
- CSS class；
- Web-only localStorage 细节；
- browser speech synthesis 实现；
- MediaRecorder 具体实现。

Flutter 层建议重新实现：

- 页面布局；
- 课程视觉；
- 麦克风权限 UI；
- 动画和转场；
- 平台音频/录音 adapter；
- 安全区布局。

## 15. 恢复和验证命令

进入工作区：

```powershell
Set-Location 'C:\Users\13\Documents\Codex\2026-06-23\l\yikeshuo-codex-lesson-growth'
```

查看状态：

```powershell
git branch --show-current
git rev-parse HEAD
git status --short --untracked-files=all
```

运行总完成验证：

```powershell
node scripts/verify-pre-flutter-readiness-v1.mjs
```

运行全量验证：

```powershell
node scripts/verify-all.mjs
```

检查 Git diff：

```powershell
git diff --check
```

## 16. 交接结论

当前状态可以交接给：

- Flutter 迁移开发；
- 产品人工验收；
- UI/视觉进一步打磨；
- 外部能力接入开发；
- 真实后端与账号体系开发。

当前不能声称：

- 已完成人工视觉验收；
- 已接入真实 ASR；
- 已接入后端；
- 已完成 Flutter 页面；
- 已具备生产级登录、支付和云同步。

当前可以声称：

- Web 原型在当前定义范围内自动化 gate 全部通过；
- Pre-Flutter readiness 自动验证完成；
- 当前学习引擎、课程运行时、页面数据绑定、练习、阅读、我的页面和能力成长链路均有 verifier 覆盖；
- 自动化用户走查完成；
- 后续人工验收和外部服务接入有明确边界。
---

## 17. 2026-07-22 收尾更新：步骤 1、2、4、5

本轮按用户最新指令执行五步计划中的 1、2、4、5；第 3 步“课程页面视觉体验优化”明确不做。

执行范围：
- 全仓库审计：通过 `verify-pre-flutter-readiness-v1`、运行时边界 verifier、阅读/我的数据绑定 verifier 和 `verify-all` 复核当前代码边界。
- 安全清理：移除首页推荐到旧 MVP practice fallback 的直接入口；冻结 lesson page hook 对旧 `CourseEngine` / `PracticeEngine` 的直接启动路径，只保留兼容外部入口和新运行时链路。
- 阅读 / 我的 / 练习数据闭环：阅读时长已从正式 reading state 汇总到 `RuntimeProgressSummary`，我的页面与阅读页读取同一正式阅读统计来源。
- 最终验证：以 `verify-pre-flutter-readiness-v1` 和 `verify-all` 为总 gate，配合 `git diff --check` 验证。

本轮新增本地提交：
- `13e266f fix: sync reading time across reading and profile`
- `2093286 fix: remove legacy mvp recommendation fallback`
- `329e926 fix: freeze legacy lesson page hook`

本轮明确未做：
- 未执行第 3 步课程页面视觉壳升级。
- 未接入真实 ASR、后端、登录、支付或云同步。
- 未创建 Flutter 工程或 Dart 页面。
- 未合并 `feature-profile`。

交接备注：
- 自动化验证通过不等于用户人工视觉验收完成。
- 下一阶段如继续，应优先单独做“课程页面优化 / Coffee Lesson Renderer v2”，并继续保护 microTask、evidence、growth、completion 和 session 生命周期。
