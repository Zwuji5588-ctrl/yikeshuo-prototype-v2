# Small Content Seed Framework v1

> 状态：Framework Only（只做框架，不生成真实内容）
>
> 关联标准：Content Style & Schema Standard v1（Draft Standard / Reviewable Schema）

## 1. 背景与定位

- 当前 App 还没有真实用户。
- 当前目标是建立少量内容种子框架。
- 本轮只做框架，不生成真实内容。
- 本轮不是 Small Content Seed v1。
- 本轮不是内容扩展。
- 本轮不大规模生成内容。
- 不批量生成课程。
- 不批量生成阅读。
- 不批量生成单词。
- 不批量生成练习。
- 不生成真实反馈文案。
- 不接真实后端。
- 不接真实 API。
- 不接真实 AI。

本框架只规划 seed 内容槽位、seed 类型、seed 数量上限、seed 评审状态、与 Content Style & Schema Standard 的连接，以及是否可进入 Content Expansion 的判断入口。它不生成真实课程、阅读、单词、练习、反馈文案。

## 2. 与 Content Style & Schema Standard v1 的关系

Content Style & Schema Standard v1 是 Draft Standard / Reviewable Schema，定义内容风格与 schema 标准。Small Content Seed Framework 通过 `linkContentStyleStandard(state, standardState)` 与其连接，记录关联标准的版本与草案状态。

后续 Small Content Seed v1 生成少量样例时，必须按 Content Style & Schema Standard v1 的 tone guide、difficulty guide、schema 与 quality checklist 评审。

## 3. Small Content Seed v1 如何接入

Small Content Seed v1 如何接入：

1. 在本框架的 seed slots 中放入少量样例占位。
2. 按 seed review stages 推进评审。
3. 评审不满意则先修改 Content Style & Schema Standard，不继续扩内容。
4. 只有当少量样例被确认满意后，才进入 Content Expansion v1。

## 4. Content Expansion v1 进入门禁

Content Expansion v1 必须等 seed 审核满意后才能进入。本框架默认 `canEnterContentExpansion=false`，由 `checkExpansionReadiness(state)` 判断。不满意则先修改 Content Style & Schema Standard，不继续扩内容。

## 5. seed types

支持的 seed 类型：

- course_seed
- reading_seed
- vocabulary_seed
- practice_seed
- feedback_seed

## 6. seed limits

默认 seed 数量上限（供未来 Small Content Seed v1 使用，本轮不生成）：

- course_seed: 3
- reading_seed: 3
- vocabulary_seed: 20
- practice_seed: 15
- feedback_seed: 12

注意：这是未来 Small Content Seed v1 的数量上限，本轮不要生成这些内容。

## 7. review stages

默认 review stages：

- draft
- internal_review
- user_review
- revise_standard_if_needed
- approved_for_expansion
- rejected

## 8. seed slot 结构

seed slot 是占位结构，不包含真实内容正文（`hasContentBody=false`）。结构字段：

- id
- seedType
- status（draft / pending_review / approved / rejected）
- contentType
- level
- targetSkill
- title
- hasContentBody（始终 false）
- contentBodyRef（始终 null）
- reviewStage
- linkedContentType
- linkedContentId
- createdAt
- updatedAt

## 9. seed review record 结构

seed review record 字段：

- id
- slotId
- seedType
- stage
- reviewer
- verdict
- notes
- needsStandardRevision（boolean）
- createdAt

## 10. seed quality gate 结构

seed quality gate 字段：

- id
- seedType
- stage
- checks（含 tone / difficulty / loop_closure / no_real_content_body）
- passed
- enabled
- createdAt

## 11. expansion readiness 结构

expansion readiness 字段：

- id
- status（not_ready / ready）
- reason
- canEnterContentExpansion（默认 false）
- approvedSlotsByType
- totalApproved
- standardRevisionNeeded
- evaluatedAt

## 12. 负责范围

负责范围：

- seed 内容槽位与类型规划。
- seed 数量上限。
- seed 评审状态与流程。
- seed 与 Content Style & Schema Standard 的连接。
- 是否可进入 Content Expansion 的判断入口。
- 不满意则回退修改标准的记录入口。

## 13. 不负责范围

不负责范围：

- 不生成真实课程 / 阅读 / 单词 / 练习 / 反馈内容。
- 不批量生成内容。
- 不接真实后端 / 真实 API / 真实 AI。
- 不修改业务模块源文件。
- 不新增 tab。
- 不改 UI 与页面布局。
- 不默认启用 localStorage / IndexedDB。
- 不直接决定 Content Expansion 启动（仅给出门禁判断）。
