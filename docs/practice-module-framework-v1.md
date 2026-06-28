# Practice Module Framework v1

## 任务目标

在 Home Learning State v1 的基础上，建立练习页模块框架。

这一步不是重做练习页视觉，不是新增复杂练习玩法，而是把当前练习页已有模块整理成清晰、可验证、可扩展的 Practice Module Framework，为后续真实练习记录、弱点推荐、错题本、复习系统、词库系统接入打基础。

## 本任务负责

- 建立练习模块注册表
- 建立练习模块状态模型
- 建立练习模块分类
- 识别当前实际存在的练习模块
- 保留产品目标中的练习功能
- 处理"代码现状 vs 产品目标"的差异
- 建立 AI / 弱点推荐占位
- 建立练习记录 mock model
- 建立练习模块与复习 / 词库 / 错题的后续联动点
- 为后续真实练习逻辑、错题本、复习系统、词库系统接入打基础

## 本任务不负责

- 真实练习题库
- 真实语音评分
- 真实 ASR / TTS
- 真实麦克风录音
- 真实用户数据写入
- 真实 Growth 发放
- 真实 Entitlement 限制
- 真实会员判断
- 真实后端
- 真实支付
- 练习页视觉大改
- 新增复杂游戏玩法
- 删除现有练习模块
- 重排练习页入口
- 阅读页开发
- 我的页开发
- 设置页开发

## 当前开发原则

当前 App 还没有真实用户。
当前任务不是为了上线前用户体验优化，而是为了完整 App 功能结构按顺序推进。
练习页是课程学习之后的巩固入口，必须先具备统一模块框架，后续弱点推荐、错题、复习、词库才能有统一入口。

## 功能统计原则

本 Framework 用于规划练习页模块结构。
如果 Framework 与当前代码中的实际页面功能、模块入口、文案或组件不一致，以当前代码实际存在的功能为准。
后续每次补充 Framework 时，应先扫描现有代码中的练习页入口、模块名称和已实现占位，再决定功能是：

- 已存在，需要完善
- 已存在占位，需要接入真实逻辑
- 未存在，需要新增
- 已过时，需要删除或合并

## 代码现状与产品目标差异处理原则

1. 当前代码扫描用于判断"现有功能状态"。
2. 产品目标用于定义"最终上架前应完成的功能范围"。
3. 如果产品目标中有功能，但当前代码没有同名模块，不能直接删除。
4. 这类功能应标记为：
   - 当前未发现同名模块
   - 可能由现有近似模块承载
   - 后续需要确认命名、入口与功能归属
   - 若确认未覆盖，则作为待新增或待完善功能进入后续任务
5. 当前代码实际存在的功能不能遗漏。
6. 当前代码不存在的目标功能也不能因为"以代码为准"而被误删。

## 代码现状 vs 产品目标对照表（练习 Practice）

| 模块 | 当前代码状态 | 可能对应 | 处理方式 |
|------|------|------|------|
| 词根速记 | 已存在 | - | 保留为练习页功能，后续完善内容、交互、记录与复习联动 |
| 口语闯关 | 未发现同名模块 | 表达闯关 / 情境急说 | 后续确认是否由现有模块承载；如果没有完整覆盖，则作为 Practice Module Framework v1 的待完善功能 |
| 单词记忆 | 未发现同名模块 | 单词训练 | 后续确认是否由单词训练承载；如果没有完整覆盖，则作为 Practice Module Framework v1 的待完善功能 |
| 表达闯关 | 已存在 | - | 保留，后续确认是否作为口语闯关的一部分 |
| 单词训练 | 已存在 | - | 保留，后续确认是否作为单词记忆的一部分 |

## 现有代码功能扫描摘要（练习页 Practice）

### 核心训练（已存在）

- **音标专项**（phonetics，data-target="phonetics"）：针对性强化发音
- **单词训练**（word-training，data-target="vocab"）：巩固核心词汇
- **听力训练**（listening-training，data-target="listening-daily"）：提升听力理解
- **语法训练**（grammar-training，data-target="grammar-training"）：系统性强化语法
- **错题本**（error-book，data-target="errorbook"）：错题记录入口

### 趣味训练（已存在）

- **每日挑战**（daily-challenge，data-target="daily-challenge"）：完成 1 句机场问路
- **单词消消乐**（word-match，data-target="word-match"）：用今天的核心词
- **表达闯关**（expression-challenge，data-target="expression-pass"）：用英语表达各种情绪
- **词根速记**（root-memory，data-target="root-learn"）：看一眼就忘不掉
- **情境急说**（quick-situation-speaking，data-target="situation-speak"）：突发场景 10秒开口
- **口音挑战**（accent-challenge，data-target="accent-challenge"）：模仿英美澳三种口音

### 今日推荐强化

- 练习页顶部已有"今日推荐强化"卡片（ai-buddy-card）
- 由 PracticeEngine.getRecommendations(learningState) 驱动
- 本 Framework 不重做该卡片，只建立统一推荐占位模型

### 产品目标但未发现同名代码模块

- **口语闯关**（speaking-checkpoint）：可能由"表达闯关 / 情境急说"承载
- **单词记忆**（word-memory）：可能由"单词训练"承载
- **AI 推荐 / 弱点推荐**（ai-weakness-recommendation）：当前只做 mock recommendation placeholder

## Practice Module Framework 数据要求

### 挂载

浏览器全局变量方式，挂载到 `window.PracticeModuleFramework`。

### 导出能力

- `getDefaultPracticeModules()`
- `createPracticeModuleFrameworkState(initialData)`
- `createPracticeModuleRegistry(modules)`
- `getPracticeModuleById(registry, moduleId)`
- `getPracticeModulesByCategory(registry, category)`
- `getPracticeModuleSummary(state)`
- `getRecommendedPracticeModules(state, context)`
- `createPracticeRecommendationPlaceholder(context)`
- `createPracticeActivityRecord(input)`
- `applyPracticeActivityToState({ state, activityRecord })`
- `getPracticeWeaknessPlaceholder(state)`
- `getPracticeReviewLinks(state)`
- `validatePracticeModule(module)`
- `validatePracticeModuleRegistry(registry)`
- `validatePracticeFrameworkState(state)`
- `renderPracticeModuleFramework(container, state)`
- `updatePracticeModuleFrameworkState(partial)`
- `getCurrentPracticeModuleFrameworkState()`
- `resetPracticeModuleFrameworkState()`

### State 结构

```json
{
  "stateType": "practice_module_framework",
  "version": "1.0.0",
  "userId": "mock-user",
  "modules": [],
  "registry": {},
  "today": {
    "completedPracticeCount": 0,
    "practiceMinutes": 0,
    "mockXp": 0,
    "weaknessFocusCount": 0
  },
  "recommendation": {
    "status": "placeholder",
    "source": "mock_weakness_recommendation",
    "title": "今日推荐练习",
    "reason": "根据课程表现，建议先练习发音和听力。",
    "moduleIds": []
  },
  "recentActivities": [],
  "weaknessPlaceholder": {
    "status": "mock",
    "focusAreas": []
  },
  "reviewLinks": {
    "vocabulary": "placeholder",
    "mistakes": "placeholder",
    "reviewQueue": "placeholder"
  },
  "lastUpdatedAt": ""
}
```

### Module Registry 结构

每个 module 包含：

```json
{
  "id": "phonetics",
  "title": "音标专项",
  "codeStatus": "exists",
  "productStatus": "exists",
  "category": "pronunciation",
  "priority": "P0",
  "route": "phonetics",
  "targetPage": "phonetics",
  "description": "针对性强化发音",
  "currentCapability": "可进入音标专项页面",
  "futureCapability": "真实发音评分、音素级反馈",
  "dependsOn": ["speech-capability"],
  "linkedSystems": ["speech", "review", "vocabulary"],
  "isExistingInCode": true,
  "isProductTarget": true,
  "isPlaceholder": false,
  "source": "practice_module_framework_v1"
}
```

### 默认模块清单（14 个）

实际代码已有模块（11 个）：

1. `phonetics` - 音标专项（pronunciation）
2. `word-training` - 单词训练（vocabulary）
3. `listening-training` - 听力训练（listening）
4. `grammar-training` - 语法训练（grammar）
5. `error-book` - 错题本（review）
6. `daily-challenge` - 每日挑战（challenge）
7. `word-match` - 单词消消乐（game）
8. `expression-challenge` - 表达闯关（speaking）
9. `root-memory` - 词根速记（vocabulary）
10. `quick-situation-speaking` - 情境急说（speaking）
11. `accent-challenge` - 口音挑战（pronunciation）

产品目标但未发现同名代码模块（3 个）：

12. `speaking-checkpoint` - 口语闯关（speaking）- codeStatus: no_same_name_module_found
13. `word-memory` - 单词记忆（vocabulary）- codeStatus: no_same_name_module_found
14. `ai-weakness-recommendation` - AI 推荐 / 弱点推荐（recommendation）- codeStatus: placeholder

### 分类（category）

- `pronunciation` - 发音
- `speaking` - 口语
- `vocabulary` - 词汇
- `listening` - 听力
- `grammar` - 语法
- `review` - 复习
- `challenge` - 挑战
- `game` - 游戏
- `recommendation` - 推荐

## 首页 / 课程联动边界

本次 Practice Framework 可以读取 HomeLearningState 的 mock summary 作为推荐上下文，但不要强依赖。

允许读取的 context 字段：

- `context.currentLessonId`
- `context.averageSpeechScore`
- `context.recentCompletedLessons`
- `context.weaknessHints`

不允许：

- 修改 HomeLearningState 源文件
- 写入真实 User Data
- 写入真实 Growth
- 真实触发复习队列
- 真实发放徽章

## 练习页 UI 接入

只做轻量接入，不重做练习页。

在练习页顶部插入一个轻量 framework 摘要区域，展示：

- 今日推荐练习
- 推荐原因
- 今日练习状态
- 模块数量
- 弱点占位
- 复习联动占位

### CSS 类名

- `practice-framework`
- `practice-framework__summary`
- `practice-framework__card`
- `practice-framework__title`
- `practice-framework__hint`
- `practice-framework__modules`
- `practice-framework__module`
- `practice-framework__badge`
- `practice-framework__meta`
- `practice-framework__recommendation`
- `practice-framework__links`

### 视觉要求

- 保持当前 App 风格
- 不新增图片
- 不新增音频
- 不新增字体
- 不写外部资源链接
- 不做复杂动画

## index.html 加载顺序

`js/practice/practice-module-framework.js` 在 `js/home/home-learning-state.js` 之后、`app.js` 之前加载。

## 事件命名

本任务不强制新增事件。能不用事件就不用事件。

如果需要事件，使用 `yikeshuo` 命名空间：

- `yikeshuo:practice-module-selected`
- `yikeshuo:practice-activity-recorded`
- `yikeshuo:practice-framework-updated`

不要使用：

- `yikeshow`
- `yikeshow:practice`
- `yikeshow:lesson-completion`
- `yikeshow:lesson-completed`

## 约束

- 不写 localStorage
- 不写 IndexedDB
- 不接真实后端
- 不接真实用户系统
- 不接真实语音
- 不访问麦克风
- 不调用 MediaRecorder
- 不调用 AudioContext
- 不调用真实 ASR / TTS / 发音评分
- 不判断 Entitlement
- 不做会员限制
- 不做支付
- 不发真实徽章
- 不做补签
- 不做分享
- 不改 Course Content System 源文件
- 不改 Seven-Step Lesson Runner 源文件
- 不改 Speech Capability System 源文件
- 不改 User Data System 源文件
- 不改 Content Resource System 源文件
- 不改 Growth Motivation System 源文件
- 不改 Entitlement Monetization System 源文件
- 不改 App Runtime Bootstrap 源文件
- 不改 App System Integration Contracts 源文件
- 不改学习引擎源文件
- 不改 mvp-learning-data.js

## 修改文件

- `index.html`：新增 `js/practice/practice-module-framework.js` script 标签，放在 `home-learning-state.js` 之后、`app.js` 之前
- `app.js`：在练习页 `pageHooks.practice.onEnter` 接入 PracticeModuleFramework 渲染
- `styles.css`：新增 `practice-framework` 相关样式

## 不修改文件

- `js/home/home-learning-state.js`
- `js/lesson-session/lesson-session-shell.js`
- 课程页相关逻辑
- 任何系统源文件
- 学习引擎
- mvp-learning-data.js

## 后续联动点

### 词根速记联动

- 后续需要接入词库、复习和练习记录
- 与 Vocabulary / Mistake / Review Framework v1 联动

### 错题本联动

- 后续真实错题写入
- 复习队列联动
- 弱点推荐来源

### AI 推荐 / 弱点推荐联动

- 当前只做 mock recommendation placeholder
- 后续接 Learning Decision / Weakness
