# Memory Scheduling Phase 2C Write Cutover Plan

**日期：** 2026-07-16
**分支：** codex/memory-phase2c-legacy-write-cutover
**设计文档：** docs/superpowers/specs/2026-07-16-memory-scheduling-phase-2c-write-cutover-design.md

## 1. RED verifier

新增 `scripts/verify-memory-scheduling-phase-2c.mjs`，先覆盖并确认失败：

- metadata adapter 文件和 browser/CommonJS export；
- adapter 纯函数边界；
- 允许元数据字段和禁止调度字段；
- 新记录不创建旧调度字段；
- 更新旧记录时保留既有旧字段；
- srReviewWord 不再写 userTracked/count/reviews/struggles/box/lastSeen/lastCompletedAt/nextReviewAt/mastered；
- srReviewWord 不再调用 srNextDue；
- wordTrack 只走正式 evidence + metadata boundary；
- wordMarkReviewed 的可达性处理；
- Phase 2B read model、Daily Recommendation、PracticeEngine、UI、收藏、Profile 边界不变；
- Phase 2C verifier 注册一次且自身不运行 verify-all。

## 2. 纯元数据边界模块

新增 `js/domain/memory/vocabulary-legacy-metadata-adapter.js`：

- `ALLOWED_METADATA_FIELDS`；
- `FORBIDDEN_SCHEDULING_FIELDS`；
- `buildVocabularyLegacyMetadataPatch(input)`；
- `mergeVocabularyLegacyMetadata(existingRecord, input)`；
- `upsertVocabularyLegacyMetadata(records, input)`；
- browser export `window.VocabularyLegacyMetadataAdapter`；
- CommonJS export。

模块不访问 DOM、STORE、localStorage、LearningState、Date.now，不生成 evidence，不计算调度时间。

## 3. app.js 接线

新增薄 wrapper `upsertLegacyVocabularyMetadata(input)`：

- 读取 `STORE.KEYS.WORDS`；
- 调用 `VocabularyLegacyMetadataAdapter.upsertVocabularyLegacyMetadata`；
- 仅在元数据变化时写回 STORE；
- 不创建或覆盖旧调度字段；
- 不调用 srNextDue。

## 4. 可达路径迁移

迁移以下生产路径：

- flash-card 认识 / 不认识；
- word-practice 正确 / 错误；
- 掌握按钮自评；
- 阅读加入生词；
- 查词加入词汇；
- 课程隐藏练习 advance 中的 wordTrack。

统一数据流为 formal vocabulary evidence + metadata boundary。

## 5. 旧函数处理

- `wordMarkReviewed` 无生产调用，删除；
- `srNextDue` 若只服务旧写入，删除；
- `srNextReviewLabel` 如仍用于显示 fallback，可保留，但不得用于写入；
- `syncLegacyWordMemory` 保留历史兼容边界和启动同步。

## 6. 定向回归

实现后运行：

- `node --check app.js`
- `node --check js/domain/memory/vocabulary-legacy-metadata-adapter.js`
- `node --check js/domain/memory/vocabulary-memory-read-model.js`
- `node scripts/verify-memory-scheduling-phase-1.mjs`
- `node scripts/verify-memory-scheduling-phase-2a.mjs`
- `node scripts/verify-memory-scheduling-phase-2b.mjs`
- `node scripts/verify-memory-scheduling-phase-2c.mjs`
- `node scripts/verify-vocabulary-runtime-wiring.mjs`
- `node scripts/verify-learning-evidence-event-pipeline.mjs`
- `node scripts/verify-reading-data-unification.mjs`
- `node scripts/verify-practice-page-information-integration.mjs`
- `node scripts/verify-architecture-verification-guard.mjs`
- `node scripts/verify-verify-all-runner.mjs`

本阶段实现完成后先不运行 verify-all。

## 7. 浏览器人工验收

启动 Phase 2C worktree 预览端口 4175，并通过 SHA256 确认 served `app.js` 和 `index.html` 与本地一致。

人工验收项目沿用设计文档第 10 节。

## 8. clean-tree verify-all 与提交推送流程

人工验收通过后：

1. 运行一次 clean-tree `node scripts/verify-all.mjs`；
2. 全绿后提交 Phase 2C 实现和计划文档；
3. 推送 `codex/memory-phase2c-legacy-write-cutover`；
4. 不合并 `feature-profile`，不进入 Phase 2D。
