# Storage Key Compatibility & Migration v1

## 1. 当前问题

历史代码在 `js/engines/learning-state.js` 中使用了一个存在拼写差异的 localStorage key：

- 旧 key：`yikeshow_learning_state_v1`

该 key 沿用了历史项目命名 `yikeshow`，但当前项目的正确命名是 `yikeshuo`。如果继续沿用旧 key，会在后续 Web、Flutter 迁移、后端同步阶段出现命名混乱，导致：

- 多端学习状态无法对齐
- 数据同步时 key 不一致
- 历史用户数据难以辨认归属

因此需要引入正确命名的新 key：

- 新 key：`yikeshuo_learning_state_v1`

并保留旧 key 作为 legacy 兼容入口，避免老用户数据丢失。

## 2. 本次修复目标

本次修复仅针对底层学习状态存储 key，目标是：

- 新 key `yikeshuo_learning_state_v1` 作为主存储 key
- 旧 key `yikeshow_learning_state_v1` 作为 legacy key 保留兼容
- 旧 key 数据可安全迁移到新 key
- 不删除旧 key，避免用户数据丢失
- 不覆盖新 key，避免回滚用户最新进度
- 不改变 UI
- 不改变布局
- 不改变业务页面
- 不创建 Flutter 项目

## 3. 迁移规则

LearningState 的读取与写入遵循以下迁移规则：

- 新 key 有数据时，优先使用新 key，不读取旧 key
- 新 key 没有数据、旧 key 有数据时，复制旧数据到新 key（copy-not-move）
- 新旧 key 都有数据时，不让旧 key 覆盖新 key，以新 key 为准
- 旧 key 数据损坏（非法 JSON）时不崩溃，降级为默认状态，不删除旧 key
- localStorage 不可用时不崩溃，使用现有内存 fallback
- 后续所有保存逻辑写入新 key，不再写入旧 key
- 迁移时不删除旧 key，保留 legacy 数据作为备份

## 4. 修改范围

本次修复只允许修改 / 新增以下文件：

- `js/engines/learning-state.js`（修改：新增 LEGACY_STORAGE_KEY 常量、迁移函数、调整读写逻辑）
- `docs/storage-key-compatibility-migration-v1.md`（新增：本文档）
- `scripts/verify-storage-key-compatibility-migration.mjs`（新增：验证脚本）

不允许修改其他任何文件。

## 5. 非目标

本次修复明确不包含以下内容：

- 不改 UI
- 不改布局
- 不改 index.html
- 不改 app.js
- 不改 styles.css
- 不改 runtime wiring
- 不改 content seed
- 不生成新内容
- 不实现会员
- 不实现 AI
- 不实现语音评测
- 不接后端
- 不创建 Flutter 项目
- 不写 Dart

## 6. 验证场景

本次修复覆盖以下验证场景：

- 只有旧 key 时，可以迁移到新 key：新 key 无数据、旧 key 有数据时，读取会触发迁移，将旧数据复制到新 key，旧 key 仍保留
- 只有新 key 时，直接读取新 key：旧 key 不存在或无数据时，直接读取新 key，不写入旧 key
- 新旧 key 都有时，新 key 优先：新 key 与旧 key 同时存在有效数据时，读取新 key，旧 key 不覆盖新 key
- 旧 key 损坏时不崩溃：旧 key 为非法 JSON 时，容错返回 null，不抛异常，不删除旧 key，使用新 key 或默认状态
- localStorage 不可用时不崩溃：localStorage 抛错时，使用内存 fallback，不崩溃
- 保存状态时写入新 key：所有 saveLearningState 调用只写入新 key，不写入旧 key
- 旧 key 不会被删除：迁移和重置均不调用 removeItem(LEGACY_STORAGE_KEY)

## 7. 审计结论

LearningState 已从历史 yikeshow key 迁移到 yikeshuo 主 key，并保留 legacy 兼容，避免学习状态数据在后续 Web、Flutter 或后端同步阶段出现命名混乱。
