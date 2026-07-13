# Cleanup Legacy Learn Residue v1

## 当前结论

- 当前底部导航是 4 Tab：首页 / 练习 / 阅读 / 我的。
- 学习 Tab 是历史方案，不再恢复，也不新增第 5 个底部 Tab。
- 学习能力通过首页“继续学习”、课程页和练习页承载。

## 搜索范围

本次扫描整个仓库的受 Git 管理文本文件，排除 Git 忽略内容。关键词包括：

`page-learn`、`learn-tab`、`tab-learn`、`nav-learn`、`learnPage`、`pageLearning`、`learning tab`、`学习 Tab`、`学习Tab`、`5 Tab`、`五个 Tab`、`首页 / 学习 / 练习 / 阅读 / 我的`、`首页/学习/练习/阅读/我的`。

为证明运行边界，补充检查了 `data-page="learn"`、`data-target="learn"`、`learn-notify-btn`、底部导航 DOM、`root-learn` 词根速记入口及相关验证脚本。

## 命中项分类表

| 文件 | 命中内容 | 分类 | 处理方式 | 原因 |
|---|---|---|---|---|
| `styles.css` | `.page-learn .learn-notify-btn` | 历史样式残留 | 删除 | 当前 DOM 和脚本均无 `.page-learn` 或通知按钮引用 |
| `styles.css` | `.page-learn.active ~ .tab-bar` | 旧 5 Tab 导航残留 | 删除选择器 | 当前底部导航只有 4 Tab |
| `styles.css` | `.page-learn.active ~ .tab-bar .tab.active` | 旧学习 Tab 激活样式 | 删除 | 不存在可激活的学习 Tab |
| `styles.css` | `learn-notify-btn` / `notify-dot` | 历史样式残留 | 删除 | 全仓仅 CSS 自身命中，无运行引用 |
| `styles.css` | Learning Page 大样式块 | 待独立审计的历史样式 | 保留 | 含通用选择器，避免本次保守任务扩大为样式重构 |
| `docs/architecture/project-architecture-classification-v1.md` | `.page-learn` 待清理说明 | 历史说明 | 更新为已清理 | 避免后续重复判断为待办 |
| `docs/architecture/architecture-cleanup-plan-v1.md` | 学习 Tab 路由待清理说明 | 误导性说明 | 更新审计结论 | `app.js` 未发现独立 `learn` 路由 |
| `IMAGE_ASSETS.md` | `.bird-learn-path` 学习路径页 | 历史资源说明 | 标注非底部 Tab | 避免误解为当前学习 Tab 页面 |
| `index.html` | 4 个 `.tab`：首页 / 练习 / 阅读 / 我的 | 当前真实运行 | 保留 | 当前产品信息架构 |
| `index.html` / `app.js` | 首页继续学习与课程页入口 | 当前真实运行 | 保留 | 当前课程学习主入口 |
| `index.html` / `app.js` | `root-learn` | 当前真实运行 | 保留 | 这是词根速记工具，不是学习 Tab |
| `scripts/verify-small-content-seed-framework.mjs` 等 | 4 Tab 数量断言 | 验证兼容项 | 保留 | 防止误加第 5 个底部 Tab |
| 架构文档 | “不恢复学习 Tab”与旧 5 Tab 历史说明 | 历史决策 | 保留并明确 | 防止未来恢复错误架构 |

## 实际修改

- 删除 `styles.css` 中确认无运行引用的 `.page-learn` 导航和通知按钮样式。
- 修正两份架构文档中的“待清理”状态和不存在的旧学习路由描述。
- 澄清 `IMAGE_ASSETS.md` 中学习路径页属于历史资源说明，不代表底部学习 Tab。
- 保留首页继续学习、课程页、练习页、`root-learn` 词根速记和 4 Tab 验证。
- 保留较大的历史 Learning Page 样式块，待后续按选择器逐项审计，避免扩大本次范围。

## 验证结果

- `verify-all`：未提交状态仅因旧脚本的 `styles.css unchanged` 断言失败；最终提交后 26/26 通过。
- `git status`：提交后工作区干净。
- 未 push。
- 未打 tag。
