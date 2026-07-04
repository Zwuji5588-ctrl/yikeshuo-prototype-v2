# Runtime Asset Boundary Marking v1

## 1. 总体结论

- 当前真实运行主线仍以 `index.html` 加载页面与脚本、`app.js` 处理路由、DOM 和用户交互为中心。
- 学习引擎已有部分真实接入。`LearningState`、`CourseEngine`、`PracticeEngine`、`ReinforcementEngine`、`StageEngine` 被运行流程消费；`AssessmentEngine` 未被 `app.js` 直接调用，但被 `CourseEngine` 和 `PracticeEngine` 间接消费。
- Runtime / ViewModel / Binding 多数属于迁移资产。它们即使被 `index.html` 加载并挂到 `window`，也不等于已经驱动用户可见页面。
- mock / placeholder 只代表模拟能力、测试数据或未来接口位置，不能被视为真实语音、AI、支付、会员、后端或同步能力。
- 当前目标是把 Web 原型整理成 Flutter 可迁移母体，而不是直接迁移 `app.js` 的 DOM 实现。
- 当前底部导航保持 4 Tab：**首页 / 练习 / 阅读 / 我的**。学习 Tab 是历史方案，不允许恢复；课程从首页“继续学习”进入。

## 2. 四类资产定义

| 分类 | 定义 | 处理原则 |
|---|---|---|
| 真实运行线 | 当前用户操作会真实触发，并影响页面、导航或学习状态的代码 | 保持稳定，迁移前提取职责和契约 |
| 迁移资产线 | 已设计或已加载，但尚未真正接管页面，可作为 Flutter 契约、ViewModel 或 Repository 参考的代码 | 保留并审计，不以“已加载”冒充“已接入” |
| mock / placeholder 线 | 模拟服务、假数据、演示逻辑或未来接口占位 | 后续用真实实现替换，产品完成度不计入真实能力 |
| 暂停接入 / 废弃候选线 | 当前不应继续扩展，需后续确认删除、替换或重建的代码 | 暂不删除；单独立项处理，避免误伤运行线 |

## 3. 文件分类表

| 文件路径 | 分类 | index.html 加载 | app.js 调用 | 影响用户可见流程 | 当前处理建议 | 原因 |
|---|---|---:|---:|---:|---|---|
| `index.html` | 真实运行线 | 入口本身 | 是 | 是 | 保持 4 Tab 与课程入口 | 定义页面容器、导航和脚本顺序 |
| `app.js` | 真实运行线 | 是 | 入口本身 | 是 | 渐进提取契约，不大重构 | 当前路由、DOM、交互中心 |
| `styles.css` | 真实运行线 | 是 | 间接 | 是 | 保持视觉稳定 | 驱动当前页面呈现 |
| `js/store.js`, `js/state.js`, `js/weakpoint-store.js` | 真实运行线 | 是 | 是 | 是 | 迁移前明确状态所有权 | 当前状态和存储基础设施 |
| `js/data/mvp-learning-data.js`, `js/data/course-content-v1.js` | 真实运行线 | 是 | 是/经引擎 | 是 | 提取为 Flutter 数据契约 | 当前课程和 MVP 数据源 |
| `js/lesson-session/lesson-session-shell.js` | 真实运行线 | 是 | 是 | 是 | 保留行为契约，重写 UI | 首页课程入口使用的会话壳 |
| `js/home/home-learning-state.js` | 真实运行线 | 是 | 是 | 是 | 后续并入 Home ViewModel Contract | 首页状态被直接读取和更新 |
| `js/practice/practice-module-framework.js` | 真实运行线 | 是 | 是 | 是 | 保留页面行为，后续数据解耦 | `app.js` 直接读取练习状态 |
| `js/reading/reading-module-framework.js` | 真实运行线 | 是 | 是 | 是 | 保留页面行为，后续数据解耦 | `app.js` 直接调用渲染和状态 API |
| `js/profile/profile-growth-summary.js` | 真实运行线 | 是 | 是 | 是 | 提取 Profile ViewModel | 已接入“我的”页摘要 |
| `js/vocabulary/vocabulary-review-framework.js` | 真实运行线（局部） | 是 | 是 | 是 | 保留现有入口，标明 mock 数据 | 页面能力已接入，但数据仍含 mock |
| `js/home/home-runtime-wiring.js` | 迁移资产线 | 是 | 否 | 否 | 用作 Home ViewModel 参考 | 挂到 `window`，未被 `app.js` 消费 |
| `js/practice/practice-runtime-wiring.js` | 迁移资产线 | 是 | 否 | 否 | 用作 Practice ViewModel 参考 | 挂载不代表驱动页面 |
| `js/reading/reading-runtime-wiring.js` | 迁移资产线 | 是 | 否 | 否 | 用作 Reading Contract 参考 | 当前阅读页仍由现有 Framework 驱动 |
| `js/profile/profile-runtime-wiring.js` | 迁移资产线 | 是 | 否 | 否 | 用作 Profile ViewModel 参考 | 尚未接管“我的”页 |
| `js/vocabulary/vocabulary-runtime-wiring.js` | 迁移资产线 | 是 | 否 | 否 | 用作 Vocabulary Contract 参考 | 尚未替代现有词汇 Framework |
| `js/lesson/lesson-runtime-wiring.js` | 迁移资产线 | 是 | 否 | 否 | 用作 Lesson Contract 参考 | 当前课程由 Shell 与引擎链路驱动 |
| `js/content/content-runtime-binding.js` | 迁移资产线 | 是 | 否 | 否 | 用作 Content Repository 参考 | 已加载但未被 `app.js` 消费 |
| `js/content/page-runtime-data-binding.js` | 迁移资产线 | 是 | 否 | 否 | 用作页面数据聚合契约 | 主要由 Runtime Wiring 读取 |
| `js/content/content-pack-registry.js` | 迁移资产线 | 是 | 否 | 否 | 保留内容注册契约 | 注册存在不代表页面已消费内容包 |
| `js/content/small-content-seed-framework.js` | 迁移资产线 | 是 | 否 | 否 | 保留 schema 与种子规范 | 当前不直接驱动页面 |
| `js/runtime/app-runtime.js` | 迁移资产线 | 是 | 否 | 否 | 用作 Flutter bootstrap 参考 | 服务注册框架未接管 Web 启动流程 |
| `js/runtime/runtime-service-registry.js`, `runtime-schema.js` | 迁移资产线 | 是 | 否 | 否 | 保留服务注册与 schema | 契约资产，不是真实后端 |
| `js/runners/seven-step-lesson-runner.js` | 迁移资产线 / 暂停直接迁移 | 是 | 否 | 否 | 保留规则参考，不直接迁移最终 UI | 当前可见课程由另一条 Shell/引擎线路运行 |
| `js/persistence/local-persistence-adapter.js` | 迁移资产线 | 是 | 否 | 否 | 后续统一持久化契约 | 已加载但未接管现有存储 |
| `js/integration/*.js` | 迁移资产线或 placeholder | 是 | 否 | 否 | 仅作系统连接契约参考 | Orchestrator、Gate、Bridge 多为占位 |
| `app.js` 内旧 demo、假 AI 回复和静态 mock 字典 | 暂停接入 / 废弃候选线 | 随 app.js | 是 | 部分是 | 后续逐项替换，不在本任务删除 | 与真实能力边界混杂，直接删除风险高 |
| 当前七步可见课程 UI | 暂停直接迁移 | 是 | 是 | 是 | 保留 Web 运行，Flutter 重建任务流 UI | 七步规则可参考，但不直接作为最终 Flutter 页面逻辑 |

## 4. 学习引擎边界表

| 引擎 | 接入状态 | 直接调用方 | 间接调用方 | 影响流程 | 适合 Flutter 迁移 | 注意事项 |
|---|---|---|---|---|---:|---|
| LearningState | 真实接入 | `app.js`、引擎 | Course/Practice 完成链路 | 结果、弱点、强化包、下一步状态 | 是 | 迁移数据结构和状态规则，不迁移 localStorage 细节 |
| CourseEngine | 真实接入 | `app.js` | AssessmentEngine、LearningState 后续链路 | 七步课程执行与结算 | 部分 | 迁移领域规则；最终 Flutter 课程 UI 需重建 |
| AssessmentEngine | 间接接入 / 引擎内部接入 | 无 `app.js` 直接调用 | `CourseEngine`、`PracticeEngine` | 课程与练习评估、弱点生成 | 是 | 不能标记为“未使用”；需梳理输入输出契约 |
| ReinforcementEngine | 真实接入 | `app.js`、`StageEngine`、`PracticeEngine` | 课程与练习结果链路 | rescue pack、light review、待办强化 | 是 | 当前是 MVP 规则，不等于完整 SM-2/FSRS |
| PracticeEngine | 真实接入 | `app.js` | AssessmentEngine、ReinforcementEngine、LearningState | 练习执行、弱点推荐、强化完成 | 是 | 推荐池仍是规则型 MVP |
| StageEngine | 真实接入 | `app.js` | ReinforcementEngine、LearningState | 阶段结果与下一步推荐 | 是 | 当前阶段体系不等于完整产品课程体系 |

实际链路为：课程执行 -> AssessmentEngine 评估 -> ReinforcementEngine 生成强化 -> PracticeEngine 执行强化 -> LearningState 更新 -> StageEngine 推荐下一步。各环节接入深度不同，但六个引擎都不是“完全未使用”。

## 5. Runtime / ViewModel / Binding 边界表

| 模块 | 已加载但未驱动页面 | 挂 window | app.js 消费 | Flutter 参考价值 | 当前是否禁止直接接管页面 |
|---|---:|---:|---:|---:|---:|
| HomeRuntimeWiring | 是 | 是 | 否 | Home ViewModel | 是 |
| PracticeRuntimeWiring | 是 | 是 | 否 | Practice Recommendation ViewModel | 是 |
| ReadingRuntimeWiring | 是 | 是 | 否 | Reading Data Contract | 是 |
| ProfileRuntimeWiring | 是 | 是 | 否 | Profile ViewModel | 是 |
| VocabularyRuntimeWiring | 是 | 是 | 否 | Vocabulary ViewModel | 是 |
| LessonRuntimeWiring | 是 | 是 | 否 | Lesson Session Contract | 是 |
| ContentRuntimeBinding | 是 | 是 | 否 | Content Repository | 是 |
| PageRuntimeDataBinding | 是 | 是 | 否 | Page Data Provider | 是 |
| ContentPackRegistry | 是 | 是 | 否 | Content Pack Registry | 是 |
| AppRuntime / ServiceRegistry | 是 | 是 | 否 | App Bootstrap / DI | 是 |

“禁止直接接管”不是否定这些模块，而是要求先完成字段契约、数据来源和 fallback 审计，再逐页替换 `app.js` 的职责，避免双轨状态互相覆盖。

## 6. Mock / Placeholder 边界表

| 类型 | 代表文件或位置 | 当前性质 | 真实接入前的结论 |
|---|---|---|---|
| 假语音 | `js/speech/mock-speech-provider.js`, `js/lesson-session/lesson-speech-mock.js`, Web Speech 模拟评分 | mock | 不代表真实 ASR、发音评分或讯飞 SDK 已接入 |
| 语音适配占位 | `js/speech/xunfei-speech-adapter-placeholder.js` | placeholder | 只有接口位置，没有真实供应商实现 |
| 假 AI | `app.js` 中 `AI_REPLIES`、随机/模拟回复 | demo/mock | 不代表真实大模型、对话理解或个性化推荐 |
| 假会员与支付 | `js/entitlements/mock-entitlement-store.js`, `payment-adapter-placeholder.js` | mock/placeholder | 不代表真实订阅、Apple IAP、微信或支付宝已接入 |
| 假用户后端与同步 | `js/user-data/mock-user-data-store.js`, `cloud-sync-adapter-placeholder.js` | mock/placeholder | 不代表云账户、跨设备同步或后端数据库已接入 |
| 假成长与资源存储 | `js/growth/mock-growth-store.js`, `js/resources/mock-resource-registry.js` | mock | 只验证规则和服务接口 |
| 假数据 | `app.js` 的 `mockDictionary`、部分 Framework 默认状态 | demo/mock | 可用于原型展示，不等于生产内容源 |
| 集成占位 | `js/integration/*placeholder.js` | placeholder | 契约存在，不代表系统编排已真实运行 |

## 7. 禁止误判清单

- `index.html` 加载某个 JS 文件，不代表该模块已经驱动页面。
- 模块挂到 `window`，不代表功能已经完成。
- 存在 schema / adapter，不代表真实后端已经接入。
- 存在 speech mock，不代表真实语音识别或评分已经接入。
- 存在 entitlement placeholder，不代表真实会员支付已经接入。
- 存在 runtime wiring，不代表页面已经 ViewModel 化。
- 页面 Framework 被调用，不代表其内部 mock 数据已经生产化。
- 课程七步当前可运行，但不适合直接迁移为最终 Flutter 课程逻辑；应保留领域规则并重建用户任务流。
- 当前 4 Tab 是最新产品决策，不允许恢复学习 Tab。

## 8. 后续执行建议

1. **Route And Page Responsibility Contract v1**：冻结 4 Tab、子页面和入口职责。
2. **Profile ViewModel Consumption v1**：先让“我的”页消费单一 ViewModel，验证渐进替换方法。
3. **Home ViewModel Consumption v1**：统一继续学习、今日状态与摘要数据来源。
4. **Practice Recommendation Data Flow v1**：明确弱点、强化任务和推荐卡的数据链。
5. **Reading Data Contract v1**：拆分文章清单、正文、进度和词汇契约。
6. **Learning Data Flow Integration v1**：统一课程、评估、强化、状态和推荐写入顺序。
7. **Scenario Lesson Task Flow v1**：把七步规则内化为场景微任务状态机。
8. **Mock Placeholder Boundary v1**：为语音、AI、支付、同步逐项定义替换条件。
9. **Flutter Contract Pack v1**：输出 Route、ViewModel、State、Repository、Task Flow 和 Design Token 契约。

本文件只标记边界，不修改业务源码、不删除文件、不改变视觉，也不代表任何 mock 或迁移资产已经完成生产接入。
