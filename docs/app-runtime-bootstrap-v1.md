# 亦可说 App Runtime Bootstrap v1

## 目标

App Runtime Bootstrap v1 为已完成的系统提供统一初始化入口。未来页面和应用流程通过 Runtime Service Registry 获取服务，不再分别创建 Store、Registry、Provider、Service 和 Integration Placeholder。

本版本只装配 mock runtime，不接入 `app.js`，不启动课程，也不执行用户数据写入、成长奖励或支付检查。

## 负责范围

App Runtime Bootstrap 负责：

- 统一初始化 mock runtime
- 统一创建 RuntimeServiceRegistry
- 统一创建 SpeechCapabilityService
- 统一创建 UserDataService
- 统一创建 ResourceService
- 统一创建 GrowthService
- 统一创建 EntitlementService
- 统一提供 Integration placeholders
- 统一提供 Course Content manifest/data 入口
- 统一提供 Seven-Step Lesson Runner 函数入口
- 统一提供 runtime health check
- 统一提供未来 UI 页面获取 service 的入口

## 不负责范围

- UI 渲染、首页、课程页和“我的”页面逻辑
- 真实课程执行
- 真实语音服务和麦克风调用
- 真实支付与后端
- 真实数据持久化
- 学习推荐算法
- 课程完成写入
- 成长奖励发放
- 会员页面展示和支付状态检查

## Runtime Config

```js
{
  environment: "mock",
  userId,
  enableMockSpeech: true,
  enableMockStores: true,
  createdAt
}
```

v1 的 environment 支持 `mock`、`local_placeholder` 和 `production_placeholder`，但实际 creator 仍只装配本地 mock/placeholder 实现。后两个值用于未来环境分层，不代表已经接入生产能力。

## Service Registry

RuntimeServiceRegistry 是仅使用内存 Map 的同步注册表。每个 entry 结构为：

```js
{
  serviceId,
  serviceName,
  serviceType,
  status,
  instance,
  createdAt
}
```

注册前必须通过 `validateRuntimeServiceEntry`。Registry 提供注册、读取、判断、列出、移除、健康检查和清空接口。

## 注册的 12 个入口

| Service ID | Runtime 实例 |
| --- | --- |
| `course_content` | CourseContentV1 数据入口 |
| `lesson_runner` | SevenStepLessonRunner 函数入口 |
| `speech` | MockSpeechProvider + SpeechCapabilityService |
| `user_data` | MockUserDataStore + UserDataService |
| `content_resource` | ResourceManifestV1 + MockResourceRegistry + ResourceService |
| `growth` | MockGrowthStore + GrowthService |
| `entitlement` | MockEntitlementStore + PaymentAdapterPlaceholder + EntitlementService |
| `integration_contracts` | appSystemContractsV1 |
| `app_flow_orchestrator` | AppFlowOrchestratorPlaceholder |
| `learning_flow_adapter` | LearningFlowAdapterPlaceholder |
| `entitlement_gate` | EntitlementGatePlaceholder |
| `growth_event_bridge` | GrowthEventBridgePlaceholder |

Runtime 只创建这些实例，不调用课程 Runner，不创建用户，不执行语音评测，不写成长事件，也不发起支付。

## Runtime API

`createAppRuntime(config)` 返回：

- `getRuntimeInfo()`：返回版本、环境、状态和服务数量
- `getService(serviceId)`：读取统一服务实例
- `hasService(serviceId)`：判断入口是否已注册
- `listServices()`：列出 service entry
- `getHealth()`：返回 ready/failed/disposed 状态
- `dispose()`：清空内存 Registry 并把 Runtime 标记为 disposed

Runtime health 结构：

```js
{
  status,
  serviceCount,
  readyServiceIds,
  failedServiceIds,
  checkedAt
}
```

## 未来接入方式

未来应用入口可以只创建一次 Runtime，并把它注入页面或流程控制器：

1. 页面通过 `runtime.getService(serviceId)` 获取依赖。
2. 页面不直接创建 Store、Provider 或 Service。
3. 课程流程仍由 Integration plan 和具体系统执行，Runtime 不代替业务编排。
4. 生产环境通过替换 creator 或 dependency factory 接入真实实现。
5. 页面卸载或测试结束时调用 `dispose()` 清理内存实例。

本版本不执行这些 UI 接入步骤，不修改现有页面，也不把 Runtime 挂到全局应用流程中。

## 当前限制

- Runtime 只装配 mock/placeholder 实现
- Runtime 不管理真实生命周期资源
- `dispose()` 仅清空内存 Registry
- config 中的开关暂时作为未来环境配置占位
- 不提供依赖覆盖、懒加载或生产容器
- 不执行真实持久化、课程、语音、支付或后端调用

这些限制确保 Runtime Bootstrap 只承担统一初始化职责，不侵入现有系统的业务边界。
