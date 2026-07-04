# Project Architecture Classification v1

## 总结结论

当前项目是一个 Web 高保真原型，包含两条并行的代码路径：

1. **真实运行主线**：由 `index.html` → `app.js` 驱动，包含完整的 DOM 操作、页面路由、课程流程、练习流程、阅读流程、个人中心等，直接面向用户呈现。

2. **框架层**：包含 learning engines、runtime wirings、content bindings、mock services、placeholder adapters 等，这些模块被 `index.html` 加载，但**绝大部分未被 `app.js` 消费**，主要作为未来 Flutter 迁移的架构资产和接口定义。

当前 4 Tab 底部导航（首页 / 练习 / 阅读 / 我的）已稳定，课程七步流程作为用户可见页面运行，但应被视为隐藏学习逻辑而非最终产品形态，后续应重建为"场景系列 + 5 分钟微任务流"。

## 文件分类表

### 一、真实运行核心文件

| 文件 | 角色 | 状态 |
|------|------|------|
| `index.html` | UI 结构定义，加载所有脚本 | 运行中 |
| `app.js` | 核心业务逻辑，驱动所有页面 | 运行中 |
| `styles.css` | 样式定义 | 运行中 |
| `js/schema.js` | 共享枚举和常量定义 | 运行中 |
| `js/store.js` | 全局 localStorage 封装 | 运行中 |
| `js/state.js` | 全局状态管理 | 运行中 |
| `js/weakpoint-store.js` | 薄弱点存储 | 运行中 |
| `js/lesson-flow.js` | 课程流程控制 | 运行中 |
| `js/lesson-session/lesson-session-shell.js` | 课程会话外壳 | 运行中 |
| `js/lesson-session/lesson-speech-mock.js` | 课程语音模拟 | 运行中 |
| `js/lesson-session/lesson-completion-pipeline.js` | 课程完成流水线 | 运行中 |
| `js/home/home-learning-state.js` | 首页学习状态（独立于 engines） | 运行中 |
| `js/data/mvp-learning-data.js` | MVP 学习数据 | 运行中 |
| `js/data/course-content-v1.js` | 课程内容定义 | 运行中 |
| `js/data/course-content-schema.js` | 课程内容 schema | 运行中 |

### 二、学习引擎（部分已接入）

| 文件 | 角色 | 接入状态 |
|------|------|----------|
| `js/engines/learning-state.js` | 全局学习状态层 | 已接入 |
| `js/engines/course-engine.js` | 课程流程引擎 | 已接入 |
| `js/engines/practice-engine.js` | 练习推荐引擎 | 已接入 |
| `js/engines/reinforcement-engine.js` | 强化任务引擎 | 已接入 |
| `js/engines/stage-engine.js` | 阶段推荐引擎 | 已接入 |
| `js/engines/assessment-engine.js` | 评估引擎 | 间接接入（引擎内部） |

### 三、Runtime / ViewModel / Binding（已加载，未驱动页面，迁移资产）

> **状态说明**：以下模块已被 `index.html` 加载，并挂载到 `window` 对象（如 `window.HomeRuntimeWiring`），但 `app.js` 未直接调用，未真正驱动用户可见页面，作为未来 Flutter 迁移的架构资产和接口定义。

| 文件 | 角色 | 加载状态 | 是否挂 window | 是否被 app.js 调用 | 是否驱动页面 |
|------|------|----------|---------------|-------------------|--------------|
| `js/home/home-runtime-wiring.js` | 首页运行时绑定 | 已加载 | 是 | 否 | 否 |
| `js/practice/practice-runtime-wiring.js` | 练习页运行时绑定 | 已加载 | 是 | 否 | 否 |
| `js/reading/reading-runtime-wiring.js` | 阅读页运行时绑定 | 已加载 | 是 | 否 | 否 |
| `js/vocabulary/vocabulary-runtime-wiring.js` | 词汇页运行时绑定 | 已加载 | 是 | 否 | 否 |
| `js/lesson/lesson-runtime-wiring.js` | 课程页运行时绑定 | 已加载 | 是 | 否 | 否 |
| `js/profile/profile-runtime-wiring.js` | 个人页运行时绑定 | 已加载 | 是 | 否 | 否 |
| `js/content/content-runtime-binding.js` | 内容运行时绑定 | 已加载 | 是 | 否 | 否 |
| `js/content/page-runtime-data-binding.js` | 页面运行时数据绑定 | 已加载 | 是 | 否 | 否 |
| `js/content/content-pack-registry.js` | 内容包注册表 | 已加载 | 是 | 否 | 否 |
| `js/content/small-content-seed-framework.js` | 小内容种子框架 | 已加载 | 是 | 否 | 否 |
| `js/content/content-style-schema-standard.js` | 内容样式 schema 标准 | 已加载 | 是 | 否 | 否 |
| `js/content/packs/small-content-seed-v1.js` | 小内容种子数据 | 已加载 | 是 | 否 | 否 |
| `js/runtime/app-runtime.js` | 应用运行时框架 | 已加载 | 是 | 否 | 否 |
| `js/runtime/runtime-service-registry.js` | 运行时服务注册表 | 已加载 | 是 | 否 | 否 |
| `js/runtime/runtime-schema.js` | 运行时 schema | 已加载 | 是 | 否 | 否 |
| `js/runners/seven-step-lesson-runner.js` | 七步课程运行器 | 已加载 | 是 | 否 | 否 |

### 四、Mock / Placeholder / Future Adapter

| 文件 | 角色 | 状态 |
|------|------|------|
| `js/speech/mock-speech-provider.js` | 语音模拟提供商 | Mock |
| `js/speech/xunfei-speech-adapter-placeholder.js` | 讯飞语音适配器占位 | Placeholder |
| `js/speech/speech-capability-service.js` | 语音能力服务 | 框架层 |
| `js/speech/speech-capability-schema.js` | 语音能力 schema | 框架层 |
| `js/user-data/mock-user-data-store.js` | 用户数据模拟存储 | Mock |
| `js/user-data/cloud-sync-adapter-placeholder.js` | 云同步适配器占位 | Placeholder |
| `js/user-data/user-data-service.js` | 用户数据服务 | 框架层 |
| `js/user-data/user-data-schema.js` | 用户数据 schema | 框架层 |
| `js/user-data/user-data-binding.js` | 用户数据绑定 | 已加载未消费 |
| `js/growth/mock-growth-store.js` | 成长系统模拟存储 | Mock |
| `js/growth/growth-service.js` | 成长服务 | 框架层 |
| `js/growth/growth-schema.js` | 成长 schema | 框架层 |
| `js/growth/growth-rules-v1.js` | 成长规则 v1 | 框架层 |
| `js/entitlements/mock-entitlement-store.js` | 权益模拟存储 | Mock |
| `js/entitlements/payment-adapter-placeholder.js` | 支付适配器占位 | Placeholder |
| `js/entitlements/entitlement-service.js` | 权益服务 | 框架层 |
| `js/entitlements/entitlement-schema.js` | 权益 schema | 框架层 |
| `js/entitlements/entitlement-rules-v1.js` | 权益规则 v1 | 框架层 |
| `js/resources/mock-resource-registry.js` | 资源模拟注册表 | Mock |
| `js/resources/resource-service.js` | 资源服务 | 框架层 |
| `js/resources/resource-schema.js` | 资源 schema | 框架层 |
| `js/resources/resource-manifest-v1.js` | 资源清单 v1 | 框架层 |
| `js/integration/learning-flow-adapter-placeholder.js` | 学习流适配器占位 | Placeholder |
| `js/integration/growth-event-bridge-placeholder.js` | 成长事件桥占位 | Placeholder |
| `js/integration/entitlement-gate-placeholder.js` | 权益门控占位 | Placeholder |
| `js/integration/app-flow-orchestrator-placeholder.js` | 应用流编排占位 | Placeholder |
| `js/integration/system-contracts.js` | 系统契约 | 框架层 |
| `js/persistence/local-persistence-adapter.js` | 本地持久化适配器 | 已加载未消费 |

### 五、旧逻辑残留

| 文件/代码 | 问题 | 状态 |
|-----------|------|------|
| `styles.css` 中 `.page-learn` 样式 | 旧 5 Tab 结构残留 | 已在 Cleanup Legacy Learn Residue v1 清理 |
| `styles.css` 中 `.page-learn.active ~ .tab-bar` | 旧学习页导航逻辑 | 已在 Cleanup Legacy Learn Residue v1 清理 |

## 模块接入状态表

### 学习引擎接入详情

| 模块 | 接入状态 | 调用方 | 影响流程 | 参与链路 |
|------|----------|--------|----------|----------|
| **LearningState** | 已接入 | app.js | 学习状态读写、课程结果记录、薄弱点管理 | 课程→评估→弱点→强化→状态更新→推荐 |
| **CourseEngine** | 已接入 | app.js | 七步课程流程、课程步骤管理 | 课程→评估→弱点 |
| **PracticeEngine** | 已接入 | app.js | 练习推荐、强化任务执行 | 弱点→强化练习→状态更新 |
| **ReinforcementEngine** | 已接入 | app.js | 强化任务管理、pending tasks | 弱点→强化练习 |
| **StageEngine** | 已接入 | app.js | 阶段推荐、下一步建议 | 状态更新→推荐下一步 |
| **AssessmentEngine** | 间接接入（引擎内部） | CourseEngine、PracticeEngine | 课程结果评估、练习结果评估 | 课程→评估→弱点、练习→评估→弱点 |

### 关键接入点（app.js）

**课程流程链路**：
```
openMvpCourse(lessonId)
  → CourseEngine.startLesson(lessonId)
  → CourseEngine.getCurrentStep()
  → CourseEngine.submitStep(stepId, payload)
  → CourseEngine.complete() → 返回 result
    → ReinforcementEngine.handleCourseResult(result)
    → StageEngine.handleCourseResult(result)
    → LearningState.recordLessonResult(result)
    → LearningState.saveLearningState(state)
  → StageEngine.recommendNext() → 推荐下一步
```

**练习流程链路**：
```
openMvpPractice(task)
  → PracticeEngine.startPractice(task)
  → PracticeEngine.getCurrentStep()
  → PracticeEngine.submitStep(stepId, payload)
  → PracticeEngine.complete() → 返回 result
    → ReinforcementEngine.resolveTask(result)
    → StageEngine.handlePracticeResult(result)
    → LearningState.resolveWeakChunk(chunkId)
    → LearningState.completeRescuePack(practiceId)
  → StageEngine.recommendNext() → 推荐下一步
```

**推荐入口**：
```
首页今日推荐强化卡片
  → LearningState.getLearningState()
  → PracticeEngine.getRecommendations(learningState)
  → 展示推荐结果
```

## 数据联动链路图

```
用户操作
    │
    ▼
┌─────────────────────────────────────────────────────────────┐
│                      app.js 业务层                          │
│  ┌─────────────┐   ┌─────────────┐   ┌─────────────────┐   │
│  │ 页面路由     │   │ 课程流程     │   │ 练习流程        │   │
│  │ Tab切换      │   │ 七步执行     │   │ 强化任务执行    │   │
│  └──────┬──────┘   └──────┬──────┘   └────────┬────────┘   │
└─────────┼─────────────────┼────────────────────┼────────────┘
          │                 │                    │
          ▼                 ▼                    ▼
┌─────────────────────────────────────────────────────────────┐
│                    学习引擎层                               │
│  ┌──────────────────┐                                      │
│  │   CourseEngine   │ ← 课程步骤管理                        │
│  └────────┬─────────┘                                      │
│           │ complete()                                      │
│           ▼                                                 │
│  ┌──────────────────┐   ┌──────────────────┐               │
│  │ReinforcementEngine│ → │   StageEngine    │               │
│  │ 强化任务管理      │   │ 阶段推荐        │               │
│  └────────┬─────────┘   └────────┬─────────┘               │
│           │                      │                         │
│           ▼                      ▼                         │
│  ┌──────────────────┐   ┌──────────────────┐               │
│  │  PracticeEngine  │ ← │ LearningState    │               │
│  │ 练习推荐        │   │ 全局学习状态     │               │
│  └──────────────────┘   └──────────────────┘               │
│                                                            │
│  ┌──────────────────┐                                      │
│  │AssessmentEngine  │ ← 间接接入（被 CourseEngine/PracticeEngine 内部调用） │
│  └──────────────────┘                                      │
└─────────────────────────────────────────────────────────────┘
          │                 │
          ▼                 ▼
┌─────────────────────────────────────────────────────────────┐
│                    持久化层                                  │
│  localStorage (yikeshuo_learning_state_v1)                  │
│  localStorage (legacy key) [兼容迁移]                         │
│  localStorage (STORE 封装)                                   │
└─────────────────────────────────────────────────────────────┘
```

## Flutter 迁移建议

### 适合迁移的资产

| 资产类型 | 具体内容 | 迁移方式 |
|----------|----------|----------|
| **页面职责** | 首页、练习页、阅读页、我的页、课程页的职责划分 | 直接映射为 Flutter 页面 |
| **路由结构** | 4 Tab 底部导航 + 子页面（阅读器、会员、分享、设置等） | 映射为 Flutter Navigator / TabView |
| **学习状态模型** | LearningState 的数据结构（completedLessons, lessonResults, weakChunks, pendingRescuePacks 等） | 映射为 Dart 类和 Riverpod/Bloc 状态 |
| **练习推荐逻辑** | PracticeEngine.getRecommendations() 的推荐规则 | 迁移为 Dart 服务 |
| **课程结果数据流** | CourseEngine.complete() → ReinforcementEngine → StageEngine → LearningState 的数据流转 | 迁移为 Dart 服务层 |
| **弱点管理** | weakChunks, weakLessons, weaknesses 的管理 | 映射为 Dart 实体和存储 |
| **设计 Token** | CSS 变量定义的颜色、间距、圆角 | 迁移为 Flutter Theme / Design Token |
| **组件规则** | 卡片、按钮、输入框等组件的设计规范 | 迁移为 Flutter Widget 组件库 |

### 不适合直接迁移的内容

| 内容 | 原因 | 处理方式 |
|------|------|----------|
| **app.js DOM 操作** | 大量直接 DOM 操作，与 Web 绑定 | 重写为 Flutter Widget 状态管理 |
| **七步可见课程流程** | 当前作为用户可见页面，不适合直接迁移 Flutter，应转为隐藏学习逻辑 | 重构为后台学习流程，重建为"场景系列 + 5 分钟微任务流"，UI 重新设计 |
| **Mock Speech** | 浏览器 speechSynthesis API | 使用 Flutter 语音 SDK 替代 |
| **临时 Placeholder** | 仅为占位，无实际逻辑 | 删除或实现真实功能 |
| **过期页面残留** | styles.css 中的 .page-learn | 已删除；保持当前 4 Tab 架构 |
| **AssessmentEngine** | 间接接入（被 CourseEngine/PracticeEngine 内部调用），接口需重新设计 | 重新设计评估逻辑 |

### 迁移优先级

1. **高优先级**：学习状态模型、页面职责、路由结构、设计 Token
2. **中优先级**：练习推荐逻辑、课程结果数据流、弱点管理
3. **低优先级**：Runtime Wiring、Content Binding、Mock Services

## 下一步推荐任务

1. **架构清理（已完成）**：已清理 styles.css 中 `.page-learn` 导航残留
2. **AssessmentEngine 接入**：将评估引擎集成到课程流程中
3. **七步流程重构**：将七步课程从用户可见页面重构为后台学习逻辑，重建为"场景系列 + 5 分钟微任务流"
4. **Mock 服务替换**：逐步将 mock services 替换为真实实现（语音、支付、云同步）
5. **Flutter 项目搭建**：基于架构分类结果，开始 Flutter 迁移

## 风险提示

1. **双轨并行风险**：框架层（runtime wiring、content binding）与运行层（app.js）长期并行，易出现接口不一致
2. **AssessmentEngine 间接接入**：评估逻辑已被 CourseEngine/PracticeEngine 内部调用，但接口设计需重新梳理
3. **七步流程可见性**：七步课程作为用户可见页面，不适合直接迁移 Flutter，与产品定位不符，需重构为隐藏学习逻辑，后续重建为"场景系列 + 5 分钟微任务流"
4. **旧命名残留**：历史项目命名已大部分清理，但仍需持续监控
5. **样式残留**：`styles.css` 中 `.page-learn` 导航残留已清理；不恢复学习 Tab
