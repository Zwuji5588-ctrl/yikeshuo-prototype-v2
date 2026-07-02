# Verify All Runner v1

## 目标

`node scripts/verify-all.mjs` 是项目的统一验证入口，按固定顺序串行执行全部验证脚本，避免遗漏并提供统一汇总。

## 执行范围

当前固定执行 24 个脚本：

1. verify-verify-all-runner
2. verify-legacy-naming-audit-guard
3. verify-runtime-usage-boundary-audit
4. verify-home-page-information-integration
5. verify-practice-page-information-integration
6. verify-storage-key-compatibility-migration
7. verify-learning-engines
8. verify-full-app-feature-completion-plan
9. verify-flutter-migration-blueprint
10. verify-flutter-readiness-remaining-feature-plan
11. verify-app-development-status-audit
12. verify-profile-runtime-wiring
13. verify-lesson-runtime-wiring
14. verify-vocabulary-runtime-wiring
15. verify-reading-runtime-wiring
16. verify-practice-runtime-wiring
17. verify-home-runtime-wiring
18. verify-page-runtime-data-binding
19. verify-content-runtime-binding
20. verify-small-content-seed-v1
21. verify-content-pack-registry
22. verify-small-content-seed-framework
23. verify-content-style-schema-standard
24. verify-app-feature-completion-roadmap

Legacy Naming Audit & Guard 会拦截不在明确 allowlist 中的旧命名，避免旧品牌名重新进入代码库。

Runtime Usage Boundary Audit 会持续检查 Web 实际运行线与 Runtime / ViewModel 迁移资产线的边界文档，并保护 UI、业务源码、runtime wiring 和 content seed 不被审计任务误改。

Home Page Information Integration 会检查首页信息仍聚焦今日下一步，并防止调试状态、mock 或课程占位重新进入首页用户界面。

Practice Page Information Integration 会检查练习页保持今日强化推荐、核心五项训练和六项趣味训练三层结构，并防止模块统计、弱点占位或复习联动占位重新进入用户界面。

## 运行规则

- 使用 `process.execPath` 和 `spawnSync`，确保调用当前 Node.js。
- 使用 `stdio: inherit` 流式转发子进程输出，不受默认输出 buffer 容量限制。
- 单项失败后继续执行剩余脚本，最后统一列出成功数、失败数和失败项。
- 任意脚本失败时退出码为 1；全部通过时退出码为 0。
- 不递归调用 `scripts/verify-all.mjs` 自身。

## 非目标

- 不改 UI
- 不改布局
- 不改业务功能
- 不改 `index.html`、`app.js`、`styles.css`
- 不改 LearningState、runtime wiring 或 content seed
- 不创建 Flutter 项目
- 不写 Dart
- 不自动 commit 或 push
