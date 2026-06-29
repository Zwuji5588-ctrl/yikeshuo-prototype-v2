# Full Project Health Audit v1

## 1. Audit Scope

本审计为只读审计，目标是对 yikeshuo-prototype-v2 项目当前状态做一次全面健康检查。

审计范围：
- 当前 Git 状态（分支、HEAD、远程同步）
- 所有稳定 tag 的可解析性
- 已完成模块清单
- scripts 目录下所有 verify 脚本清单
- 串行运行所有 verify 脚本并记录结果
- index.html 中关键脚本加载顺序
- 命名 / API 边界检查（yikeshow / fetch / XMLHttpRequest / WebSocket / API key / 真实后端 URL）
- 工作区干净程度
- 未跟踪文件检查

审计不做的事：
- 不修改 app.js
- 不修改 styles.css
- 不修改 index.html
- 不修改任何 js 业务模块
- 不修改任何 verify 脚本
- 不生成内容
- 不改 UI
- 不修 bug
- 不顺手优化代码
- 不开始新功能
- 不提交本报告

## 2. Current Git State

| 项目 | 值 |
|------|-----|
| 当前分支 | feature-profile |
| 本地 HEAD | dfa75ccf460f302400790e1827623a5100569525 |
| origin/feature-profile | dfa75ccf460f302400790e1827623a5100569525 |
| HEAD 与 origin 是否一致 | 是 |
| 最新 tag | small-content-seed-framework-v1 |
| 最新 tag 指向 commit | dfa75ccf460f302400790e1827623a5100569525 |
| HEAD 是否等于最新 tag | 是 |
| 工作区状态 | 干净（无 modified / 无 untracked） |

## 3. Stable Tags

共 34 个稳定 tag，全部可解析到 commit：

| # | Tag | Commit |
|---|-----|--------|
| 1 | app-feature-completion-roadmap-v1 | a9d9b4f35f893ad587f53e2e3a39f0c40ca99066 |
| 2 | app-framework-complete-v1 | 8df10ec57c9f2aead397b15998524c18a857781f |
| 3 | app-framework-map-v1 | 96fc4a02050011061bff449227de9c2bc3f71f69 |
| 4 | app-runtime-bootstrap-v1 | d46e5f9d4d12ba95a5a13d3e96475e4f84118e7d |
| 5 | app-system-integration-contracts-v1 | 8df10ec57c9f2aead397b15998524c18a857781f |
| 6 | content-resource-system-v1 | cbe2d0738c1808963553ffaca5064c9be5ea6cf7 |
| 7 | content-style-schema-standard-v1 | 6b5fd3e7b3bb2fc5a862cd3d9031fddcb1aff5df |
| 8 | course-content-system-v1 | 496fd56e59b6d34b65b12828c6a7b2f8f0171c26 |
| 9 | entitlement-monetization-system-v1 | 3938e3cc9e70adc1d78703718ceeb4fdf39689a8 |
| 10 | growth-motivation-system-v1 | b146f2963cb4a2d39c287fb3ade9e98f960e6779 |
| 11 | home-learning-state-v1 | dcf163303949e3ca6f1f3bd3c269e74182346078 |
| 12 | learning-engines-due-review-loop-v1 | fc5234b4d4e0c2848b331625c106b8e1463ff14a |
| 13 | learning-engines-mvp-v1 | cf5a64623d7f075c007c6cf59559e6cdaadd2baf |
| 14 | learning-engines-reinforcement-completion-v1 | 270f75ba0a1ef273dcbcaacc0648bfbcc3f6c301 |
| 15 | learning-engines-reinforcement-scheduling-v1 | 94d3cc90ce57c48a212d73e9ab08b8a825947bd3 |
| 16 | learning-engines-review-intervals-v1 | c19ea07dec1b8b8b3f9a96458f99510c0501754b |
| 17 | learning-engines-stage-advance-v1 | c58bb12eeec3f58fb25cca87ba5e2b1df8e47fcd |
| 18 | learning-engines-stage-complete-ui-v1 | 84b68e08e5e462bba3da6c85f7df7c7abbb09a57 |
| 19 | learning-engines-weakness-loop-v1 | 594eb10329cab88aa200824a5d344d80f57cc1fa |
| 20 | lesson-completion-pipeline-v1 | 45c0c91a8de043f3ff7a1023ab98307535da1bd6 |
| 21 | lesson-session-shell-v1 | f2083825423139ac4e0576f85e4e9808b1033590 |
| 22 | lesson-session-ux-polish-v1 | 5787183fb6b809adb83233190476bcbdc8a96192 |
| 23 | local-persistence-adapter-v1 | a23f4948e6b0cd69ffc49d36f379e9e68b3a74dd |
| 24 | practice-module-framework-v1 | 82b03cacf328d299b0e8afc44461d198bd25dd94 |
| 25 | profile-growth-summary-v1 | 2485d8b800c0cbab8f9f0103845445b8266d9f83 |
| 26 | reading-module-framework-v1 | 06990479e19983e3ea30fe5b96e76d1baeb5faa0 |
| 27 | seven-step-lesson-runner-v1 | 396b644f5a386fcfb336ffa7b1e8d809ae54a0d2 |
| 28 | small-content-seed-framework-v1 | dfa75ccf460f302400790e1827623a5100569525 |
| 29 | speech-capability-adapter-v1 | 5d3346e71f3f64d542fa1a8cb8465e1c619b8fec |
| 30 | speech-mock-in-lesson-v1 | 78ee55532d9288a1d9af662375b7fc7dc0390c2d |
| 31 | user-data-binding-v1 | f6b3ba1b9053efec31ac043d496251a2bc71e1d8 |
| 32 | user-data-system-v1 | 7474b71de5b152e1d175d73040d7686c1ec9cb6a |
| 33 | vocabulary-review-framework-v1 | 37073bf1cda70ac6fc44bf94895436acf79867bb |

所有 34 个 tag 均可解析到具体 commit，无损坏 tag。

## 4. Completed Modules

当前主线已完成的 10 个模块：

| # | 模块 | 稳定 tag | 状态 |
|---|------|----------|------|
| 1 | App Feature Completion Roadmap v1 | app-feature-completion-roadmap-v1 | 已完成 |
| 2 | Home Learning State v1 | home-learning-state-v1 | 已完成 |
| 3 | Practice Module Framework v1 | practice-module-framework-v1 | 已完成 |
| 4 | Reading Module Framework v1 | reading-module-framework-v1 | 已完成 |
| 5 | Profile Growth Summary v1 | profile-growth-summary-v1 | 已完成 |
| 6 | Vocabulary & Review Framework v1 | vocabulary-review-framework-v1 | 已完成 |
| 7 | Local Persistence Adapter v1 | local-persistence-adapter-v1 | 已完成 |
| 8 | User Data Binding v1 | user-data-binding-v1 | 已完成 |
| 9 | Content Style & Schema Standard v1 | content-style-schema-standard-v1 | 已完成 |
| 10 | Small Content Seed Framework v1 | small-content-seed-framework-v1 | 已完成 |

## 5. Verify Script Inventory

scripts 目录下共 24 个 verify 脚本：

| # | 脚本 | 大小 (bytes) |
|---|------|-------------|
| 1 | verify-app-feature-completion-roadmap.mjs | 14317 |
| 2 | verify-app-runtime-bootstrap.mjs | 15626 |
| 3 | verify-app-system-integration-contracts.mjs | 20228 |
| 4 | verify-content-resource-system.mjs | 10690 |
| 5 | verify-content-style-schema-standard.mjs | 11453 |
| 6 | verify-course-content-system.mjs | 5163 |
| 7 | verify-entitlement-monetization-system.mjs | 19539 |
| 8 | verify-growth-motivation-system.mjs | 16464 |
| 9 | verify-home-learning-state.mjs | 16781 |
| 10 | verify-learning-engines.mjs | 128293 |
| 11 | verify-lesson-completion-pipeline.mjs | 15058 |
| 12 | verify-lesson-session-shell.mjs | 11730 |
| 13 | verify-lesson-session-ux-polish.mjs | 14403 |
| 14 | verify-local-persistence-adapter.mjs | 11620 |
| 15 | verify-practice-module-framework.mjs | 18880 |
| 16 | verify-profile-growth-summary.mjs | 10386 |
| 17 | verify-reading-module-framework.mjs | 20389 |
| 18 | verify-seven-step-lesson-runner.mjs | 13866 |
| 19 | verify-small-content-seed-framework.mjs | 10833 |
| 20 | verify-speech-capability-adapter.mjs | 16616 |
| 21 | verify-speech-mock-in-lesson.mjs | 19030 |
| 22 | verify-user-data-binding.mjs | 10306 |
| 23 | verify-user-data-system.mjs | 17621 |
| 24 | verify-vocabulary-review-framework.mjs | 12951 |

## 6. Verification Results

所有 24 个 verify 脚本串行运行（一次只跑一个，不并发），全部通过（exit code = 0）。

| # | 脚本 | 通过 | 失败 | 耗时 (秒) | 备注 |
|---|------|------|------|-----------|------|
| 1 | verify-app-feature-completion-roadmap.mjs | 101 | 0 | 163.47 | 通过 |
| 2 | verify-app-runtime-bootstrap.mjs | 94 | 0 | 49.73 | 通过 |
| 3 | verify-app-system-integration-contracts.mjs | 92 | 0 | 24.46 | 通过 |
| 4 | verify-content-resource-system.mjs | 123 | 0 | 3.02 | 通过 |
| 5 | verify-content-style-schema-standard.mjs | 111 | 0 | 0.64 | 通过 |
| 6 | verify-course-content-system.mjs | — | 0 | 0.12 | 通过（输出无计数行，exit 0） |
| 7 | verify-entitlement-monetization-system.mjs | 95 | 0 | 11.42 | 通过 |
| 8 | verify-growth-motivation-system.mjs | 80 | 0 | 6.84 | 通过 |
| 9 | verify-home-learning-state.mjs | — | 0 | 250.65 | 通过（输出无计数行，exit 0，耗时较长） |
| 10 | verify-learning-engines.mjs | — | 0 | 0.29 | 通过（输出使用 emoji 格式，无计数行，exit 0） |
| 11 | verify-lesson-completion-pipeline.mjs | 86 | 0 | 3.57 | 通过 |
| 12 | verify-lesson-session-shell.mjs | 69 | 0 | 2.34 | 通过 |
| 13 | verify-lesson-session-ux-polish.mjs | 69 | 0 | 3.55 | 通过 |
| 14 | verify-local-persistence-adapter.mjs | 92 | 0 | 1.74 | 通过 |
| 15 | verify-practice-module-framework.mjs | — | 0 | 511.94 | 通过（输出无计数行，exit 0，耗时最长） |
| 16 | verify-profile-growth-summary.mjs | 80 | 0 | 1.82 | 通过 |
| 17 | verify-reading-module-framework.mjs | 131 | 0 | 1.65 | 通过 |
| 18 | verify-seven-step-lesson-runner.mjs | 33 | 0 | 0.28 | 通过 |
| 19 | verify-small-content-seed-framework.mjs | 105 | 0 | 0.48 | 通过 |
| 20 | verify-speech-capability-adapter.mjs | 38 | 0 | 0.63 | 通过 |
| 21 | verify-speech-mock-in-lesson.mjs | 109 | 0 | 10.17 | 通过 |
| 22 | verify-user-data-binding.mjs | 94 | 0 | 0.92 | 通过 |
| 23 | verify-user-data-system.mjs | 50 | 0 | 1.52 | 通过 |
| 24 | verify-vocabulary-review-framework.mjs | 111 | 0 | 2.12 | 通过 |

汇总：
- 运行脚本总数：24
- 通过脚本数：24
- 失败脚本数：0
- 总耗时：约 1251 秒（约 20.8 分钟）
- 已捕获计数项的通过项总和（20 个脚本）：101+94+92+123+111+95+80+86+69+69+92+80+131+33+105+38+109+94+50+111 = 1763
- 4 个脚本计数未捕获（输出格式非标准，但 exit 0 确认通过）

## 7. Script Loading Order

index.html 中关键脚本加载顺序检查（行号）：

| 行号 | 脚本 | 顺序 |
|------|------|------|
| 3673 | vocabulary-review-framework.js | 1 |
| 3675 | local-persistence-adapter.js | 2 |
| 3677 | user-data-binding.js | 3 |
| 3679 | content-style-schema-standard.js | 4 |
| 3681 | small-content-seed-framework.js | 5 |
| 3683 | app.js | 6（主应用逻辑，最后加载） |

确认：
- vocabulary-review-framework.js 在 local-persistence-adapter.js 之前 ✓
- local-persistence-adapter.js 在 user-data-binding.js 之前 ✓
- user-data-binding.js 在 content-style-schema-standard.js 之前 ✓
- content-style-schema-standard.js 在 small-content-seed-framework.js 之前 ✓
- small-content-seed-framework.js 在 app.js 之前 ✓
- app.js 是最后一个加载的主应用逻辑 ✓

加载顺序符合依赖链：底层模块先加载，上层模块后加载，app.js 最后加载。

## 8. Naming / API Boundary Check

检查范围：js/ 目录 + index.html

| 检查项 | 结果 | 详情 |
|--------|------|------|
| yikeshow | 发现违规（历史遗留） | js/engines/learning-state.js 第 3 行注释 + 第 9 行 `STORAGE_KEY = "yikeshow_learning_state_v1"` |
| fetch() | 无 | js/ 目录下无 fetch 调用 |
| XMLHttpRequest | 无 | js/ 目录下无 XMLHttpRequest 使用 |
| WebSocket | 无 | js/ 目录下无 WebSocket 使用 |
| API key | 无 | 无真实 API key（"payment secret" 仅作为 contract 描述性标签出现在 system-contracts.js:134，说明该字段不暴露） |
| 真实后端 URL | 无 | js/ 目录下无 https://api/ https://backend/ 等真实后端 URL |

风险说明：
- `yikeshow_learning_state_v1` 出现在 learning-state.js 中，违反"只使用 yikeshuo"的命名约定。这是历史遗留代码，不在本次审计的修改范围内。建议后续在独立任务中修正（将 localStorage key 改为 yikeshuo_learning_state_v1 并做兼容处理）。

## 9. Working Tree Check

| 检查项 | 结果 |
|--------|------|
| git status -sb | `## feature-profile...origin/feature-profile`（无 ahead/behind，无 modified，无 untracked） |
| 未跟踪文件 | 无 |
| 工作区是否干净 | 是（本报告 docs/full-project-health-audit-v1.md 尚未创建前的状态为干净；创建本报告后，仅此 1 个未跟踪文件） |

## 10. Risks Found

| # | 风险 | 严重程度 | 说明 |
|---|------|----------|------|
| 1 | yikeshow 命名违规 | 低 | learning-state.js 使用 `yikeshow_learning_state_v1` 作为 localStorage key，违反"只使用 yikeshuo"约定。历史遗留，不影响功能，建议后续修正。 |
| 2 | 2 个 verify 脚本耗时过长 | 低 | verify-home-learning-state.mjs 耗时 250 秒，verify-practice-module-framework.mjs 耗时 511 秒。可能存在大量同步等待或重复计算。不影响正确性，但影响审计效率。 |
| 3 | 4 个 verify 脚本输出格式不统一 | 低 | verify-course-content-system / verify-home-learning-state / verify-learning-engines / verify-practice-module-framework 的输出未使用标准 "Passed: N, Failed: M" 格式，导致自动解析无法捕获计数。建议后续统一输出格式。 |
| 4 | credential-manager-core 损坏 | 低 | git push/ls-remote 时出现非致命警告 "git: 'credential-manager-core' is not a git command"。git 通过其他方式认证成功，不影响实际推送，但建议修复 credential 配置。 |

无高风险问题。所有验证脚本通过，无真实后端/API/AI 接入，无内容生成。

## 11. Recommended Next Step

根据当前进度和模块依赖关系，建议下一步（不执行，仅建议）：

1. **Small Content Seed v1**（推荐优先）
   - 在 Small Content Seed Framework v1 基础上，生成少量真实种子内容
   - 填充 seed slots（course_seed / reading_seed / vocabulary_seed 等）
   - 进行 draft → internal_review → user_review 评审流程
   - 验证 seed 是否符合 Content Style & Schema Standard v1

2. **Content Expansion v1**（需等 Small Content Seed v1 审核满意后）
   - 在 seed 审核通过后进入内容扩展
   - 当前 `checkExpansionReadiness` 硬编码返回 `canEnterContentExpansion=false`
   - 必须 seed 审核满意后才能开启

3. **Page Framework UI Integration v1**（可与 1 并行规划）
   - 将各模块框架接入页面 UI
   - 不改 tab 结构，不改页面布局

注意：Content Expansion v1 必须等 seed 审核满意后才能进入。不满意则先修改 Content Style & Schema Standard，不继续扩内容。

## 12. Not Started

- 未开始 Small Content Seed v1
- 未开始 Content Expansion v1
- 未开始 Page Framework UI Integration v1
- 未生成真实内容
- 未修改 UI

---

审计完成时间：2026-06-30
审计基线：commit dfa75ccf460f302400790e1827623a5100569525 (small-content-seed-framework-v1)
审计结论：项目健康状态良好，所有 24 个验证脚本通过，工作区干净，无高风险问题。
