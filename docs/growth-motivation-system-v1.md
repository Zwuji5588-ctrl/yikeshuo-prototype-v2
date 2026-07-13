# 亦可说 Growth & Motivation System v1

## 目标

Growth & Motivation System v1 为后续成长激励能力提供统一、可替换的数据与服务边界。本版本只建立框架，不接入页面，不改变学习流程，也不执行真实权益发放。

系统当前负责：

- 成长事件结构
- XP 经验值规则占位
- level 等级规则占位
- streak 连续打卡规则占位
- badge 徽章规则占位
- achievement 成就规则占位
- stage complete 成长奖励占位
- pronunciation improvement 成长奖励占位
- growth summary 成长摘要结构
- 纯内存 MockGrowthStore
- 统一 GrowthService
- 未来连接 User Data System 和 Content Resource System 的接口边界

## 边界

系统不负责：

- UI 渲染和“我的”页面布局
- 真实徽章图片与徽章展示
- 补签、分享、会员权益和支付
- 课程推荐、弱点判断和复习调度
- 语音评分
- 真实后端、账户系统与数据同步

本版本不接入 `app.js`，不修改现有页面，不显示徽章，不实现补签或分享，不发放会员权益。

## 文件结构

| 文件 | 职责 |
| --- | --- |
| `js/growth/growth-schema.js` | 常量、默认 GrowthState 和结构验证 |
| `js/growth/growth-rules-v1.js` | XP、等级、徽章和成就的轻量规则定义 |
| `js/growth/mock-growth-store.js` | 基于内存 Map 的异步 Mock Store |
| `js/growth/growth-service.js` | 将外部结果转换为成长事件和状态更新 |
| `scripts/verify-growth-motivation-system.mjs` | Growth 框架及现有系统回归验证 |

## 核心结构

默认 GrowthState：

```js
{
  version: "1.0.0",
  userId,
  totalXp: 0,
  level: {
    tier: "seed",
    levelNumber: 1,
    currentXp: 0,
    nextLevelXp: 100,
    updatedAt
  },
  streak: {
    currentStreak: 0,
    longestStreak: 0,
    lastCheckInDate: null,
    updatedAt
  },
  unlockedBadgeIds: [],
  achievementProgress: [],
  growthEvents: [],
  updatedAt
}
```

成长事件：

```js
{
  eventId,
  userId,
  type,
  source,
  sourceId,
  xpDelta,
  rewards,
  metadata,
  createdAt
}
```

验证函数统一返回：

```js
{
  valid: boolean,
  errors: [{ path, message }]
}
```

## v1 规则

XP 规则：

- 完成课程：20 XP
- 完成复习：8 XP
- 完成打卡：5 XP
- 完成阶段：50 XP
- 发音进步：10 XP

等级阈值：

- Level 1 / seed：0 XP
- Level 2 / sprout：100 XP
- Level 3 / leaf：250 XP
- Level 4 / branch：500 XP
- Level 5 / fluent：900 XP

徽章和成就仅提供定义、查询与显式更新接口。v1 不扫描学习数据自动判断是否解锁，避免 Growth System 越界承担课程、弱点或复习业务判断。

## GrowthService

GrowthService 接收其他系统已经产生的结果，仅做成长记录转换：

- `recordLessonCompleted`：记录课程完成事件与 XP，不调用 CourseEngine
- `recordReviewCompleted`：记录复习完成事件与 XP，不调用 ReinforcementEngine
- `recordCheckInCompleted`：更新 streak 并记录 XP，不实现补签
- `recordStageCompleted`：记录阶段完成事件与 XP，不修改 StageEngine
- `recordPronunciationImproved`：记录发音进步事件与 XP，不调用 Speech Capability System
- `awardXp`：记录明确的直接 XP 奖励
- `unlockBadge`：显式写入徽章 ID
- `updateAchievement`：显式更新成就进度

XP 变化跨越等级阈值时，Service 会同步 GrowthState 的 level，并追加 `level_changed` 事件。这只是 Growth 内部的规则转换，不改变课程或阶段系统。

## 未来接入方式

### User Data System

未来可增加适配层，把 GrowthState 和成长事件映射到 User Data System 的用户记录中。GrowthService 不直接依赖 UserDataService，两个系统可以独立验证和替换 Store。

### Content Resource System

徽章定义中的 `badgeId` 未来可映射到 Content Resource System 的 `badge_image` 资源。Growth System 只保存徽章 ID 和解锁状态，不持有图片文件，也不负责展示。

### UI

页面未来只读取 `getGrowthSummary(userId)` 的稳定摘要，不直接操作 Store。当前版本不接 UI。

## 当前限制

- 仅使用内存数据，刷新后不保留
- 不做复杂等级曲线和动态 XP 算法
- 不做自动徽章与成就判定器
- 不处理重复事件幂等、时区和跨日连续性
- 不实现补签、分享、会员权益或支付
- 不接真实后端或账号系统

这些限制是 v1 的明确边界，后续应通过适配器和独立版本规则逐步扩展，而不是侵入现有学习引擎。
