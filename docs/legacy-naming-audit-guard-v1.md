# Legacy Naming Audit & Guard v1

## 当前问题

项目当前品牌命名为 `yikeshuo`，历史代码和文档中仍可能出现旧命名。旧字符串重新进入业务代码会造成事件名、路径、文档和后续 Flutter 迁移口径不一致。

兼容性存储键 `yikeshow_learning_state_v1` 是必须保留的 legacy key，用于读取历史用户学习状态，不能因品牌清理而破坏迁移。

## 目标

- 对仓库进行大小写不敏感的旧命名扫描。
- 默认阻止 `yikeshow` 和 `yike show` 重新进入仓库。
- 用可审计 allowlist 保留必要的兼容、迁移、验证和历史说明。
- 将 guard 接入 Verify All Runner，成为每次总验证的固定第 2 项。

## 扫描范围

Guard 递归扫描仓库文本文件，并跳过 `.git`、`node_modules`、`dist`、`build` 和 `flutter_app`。二进制文件通过 NUL 字节检测跳过。违规结果报告文件、行和列。

## 允许项

- `js/engines/learning-state.js` 中精确的兼容键 `yikeshow_learning_state_v1` 及其常量声明。
- Storage Key Compatibility Migration 文档和验证脚本。
- 含有禁止旧命名断言的验证脚本、审计文档和迁移规划文档。
- `styles.css` 中既有的历史设计注释，仅按已审计行允许；本任务不修改样式文件。
- `js/runtime/app-runtime.js` 中既有公开兼容标识 `YikeshowAppRuntime`，仅按已审计行隔离允许；本任务不改 runtime wiring。
- 本 guard 的文档与脚本自身，因其必须描述并匹配旧命名。

## 实际审计结果

- 发现并保留了历史学习状态兼容键及对应迁移验证资料。
- 发现的多数旧命名位于负向策略断言、历史审计和验证脚本中，均有明确用途。
- 历史样式注释和 Runtime 兼容标识采用行级 allowlist，没有扩大业务源文件豁免范围。
- `push_output.txt` 已作为临时推送日志清理，不再作为 legacy naming allowlist 文件。
- `serve.pl` 原有旧项目绝对路径已安全改为以脚本目录 `$Bin` 作为服务根目录。
- 未修改任何 UI、业务逻辑、课程内容、学习状态结构或 runtime wiring。

## 风险与约束

Allowlist 过宽会掩盖新问题，因此业务源文件原则上只允许精确行或精确兼容键。代码移动导致行号变化时，验证会失败并要求重新审计，不能静默放行。

清理时不盲目全局替换，也不删除 legacy key；任何兼容项调整都必须先确认迁移影响。

## 非目标

- 不改 UI
- 不改布局
- 不改 index.html
- 不改 app.js
- 不改 styles.css
- 不改 content seed
- 不改 runtime wiring
- 不改 LearningState 数据结构或兼容存储键
- 不创建 Flutter 项目
- 不写 Dart
- 不新增课程或业务功能

## 后续规则

新增代码、事件、路径、文档和资源统一使用 `yikeshuo`。若确需保留新的历史兼容项，必须说明原因并采用最小范围 allowlist，同时补充验证。

Legacy Naming Audit & Guard v1 已建立可持续的旧命名审计边界，在保留必要兼容性的同时阻止旧品牌命名重新进入项目。
