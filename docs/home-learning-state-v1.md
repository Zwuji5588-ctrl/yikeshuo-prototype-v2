# Home Learning State v1

## 任务目标

在 App Feature Completion Roadmap v1 的基础上，建立首页学习状态承载能力。

这一步不是单纯优化首页视觉，也不是继续做课程页体验，而是让首页能够表达 App 的学习状态：

1. 今日学习状态
2. 当前课程状态
3. 最近完成课程
4. 下一课占位
5. mock XP / growth 摘要
6. 课程完成后的首页状态反映
7. 为后续练习、阅读、我的页面的数据接入打基础

## 本任务负责

- 建立首页学习状态模型
- 建立 memory mock home learning state
- 展示今日学习状态
- 展示当前课程状态
- 展示最近完成课程
- 展示下一课占位
- 展示 mock XP / growth 摘要
- 接收 lesson completion result
- 接收 speech mock summary
- 让课程完成后首页状态可以更新
- 为后续 Practice / Reading / Profile 数据接入打基础

## 本任务不负责

- 真实持久化
- 真实后端
- 真实登录用户
- 真实 User Data 写入
- 真实 Growth 发放
- 真实会员限制
- 真实支付
- 真实语音
- 练习页数据接入
- 阅读页数据接入
- 我的页面完整成长报告
- 设置页
- 补签
- 分享

## 当前阶段说明

当前 App 还没有真实用户。
当前任务不是为了上线前用户体验优化，而是为了完整 App 功能结构按顺序推进。
首页是学习主入口，必须先具备承载学习状态的能力，后续练习、阅读、我的页面才能有统一的数据基础。

## 文件清单

### 新增文件

- `docs/home-learning-state-v1.md`：本文档
- `js/home/home-learning-state.js`：首页学习状态核心模块，挂载到 `window.HomeLearningState`
- `scripts/verify-home-learning-state.mjs`：本任务验证脚本

### 修改文件

- `index.html`：新增 `js/home/home-learning-state.js` script 标签，放在 `app.js` 之前
- `app.js`：在首页 `pageHooks.home.onEnter` 接入 HomeLearningState 渲染；监听 `yikeshuo:lesson-completed` 事件调用 `applyLessonCompletionToHomeState`
- `js/lesson-session/lesson-session-shell.js`：在课程完成页"回到首页"按钮触发 `onComplete` 时，派发 `yikeshuo:lesson-completed` 自定义事件，携带 `completionResult` 与 `speechSummary`
- `styles.css`：新增 `home-learning-state` 相关样式

## Home Learning State 结构

```js
{
  stateType: "home_learning_state",
  version: "1.0.0",
  userId: "mock-user",
  today: {
    completedLessonCount: 0,
    xp: 0,
    studyMinutes: 0,
    speechMockCount: 0,
    averageSpeechScore: null
  },
  currentCourse: {
    lessonId: "pre-a1-001",
    lessonTitle,
    stageLabel,
    progressLabel,
    status: "ready"  // ready | completed_today
  },
  nextLesson: {
    lessonId: "pre-a1-002",
    lessonTitle: "下一课占位",
    status: "placeholder"
  },
  recentCompletedLessons: [],
  growthSummary: {
    totalMockXp: 0,
    lastGrowthMessage,
    status: "mock"
  },
  lastUpdatedAt
}
```

## Completion Record 结构

```js
{
  recordType: "home_lesson_completion_record",
  lessonId,
  lessonTitle,
  completedAt,
  completedStepCount,
  xpDelta,
  averageSpeechScore,  // 来自 speechSummary，可空
  source: "lesson_completion_pipeline"
}
```

## API

挂载到 `window.HomeLearningState`：

- `createHomeLearningState(initialData)`
- `getDefaultHomeLearningState()`
- `createHomeLearningSnapshot(state)`
- `applyLessonCompletionToHomeState({ state, completionResult, speechSummary })`
- `getHomeLearningSummary(state)`
- `getRecentCompletedLessons(state)`
- `getNextLessonPlaceholder(state)`
- `renderHomeLearningState(container, state)`
- `updateHomeLearningState(partial)`
- `getCurrentHomeLearningState()`
- `resetHomeLearningState()`
- `validateHomeLearningState(state)`
- `validateHomeLearningSnapshot(snapshot)`

## 约束

- 只用内存变量
- 不写 localStorage
- 不写 IndexedDB
- 不 fetch
- 不 XMLHttpRequest
- 不 WebSocket
- 不 API key
- 如果 completionResult 缺失字段，安全降级
- 如果 speechSummary 缺失，安全降级
- 不依赖真实 User Data
- 不依赖真实 Growth
- 不判断 Entitlement

## 课程完成 → 首页反映流程

1. Lesson Session 第 7 步完成 → 调用 `LessonCompletionPipeline.runLessonCompletionPipeline(...)` 得到 `completionResult`
2. 从 `LessonSpeechMock.getSpeechMockSummary(state)` 得到 `speechSummary`
3. 点击完成页"回到首页"按钮 → `lesson-session-shell.js` 派发 `window.dispatchEvent(new CustomEvent("yikeshuo:lesson-completed", { detail: { completionResult, speechSummary } }))`
4. `app.js` 监听该事件 → 调用 `HomeLearningState.applyLessonCompletionToHomeState({ state, completionResult, speechSummary })`
5. 返回首页 → `pageHooks.home.onEnter` 触发 → `HomeLearningState.renderHomeLearningState(container, getCurrentHomeLearningState())`
6. 首页显示今日完成 / XP / 最近完成课程 / mock 语音平均分

## 首页展示区域

### 今日学习状态

- 今日完成：0 / 1 节
- 今日 XP：0 / +10
- mock 语音：未完成 / 已完成
- 平均分：-- / 84

### 当前课程状态

- 当前课程 title
- 当前阶段
- 当前状态：准备开始 / 今日已完成
- 主按钮仍是继续学习

### 最近完成课程

- 最近完成课程标题
- 完成时间
- XP
- mock 语音平均分

### 下一课占位

- 下一课占位
- 后续 Content Expansion v1 接入真实课程

## 与 Roadmap 的关系

本任务对应 App Feature Completion Roadmap v1 推荐开发顺序的第 1 步：Home Learning State v1。

完成后，下一步推荐：Practice Module Framework v1（本任务不开始）。

## 验证

运行 `node scripts/verify-home-learning-state.mjs`，成功输出：

```
All home learning state checks passed
```
