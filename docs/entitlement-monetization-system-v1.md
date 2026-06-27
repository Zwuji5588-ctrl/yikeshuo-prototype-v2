# 亦可说 Entitlement & Monetization System v1

## 目标

Entitlement & Monetization System v1 为免费、试用、会员和终身用户提供统一的权益状态、功能限制、权限判断及商业化适配边界。本版本只建立可验证的框架，不接入页面、不执行真实支付，也不创建真实订单。

系统当前负责：

- 用户权益层级结构
- free / trial / member / lifetime 状态结构
- 功能限制规则结构
- 基于权益状态和传入 usage 的功能权限判断
- 订阅状态与订单记录占位
- 支付渠道枚举与 PaymentAdapterPlaceholder
- 纯内存 MockEntitlementStore
- 统一 EntitlementService
- 未来连接 User Data System、会员页和功能 gate 的接口边界

## 不负责的能力

- UI 渲染和“我的”页面布局
- 真实会员页
- 真实支付、扣费和退款
- 微信支付、支付宝或 Apple IAP 接入
- 真实订单创建和订阅校验
- 后端接口和账户系统
- 分享得会员、补签权益和会员活动
- 成长激励、学习推荐、课程执行和语音评分

本版本不接入 `app.js`，不修改现有页面，不发放真实会员权益，不保存真实支付参数，也不包含真实服务地址。

## 文件结构

| 文件 | 职责 |
| --- | --- |
| `js/entitlements/entitlement-schema.js` | 权益、功能、订单和订阅结构及验证 |
| `js/entitlements/entitlement-rules-v1.js` | free / trial / member / lifetime 轻量规则 |
| `js/entitlements/mock-entitlement-store.js` | 基于内存 Map 的异步 Mock Store |
| `js/entitlements/payment-adapter-placeholder.js` | 永远返回 `not_implemented` 的支付占位适配器 |
| `js/entitlements/entitlement-service.js` | Store、Rules 与 Payment Adapter 的统一服务边界 |
| `scripts/verify-entitlement-monetization-system.mjs` | 权益系统与现有系统回归验证 |

## 默认状态

```js
{
  version: "1.0.0",
  userId,
  tier: "free",
  status: "active",
  subscriptionStatus: "none",
  activeUntil: null,
  featureLimits: {},
  orderRecords: [],
  subscriptionRecords: [],
  updatedAt
}
```

权限判断结果：

```js
{
  userId,
  feature,
  allowed,
  tier,
  reason,
  limit,
  usage,
  remaining,
  checkedAt
}
```

## v1 权益规则

### Free

- 核心课程不限次数
- 发音评测每天 5 次
- 口语练习 3 个场景
- 音标训练 12 个音标
- 分级阅读开放 L1-L2
- 生词库 500 词
- 基础复习、基础徽章收藏
- 成长回放和离线资源关闭

### Trial

大部分功能按会员级规则开放，但有效性由 entitlement state 的 `activeUntil` 控制。系统不自行创建试用活动，也不做真实订阅校验。

### Member

- 发音评测每天 50 次
- 口语练习开放全部场景占位
- 音标训练 48 个音标
- 分级阅读全部等级占位
- 生词库不限量
- 完整复习、成长回放和完整徽章收藏
- 离线资源仅保留能力占位

### Lifetime

功能规则与 member 类似，`subscriptionStatus` 使用 `lifetime`，不依赖到期时间。

## 功能权限判断

`createEntitlementCheckResult` 和 `checkFeatureAccess` 只读取：

- 当前 entitlement state
- tier 对应规则
- state 中显式的 feature limit override
- 调用方传入的 `usedToday` / `usedTotal`

系统不统计真实使用量。超过计数限制时返回 `limit_reached`；权益失效时返回 `entitlement_inactive`；试用到期时返回 `trial_expired`。

## PaymentAdapterPlaceholder

占位适配器提供创建、查询、取消、退款和收据校验方法，但全部返回：

```js
{
  adapter: "payment_placeholder",
  provider,
  status: "not_implemented",
  message: "Payment adapter is a placeholder and is not connected yet."
}
```

它不执行真实交易、不生成支付签名、不连接任何支付渠道。`createPaymentOrder` 只把请求交给占位适配器，也不会自动写入 `orderRecords`。

## 未来接入方式

### User Data System

未来通过独立适配层把 EntitlementState 映射到 User Data 的 entitlement 占位字段。本版本不调用或修改 User Data System，避免两个系统在框架阶段互相绑定。

### UI 会员页

未来页面只读取稳定的权益状态和权限判断结果；激活、购买和恢复订阅应通过后端及平台支付适配器完成。本版本不接 UI。

### 功能 Gate

课程、语音、阅读和练习入口未来可调用 `checkFeatureAccess(userId, feature, usage)`。业务模块负责提供 usage 并处理拒绝后的用户体验；Entitlement System 不调用学习引擎，也不改变学习进度。

## 当前限制

- 状态仅保存在内存，刷新后不保留
- 不做真实支付、订单、订阅和收据验证
- 不统计真实功能使用量
- 不处理价格、优惠、税费、续费和退款业务
- 不实现分享得会员或补签权益
- 不接真实后端或账号系统

这些限制是 v1 的明确边界。后续支付接入应通过新的 adapter 实现，不能把渠道逻辑写入 EntitlementService 或现有学习系统。
