# 亦可说 App System Integration Contracts v1

## 目标

App System Integration Contracts v1 定义八大系统之间的数据流、输入输出 contract、调用边界、功能 gate 和 placeholder 编排方式。本版本只建立连接规范，不把系统接入 `app.js`，也不真实运行课程、语音、支付或数据同步。

## 八大系统

1. Learning Decision System
2. Course Content System
3. Seven-Step Lesson Runner
4. Speech Capability System
5. User Data System
6. Content Resource System
7. Growth & Motivation System
8. Entitlement & Monetization System

## 核心数据流

```text
Course Content System
-> Seven-Step Lesson Runner
-> Speech Capability System
-> Learning Decision System
-> User Data System
-> Growth & Motivation System
```

Content Resource System 为课程、音频、鹦鹉、徽章、阅读和图标提供资源索引。它只返回资源引用，不生成真实资源，也不判断课程结果。

Entitlement & Monetization System 是功能 gate。它只回答某个用户是否允许使用某项功能，不执行课程、语音、阅读或支付业务。

## 本系统负责

- 八大系统连接关系文档
- 系统输入输出 contract 与调用边界
- learning flow contract
- speech result contract
- course completion contract
- entitlement gate contract
- user data write contract
- growth event bridge contract
- resource lookup contract
- AppFlowOrchestratorPlaceholder
- LearningFlowAdapterPlaceholder
- EntitlementGatePlaceholder
- GrowthEventBridgePlaceholder
- integration verification script

## 本系统不负责

- UI 渲染、首页和“我的”页面
- 真实课程执行
- 真实语音服务和语音评分算法
- 真实支付、会员商业逻辑和后端
- 真实数据保存或同步
- 学习推荐算法
- 成长激励规则和真实奖励
- 真实资源文件加载或生成

## 系统调用边界

- Course Content System 只提供课程内容，不判断学习结果。
- Seven-Step Lesson Runner 只管理七步流程，不保存长期学习数据。
- Speech Capability System 只提供语音能力接口，不判断课程是否完成。
- Learning Decision System 负责学习结果、弱点和推荐，不负责 UI。
- User Data System 负责保存用户数据结构，不负责奖励规则。
- Growth & Motivation System 负责 XP、streak、badge 和 achievement，不负责支付。
- Entitlement & Monetization System 负责功能 gate，不负责 UI 和真实支付。
- Content Resource System 负责资源索引，不负责真实资源生成。

连接层不调用这些系统。它只定义未来调用所需的数据形状和顺序。

## Contract 结构

```js
{
  contractId,
  fromSystem,
  toSystem,
  flowType,
  direction,
  status,
  inputShape,
  outputShape,
  allowedData,
  forbiddenData,
  notes
}
```

v1 包含以下连接：

- `course_content_to_lesson_runner`
- `lesson_runner_to_speech_capability`
- `speech_capability_to_learning_decision`
- `learning_decision_to_user_data`
- `user_data_to_growth_motivation`
- `entitlement_to_feature_gate`
- `content_resource_to_course_content`
- `content_resource_to_growth_motivation`
- `growth_motivation_to_user_data`
- `entitlement_to_user_data`

Contract 的 `status: "placeholder"` 表示连接尚未执行真实调用。

## Integration Event

```js
{
  eventId,
  flowType,
  sourceSystem,
  targetSystem,
  sourceId,
  payload,
  metadata,
  createdAt
}
```

LearningFlowAdapterPlaceholder 只把课程与评测结果转换为该结构。它不调用 CourseEngine、AssessmentEngine、Speech Capability、User Data 或 Growth。

## Flow Plan

```js
{
  planId,
  flowType,
  userId,
  steps,
  status: "placeholder",
  metadata,
  createdAt
}
```

AppFlowOrchestratorPlaceholder 可描述 lesson start、speech assessment、lesson/review/check-in/stage completion 的未来调用顺序。每个 step 只包含 `systemId`、`action`、输入和预期输出，不运行任何业务模块。

## Entitlement Gate

EntitlementGatePlaceholder 负责建立 gate request/result 数据结构和 feature 到系统的映射：

- pronunciation assessment / speaking practice -> Speech Capability
- graded reading -> Course Content
- vocabulary bank -> User Data
- growth replay / badge collection -> Growth & Motivation
- offline resources -> Content Resource

Allowed/blocked result 都是占位结果，不拦截真实功能，也不调用 EntitlementService 或支付模块。

## Growth Event Bridge

GrowthEventBridgePlaceholder 将 lesson、review、check-in、stage 和 pronunciation integration event 转为 Growth 可消费的占位 payload。它不调用 GrowthService、不发放 XP、不解锁徽章，也不写 User Data。

桥接结果默认 `xpDelta: 0`，并标记 `rewardResolution: "pending_growth_rules"`。未来由 Growth & Motivation System 的规则解析奖励，连接层不复制奖励规则。

## 未来接入方式

1. UI 或应用入口先创建 flow plan。
2. 应用层按 plan 调用具体系统 adapter。
3. 每一步只交换 contract 允许的数据。
4. Entitlement gate 在功能入口执行，但不负责页面呈现。
5. User Data 持久化成功后，再由 Growth bridge 生成成长事件输入。
6. 真实系统接入时逐条把 contract 状态从 placeholder 升级，并保留独立验证。

本版本不执行以上接入步骤，只提供稳定的接口和验证基础。
