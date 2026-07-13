# Learning Intelligence Reality Audit v1

## 审计结论摘要

1. **当前不是多邻国 / Falou 级成熟智能系统**。当前是一个智能学习系统工程底座，具备完整的模型定义、规则引擎、调度能力和候选生成能力，但大部分智能能力尚未接入真实用户流程。

2. **可以作为 Flutter 迁移依据的部分**：LessonTask 模型、SevenStepLessonRunner、课程内容数据、LessonSessionShell 的渲染与导航逻辑、LearningState 数据结构、Evidence 事件管道。

3. **必须保留 mock boundary 的部分**：所有 10 类 mock 能力（speech / AI / learning_data / practice / content_seed / entitlement / reading / backend / payment / storage），Flutter 迁移时不能伪装成真实能力。

4. **放入 21+ 阶段的部分**：D 类所有依赖真实 ASR / AI / 后端 / 用户数据的能力。

5. **核心结论**：当前系统是"有脑无手"——模型、规则、调度都已就绪，但缺少真实数据输入（ASR、用户行为）和真实消费链路（UI、持久化）。Flutter Scaffold 可以继续，但必须明确 A/B/C/D 边界。

---

## A/B/C/D 分类规则

### A 类：已经真实运行
- 不是 mock
- 已经被 runtime 使用
- 已经影响学习状态、推荐、复习、资源池或课程完成结果
- Flutter Feature Parity 时需要对齐

### B 类：已有逻辑但接入不完整，可小修补
- 不是纯 mock
- 已有模型或规则
- 但没有完整接入用户体验，或接入较浅
- **单项修补预计不超过半天**
- **全部 B 类修补总量建议不超过 1-2 天**
- 超过阈值的项归入 D 类或 21+ 阶段

### C 类：mock / placeholder
- 当前是假数据、假评分、假推荐、假会员、假学习记录、假 AI、假 ASR、假后端、假支付
- 不应伪装成真实能力
- Flutter 迁移时要保留 mock boundary 标识

### D 类：依赖真实用户数据 / 真实服务 / 长期迭代
- 没有真实 ASR / AI / 后端 / 用户行为数据前，无法真正验证
- 不作为 Flutter 前置门槛
- 放入 21+ 上线工程或上线后持续迭代

---

## 能力审计总表

| 能力名称 | 当前模块/文件 | 当前状态 | 是否真实运行 | 是否进入用户流程 | 是否依赖 mock | 分类 | Flutter 迁移影响 | 后续建议 |
|---------|-------------|---------|------------|--------------|------------|------|---------------|---------|
| LessonTask 模型 | js/engines/learning-state.js | 18 个微任务已定义 | A | Y | N | A | 需对齐模型 | — |
| SevenStepLessonRunner | js/runners/seven-step-lesson-runner.js | 7 步状态机真实运行 | A | Y | N | A | 需对齐运行器逻辑 | — |
| LessonSessionShell | js/lesson-session/lesson-session-shell.js | 真实渲染 7 步 UI | A | Y | N | A | 需对齐 UI 渲染 | — |
| CourseContentV1 | js/data/course-content-v1.js | 2 课真实数据 | A | Y | N | A | 需对齐内容格式 | — |
| MvpLearningData | js/data/mvp-learning-data.js | 6 课真实数据 | A | Y | N | A | 需对齐 MVP 数据 | — |
| StageEngine | js/engines/stage-engine.js | 真实阶段管理 | A | Y | N | A | 需对齐阶段逻辑 | — |
| CourseEngine | js/engines/course-engine.js | 真实课程执行 | A | Y | N | A | 需对齐课程逻辑 | — |
| AssessmentEngine | js/engines/assessment-engine.js | 真实评估（规则评分） | A | Y | N | A | 需对齐评估逻辑 | — |
| LessonCompletionPipeline | js/lesson-session/lesson-completion-pipeline.js | 真实管道（mock 数据） | A | Y | N | A | 需对齐管道逻辑 | — |
| 课程完成事件 (lesson_completed) | lesson-session-shell.js | 真实派发 CustomEvent | A | Y | N | A | 需对齐事件机制 | — |
| 课程开始事件 (lesson_started) | lesson-session-shell.js | 真实记录 evidence | A | Y | N | A | 需对齐 evidence 管道 | — |
| evidenceEvents 收集 | js/engines/learning-state.js / lesson-session-shell.js | runtime 已记录课程与任务证据事件 | A | Y | N | B → A after 18.5.1 runtime binding | 对齐 evidence 存储 | 已完成最小绑定 |
| 弱块检测 (weakChunks) | js/engines/learning-state.js / lesson-completion-pipeline.js | rule-based assessment 弱点可写入 LearningState | A | Y | Y | B → A after 18.5.1 runtime binding | 对齐弱点检测 | 保留 mock boundary |
| pendingRescuePacks | js/engines/learning-state.js / lesson-completion-pipeline.js | partial / failed 或弱点结果可生成待强化任务 | A | Y | Y | B → A after 18.5.1 runtime binding | 对齐救援包 | 已完成最小绑定 |
| reviewHistory | js/engines/learning-state.js | rescue pack / light review 完成后真实更新 | A | Y | N | B → A after 18.5.1 runtime binding | 对齐复习记录 | 已完成最小绑定 |
| lesson-completion-pipeline → LearningState 桥接 | lesson-completion-pipeline.js | assessment result 经统一桥接写入 LearningState | A | Y | Y | B → A after 18.5.1 runtime binding | 对齐桥接 | 保留 rule-based boundary |
| PracticeEngine.getRecommendations | js/engines/practice-engine.js / js/practice/practice-runtime-wiring.js | runtime 读取 LearningState 并向现有推荐卡输出 | A | Y | Y | B → A after 18.5.1 runtime binding | 对齐推荐逻辑 | 本地规则推荐，不是 AI |
| 学习状态页面渲染 | js/home/home-learning-state.js | HomeLearningState 读取五类 LearningState 基础数据 | A | Y | Y | B → A after 18.5.1 runtime binding | 对齐首页渲染 | 缺失数据安全降级 |
| Memory Scheduling | js/engines/reinforcement-engine.js | 候选生成完备 | C | N | N | C | 保留候选逻辑 | 21+ 接入 UI |
| Curriculum Reinforcement | js/engines/reinforcement-engine.js | planningOnly=true | C | N | N | C | 保留计划逻辑 | 21+ 接入课程 |
| Cross-Lesson Recall | js/engines/reinforcement-engine.js | 链接网络存在 | C | N | N | C | 保留网络 | 21+ 接入 UI |
| Practice Resource Pool | js/engines/practice-engine.js | 资源池生成完备 | C | N | N | C | 保留资源池 | 21+ 接入 UI |
| CourseContentDomain | js/content/course-content-domain.js | 模型 API 完备 | C | N | N | C | 保留模型 | 21+ 接入 runtime |
| LessonSpeechMock | js/lesson-session/lesson-speech-mock.js | 全 mock | C | N | Y | C | 保留 mock 标识 | 替换为真实 ASR |
| speech_mock | mock-capability-boundary.js | blocksProduction=true | C | N | Y | C | 保留 mock 边界 | 替换为真实 ASR |
| ai_mock | mock-capability-boundary.js | blocksProduction=true | C | N | Y | C | 保留 mock 边界 | 替换为真实 AI |
| learning_data_mock | mock-capability-boundary.js | blocksProduction=true | C | N | Y | C | 保留 mock 边界 | 替换为真实持久化 |
| practice_mock | mock-capability-boundary.js | blocksProduction=true | C | N | Y | C | 保留 mock 边界 | 替换为真实练习 |
| content_seed_mock | mock-capability-boundary.js | blocksProduction=true | C | N | Y | C | 保留 mock 边界 | 替换为 CMS 内容 |
| entitlement_mock | mock-capability-boundary.js | blocksProduction=true | C | N | Y | C | 保留 mock 边界 | 替换为真实会员 |
| reading_mock | mock-capability-boundary.js | blocksProduction=true | C | N | Y | C | 保留 mock 边界 | 替换为真实阅读 |
| backend_mock | mock-capability-boundary.js | blocksProduction=true | C | N | Y | C | 保留 mock 边界 | 替换为真实后端 |
| payment_mock | mock-capability-boundary.js | blocksProduction=true | C | N | Y | C | 保留 mock 边界 | 替换为真实支付 |
| storage_mock | mock-capability-boundary.js | blocksProduction=true | C | N | Y | C | 保留 mock 边界 | 替换为真实存储 |
| 真实 ASR 发音评分 | — | 不存在 | D | N | Y | D | 不卡 Flutter | 21+ 集成 |
| 真实 AI 对话/评估 | — | 不存在 | D | N | Y | D | 不卡 Flutter | 21+ 集成 |
| 真实后端持久化 | — | 不存在 | D | N | Y | D | 不卡 Flutter | 21+ 集成 |
| 真实支付系统 | — | 不存在 | D | N | Y | D | 不卡 Flutter | 21+ 集成 |
| 真实个性化复习算法效果 | — | 需要真实用户数据 | D | N | Y | D | 不卡 Flutter | 21+ 迭代 |
| 真实课程穿插效果评估 | — | 需要真实用户数据 | D | N | Y | D | 不卡 Flutter | 21+ 迭代 |
| 基于大量用户数据的智能路径优化 | — | 需要大规模数据 | D | N | Y | D | 不卡 Flutter | 21+ 迭代 |

---

## A 类清单（已经真实运行）

| 序号 | 能力 | 运行入口 | 输入数据 | 输出影响 | Flutter 迁移要求 |
|------|------|---------|---------|---------|---------------|
| A1 | SevenStepLessonRunner | `app.js` → `showLessonSessionShell` → `SevenStepLessonRunner.createLessonRunState` | `course-content-v1.js` 的 lesson.steps | 驱动 7 步课程状态流转 | 对齐 `createLessonRunState` / `goToNextStep` / `completeCurrentStep` / `getRunnerSnapshot` |
| A2 | LessonSessionShell | `app.js` → `LessonSessionShell.renderLessonSessionShell` | lesson + runnerState | 渲染 7 步 UI（进度条、步骤卡片、按钮） | 对齐 7 步渲染逻辑和 `renderStepView` / `renderCompletedView` |
| A3 | CourseContentV1 | `app.js` 加载 `course-content-v1.js` | 2 课（pre-a1-001, pre-a1-005） | 提供课程内容数据 | 对齐课程数据结构（stage → unit → lesson → steps） |
| A4 | MvpLearningData | `app.js` 加载 `mvp-learning-data.js` | 6 课（chunks + lessons + rescueTasks） | 辅助 StageEngine / CourseEngine | 对齐 MVP 数据模型 |
| A5 | StageEngine | `app.js` 初始化 | MvpLearningData | 阶段管理、课程解锁 | 对齐 `getStageProgress` / `advanceStage` |
| A6 | CourseEngine | `app.js` 初始化 | MvpLearningData + 学习状态 | 课程执行、课程结果 | 对齐 `startLesson` / `submitStep` / `completeLesson` |
| A7 | AssessmentEngine | CourseEngine 内部调用 | 用户输入 + 课程规则 | 评分、弱块识别 | 对齐 `evaluate` / `classifyWeakness` |
| A8 | LessonCompletionPipeline | LessonSessionShell 完成时调用 | lesson + runnerState | 生成 completionResult（含 mock 数据） | 对齐 `runLessonCompletionPipeline` 结果结构 |
| A9 | lesson_completed 事件 | LessonSessionShell 完成页按钮 | completionResult | 派发 `yikeshuo:lesson-completed` CustomEvent | 对齐事件机制（Flutter: EventBus / Stream） |
| A10 | lesson_started 证据 | LessonSessionShell 启动时 | lessonId + goal | 调用 `recordEvidenceEvent("lesson_started")` | 对齐 evidence 记录管道 |

---

## B 类清单（已有逻辑但接入不完整，可小修补）

| 序号 | 能力 | 缺口 | 最小修补建议 | 粗略工作量 | 是否建议 Flutter 前处理 |
|------|------|------|------------|---------|---------------------|
| B1 | evidenceEvents 接入 runtime | LearningState.recordLearningEvidenceEvent 已定义，但 app.js 不直接调用 LearningState | 在 lesson-session-shell 完成流程中调用 `LearningState.recordLearningEvidenceEvent` | 0.5h | 否（Flutter 中直接对齐） |
| B2 | weakChunks 接入 runtime | AssessmentEngine 可生成 weakChunks，但未写入 LearningState | 在 lesson-completion-pipeline 中调用 `LearningState.applyWeaknesses` | 0.5h | 否（Flutter 中直接对齐） |
| B3 | pendingRescuePacks 生成 | 模型存在，但未从 lesson 结果自动生成 | 在 pipeline 完成后调用 `LearningState.createRescuePack` | 0.5h | 否（Flutter 中直接对齐） |
| B4 | reviewHistory 更新 | 模型存在，但未自动记录 | 在 light_review 完成时调用 `LearningState.recordReview` | 0.5h | 否（Flutter 中直接对齐） |
| B5 | PracticeEngine.getRecommendations 接入 UI | 推荐逻辑存在，练习页未调用 | 练习页加载时调用 `PracticeEngine.getRecommendations` | 1h | 否（Flutter 中直接对齐） |
| B6 | HomeLearningState 接入真实 LearningState | 首页渲染 home-runtime-wiring.js，但数据可能来自 mock | 首页读取 `LearningState.getProgressSummary` | 1h | 否（Flutter 中直接对齐） |

**B 类总计**：约 4h（半天），在阈值内，可在 Flutter 迁移时一并处理。
### 18.5.1 Runtime Binding 状态更新

18.5.1 已完成原 B1-B6 的最小运行时绑定，六项均标记为 **B → A after 18.5.1 runtime binding**：

1. B1 evidenceEvents：LessonSessionShell 已将 lesson/task/speech/listening/substitution/scenario/completion 事件写入 LearningState；`task_started` 按任务去重。
2. B2 weakChunks：LessonCompletionPipeline 可消费已有 rule-based assessment result，并将 weakChunks 写入 LearningState。
3. B3 pendingRescuePacks：partial / failed 或 weakChunks 结果通过现有 ReinforcementEngine 与 LearningState 生成待强化任务。
4. B4 reviewHistory：rescue pack 与 light review 完成路径更新 reviewHistory，并清理对应 pending task / weak chunk。
5. B5 PracticeEngine.getRecommendations：PracticeRuntimeWiring 使用当前 LearningState 调用现有推荐 API，现有练习推荐卡消费其 ViewModel。
6. B6 HomeLearningState：统一读取 completedLessons、weakChunks、pendingRescuePacks、reviewHistory、evidenceEvents，缺失时使用安全 fallback。

**仍保留为 B 的项目：无。** 原 B1-B6 均已完成本轮最小绑定。这里的 A 仅表示 Web runtime 已真实调用现有本地模型与规则，不表示已经接入真实 ASR、AI、后端、支付或成熟个性化算法；相关 mock / D 类边界保持不变。

---

## C 类清单（mock / placeholder）

| 序号 | mock 能力 | mock 来源 | 为什么不能当成真实 | 未来替换方向 | blocksProduction |
|------|---------|---------|-----------------|------------|----------------|
| C1 | speech_mock | lesson-speech-mock.js（createMockPlaybackResult / createMockImitationResult / createMockSpeakingResult） | 所有语音评分是规则模拟，不是真实 ASR 引擎 | 接入真实 ASR 服务（如讯飞 / Azure） | Y |
| C2 | ai_mock | 无真实 AI 接入 | 没有 LLM 或 NLP 服务 | 接入真实 AI 服务（如 OpenAI / 国产大模型） | Y |
| C3 | learning_data_mock | lesson-completion-pipeline.js（mock memory store） | 完成记录存储在内存中，刷新即丢失 | 接入真实后端持久化 | Y |
| C4 | practice_mock | practice-engine.js（submitStep 用 mock 规则评分） | 练习评分是硬编码规则，不是真实学习评估 | 接入真实练习评分引擎 | Y |
| C5 | content_seed_mock | course-content-v1.js 和 mvp-learning-data.js（种子数据） | 只有 2-6 课内容，不是完整课程体系 | 接入 CMS 内容管理系统 | Y |
| C6 | entitlement_mock | 无真实会员系统 | 没有会员权益检查 | 接入真实会员/订阅系统 | Y |
| C7 | reading_mock | 无真实阅读内容 | 阅读页是 placeholder | 接入真实分级阅读内容 | Y |
| C8 | backend_mock | 无后端服务 | 所有数据存储在内存中，无 API 调用 | 接入真实后端 API | Y |
| C9 | payment_mock | 无支付系统 | 没有支付集成 | 接入真实支付（微信/支付宝/IAP） | Y |
| C10 | storage_mock | 无持久化存储 | 没有 localStorage / IndexedDB 写入 | 接入真实存储方案 | Y |

**C 类关键发现**：
- 所有 10 类 mock 均标记为 `blocksProduction: true`
- Flutter 迁移时必须保留 mock boundary 标识，不能伪装成已接入
- Memory Scheduling、Curriculum Reinforcement、Cross-Lesson Recall、Practice Resource Pool 虽然代码完备，但**未被 app.js 调用**，归入 C 类
- CourseContentDomain 模型 API 完备但**未被 app.js 调用**，归入 C 类

---

## D 类清单（依赖真实用户数据 / 真实服务）

| 序号 | 能力 | 需要什么真实输入 | 为什么现在不能完成 | 建议放入 21+ 哪个阶段 |
|------|------|---------------|-----------------|-------------------|
| D1 | 真实 ASR 发音评分 | 麦克风录音 + ASR 引擎 | 无 ASR 服务 | 21+ 上线前 |
| D2 | 真实 AI 对话/评估 | LLM / NLP 服务 | 无 AI 服务 | 21+ 上线前 |
| D3 | 真实后端持久化 | 后端 API + 数据库 | 无后端服务 | 21+ 上线前 |
| D4 | 真实支付系统 | 微信/支付宝/IAP SDK | 无支付服务 | 21+ 上线前 |
| D5 | 真实个性化复习算法效果 | 大量用户复习数据 | 当前无真实用户 | 21+ 上线后迭代 |
| D6 | 真实课程穿插效果评估 | 大量用户学习数据 | 当前无真实用户 | 21+ 上线后迭代 |
| D7 | 智能路径优化 | 大规模用户行为数据 | 当前无数据基础 | 21+ 上线后迭代 |
| D8 | 真实音素级弱点识别 | 真实 ASR 音素分析 | 依赖 D1 | 21+ 上线后 |
| D9 | 真实复习准确率统计 | 真实用户复习结果 | 依赖 D3 | 21+ 上线后 |

---

## Flutter 前建议

1. **19 步（Flutter Scaffold）和 20 步（Feature Parity）前必须明确**：
   - A 类能力是**必须对齐**的基线（LessonTask、Runner、Shell、Engine、Pipeline、证据管道）
   - B 类能力是**建议对齐**的小修补（可在 Flutter 中一并处理）
   - C 类能力是**必须保留 mock 标识**的（不能伪装成真实）
   - D 类能力是**不允许卡 Flutter**的（不要求完成）

2. **不要求 D 类完成**。D 类全部放入 21+ 阶段。

3. **B 类只允许小修补**。总量约 4h，在 1-2 天阈值内。Flutter 迁移时可直接对齐。

4. **C 类核心差异**：
   - 部分 C 类（Memory Scheduling / Curriculum / Recall / Resource Pool）**代码完备但未接入 runtime**。Flutter 如果决定接入，需要额外的 UI 和 runtime 工作。
   - 部分 C 类（speech / AI / backend / payment）**必须等待真实服务**，Flutter 中保留 mock boundary。

---

## UI Polish 关系

- 18.5（本审计）和 UI Layout Polish 可以并行
- UI polish 不必等待审计全部完成
- 但进入 19（Flutter Scaffold）前必须明确 mock / real / runtime 边界
- 本审计文档提供了完整的边界划分

---

## 风险与纪律

1. **不在审计中顺手修代码**。本任务只产出审计文档，不修改任何运行时代码。
2. **不把 mock 包装成智能**。Memory Scheduling / Curriculum / Recall / Resource Pool 虽然代码完备，但**未被 UI 消费**，不能声称是"已运行智能系统"。
3. **不以多邻国 / Falou 作为 Flutter 前完成标准**。当前系统是工程底座，不是成熟产品。
4. **不让 D 类卡住 Flutter**。D 类能力全部放入 21+ 阶段，不要求 Flutter 前完成。
5. **B 类修补不超过阈值**。全部 B 类约 4h，如果在 Flutter 迁移中发现新的修补需求，需重新评估是否归入 D 类。

---

## 最终结论

### 是否建议继续 Flutter
**建议继续**。当前系统具备完整的模型层、引擎层和规则层，可以作为 Flutter 迁移的可靠基线。但必须明确：

1. **Flutter 对齐的是 A 类真实运行能力**，不是 C 类 mock 候选。
2. **C 类 mock 能力必须在 Flutter 中保留 mock boundary 标识**，不能伪装成已完成。
3. **D 类能力不卡 Flutter 进度**，全部放入 21+ 阶段。

### 哪些小修补可以考虑
- B1-B6：全部约 4h，可在 Flutter 迁移时一并处理（对齐 evidenceEvents、weakChunks、rescuePacks、reviewHistory、PracticeEngine 推荐、HomeLearningState 数据源）。

### 哪些必须推迟到 21+
- 真实 ASR、AI、后端、支付集成（D1-D4）
- 个性化算法效果验证（D5-D7）
- 音素级弱点识别（D8）
- 真实复习准确率统计（D9）