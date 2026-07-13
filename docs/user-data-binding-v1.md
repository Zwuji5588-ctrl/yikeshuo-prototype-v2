# User Data Binding v1

> 状态：v1 · 仅 binding layer / mock sync · 不接真实后端 · 不默认启用真实持久化
> 挂载对象：`window.UserDataBinding`
> 验证脚本：`scripts/verify-user-data-binding.mjs`
> 稳定基线：`local-persistence-adapter-v1`（commit `a23f4948e6b0cd69ffc49d36f379e9e68b3a74dd`）

---

## 1. User Data Binding v1

User Data Binding v1 是 App 内部的 **用户数据绑定层（binding layer）**。它把现有各模块的 in-memory state 与 Local Persistence Adapter 之间建立 **统一、可控、可验证** 的绑定关系，提供 binding record / binding snapshot / module binding / mock sync 四类抽象，以及 6 个模块状态 mapper。

它本身不存储任何用户真实数据，也不持久化任何数据。它只描述「某个模块的某份 state，应该绑定到哪个 persistence namespace、用什么 mapper、是否启用持久化」。

## 2. 当前 App 还没有真实用户

当前 App 是 prototype，**没有真实用户、没有登录、没有后端账号系统**。所有 module state 都是 mock state，`userId` 固定为 `mock-user`。User Data Binding v1 只在这些 mock state 之间建立绑定描述，不引入任何真实用户身份。

## 3. 当前目标是建立用户数据绑定层

本任务目标：

* 建立 `window.UserDataBinding` 模块。
* 定义 binding record / binding snapshot / module binding / mock sync result 四类数据结构。
* 提供 6 个模块状态 mapper（Home / Lesson Completion / Practice / Reading / Vocabulary / Profile）。
* 提供 `bindSnapshotToPersistence` / `loadSnapshotFromPersistence` 与 Local Persistence Adapter 的对接入口（mock 模式）。
* 提供完整 validate 边界与轻量验证脚本。

## 4. 本轮不默认启用真实持久化

`getDefaultUserDataBindingConfig().persistenceEnabled === false`。默认 state 的 `persistenceEnabled === false`。所有 mapper 生成的 binding record / module binding 默认 `persistenceEnabled: false`。即便调用 `bindSnapshotToPersistence`，也只是把 snapshot 写入 adapter 的 **memory driver**，不写真实存储。

## 5. 不默认启用 localStorage

本模块不直接操作 `window.localStorage`。任何 localStorage 行为都由 Local Persistence Adapter 的 `localStorage` driver 决定，而该 driver 默认不启用（adapter 默认 driver 为 `memory`）。本模块默认 driver 为 `memory`。

## 6. 不默认启用 IndexedDB

本模块不直接操作 IndexedDB。IndexedDB 在 Local Persistence Adapter 中仅以 placeholder 形式存在，默认不启用。本模块不改变这一点。

## 7. 不接真实后端

本模块源码不包含任何 HTTP / HTTPS 后端地址，不发送任何网络请求。所有 sync 都是 `createMockSyncResult` 生成的 mock 结果，`mockMode: true`。

## 8. 不接真实 API

本模块不调用任何真实 API。不依赖 fetch / XMLHttpRequest / WebSocket / API key。与外部世界的唯一交互点是 Local Persistence Adapter，且默认走 memory driver。

## 9. 与 Home Learning State 的关系

* Home Learning State（`js/home/home-learning-state.js`，stateType `home_learning_state`）维护首页「今日学习 / 当前课程 / 下一课 / 最近完成 / 成长摘要」的 memory state。
* User Data Binding 通过 `mapHomeLearningState(homeState)` 把该 state 映射成绑定 payload，绑定到 namespace `home_learning_state`（binding source 同名）。
* 默认 `persistenceEnabled: false`，仅描述绑定关系，不改写 Home Learning State 的源文件。

## 10. 与 Lesson Completion 的关系

* Lesson Completion（`js/lesson-session/lesson-completion-pipeline.js`）是事件型 pipeline，产出 `lesson_completion_result`（含 `event.completedStepCount / totalStepCount`、`growthResult.xpDelta`、`summary`）。
* User Data Binding 通过 `mapLessonCompletionState(lessonState)` 把 completion result 映射成绑定 payload，绑定到 namespace `lesson_completion`（source `lesson_completion`）。
* 不改写 Lesson Completion Pipeline 源文件。

## 11. 与 Practice Module Framework 的关系

* Practice Module Framework（`js/practice/practice-module-framework.js`，stateType `practice_module_framework`）维护练习模块 registry / 今日练习 / 推荐 / 弱项占位 / 复习链接。
* User Data Binding 通过 `mapPracticeModuleState(practiceState)` 映射到 namespace `practice_activity`（source `practice_activity`）。
* 不改写 Practice Module Framework 源文件。

## 12. 与 Reading Module Framework 的关系

* Reading Module Framework（`js/reading/reading-module-framework.js`，stateType `reading_module_framework`）维护阅读 items / stats / progress / favorites / history / dictionaryPlaceholder / reviewPlaceholder。
* User Data Binding 通过 `mapReadingModuleState(readingState)` 映射到 namespace `reading_progress`（source `reading_progress`）。
* 不改写 Reading Module Framework 源文件。

## 13. 与 Vocabulary & Review Framework 的关系

* Vocabulary & Review Framework（`js/vocabulary/vocabulary-review-framework.js`，stateType `vocabulary_review_framework`）维护 savedWords / reviewQueue / mistakes / weaknesses / today / summary / profileLink。
* User Data Binding 通过 `mapVocabularyReviewState(vocabularyState)` 映射到 namespace `vocabulary_review`（source `vocabulary_review`）。
* 不改写 Vocabulary & Review Framework 源文件。

## 14. 与 Profile Growth Summary 的关系

* Profile Growth Summary（`js/profile/profile-growth-summary.js`，stateType `profile_growth_summary`）维护 profile / today / streak / weekly / growthStats / badges / milestones / linkedSystems。
* User Data Binding 通过 `mapProfileGrowthState(profileState)` 映射到 namespace `profile_growth`（source `profile_growth`）。
* 不改写 Profile Growth Summary 源文件。

## 15. 与 Local Persistence Adapter 的关系

* Local Persistence Adapter（`js/persistence/local-persistence-adapter.js`）提供 memory / localStorage / IndexedDB(placeholder) 三种 driver，支持 record save/load/remove/list 与 snapshot save/load，覆盖 8 个 namespace。
* User Data Binding 通过 `bindSnapshotToPersistence({ bindingState, adapter, snapshot })` 把一个 binding snapshot 写入 adapter（调用 `LocalPersistenceAdapter.saveSnapshot`），通过 `loadSnapshotFromPersistence({ bindingState, adapter, namespace })` 从 adapter 读回 snapshot（调用 `LocalPersistenceAdapter.loadSnapshot`）。
* 默认 adapter driver 为 `memory`，且 `persistenceEnabled: false`，所以「写入」只是写到 adapter 的 memory store，不落盘。
* User Data Binding 不改写 Local Persistence Adapter 源文件。

## 16. binding sources

共 8 个 binding source，与 Local Persistence Adapter 的 8 个 namespace 一一对应：

| source | namespace | 对应模块 |
|---|---|---|
| `home_learning_state` | `home_learning_state` | Home Learning State |
| `lesson_completion` | `lesson_completion` | Lesson Completion Pipeline |
| `practice_activity` | `practice_activity` | Practice Module Framework |
| `reading_progress` | `reading_progress` | Reading Module Framework |
| `vocabulary_review` | `vocabulary_review` | Vocabulary & Review Framework |
| `profile_growth` | `profile_growth` | Profile Growth Summary |
| `user_preferences` | `user_preferences` | （占位，用户偏好，后续接入） |
| `app_runtime` | `app_runtime` | （占位，App 运行时，后续接入） |

## 17. binding record 结构

`createBindingRecord(input)` 生成，至少包含：

| 字段 | 说明 |
|---|---|
| `id` | record 唯一 id（`udb-record-<timestamp>-<rand>`） |
| `source` | binding source（8 个之一） |
| `namespace` | 对应 persistence namespace |
| `bindingType` | 绑定类型，默认 `record` |
| `status` | `mock` / `bound` / `disabled`，默认 `mock` |
| `mapperName` | 使用的 mapper 名称（如 `mapHomeLearningState`） |
| `persistenceEnabled` | 是否启用持久化，默认 `false` |
| `createdAt` | 创建时间 ISO |
| `updatedAt` | 更新时间 ISO |

## 18. binding snapshot 结构

`createBindingSnapshot(input)` 生成，至少包含：

| 字段 | 说明 |
|---|---|
| `id` | snapshot 唯一 id |
| `source` | binding source |
| `namespace` | 对应 persistence namespace |
| `snapshotType` | 默认 `user_data_snapshot` |
| `payload` | 快照数据（由 mapper 产出的 normalized payload） |
| `status` | `mock` / `synced`，默认 `mock` |
| `recordCount` | payload 内的记录条数（估算） |
| `createdAt` | 创建时间 ISO |

## 19. module binding 结构

`createModuleBinding(input)` 生成，至少包含：

| 字段 | 说明 |
|---|---|
| `id` | binding 唯一 id（`udb-binding-<timestamp>-<rand>`） |
| `source` | binding source |
| `namespace` | 对应 persistence namespace |
| `status` | `active` / `inactive`，默认 `active` |
| `readMode` | `memory` / `persistence`，默认 `memory` |
| `writeMode` | `memory` / `persistence`，默认 `memory` |
| `persistenceEnabled` | 默认 `false` |
| `mapperName` | 使用的 mapper 名称 |
| `sourceVersion` | 源模块 state version |
| `createdAt` | 创建时间 ISO |

## 20. mock sync result 结构

`createMockSyncResult(input)` 生成，至少包含：

| 字段 | 说明 |
|---|---|
| `syncId` | sync 唯一 id |
| `status` | `mock` |
| `source` | binding source |
| `namespace` | 对应 namespace |
| `recordCount` | 同步记录数 |
| `mockMode` | `true`（标识非真实同步） |
| `persistenceEnabled` | 默认 `false` |
| `syncedAt` | 同步时间 ISO |

## 21. 后续真实 User Data System 如何接入

后续当 App 引入真实 User Data System（账号 / 后端 / API）时，接入路径：

1. 把 `userId` 从 `mock-user` 替换为真实用户 id。
2. 把 `persistenceEnabled` 在 config 层打开（受权限 / 登录态控制）。
3. 用真实 sync handler 替换 `createMockSyncResult`（保留 mock 作为 fallback）。
4. 在 module binding 上把 `readMode / writeMode` 从 `memory` 切到 `persistence`，并切换 Local Persistence Adapter driver。
5. 所有接入通过 config 与 binding 注册完成，不需要改动各业务模块的源 state 结构。

## 22. 后续真实持久化如何启用

1. 通过 `LocalPersistenceAdapter.getDefaultPersistenceConfig()` 之外的 config 启用 `localStorage` driver（或后续 IndexedDB 真实实现）。
2. 把 User Data Binding 的 `persistenceEnabled` 置为 `true`。
3. 调用 `bindSnapshotToPersistence` 写入、`loadSnapshotFromPersistence` 读回。
4. 本轮不执行以上任何一步，仅提供入口与边界。

## 23. 负责范围

* 定义 binding record / snapshot / module binding / mock sync result 数据结构与 validate。
* 提供 6 个模块状态 mapper（Home / Lesson Completion / Practice / Reading / Vocabulary / Profile）。
* 提供 binding state 的 register / unregister / list / get 管理。
* 提供 `bindSnapshotToPersistence` / `loadSnapshotFromPersistence` 与 Local Persistence Adapter 的 mock 对接入口。
* 提供 `getUserDataBindingSummary` 与 `getCurrentUserDataBindingState` / `resetUserDataBindingState`。

## 24. 不负责范围

* 不存储任何真实用户数据。
* 不默认启用 localStorage / IndexedDB / 真实后端 / 真实 API。
* 不改写任何业务模块源文件（Home / Practice / Reading / Vocabulary / Profile / Lesson Completion / Local Persistence Adapter / Lesson Session Shell / Course Content / Seven-Step Lesson Runner / Speech / User Data System / Content Resource / Growth Motivation / Entitlement Monetization / App Runtime Bootstrap / App System Integration / 学习引擎 / mvp-learning-data）。
* 不新增 tab、不改 UI、不改页面布局。
* 不实现真实 sync（仅 mock）。
* 不修改会员 / 支付 / 分享 / 补签。
