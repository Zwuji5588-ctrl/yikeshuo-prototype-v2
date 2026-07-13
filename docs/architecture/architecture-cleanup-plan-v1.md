# Architecture Cleanup Plan v1

## 总体结论

当前项目不是要直接进入 Flutter 开发，而是要把现有的 Web 高保真原型整理成**Flutter 可迁移母版**。这意味着：

1. **不做最低成本路线**：不以快速跑通为目标，而是以架构清晰、可迁移性为最高优先级
2. **不跳过工程化阶段**：不直接把 Web 代码搬到 Flutter，而是先在 Web 端完成架构整理和分层
3. **做最高质量路线**：确保每个模块职责清晰、接口明确、数据流转顺畅，为后续 Flutter 迁移打下坚实基础

## 工程化分阶段路线

### Phase 1：边界清理

**目标**：清理历史残留，明确当前稳定边界

**清理范围**：

| 残留项 | 位置 | 处理方式 |
|--------|------|----------|
| `.page-learn` 样式 | `styles.css` | 已在 Cleanup Legacy Learn Residue v1 删除 |
| `.page-learn.active ~ .tab-bar` | `styles.css` | 已在 Cleanup Legacy Learn Residue v1 删除 |
| 旧学习 Tab 路由逻辑 | `app.js` | 审计未发现独立 `learn` 路由，无需修改 |

**稳定边界确认**：

- 当前 4 Tab 底部导航：**首页 / 练习 / 阅读 / 我的**
- 不恢复学习 Tab，不新增第 5 Tab
- 课程页作为子页面通过首页/练习页入口进入

### Phase 2：运行线与迁移资产分层

**目标**：建立清晰的代码分层，明确每条线的职责和边界

#### 真实运行线（Running Line）

| 层级 | 文件 | 职责 |
|------|------|------|
| UI 结构 | `index.html` | 页面容器、Tab 结构、脚本加载 |
| 业务逻辑 | `app.js` | 页面路由、用户交互、DOM 操作 |
| 样式 | `styles.css` | 视觉呈现、响应式布局 |
| 状态管理 | `js/state.js`, `js/store.js` | 全局状态、持久化 |
| 课程流程 | `js/lesson-flow.js`, `js/lesson-session/` | 七步课程运行时 |
| 学习数据 | `js/data/mvp-learning-data.js`, `js/data/course-content-v1.js` | MVP 课程/单词/阅读数据 |

#### Runtime / ViewModel / Binding 迁移资产线（Migration Asset Line）

| 层级 | 文件 | 职责 | 迁移用途 |
|------|------|------|----------|
| 页面 Runtime | `js/home/home-runtime-wiring.js` 等 | 页面数据绑定、ViewModel 映射 | Flutter Page ViewModel 接口定义 |
| 内容 Runtime | `js/content/content-runtime-binding.js` | 内容包加载、数据分发 | Flutter Content Repository |
| 页面数据绑定 | `js/content/page-runtime-data-binding.js` | 页面数据聚合、fallback | Flutter Page Data Provider |
| 内容注册 | `js/content/content-pack-registry.js` | 内容包注册管理 | Flutter Content Pack 管理 |
| 应用 Runtime | `js/runtime/app-runtime.js` | 应用启动、服务注册 | Flutter App 启动流程 |

#### Mock / Placeholder 线（Mock Line）

| 类型 | 文件 | 职责 | 处理方式 |
|------|------|------|----------|
| Mock 实现 | `js/speech/mock-speech-provider.js` 等 | 模拟真实能力 | Flutter 阶段替换为真实 SDK |
| Placeholder | `js/speech/xunfei-speech-adapter-placeholder.js` 等 | 预留接口位置 | Flutter 阶段实现真实适配器 |
| 框架层 | `js/speech/speech-capability-service.js` 等 | 能力定义、Schema | 迁移为 Flutter 服务接口 |

#### 废弃残留线（Legacy Line）

| 项目 | 位置 | 状态 |
|------|------|------|
| `.page-learn` 样式 | `styles.css` | 已清理 |
| 旧学习页路由 | `app.js` | 未发现独立路由；当前由首页进入课程页 |
| 过期数据格式 | `js/data/` | 标记兼容层 |

### Phase 3：稳定页面工程化

**推荐顺序**：我的页 → 首页 → 练习页 → 阅读页

#### 我的页（Profile）

| 维度 | 说明 |
|------|------|
| **数据来源** | `js/profile/profile-runtime-wiring.js`、`js/user-data/user-data-binding.js`、`js/growth/growth-service.js` |
| **ViewModel 责任** | 用户信息、学习统计、成就徽章、服务入口 |
| **app.js 减少责任** | 移除直接 DOM 操作，通过 ViewModel 消费数据 |
| **验证方式** | `scripts/verify-profile-runtime-wiring.mjs` |

#### 首页（Home）

| 维度 | 说明 |
|------|------|
| **数据来源** | `js/home/home-runtime-wiring.js`、`js/home/home-learning-state.js`、`js/engines/learning-state.js` |
| **ViewModel 责任** | 继续学习、今日练习、今日阅读、复习词汇、进度摘要 |
| **app.js 减少责任** | 移除直接数据计算，通过 Runtime Wiring 消费数据 |
| **验证方式** | `scripts/verify-home-page-information-integration.mjs` |

#### 练习页（Practice）

| 维度 | 说明 |
|------|------|
| **数据来源** | `js/practice/practice-runtime-wiring.js`、`js/engines/practice-engine.js`、`js/engines/reinforcement-engine.js` |
| **ViewModel 责任** | 推荐练习、核心训练、趣味训练、弱点强化 |
| **app.js 减少责任** | 移除推荐逻辑，通过 PracticeEngine 获取推荐 |
| **验证方式** | `scripts/verify-practice-page-information-integration.mjs` |

#### 阅读页（Reading）

| 维度 | 说明 |
|------|------|
| **数据来源** | `js/reading/reading-runtime-wiring.js`、`js/data/course-content-v1.js` |
| **ViewModel 责任** | 阅读列表、阅读内容、阅读进度 |
| **app.js 减少责任** | 移除阅读内容管理，通过 Runtime Wiring 获取数据 |
| **验证方式** | `scripts/verify-reading-runtime-wiring.mjs` |

### Phase 4：学习数据联动增强

**目标**：建立完整的学习数据闭环

#### 数据流转链路

```
课程完成
  → CourseEngine.complete()
    → AssessmentEngine.evaluate()
      → LearningState.recordLessonResult()
        → PracticeEngine.getRecommendations()
          → 首页/练习页消费推荐
```

#### 关键增强点

| 环节 | 当前状态 | 增强目标 |
|------|----------|----------|
| 课程结果写入 | 部分写入 | 完整写入 LearningState（completedLessons, lessonResults, weakChunks） |
| 弱点进入练习 | 基础接入 | 弱点自动进入 PracticeEngine 推荐队列 |
| 练习完成清理 | 部分清理 | 练习完成后自动清理对应弱点 |
| 首页消费数据 | 部分消费 | 首页全部卡片消费真实学习数据 |
| 我的页消费数据 | 部分消费 | 统计、成就、进度全部消费真实数据 |

### Phase 5：课程系统重建

**核心理念**：不迁移当前七步可见流程，七步作为隐藏学习逻辑，重建为"场景系列 + 5 分钟微任务流"

#### 当前七步流程定位

- **七步名称**：场景导入 → 听懂一句 → 拆解理解 → 跟读模仿 → 替换表达 → 开口输出 → 反馈复盘
- **定位**：隐藏学习逻辑，不应作为用户可见页面结构
- **处理方式**：保留作为学习引擎内部流程，UI 层面重新设计

#### 重建方向：场景系列 + 5 分钟微任务流

**示例方向**：

| 系列 | 微任务 | 学习目标 |
|------|--------|----------|
| **咖啡店系列** | 点一杯咖啡 | 饮品词汇、点餐对话 |
| **咖啡店系列** | 询问口味偏好 | 形容词、偏好表达 |
| **咖啡店系列** | 支付与取餐 | 数字、支付对话 |
| **通勤系列** | 乘坐地铁 | 交通词汇、路线询问 |
| **通勤系列** | 打车出行 | 地址表达、费用询问 |

**设计原则**：

- 每个微任务 ≤ 5 分钟
- 场景连贯，形成系列
- 用户可见流程简化为：开始 → 练习 → 完成 → 反馈
- 七步学习逻辑隐藏在引擎层

### Phase 6：Flutter Contract 输出

**目标**：输出完整的 Flutter 迁移契约，确保迁移过程可控、可验证

#### 契约清单

| 契约 | 内容 | 交付物 |
|------|------|--------|
| **App 信息架构契约** | 页面层级、导航结构、功能划分 | IA 文档 |
| **Route Contract** | 路由定义、参数传递、页面跳转规则 | Route Schema |
| **Page ViewModel Contract** | 每个页面的 ViewModel 字段定义 | ViewModel Schema |
| **Component Mapping Contract** | Web 组件到 Flutter Widget 的映射 | Component Mapping 表 |
| **Lesson Task Flow Contract** | 课程任务流状态机定义 | Task Flow Schema |
| **LearningState Contract** | 学习状态数据结构定义 | State Schema |
| **Practice Recommendation Contract** | 练习推荐接口定义 | Recommendation Schema |
| **Design Token Contract** | 设计变量（颜色、间距、字号）定义 | Design Token 文档 |
| **Mock / Placeholder Boundary Contract** | Mock 与真实实现的边界定义 | Boundary 文档 |

## 每个阶段的禁止事项

| 禁止事项 | 适用阶段 | 原因 |
|----------|----------|------|
| 不改 4 Tab | 全部阶段 | 保持导航稳定性，避免回归 |
| 不恢复学习 Tab | 全部阶段 | 学习 Tab 已废弃，不应重新激活 |
| 不直接进入 Flutter | Phase 1-5 | 架构未就绪，直接迁移会导致技术债务 |
| 不把七步可见流程迁移为最终课程逻辑 | Phase 5 | 七步是学习逻辑，不是用户体验流程 |
| 不把 mock 当真实能力 | 全部阶段 | Mock 只是占位，不能作为产品功能 |
| 不一次性大重构 app.js | 全部阶段 | 风险太高，采用渐进式替换策略 |

## 推荐执行顺序

| 序号 | 任务名 | 阶段 | 依赖 |
|------|--------|------|------|
| 1 | Cleanup Legacy Learn Residue v1 | Phase 1 | 无 |
| 2 | Runtime Asset Boundary Marking v1 | Phase 2 | #1 |
| 3 | Profile ViewModel Consumption v1 | Phase 3 | #2 |
| 4 | Home ViewModel Consumption v1 | Phase 3 | #3 |
| 5 | Practice Recommendation Data Flow v1 | Phase 3 | #4 |
| 6 | Reading Data Contract v1 | Phase 3 | #5 |
| 7 | Learning Data Linkage Enhancement v1 | Phase 4 | #3-#6 |
| 8 | Scenario Lesson Task Flow v1 | Phase 5 | #7 |
| 9 | Flutter Contract Pack v1 | Phase 6 | #1-#8 |

## 风险说明

### 过早 Flutter 的风险

- **风险描述**：在架构未就绪时直接进入 Flutter 开发
- **影响**：技术债务累积、接口不一致、数据流转不清晰
- **缓解措施**：严格按 Phase 1-5 完成后再进入 Phase 6

### 过度工程化 Web 的风险

- **风险描述**：在 Web 端投入过多精力，忽略 Flutter 迁移目标
- **影响**：时间浪费、错过迁移窗口
- **缓解措施**：每项工作都要评估对 Flutter 迁移的价值

### 旧七步固化风险

- **风险描述**：当前七步流程作为用户可见页面被固化，难以重构
- **影响**：后续重建成本高、用户体验不连贯
- **缓解措施**：尽早将七步转为隐藏逻辑，UI 层面开始新设计

### Mock / Placeholder 误判风险

- **风险描述**：将 Mock 实现误判为真实能力，导致功能缺失
- **影响**：产品功能不完整、用户体验差
- **缓解措施**：在契约中明确标记所有 Mock/Placeholder，迁移时优先替换

### app.js 直接迁移风险

- **风险描述**：将 app.js 的 DOM 操作和业务逻辑直接迁移到 Flutter
- **影响**：代码质量差、性能问题、维护困难
- **缓解措施**：只迁移数据结构和业务规则，不迁移 DOM 操作代码
