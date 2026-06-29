# Content Style & Schema Standard v1

> 状态：Draft Standard / Reviewable Schema（草案，可评审、可修改、可推翻）
>
> This standard is a draft baseline and must be validated by Small Content Seed v1 before any bulk Content Expansion v1.

当前目标是建立内容风格与 schema 的第一版草案，用于后续 Small Content Seed v1 生成少量样例并评审。它不是最终内容标准，也不是批量内容生成依据。只有经过少量样例验证并确认满意后，才能进入 Content Expansion v1。

## 1. 背景与定位

- 当前 App 还没有真实用户。
- 当前目标是建立内容风格与 schema 标准，不是内容扩展。
- 本轮不是内容扩展。
- 本轮不大规模生成内容。
- 不批量生成课程。
- 不批量生成阅读。
- 不批量生成单词。
- 不批量生成练习。
- 不接真实后端。
- 不接真实 API。
- 不接真实 AI。

这是一版可评审、可修改、可推翻的内容标准草案。本轮输出的 tone guide、difficulty guide、schema、samples 都不是最终标准。后续必须经过 Small Content Seed v1 的少量真实样例验证。如果 Small Content Seed v1 中发现内容不像"亦可说"、太像教材、太像考试、太机械、太复杂、太不自然，必须先回头修改 Content Style & Schema Standard，而不是继续扩内容。只有当 Small Content Seed v1 的课程、阅读、单词、练习、反馈文案样例被确认满意后，才能进入 Content Expansion v1。Small Content Seed v1 验证后才能进入 Content Expansion v1。不满意则先修改标准，不继续扩内容。本轮不要把标准写成不可修改的最终规则。

## 2. 产品与用户

- 产品定位：陪伴式英语成长 App。
- 目标用户：国内零基础到 B2。
- 非应试导向。

## 3. 内容闭环

每个内容都要服务闭环：听懂 → 模仿 → 表达 → 反馈 → 应用。

- 每个内容都要能被验证难度。
- 每个内容都要能映射到练习、复习、错题或成长摘要。

## 4. tone guide

tone guide（默认风格指南）要点：

- 中文解释要短、清楚、鼓励型。
- 英文句子要自然、可说出口。
- 不要过度学术化。
- 不要考试培训口吻。
- 不要堆太多语法术语。
- 不要自由对话型高消耗 AI 内容。

默认 tone guide 由 `getDefaultToneGuide()` 提供，挂载对象 `window.ContentStyleSchemaStandard`。

## 5. difficulty guide

difficulty guide（难度指南）要点：

- 难度区间仅 A0 / A1 / A2 / B1 / B2。
- 每个内容都要能被验证难度。
- 每个内容都要能映射到练习、复习、错题或成长摘要。

默认 difficulty guide 由 `getDefaultDifficultyGuide()` 提供。

## 6. course lesson schema

course lesson schema 必填字段：id、title、level、scenario、targetSkill、objective、steps、keySentences、vocabularyRefs、practiceRefs、feedbackRules、estimatedMinutes、styleCompliance。

由 `getCourseContentSchema()` 提供。

## 7. reading article schema

reading article schema 必填字段：id、title、level、topic、wordCountRange、text、keyVocabulary、comprehensionChecks、speakingPrompt、styleCompliance。

由 `getReadingContentSchema()` 提供。

## 8. vocabulary item schema

vocabulary item schema 必填字段：id、word、level、meaningZh、example、exampleZh、pronunciationHint、usageNote、sourceType、reviewTags、styleCompliance。

由 `getVocabularyItemSchema()` 提供。

## 9. practice item schema

practice item schema 必填字段：id、type、level、skill、prompt、options、answer、explanation、feedback、linkedContentType、linkedContentId、styleCompliance。

由 `getPracticeItemSchema()` 提供。

## 10. feedback copy schema

feedback copy schema 必填字段：id、feedbackType、tone、trigger、message、nextAction、avoidWords、styleCompliance。

由 `getFeedbackCopySchema()` 提供。

## 11. content quality checklist

content quality checklist（内容质量检查清单）默认项：

- 中文解释短、清楚、鼓励型。
- 英文句子自然、可说出口。
- 难度落在 A0-B2。
- 可映射到练习或复习。
- 服务听懂→模仿→表达→反馈→应用闭环。

由 `createContentQualityChecklist()` 提供。

## 12. 少量标准样例（不是内容扩展）

本轮只放少量标准样例，用于评审，不是内容扩展：

- course lesson sample：最多 2 个。
- reading article sample：最多 2 个。
- vocabulary item sample：最多 8 个。
- practice item sample：最多 6 个。
- feedback copy sample：最多 6 个。

不要超过这个数量。本轮样例由模块内置 `getDefaultSamples()` 提供。

## 13. 与 Reading Module Framework 的关系

Content Style & Schema Standard 不修改 Reading Module Framework 源文件。Reading Module Framework 后续按本标准生成 reading article 样例（在 Small Content Seed v1 阶段），内容须符合 reading article schema 与 tone/difficulty guide。

linkedSystems 中以 `reading_module_framework` 标记此关系。

## 14. 与 Practice Module Framework 的关系

Content Style & Schema Standard 不修改 Practice Module Framework 源文件。Practice Module Framework 后续按本标准生成 practice item 样例，内容须符合 practice item schema，并映射到练习、复习、错题。

linkedSystems 中以 `practice_module_framework` 标记此关系。

## 15. 与 Vocabulary & Review Framework 的关系

Content Style & Schema Standard 不修改 Vocabulary & Review Framework 源文件。Vocabulary & Review Framework 后续按本标准生成 vocabulary item 样例，内容须符合 vocabulary item schema 与 reviewTags 约定。

linkedSystems 中以 `vocabulary_review_framework` 标记此关系。

## 16. 与 User Data Binding 的关系

Content Style & Schema Standard 不修改 User Data Binding 源文件。User Data Binding 负责把内容相关状态（如 vocabulary_review、reading_progress、practice_activity）绑定到 Local Persistence Adapter。本标准不直接调用真实后端或真实 AI。

linkedSystems 中以 `user_data_binding` 标记此关系。

## 17. 后续 Small Content Seed v1 如何接入

后续 Small Content Seed v1 如何接入：

1. 按 course / reading / vocabulary / practice / feedback 的 schema 各生成少量样例。
2. 用本标准的 tone guide、difficulty guide、quality checklist 评审。
3. 评审不满意则先修改本标准，不进入 Content Expansion v1。
4. 样例数量仍受本轮上限约束。

## 18. 后续 Content Expansion v1 如何接入

后续 Content Expansion v1 如何接入：

1. 必须在 Small Content Seed v1 评审通过后才启动。
2. contentExpansionEnabled 仍默认 false，需显式开启。
3. bulkGenerationEnabled 仍默认 false，不批量生成。
4. 扩展内容仍须符合 schema 与 tone/difficulty guide。

## 19. 负责范围

负责范围：

- 内容风格标准（tone / difficulty）。
- 内容 schema（course / reading / vocabulary / practice / feedback）。
- 少量标准样例（不超过上限）。
- 质量检查清单。
- 与各业务系统的关系说明。

## 20. 不负责范围

不负责范围：

- 不批量生成内容。
- 不接真实后端 / 真实 API / 真实 AI。
- 不修改业务模块源文件。
- 不新增 tab。
- 不改 UI 与页面布局。
- 不默认启用 localStorage / IndexedDB。
- 不写最终不可修改规则。
