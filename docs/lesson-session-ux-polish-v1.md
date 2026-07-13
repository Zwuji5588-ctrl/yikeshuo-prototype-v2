# Lesson Session UX Polish v1

## 目标

在已经完成的 Lesson Session Shell v1 基础上，打磨课程会话页的用户体验，让 7 步学习流程更像真实产品，而不是只有基础 shell。

这一步只做 UX / 文案 / 视觉体验打磨，不做真实学习闭环，不写入任何学习状态。

## 负责

- 让课程页更像真实学习产品
- 让每一步文案更自然
- 让每一步任务更清晰
- 保持「一屏一个任务」
- 保持「一个主按钮」
- 保持顶部进度条
- 保持中间任务卡
- 保持底部主操作区
- 增加完成占位页
- 增加听力 / 跟读 / 开口步骤的 mock 占位表现
- 增加更友好的提示语
- 增加更明确的步骤状态

## 不负责

- 真实播放音频
- 真实录音
- 真实发音评分
- 真实写入课程完成
- 真实写入用户进度
- 真实成长奖励
- 真实会员限制
- 真实支付
- 真实后端
- 徽章发放
- 补签
- 分享
- 复杂动画
- 新增学习系统

## 核心体验原则

1. 用户每一屏只需要做一件事。
2. 用户不需要理解七步系统，只需要知道当前该做什么。
3. 复杂逻辑留在后台，页面只展示当前任务。
4. 听 / 说 / 跟读这类能力先用 mock 占位，不接真实能力。
5. 完成页只是占位，不写入任何状态。

## ViewModel 扩展字段

```js
{
  lessonId,
  lessonTitle,
  currentStepIndex,
  totalSteps,
  stepType,
  stepTitle,
  stepSubtitle,
  taskLabel,        // 当前任务类型，例如「听懂」「模仿」「自己说」
  primaryText,
  secondaryText,
  helperText,
  microHint,        // 一句很短的心理提示
  actionLabel,
  secondaryActionLabel,
  canGoBack,
  isLastStep,
  progressPercent,
  visualType,       // scene / listening / breakdown / imitation / substitution / speaking / review / completed
  chips,            // 可选短标签数组
  placeholderAction // mock 占位动作文案
}
```

## 七步文案

| stepType | stepTitle | taskLabel | microHint | actionLabel |
|----------|-----------|-----------|-----------|-------------|
| scene_intro | 今天学会一句真实表达 | 场景 | 不用背，先理解这句话在什么场景出现。 | 进入学习 |
| listening_input | 先听懂这一句 | 听懂 | 这一版只展示标准音占位，不播放真实音频。 | 我听懂了 |
| key_breakdown | 抓住关键表达 | 理解 | 今天先记住这一种说法就够了。 | 继续练 |
| imitation | 跟着模仿一遍 | 跟读 | 这里是录音占位，不会打开麦克风。 | 我说完了 |
| substitution | 换个词也会说 | 替换 | 会替换，才是真的会用。 | 继续 |
| speaking_output | 现在自己说出来 | 输出 | 先敢说出来，再慢慢说准确。 | 完成表达 |
| feedback_review | 本节复盘 | 复盘 | 这一版先不写入成长数据，只显示完成占位。 | 完成本节 |

## 完成占位状态

第 7 步点击「完成本节」后，不写入任何数据，显示完成占位视图：

- 标题：本节完成
- 副标题：你已经走完一次完整的听懂 → 模仿 → 输出流程
- 说明：完成记录将在后续 Lesson Completion Pipeline v1 接入
- 按钮：回到首页

## 硬约束

- 不改 Course Content System
- 不改 Seven-Step Lesson Runner
- 不改 Speech Capability System
- 不改 User Data System
- 不改 Content Resource System
- 不改 Growth Motivation System
- 不改 Entitlement Monetization System
- 不改 App Runtime Bootstrap
- 不改 App System Integration Contracts
- 不改任何学习引擎
- 不改 mvp-learning-data.js
- 不改 4 个 tab 结构
- 不改 app.js（除非必须）
- 不改 index.html（除非必须）
- 不写 localStorage / IndexedDB
- 不写 API key / 网络请求
- 不访问 microphone / MediaRecorder / AudioContext
- 不引入图片 / 字体 / 音频 / 外部资源链接
