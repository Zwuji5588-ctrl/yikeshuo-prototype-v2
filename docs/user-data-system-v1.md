# 亦可说 User Data System v1

本文档说明 User Data System v1 的目标、边界、数据结构和未来接入方式。

---

## 一、目标

为「亦可说」App 提供统一的用户数据框架，管理用户资料、学习进度、课程记录、弱点记录、复习记录、打卡记录、会员状态占位和未来云端同步占位。

当前阶段只搭框架，不替换 LearningState，不接后端，不接 UI，不做登录注册，不做真实云同步。

---

## 二、Speech / Engine / Runner 关系说明

User Data System v1 不替换、不修改以下已有模块：

- LearningState（学习决策系统中的状态持久化）
- StageEngine / CourseEngine / AssessmentEngine / ReinforcementEngine / PracticeEngine
- Course Content System（schema + data）
- Seven-Step Lesson Runner
- Speech Capability System

当前已有 LearningState 是学习决策系统里的状态层。User Data System v1 只搭更全局的用户数据框架，未来再逐步连接 LearningState。本次不替换 LearningState，不改其代码。

---

## 三、职责边界

### User Data System 负责

- 用户资料结构
- 学习进度数据结构
- 课程记录数据结构
- 弱点记录数据结构
- 复习记录数据结构
- 打卡记录数据结构
- 会员状态占位结构
- 本地数据仓库接口（MockUserDataStore）
- 未来云端同步 placeholder
- 数据导出 / 导入的基础结构

### User Data System 不负责

- UI 渲染
- 登录注册页面
- 真实账号认证
- 真实后端
- 真实云同步
- 课程推荐逻辑
- 弱点判断逻辑
- 复习调度逻辑
- 语音评分
- 会员支付
- 成长激励规则

---

## 四、文件清单

| 文件 | 职责 |
|------|------|
| `js/user-data/user-data-schema.js` | 常量、默认数据结构、验证函数 |
| `js/user-data/mock-user-data-store.js` | 内存 Mock 数据仓库 |
| `js/user-data/user-data-service.js` | 统一包装 store 的服务层 |
| `js/user-data/cloud-sync-adapter-placeholder.js` | 云端同步占位适配器 |
| `scripts/verify-user-data-system.mjs` | 自动验证脚本 |

---

## 五、常量定义

### USER_DATA_VERSION
`"1.0.0"`

### USER_DATA_SECTIONS（8 个）
- profile
- learningProgress
- lessonRecords
- weaknessRecords
- reviewRecords
- checkInRecords
- entitlementState
- syncState

### USER_DATA_RECORD_TYPES（6 个）
- lesson_completed
- weakness_created
- weakness_resolved
- review_completed
- check_in
- entitlement_updated

### SYNC_STATUS（4 个）
- local_only
- pending_sync
- synced
- sync_failed

### ENTITLEMENT_TIERS（4 个）
- free
- trial
- member
- lifetime

---

## 六、默认数据结构

`createDefaultUserData(userId)` 返回：

```js
{
  version: "1.0.0",
  userId,
  profile: {
    userId,
    nickname: "",
    avatarUrl: "",
    createdAt,
    updatedAt
  },
  learningProgress: {
    currentStageId: "pre-a1",
    currentUnitId: "basic-expressions",
    completedLessonIds: [],
    lastLessonId: null,
    updatedAt
  },
  lessonRecords: [],
  weaknessRecords: [],
  reviewRecords: [],
  checkInRecords: [],
  entitlementState: {
    tier: "free",
    active: true,
    expiresAt: null,
    featureLimits: {},
    updatedAt
  },
  syncState: {
    status: "local_only",
    lastSyncedAt: null,
    lastError: null,
    updatedAt
  }
}
```

---

## 七、记录结构

### Lesson Record
```js
{
  recordId,
  type: "lesson_completed",
  lessonId,
  stageId,
  unitId,
  status,
  score,
  mastery,
  completedAt,
  createdAt
}
```

### Weakness Record
```js
{
  recordId,
  type: "weakness_created" | "weakness_resolved",
  weaknessId,
  weaknessType,
  relatedLessonId,
  relatedChunkId,
  status,
  createdAt,
  updatedAt
}
```

### Review Record
```js
{
  recordId,
  type: "review_completed",
  reviewType,
  targetId,
  relatedLessonId,
  relatedChunkId,
  completedAt,
  createdAt
}
```

### Check-in Record
```js
{
  recordId,
  type: "check_in",
  date,
  streakDay,
  completedLessonCount,
  completedReviewCount,
  createdAt
}
```

---

## 八、模块接口

### Schema（user-data-schema.js）
- `USER_DATA_VERSION`
- `USER_DATA_SECTIONS`
- `USER_DATA_RECORD_TYPES`
- `SYNC_STATUS`
- `ENTITLEMENT_TIERS`
- `createDefaultUserData(userId)`
- `validateUserData(userData)`
- `validateUserProfile(profile)`
- `validateLearningProgress(progress)`
- `validateLessonRecord(record)`
- `validateWeaknessRecord(record)`
- `validateReviewRecord(record)`
- `validateCheckInRecord(record)`
- `validateEntitlementState(entitlementState)`
- `validateSyncState(syncState)`

验证函数统一返回：`{ valid: boolean, errors: [{path, message}] }`

### MockUserDataStore（mock-user-data-store.js）
`createMockUserDataStore(options)` 返回：
- `storeType: "mock_memory"`
- `storeName: "MockUserDataStore"`
- `createUserData(userId)`
- `getUserData(userId)`
- `saveUserData(userData)`
- `updateProfile(userId, patch)`
- `addLessonRecord(userId, record)`
- `addWeaknessRecord(userId, record)`
- `addReviewRecord(userId, record)`
- `addCheckInRecord(userId, record)`
- `updateEntitlementState(userId, patch)`
- `updateSyncState(userId, patch)`
- `exportUserData(userId)`
- `importUserData(userData)`
- `clearUserData(userId)`

所有方法返回 Promise。仅使用内存 Map，不访问 localStorage / IndexedDB / DOM / 网络。

### UserDataService（user-data-service.js）
`createUserDataService(store)` 返回：
- `getStoreInfo()`
- `createUser(userId)`
- `getUser(userId)`
- `saveUser(userData)`
- `updateProfile(userId, patch)`
- `recordLessonCompletion(userId, lessonResult)`
- `recordWeakness(userId, weakness)`
- `recordReviewCompletion(userId, reviewResult)`
- `recordCheckIn(userId, checkIn)`
- `updateEntitlement(userId, patch)`
- `updateSync(userId, patch)`
- `exportUser(userId)`
- `importUser(userData)`
- `clearUser(userId)`

`recordLessonCompletion` / `recordWeakness` / `recordReviewCompletion` 只做数据记录转换，不调用 CourseEngine / AssessmentEngine / ReinforcementEngine，不做业务判断。

### CloudSyncAdapterPlaceholder（cloud-sync-adapter-placeholder.js）
`createCloudSyncAdapterPlaceholder()` 返回：
- `adapterType: "cloud_sync_placeholder"`
- `adapterName: "CloudSyncAdapterPlaceholder"`
- `syncUserData(userData)`
- `pullUserData(userId)`
- `pushUserData(userData)`
- `resolveConflict(localData, remoteData)`

所有方法返回 `Promise.resolve({ adapter, status: "not_implemented", message })`。不接真实后端，不发网络请求，不写 API key。

---

## 九、未来与七步课程运行器的连接说明

七步课程中的语音相关步骤未来可由 User Data System 记录：

- `listening_input`：播放标准音 → 仅记录播放行为（未来）
- `imitation`：跟读模仿 → 记录 lessonRecord
- `speaking_output`：开口输出 → 记录 lessonRecord
- `feedback_review`：展示语音反馈 → 记录 weaknessRecord / reviewRecord

但本次不接入 Seven-Step Lesson Runner，只保留未来连接说明。Runner 不依赖 User Data System，User Data System 不依赖 Runner。

---

## 十、未来扩展

- 替换 MockUserDataStore 为 localStorage / IndexedDB 实现
- 接入真实 CloudSyncAdapter（云端同步）
- 与 LearningState 做数据映射与迁移
- 接入真实账号系统
- 数据迁移与版本升级
- 数据导出为文件 / 云端备份

---

## 十一、验收标准

- 只新增 6 个文件，不修改任何已有代码
- 不接入 app.js / UI
- 不接真实后端 / 云同步
- 不访问 localStorage / IndexedDB
- 不发网络请求
- 不写 API key
- 不做登录注册
- 不替换 / 不修改 LearningState
- 不修改 Course Content System / Seven-Step Lesson Runner / Speech Capability System / 任何学习引擎
- `node scripts/verify-user-data-system.mjs` 通过
- `node scripts/verify-speech-capability-adapter.mjs` 仍然通过
- `node scripts/verify-seven-step-lesson-runner.mjs` 仍然通过
- `node scripts/verify-course-content-system.mjs` 仍然通过
- `node scripts/verify-learning-engines.mjs` 仍然 24 项通过
