# Speech Capability Adapter v1

本文档定义「亦可说」语音能力适配框架 v1 的目标、边界、API、数据结构和未来接入方式。

Speech Capability System 是 App Framework Map 中的第 4 个一级大框架，负责为七步课程运行器中的听力输入、跟读模仿、开口输出、反馈复盘提供统一语音能力接口。

---

## 一、设计原则

1. **只搭框架，不接真实服务**：v1 不接入真实科大讯飞、TTS、ASR、语音评测 SDK。
2. **Provider 模式**：所有语音能力通过 provider 接口暴露，可替换。
3. **Mock 优先**：默认提供 MockSpeechProvider，所有方法返回 Promise，模拟异步接口。
4. **无副作用**：不访问 DOM、localStorage、sessionStorage、网络、麦克风、AudioContext、MediaRecorder。
5. **不接 UI**：只产出数据结构，不渲染界面。
6. **不调用任何 Engine**：不调用 StageEngine / CourseEngine / AssessmentEngine / PracticeEngine / ReinforcementEngine / LearningState。
7. **不改七步运行器**：Runner 保持独立，未来由上层接线。
8. **模块模式**：使用 IIFE 同时支持 `module.exports`（Node）和 `window.Xxx`（浏览器）。

---

## 二、Speech Capability System 负责

- 标准音播放能力接口
- 录音能力接口（开始 / 停止）
- ASR 识别能力接口
- 发音评测能力接口
- 音素级反馈数据结构
- 录音回放能力接口
- MockSpeechProvider 实现
- 第三方语音服务 adapter placeholder（科大讯飞占位）

## 三、Speech Capability System 不负责

- UI 渲染
- 课程步骤运行（由 Seven-Step Lesson Runner 负责）
- 课程内容定义（由 Course Content System 负责）
- 弱点判断（由 AssessmentEngine 负责）
- 复习推荐（由 ReinforcementEngine / PracticeEngine 负责）
- 阶段升级（由 StageEngine 负责）
- 学习状态长期保存（由 LearningState 负责）
- 会员权限
- 真实支付
- 成长激励

---

## 四、与七步课程的未来连接

七步课程中语音相关步骤未来将通过 SpeechCapabilityService 调用：

| 步骤 | stepType | 语音能力 |
|------|----------|----------|
| 2 | `listening_input` | 播放标准音（playStandardAudio） |
| 4 | `imitation` | 录音 + 评测（startRecording / stopRecording / assessPronunciation） |
| 6 | `speaking_output` | 录音 + ASR + 评测（startRecording / stopRecording / recognizeSpeech / assessPronunciation） |
| 7 | `feedback_review` | 展示语音反馈（读取 assessment / phonemeFeedback） |

**本次 v1 不接入 Seven-Step Lesson Runner**，只保留未来连接说明。Runner 保持纯函数式，不依赖语音服务。

---

## 五、任务类型与常量

### SPEECH_TASK_TYPES（6 个）

| taskType | 说明 |
|----------|------|
| `standard_audio_playback` | 标准音播放 |
| `recording` | 录音（开始 / 停止） |
| `asr_recognition` | 语音识别 |
| `pronunciation_assessment` | 发音评测 |
| `phoneme_feedback` | 音素级反馈 |
| `recording_playback` | 录音回放 |

### SPEECH_PROVIDER_TYPES（2 个）

| providerType | 说明 |
|--------------|------|
| `mock` | Mock 实现，用于开发与测试 |
| `xunfei_placeholder` | 科大讯飞适配占位，未接真实服务 |

### ASSESSMENT_LEVELS（4 个）

| level | 说明 |
|-------|------|
| `excellent` | 优秀（score ≥ 0.9） |
| `good` | 良好（0.75 ≤ score < 0.9） |
| `needs_practice` | 需练习（0.5 ≤ score < 0.75） |
| `retry_needed` | 需重试（score < 0.5） |

### PHONEME_SEVERITY（3 个）

| severity | 说明 |
|----------|------|
| `low` | 轻微问题 |
| `medium` | 中等问题 |
| `high` | 严重问题 |

---

## 六、发音评测结果结构

```js
{
  provider: "mock",
  taskType: "pronunciation_assessment",
  targetText: "Thank you",
  recognizedText: "Thank you",
  audioUrl: "mock://recordings/xxx",
  locale: "en-US",
  score: 0.86,
  level: "good",
  passed: true,
  phonemeFeedback: [
    {
      phoneme: "th",
      target: "θ",
      actual: "t",
      severity: "medium",
      message: "注意 th 的舌尖位置"
    }
  ],
  suggestions: [
    "放慢速度，再清楚说出 Thank you。"
  ],
  raw: null
}
```

---

## 七、文件清单

| 文件 | 说明 |
|------|------|
| `js/speech/speech-capability-schema.js` | 常量与验证函数 |
| `js/speech/mock-speech-provider.js` | MockSpeechProvider 实现 |
| `js/speech/speech-capability-service.js` | SpeechCapabilityService（provider 包装层） |
| `js/speech/xunfei-speech-adapter-placeholder.js` | 科大讯飞适配占位 |
| `scripts/verify-speech-capability-adapter.mjs` | 自动验证脚本（29 项检查） |
| `docs/speech-capability-adapter-v1.md` | 本文档 |

---

## 八、API 列表

### Schema（`speech-capability-schema.js`）

#### 常量

- `SPEECH_CAPABILITY_VERSION`
- `SPEECH_TASK_TYPES`
- `SPEECH_PROVIDER_TYPES`
- `ASSESSMENT_LEVELS`
- `PHONEME_SEVERITY`
- `REQUIRED_PROVIDER_METHODS`

#### 验证函数

- `validateSpeechAssessmentResult(result)` → `{ valid, errors }`
- `validateAsrResult(result)` → `{ valid, errors }`
- `validateRecordingResult(result)` → `{ valid, errors }`
- `validateSpeechProvider(provider)` → `{ valid, errors }`

### MockSpeechProvider（`mock-speech-provider.js`）

#### `createMockSpeechProvider(options)`

返回 provider 对象：

- `providerType`: `"mock"`
- `providerName`: `"MockSpeechProvider"`
- `playStandardAudio({ text, voice, locale })` → `Promise<PlaybackResult>`
- `startRecording({ maxDurationMs })` → `Promise<RecordingStartResult>`
- `stopRecording({ recordingId })` → `Promise<RecordingStopResult>`
- `recognizeSpeech({ audioUrl, locale, expectedText })` → `Promise<AsrResult>`
- `assessPronunciation({ audioUrl, targetText, locale })` → `Promise<AssessmentResult>`
- `playRecording({ audioUrl })` → `Promise<PlaybackResult>`

### SpeechCapabilityService（`speech-capability-service.js`）

#### `createSpeechCapabilityService(provider)`

返回 service 对象：

- `getProviderInfo()` → `{ providerType, providerName }`
- `playStandardAudio(input)` → `Promise`
- `startRecording(input)` → `Promise`
- `stopRecording(input)` → `Promise`
- `recognizeSpeech(input)` → `Promise`
- `assessPronunciation(input)` → `Promise`
- `playRecording(input)` → `Promise`
- `runMockAssessmentFlow({ targetText, locale })` → `Promise<FlowResult>`

`runMockAssessmentFlow` 执行完整流程：

1. `playStandardAudio`
2. `startRecording`
3. `stopRecording`
4. `recognizeSpeech`
5. `assessPronunciation`

返回：

```js
{
  provider,
  targetText,
  locale,
  playback,
  recordingStart,
  recordingStop,
  asr,
  assessment,
  completed: true
}
```

### XunfeiSpeechAdapterPlaceholder（`xunfei-speech-adapter-placeholder.js`）

#### `createXunfeiSpeechAdapterPlaceholder()`

返回 provider 对象：

- `providerType`: `"xunfei_placeholder"`
- `providerName`: `"XunfeiSpeechAdapterPlaceholder"`
- 所有方法返回 `Promise.resolve({ provider, taskType, status: "not_implemented", message })`

---

## 九、Provider 接口契约

任何 provider 必须实现以下方法，才能通过 `validateSpeechProvider`：

| 方法 | 入参 | 返回 |
|------|------|------|
| `playStandardAudio` | `{ text, voice, locale }` | `Promise<PlaybackResult>` |
| `startRecording` | `{ maxDurationMs }` | `Promise<RecordingStartResult>` |
| `stopRecording` | `{ recordingId }` | `Promise<RecordingStopResult>` |
| `recognizeSpeech` | `{ audioUrl, locale, expectedText }` | `Promise<AsrResult>` |
| `assessPronunciation` | `{ audioUrl, targetText, locale }` | `Promise<AssessmentResult>` |
| `playRecording` | `{ audioUrl }` | `Promise<PlaybackResult>` |

---

## 十、依赖关系

- **依赖：** 无（自包含，不依赖任何 Engine / Runner / 数据文件）
- **不依赖：** DOM、localStorage、网络、麦克风、AudioContext、MediaRecorder
- **被依赖（未来）：** Seven-Step Lesson Runner 可在接线阶段调用 SpeechCapabilityService

---

## 十一、验证方式

运行以下命令验证 Speech Capability Adapter：

```bash
node scripts/verify-speech-capability-adapter.mjs
```

预期输出：

```
All speech capability adapter checks passed
```

验证覆盖 29 项检查，包括：

- 4 个模块加载
- 常量与版本号
- 4 个验证函数（assessment / asr / recording / provider）
- MockSpeechProvider 6 个方法
- SpeechCapabilityService 包装与 runMockAssessmentFlow
- Xunfei placeholder 返回 not_implemented
- 代码扫描：无 DOM / localStorage / 网络 / 麦克风 / 真实音频
- 现有 3 个验证脚本仍通过（seven-step runner / course content / learning engines）

---

## 十二、边界与禁止事项

本任务 v1 严格遵守以下禁止事项：

1. 不接真实科大讯飞
2. 不写 API key
3. 不写真实网络请求
4. 不访问麦克风 / MediaRecorder / AudioContext
5. 不播放真实音频
6. 不新增 UI / 页面 / Tab
7. 不改 `app.js` / `styles.css` / `index.html`
8. 不改任何学习引擎
9. 不改 Seven-Step Lesson Runner
10. 不改 Course Content System
11. 不改 `mvp-learning-data.js`
12. 不做会员 / 徽章 / 补签 / 分享
13. 不做后端
14. 不写 localStorage

---

## 十三、后续扩展方向

未来可在 Speech Capability System 之上扩展（不在 v1 范围内）：

- 接入真实科大讯飞 SDK（实现 XunfeiSpeechAdapter）
- 接入浏览器麦克风（MediaRecorder / AudioContext）
- 真实 TTS 标准音播放
- 真实 ASR 识别
- 音素级实时反馈
- 录音文件上传与回放
- 语音质量检测
- 多语言语音支持
- 与 Seven-Step Lesson Runner 接线
- 与 Learning Decision System 接线（写入评测结果）
