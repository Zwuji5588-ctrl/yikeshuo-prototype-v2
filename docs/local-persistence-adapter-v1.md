# Local Persistence Adapter v1

## 背景

当前 App 还没有真实用户。当前目标是建立统一本地持久化适配层，为首页学习状态、课程完成记录、练习记录、阅读进度、收藏词、错题、复习队列、弱点记录和我的页成长摘要提供统一的 mock / memory 数据承载入口。

这一步不是把所有模块立刻改成真实持久化。本轮默认仍使用 memory driver，只建立统一 adapter、schema、record / snapshot 接口和验证边界。后续 User Data Binding v1 再逐步把各模块接入。

## 负责范围

- 提供统一的 `window.LocalPersistenceAdapter` 挂载对象。
- 提供默认 memory driver 和 adapter state。
- 提供 localStorage driver 占位实现（可选适配器，不默认启用）。
- 提供 IndexedDB driver placeholder 或轻量接口（本轮不实现真实读写）。
- 提供 persistence record 与 persistence snapshot 的创建、校验能力。
- 提供 record 的 save / load / remove / list 操作（memory driver 中工作）。
- 提供 snapshot 的 save / load 操作。
- 提供 namespace 的 clear、state 的 export / import / summary 能力。
- 为 8 个 supported namespace 提供统一命名空间边界。
- 提供 adapter 的校验与当前 adapter 的读取 / 重置能力。

## 不负责范围

- 不直接把业务模块改成真实持久化。
- 不接真实后端。
- 不接真实 API。
- 不接真实 User Data / Growth。
- 不强制业务模块写入真实 storage。
- 不默认写入 localStorage。
- 不默认启用 IndexedDB。
- 不做会员、支付、分享或补签。
- 不修改 HomeLearningState / PracticeModuleFramework / ReadingModuleFramework / ProfileGrowthSummary / VocabularyReviewFramework / LessonSessionShell 等业务模块源文件。
- 不负责真实跨设备同步、真实云存储或真实加密存储。

## 挂载对象

`window.LocalPersistenceAdapter`，同时通过 CommonJS `module.exports` 导出，便于验证脚本在 Node 中 `require`。

## 默认 config

```js
{
  driver: "memory",
  enabled: false,
  namespaces: [
    "home_learning_state",
    "lesson_completion",
    "practice_activity",
    "reading_progress",
    "vocabulary_review",
    "profile_growth",
    "user_preferences",
    "app_runtime"
  ],
  version: "1.0.0",
  source: "local_persistence_adapter_v1"
}
```

默认 `driver` 是 memory，默认 `enabled` 是 false。localStorage driver 是可选适配器，不默认启用；IndexedDB driver 本轮只做 placeholder 或轻量接口，不默认启用。

## 默认 adapter / state

```js
{
  adapterType: "local_persistence_adapter",
  version: "1.0.0",
  driver: "memory",
  status: "mock",
  enabled: false,
  namespaces: [],
  records: {},
  snapshots: {},
  summary: {
    totalRecords: 0,
    totalSnapshots: 0,
    enabledNamespaces: 0
  },
  source: "local_persistence_adapter_v1",
  lastUpdatedAt: "ISO date"
}
```

`records` 是以 record key 为键的扁平 map；`snapshots` 是以 namespace 为键的 map；`summary.enabledNamespaces` 表示当前存在记录的 namespace 数量。

## Supported namespaces

| namespace | 用途 |
|---|---|
| home_learning_state | 首页学习状态 |
| lesson_completion | 课程完成记录 |
| practice_activity | 练习记录 |
| reading_progress | 阅读进度 |
| vocabulary_review | 收藏词 / 错题 / 复习队列 |
| profile_growth | 我的页成长摘要 |
| user_preferences | 用户偏好 |
| app_runtime | 应用运行时状态 |

## Persistence record 结构

```js
{
  id: "record-...",
  key: "唯一键",
  namespace: "home_learning_state",
  recordType: "default",
  payload: {},
  status: "active",
  createdAt: "ISO date",
  updatedAt: "ISO date",
  source: "local_persistence_adapter_v1"
}
```

## Persistence snapshot 结构

```js
{
  id: "snapshot-...",
  namespace: "home_learning_state",
  snapshotType: "default",
  payload: {},
  recordCount: 0,
  status: "active",
  createdAt: "ISO date",
  source: "local_persistence_adapter_v1"
}
```

## 能力清单

- `getDefaultPersistenceConfig()`
- `createPersistenceAdapter(config)`
- `createMemoryDriver(initialData)`
- `createLocalStorageDriver(options)`
- `createIndexedDBDriverPlaceholder(options)`
- `createPersistenceRecord(input)`
- `createPersistenceSnapshot(input)`
- `saveRecord(adapter, record)`
- `loadRecord(adapter, key)`
- `removeRecord(adapter, key)`
- `listRecords(adapter, namespace)`
- `saveSnapshot(adapter, snapshot)`
- `loadSnapshot(adapter, namespace)`
- `clearNamespace(adapter, namespace)`
- `exportPersistenceState(adapter)`
- `importPersistenceState(adapter, data)`
- `getPersistenceSummary(adapter)`
- `validatePersistenceConfig(config)`
- `validatePersistenceRecord(record)`
- `validatePersistenceSnapshot(snapshot)`
- `validatePersistenceAdapter(adapter)`
- `getSupportedNamespaces()`
- `getCurrentPersistenceAdapter()`
- `resetCurrentPersistenceAdapter()`

## 系统关系

### 与 Home Learning State 的关系

Home Learning State 后续可把首页学习状态序列化为 persistence record，写入 `home_learning_state` namespace。本轮只提供 namespace 占位与 memory save / load 边界，不修改 HomeLearningState 源文件，不强制其写入 storage。

### 与 Lesson Completion 的关系

Lesson Completion Pipeline 产生的课程完成记录后续可写入 `lesson_completion` namespace。本轮只提供 record 结构与命名空间边界，不修改课程完成管线源文件。

### 与 Practice Module Framework 的关系

Practice Module Framework 的练习记录后续可写入 `practice_activity` namespace。本轮只提供安全 save / list 占位，不修改练习模块源文件，不改变练习状态。

### 与 Reading Module Framework 的关系

Reading Module Framework 的阅读进度后续可写入 `reading_progress` namespace。本轮只提供 record 占位，不修改阅读模块源文件，不改变阅读状态。

### 与 Vocabulary & Review Framework 的关系

Vocabulary & Review Framework 的收藏词、错题、复习队列后续可写入 `vocabulary_review` namespace。本轮只提供 namespace 边界，不修改词库复习源文件。

### 与 Profile Growth Summary 的关系

Profile Growth Summary 的成长摘要后续可写入 `profile_growth` namespace。本轮只提供 snapshot 占位，不修改成长摘要源文件。

## 后续 User Data Binding v1 如何接入

1. User Data Binding v1 在各业务模块与 LocalPersistenceAdapter 之间建立绑定，把模块 state 序列化为 persistence record / snapshot。
2. 通过 `saveRecord` / `saveSnapshot` 写入对应 namespace，通过 `loadRecord` / `loadSnapshot` 读取。
3. 通过 `exportPersistenceState` / `importPersistenceState` 实现整体导入导出。
4. 当真实持久化就绪时，可在 config 中切换 driver 为 localStorage 或 indexedDB（届时补全 driver 实现），业务模块 API 保持不变。
5. 本轮 adapter 保持 memory driver、enabled=false，不自动写入任何真实 storage。

## Driver 边界

- memory driver：默认启用，纯内存，验证脚本与 app 均可安全使用。
- localStorage driver：可选适配器，提供占位实现，不默认启用，不自动写入。
- indexedDB driver：placeholder 或轻量接口，本轮不实现真实读写，不默认启用。
