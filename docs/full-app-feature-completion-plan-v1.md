# Full App Feature Completion Plan v1

## 1. 当前结论摘要

本任务是最终版功能完成规划，不是 MVP 范围锁定。

本任务不把入口、占位、弱化展示、即将开放视为最终完成。

本任务只根据当前代码判断功能真实完成度。

本任务不改 UI、不改布局、不改业务代码。

本任务不创建 Flutter 项目。

本任务不进入 Content Expansion v1。

本任务不 approve。

本任务不生成新内容。

当前项目状态：Web 端已建立完整的 UI 外壳（30 个页面 section）、底部 4 Tab 导航、localStorage 持久化、词汇间隔重复系统、学习状态引擎、6 个 runtime-wiring ViewModel 框架、内容种子数据框架。但真实功能完成度仍然不足：语音评测全 mock、AI 全 mock、后端 API 未实现、登录未实现、云端同步未实现、支付未实现、分享未实现、补签未实现、课程学习流程为静态占位外壳。

当前稳定点：

- 最新 commit：c75551ec164133430e88901162c8079517d41373
- HEAD = origin/feature-profile
- 工作区干净
- Flutter Project Scaffold v1 因未安装 Flutter SDK 已停止，未留下任何文件
- Flutter Migration Blueprint v1 已 commit + push

## 2. 审查依据

本次审查以当前代码为准，重点参考：

- docs（现有 37 份文档，覆盖 runtime-wiring、content、persistence、speech、growth、entitlements 等）
- scripts（16 个验证脚本，覆盖所有已完成的框架模块）
- index.html（约 3719 行，30 个页面 section，底部 4 Tab 导航）
- app.js（约 14000+ 行，主应用逻辑）
- styles.css（约 399KB，完整 UI 样式）
- js/content（内容种子、content-runtime-binding、page-runtime-data-binding、content-pack-registry）
- js/home（home-learning-state、home-runtime-wiring）
- js/practice（practice-module-framework、practice-runtime-wiring）
- js/reading（reading-module-framework、reading-runtime-wiring）
- js/vocabulary（vocabulary-review-framework、vocabulary-runtime-wiring）
- js/lesson（lesson-runtime-wiring）
- js/profile（profile-growth-summary、profile-runtime-wiring）
- runtime wiring（6 个 ViewModel 框架，不被 app.js 消费）
- verify scripts（16 个验证脚本全部通过）

必须明确：

不能只根据文档判断完成度。

必须区分真实 UI、真实交互、数据层、ViewModel、入口、占位。

当前代码中存在两条并行系统线：

1. 实际运行的 App（app.js + js/store.js + js/engines/* + js/lesson-session/* + js/data/*）：UI 切换、localStorage 持久化、词汇间隔重复、学习状态、引擎推荐都是真实可运行的逻辑；但语音评分、AI 对话、支付、后端 API 全部是 mock/占位。

2. 框架层（js/content/*、6 个 *-runtime-wiring.js、js/speech/*、js/growth/*、js/entitlements/*、js/integration/*、js/resources/*、js/runtime/*、js/user-data/*）：被 index.html 加载但完全不被 app.js 消费，是纯 ViewModel/数据层脚手架，为 Flutter 迁移做准备。

## 3. 当前底部页面结构

当前底部页面是：

- 首页
- 练习
- 阅读
- 我的

Lesson / 课程学习流程不是独立底部 Tab。

词汇不是独立底部 Tab。

Lesson 通过首页继续学习和相关入口进入。

词汇作为学习管理、复习、课程沉淀能力存在。

底部导航代码位于 index.html 第 3522 行 `<nav class="tab-bar">`，共 4 个 Tab 项。除 4 个主 Tab 外，index.html 还包含 26 个子页面 section（reader、lesson、vocab、word-practice、word-match、phonetics、errorbook、grammar-training、grammar-notes、listening-daily、listening-practice、ai-buddy、coach、situation-speak、expression-pass、accent-challenge、daily-challenge、notifications、favorites、member、share、profile-detail、settings、invite、root-learn、root-detail），这些子页面通过入口按钮跳转进入，不占用底部 Tab 位置。

## 4. 当前已确认页面模块范围

首页：

- 问候状态
- 继续学习
- 今日任务
- 轻量成长摘要

练习：

- 课程练习
- 核心训练
- 学习管理
- 趣味挑战

阅读：

- 现有代码布局不变

我的：

- 用户信息
- 学习记录
- 成就徽章
- 服务与设置

必须说明：

这些是当前用户确认的页面模块范围。

本任务不修改这些布局。

本任务不新增页面模块。

后续是否调整布局必须由用户决定。

## 5. 首页最终功能完成标准

首页模块：

- 问候状态
- 继续学习
- 今日任务
- 轻量成长摘要

### 问候状态

A. 当前代码做到什么程度：app.js 中 updateGreeting 函数真实运行，根据时间显示"早上好/下午好/晚上好"，读取 localStorage 中的用户状态。
B. 是否是真功能：是，问候逻辑真实可用。
C. 是否只是数据层 / ViewModel：否，已接入 UI。
D. 是否只是展示：是，仅展示问候语，未读取真实学习状态（如连续学习天数对问候的影响）。
E. 最终还要补什么：需要读取真实用户状态（登录后用户信息、连续学习天数、当日完成情况），问候语可能需要根据学习状态动态调整。

### 继续学习

A. 当前代码做到什么程度：首页有"继续学习"卡片，点击后通过 data-lesson-session 属性触发 showLessonSessionShell（app.js:13771），进入 lesson-session-shell 的 7 步流程外壳。syncHomeProgress（app.js:1091）从 localStorage 同步进度数据。
B. 是否是真功能：部分完成。入口可用，但 lesson-session-shell 是静态占位外壳，不访问麦克风/音频/网络，onComplete 只返回首页，不写入 LearningState / UserData / Growth。
C. 是否只是数据层 / ViewModel：数据层部分完成（syncHomeProgress 真实读写 localStorage），但 lesson-session-shell 是入口占位。
D. 是否只是展示：入口 + 展示，非真实学习流程。
E. 最终还要补什么：继续学习需要能跳转到真实未完成 Lesson / 未完成步骤；Lesson 流程需要真实步骤逻辑（听懂/理解/模仿/开口/反馈/复习）；完成后需要真实写入学习记录；需要读取真实课程进度判断当前应继续哪一节课哪个步骤。

### 今日任务

A. 当前代码做到什么程度：首页有今日任务区域，syncHomeProgress 同步部分进度数据。
B. 是否是真功能：部分完成。任务展示存在，但任务生成逻辑不够完整，无法完全根据真实学习进度动态生成任务列表。
C. 是否只是数据层 / ViewModel：数据层部分完成。
D. 是否只是展示：部分展示，任务完成状态更新不够完整。
E. 最终还要补什么：今日任务能根据真实学习进度生成；今日任务能更新完成状态；任务与 Lesson / 练习 / 阅读 / 词汇复习真实关联；完成任务后状态真实持久化。

### 轻量成长摘要

A. 当前代码做到什么程度：首页有轻量成长摘要区域，renderGrowthChart（app.js:1266）真实 SVG 渲染成长图表，读取 localStorage 中的学习记录数据。
B. 是否是真功能：部分完成。图表渲染真实，但数据来源是本地 localStorage，非真实云端学习记录。
C. 是否只是数据层 / ViewModel：数据层 + 展示均部分完成。
D. 是否只是展示：是，轻量展示。
E. 最终还要补什么：轻量成长摘要读取真实学习记录；首页不展示完整学习记录；完整学习记录归入我的页面；摘要数据需要与真实学习进度同步。

首页最终完成要求至少包括：

- 问候状态读取真实用户状态
- 继续学习能跳转到真实未完成 Lesson / 未完成步骤
- 今日任务能根据真实学习进度生成
- 今日任务能更新完成状态
- 轻量成长摘要读取真实学习记录
- 首页不展示完整学习记录
- 完整学习记录归入我的页面

## 6. 练习页最终功能完成标准

练习模块：

- 课程练习
- 核心训练
- 学习管理
- 趣味挑战

### 课程练习

A. 当前代码做到什么程度：练习页有课程练习入口，可跳转到 lesson-session-shell。但 lesson-session-shell 是静态占位外壳。
B. 是否是真功能：入口存在，非真实功能。
C. 是否只是数据层 / ViewModel：否，主要是入口。
D. 是否只是入口：是。
E. 最终还要补什么：课程练习能关联当前 Lesson；练习进入真实练习流程；练习结果能记录；错误结果能沉淀到错题或复习系统。

### 核心训练

A. 当前代码做到什么程度：练习页有口语、听力、发音等训练入口（coach 口语陪练、listening-daily 每日一听、phonetics 音标专项等页面存在）。但口语陪练录音是 mock（注入随机样本），发音评分是 Math.random()，听力练习数据是硬编码。
B. 是否是真功能：部分完成。页面入口和 UI 存在，但训练逻辑全 mock。
C. 是否只是数据层 / ViewModel：否，是入口 + mock 交互。
D. 是否只是入口：部分入口。
E. 最终还要补什么：核心训练包含口语、听力、发音真实训练；录音真实可用；发音评分真实可用；听力内容真实可用；训练结果能记录。

### 学习管理

A. 当前代码做到什么程度：练习页有学习管理入口（vocab 单词训练、errorbook 错题本、word-match 单词消消乐等页面存在）。词汇复习系统（app.js:8568-8627）有真实的 Leitner 盒子间隔重复算法。错题本页面存在。
B. 是否是真功能：部分完成。词汇间隔重复是真实算法，但错题追踪和记录沉淀不够完整。
C. 是否只是数据层 / ViewModel：词汇复习是真实功能，其他部分是数据层 + 入口。
D. 是否只是入口：部分入口。
E. 最终还要补什么：学习管理包含词汇复习、错题、记录等真实能力；错题本能真实追踪错误；复习结果能影响学习记录；词汇与课程、阅读真实关联。

### 趣味挑战

A. 当前代码做到什么程度：练习页有趣味挑战入口（situation-speak 情境急说、expression-pass 表达闯关、accent-challenge 口音挑战、daily-challenge 每日挑战等页面存在）。但这些都是 UI 外壳，无真实挑战逻辑。
B. 是否是真功能：入口存在，非真实功能。
C. 是否只是数据层 / ViewModel：否。
D. 是否只是入口：是。
E. 最终还要补什么：趣味挑战必须真实可用，不能只是空壳；每个挑战应有真实规则、真实评分、真实记录；挑战结果能影响学习记录。

练习页最终完成要求至少包括：

- 课程练习能关联当前 Lesson
- 核心训练包含口语、听力、发音真实训练
- 学习管理包含词汇复习、错题、记录等真实能力
- 趣味挑战必须真实可用，不能只是空壳
- 每个练习应能进入真实练习流程
- 练习结果应能记录
- 错误结果应能沉淀到错题或复习系统

## 7. 阅读页最终功能完成标准

阅读页当前布局保持不变。

本任务不改阅读页布局。

阅读页当前代码中存在阅读列表页面（page-reading）和阅读器页面（page-reader），阅读器中有真实文章内容（如 "A cup of coffee, please"）。阅读模块框架（js/reading/reading-module-framework.js）和阅读 runtime-wiring（js/reading/reading-runtime-wiring.js）已建立 ViewModel 层。

但最终功能完成要求至少包括：

- 阅读列表可用：当前阅读列表存在但文章数据是 mock（app.js:5830 注释 "Mock 文章数据"），需要真实文章内容。
- 阅读详情可用：阅读器页面存在，但需要真实阅读体验。
- Level 分级可用：需要真实分级逻辑。
- 阅读内容真实展示：当前有部分真实展示，但数据源是 mock。
- 理解题可用：需要真实理解题逻辑。
- 长按查词可用：词典搜索是 mock（mockDictionary 硬编码约 25 个词），需要真实词典。
- 收藏可用：收藏夹页面存在，STORE.KEYS.FAVORITES 真实读写 localStorage，部分可用。
- 阅读进度可记录：需要真实进度记录和同步。
- 阅读与词汇有关联：需要真实关联。
- 阅读与 Lesson / 阶段有关联：需要真实关联。

当前代码中这些能力分别做到什么程度：

| 能力 | 当前完成度 |
|---|---|
| 阅读列表 | 入口存在，数据 mock |
| 阅读详情 | 入口存在，部分真实展示 |
| Level 分级 | 未开始 |
| 阅读内容真实展示 | 部分完成，数据 mock |
| 理解题 | 未开始 |
| 长按查词 | 入口存在，词典 mock |
| 收藏 | 部分完成，localStorage 真实读写 |
| 阅读进度记录 | 数据层部分完成 |
| 阅读与词汇关联 | 未开始 |
| 阅读与 Lesson 关联 | 未开始 |

## 8. 我的页面最终功能完成标准

我的页面模块：

- 用户信息
- 学习记录
- 成就徽章
- 服务与设置

### 用户信息

A. 当前代码做到什么程度：我的页有用户信息展示（头像、昵称、等级等）。头像上传真实可用（handleAvatarSelect/saveUserAvatar，base64 存 localStorage）。编辑资料弹窗真实可用（openEditModal/saveEditField，含验证码"模拟发送"）。
B. 是否是真功能：部分完成。本地用户信息真实可用，但无真实登录、无云端用户资料。
C. 是否只是数据层 / ViewModel：否，已接入 UI。
D. 是否只是展示：部分展示 + 部分交互。
E. 最终还要补什么：用户信息读取真实用户数据（登录后）；头像和资料云端同步；真实登录系统。

### 学习记录

A. 当前代码做到什么程度：我的页有学习记录展示区域，renderGrowthChart 真实 SVG 渲染。学习状态引擎（js/engines/learning-state.js）真实 localStorage 持久化（completedLessons/weakChunks/pendingRescuePacks 等）。
B. 是否是真功能：部分完成。本地学习记录真实，但无云端同步。
C. 是否只是数据层 / ViewModel：数据层 + 展示均部分完成。
D. 是否只是展示：部分展示。
E. 最终还要补什么：学习记录展示真实本周数据和累计数据；学习记录云端同步；完整学习记录归入我的页面。

### 成就徽章

A. 当前代码做到什么程度：我的页有成就徽章展示区域。但徽章解锁规则不够真实。
B. 是否是真功能：入口存在，非真实功能。
C. 是否只是数据层 / ViewModel：否。
D. 是否只是入口：是。
E. 最终还要补什么：成就徽章有真实解锁规则；徽章解锁能真实触发；徽章展示真实已解锁/未解锁状态。

### 服务与设置

A. 当前代码做到什么程度：我的页有服务与设置入口。设置页（page-settings）真实可用（getSettings/saveSettings/applyGlobalFontSize 真实）。会员页（page-member）有本地会员状态管理（Membership 对象真实读写 localStorage、真实日期计算）。分享页（page-share）仅 toast。补签仅计数器递减。
B. 是否是真功能：部分完成。设置真实可用，会员本地状态真实，但支付/分享/补签全 stub。
C. 是否只是数据层 / ViewModel：部分数据层完成。
D. 是否只是入口：部分入口。
E. 最终还要补什么：服务与设置真实可进入；会员功能真实可用（真实支付）；分享功能真实可用；补签功能真实可用；设置页完整可用。

我的页面最终完成要求至少包括：

- 用户信息读取真实用户数据
- 学习记录展示真实本周数据和累计数据
- 成就徽章有真实解锁规则
- 服务与设置真实可进入
- 会员功能真实可用
- 分享功能真实可用
- 补签功能真实可用
- 设置页完整可用

## 9. 课程 / Lesson 最终功能完成标准

Lesson 是主学习流程。

当前代码中 Lesson 通过首页"继续学习"入口进入，触发 lesson-session-shell 的 7 步流程。7 步流程定义为：scene_intro / listening_input / key_breakdown / imitation / substitution / speaking_output / feedback_review。

但 lesson-session-shell.js 文件头部明确声明："纯静态占位，不访问麦克风 / 音频 / 网络"。每个 step 的 chips 写明"标准音占位"/"录音占位"/"无需录音"/"开口输出占位"。lesson-speech-mock.js 返回硬编码分数 86/82。lesson-completion-pipeline.js 使用"Mock Store（纯内存存储）"。

课程引擎（js/engines/course-engine.js）有真实的 5 节课 7 步流程状态机。评估引擎（js/engines/assessment-engine.js）有真实的基于正则的关键词匹配评估。阶段引擎（js/engines/stage-engine.js）有真实的推荐逻辑。

最终完成要求至少包括：

- Lesson 列表可用
- 当前 Lesson 可继续
- 一节课有完整步骤
- 听懂步骤可用
- 理解步骤可用
- 模仿步骤可用
- 开口步骤可用
- 反馈步骤可用
- 复习步骤可用
- Lesson 完成状态可记录
- Lesson 与练习、词汇、阅读有关联
- Lesson 进度能被首页继续学习读取

当前代码做到什么程度：

| 能力 | 当前完成度 |
|---|---|
| Lesson 列表 | 部分完成，5 节课硬编码 |
| 当前 Lesson 可继续 | 入口存在，shell 占位 |
| 完整步骤 | 数据层完成，7 步定义存在 |
| 听懂步骤 | 入口存在，占位 |
| 理解步骤 | 入口存在，占位 |
| 模仿步骤 | 入口存在，占位 |
| 开口步骤 | 入口存在，占位 |
| 反馈步骤 | 入口存在，占位 |
| 复习步骤 | 入口存在，占位 |
| Lesson 完成状态记录 | 数据层完成（engines），shell 不写入 |
| Lesson 与练习关联 | 未开始 |
| Lesson 与词汇关联 | 未开始 |
| Lesson 与阅读关联 | 未开始 |
| Lesson 进度被首页读取 | 部分完成（syncHomeProgress） |

## 10. 词汇最终功能完成标准

词汇不是独立底部 Tab，但必须作为最终功能完成。

当前代码中词汇通过练习页学习管理入口进入（vocab 单词训练、word-practice 单词练习、word-match 单词消消乐等页面）。词汇复习框架（js/vocabulary/vocabulary-review-framework.js）和词汇 runtime-wiring（js/vocabulary/vocabulary-runtime-wiring.js）已建立。

app.js 内有真实的间隔重复系统（app.js:8568-8627）：Leitner 盒子算法，SR_INTERVALS = [0, 1, 2, 4, 7, 15, 30] 天，srNextDue/srGetDueWords/srReviewWord 真实计算，错误追踪 w.struggles 计数，STORE.setJSON 真实持久化。首次访问有种子数据（11 个词）。

最终完成要求至少包括：

- 词汇列表可用
- 课程关联词汇可用
- 阅读关联词汇可用
- 认识 / 不认识交互可用
- 复习队列可用
- 错词追踪可用
- 间隔复习或复习规则可用
- 复习结果能影响学习记录

当前代码做到什么程度：

| 能力 | 当前完成度 |
|---|---|
| 词汇列表 | 部分完成，11 个种子词 |
| 课程关联词汇 | 未开始 |
| 阅读关联词汇 | 未开始 |
| 认识/不认识交互 | 已完成（真实 SR 算法） |
| 复习队列 | 已完成（srGetDueWords 真实） |
| 错词追踪 | 部分完成（struggles 计数） |
| 间隔复习规则 | 已完成（Leitner 盒子） |
| 复习结果影响学习记录 | 部分完成（本地持久化） |

## 11. 语音 / 发音最终功能完成标准

最终版需要真实能力，不可只占位。

当前代码中语音相关功能全 mock：

- 课程"按住说话"评分：Math.random() 生成 45-95 分，无录音
- 口语陪练录音：停止录音后注入随机样本文本，非真实语音
- AI 学伴语音："模拟录音"，随机选文本
- lesson-speech-mock.js：硬编码 86/82 分，明确"没有调用真实评分/ASR"
- mock-speech-provider.js：返回 0.86 分、假识别、假 audioUrl，不被 index.html 加载
- xunfei-speech-adapter-placeholder.js：所有方法返回 not_implemented，不被 index.html 加载

唯一真实的是浏览器 TTS（app.js:8-57 TTSService），使用 speechSynthesis 播放标准音。

最终完成要求至少包括：

- 语音播放：当前部分完成（TTS 真实可用）
- 录音权限：未开始
- 开始录音：未开始
- 停止录音：未开始
- 录音状态展示：未开始
- 录音结果保存：未开始
- 发音评分：未开始（当前 Math.random() mock）
- 音素级反馈：未开始（当前 mock 只检查 "th"）
- 流利度 / 准确度 / 完整度等反馈：未开始
- 评分结果进入学习记录或练习结果：未开始

必须判断当前代码是否已实现，未实现则列为待完成。以上所有录音/评分/反馈能力均未真实实现，全部列为待完成。

## 12. AI 最终功能完成标准

亦可说不做高消耗自由对话。

AI 只在关键节点使用。

当前代码中 AI 全 mock：

- AI_REPLIES / AI_DEFAULT_REPLIES：硬编码 5 条 + 5 条默认回复
- coach 场景 aiReplies：硬编码数组，Math.random() 选取
- 流利度评分：Math.random() 基础上微调
- 无 fetch/axios/WebSocket 调用任何 AI 服务

最终完成要求至少包括：

- 课程完成后反馈：未开始
- 口语练习后反馈：未开始
- 阶段升级后反馈：未开始
- 错误原因解释：未开始
- 学习建议生成：未开始
- 不开放无限自由聊天：需要用户决策（规则已明确）
- 不产生高成本无边界 AI 消耗：需要用户决策（规则已明确）

必须判断当前代码是否已实现，未实现则列为待完成。以上所有 AI 能力均未真实实现，全部列为待完成。

## 13. 后端 / 登录 / 同步最终功能完成标准

当前代码完全无后端。搜索 fetch/XMLHttpRequest/axios/WebSocket 在 app.js 中仅 1 处 TODO 注释和 1 处注释提到 DELETE /api/user。

- 无登录：STORE.KEYS.LOGIN_STATE 存在但无真实登录流程，user_id 是本地生成的 YK + timestamp
- 无同步：js/user-data/cloud-sync-adapter-placeholder.js 存在但不被加载
- 全部本地：所有数据存 localStorage 或硬编码在 JS 中

最终完成要求至少包括：

- 用户登录：未开始
- 用户资料：未开始（当前本地 mock）
- 学习记录同步：未开始
- 课程进度同步：未开始
- 练习记录同步：未开始
- 阅读记录同步：未开始
- 词汇复习记录同步：未开始
- 会员状态同步：未开始
- 后端 API：未开始
- 数据安全和错误处理：未开始

必须判断当前代码是否已实现，未实现则列为待完成。以上所有后端/登录/同步能力均未真实实现，全部列为待完成。

## 14. 商业化最终功能完成标准

当前代码中商业化能力部分有本地逻辑：

- 会员状态管理：真实（本地），Membership 对象真实读写 localStorage、真实日期计算
- 每日课程限制：真实（本地），免费用户 2 节/天
- 邀请码：真实（本地），InviteService 生成邀请码、applyInviteCode、本地模拟"被邀请得 3 天、好友完成第一课邀请人得 7 天"
- 支付：占位 only，点"开始试用"只 startTrial + toast
- 分享：stub only，两个按钮只 toast，无图片生成、无 clipboard
- 补签：stub only，makeupRemaining=1 硬编码，点击只递减+toast，不修改 streak 数据
- 激活码：未开始

最终完成要求至少包括：

- 会员中心：入口存在，需真实可用
- 会员状态：部分完成（本地），需云端同步
- 支付：未开始，需要第三方接口
- 权益限制：部分完成（本地每日限制），需真实权益体系
- 分享得会员：stub only，需真实可用
- 补签：stub only，需真实可用
- 激活码或兑换能力：未开始
- App Store / 安卓支付策略：需要用户决策，需要第三方接口

必须判断当前代码是否已实现，未实现则列为待完成。

## 15. 测试 / 上架最终完成标准

当前代码无任何测试/上架准备：

- 无真机测试
- 无 Android 测试
- 无 iOS 测试
- 无低端机测试
- 无性能优化
- 无崩溃收集
- 无隐私政策
- 无用户协议
- 无商店素材
- 无上架文案
- 无审核合规

最终完成要求至少包括：

- 真机测试：未开始
- Android 测试：未开始，需要 Flutter 环境
- iOS 测试：未开始，需要 Flutter 环境
- 低端机测试：未开始
- 性能优化：未开始
- 崩溃收集：未开始，需要第三方接口
- 隐私政策：未开始
- 用户协议：未开始
- 商店素材：未开始
- 上架文案：未开始
- 审核合规：未开始

必须判断当前是否已完成，未完成则列为待完成。以上所有测试/上架能力均未开始。

## 16. 功能状态分类表

状态只能使用：已完成 / 部分完成 / 数据层完成 / ViewModel 完成 / 入口存在 / 未开始 / 需要用户决策 / 需要第三方接口 / 需要 Flutter 环境。

不要使用：占位完成 / MVP 完成 / 弱化完成 / 即将开放完成。

| 功能 | 状态 | 说明 |
|---|---|---|
| 首页问候状态 | 部分完成 | 问候逻辑真实，需读取真实用户状态 |
| 首页继续学习 | 入口存在 | 入口可用，lesson-session-shell 占位 |
| 首页今日任务 | 部分完成 | 任务展示存在，生成逻辑不够完整 |
| 首页轻量成长摘要 | 部分完成 | 图表渲染真实，数据源本地 |
| 练习课程练习 | 入口存在 | 入口可用，练习流程占位 |
| 练习核心训练 | 入口存在 | 口语/听力/发音入口存在，全 mock |
| 练习学习管理 | 部分完成 | 词汇 SR 真实，错题追踪不够完整 |
| 练习趣味挑战 | 入口存在 | 情境急说/表达闯关等入口存在，空壳 |
| 阅读列表 | 入口存在 | 页面存在，文章数据 mock |
| 阅读详情 | 入口存在 | 阅读器存在，数据 mock |
| 阅读长按查词 | 入口存在 | 词典 mock（25 个硬编码词） |
| 阅读收藏 | 部分完成 | localStorage 真实读写 |
| 阅读进度 | 数据层完成 | 本地记录，无同步 |
| 我的用户信息 | 部分完成 | 本地真实，无登录/云端 |
| 我的学习记录 | 部分完成 | 本地真实，无云端同步 |
| 我的成就徽章 | 入口存在 | 展示存在，解锁规则不真实 |
| 我的服务与设置 | 部分完成 | 设置真实，会员/分享/补签 stub |
| Lesson 学习流程 | 入口存在 | 7 步外壳占位，engines 数据层完成 |
| 词汇复习 | 已完成 | Leitner 盒子 SR 算法真实可用 |
| 语音播放 | 部分完成 | TTS 真实可用，录音全 mock |
| 录音 | 未开始 | 无 getUserMedia/MediaRecorder |
| 发音评分 | 未开始 | Math.random() mock |
| 音素级反馈 | 未开始 | mock 只检查 "th" |
| AI 反馈 | 未开始 | 硬编码回复，无 LLM |
| 登录 | 未开始 | 本地 user_id，无真实登录 |
| 后端 API | 未开始 | 无 fetch/API |
| 云端同步 | 未开始 | cloud-sync-adapter 不被加载 |
| 会员 | 部分完成 | 本地状态真实，支付未实现 |
| 分享 | 入口存在 | 仅 toast，无真实分享 |
| 补签 | 入口存在 | 仅计数器递减，不修改 streak |
| 设置 | 已完成 | 设置页真实可用 |
| 真机测试 | 未开始 | 需要 Flutter 环境 |
| 上架准备 | 未开始 | 需要 Flutter 环境 |

## 17. 最终版完整开发步骤

以最终版完整 App 为目标，不用 MVP 口径，不把占位当完成，不假设 Flutter 已经可用。

每一步标注责任：用户决策 / Codex 分析 / 方案 / Trae 执行 / 验证 / 第三方接口 / 后端 / Flutter 环境。

1. 用户确认完整功能路线（用户决策）
2. 用户确认页面模块取舍（用户决策）
3. 用户确认课程学习流程细化方案（用户决策）
4. Codex 分析当前代码架构与 Flutter 迁移可行性（Codex 分析 / 方案）
5. 用户确认是否安装 Flutter SDK（用户决策）
6. 安装 Flutter SDK 并验证环境（Flutter 环境）
7. 创建 Flutter Project Scaffold v1（Trae 执行 / 验证）
8. Codex 制定 Flutter 目录结构与架构方案（Codex 分析 / 方案）
9. Codex 制定 Dart Model 映射方案（Codex 分析 / 方案）
10. Trae 执行 Flutter Model 层创建（Trae 执行 / 验证）
11. Codex 制定 Repository / Service 映射方案（Codex 分析 / 方案）
12. Trae 执行 Flutter Repository / Service 层创建（Trae 执行 / 验证）
13. Codex 制定 ViewModel / Controller 映射方案（Codex 分析 / 方案）
14. Trae 执行 Flutter ViewModel 层创建（Trae 执行 / 验证）
15. 用户确认 Content Seed 迁移方案（用户决策）
16. Trae 执行 Content Seed 迁移到 Flutter（Trae 执行 / 验证）
17. 用户确认是否进入 Content Expansion v1（用户决策）
18. Codex 制定 Content Expansion v1 方案（Codex 分析 / 方案）
19. Trae 执行 Content Expansion v1（Trae 执行 / 验证）
20. Codex 制定首页 Flutter UI 方案（Codex 分析 / 方案）
21. Trae 执行首页 Flutter UI（Trae 执行 / 验证）
22. Codex 制定练习页 Flutter UI 方案（Codex 分析 / 方案）
23. Trae 执行练习页 Flutter UI（Trae 执行 / 验证）
24. Codex 制定阅读页 Flutter UI 方案（Codex 分析 / 方案）
25. Trae 执行阅读页 Flutter UI（Trae 执行 / 验证）
26. Codex 制定我的页 Flutter UI 方案（Codex 分析 / 方案）
27. Trae 执行我的页 Flutter UI（Trae 执行 / 验证）
28. Codex 制定 Lesson 学习流程 Flutter 方案（Codex 分析 / 方案）
29. Trae 执行 Lesson 学习流程 Flutter（Trae 执行 / 验证）
30. 用户确认语音评测服务商（用户决策 / 第三方接口）
31. Codex 制定语音评测集成方案（Codex 分析 / 方案 / 第三方接口）
32. Trae 执行语音评测集成（Trae 执行 / 验证 / 第三方接口）
33. 用户确认 AI 服务商与使用边界（用户决策 / 第三方接口）
34. Codex 制定 AI 集成方案（Codex 分析 / 方案 / 第三方接口）
35. Trae 执行 AI 集成（Trae 执行 / 验证 / 第三方接口）
36. 用户确认后端技术栈（用户决策 / 后端）
37. Codex 制定后端 API 方案（Codex 分析 / 方案 / 后端）
38. 后端实现用户登录与资料 API（后端）
39. 后端实现学习记录同步 API（后端）
40. 后端实现课程进度同步 API（后端）
41. 后端实现练习记录同步 API（后端）
42. 后端实现阅读记录同步 API（后端）
43. 后端实现词汇复习记录同步 API（后端）
44. 后端实现会员状态同步 API（后端）
45. Trae 执行后端 API 接入（Trae 执行 / 验证 / 后端）
46. 用户确认支付服务商（用户决策 / 第三方接口）
47. Codex 制定支付集成方案（Codex 分析 / 方案 / 第三方接口）
48. Trae 执行支付集成（Trae 执行 / 验证 / 第三方接口）
49. Trae 执行分享功能（Trae 执行 / 验证）
50. Trae 执行补签功能（Trae 执行 / 验证）
51. Trae 执行成就徽章真实解锁规则（Trae 执行 / 验证）
52. Trae 执行趣味挑战真实逻辑（Trae 执行 / 验证）
53. Codex 制定真机测试方案（Codex 分析 / 方案 / Flutter 环境）
54. Trae 执行 Android 真机测试（Trae 执行 / 验证 / Flutter 环境）
55. Trae 执行 iOS 真机测试（Trae 执行 / 验证 / Flutter 环境）
56. Codex 制定性能优化方案（Codex 分析 / 方案）
57. Trae 执行性能优化（Trae 执行 / 验证）
58. 用户确认崩溃收集服务商（用户决策 / 第三方接口）
59. Trae 执行崩溃收集集成（Trae 执行 / 验证 / 第三方接口）
60. 用户确认隐私政策与用户协议内容（用户决策）
61. Trae 执行隐私政策与用户协议页面（Trae 执行 / 验证）
62. 用户确认商店素材与上架文案（用户决策）
63. Trae 执行商店素材与上架文案准备（Trae 执行 / 验证）
64. Codex 复核审核合规（Codex 分析 / 方案）
65. Trae 执行 Android 上架（Trae 执行 / 验证 / Flutter 环境）
66. Trae 执行 iOS 上架（Trae 执行 / 验证 / Flutter 环境）

必须包含 Codex 和 Trae 协作方式：Codex 负责阅读代码、分析架构、判断风险、制定小步方案、生成可执行指令、复核 Trae 汇报；Trae 负责在本地执行指令、修改文件、运行验证、做 git 检查、commit / push。

## 18. Codex / Trae / 用户协作规则

用户负责：

- 产品方向
- 页面模块取舍
- 课程内容方向
- 学习流程决策
- 会员策略
- 商业策略
- 是否进入下一阶段

Codex 负责：

- 阅读代码
- 分析架构
- 判断风险
- 制定小步方案
- 生成可执行指令
- 复核 Trae 汇报
- 不直接替用户决定产品标准

Trae 负责：

- 在本地执行指令
- 修改文件
- 运行验证
- 做 git 检查
- commit / push
- 不自行决定课程标准
- 不自行新增模块
- 不自行进入 Flutter
- 不自行扩展内容
- 不自行实现会员 / AI / 后端

## 19. 当前禁止事项

- 不改 UI
- 不改布局
- 不改 DOM
- 不改 app.js
- 不改 styles.css
- 不改 index.html
- 不修改任何 JS runtime 源文件
- 不修改 SmallContentSeedV1
- 不创建 Flutter 项目
- 不创建 flutter_app
- 不写 Dart
- 不创建 lib 目录
- 不创建 pubspec.yaml
- 不进入 Content Expansion v1
- 不 approve
- 不生成新课程
- 不生成新单词
- 不生成新阅读
- 不生成新练习
- 不实现会员
- 不实现分享
- 不实现补签
- 不实现语音评测
- 不实现 AI
- 不接后端

## 20. 下一步建议

根据当前审查结果，下一步建议如下：

注意：

不要自动开始下一步。

不要直接给开发指令。

只说明建议下一步可能是什么，并标注需要用户确认。

可能的下一步包括：

- 用户先确认完整功能路线（需要用户确认）
- 课程学习流程细化讨论（需要用户确认）
- 页面布局最终优化（需要用户确认）
- Flutter SDK 安装（需要用户确认）
- Flutter Project Scaffold v1（需要用户确认，需要 Flutter 环境）
- 现有 Web 页面真实功能补全（需要用户确认）
- 某个单页面最终功能完善（需要用户确认）

建议优先级：

1. 用户先确认完整功能路线，明确哪些功能是最终版必须、哪些可以延后
2. 用户确认是否安装 Flutter SDK，决定后续是 Flutter 迁移还是 Web 补全
3. 如果选择 Flutter 路线，下一步是 Flutter Project Scaffold v1
4. 如果选择 Web 补全路线，需要逐页完善真实功能

所有下一步都需要用户确认后才能开始。

## 21. 审计结论

当前项目需要从"数据层 / ViewModel 已完成"转向"最终版真实功能逐项补全"，后续不得把入口、占位、弱化展示当作完成，所有关键功能必须按最终可用标准逐步实现。
