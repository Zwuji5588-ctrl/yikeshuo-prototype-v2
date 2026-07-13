# Speech Mock in Lesson v1

## 目标

在 Lesson Completion Pipeline v1 的基础上，为课程会话页中的听力、跟读、开口输出步骤接入可交互的 mock 语音体验。

不是接真实语音服务，而是让现在的占位区变成可交互的 mock 控件。

## 负责

- 为 listening_input 提供 mock 播放状态
- 为 imitation 提供 mock 跟读结果
- 为 speaking_output 提供 mock 输出结果
- 汇总本节 mock 语音反馈
- 把 mock 语音结果传给 Lesson Session Shell
- 在 feedback_review 或完成页展示 mock 语音摘要
- 保持真实语音能力未接入

## 不负责

- 真实播放音频
- 真实录音
- 真实 ASR
- 真实 TTS
- 真实发音评分
- 真实音素级反馈
- 科大讯飞接口
- 麦克风权限
- 音频文件
- 后端同步
- 用户数据持久化
- 成长奖励发放
- 会员限制
- 支付
- 补签
- 分享

## 边界

本版本只在浏览器内存中生成 mock speech result。

刷新页面后 mock speech result 可以丢失。

真实语音能力留给后续 Speech Capability Integration 阶段。

## API

### createLessonSpeechMockState()

创建内存 mock 语音状态。

### createMockPlaybackResult({ lesson, step, stepIndex })

生成 listening_input 的 mock 播放结果。

### createMockImitationResult({ lesson, step, stepIndex })

生成 imitation 的 mock 跟读结果。

### createMockSpeakingResult({ lesson, step, stepIndex })

生成 speaking_output 的 mock 输出结果。

### recordSpeechMockResult({ state, result })

记录 mock 结果到 state。

### getSpeechMockResultForStep({ state, stepType })

按 stepType 取回 mock 结果。

### getSpeechMockSummary(state)

生成本节 mock 语音摘要。

### validateSpeechMockResult(result)

验证 mock result 结构。

### validateSpeechMockSummary(summary)

验证 summary 结构。

## Mock Result 结构

```js
{
  resultType: "lesson_speech_mock_result",
  speechMode: "playback" | "imitation" | "speaking",
  stepType,
  stepIndex,
  status: "mock_completed",
  score,
  label,
  message,
  detail,
  createdAt,
  source: "lesson_session_speech_mock",
  version: "1.0.0"
}
```

## Summary 结构

```js
{
  summaryType: "lesson_speech_mock_summary",
  status: "mock_ready",
  playbackCompleted: true,
  imitationCompleted: true,
  speakingCompleted: true,
  completedCount,
  averageScore,
  highlight,
  suggestion,
  results
}
```

## 硬约束

- 不访问麦克风 / MediaRecorder / AudioContext / navigator.mediaDevices
- 不接真实 Speech / ASR / TTS / 讯飞
- 不写 localStorage / IndexedDB
- 不写 API key / 网络请求
- 不新增图片 / 音频 / 字体
- 不改 Course Content System
- 不改 Seven-Step Lesson Runner
- 不改 Speech Capability System 源文件
- 不改 User Data System
- 不改 Content Resource System
- 不改 Growth Motivation System
- 不改 Entitlement Monetization System
- 不改 App Runtime Bootstrap
- 不改 App System Integration Contracts
- 不改任何学习引擎
- 不改 mvp-learning-data.js
- 不改 4 个 tab 结构
