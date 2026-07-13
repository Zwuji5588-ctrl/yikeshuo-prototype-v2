# Profile Growth Summary v1

## 背景

当前 App 还没有真实用户。当前目标是补齐“我的”页成长摘要承载能力，让页面可以安全汇总首页学习状态、练习状态、阅读状态和后续成长体系的数据。

这一步不是重做我的页 UI，只增加一个轻量成长摘要框架。现有头像、会员入口、成长记录、成就徽章和设置入口保持不变。

## 负责范围

- 提供 memory / mock 成长摘要 state。
- 提供 today、weekly、streak、growthStats、badges、milestones 的统一结构。
- 提供 Home Learning State、Practice Module Framework、Reading Module Framework 的安全合并占位。
- 提供“我的”页成长摘要的最小渲染函数。
- 提供校验、更新、读取和重置能力。

## 不负责范围

- 不做会员 / 支付 / 分享 / 补签。
- 不接真实后端。
- 不接真实 User Data / Growth。
- 不写 localStorage / IndexedDB。
- 不改变首页、练习页、阅读页和课程页的功能。
- 不新增 tab，不把学习作为单独 tab。
- 不负责真实等级、真实奖励发放、真实徽章解锁和跨设备同步。

## 系统关系

### Home Learning State

读取当日学习分钟、完成课程数和 mock XP，映射到 today、weekly 与 growthStats。读取失败时保留默认值，不阻断“我的”页。

### Practice Module Framework

读取当日练习次数、练习分钟和 mock XP，更新 practiceCount 与“开口练习者”徽章占位。该关系仅用于摘要，不改变练习状态。

### Reading Module Framework

读取阅读分钟、文章数和阅读连续天数，更新 readingCount、总学习分钟、streak 与“阅读新芽”徽章占位。该关系仅用于摘要，不改变阅读状态。

### Growth Motivation System

当前不接真实 Growth Service。Profile Growth Summary 只预留 linkedSystems 和 mock XP 字段；后续由连接层将真实成长事件和奖励结果映射进来。

## State 结构

```js
{
  stateType: "profile_growth_summary",
  version: "1.0.0",
  userId: "mock-user",
  profile: {
    nickname: "张同学",
    levelTitle: "成长中的学习者",
    avatarStatus: "placeholder"
  },
  today: {
    learningMinutes: 0,
    completedLessons: 0,
    practiceCount: 0,
    readingCount: 0,
    mockXp: 0
  },
  streak: {
    currentDays: 0,
    bestDays: 0,
    status: "mock"
  },
  weekly: {
    learningDays: 0,
    totalMinutes: 0,
    completedLessons: 0,
    practiceCount: 0,
    readingCount: 0
  },
  growthStats: {
    totalLearningMinutes: 0,
    totalCompletedLessons: 0,
    totalPracticeCount: 0,
    totalReadingCount: 0,
    totalMockXp: 0
  },
  badges: [],
  milestones: [],
  linkedSystems: ["home", "practice", "reading", "growth"],
  source: "profile_growth_summary_v1",
  lastUpdatedAt: "ISO date"
}
```

## Mock 定义

### Weekly

weekly 汇总最近一周的学习天数、学习分钟、课程数、练习次数和阅读次数。v1 不计算真实自然周，只承接上游摘要。

### Streak

streak 包含当前连续天数、最佳连续天数和 mock 状态。后续由真实用户数据或成长系统提供权威值。

### Badges

默认提供“坚持一周”“连胜达人”“闯关新星”“阅读新芽”“开口练习者”“复盘达人”六个 mock 徽章。每个徽章包含 id、title、description、status、progress、target、linkedSystem 和 source。

### Milestones

默认提供第一节课、第一次强化和第一篇阅读三个里程碑占位。v1 只保存进度，不触发奖励。

## 后续扩展点

1. 由 App System Integration Contracts 注入真实系统快照。
2. 由 User Data System 提供跨会话、跨设备数据。
3. 由 Growth Motivation System 提供 XP、等级、徽章和里程碑结果。
4. 由真实周统计服务替换 weekly mock 汇总。
5. 在保持当前 API 的前提下替换 memory store。

