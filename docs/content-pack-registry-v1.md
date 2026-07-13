# Content Pack Registry v1

## 1. 概述

当前 App 还没有真实用户。

当前目标是建立内容包注册层。

本轮只做 registry，不生成真实内容。

本轮不是 Small Content Seed v1。

本轮不是 Content Expansion v1。

本轮不大规模生成内容。

- 不批量生成课程。
- 不批量生成阅读。
- 不批量生成单词。
- 不批量生成练习。
- 不生成真实反馈文案。
- 不接真实后端。
- 不接真实 API。
- 不接真实 AI。

这是 Small Content Seed v1 前最后一个框架类任务，完成后下一步应进入 Small Content Seed v1。

## 2. 为什么需要 Content Pack Registry

如果没有 Content Pack Registry，明天 Small Content Seed v1 的真实内容可能会被散落到 schema 文件、seed framework 文件、app.js 或页面代码里，后期不好替换、评审、扩展和回滚。

为什么不能把真实内容散落到 app.js / schema / framework 文件里：

- app.js 是主应用逻辑入口，混入真实内容会导致难以评审和回滚。
- schema 文件（Content Style & Schema Standard）只负责定义标准，不应承载具体内容正文。
- framework 文件（Small Content Seed Framework）只负责定义种子槽位和评审流程，不应承载真实内容正文。
- 真实内容需要独立的注册层，统一管理 pack record / item ref / version / source，便于后续替换、扩展和回滚。

Content Pack Registry v1 就是这个统一注册层。它承接：

- Small Content Seed v1 的少量内容包
- 后续 Content Expansion v1 的批量内容包
- 课程内容包
- 阅读内容包
- 单词内容包
- 练习内容包
- 反馈文案内容包

## 3. 与其他模块的关系

### 与 Content Style & Schema Standard v1 的关系

Content Pack Registry 通过 `linkContentStyleStandard` 与 Content Style & Schema Standard v1 建立连接。每个 content pack record 默认 `linkedStandard = "content_style_schema_standard_v1"`，表示 pack 内的内容必须符合该标准。如果标准变更，pack 需要重新评审。

### 与 Small Content Seed Framework v1 的关系

Content Pack Registry 通过 `linkSmallContentSeedFramework` 与 Small Content Seed Framework v1 建立连接。Small Content Seed Framework v1 定义的 seed slots 可以通过 content pack 的 `small_content_seed_pack` 类型注册到 registry，统一管理。每个 pack record 默认 `linkedSeedFramework = "small_content_seed_framework_v1"`。

## 4. Small Content Seed v1 如何使用 content pack

Small Content Seed v1（未来任务）将：

1. 在 Small Content Seed Framework v1 的 seed slots 基础上，创建真实少量内容。
2. 通过 `createContentPackRecord` 将每个 seed 内容注册为 `small_content_seed_pack` 类型的 pack。
3. 通过 `createContentPackItemRef` 为 pack 内的具体内容项创建 item ref（初始 `hasContentBody=false`）。
4. 通过 `registerContentPack` 将 pack 注册到 registry state。
5. 通过 `addContentPackItemRef` 将 item ref 添加到对应 pack。
6. 审核通过后，item ref 的 `hasContentBody` 可设为 true，`contentBodyRef` 指向真实内容正文。

注意：本轮 Content Pack Registry v1 不创建真实内容正文。默认 `contentBodyCount=0`、`hasContentBody=false`、`contentBodyRef=null`。

## 5. Content Expansion v1 如何使用 content pack

Content Expansion v1（未来任务，需等 Small Content Seed v1 审核满意后才能进入）将：

1. 在 Small Content Seed v1 审核通过的 seed 内容基础上，批量扩展内容。
2. 通过 `createContentPackRecord` 将批量内容注册为 `content_expansion_pack` 类型的 pack。
3. 通过 `createExpansionPackPlan` 创建扩展计划。
4. 通过 `checkContentPackReadiness` 检查是否可以进入 Content Expansion。

注意：当前 `checkContentPackReadiness` 默认返回 `canEnterContentExpansion=false`，因为 registry 是 framework-only，没有真实内容。必须等 Small Content Seed v1 审核满意后才能开启。

## 6. Content Pack Types

支持以下 8 种 content pack 类型：

| # | pack type | 说明 |
|---|-----------|------|
| 1 | `small_content_seed_pack` | Small Content Seed v1 的少量内容包 |
| 2 | `content_expansion_pack` | Content Expansion v1 的批量内容包 |
| 3 | `course_lesson_pack` | 课程内容包 |
| 4 | `reading_article_pack` | 阅读内容包 |
| 5 | `vocabulary_item_pack` | 单词内容包 |
| 6 | `practice_item_pack` | 练习内容包 |
| 7 | `feedback_copy_pack` | 反馈文案内容包 |
| 8 | `review_item_pack` | 复习项内容包 |

## 7. Content Pack Statuses

支持以下 9 种 pack 状态：

| # | status | 说明 |
|---|--------|------|
| 1 | `registry_only` | 仅注册占位，无真实内容（默认） |
| 2 | `planned` | 已规划 |
| 3 | `draft` | 草稿 |
| 4 | `under_review` | 审核中 |
| 5 | `approved` | 审核通过 |
| 6 | `rejected` | 审核拒绝 |
| 7 | `ready_for_seed` | 准备进入 seed |
| 8 | `ready_for_expansion` | 准备进入 expansion |
| 9 | `archived` | 已归档 |

## 8. Content Pack Record 结构

| 字段 | 类型 | 默认值 | 说明 |
|------|------|--------|------|
| id | string | 自动生成 | pack 唯一标识 |
| packType | string | `small_content_seed_pack` | pack 类型 |
| title | string | `""` | pack 标题 |
| status | string | `registry_only` | pack 状态 |
| version | string | `1.0.0` | pack 版本 |
| itemCount | number | 0 | pack 内 item 数量 |
| contentBodyCount | number | 0 | 真实内容正文数量（必须为 0） |
| linkedStandard | string | `content_style_schema_standard_v1` | 关联标准 |
| linkedSeedFramework | string | `small_content_seed_framework_v1` | 关联种子框架 |
| source | string | `content_pack_registry_v1` | 来源 |
| createdAt | string | ISO 时间 | 创建时间 |
| updatedAt | string | ISO 时间 | 更新时间 |

注意：默认 `contentBodyCount` 必须是 0。本轮不创建真实内容正文。

## 9. Content Pack Item Ref 结构

| 字段 | 类型 | 默认值 | 说明 |
|------|------|--------|------|
| id | string | 自动生成 | item ref 唯一标识 |
| packId | string | `""` | 所属 pack id |
| itemType | string | `""` | item 类型 |
| itemId | string | `""` | item 标识 |
| status | string | `registry_only` | item 状态 |
| hasContentBody | boolean | false | 是否有真实内容正文（必须为 false） |
| contentBodyRef | null | null | 真实内容正文引用（必须为 null） |
| source | string | `content_pack_registry_v1` | 来源 |
| createdAt | string | ISO 时间 | 创建时间 |

注意：默认 `hasContentBody` 必须是 false。默认 `contentBodyRef` 必须是 null。

## 10. Version Record 结构

| 字段 | 类型 | 默认值 | 说明 |
|------|------|--------|------|
| id | string | 自动生成 | version record 唯一标识 |
| packId | string | `""` | 所属 pack id |
| version | string | `1.0.0` | 版本号 |
| changeType | string | `initial` | 变更类型 |
| notes | string | `""` | 备注 |
| source | string | `content_pack_registry_v1` | 来源 |
| createdAt | string | ISO 时间 | 创建时间 |

## 11. Source Record 结构

| 字段 | 类型 | 默认值 | 说明 |
|------|------|--------|------|
| id | string | 自动生成 | source record 唯一标识 |
| packId | string | `""` | 所属 pack id |
| sourceType | string | `framework_only` | 来源类型 |
| origin | string | `content_pack_registry_v1` | 来源模块 |
| isRealContent | boolean | false | 是否真实内容（必须为 false） |
| source | string | `content_pack_registry_v1` | 来源 |
| createdAt | string | ISO 时间 | 创建时间 |

## 12. Seed Pack Plan 结构

| 字段 | 类型 | 默认值 | 说明 |
|------|------|--------|------|
| id | string | 自动生成 | plan 唯一标识 |
| planType | string | `seed_pack_plan` | 计划类型 |
| packTypes | array | 全部 pack types | 涉及的 pack 类型 |
| targetPackCount | number | 0 | 目标 pack 数量 |
| status | string | `planned` | 计划状态 |
| linkedSeedFramework | string | `small_content_seed_framework_v1` | 关联种子框架 |
| linkedStandard | string | `content_style_schema_standard_v1` | 关联标准 |
| source | string | `content_pack_registry_v1` | 来源 |
| createdAt | string | ISO 时间 | 创建时间 |

## 13. Expansion Pack Plan 结构

| 字段 | 类型 | 默认值 | 说明 |
|------|------|--------|------|
| id | string | 自动生成 | plan 唯一标识 |
| planType | string | `expansion_pack_plan` | 计划类型 |
| packTypes | array | 全部 pack types | 涉及的 pack 类型 |
| targetPackCount | number | 0 | 目标 pack 数量 |
| status | string | `planned` | 计划状态 |
| linkedSeedFramework | string | `small_content_seed_framework_v1` | 关联种子框架 |
| linkedStandard | string | `content_style_schema_standard_v1` | 关联标准 |
| source | string | `content_pack_registry_v1` | 来源 |
| createdAt | string | ISO 时间 | 创建时间 |

## 14. 默认 State 结构

| 字段 | 类型 | 默认值 | 说明 |
|------|------|--------|------|
| stateType | string | `content_pack_registry` | 状态类型 |
| version | string | `1.0.0` | 版本 |
| status | string | `registry_only` | 状态 |
| contentGenerationEnabled | boolean | false | 内容生成开关 |
| contentExpansionEnabled | boolean | false | 内容扩展开关 |
| bulkGenerationEnabled | boolean | false | 批量生成开关 |
| realContentEnabled | boolean | false | 真实内容开关 |
| packs | array | `[]` | pack 记录列表 |
| itemRefs | array | `[]` | item ref 列表 |
| versionRecords | array | `[]` | version record 列表 |
| sourceRecords | array | `[]` | source record 列表 |
| seedPackPlans | array | `[]` | seed pack plan 列表 |
| expansionPackPlans | array | `[]` | expansion pack plan 列表 |
| linkedSystems | array | 7 个系统 | 关联系统列表 |
| summary | object | 见下 | 摘要 |
| source | string | `content_pack_registry_v1` | 来源 |
| lastUpdatedAt | string | ISO 时间 | 最后更新时间 |

summary 结构：
- totalPacks: 0
- totalItemRefs: 0
- totalSeedPackPlans: 0
- totalExpansionPackPlans: 0
- realContentEnabled: false
- canEnterContentExpansion: false

## 15. 负责范围

Content Pack Registry v1 负责：

- 提供 content pack record 的创建与注册
- 提供 content pack item ref 的创建与注册
- 提供 version record 的创建
- 提供 source record 的创建
- 提供 seed pack plan / expansion pack plan 的创建
- 提供 pack 的查询（按 id / 按 type / 列出全部）
- 提供 item ref 的查询（按 packId）
- 提供 readiness 检查（`checkContentPackReadiness`，默认 `canEnterContentExpansion=false`）
- 提供与 Content Style & Schema Standard v1 的连接入口
- 提供与 Small Content Seed Framework v1 的连接入口
- 提供默认 state 创建与校验

## 16. 不负责范围

Content Pack Registry v1 不负责：

- 不负责生成真实课程内容
- 不负责生成真实阅读内容
- 不负责生成真实单词内容
- 不负责生成真实练习题内容
- 不负责生成真实反馈文案内容
- 不负责创建真实 content body
- 不负责接真实后端
- 不负责接真实 API
- 不负责接真实 AI
- 不负责改 UI
- 不负责改 tab
- 不负责改页面布局
- 不负责默认启用 localStorage
- 不负责默认启用 IndexedDB

默认 packs 可以为空或 registry-only 占位，但不能包含真实内容正文。

## 17. 下一步

这是 Small Content Seed v1 前最后一个框架类任务，完成后下一步应进入 Small Content Seed v1。

Small Content Seed v1 将在 Small Content Seed Framework v1 + Content Pack Registry v1 的基础上，生成少量真实种子内容，并通过 content pack 注册层统一管理。

注意：Content Expansion v1 必须等 Small Content Seed v1 审核满意后才能进入。不满意则先修改 Content Style & Schema Standard，不继续扩内容。
