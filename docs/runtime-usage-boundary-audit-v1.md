# Runtime Usage Boundary Audit v1

## 当前结论摘要

当前项目存在两条并行但尚未完全合并的线：

- **Web App 实际运行线**：由 `index.html` 加载，最终由 `app.js`、页面 framework、学习 engines、LearningState 和 lesson-session shell 驱动真实页面交互。
- **Runtime / ViewModel / Flutter 迁移资产线**：由 content runtime、page binding 和各页面 RuntimeWiring 组成，主要沉淀数据模型、ViewModel 和迁移边界。

这两条线当前没有完全合并。不能把“被 `index.html` 加载”直接等同于“被 `app.js` 实际使用”，也不能把“ViewModel 已完成”直接等同于“页面真实功能已接入”。简言之：**加载不代表被 app.js 消费**。

## 审计依据

本次审计实际读取并交叉核对了：

- `index.html` 的 script 加载顺序
- `app.js` 的实际引用和用户交互入口
- 各模块的 `window` 挂载
- runtime wiring 文件
- content runtime 文件
- engines 文件
- lesson-session 文件
- `scripts/verify-all.mjs` 及相关 verify scripts

## index.html 加载边界

关键脚本按当前顺序分组如下：

1. **store / data**：`store.js`、schema、weakpoint/learning-path/reinforcement/grammar store、lesson-flow、state、`mvp-learning-data.js`。
2. **engines**：LearningState、AssessmentEngine、CourseEngine、ReinforcementEngine、PracticeEngine、StageEngine。
3. **页面 framework**：HomeLearningState、PracticeModuleFramework、ReadingModuleFramework、ProfileGrowthSummary、VocabularyReviewFramework。
4. **content framework**：ContentStyleSchemaStandard、SmallContentSeedFramework、ContentPackRegistry、SmallContentSeedV1。
5. **runtime binding**：ContentRuntimeBinding。
6. **page runtime binding**：PageRuntimeDataBinding。
7. **页面 wiring**：HomeRuntimeWiring、PracticeRuntimeWiring、ReadingRuntimeWiring、VocabularyRuntimeWiring、LessonRuntimeWiring、ProfileRuntimeWiring。
8. **Web 主入口**：`app.js`。
9. **lesson-session**：LessonCompletionPipeline、LessonSpeechMock、course content、SevenStepLessonRunner、LessonSessionShell。

SpeechCapabilityService、EntitlementService、GrowthService 及 `js/runtime/*` 当前未被 `index.html` 加载。再次强调：加载不代表被 app.js 消费。

## app.js 实际运行边界

按代码中的直接调用确认，Web App 实际运行线包括：

- `STORE` / `store.js` 及 `app.js` 内部状态、mock、localStorage、DOM 渲染和页面导航。
- CourseEngine、StageEngine、ReinforcementEngine、PracticeEngine、LearningState。AssessmentEngine 被加载，并由 CourseEngine 的课程评测链间接使用，而非 `app.js` 直接调用。
- HomeLearningState、PracticeModuleFramework、ReadingModuleFramework、VocabularyReviewFramework、ProfileGrowthSummary。
- LessonSessionShell；Shell 再消费 LessonCompletionPipeline 与 LessonSpeechMock，并结合 SevenStepLessonRunner 和课程内容执行会话。
- `app.js` 内部 TTSService 与浏览器 `speechSynthesis`。

`app.js` 没有引用 HomeRuntimeWiring、PracticeRuntimeWiring、ReadingRuntimeWiring、VocabularyRuntimeWiring、LessonRuntimeWiring、ProfileRuntimeWiring、ContentRuntimeBinding、PageRuntimeDataBinding、SmallContentSeedV1 或 ContentPackRegistry。它也没有引用 SpeechCapabilityService、EntitlementService 或 GrowthService。

## Runtime / ViewModel 资产边界

以下模块有明确工程价值，但当前主要属于数据层、ViewModel 或 Flutter 迁移资产：

- ContentPackRegistry 与 SmallContentSeedV1：内容注册和小型种子数据资产。
- ContentRuntimeBinding 与 PageRuntimeDataBinding：把内容映射到运行时/page ViewModel 的绑定资产。
- HomeRuntimeWiring、PracticeRuntimeWiring、ReadingRuntimeWiring、VocabularyRuntimeWiring、LessonRuntimeWiring、ProfileRuntimeWiring：页面级 ViewModel 组装和迁移边界。

它们虽然由 `index.html` 加载并挂载到 `window`，但没有被 `app.js` 实际调用，因此不能宣称已经完成页面真实接入。

## 未接入 / 半接入模块清单

| 模块名 | index.html 加载 | 挂载 window | app.js 调用 | 当前状态 | 后续建议 |
|---|---:|---:|---:|---|---|
| HomeRuntimeWiring | 是 | 是 | 否 | ViewModel 资产 | 决定 Web 是否切换到该 ViewModel 后再接入 |
| PracticeRuntimeWiring | 是 | 是 | 否 | ViewModel 资产 | 与 PracticeModuleFramework 收敛数据源 |
| ReadingRuntimeWiring | 是 | 是 | 否 | ViewModel 资产 | 与 ReadingModuleFramework 明确唯一入口 |
| VocabularyRuntimeWiring | 是 | 是 | 否 | ViewModel 资产 | 与 VocabularyReviewFramework 做边界决策 |
| LessonRuntimeWiring | 是 | 是 | 否 | ViewModel 资产 | 与 LessonSessionShell 明确职责 |
| ProfileRuntimeWiring | 是 | 是 | 否 | ViewModel 资产 | 与 ProfileGrowthSummary 收敛 |
| ContentRuntimeBinding | 是 | 是 | 否 | 已加载但未消费 | 接入前先确定内容数据源 |
| PageRuntimeDataBinding | 是 | 是 | 否 | 已加载但未消费 | 避免与 app.js 页面状态并行扩张 |
| SmallContentSeedV1 | 是 | 是 | 否 | 数据资产 | 可作为迁移内容种子，不代表 UI 已接入 |
| ContentPackRegistry | 是 | 是 | 否 | 数据资产 | 作为注册表保留，消费方需明确 |
| SpeechCapabilityService | 否 | 是（独立加载时） | 否 | 未加载 | 后续真实语音专项决定接入 |
| EntitlementService | 否 | 是（独立加载时） | 否 | 后续专项 | 会员商业化接入时处理 |
| GrowthService | 否 | 是（独立加载时） | 否 | 后续专项 | 与 ProfileGrowthSummary 分清规则和展示 |
| LessonSessionShell | 是 | 是 | 是 | 实际运行 | 保持为当前七步会话入口 |
| LessonSpeechMock | 是 | 是 | 间接（Shell） | Mock / shell | 真实语音接入后替换，不当最终能力 |
| LearningState | 是 | 是 | 是 | 实际运行 | 保留验证过的状态规则 |
| CourseEngine | 是 | 是 | 是 | 实际运行 | 保持课程闭环职责 |
| VocabularyReviewFramework | 是 | 是 | 是 | 部分接入 | 当前已进入页面逻辑，后续再接持久化数据源 |

## 当前风险

- 后续不能继续盲目新增 runtime wiring。
- 后续不能把 window 挂载当真实功能完成。
- 后续不能把 mock / shell 当最终功能。
- 后续如果转 Flutter，不能直接搬 `app.js` 大文件。
- 后续如果继续 Web，需要先决定是接入 runtime ViewModel，还是保留 `app.js` 运行线。
- 后续需要避免 Web 状态和 runtime ViewModel 两条数据源继续并行扩张。

## 后续规则

以后新增底层模块必须明确记录：

- 是否被 `index.html` 加载
- 是否被 `app.js` 消费
- 是否只是 ViewModel
- 是否只是迁移资产
- 是否会进入 Flutter
- 是否有真实用户交互
- 是否有验证脚本覆盖

## 与 Flutter 的关系

**Flutter 后续不应直接迁移 app.js。**

Flutter 可复用内容包括：内容模型、ViewModel 结构、数据关系、LearningState 规则、Lesson / Practice / Vocabulary / Reading 边界，以及已经验证过的业务规则。

Flutter 不应直接复用 Web DOM 操作、`app.js` 内部大块 UI 逻辑、mock AI、mock speech scoring、临时 shell，以及尚未确认收敛方式的 runtime 并行结构。

## 非目标

- 不改 UI
- 不改布局
- 不改 index.html
- 不改 app.js
- 不改 styles.css
- 不改业务代码
- 不实现功能
- 不生成内容
- 不创建 Flutter 项目
- 不写 Dart
- 不接后端
- 不实现 AI
- 不实现语音评测
- 不实现会员

## 审计结论

Runtime Usage Boundary Audit v1 已明确当前项目 Web 实际运行线与 Runtime / ViewModel 迁移资产线尚未完全合并，后续开发必须先明确接入边界，避免把加载、挂载或 ViewModel 完成误判为真实功能完成。
