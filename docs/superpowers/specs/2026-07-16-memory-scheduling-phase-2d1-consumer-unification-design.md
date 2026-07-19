# Memory Scheduling Phase 2D-1 Consumer Unification Design

项目：yikeshuo-prototype-v2

父基线：`codex/memory-phase2c-legacy-write-cutover` at `a20cde1d5ca3d76695d7e9ed8e797eb265da8cf5`

## 1. 当前问题

Phase 2A 建立了正式 vocabulary evidence，Phase 2B 让词汇训练页和 `srGetDueWords()` 改读 `VocabularyMemoryReadModel`，Phase 2C 停止生产 UI 新写旧 WORDS 调度字段。剩余风险在下游消费者：部分统计、成长、上下文和强化资源仍直接或间接把旧 `WORDS` 字段、`weakWords` 或 `LearningState.weaknesses` 中的 vocabulary 弱点当作正式词汇学习状态。

正式词汇状态只能来自：

- `LearningState.memoryItems`
- `VocabularyMemoryReadModel`
- `MemoryStateProjector`
- `MemoryScheduler`

旧 `WORDS` 只能提供文本、释义、音标、来源、文章和课程关联等展示元数据，不再提供 due、focus、mastered、reviews、struggles、box、nextReviewAt、userTracked、lastSeen 或 lastCompletedAt。

## 2. 消费者完整审计表

| 分类 | 文件 / 函数 | 当前输入 | 当前旧字段或并行状态 | 输出给谁 | 生产可达 | Phase 2D-1 处理 | 建议新输入 | 风险 | Verifier |
|---|---|---|---|---|---|---|---|---|---|
| A | `js/system/runtime-progress-summary.js / computeVocabularyScore()` | `STORE.getJSON("yks_words")` | `reviews`, `struggles`, 词条总数 | `abilityGrowth.vocabulary`、首页/Profile 成长值 | 是 | 必须切换 | `VocabularyMemoryReadModel` 聚合：mastered、learning、focus、due、new | 旧 reviews/struggles 在 Phase 2C 后不再更新，分数会停滞 | `verify-memory-scheduling-phase-2d1.mjs` |
| A | `js/system/runtime-progress-summary.js / getVocabularyStats()` | `STORE.getJSON("yks_words")` | 词条总数 | `vocabularyLearnedCount`、首页/Profile 词汇数量 | 是 | 必须改名或明确口径 | read model 的 `trackedItems.length`，必要时保留 `vocabularyEntryCount` 展示元数据 | 词条数量不能冒充已掌握数量 | `verify-runtime-progress-summary-memory-consumers.mjs` |
| A | `app.js / buildHomeViewModel()` | `RuntimeProgressSummary` + `STORE.KEYS.WORDS` fallback | 词条总数 fallback | 首页学习概览 | 是 | 必须移除旧 fallback | 只消费 summary 中统一词汇统计 | summary 缺失时不应回退旧 WORDS 调度 | app-wide linkage verifier |
| A | `app.js / syncHomeProgress()` | `STORE.KEYS.WORDS` | 词条总数、`lastSeen` 推算今日分钟 | 首页旧进度数字 | 是 | 必须切换或冻结旧 DOM | RuntimeProgressSummary；词汇分钟来自 evidence/activity，不来自 WORDS.lastSeen | `lastSeen` 已不再写，今日分钟会归零或假旧 | Profile/Home runtime verifier |
| A | `app.js / syncShareStats()` | `STORE.KEYS.WORDS` | 词条总数、`practiceCount` | 学习记录分享页 | 是 | 必须切换 | RuntimeProgressSummary + read model tracked/mastered stats | 分享页可能继续展示旧“掌握词汇” | share/profile verifier |
| A | `app.js / GrowthRecord.recordScore("vocabulary", Object.keys(updatedStore).length)` | WORDS metadata count | 词条总数 | 成长记录 vocabulary 曲线 | 是 | 必须改口径 | read model tracked count 或 vocabulary evidence count，并在 UI 标注为词汇量 | 当前是词条数量，不是已掌握数量 | growth verifier |
| A | `js/system/learning-context-linker.js / buildCurrentLearningContext()` | `PracticeEngine.getPracticeResourcePool(state)`、课程词、错题 | `state.weakChunks`、`state.weaknesses` 间接 vocabulary 弱点 | 核心训练、趣味训练、阅读推荐上下文 | 是 | 增加 read model 投影字段 | `vocabularyFocusItems`, `vocabularyDueItems`, `vocabularyNewItems` from read model | focus 仅代表词汇记忆薄弱，不代表全域 weaknesses | learning-context verifier |
| A | `js/engines/reinforcement-engine.js / getMemorySchedule()` | `LearningState.weakChunks`, `weaknesses`, evidence, review hooks | vocabulary weakness 仍来自 `LearningState.weaknesses` | memory schedule resource candidates | 是 | 增加 vocabulary candidates 读取 read model，但不接 UI 推荐 | `VocabularyMemoryReadModel` 生成 data-only candidates | 不得改 Daily Recommendation 或练习页主推荐 | reinforcement schedule verifier |
| A | `js/engines/reinforcement-engine.js / candidatesFromWeakChunks()` | `weakChunks`, `weaknesses` | `weakness.type === "vocabulary"` | word candidate | 是 | vocabulary 分支切为 read model focus/due，保留非词汇 weakChunks | read model `focusItems` / `dueItems` | weakWords 与 focus 双状态重复 | reinforcement verifier |
| A | `js/engines/practice-engine.js / getPracticeResourcePool()` | `ReinforcementEngine.getMemorySchedule(state)` | 间接消费 weakChunks/weaknesses | resource pool data-only 输出 | 是 | 只随 ReinforcementEngine data source 变化，不改推荐入口 | unchanged API, schedule summary from read model | 属于资源池，不是主推荐 UI | practice-resource verifier |
| B | `js/engines/practice-engine.js / getRecommendations()` | `LearningState.pendingRescuePacks`, `weakChunks`, `weaknesses` | typed vocabulary weakness | 练习页今日强化推荐 | 是 | 留到 Phase 2D-2 | 未来由统一队列/推荐层消费 read model | 现在切会改变推荐入口 | Phase 2D-2 verifier |
| B | `app.js / buildDailyRecommendationPlan()` and `goTodayRecommendation()` | PracticeEngine/Daily plan | 间接旧 weakness 推荐 | 首页/练习主卡 | 是 | 留到 Phase 2D-2 | 统一强化推荐队列 | 本阶段禁止改主推荐 | daily recommendation verifier |
| B | `js/domain/practice/adaptive-reinforcement-scheduler.js` | reassessment state | adaptive queue | 练习首页主卡和复测入口 | 是 | 留到 Phase 2D-2 | 统一 recommendation consumer | 本阶段排除 UI 接线 | adaptive verifier |
| C | `app.js / reading helpers` | `STORE.KEYS.WORDS` keys | known words set | 阅读难度/生词预估 | 是 | 可保留 | WORDS metadata keys | 这是展示/识别已保存词，不是调度 | reading verifier |
| C | `app.js / buildVocabDeckFromItems()` | read model items + legacy metadata | `box` only through `srNextReviewLabel` fallback | 单词卡展示 | 是 | 可保留展示 fallback，后续可清理 | item.nextReviewAt + category | 不得用于写入 | vocabulary verifier |
| C | `app.js / Word Match` | `STORE.KEYS.WORD_MATCH.mastered` | game-local mastered | 单词消消乐统计 | 是 | 可保留 | game state | 非 memory mastered | word-match verifier |
| C | `app.js / ErrorBook` | `ERRORBOOK.errors[].mastered` | error-book local mastered | 错题本 | 是 | 可保留 | error-book state | 非词汇调度 | errorbook verifier |
| D | `js/domain/memory/memory-legacy-word-migration.js` | old WORDS snapshots | box/reviews/struggles/nextReviewAt/mastered | legacy synthetic evidence | 是，启动迁移 | 保留 | legacy adapter only | 不可删除，否则旧用户丢迁移 | Phase 1/2C verifiers |
| D | `app.js / startup syncLegacyWordMemory()` | `STORE.KEYS.WORDS` | legacy snapshot | memory projection migration | 是 | 保留 | migration boundary | 已 cutover 词不双计 | Phase 2A/2C verifiers |
| E | `scripts/*` | fixtures | old fields in tests | verifier | 否 | 按新契约调整 | fixture memoryItems | 不可删除断言 | verify-all runner |
| E | `docs/*` | historical docs | old terms | docs | 否 | 保留历史描述，新增设计说明 | n/a | legacy naming guard 另管 | docs audit |
| F | `app.js / weakWords global` | in-memory weak words | manual `weakWords` | legacy weakpoint UI text | 少量可达但不再正式驱动词汇调度 | 不作为 vocabulary authority；实现时可冻结或只展示 | read model focus summary for vocabulary-only labels | 和 focusItems 形成双状态 | weakpoint verifier |

## 3. 调用链

当前关键链路：

```text
LearningState.memoryItems
  -> VocabularyMemoryReadModel
  -> getVocabularyTrainingState / srGetDueWords / word-practice
```

仍需统一的下游链路：

```text
RuntimeProgressSummary.computeVocabularyScore
  -> abilityGrowth.vocabulary
  -> Home/Profile/Growth display

LearningContextLinker.buildCurrentLearningContext
  -> PracticeEngine.getPracticeResourcePool
  -> ReinforcementEngine.getMemorySchedule
  -> curriculum/resource-pool candidates
```

暂不处理链路：

```text
PracticeEngine.getRecommendations
  -> Daily Recommendation / 今日强化推荐
  -> AdaptiveReinforcementScheduler UI entry
```

## 4. 旧状态与正式状态对照

| 旧来源 | 旧含义 | 正式来源 | Phase 2D-1 映射 |
|---|---|---|---|
| `WORDS.reviews > 0` | 已复习/可计入掌握评分 | `memoryItem.attemptCount`, `successCount`, `status` | 统计使用 read model tracked + mastered/focus/due；能力分可用 success/failure 聚合 |
| `WORDS.struggles > 0` | 需加强/部分掌握 | `status === "focus"` | 只表示词汇记忆 focus，不代表全部 weaknesses |
| `WORDS.box` | Leitner 盒 | `MemoryScheduler` interval state | 不再消费 |
| `WORDS.nextReviewAt` | 待复习时间 | `memoryItem.nextReviewAt` | 由 read model 动态派生 due |
| `WORDS.mastered` | 旧已掌握 | `status === "mastered"` | mastered 到期仍由 read model 分类 |
| `weakWords` | 旧词汇弱点数组 | read model `focusItems` | 不能并列作为正式词汇弱点 |
| `LearningState.weaknesses[type=vocabulary]` | typed vocabulary weakness | read model focus/due candidates | 2D-1 资源池可读，2D-2 推荐入口再切 |

## 5. 推荐架构

### 方案 A：消费者直接调用 VocabularyMemoryReadModel

优点：最少新增模块；沿用 Phase 2B 已验证分类；避免平行状态。缺点：每个消费者需要自己做聚合，容易重复计数规则。适合词汇训练页和少量直接统计。

### 方案 B：新增统一 VocabularyMemoryConsumerProjection

优点：把统计、资源池、强化候选所需的聚合放在一个纯读层；消费者不自行解释 memoryItems；便于 verifier 锁定边界。缺点：新增一个薄模块，需要清楚声明它不是新引擎、不拥有状态、不写入。

### 方案 C：每个消费者自行读取 memoryItems

优点：短期局部改动简单。缺点：会重新产生多套 status 解释，违背 Phase 2B/2C 的统一目标。禁止采用。

推荐：方案 B 为主、方案 A 为基础。保留 `VocabularyMemoryReadModel` 为唯一分类器；新增一个薄的、纯读的 `VocabularyMemoryConsumerProjection` 只做聚合和消费者视图，例如 vocabulary stats、ability score input、reinforcement candidate input。禁止新增 `MemoryEngine`、`ReviewEngine` 或 `VocabularyReviewEngine`。

## 6. 数据流

```text
Learning Evidence
  -> MemoryStateProjector
  -> LearningState.memoryItems
  -> VocabularyMemoryReadModel
  -> VocabularyMemoryConsumerProjection
       -> RuntimeProgressSummary vocabulary stats
       -> LearningContextLinker vocabulary context
       -> ReinforcementEngine data-only memory schedule candidates
       -> PracticeEngine resource pool
```

旧 WORDS 仅在 read model 构建时补充 text、meaning、phonetic、source、articleId、lessonId、courseId。

## 7. 消费者迁移顺序

1. 新增纯读 consumer projection，输入 read model projection，输出 stats 和 candidate-friendly arrays。
2. `RuntimeProgressSummary.getVocabularyStats()` 改读 projection，区分 `vocabularyTrackedCount`、`vocabularyMasteredCount`、`vocabularyFocusCount`、`vocabularyDueCount`、`vocabularyNewCount`。
3. `RuntimeProgressSummary.computeVocabularyScore()` 改用 mastered/focus/learning/new 聚合，不读 `WORDS.reviews/struggles`。
4. `app.js` 首页、Profile、分享页中的 WORDS fallback 改为 RuntimeProgressSummary 输出。
5. `LearningContextLinker.buildCurrentLearningContext()` 增加 `vocabularyMemory` 投影字段，不把 focus 直接塞入 `weakChunks`。
6. `ReinforcementEngine.getMemorySchedule()` 增加 read model vocabulary candidates，保留非词汇 weakChunks、pending rescue、review hooks、recall network。
7. `PracticeEngine.getPracticeResourcePool()` 通过现有 `getMemorySchedule()` 接收统一 candidates，不改 `getRecommendations()`。

## 8. 向后兼容边界

- `syncLegacyWordMemory()` 继续保留，服务旧用户迁移。
- `WORDS` metadata 继续补充显示文本。
- `LearningState.weaknesses` 中非 vocabulary 弱点继续用于 pronunciation、grammar、listening 等消费者。
- vocabulary typed weakness 不再作为正式词汇记忆状态，但历史记录可以保留显示。
- 若 `VocabularyMemoryReadModel` 不可用，统计返回 0 和空数组，不回退到旧 WORDS 调度字段。

## 9. 失败降级

- read model 缺失：RuntimeProgressSummary 返回 0 词汇状态；不制造旧 due/focus/mastered。
- memoryItems 缺失：消费者显示空词汇记忆状态；legacy migration 可在后续启动同步重建。
- legacy metadata 缺失：候选保留 itemKey/text fallback；不丢 memory item。
- ReinforcementEngine 中 vocabulary candidates 构建失败：跳过 vocabulary memory candidates，非词汇候选照常生成。

## 10. Verifier 设计

新增或调整 verifier：

1. `verify-memory-scheduling-phase-2d1.mjs`
2. `verify-runtime-progress-summary-memory-consumers.mjs`
3. 调整 `verify-app-wide-feature-linkage-runtime.mjs`
4. 调整 `verify-practice-resource-pool-binding.mjs`
5. 调整 `verify-architecture-verification-guard.mjs`
6. 调整 `verify-verify-all-runner.mjs`

必须覆盖：

- RuntimeProgressSummary 不读取 `WORDS.reviews/struggles/box/nextReviewAt/mastered`。
- vocabulary ability score 来自 read model / consumer projection。
- `vocabularyLearnedCount` 不把词条总数冒充已掌握数。
- 首页/Profile/share 不回退到 `STORE.KEYS.WORDS` 调度字段。
- LearningContextLinker 暴露 vocabulary memory projection，但不把 focusItems 注入 `weakChunks`。
- ReinforcementEngine 可以生成 data-only vocabulary memory candidates。
- PracticeEngine resource pool 能消费这些 candidates。
- Daily Recommendation、PracticeEngine 顶层推荐、AdaptiveReinforcementScheduler UI 接线未切换。
- 不新增 MemoryEngine / ReviewEngine / VocabularyReviewEngine。
- 旧 migration adapter 仍保留。

## 11. 浏览器验收范围

只验收数据一致性，不改视觉：

1. 阅读加入新词后，Profile/Home 词汇统计不显示为已掌握。
2. 词汇练习正确/错误后，成长统计变化来自 memory 状态。
3. focus 词进入资源池或强化数据候选，但不改变今日强化推荐入口。
4. 首页、Profile、分享页刷新后不出现旧 reviews/struggles 造成的假统计。
5. 普通单词训练页 Phase 2B 行为保持不变。

## 12. Phase 2D-2 明确排除

本阶段不修改：

- Daily Recommendation 主计划；
- PracticeEngine `getRecommendations()` 顶层推荐入口；
- 练习页“今日强化推荐”主卡；
- AdaptiveReinforcementScheduler 的 UI 接线；
- 统一强化候选排序和任务轮换；
- 首页、Profile、阅读或练习视觉；
- MemoryScheduler 算法；
- MemoryStateProjector evidence 语义。

## 13. 文件级实施范围

预计修改：

- `js/domain/memory/vocabulary-memory-consumer-projection.js`（新增，纯读）
- `index.html`（加载顺序）
- `js/system/runtime-progress-summary.js`
- `js/system/learning-context-linker.js`
- `js/engines/reinforcement-engine.js`
- `js/engines/practice-engine.js`（仅 resource pool 边界）
- `app.js`（移除首页/Profile/share 的旧 WORDS fallback）
- Phase 2D-1 verifier 与 verify-all 登记

不修改：

- `js/domain/memory/memory-scheduler.js`
- `js/domain/memory/memory-state-projector.js`
- `js/domain/practice/adaptive-reinforcement-scheduler.js`
- Profile、首页、阅读、练习视觉结构和 CSS。

## 14. 风险与回滚点

- 最大风险是把 `focusItems` 误当作所有 weaknesses，导致推荐入口提前切换。回滚点：只保留 RuntimeProgressSummary 切换，撤回 ReinforcementEngine vocabulary candidates。
- 第二风险是词条数与已掌握数混淆。回滚点：保留 `vocabularyEntryCount` 作为展示元数据，同时新增明确 `vocabularyMasteredCount`。
- 第三风险是 dirty-worktree 范围 verifier 对新增模块敏感。回滚点：只调整中央架构边界，不给旧 verifier 增加特定任务 allowlist。

## 15. 设计自检

- 每个 A 类消费者都有明确新数据源。
- 每个 B 类消费者留到 Phase 2D-2。
- 没有消费者自行解释 `nextReviewAt`。
- 没有重新依赖 legacy WORDS 调度字段。
- 没有改变 MemoryScheduler。
- 没有改变 evidence 语义。
- 没有引入平行状态系统。
- 设计范围可在一次 Phase 2D-1 实现中完成。
