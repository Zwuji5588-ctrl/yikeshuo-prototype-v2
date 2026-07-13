# App Feature Completion Roadmap v1

> 建立「亦可说」完整 App 上架前的功能完成路线图。
> 本路线图用于规划 App 上架前的功能完成路径，不作为唯一的现有功能统计来源。

---

## 1. 当前项目状态

### 1.1 已完成稳定点

| # | 稳定点 | 说明 |
|---|--------|------|
| 1 | App Framework Map | App 整体框架地图，定义 4 tab 与页面层级 |
| 2 | Course Content System | 课程内容系统，7 步课程结构与 schema |
| 3 | Seven-Step Lesson Runner | 七步课程流程执行器 |
| 4 | Speech Capability Adapter | 语音能力适配层（mock + 讯飞占位） |
| 5 | User Data System | 用户数据系统（mock store） |
| 6 | Content Resource System | 内容资源系统（manifest + registry） |
| 7 | Growth Motivation System | 成长激励系统（XP / 徽章 / 连续打卡） |
| 8 | Entitlement Monetization System | 权限会员系统（免费/会员/终身 + 支付占位） |
| 9 | App System Integration Contracts | App 系统集成契约 |
| 10 | App Runtime Bootstrap | App 运行时启动框架 |
| 11 | Lesson Session Shell | 课程会话外壳（7 步 UI 流） |
| 12 | Lesson Session UX Polish | 课程会话 UX 打磨（taskLabel/microHint/chips/placeholderAction/visualType） |
| 13 | Lesson Completion Pipeline | 课程完成管线（mock 完成事件 + mock 记录） |
| 14 | Speech Mock in Lesson | 课程内语音 mock（playback/imitation/speaking） |

### 1.2 课程主链路当前能力

当前课程主链路已经达到：

```
首页继续学习
  → 进入 7 步课程
  → mock 听力 / 跟读 / 开口
  → 复盘页 mock speech summary
  → 完成本节
  → completion event
  → mock completion record
  → mock growth result
  → 完成页展示结果
```

### 1.3 当前最新稳定点

- 当前最新稳定 tag：`speech-mock-in-lesson-v1`
- 当前最新稳定 commit：`78ee555 Add speech mock in lesson v1`
- 完整 hash：`78ee55532d9288a1d9af662375b7fc7dc0390c2d`

---

## 2. 功能统计原则

本 Roadmap 用于规划 App 上架前的功能完成路径，不作为唯一的现有功能统计来源。

如果 Roadmap 与当前代码中的实际页面功能、模块入口、文案或组件不一致，**以当前代码实际存在的功能为准**。

后续每次补充 Roadmap 时，应先扫描现有代码中的页面结构、按钮入口、模块名称和已实现占位，再决定功能属于以下四类中的哪一类：

- **已存在，需要完善**：页面/模块已存在于代码中，UI 与基础逻辑已具备，需要补全内容、交互、记录或联动。
- **已存在占位，需要接入真实逻辑**：页面/模块已存在入口与占位 UI，但未接真实数据/服务，需要接入真实逻辑或真实后端。
- **未存在，需要新增**：当前代码中没有该功能，需要新增页面/模块/服务。
- **已过时，需要删除或合并**：当前代码中的功能已与产品方向不一致，需要删除或合并到其他模块。

练习页、阅读页、我的页、设置页等页面的功能清单，必须以实际代码扫描结果为基础，再结合产品规划补充。

> **重要**：「以实际代码为准」只用于统计当前已存在功能，不用于裁剪最终产品目标。

---

## 代码现状与产品目标差异处理原则

1. 当前代码扫描用于判断现有功能状态。
2. 产品 Roadmap 用于定义最终上架前应完成的功能范围。
3. 如果产品目标中有功能，但当前代码没有同名模块，**不能直接删除**。
4. 这类功能应标记为：
   - 当前未发现同名模块；
   - 可能由现有近似模块承载；
   - 后续需要确认命名、入口与功能归属；
   - 若确认未覆盖，则作为待新增或待完善功能进入后续任务。
5. 当前代码实际存在的功能不能遗漏。
6. 当前代码不存在的目标功能也不能因为「以代码为准」而被误删。

---

## 3. 当前开发原则

当前阶段**不是边上线边优化**。

- App 要**全部功能圆满完成后再考虑上架**。
- 当前没有真实用户使用。
- 当前优先级不以短期用户体验反馈为准。
- 当前优先级以完整 App 功能结构、依赖顺序、开发清晰度、最终上架完整性为准。

---

## 4. 现有代码功能扫描摘要

> 本节基于对 `index.html` / `app.js` / `styles.css` / `js/lesson-session/*` / `js/data/*` / `js/resources/*` / `js/runtime/*` 等文件的实际扫描结果。

### 4.1 首页 Home 当前已有功能

扫描 `index.html` `data-page="home"` 与 `app.js` 首页相关逻辑，首页当前已有：

| 模块 | 入口/卡片 | 文案/占位 |
|------|-----------|-----------|
| Header | greeting + 查词按钮 | 「晚上好」「今天开口一点点就够了」「查词」 |
| Hero 继续学习卡片 | `data-target="lesson"` `data-lesson-session="pre-a1-001"` | A1 / 第 1 天 / 第一课：自我介绍 / 今日进度 18% / 继续学习 |
| 四步学习流程 | step-flow | 今天只做这四步：建立信心 → 形成表达 → 真实场景 → 情景确认 |
| 微进度卡 | micro-progress | 连续天数 / 累计词汇 / 今日分钟 |
| 小鸟鼓励卡 | bird-note | 「先把 My name is... 说顺就好」 |

### 4.2 练习 Practice 当前已有功能

扫描 `index.html` `data-page="practice"` 与 `app.js` 练习页逻辑，练习页当前已有：

**今日推荐强化**：AI Buddy 卡片，文案「今日发音小练习」「练一个重点元音」「开始练习」。

**核心训练（5 个）**：

| 模块 | data-target | 文案 |
|------|-------------|------|
| 音标专项 | `phonetics` | 针对性强化发音 |
| 单词训练 | `vocab` | 巩固核心词汇 |
| 听力训练 | `listening-daily` | 提升听力理解 |
| 语法训练 | `grammar-training` | 系统性强化语法 |
| 错题本 | `errorbook` | 核心训练中心入口 |

**趣味训练（6 个）**：

| 模块 | data-target | 文案 |
|------|-------------|------|
| 每日挑战 | `daily-challenge` | 完成 1 句机场问路 |
| 单词消消乐 | `word-match` | 用今天的核心词 |
| 表达闯关 | `expression-pass` | 用英语表达各种情绪 |
| 词根速记 | `root-learn` | 看一眼就忘不掉 |
| 情境急说 | `situation-speak` | 突发场景 10 秒开口 |
| 口音挑战 | `accent-challenge` | 模仿英美澳三种口音 |

**词根速记：已存在**，后续需要完善内容、交互、记录与复习联动。

#### 代码现状 vs 产品目标对照表

> 依据「代码现状与产品目标差异处理原则」，以下对照表列出产品目标中提及的练习模块与当前代码现状的差异处理方式。「以实际代码为准」仅用于统计现状，不用于删除产品目标功能。

| 产品目标功能 | 当前代码状态 | 可能对应 / 处理方式 |
|--------------|--------------|---------------------|
| 词根速记 | 已存在（`root-learn`） | 保留为练习页功能，后续完善内容、交互、记录与复习联动 |
| 口语闯关 | 当前未发现同名模块 | 可能由现有近似模块承载（表达闯关 / 情境急说）；后续确认命名、入口与功能归属；若确认未覆盖，则作为 Practice Module Framework v1 的待完善功能 |
| 单词记忆 | 当前未发现同名模块 | 可能由现有近似模块承载（单词训练 `vocab`）；后续确认是否由单词训练承载；若确认未覆盖，则作为 Practice Module Framework v1 的待完善功能 |
| 表达闯关 | 已存在（`expression-pass`） | 保留，后续确认是否作为口语闯关的一部分 |
| 单词训练 | 已存在（`vocab`） | 保留，后续确认是否作为单词记忆的一部分 |

按「代码现状与产品目标差异处理原则」，当前代码不存在的目标功能（口语闯关、单词记忆）不因「以代码为准」而被误删，进入后续确认流程。

### 4.3 阅读 Reading 当前已有功能

扫描 `index.html` `data-page="reading"` 与 `data-page="reader"`，阅读页当前已有：

| 模块 | 入口/卡片 | 文案/占位 |
|------|-----------|-----------|
| Header | 标题 + 筛选文章按钮 | 「阅读」+ 筛选 icon |
| 继续阅读 | continue-reading | A cup of coffee, please |
| 文章卡片 | article | At the airport（A1·出行·5 分钟）/ A small dinner（A1·生活·4 分钟）|
| 阅读器 | `reader` 子页 | 阅读详情页 |
| 收藏夹 | `favorites` 子页 | 收藏 |

### 4.4 我的 Profile 当前已有功能

扫描 `index.html` `data-page="profile"`，我的页当前已有：

| 模块 | 入口/卡片 | 文案/占位 |
|------|-----------|-----------|
| 设置入口 | `data-target="settings"` | 设置 icon |
| 身份 Hero | 头像 + 用户名 + 徽章 | 可可 / 新手 / 连续 3 天 |
| XP 进度条 | xp-line | 当前：新手 / 还差 320 经验值升到学徒 |
| 会员中心卡片 | `data-target="member"` | 👑 免费版 / 解锁全部课程与训练 |
| 连续打卡 | streak-card | 已连续开口 3 天 / 3 / 7 / 14 / 30 milestone / 补签入口（hidden） |
| 成长记录 | growth-record | 折线图 + 已坚持 3 天 |
| 成就徽章 | badge-section | 坚持一周 / 连胜达人 / 阅读新星 / 全部 |
| 补签机会 | makeup-card | 本月还有 1 次免费补签 |
| 学习记录分享 | `data-target="share"` | 生成一张今天的学习记录 |

### 4.5 设置 Settings 当前已有功能

扫描 `index.html` `data-page="settings"`，设置页当前已有：

- 每日目标
- 发音偏好
- 系统字体
- 暗色模式
- 学习提醒
- 复习提醒
- 成就通知
- 音效
- 震动反馈
- 意见反馈
- 用户协议
- 隐私政策
- 注销账号
- 版本号 v1.0.0

### 4.6 课程 Lesson Session 当前已有功能

扫描 `js/lesson-session/*`，课程页当前已有：

- 七步课程流程：scene_intro → listening_input → key_breakdown → imitation → substitution → speaking_output → feedback_review
- 每步 ViewModel：stepTitle / stepSubtitle / taskLabel / microHint / primaryText / secondaryText / helperText / actionLabel / chips / placeholderAction / visualType
- Mock speech：playback / imitation / speaking 三种模式
- 课程完成 pipeline：completion event → mock completion record → mock growth result
- 完成页：本节完成 / 7/7 / mock XP +10 / 已写入 mock memory
- Speech summary：playbackCompleted / imitationCompleted / speakingCompleted / averageScore / highlight / suggestion

### 4.7 其他已存在子页面

扫描 `index.html` 全部 `data-page`，除 4 tab 与上述模块外，还存在：

| 子页 | data-page | 说明 |
|------|-----------|------|
| 阅读器 | `reader` | 阅读详情 |
| 成长分享 | `share` | 学习记录分享卡 |
| 会员购买 | `member` | ¥38 / ¥198 / ¥498 三档 |
| 个人主页 | `profile-detail` | 个人资料详情 |
| 设置 | `settings` | 设置页 |
| 邀请好友 | `invite` | 邀请 |
| 课程页 | `lesson` | 7 步课程 |
| 单词训练 | `vocab` | 单词训练页 |
| 口语陪练 | `coach` | 口语陪练页 |
| 单词练习 | `word-practice` | 单词练习页 |
| 单词消消乐 | `word-match` | 游戏化单词 |
| 音标专项 | `phonetics` | 24 元音 / 24 辅音 |
| 错题本 | `errorbook` | 错题列表 |
| 语法训练 | `grammar-training` | 语法 |
| 每日一听 | `listening-daily` | 听力 |
| 每日一听练习 | `listening-practice` | 听力练习 |
| AI 学伴 | `ai-buddy` | AI 对话 |
| 语法便签 | `grammar-notes` | 语法笔记 |
| 情境急说 | `situation-speak` | 情境 |
| 表达闯关 | `expression-pass` | 表达 |
| 口音挑战 | `accent-challenge` | 口音 |
| 每日挑战 | `daily-challenge` | 挑战 |
| 通知列表 | `notifications` | 通知 |
| 收藏夹 | `favorites` | 收藏 |
| 词根速记 | `root-learn` | 词根列表 |
| 词根详情 | `root-detail` | 词根详情 |

### 4.8 仍需核对的功能

以下功能无法从代码中明确判断当前状态，需要后续核对，不要凭空删除，也不要假装不存在：

- AI 学伴（`ai-buddy`）与口语陪练（`coach`）的边界与真实能力差异。
- 单词训练（`vocab`）、单词练习（`word-practice`）、单词消消乐（`word-match`）三者内容来源与记录是否已联动。
- 语法训练（`grammar-training`）与语法便签（`grammar-notes`）是否为同一链路。
- 每日一听（`listening-daily`）与每日一听练习（`listening-practice`）是否为同一链路。
- 邀请好友（`invite`）与分享得会员的关系。
- 补签入口（profile streak makeup + makeup-card）当前是否已有逻辑。

---

## 5. 上架前必须完成的一版功能范围

### 5.1 首页 Home

必须包含：
- 今日学习入口
- 继续学习卡片
- 当前阶段 / 当前课程
- 今日学习状态
- 最近学习记录
- 下一课占位
- 完成课程后的首页状态反映
- 基础学习数据摘要

暂不优先：
- 复杂动画
- 高级推荐
- 社交分享
- 大量个性化

### 5.2 课程 Lesson Session

必须包含：
- 七步课程流程
- 听懂 / 模仿 / 表达 / 反馈闭环
- mock 到真实语音能力的可替换接口
- 完成课程 pipeline
- 课程完成结果
- 后续真实语音接入点

后续必须升级：
- 真实标准音播放
- 真实录音
- 真实 ASR
- 真实发音评分
- 音素级反馈
- 错误进入练习 / 复习

### 5.3 练习 Practice

必须包含（以实际代码扫描结果为准）：

| 模块 | 实际 data-target | 当前状态 |
|------|------------------|----------|
| 音标专项 | `phonetics` | 已存在，需完善 |
| 单词训练 | `vocab` | 已存在，需完善 |
| 听力训练 | `listening-daily` | 已存在，需完善 |
| 语法训练 | `grammar-training` | 已存在，需完善 |
| 错题本 | `errorbook` | 已存在，需完善 |
| 每日挑战 | `daily-challenge` | 已存在，需完善 |
| 单词消消乐 | `word-match` | 已存在，需完善 |
| 表达闯关 | `expression-pass` | 已存在，需完善 |
| 词根速记 | `root-learn` | 已存在，需完善内容、交互、记录与复习联动 |
| 情境急说 | `situation-speak` | 已存在，需完善 |
| 口音挑战 | `accent-challenge` | 已存在，需完善 |
| AI 推荐 / 弱点推荐 | `ai-buddy` 卡片 | 已存在占位，需接入真实逻辑 |

如果实际代码扫描发现更多练习模块，也要补进这个列表。

### 5.4 阅读 Reading

必须包含：
- 分级阅读列表
- 分类筛选
- 阅读详情页（`reader`）
- 长按查词或查词占位
- 阅读进度
- 收藏（`favorites`）
- 阅读完成记录

### 5.5 我的 Profile

必须包含：
- 用户基础信息
- 今日学习数据
- 总学习数据
- 成长摘要
- 连续学习天数
- 最近完成课程
- mock XP / 后续真实 XP
- 徽章展示入口
- 设置入口
- 会员入口占位

### 5.6 设置 Settings

必须包含：
- 账号设置
- 学习提醒设置
- 语音设置
- 缓存 / 数据设置占位
- 关于 App
- 隐私政策入口
- 用户协议入口

### 5.7 会员与权限 Entitlement

必须包含：
- 免费 / 会员 / 终身状态结构
- 会员页（`member`）
- 权限说明
- 功能限制展示
- 支付接入占位
- 后续真实支付接入点

暂不做真实支付，直到权限 UI 与产品范围稳定。

### 5.8 词库 / 错题 / 复习

必须包含：
- 已学词库
- 生词 / 收藏词
- 错题记录
- 弱点记录
- 到期复习任务
- 从课程 / 练习产生复习任务
- 词根速记与词库 / 复习系统的联动规划

### 5.9 内容系统

必须包含：
- 多课程内容扩展
- 至少一个阶段的完整课程结构
- 阅读内容样例
- 单词内容样例
- 词根速记内容样例
- 练习内容样例
- 资源 manifest 对齐

### 5.10 数据系统

必须包含：
- 本地 mock 数据到真实持久化的迁移路径
- 用户学习记录
- 课程完成记录
- 练习记录
- 阅读记录
- 复习记录
- 词根速记记录
- 成长记录
- 权限状态记录

### 5.11 真实语音

必须包含：
- 标准音播放
- 录音
- ASR
- 发音评分
- 音素级反馈
- 失败降级
- 权限处理
- 每日评测次数限制

### 5.12 上架准备

必须包含：
- App 名称与基础文案
- 隐私政策
- 用户协议
- 权限说明
- 无真实 API key 泄露
- 错误处理
- 空状态
- 加载状态
- 基础适配
- 上架截图准备

---

## 6. 功能优先级分层

### P0：上架前必须完成

- 首页主学习入口完整
- 课程完整流程
- 练习核心模块
- 阅读核心模块
- 我的页面基础成长数据
- 设置页
- 会员权限结构
- 本地数据持久化
- 真实语音接入
- 基础内容扩展
- 隐私协议 / 用户协议

### P1：第一版增强

- 徽章系统展示
- 更丰富成长报告
- 更多课程内容
- 更多阅读内容
- 更好的练习推荐
- 词根速记强化
- 复习计划优化

### P2：后续版本

- 分享得会员
- 补签
- 高级社交传播
- 复杂动画
- 更强 AI 个性化
- 更完整运营系统

---

## 7. 推荐开发顺序

### 7.1 App Feature Completion Roadmap v1

- 目标：建立完整 App 上架前功能完成路线图，扫描现有代码，明确优先级与依赖。
- 不做什么：不写页面功能，不改任何业务 JS，不接真实语音/后端/支付。
- 依赖什么：当前所有稳定点（App Framework Map → Speech Mock in Lesson）。
- 完成标准：Roadmap 文档包含 12 部分，验证脚本通过。
- 建议 tag 名称：`app-feature-completion-roadmap-v1`

### 7.2 Home Learning State v1

- 目标：首页具备清晰的学习状态承载能力，反映当前阶段/课程/进度/最近学习。
- 不做什么：不做复杂动画、高级推荐、社交分享。
- 依赖什么：App Framework Map、Course Content System、User Data System、Growth Motivation System、Lesson Completion Pipeline。
- 完成标准：首页继续学习卡片、今日学习状态、最近学习记录、完成课程后的状态反映、基础学习数据摘要全部接通。
- 建议 tag 名称：`home-learning-state-v1`

### 7.3 Practice Module Framework v1

- 目标：练习页所有模块（音标专项/单词训练/听力训练/语法训练/错题本/每日挑战/单词消消乐/表达闯关/词根速记/情境急说/口音挑战）具备统一框架与记录接入。
- 不做什么：不接真实语音、不做真实后端、不做会员限制真实支付。
- 依赖什么：Home Learning State、User Data System、Content Resource System、Learning Decision System。
- 完成标准：每个练习模块有入口、内容、交互、记录、复习联动。
- 建议 tag 名称：`practice-module-framework-v1`

### 7.4 Reading Module Framework v1

- 目标：阅读页具备分级列表、筛选、详情页、查词占位、进度、收藏、完成记录。
- 不做什么：不做真实后端、不做大规模内容。
- 依赖什么：Home Learning State、User Data System、Content Resource System。
- 完成标准：阅读列表 + 详情 + 收藏 + 进度 + 完成记录全部打通。
- 建议 tag 名称：`reading-module-framework-v1`

### 7.5 Profile Growth Summary v1

- 目标：我的页展示用户基础信息、今日/总学习数据、成长摘要、连续天数、徽章、设置入口、会员入口。
- 不做什么：不做真实支付、不做社交分享。
- 依赖什么：Home Learning State、User Data System、Growth Motivation System、Entitlement Monetization System。
- 完成标准：我的页所有卡片接通真实 mock 数据。
- 建议 tag 名称：`profile-growth-summary-v1`

### 7.6 Settings Framework v1

- 目标：设置页所有项具备可交互框架与本地占位。
- 不做什么：不做真实账号系统、不做真实推送。
- 依赖什么：Profile Growth Summary、User Data System。
- 完成标准：设置页所有项可点击、有占位反馈、隐私政策/用户协议可展示。
- 建议 tag 名称：`settings-framework-v1`

### 7.7 Vocabulary / Mistake / Review Framework v1

- 目标：建立已学词库、生词/收藏词、错题记录、弱点记录、到期复习任务、从课程/练习产生复习任务、词根速记与词库/复习联动。
- 不做什么：不做真实后端、不做大规模内容。
- 依赖什么：Practice Module Framework、Reading Module Framework、User Data System、Learning Decision System。
- 完成标准：词库/错题/复习三大记录系统打通，课程与练习可产生复习任务。
- 建议 tag 名称：`vocabulary-mistake-review-framework-v1`

### 7.8 Entitlement UI Framework v1

- 目标：会员页、权限说明、功能限制展示、支付接入占位完整。
- 不做什么：不接真实支付。
- 依赖什么：Profile Growth Summary、Entitlement Monetization System。
- 完成标准：免费/会员/终身状态结构在 UI 上完整展示，功能限制可见。
- 建议 tag 名称：`entitlement-ui-framework-v1`

### 7.9 Content Expansion v1

- 目标：多课程内容扩展、至少一个阶段完整课程、阅读样例、单词样例、词根速记样例、练习样例、资源 manifest 对齐。
- 不做什么：不做真实后端、不做大规模运营内容。
- 依赖什么：Course Content System、Content Resource System、Practice Module Framework、Reading Module Framework。
- 完成标准：内容样例覆盖所有模块，manifest 对齐。
- 建议 tag 名称：`content-expansion-v1`

### 7.10 Local Persistence v1

- 目标：本地 mock 数据到真实持久化的迁移路径，用户/课程/练习/阅读/复习/词根/成长/权限记录全部可持久化。
- 不做什么：不接真实云同步。
- 依赖什么：Vocabulary / Mistake / Review Framework、User Data System、Growth Motivation System、Entitlement Monetization System。
- 完成标准：所有记录可本地持久化，App 重启后数据不丢失。
- 建议 tag 名称：`local-persistence-v1`

### 7.11 Real Speech Integration v1

- 目标：真实标准音播放、录音、ASR、发音评分、音素级反馈、失败降级、权限处理、每日评测次数限制。
- 不做什么：不接非讯飞之外的真实语音服务（除非架构允许）。
- 依赖什么：Speech Capability System、Entitlement UI Framework（次数限制）、Local Persistence。
- 完成标准：课程与练习中的 mock speech 可被真实语音替换，失败可降级到 mock。
- 建议 tag 名称：`real-speech-integration-v1`

### 7.12 Payment Placeholder to Real Payment v1

- 目标：会员页支付占位替换为真实支付，权限状态真实变更。
- 不做什么：不在 Entitlement UI 与产品范围稳定前接入。
- 依赖什么：Entitlement UI Framework、Entitlement Monetization System、Local Persistence。
- 完成标准：真实支付完成 → 权限状态变更 → 会员功能解锁。
- 建议 tag 名称：`payment-placeholder-to-real-payment-v1`

### 7.13 App Launch Readiness v1

- 目标：App 名称/文案、隐私政策、用户协议、权限说明、无 API key 泄露、错误处理、空状态、加载状态、基础适配、上架截图。
- 不做什么：不做大规模运营、不做复杂动画。
- 依赖什么：所有前置 v1 任务完成。
- 完成标准：App 可上架，所有上架材料齐全。
- 建议 tag 名称：`app-launch-readiness-v1`

---

## 8. 页面完成标准

### 8.1 首页完成标准

- 继续学习卡片反映当前课程与进度
- 今日学习状态实时更新
- 最近学习记录可见
- 下一课占位可见
- 完成课程后首页状态反映
- 基础学习数据摘要（连续天数/词汇/分钟）准确
- 查词入口可用
- 四步学习流程与实际进度联动

### 8.2 课程页完成标准

- 七步课程流程完整
- 听懂 / 模仿 / 表达 / 反馈闭环
- mock speech 可被真实语音替换
- completion pipeline 产出完成事件与记录
- 完成页展示结果
- 错误可进入练习 / 复习

### 8.3 练习页完成标准

- 11 个练习模块（音标专项/单词训练/听力训练/语法训练/错题本/每日挑战/单词消消乐/表达闯关/词根速记/情境急说/口音挑战）全部可进入
- 每个模块有内容、交互、记录
- AI 推荐 / 弱点推荐接入真实逻辑
- 练习记录写入词库 / 错题 / 复习系统

### 8.4 阅读页完成标准

- 分级阅读列表
- 分类筛选
- 阅读详情页
- 长按查词或查词占位
- 阅读进度
- 收藏
- 阅读完成记录

### 8.5 我的页完成标准

- 用户基础信息
- 今日/总学习数据
- 成长摘要
- 连续学习天数
- 最近完成课程
- XP 进度
- 徽章展示
- 设置入口
- 会员入口

### 8.6 设置页完成标准

- 所有设置项可交互
- 学习提醒 / 复习提醒可配置
- 语音设置可配置
- 隐私政策 / 用户协议可展示
- 注销账号可清空数据
- 版本号可见

### 8.7 会员页完成标准

- 免费 / 会员 / 终身三档展示
- 权限说明
- 功能限制展示
- 支付入口（占位或真实）
- 当前权限状态反映

---

## 9. 系统完成标准

### 9.1 Learning Decision System 完成标准

- 能根据用户当前阶段、弱点、复习到期产生学习建议
- 能驱动首页推荐与练习页 AI 推荐
- 不直接修改 LearningState 之外的引擎状态

### 9.2 Course Content System 完成标准

- 多课程内容结构稳定
- 至少一个阶段完整课程
- schema 自洽
- 不被后续任务破坏

### 9.3 Seven-Step Lesson Runner 完成标准

- 7 步流程稳定
- 状态推进无歧义
- 可被课程页与练习页复用

### 9.4 Speech Capability System 完成标准

- 真实语音可替换 mock
- 失败可降级
- 权限处理完整
- 每日评测次数限制可配

### 9.5 User Data System 完成标准

- 用户/课程/练习/阅读/复习/词根/成长/权限记录可持久化
- mock 与真实持久化可切换
- 不直接耦合 UI

### 9.6 Content Resource System 完成标准

- manifest 对齐所有内容
- 资源可被各模块引用
- 不接真实资源直到内容稳定

### 9.7 Growth Motivation System 完成标准

- XP / 徽章 / 连续打卡真实记录
- 不直接调用学习引擎
- 成长事件可被 pipeline 触发

### 9.8 Entitlement Monetization System 完成标准

- 免费 / 会员 / 终身状态结构稳定
- 功能限制可查询
- 支付占位可被真实支付替换

### 9.9 App Runtime / Integration 完成标准

- 启动顺序稳定
- 系统集成契约不被破坏
- 错误处理与降级完整

---

## 10. 依赖关系

- 真实语音依赖 **Speech Capability System**
- 课程完成依赖 **User Data / Growth**
- 练习推荐依赖 **Learning Decision / Weakness**
- 词根速记依赖 **词库内容、练习记录与复习系统**
- 我的页面依赖 **User Data / Growth**
- 会员 UI 依赖 **Entitlement**
- 支付依赖 **Entitlement UI 稳定**
- 本地持久化依赖 **User Data 结构稳定**
- 上架依赖 **隐私协议 / 权限说明 / 错误处理**

---

## 11. 当前不应该做的事

暂不做：

- 真实支付
- 分享得会员
- 补签
- 大规模动画
- 社交传播
- 复杂 AI 自由对话
- 过早上架
- 过早接真实后端
- 过早做运营系统

---

## 12. 下一步建议

Roadmap 完成后，下一步推荐：

### Home Learning State v1

原因：

- 当前课程主链路已经能完成一课。
- 下一步应让首页具备清晰的学习状态承载能力，为后续练习、阅读、我的页面的数据接入打基础。

但本任务只写路线图，不开始 Home Learning State。

---

## 附录：本 Roadmap 与代码的核对原则

- 本 Roadmap 基于当前最新稳定点 `speech-mock-in-lesson-v1`（`78ee555`）扫描编写。
- 若 Roadmap 与当前代码中的实际页面功能、模块入口、文案或组件不一致，以当前代码实际存在的功能为准。
- 后续每次补充 Roadmap 时，应先扫描现有代码，再决定功能属于：已存在需要完善 / 已存在占位需要接入真实逻辑 / 未存在需要新增 / 已过时需要删除或合并。
- App 要全部功能圆满完成后再考虑上架。
