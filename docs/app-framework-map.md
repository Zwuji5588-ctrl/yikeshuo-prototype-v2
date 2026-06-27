# 亦可说 App Framework Map v1

本文档建立 App 全局大框架地图，明确所有一级大系统、职责、边界、连接关系、当前状态和后续建设顺序。

当前开发策略已调整为：**先搭建 App 所有大框架，再逐个框架丰富细节。** 不继续在单个小细节中反复打磨，避免项目方向混乱。

---

## 一、总原则

1. 先搭大框架，再填细节。
2. 每个大框架先做到有明确职责、有数据结构方向、有接口边界、有 placeholder 规划、有验证方式。
3. 当前阶段不做大量内容填充。
4. 当前阶段不做复杂 UI 打磨。
5. 当前阶段不先做会员支付、分享、补签等细节功能。
6. 每完成一个大框架稳定点就 commit、push、打 tag。
7. 所有大框架搭完后，再进入细节丰富阶段。
8. 不为未来功能提前写死业务规则。
9. 不把所有模块都命名为 Engine，要按职责命名。
10. 框架文档用于指导后续开发，不是营销介绍文档。

---

## 二、命名规范

| 命名 | 含义 | 示例 |
|------|------|------|
| **System** | 一级大框架 | Course Content System |
| **Engine** | 决策、判断、规则模块 | StageEngine、PracticeEngine |
| **Runner** | 流程执行器 | Seven-Step Lesson Runner |
| **Provider** | 能力提供方 | MockSpeechProvider |
| **Adapter** | 第三方服务适配层 | XunfeiSpeechAdapter |
| **State / Store** | 状态与数据保存层 | LearningState |
| **Resource** | 静态内容与素材资源 | AudioResource |
| **Gate** | 权限判断入口 | FeatureGate |
| **Service** | 通用服务能力（避免滥用） | SyncService |

**注意：** 不要把所有东西都叫 Engine。Engine 只用于需要规则判断、推荐、评估、调度的模块。

---

## 三、App 一级大框架列表

| # | 框架名称 | Framework ID |
|---|----------|--------------|
| 1 | Learning Decision System / 学习决策系统 | `learning-decision` |
| 2 | Course Content System / 课程内容系统 | `course-content` |
| 3 | Seven-Step Lesson Runner / 七步课程运行系统 | `lesson-runner` |
| 4 | Speech Capability System / 语音能力系统 | `speech-capability` |
| 5 | User Data System / 用户数据系统 | `user-data` |
| 6 | Content Resource System / 内容资源系统 | `content-resource` |
| 7 | Growth & Motivation System / 成长激励系统 | `growth-motivation` |
| 8 | Entitlement & Monetization System / 权限与商业化系统 | `entitlement-monetization` |

---

## 四、框架模板

每个框架必须使用以下固定结构：

```
## Framework Name

* Framework ID:
* Purpose:
* Owns:
* Does Not Own:
* Current Status:
* Existing Files / Modules:
* MVP Boundary:
* Next Framework Task:
* Future Expansion:
* Depends On:
* Provides To:
```

Current Status 使用以下枚举值，不写主观百分比：

- Not started
- Planned
- MVP framework established
- MVP connected
- Needs production implementation
- Not production ready

---

## 1. Learning Decision System / 学习决策系统

* Framework ID: `learning-decision`
* Purpose: 根据课程结果和评测结果判断弱点、推荐复习、判断阶段升级，驱动学习闭环。
* Owns:
  * 阶段进度判断与升级条件
  * 弱点分类与持久化
  * 强化任务（rescue_pack）生成与调度
  * 轻复习（light_review）生成与调度
  * 练习页推荐队列排序
  * 到期复习重新推荐
  * 阶段完成结果与下一阶段占位
* Does Not Own:
  * 课程内容定义
  * 课程流程执行
  * 语音评分实现
  * 用户资料管理
  * 资源文件管理
  * 成长激励规则
  * 会员权限判断
* Current Status: MVP framework established. Not production ready.
* Existing Files / Modules:
  * `js/engines/stage-engine.js` — 阶段进度、升级条件、阶段完成结果
  * `js/engines/course-engine.js` — 课程结果标准化
  * `js/engines/assessment-engine.js` — 评测弱点分类
  * `js/engines/reinforcement-engine.js` — 强化任务生成与调度
  * `js/engines/practice-engine.js` — 练习推荐队列
  * `js/engines/learning-state.js` — 学习状态持久化
  * `js/data/mvp-learning-data.js` — MVP 课程与弱点数据
  * `scripts/verify-learning-engines.mjs` — 自动验证脚本
* MVP Boundary: 已完成课程学习 → 评测发现弱点 → 保存弱点 → 生成强化/轻复习 → 练习页推荐 → 完成后写入复习调度 → 到期后重新推荐 → 阶段完成后显示下一阶段占位。后续暂时不继续深挖小细节，除非其他大框架需要少量连接。
* Next Framework Task: 等待 Course Content System 和 Seven-Step Lesson Runner 建立后做少量连接适配。
* Future Expansion: 多阶段升级路径、自适应难度、遗忘曲线参数调优、A/B 推荐策略。
* Depends On: Course Content System（课程数据）、User Data System（状态持久化）
* Provides To: Seven-Step Lesson Runner（推荐入口）、Growth & Motivation System（学习结果）

**当前稳定 tag：** `learning-engines-stage-complete-ui-v1`

**当前已完成能力链路：**

```
课程学习
→ 评测发现弱点
→ 保存弱点
→ 生成强化 / 轻复习
→ 练习页推荐
→ 完成后写入复习调度
→ 到期后重新推荐
→ 阶段完成后显示下一阶段占位
```

---

## 2. Course Content System / 课程内容系统

* Framework ID: `course-content`
* Purpose: 定义课程数据标准，包括阶段、单元、课节结构、七步课程内容数据、评测规则、复习材料、练习关联。
* Owns:
  * 阶段课程结构（stage → unit → lesson）
  * 单元结构
  * 课节结构
  * 七步课程内容数据
  * 课程目标
  * 核心表达（target chunks）
  * 听力输入
  * 拆解内容
  * 跟读内容
  * 替换练习
  * 输出任务
  * 评测规则
  * 复习材料
  * 练习关联
* Does Not Own:
  * 页面渲染
  * 用户点击流程
  * 语音评分
  * 推荐逻辑
  * 会员权限
  * 成长激励
* Current Status: Planned. MVP data exists in `js/data/mvp-learning-data.js` but no formal schema or data layer.
* Existing Files / Modules:
  * `js/data/mvp-learning-data.js` — MVP 课程数据（临时）
  * `js/schema.js` — 已有部分 schema 定义
* MVP Boundary: 定义课程数据标准 schema，每节课至少包含以下字段：

  ```
  stageId
  unitId
  lessonId
  title
  goal
  scene
  targetChunks
  listeningInput
  breakdown
  imitation
  substitution
  speakingTask
  assessmentRules
  reviewMaterial
  practiceLinks
  ```

* Next Framework Task: 建立课程数据 schema v1，整理 Pre-A1 五课数据格式，为 Seven-Step Lesson Runner 提供数据基础。
* Future Expansion: 多阶段课程内容、社区课程、动态课程生成、课程编辑器。
* Depends On: Content Resource System（音频、素材）
* Provides To: Seven-Step Lesson Runner（课程数据）、Learning Decision System（课程结果）

**说明：** Course Content System 应该先于 Seven-Step Lesson Runner 搭建，因为 Runner 要基于课程内容数据运行。

---

## 3. Seven-Step Lesson Runner / 七步课程运行系统

* Framework ID: `lesson-runner`
* Purpose: 按七步标准流程执行课程，管理步骤状态、进度、评测触发、结果写入。
* Owns:
  * 当前课程步骤
  * 下一步 / 上一步
  * 步骤完成状态
  * 课程步骤进度
  * 何时触发评测
  * 何时调用 CourseEngine
  * 何时调用 AssessmentEngine
  * 何时写入 LearningState
  * 何时进入反馈复盘
* Does Not Own:
  * 定义课程内容本身
  * 语音服务实现
  * 长期复习调度
  * 会员权限判断
  * 成长激励规则
* Current Status: Planned. 首页展示简化为四步，但底层课程运行器必须按七步设计。
* Existing Files / Modules:
  * `js/lesson-flow.js` — 已有部分课程流程逻辑（临时）
* MVP Boundary: 建立七步课程运行器标准流程：

  **七步标准流程：**

  | 步骤 | 名称 | 说明 |
  |------|------|------|
  | 1 | 场景导入 | 展示场景，引入学习目标 |
  | 2 | 听懂输入 | 播放/展示听力材料 |
  | 3 | 重点拆解 | 拆解核心表达和语法点 |
  | 4 | 跟读模仿 | 跟读标准音频 |
  | 5 | 替换表达 | 替换练习，灵活运用 |
  | 6 | 开口输出 | 独立完成输出任务 |
  | 7 | 反馈复盘 | 评测结果、弱点记录、复习建议 |

  **说明：** 首页展示可以简化成四步。但底层课程运行器必须按七步设计。

* Next Framework Task: 建立 Seven-Step Lesson Runner v1，基于 Course Content System 数据执行七步流程。
* Future Expansion: 自适应步骤、跳步逻辑、多模态输入、实时反馈。
* Depends On: Course Content System（课程数据）、Speech Capability System（语音能力）
* Provides To: Learning Decision System（课程结果）、User Data System（学习记录）

---

## 4. Speech Capability System / 语音能力系统

* Framework ID: `speech-capability`
* Purpose: 提供录音、标准音播放、TTS、ASR、发音评测、音素级反馈、录音回放、语音评分适配能力。
* Owns:
  * 录音
  * 标准音播放
  * TTS（文字转语音）
  * ASR（语音转文字）
  * 发音评测
  * 音素级反馈
  * 录音回放
  * 语音评分适配器
* Does Not Own:
  * 课程流程逻辑
  * 推荐逻辑
  * 用户数据持久化
  * 成长激励
  * 会员权限规则
* Current Status: Not started. MVP 阶段只搭接口和 mock provider。
* Existing Files / Modules: 无
* MVP Boundary: 搭建接口和 MockSpeechProvider，不接真实科大讯飞，不把第三方 SDK 写死进业务代码。

  **建议未来结构：**

  ```
  SpeechEngine / SpeechService     — 语音能力入口
  SpeechAssessmentProvider         — 语音评测能力接口
  MockSpeechProvider               — Mock 实现
  XunfeiSpeechAdapter (placeholder) — 科大讯飞适配器占位
  ```

* Next Framework Task: 定义语音能力接口，实现 MockSpeechProvider。
* Future Expansion: 接入科大讯飞、多语言语音、实时音素反馈、语音质量检测。
* Depends On: Content Resource System（标准音频）
* Provides To: Seven-Step Lesson Runner（录音、播放、评分）、Learning Decision System（评测数据）

---

## 5. User Data System / 用户数据系统

* Framework ID: `user-data`
* Purpose: 管理用户资料、学习进度、课程记录、弱点记录、复习记录、打卡记录、会员状态、本地与云端同步。
* Owns:
  * 用户资料
  * 学习进度
  * 课程记录
  * 弱点记录
  * 复习记录
  * 打卡记录
  * 会员状态
  * 本地与云端同步
* Does Not Own:
  * 推荐逻辑
  * 课程内容定义
  * 语音评分
  * 成长激励规则
  * 权限规则
* Current Status: Planned. 当前 LearningState 处理本地状态持久化，但未形成完整用户数据层。
* Existing Files / Modules:
  * `js/engines/learning-state.js` — 学习状态持久化（当前属于 Learning Decision System，未来部分职责可能迁移至 User Data System）
  * `js/state.js` — 通用状态管理（临时）
  * `js/store.js` — 通用存储（临时）
* MVP Boundary: 先整理本地数据结构，未来可迁移到后端。当前不做复杂账号系统和后端。
* Next Framework Task: 整理本地数据结构，明确用户资料、学习进度、打卡记录的数据 schema。
* Future Expansion: 云端同步、多设备、账号系统、数据迁移、数据导出。
* Depends On: Learning Decision System（学习状态）
* Provides To: Growth & Motivation System（打卡、学习结果）、Entitlement & Monetization System（会员状态）

---

## 6. Content Resource System / 内容资源系统

* Framework ID: `content-resource`
* Purpose: 管理课程音频、鹦鹉插画、徽章资源、阅读文章、单词数据、图标资源、TTS 音频、场景图片等静态资源。
* Owns:
  * 课程音频
  * 鹦鹉插画
  * 徽章资源
  * 阅读文章
  * 单词数据
  * 图标资源
  * TTS 音频
  * 场景图片
* Does Not Own:
  * 课程流程
  * 推荐逻辑
  * 语音评分
  * 用户数据
  * 权限规则
* Current Status: Not started. 资源目前散落在项目中，未建立统一索引。
* Existing Files / Modules:
  * `data/` — 部分数据文件
  * `fonts/` — 字体资源
* MVP Boundary: 建立资源目录规范和资源索引 placeholder，不让资源散落在项目中。
* Next Framework Task: 建立资源目录规范，定义资源索引 schema。
* Future Expansion: CDN、资源版本管理、按需加载、资源编辑器。
* Depends On: 无（基础资源层）
* Provides To: Course Content System（课程音频）、Speech Capability System（标准音频）、Growth & Motivation System（徽章资源）

---

## 7. Growth & Motivation System / 成长激励系统

* Framework ID: `growth-motivation`
* Purpose: 读取学习结果，生成等级、经验值、徽章、连续打卡、阶段成就、学习报告、成长回放。
* Owns:
  * 连续打卡
  * 等级
  * 经验值
  * 徽章
  * 阶段成就
  * 学习报告
  * 成长回放
  * 补签
  * 每日目标
* Does Not Own:
  * 推荐逻辑
  * 课程内容
  * 语音评分
  * 会员权限
  * 支付
* Current Status: Not started.
* Existing Files / Modules: 无
* MVP Boundary: 暂不实现。徽章、补签、分享得会员不作为零散功能单独做。徽章和补签应归入本系统，分享得会员归入商业化系统。后续统一设计。
* Next Framework Task: 定义成长激励数据 schema 和接口边界。
* Future Expansion: 社交排行、学习报告分享、成就系统、个性化目标。
* Depends On: User Data System（学习记录、打卡）、Learning Decision System（阶段完成）
* Provides To: 无（面向用户展示层）

**注意：** 徽章、补签、分享得会员不要作为零散功能直接做。徽章和补签应归入成长激励系统。分享得会员应归入商业化系统。后续统一设计，不要现在单独做小按钮。

---

## 8. Entitlement & Monetization System / 权限与商业化系统

* Framework ID: `entitlement-monetization`
* Purpose: 控制免费/会员权限，管理发音评测次数、阅读等级限制、词库限制、会员页、支付入口、分享得会员、激活码、FeatureGate。
* Owns:
  * 免费 / 会员权限
  * 每日发音评测次数
  * 阅读等级限制
  * 词库限制
  * 会员页
  * 支付入口
  * 分享得会员
  * 激活码
  * FeatureGate
* Does Not Own:
  * 推荐逻辑
  * 课程内容
  * 语音评分实现
  * 成长激励规则
  * 用户数据存储
* Current Status: Not started.
* Existing Files / Modules: 无
* MVP Boundary: 只搭权限判断框架（FeatureGate）。不接真实支付，不写死复杂会员规则，不急着做商业化 UI。
* Next Framework Task: 定义 FeatureGate 接口和权限判断框架。
* Future Expansion: 多档会员、订阅制、应用内购买、促销活动、企业版。
* Depends On: User Data System（会员状态）
* Provides To: Seven-Step Lesson Runner（功能可用性）、Speech Capability System（评测次数）、Course Content System（课程解锁）

---

## 十三、Framework Data Flow

### 核心链路

```
Course Content System
→ Seven-Step Lesson Runner
→ Speech Capability System
→ Learning Decision System
→ User Data System
→ Growth & Motivation System
```

### 完整数据流

1. **Course Content System** 提供课程数据。
2. **Seven-Step Lesson Runner** 按七步执行课程。
3. **Speech Capability System** 提供录音、播放、评分能力。
4. **Learning Decision System** 根据课程结果和评测结果判断弱点、推荐复习、判断阶段升级。
5. **User Data System** 保存学习记录、弱点、复习、打卡和会员状态。
6. **Content Resource System** 提供音频、插画、徽章、文章、单词等资源。
7. **Growth & Motivation System** 读取学习结果，生成等级、徽章、连续打卡和学习报告。
8. **Entitlement & Monetization System** 控制功能是否可用，例如发音评测次数、阅读等级、会员功能。

### 补充说明

- **Content Resource System** 为课程、语音、阅读、徽章等提供资源。
- **Entitlement & Monetization System** 为课程、语音、阅读、词库等提供权限判断。

---

## 十四、后续建设顺序

| 顺序 | 框架 | 说明 |
|------|------|------|
| 1 | App Framework Map v1 | 本文档 |
| 2 | Course Content System v1 | 先定义课程内容格式 |
| 3 | Seven-Step Lesson Runner v1 | 基于课程内容数据运行 |
| 4 | Speech Capability Adapter v1 | 先搭接口和 mock provider |
| 5 | User Data System v1 | 整理本地数据结构 |
| 6 | Content Resource System v1 | 建立资源目录规范 |
| 7 | Growth & Motivation System v1 | 定义成长激励数据 schema |
| 8 | Entitlement & Monetization System v1 | 搭 FeatureGate 框架 |

**顺序原因：**

- 先定义课程内容格式，再做七步运行器。
- 先有课程和运行器，再接语音能力。
- 先稳住学习核心，再整理用户数据、资源、成长和商业化。

---

## 十五、当前禁止事项

当前阶段暂时不要做以下事项：

- 不继续深挖学习引擎小细节
- 不做自由对话
- 不做会员支付
- 不做分享得会员
- 不做复杂补签
- 不大改 UI
- 不大量新增课程内容
- 不接真实语音服务
- 不做后端
- 不做复杂账号系统
- 不为未来功能提前写死业务规则
- 不创建没有使用入口的大量空模块
- 不把徽章、补签、分享等零散功能单独开发

---

## 十六、验收标准

本任务验收标准：

- 只新增 `docs/app-framework-map.md`
- 不修改任何已有文档
- 不修改任何代码文件
- 不创建任何功能模块文件
- 文档包含 8 个一级大框架
- 每个框架都使用固定模板
- 文档明确命名规范
- 文档明确七步课程运行标准
- 文档明确框架之间的数据流
- 文档明确后续建设顺序
- 文档明确当前禁止事项
- `node scripts/verify-learning-engines.mjs` 仍然通过
- `git status` 只显示新增文档文件
