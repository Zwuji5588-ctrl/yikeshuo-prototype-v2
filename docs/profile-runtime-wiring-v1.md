# Profile Runtime Wiring v1

## 1. 定位

这是 Home / Practice / Reading / Vocabulary / Lesson Runtime Wiring 之后的我的页面 runtime wiring。

它负责把下面这些 runtime wiring 汇总成我的页面 ViewModel：

- `window.HomeRuntimeWiring`
- `window.PracticeRuntimeWiring`
- `window.ReadingRuntimeWiring`
- `window.VocabularyRuntimeWiring`
- `window.LessonRuntimeWiring`

可以兼容读取 `window.ProfileGrowthSummary` 和 `window.UserDataBinding`，但不要求它们必须存在。

## 2. 范围声明

- 这不是 Content Expansion v1。
- 这不是内容审批。
- 这不是内容优化。
- 这不生成新内容。
- 这不新增课程。
- 这不新增单词。
- 这不新增阅读。
- 这不改 UI。
- 这不直接改 DOM。
- 这不实现会员功能。
- 这不实现分享功能。
- 这不实现补签功能。
- 这不实现设置页。
- 这不接真实后端 / 真实 API / 真实 AI。
- 这不自动 approve。

## 3. 当前内容状态

当前仍 requiresUserReview=true。
当前仍 approvedForExpansion=false。
当前仍 contentExpansionEnabled=false。
当前仍 bulkGenerationEnabled=false。
canEnterContentExpansion=false。

本 wiring 层不改变上述任何状态，不生成 approve 函数，不把 `approvedForExpansion` 改成 `true`，不进入 Content Expansion v1。

## 4. 数据来源

ProfileRuntimeWiring 优先读取并汇总：

- `window.HomeRuntimeWiring`（进度快照、streakDays）
- `window.PracticeRuntimeWiring`（练习统计）
- `window.ReadingRuntimeWiring`（阅读统计）
- `window.VocabularyRuntimeWiring`（词汇统计、复习词汇数）
- `window.LessonRuntimeWiring`（课程统计、完成数、预计时长）

可以兼容读取：

- `window.ProfileGrowthSummary`
- `window.UserDataBinding`

如果某个 runtime wiring 不存在，安全降级：

- 不抛出页面级错误
- 对应区域返回 fallback 或空结构
- `runtimeAvailable=false` 或 `partialRuntimeAvailable=true`
- `fallbackUsed=true`
- `validateProfileRuntimeWiring` 返回缺失原因

不使用 `fetch` / `XMLHttpRequest` / `WebSocket` / 真实 API / 动态远程加载。

## 5. 我的页面 ViewModel

`mapProfileRuntimeToViewModel()` 至少返回：

```js
{
  pageName: "profile",
  runtimeAvailable,
  partialRuntimeAvailable,
  fallbackUsed,
  profileHeader,
  membershipCard,
  streakSummary,
  weeklyLearningStats,
  growthSummary,
  badgeSummary,
  achievementBadgeCards,
  learningServiceEntries,
  vocabularyReviewEntry,
  settingsEntry,
  shareEntry,
  makeupCheckinEntry,
  approvalState
}
```

本 wiring 层为我的页面提供 profileHeader / membershipCard / streakSummary / growthSummary / badgeSummary / learningServiceEntries 的 ViewModel。

### profileHeader
```js
{ displayName, subtitle, avatarType, level, source }
```

### membershipCard
```js
{ planName, status, title, subtitle, actionLabel, enabled, source }
```
注意：membershipCard 只是 ViewModel，不实现会员购买，不实现支付，不改会员逻辑。

### streakSummary
```js
{ streakDays, todayCompleted, source }
```

### weeklyLearningStats
```js
{ totalMinutes, lessonCount, practiceCount, readingCount, vocabularyReviewCount, source }
```

### growthSummary
```js
{ completedLessons, totalLessons, totalPractice, totalReading, totalVocabulary, reviewVocabularyCount, source }
```

### badgeSummary
```js
{ totalBadges, unlockedBadges, lockedBadges, source }
```

### achievementBadgeCards
至少包含 3 个安全 badge view model：坚持学习、开口练习、阅读探索。这些 badge 只根据已有 runtime stats 生成状态，不得新增真实内容，不得新增业务功能。

### learningServiceEntries
至少包含：vocabularyReviewEntry、shareEntry、makeupCheckinEntry、settingsEntry。这些 entry 只允许是入口 ViewModel，不实现点击功能，不实现分享，不实现补签，不实现设置页。

## 6. fallback

`getProfileFallbackData()` 用于 runtime wiring 缺失时防止我的页面空白。

要求：

- fallback 数据必须是空结构或最小安全结构。
- fallback 不得生成新课程。
- fallback 不得生成新单词。
- fallback 不得生成新阅读。
- fallback 不得生成新练习。
- fallback 不得伪造会员状态。
- fallback 不得伪造已解锁徽章。
- fallback 不得伪造 approved 状态。
- fallback approvalState 仍为：
    - `requiresUserReview=true`
    - `approvedForExpansion=false`
    - `canEnterContentExpansion=false`

fallback 只防止我的页面空白，不伪造内容、不伪造会员、不伪造徽章。

## 7. UI 与 DOM

本任务只准备我的页面 view model 和 runtime wiring。

- 不直接改 DOM。
- 不改 HTML 结构。
- 不改 CSS。
- 不改布局 / 颜色 / 我的页面卡片样式 / Tab。
- 不新增按钮。
- 不移动设置入口。
- 不移动会员入口。
- 不移动分享入口。
- 不移动补签入口。

后续如果要真正渲染我的页面，需要单独做 Profile UI Data Integration v1。

## 8. 挂载与导出

- 挂载：`window.ProfileRuntimeWiring`
- 同时支持 `module.exports`

## 9. API 列表

| API | 说明 |
| --- | --- |
| `getProfileRuntimeWiringState()` | 返回 wiring 层运行时状态，`runtimeName=profile_runtime_wiring_v1` |
| `getRuntimeProfileData()` | 读取汇总的 profile runtime 数据 |
| `getProfileHeaderData()` | 返回 profileHeader ViewModel |
| `getMembershipCardData()` | 返回 membershipCard ViewModel（不实现会员逻辑） |
| `getStreakSummary()` | 返回连续学习摘要 |
| `getWeeklyLearningStats()` | 返回本周学习统计 |
| `getGrowthSummary()` | 返回成长摘要 |
| `getBadgeSummary()` | 返回徽章摘要 |
| `getAchievementBadgeCards()` | 返回成就徽章卡片列表（至少 3 个） |
| `getLearningServiceEntries()` | 返回学习服务入口列表 |
| `getVocabularyReviewEntry()` | 返回单词复习入口 ViewModel |
| `getSettingsEntry()` | 返回设置入口 ViewModel |
| `getShareEntry()` | 返回分享入口 ViewModel（不实现分享） |
| `getMakeupCheckinEntry()` | 返回补签入口 ViewModel（不实现补签） |
| `getProfileApprovalState()` | 返回或汇总透传 approval state |
| `getProfileFallbackData()` | 返回 fallback 我的页面数据 |
| `mapProfileRuntimeToViewModel()` | 返回我的页面 ViewModel |
| `validateProfileRuntimeWiring()` | 返回 `{ passed, errors }` |
| `resetProfileRuntimeWiring()` | 返回运行时状态 |

## 10. 验证范围

验证脚本：`scripts/verify-profile-runtime-wiring.mjs`

至少覆盖：

1. 文件存在性（docs / js / scripts 三份文件）。
2. `profile-runtime-wiring.js` 语法通过。
3. 文档关键词（定位、非范围、状态门禁、fallback、5 个 runtime wiring 名称）。
4. `window.ProfileRuntimeWiring` 挂载与 `module.exports` 支持。
5. 20 个 API 存在。
6. `getProfileRuntimeWiringState` 返回 `runtimeName=profile_runtime_wiring_v1`。
7. `mapProfileRuntimeToViewModel` 返回 `pageName=profile`。
8. profileHeader / membershipCard / streakSummary / weeklyLearningStats / growthSummary / badgeSummary 存在。
9. achievementBadgeCards 存在且数量 >= 3，包含坚持学习/开口练习/阅读探索。
10. learningServiceEntries / vocabularyReviewEntry / settingsEntry / shareEntry / makeupCheckinEntry 存在。
11. approval state 保持 `requiresUserReview=true` / `approvedForExpansion=false` / `canEnterContentExpansion=false`。
12. fallback 可生成、不 approve、不伪造会员、不伪造徽章、`canEnterContentExpansion=false`。
13. `validateProfileRuntimeWiring` 返回 `passed=true`。
14. `index.html` 已加载 `profile-runtime-wiring.js`，且在 5 个 runtime wiring 之后、`app.js` 之前。
15. 无 `fetch` / `XMLHttpRequest` / `WebSocket` / API key / `yikeshow`。
16. 未新增 tab。
17. 未修改 5 个 runtime wiring / PageRuntimeDataBinding / ContentRuntimeBinding / SmallContentSeedV1 / 业务模块 / app.js / styles.css 源文件。
18. 未进入 Content Expansion v1、未 approve、未生成新内容、未新增课程/单词、未实现会员/分享/补签功能、未直接改 DOM、无 `document.querySelector` / `innerHTML`、未改我的页面布局。

成功输出：`All profile runtime wiring v1 checks passed`

## 11. 不负责范围

- 不负责我的页面 UI 渲染（留给 Profile UI Data Integration v1）。
- 不负责我的页面 DOM 改造。
- 不负责内容审批或内容优化。
- 不负责新增 / 修改课程、单词、阅读、练习。
- 不负责实现会员 / 支付 / 分享 / 补签 / 设置页功能。
- 不负责接真实后端 / API / AI。
- 不负责 Content Expansion v1。
- 不负责改变任何 approval 状态。
