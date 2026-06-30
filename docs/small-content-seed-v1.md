# Small Content Seed v1

## 1. 概述

当前 App 还没有真实用户。

当前目标是生成少量真实内容样例，用于人工验收内容方向。

本轮不是 Content Expansion v1。

本轮不是大规模内容扩展。

- 本轮不会批量生成课程。
- 本轮不会批量生成阅读。
- 本轮不会批量生成单词。
- 本轮不会批量生成练习。
- 不接真实后端。
- 不接真实 API。
- 不接真实 AI。

## 2. 为什么需要 Small Content Seed v1

之前的 Content Style & Schema Standard v1、Small Content Seed Framework v1、Content Pack Registry v1 都是框架，没有真实内容。我们需要先放一小批真实内容样例，让用户判断：

- 像不像亦可说
- 是否太像教材
- 是否太像考试
- 是否太机械
- 是否太复杂
- 中文解释是否舒服
- 英文例句是否自然、能说出口
- 练习是否适合零基础到 A1/A2
- 反馈是否有陪伴感

只有用户对这一小批样例满意，才允许进入 Content Expansion v1。

## 3. 与其他模块的关系

### 与 Content Style & Schema Standard v1 的关系

Small Content Seed v1 的所有内容必须符合 Content Style & Schema Standard v1 的规则。如果用户对内容不满意，应先修改 Content Style & Schema Standard v1 的标准，而不是直接改内容。

### 与 Small Content Seed Framework v1 的关系

Small Content Seed Framework v1 提供了 seed 槽位、评审状态、数量上限。Small Content Seed v1 是第一批填入这些槽位的真实内容，遵守 framework 的 seed limits（course_seed:3 / reading_seed:3 / vocabulary_seed:20 / practice_seed:15 / feedback_seed:12）。

### 与 Content Pack Registry v1 的关系

Small Content Seed v1 的内容通过 Content Pack Registry v1 的 `small_content_seed_pack` 类型注册。`getSeedContentPackRecord()` 返回 pack record，`getSeedContentPackItemRefs()` 返回每个内容项的 item ref（`hasContentBody=true`，因为本轮已有真实内容）。

## 4. 内容数量

内容数量：2 course / 2 reading / 12 vocabulary / 10 practice / 8 feedback。

| 类型 | 数量 | 上限 | 是否超限 |
|------|------|------|----------|
| course | 2 | 3 | 否 |
| reading | 2 | 3 | 否 |
| vocabulary | 12 | 20 | 否 |
| practice | 10 | 15 | 否 |
| feedback | 8 | 12 | 否 |

所有数量均在 Small Content Seed Framework v1 的 seed limits 范围内，没有超过上限。

## 5. 内容难度

所有内容只覆盖 A0 / A1 / A2，没有 B1/B2 长难内容，没有考试型内容。

- A0/A1 阅读：不超过 80 词
- A2 阅读：不超过 120 词
- 句子短，不生硬堆词

## 6. 内容主题

围绕真实生活高频场景，标题用陪伴感表达，不像教材目录：

| # | 类型 | 标题 | 主题 |
|---|------|------|------|
| 1 | course | 今天先会说：我是…… | Meeting someone new |
| 2 | course | 第一次点单：一句话买到想喝的 | At a coffee shop |
| 3 | reading | A Quiet Morning | Morning routine |
| 4 | reading | A Small Coffee Order | Coffee order |

课程步骤明确体现：听懂 → 模仿 → 表达 → 反馈 → 应用。

阅读文章像真实小场景，句子短，A0/A1/A2 难度。

单词围绕两个课程和两篇阅读形成小闭环，部分词用 phrase/expression 形式（如 how much / thank you），更适合开口表达。

## 7. Pack 配置

| 字段 | 值 |
|------|-----|
| packType | `small_content_seed_pack` |
| version | `1.0.0` |
| status | `draft_for_user_review` |
| realContentEnabled | true |
| contentExpansionEnabled | false |
| bulkGenerationEnabled | false |
| requiresUserReview | true |
| approvedForExpansion | false |

明确写：approvedForExpansion=false。

明确写：requiresUserReview=true。

realContentEnabled 可以是 true，因为本轮确实生成少量真实内容。但 contentExpansionEnabled 必须是 false，bulkGenerationEnabled 必须是 false。

## 8. 内容验收标准

1. 所有 course 的 steps 必须包含 listen / imitate / express / feedback / apply。
2. 所有 vocabulary 必须有 example 和 exampleZh。
3. 所有 practice 必须有 feedback。
4. 所有 feedback copy 必须有 nextAction。
5. 所有 course/reading/vocabulary/practice 的 level 只能是 A0/A1/A2。
6. A0/A1 阅读不超过 80 词，A2 阅读不超过 120 词。
7. 内容不能像考试题。
8. explanation 要短。
9. feedback 要鼓励。
10. 不出现大段语法分析。
11. 课程标题要有陪伴感，不像教材目录。
12. 课程步骤要明显体现：听懂 → 模仿 → 表达 → 反馈 → 应用。
13. feedback 以中文鼓励为主，搭配短英文动作提示。
14. feedback 不出现 wrong / failed / bad / incorrect / score too low / grammar mistake 等机械训斥词。
15. 练习标题行动导向（听一听 / 开口说 / 跟读一遍 / 用一用 / 读一读 / 复习一下）。
16. 单词围绕课程和阅读形成小闭环，phrase/expression 要标注 wordType。
17. 每条 feedback copy 必须显式携带 `avoidWords` 字段（反馈文案的 guardrail 元数据）。
18. `message` / `nextAction` 必须通过 `avoidWords` 校验（大小写不敏感，支持多词短语）。
19. 未来扩展 feedback copy 时必须继承该禁词校验。
20. 正式 practice item 中 options-based 选择题不超过 3 个，开口/跟读/场景表达类不少于 6 个，reading 类型选择题不超过 1 个。

## 9. 用户人工验收清单

### User Review Checklist

请用户逐项确认：

- [ ] 是否像亦可说
- [ ] 是否太像教材
- [ ] 是否太像考试
- [ ] 中文解释是否舒服
- [ ] 英文句子是否自然
- [ ] 练习是否有陪伴感
- [ ] 反馈是否愿意让人继续学
- [ ] 难度是否适合 A0/A1/A2
- [ ] 是否可以进入 Content Expansion v1
- [ ] 如果不满意，应该修改哪些标准

### 验收建议

如果以上有任何一项不满意，不要继续扩内容。

如果不满意，先修改 Content Style & Schema Standard v1。

如果满意，才允许进入 Content Expansion v1。

## 10. 反馈文案样例

以下是 8 条反馈文案的 message，中文鼓励为主 + 短英文动作提示，方便用户快速验收：

1. **correct**: "很好，这句已经能开口了。Try it once more."
2. **almost**: "差一点点，慢一点再说一遍。Slowly, you can do it."
3. **pronunciation_hint**: "这个音差一点点，再试一次。Listen and repeat slowly."
4. **try_again**: "没关系，再来一次。You can do this."
5. **streak_encouragement**: "你已经连续学了好几天，继续保持。Keep going."
6. **review_reminder**: "复习一下昨天的词，很快就好。Quick and easy."
7. **seed_review_note**: "这是样例内容，看看感觉对不对。Tell us what you think."
8. **gentle_correction**: "这样说会更自然，再试一次。Try saying it this way."

不出现 wrong / failed / bad / incorrect / score too low / grammar mistake 等机械训斥词。

### avoidWords Guardrail（v1.1）

每条 feedback copy 都显式携带 `avoidWords` 字段，作为反馈文案的 guardrail 元数据：

- `avoidWords` 是统一的 seed feedback 禁词表，至少包含：`wrong` / `failed` / `bad` / `incorrect` / `score too low` / `grammar mistake` / `stupid` / `terrible` / `poor` / `failure`。
- `message` / `nextAction` 必须通过 `avoidWords` 校验（大小写不敏感，支持多词短语如 `score too low`）。
- 未来扩展 feedback copy 时必须继承该禁词校验，不能只加字段不校验，也不能只校验通用禁词而不使用字段。

## 11. 负责范围

Small Content Seed v1 负责：

- 生成 2 个真实课程样例
- 生成 2 篇真实阅读样例
- 生成 12 个真实单词样例
- 生成 10 个真实练习样例
- 生成 8 条真实反馈文案样例
- 提供内容包记录（pack record）
- 提供内容项引用（item refs，`hasContentBody=true`）
- 提供审核摘要（requiresUserReview=true, approvedForExpansion=false）
- 提供验证函数（validateSeedCourse / validateSeedReading / 等）
- 方便用户人工验收内容方向

## 12. 不负责范围

Small Content Seed v1 不负责：

- 不负责大规模内容扩展
- 不负责批量生成课程
- 不负责批量生成阅读
- 不负责批量生成单词
- 不负责批量生成练习题
- 不负责接真实后端
- 不负责接真实 API
- 不负责接真实 AI
- 不负责改 UI
- 不负责改 tab
- 不负责改页面布局
- 不负责默认启用 localStorage
- 不负责默认启用 IndexedDB
- 不负责改会员 / 支付 / 分享 / 补签
- 不负责自动进入 Content Expansion v1

## 13. 下一步

1. 用户人工验收本轮内容样例
2. 如果不满意，先修改 Content Style & Schema Standard v1
3. 如果满意，才允许进入 Content Expansion v1

注意：approvedForExpansion=false，requiresUserReview=true。在用户明确满意之前，不允许进入 Content Expansion v1。
