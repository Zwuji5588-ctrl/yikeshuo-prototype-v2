# Memory Scheduling Phase 2C Write Cutover v1

**日期：** 2026-07-16
**项目：** yikeshuo-prototype-v2
**分支：** codex/memory-phase2c-legacy-write-cutover
**基线：** feature-profile / 76ea449d60f39b6ce149fc61c97e5440ee0f8c34

## 1. 当前双写问题

Phase 2A 已让真实词汇交互写入正式 vocabulary evidence，并通过 MemoryStateProjector 与 MemoryScheduler 更新 memoryItems。Phase 2B 已让词汇训练读取侧改读 VocabularyMemoryReadModel。

但生产 UI 仍在若干可达路径中继续写旧 WORDS 调度字段。典型问题包括：

- srReviewWord 在正式 evidence 之后继续递增 reviews、struggles、box；
- srReviewWord 继续写 lastSeen、lastCompletedAt、nextReviewAt、userTracked；
- wordTrack 在阅读、查词和课程练习中继续写 count、lastSeen、userTracked、struggles、nextReviewAt；
- wordMarkReviewed 虽然不可达，但仍保留旧 reviews / lastSeen 写入逻辑；
- syncLegacyWordMemory 仍会在这些旧字段变化后消费 legacy 快照，增加双计风险。

Phase 2C 的目标是切断生产 UI 对旧调度字段的新写入。旧 WORDS 仅保留展示资料和迁移兼容资料，正式调度只来自 learningEvidenceEvents -> memoryItems。

## 2. 正式权威与兼容元数据边界

正式权威：

- learningEvidenceEvents；
- memoryItems；
- MemoryStateProjector；
- MemoryScheduler；
- VocabularyMemoryReadModel。

兼容元数据：

- WORDS 仍可保存单词文本、释义、音标、来源和文章/课程关联；
- 旧用户已有调度字段保留原值，不批量删除；
- 新的生产 UI 交互不得创建、递增、重算或覆盖旧调度字段；
- legacy adapter 和 syncLegacyWordMemory 保留，用于历史数据迁移和未切换旧记录兼容；
- legacy storage key 保留，不清空用户历史数据。

## 3. 允许写入字段

Phase 2C 中生产 UI 对 WORDS 的新增或更新只允许写入以下展示元数据字段：

- text；
- lemma；
- trans；
- meaning；
- phonetic；
- type；
- source；
- articleId；
- lessonId；
- courseId。

审计中未发现其他必须新增写入的展示字段。已有记录中存在的其他字段可被保留，但不能由生产 UI 新建或改写为调度依据。

## 4. 禁止写入字段

生产 UI 禁止新建、递增、重算或覆盖以下旧学习状态、记忆状态和复习调度字段：

- userTracked；
- count；
- reviews；
- struggles；
- box；
- lastSeen；
- lastCompletedAt；
- nextReviewAt；
- mastered；
- status；
- due；
- known；
- unknown。

这些字段若已存在于旧记录中，metadata adapter 必须原样保留；如果调用方传入这些字段，必须过滤。

## 5. 旧记录保留策略

旧记录保留原则：

1. 不删除已有 WORDS 记录；
2. 不清空旧调度字段；
3. 元数据更新只覆盖允许字段；
4. 元数据更新保留原有旧调度字段值；
5. 旧字段不再作为新交互的调度输出；
6. memoryItems 缺失时，不通过 UI 重新制造旧调度字段；
7. syncLegacyWordMemory 继续保留为历史兼容边界。

## 6. 生产写入点审计表

| 位置 | 调用路径 | 当前行为 | 分类 | Phase 2C 处理 |
| --- | --- | --- | --- | --- |
| app.js / srReviewWord | flash-card 认识 / 不认识；recordWordPracticeResult；普通 word-practice 正误 | 写 formal evidence，同时写 userTracked、reviews、struggles、box、lastSeen、lastCompletedAt、nextReviewAt | A. 可达生产 UI 直接写旧调度字段 | 保留 formal evidence；改为只通过 metadata boundary 保存展示元数据；不调用 srNextDue |
| app.js / recordWordPracticeResult | word-practice 看/说/辨/拼结果、掌握按钮 | 调用 srReviewWord | A. 可达生产 UI 直接写旧调度字段 | 保留调用 srReviewWord，但 srReviewWord 只写 evidence + metadata |
| app.js / flash-card click | 单词训练页认识 / 不认识卡片 | 调用 srReviewWord，并维护 weak word UI | A. 可达生产 UI 直接写旧调度字段 | 不改视觉；调度只由 evidence 进入 memoryItems |
| app.js / wordTrack | 阅读加入生词、查词加入词汇、课程隐藏练习 advance | 写 formal evidence，同时写 count、lastSeen、userTracked、struggles、nextReviewAt | A. 可达生产 UI 直接写旧调度字段 | 保留 reading_word_added / vocabulary_word_added / vocabulary_word_seen；只通过 metadata boundary 写 text/trans/type/source/articleId 等 |
| app.js / recordReadingNewWord | 阅读页加入生词 | 调用 wordTrack，然后更新阅读统计 | A. 可达生产 UI 直接写旧调度字段 | 通过改造后的 wordTrack 生效；ReadingUserState 新词统计保留 |
| app.js / 查词 data-add-to-vocab | 查词结果加入词汇 | 调用 wordTrack，并沿用收藏逻辑 | A. 可达生产 UI 直接写旧调度字段 | wordTrack 只写 evidence + metadata；不改收藏逻辑 |
| app.js / advance | 课程隐藏练习阶段推进 | 调用 wordTrack(s.text, s.trans, s.type, needsHelp) | A. 可达生产 UI 直接写旧调度字段 | wordTrack 只写 evidence + metadata；needsHelp 不再写 struggles |
| app.js / wordMarkReviewed | 无生产调用，仅函数定义 | 写 vocabulary_review_acknowledged evidence，同时写 reviews、lastSeen | E. 已不可达的旧函数 | 删除函数，verifier 防止重新出现 |
| app.js / srNextDue | srReviewWord 与 wordTrack 调用 | 根据旧 box / lastSeen 算 nextReviewAt | A/E. 旧调度 helper | 若无显示用途，删除；不得用于生产交互 |
| app.js / srNextReviewLabel | 卡片展示“下次复习”文案 | 读取 box 显示旧间隔 | B. 展示相关旧 helper | 可保留显示 fallback，但不得作为写入调度 |
| app.js / syncLegacyWordMemory startup | 应用启动时同步旧 WORDS | 历史兼容同步 | C. 启动迁移或历史兼容 | 保留 |
| js/engines/learning-state.js / syncLegacyWordMemory | Phase 1 legacy adapter 入口 | 消费旧 WORDS 快照 | C. 启动迁移或历史兼容 | 保留 |
| scripts / docs | verifier fixture 与历史文档 | 使用 legacy 字段做测试或历史说明 | D. verifier / fixture / 文档 | 保留并按 Phase 2C 更新相关 verifier |

## 7. wordMarkReviewed 可达性结论

审计命令发现 wordMarkReviewed 只有函数定义，没有生产调用点。它只服务旧 reviews / lastSeen 写入，并且已有 vocabulary_review_acknowledged 正式 evidence 语义可以覆盖“已查看/已复习但无判分”的场景。

Phase 2C 删除 wordMarkReviewed。若未来需要可达的“已查看”入口，必须通过正式 vocabulary_review_acknowledged evidence 和 metadata boundary 重建，不得恢复旧 reviews 写入。

## 8. 数据流

Phase 2C 后的生产数据流：

1. 用户进行词汇 UI 交互；
2. app.js 收集 UI 上下文；
3. recordVocabularyEvidence 写入正式 vocabulary evidence；
4. LearningState.recordVocabularyMemoryEvidence 调用正式 evidence pipeline；
5. MemoryStateProjector 消费 eventId 并更新 memoryItems；
6. MemoryScheduler 计算 status、mastery、nextReviewAt 等正式调度状态；
7. VocabularyMemoryReadModel 从 memoryItems 生成 focus / due / new / mastered / suspended；
8. WORDS 仅通过 VocabularyLegacyMetadataAdapter 保存展示元数据；
9. UI 刷新时读取 VocabularyMemoryReadModel + WORDS 元数据。

## 9. 错误降级

正式 evidence 写入失败时：

- 不回退到旧调度字段；
- 可以保存展示元数据，避免单词文本、释义或来源丢失；
- 使用现有 console warning 或错误边界；
- 不制造假 success、failure、review 或 nextReviewAt；
- UI 不崩溃，但调度状态必须等待正式 evidence 成功后进入 memoryItems。

metadata adapter 写入失败时：

- 不影响已经写入的正式 evidence；
- 不写旧调度兜底；
- UI 可在下一次读取 memoryItems 时继续显示正式状态，缺失的文本资料使用已有 fallback。

## 10. 测试与浏览器验收标准

自动验证：

- metadata adapter 是纯函数模块；
- 新记录只包含允许元数据；
- 禁止调度字段会被过滤；
- 已有旧字段在元数据更新后不变；
- srReviewWord、wordTrack 和可达生产路径不再写旧调度字段；
- 正确、错误、自评、阅读加入生词仍写正式 evidence；
- Reading 新词、普通训练和 flash-card 的 Phase 2B 行为不回退；
- Daily Recommendation、PracticeEngine、AdaptiveReinforcementScheduler 不切换到 memoryItems；
- verify-all 只登记 Phase 2C verifier 一次。

普通 Edge 人工验收：

1. 阅读加入一个唯一新词；
2. 不刷新进入单词训练；
3. 新词正常显示；
4. 点击“认识”后，新词不再停留在 new；
5. 一次“认识”不会直接变成已掌握；
6. 再加入另一个唯一新词；
7. 点击“不认识”后进入需加强；
8. 页面刷新后状态仍然存在；
9. 普通单词练习正确 / 错误后状态正常更新；
10. 单词释义、音标、来源和文章关联仍正常；
11. 没有重复单词；
12. 页面视觉没有变化；
13. 推荐入口没有变化；
14. 收藏逻辑没有变化。

## 11. Phase 2D 明确排除

Phase 2C 不做以下工作：

- 不让 Daily Recommendation 直接读取 memoryItems；
- 不让 PracticeEngine 直接读取 memoryItems；
- 不修改 AdaptiveReinforcementScheduler；
- 不把 focusItems 转成 weaknesses；
- 不修改 MemoryScheduler 算法；
- 不修改 MemoryStateProjector 正式事件语义；
- 不修改 VocabularyMemoryReadModel 分类规则；
- 不修改首页、阅读页视觉、单词训练页视觉、我的页面、收藏、会员或登录；
- 不删除旧 WORDS 存储；
- 不删除 legacy storage key；
- 不清空用户历史数据；
- 不进入 Phase 2D 消费者切换。
