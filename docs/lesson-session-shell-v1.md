# Lesson Session Shell v1

## 目标

搭建「亦可说」课程会话页外壳 v1，让一个样例课程可以按七步流程从 1/7 走到 7/7。

这一步是第一条用户可见课程体验的起点，但只做 shell，不做完整学习闭环。

## 系统位置

Lesson Session Shell v1 是课程会话页的渲染外壳，位于 App Runtime 之上，使用 Seven-Step Lesson Runner 控制步骤，使用 Course Content System 读取样例课程。

```
index.html
  └─ app.js (最小接入 showLessonSessionShell)
      └─ LessonSessionShell (js/lesson-session/lesson-session-shell.js)
            ├─ 读取 CourseContentV1.pre-a1-001
            ├─ 调用 SevenStepLessonRunner 控制步骤
            └─ 渲染外壳到容器
```

## 负责

- 展示课程会话页外壳
- 读取一个样例课程 `pre-a1-001`
- 使用 Seven-Step Lesson Runner 管理 7 步状态
- 显示顶部进度条
- 显示当前步骤标题
- 显示当前步骤说明
- 显示当前步骤主内容卡片
- 显示底部主按钮
- 支持上一步 / 下一步 / 完成占位
- 保持「一屏一个任务」的课程体验原则

## 不负责

- 写入 LearningState
- 写入 User Data
- 触发 Growth
- 检查 Entitlement
- 调用真实 Speech
- 访问麦克风
- 真实课程完成 pipeline
- 真实学习推荐
- 真实支付
- 真实后端
- 复杂动画
- 徽章展示
- 补签
- 分享
- 会员页

## 模块接口

`js/lesson-session/lesson-session-shell.js` 挂载到 `window.LessonSessionShell`，提供以下能力：

- `createLessonSessionShellState({ lesson, runnerState })` —— 创建外壳状态
- `getLessonSessionStepViewModel({ lesson, runnerState })` —— 生成当前步骤视图模型
- `getLessonSessionProgress({ lesson, runnerState })` —— 返回 `{ totalSteps, progressPercent }`
- `renderLessonSessionShell(container, options)` —— 渲染外壳到容器
- `destroyLessonSessionShell()` —— 销毁外壳
- `mapStepTypeToShellContent(step)` —— 将 stepType 映射为展示内容

## ViewModel 结构

```js
{
  lessonId,
  lessonTitle,
  currentStepIndex,
  totalSteps,
  stepType,
  stepTitle,
  stepSubtitle,
  primaryText,
  secondaryText,
  helperText,
  actionLabel,
  canGoBack,
  isLastStep,
  progressPercent
}
```

## 七步 stepType 映射

| stepType | stepTitle | 主内容 | 辅助 | actionLabel |
|----------|-----------|--------|------|-------------|
| scene_intro | 进入场景 | 场景说明 | —— | 开始 |
| listening_input | 先听一句 | 目标英文句子 | 播放标准音占位 | 我听懂了 |
| key_breakdown | 重点表达 | 核心表达 | 中文意思 / 使用场景 | 继续 |
| imitation | 跟读模仿 | 目标英文句子 | 录音占位 | 我说完了 |
| substitution | 换一种说法 | 替换表达 | 静态展示 | 继续 |
| speaking_output | 自己说出来 | 中文/场景提示 | 开口输出占位 | 完成表达 |
| feedback_review | 本节复盘 | 完成占位反馈 | 不写入任何状态 | 完成 |

## 设计原则

- 简洁、大留白、圆角卡片
- 顶部细进度条
- 一屏一个任务
- 底部固定主按钮
- 风格贴近当前 App，不突兀
- 向 Falou / 多邻国结构学习，不一比一复制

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
- 不改 4 个 tab 结构（首页 / 练习 / 阅读 / 我的）
- 不重做首页
- 不重做「我的页面」
- 不写 localStorage / IndexedDB
- 不写 API key / 网络请求
- 不访问 microphone / MediaRecorder / AudioContext

## 验证

`scripts/verify-lesson-session-shell.mjs` 验证：

1. 文件存在性（lesson-session-shell.js / 文档 / app.js / styles.css）
2. 样例课程 `pre-a1-001` 可读取且包含 7 个步骤
3. 七步 stepType 顺序正确
4. Seven-Step Lesson Runner 可加载、可创建状态、可推进 1/7 → 7/7
5. `getLessonSessionProgress` 返回 totalSteps 7、progressPercent 在 0-100
6. `getLessonSessionStepViewModel` 生成完整 viewModel
7. 七个 stepType 映射正确
8. app.js 包含 lesson session 接入入口
9. styles.css 包含 lesson-session 样式
10. 无真实音频 / 图片 / 麦克风 / localStorage / 网络请求 / API key
11. 未修改既有系统（通过运行既有验证脚本确认）
