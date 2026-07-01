# Verify All Runner v1

## 1. 当前问题

当前每次验证需要手动运行多个脚本，容易漏跑、顺序不一致、汇报分散。项目已有 20 个验证脚本，每次提交前需要逐一手动运行，存在以下风险：

- 漏跑某个验证脚本
- 运行顺序不一致导致结果不可复现
- 汇报格式分散，难以快速判断整体状态
- 新增验证脚本后旧流程未同步

## 2. 本次目标

新增统一验证入口：

```
node scripts/verify-all.mjs
```

用于串行运行项目全部验证脚本，并输出统一结果。一条命令即可完成全部验证，无需手动逐个运行。

## 3. 运行范围

verify-all 会运行以下 20 个验证脚本（按固定顺序）：

- verify-verify-all-runner
- verify-storage-key-compatibility-migration
- verify-learning-engines
- verify-full-app-feature-completion-plan
- verify-flutter-migration-blueprint
- verify-flutter-readiness-remaining-feature-plan
- verify-app-development-status-audit
- verify-profile-runtime-wiring
- verify-lesson-runtime-wiring
- verify-vocabulary-runtime-wiring
- verify-reading-runtime-wiring
- verify-practice-runtime-wiring
- verify-home-runtime-wiring
- verify-page-runtime-data-binding
- verify-content-runtime-binding
- verify-small-content-seed-v1
- verify-content-pack-registry
- verify-small-content-seed-framework
- verify-content-style-schema-standard
- verify-app-feature-completion-roadmap

## 4. 行为规则

verify-all 遵循以下行为规则：

- 按固定顺序运行所有验证脚本
- 每个脚本单独输出结果（运行前输出脚本名，运行后输出通过或失败）
- 中途失败也继续运行剩余脚本，不提前中断
- 最后统一汇总（总数 / 通过数 / 失败数 + 失败脚本列表）
- 任意失败则最终失败，退出码 1
- 全部通过才最终通过，退出码 0
- 不递归调用自己（scripts/verify-all.mjs 不在执行列表中）
- 不修改任何文件
- 不自动 commit
- 不自动 push

## 5. 修改范围

本次只新增以下 3 个文件：

- scripts/verify-all.mjs
- scripts/verify-verify-all-runner.mjs
- docs/verify-all-runner-v1.md

不修改任何现有文件。

## 6. 非目标

本次任务明确不包含以下内容：

- 不改 UI
- 不改布局
- 不改 index.html
- 不改 app.js
- 不改 styles.css
- 不改 js/engines/learning-state.js
- 不改 runtime wiring
- 不改 content seed
- 不改业务功能
- 不生成新内容
- 不实现会员
- 不实现 AI
- 不实现语音评测
- 不接后端
- 不创建 Flutter 项目
- 不写 Dart

## 7. 审计结论

Verify All Runner v1 新增统一验证入口，减少后续手动漏跑验证脚本的风险，并提升每次提交前的工程稳定性。
