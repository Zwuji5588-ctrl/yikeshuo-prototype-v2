# Seven-Step Lesson Runner v1

本文档定义七步课程运行系统 v1 的目标、边界、运行模型、API、数据结构和验证方式。

七步课程运行系统是 App Framework Map 中的第 3 个一级大框架，负责按七步标准流程执行课程，管理步骤状态、进度和完成判断。

---

## 一、设计原则

1. **纯函数式**：所有导出函数为纯函数，不修改输入参数，不依赖外部状态。
2. **无副作用**：不依赖 DOM、localStorage、sessionStorage、console、network。
3. **不调用任何 Engine**：Runner 不调用 StageEngine / CourseEngine / AssessmentEngine / PracticeEngine / ReinforcementEngine / LearningState。
4. **模块模式**：使用 IIFE 同时支持 `module.exports`（Node）和 `window.SevenStepLessonRunner`（浏览器）。
5. **七步固定顺序**：步骤类型和顺序不可配置、不可跳过、不可重排。
6. **不负责 UI**：Runner 只产生 runState，不渲染任何界面。
7. **不负责语音**：Runner 不做录音、播放、TTS、ASR、评分。
8. **不负责持久化**：Runner 不写入 localStorage，不调用后端。

---

## 二、七步固定顺序

| # | stepType | 中文名 | 说明 |
|---|----------|--------|------|
| 1 | `scene_intro` | 场景导入 | 展示场景，引入学习目标 |
| 2 | `listening_input` | 听懂输入 | 播放/展示听力材料 |
| 3 | `key_breakdown` | 重点拆解 | 拆解核心表达和语法点 |
| 4 | `imitation` | 跟读模仿 | 跟读标准音频 |
| 5 | `substitution` | 替换表达 | 替换练习，灵活运用 |
| 6 | `speaking_output` | 开口输出 | 独立完成输出任务 |
| 7 | `feedback_review` | 反馈复盘 | 评测结果、弱点记录、复习建议 |

**说明：** 首页展示可简化为四步，但底层 Runner 必须按七步设计。

---

## 三、Run State 数据结构

```js
{
  lessonId: string | null,           // 当前课程 ID
  currentStepIndex: number,          // 当前步骤索引（0-6）
  currentStepType: string,           // 当前步骤类型（七步之一）
  completedStepTypes: string[],      // 已完成步骤类型数组（去重）
  status: "in_progress" | "completed" // 运行状态
}
```

**初始状态：**

```js
{
  lessonId: lesson.lessonId,
  currentStepIndex: 0,
  currentStepType: "scene_intro",
  completedStepTypes: [],
  status: "in_progress"
}
```

**完成状态：** 当 7 个步骤全部进入 `completedStepTypes` 时，`status` 自动变为 `"completed"`。

---

## 四、API 列表

### 常量

| 名称 | 类型 | 说明 |
|------|------|------|
| `LESSON_RUNNER_VERSION` | `"1.0.0"` | Runner 版本号 |
| `STEP_TYPES` | `string[]` | 七步 stepType 数组（顺序固定） |
| `TOTAL_STEPS` | `7` | 总步骤数 |

### 函数

#### `createLessonRunState(lesson)`

创建初始 runState。

- 入参：`lesson` 课程对象（需有 `lessonId`）
- 返回：初始 runState（不修改 lesson）

#### `getCurrentStep(lesson, runState)`

返回当前步骤对象。

- 入参：`lesson`, `runState`
- 返回：`lesson.steps[runState.currentStepIndex]`，越界或无效返回 `null`

#### `getStepByType(lesson, stepType)`

按 stepType 查找 step。

- 入参：`lesson`, `stepType`
- 返回：匹配的 step 对象，未找到返回 `null`

#### `getRunnerSnapshot(lesson, runState)`

返回课程运行快照，供 UI 或日志使用。

- 返回字段：

```js
{
  lessonId,
  title,
  currentStepIndex,
  currentStepType,
  totalSteps,           // 7
  completedCount,       // completedStepTypes.length
  progress,             // completedCount / totalSteps（0-1）
  isFirstStep,          // currentStepIndex === 0
  isLastStep,           // currentStepIndex === 6
  isComplete,           // completedCount >= 7 && status === "completed"
  nextStepType,         // 下一步 stepType，最后一步为 null
  previousStepType,     // 上一步 stepType，第一步为 null
  status
}
```

#### `goToNextStep(lesson, runState)`

前进到下一步。

- 行为：`currentStepIndex + 1`，同步更新 `currentStepType`
- 边界：最后一步不再前进（不越界）
- 返回：新的 runState（不修改原 runState）

#### `goToPreviousStep(lesson, runState)`

后退到上一步。

- 行为：`currentStepIndex - 1`，同步更新 `currentStepType`
- 边界：第一步不再后退（不越界）
- 返回：新的 runState

#### `goToStep(lesson, runState, stepType)`

跳转到指定 stepType。

- 行为：若 stepType 在七步中存在，更新 `currentStepIndex` 和 `currentStepType`
- 边界：未知 stepType 不抛错，runState 保持不变
- 返回：新的 runState

#### `completeCurrentStep(lesson, runState)`

完成当前步骤。

- 行为：将 `currentStepType` 加入 `completedStepTypes`（去重）
- 行为：若 7 步全部完成，`status` 变为 `"completed"`
- 返回：新的 runState

#### `completeStep(lesson, runState, stepType)`

完成指定 stepType。

- 行为：若 stepType 有效，加入 `completedStepTypes`（去重）
- 行为：若 7 步全部完成，`status` 变为 `"completed"`
- 边界：未知 stepType 不抛错，runState 保持不变
- 返回：新的 runState

#### `isLessonRunComplete(lesson, runState)`

判断课程是否全部完成。

- 返回：`boolean`（`completedStepTypes.length >= 7 && status === "completed"`）

#### `validateLessonForRunner(lesson)`

校验 lesson 是否符合 Runner 要求。

- 返回：`{ valid: boolean, errors: [{path, message}] }`
- 校验项：`lessonId`、`title`、`steps` 为数组、`steps` 长度为 7、每步 `stepType` 顺序匹配

---

## 五、Runner 负责与不负责

### Runner 负责

- 七步流程的初始化
- 当前步骤查询
- 前进 / 后退 / 跳转
- 步骤完成记录
- 课程完成判断
- 课程运行快照
- 课程结构校验

### Runner 不负责

- 课程内容定义（由 Course Content System 负责）
- 语音录音 / 播放 / TTS / ASR / 评分（由 Speech Capability System 负责）
- 评测弱点分析（由 AssessmentEngine 负责）
- 课程结果标准化（由 CourseEngine 负责）
- 复习调度（由 ReinforcementEngine 负责）
- 练习推荐（由 PracticeEngine 负责）
- 学习状态持久化（由 LearningState 负责）
- 阶段升级判断（由 StageEngine 负责）
- UI 渲染
- 会员权限判断

---

## 六、文件清单

| 文件 | 说明 |
|------|------|
| `js/runners/seven-step-lesson-runner.js` | Runner 主模块（IIFE，纯函数式） |
| `scripts/verify-seven-step-lesson-runner.mjs` | 自动验证脚本（33 项检查） |
| `docs/seven-step-lesson-runner-v1.md` | 本文档 |

---

## 七、依赖关系

- **依赖：** Course Content System（提供 lesson 数据）
- **不依赖：** 任何 Engine、任何 UI、任何语音服务、任何存储层

---

## 八、验证方式

运行以下命令验证 Runner：

```bash
node scripts/verify-seven-step-lesson-runner.mjs
```

预期输出：

```
All seven-step lesson runner checks passed
```

验证覆盖 33 项检查，包括：

- 模块加载与版本号
- STEP_TYPES 七步顺序
- createLessonRunState 初始化
- getCurrentStep / getStepByType
- getRunnerSnapshot 全字段
- goToNextStep / goToPreviousStep / goToStep
- completeCurrentStep / completeStep
- isLessonRunComplete
- validateLessonForRunner
- 不依赖 DOM / localStorage
- 不修改输入 runState（纯函数式）

---

## 九、边界与禁止事项

本任务 v1 严格遵守以下禁止事项：

1. 不修改 `app.js`
2. 不修改 `styles.css`
3. 不修改 `index.html`
4. 不修改任何学习引擎（StageEngine / CourseEngine / AssessmentEngine / PracticeEngine / ReinforcementEngine / LearningState）
5. 不修改 `course-content-v1.js`
6. 不修改 `course-content-schema.js`
7. 不修改 `mvp-learning-data.js`
8. 不接入 UI
9. 不做语音 / 录音 / TTS / ASR
10. 不调用任何 Engine
11. 不依赖 DOM / localStorage
12. 不持久化 runState

---

## 十、后续扩展方向

未来可在 Runner 之上扩展（不在 v1 范围内）：

- 自适应步骤：根据掌握情况跳过或加强某步
- 跳步逻辑：高级用户允许跳过已掌握步骤
- 多模态输入：图片 / 视频 / 卡片
- 实时反馈：在步骤内即时反馈
- 与 Speech Capability System 对接
- 与 Learning Decision System 对接，写入课程结果
- UI 接入层（独立于 Runner）
