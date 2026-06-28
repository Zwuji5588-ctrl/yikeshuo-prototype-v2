# Lesson Completion Pipeline v1

## 目标

在 Lesson Session UX Polish v1 的基础上，接入最小课程完成闭环。

当用户在第 7 步点击「完成本节」后，不再只是静态完成占位，而是创建一个 lesson completion result：

1. 生成课程完成事件
2. 使用 mock / memory 方式记录课程完成
3. 生成 mock growth event
4. 在完成页展示本次完成结果
5. 不写真实后端，不写 localStorage，不写 IndexedDB

## 负责

- 在第 7 步完成后创建 lesson completion event
- 生成 lesson completion result
- 使用 mock / memory user data 记录完成
- 使用 mock / memory growth 生成成长事件
- 把完成结果返回给 Lesson Session Shell
- 在完成页展示：
  - 本节完成
  - 完成的课程标题
  - 完成的 7 步
  - mock XP / growth event
  - 完成记录状态
  - 下一步占位提示

## 不负责

- 真实持久化
- 真实后端
- 真实登录用户
- 真实课程进度同步
- 真实 Growth 奖励发放
- 真实 Badge 发放
- 真实 Streak 更新
- 真实会员权益判断
- 真实支付
- 真实语音评分
- 真实麦克风录音
- 补签
- 分享

## 边界

本版本只是在浏览器内通过 mock services / memory result 形成最小闭环。

完成结果刷新页面后可以丢失。

真实持久化留给后续 User Data Persistence / Cloud Sync 阶段。

## API

### createLessonCompletionEvent({ lesson, runnerState, userId, completedAt })

创建课程完成事件。

### createLessonCompletionResult({ event, userDataResult, growthResult })

创建课程完成结果。

### runLessonCompletionPipeline({ runtime, lesson, runnerState, userId })

运行完整 pipeline，返回 completion result。

如果 runtime 不存在或 service 不存在，安全降级为 memory mock result。

### createMockLessonCompletionStore()

创建内存 mock store，不使用 localStorage / IndexedDB。

### getLessonCompletionSummary(result)

从 result 提取展示用摘要。

### validateLessonCompletionEvent(event)

验证 event 结构。

### validateLessonCompletionResult(result)

验证 result 结构。

## Completion Event 结构

```js
{
  eventType: "lesson_completed",
  lessonId,
  lessonTitle,
  stageId,
  unitId,
  userId,
  completedStepCount: 7,
  totalStepCount: 7,
  completedStepTypes: [
    "scene_intro",
    "listening_input",
    "key_breakdown",
    "imitation",
    "substitution",
    "speaking_output",
    "feedback_review"
  ],
  completedAt,
  source: "lesson_session_shell",
  version: "1.0.0"
}
```

## Completion Result 结构

```js
{
  resultType: "lesson_completion_result",
  status: "completed",
  event,
  userDataResult: {
    status: "mock_recorded",
    recordId,
    message
  },
  growthResult: {
    status: "mock_growth_event_created",
    eventId,
    xpDelta,
    message
  },
  summary: {
    title,
    subtitle,
    completedStepCount,
    xpDelta,
    nextActionLabel
  }
}
```

## 硬约束

- 不改 Course Content System
- 不改 Seven-Step Lesson Runner
- 不改 Speech Capability System
- 不改 User Data System 源文件
- 不改 Growth Motivation System 源文件
- 不改 Entitlement Monetization System
- 不改 App Runtime Bootstrap 源文件
- 不改 App System Integration Contracts 源文件
- 不改任何学习引擎
- 不改 mvp-learning-data.js
- 不改 4 个 tab 结构
- 不写 localStorage / IndexedDB
- 不写 API key / 网络请求
- 不访问 microphone / MediaRecorder / AudioContext
- 不引入图片 / 字体 / 音频 / 外部资源链接
