# Reading Module Framework v1

## Overview

Reading Module Framework 是 Yikeshuo 应用的阅读模块核心框架，提供分级阅读、分类筛选、进度记录、收藏管理等功能的完整 API。

当前 App 还没有真实用户，所有数据均为 mock 数据。完整 App 功能结构按顺序推进，阅读模块是其中重要的一环。代码现状 vs 产品目标：本框架已实现基础阅读功能框架，包括分级阅读、分类筛选、阅读详情页、长按查词、阅读进度、收藏、阅读完成记录、词库联动、复习联动等核心能力。

## 核心功能

- **分级阅读**：支持 A1/A2/B1 三个等级，每个等级对应不同难度的阅读内容
- **分类筛选**：支持日常、旅行、文化、美食、职场、科技等多个分类
- **阅读详情页**：展示文章内容、生词列表、阅读进度
- **长按查词**：提供查词占位接口，支持后续集成词典功能
- **阅读进度**：实时记录阅读进度，支持断点续读
- **收藏**：支持收藏喜欢的文章，方便后续查看
- **阅读完成记录**：记录阅读完成情况，统计阅读成果
- **词库联动**：与词库系统联动，支持生词添加和复习
- **复习联动**：与复习系统联动，支持阅读内容的复习安排

## 数据存储策略

本框架遵循以下数据存储原则：
- 不写 localStorage
- 不写 IndexedDB
- 所有状态仅在内存中管理
- 提供完整的状态序列化/反序列化 API，方便后续接入持久化存储

## Version

1.0.0

## Constants

- `READING_FRAMEWORK_VERSION`: "1.0.0"
- `STATE_TYPE`: "reading_module_framework"
- `DEFAULT_USER_ID`: "mock-user"
- `SOURCE`: "reading_module_framework_v1"

## Data Structures

### ReadingItem

```javascript
{
  id: string,           // 唯一标识
  title: string,        // 标题
  category: string,     // 分类ID
  level: string,        // 等级ID
  estimatedMinutes: number, // 预估阅读时长(分钟)
  description: string,  // 描述
  coverImage: string,   // 封面图片URL
  wordCount: number,    // 单词数
  newWords: string[],   // 生词列表
  linkedSystems: string[], // 关联系统 ['vocabulary', 'speech', 'review']
  isCompleted: boolean, // 是否已完成
  progress: number,     // 阅读进度(0-100)
  lastReadAt: string,   // 最后阅读时间(ISO)
  source: string,       // 数据来源
}
```

### ReadingCategory

```javascript
{
  id: string,           // 分类标识
  title: string,        // 分类名称
  icon: string,         // 图标名称
  color: string,        // 主题色
}
```

### ReadingLevel

```javascript
{
  id: string,           // 等级标识(A1/A2/B1)
  title: string,        // 等级名称
  description: string,  // 等级描述
  minMinutes: number,   // 最小阅读时长
  maxMinutes: number,   // 最大阅读时长
}
```

### ReadingFrameworkState

```javascript
{
  stateType: string,           // "reading_module_framework"
  version: string,             // 版本号
  userId: string,              // 用户ID
  items: ReadingItem[],        // 阅读项列表
  categories: ReadingCategory[], // 分类列表
  levels: ReadingLevel[],      // 等级列表
  registry: object,            // 阅读项注册表 {id: item}
  stats: ReadingStats,         // 统计数据
  recommendations: ReadingRecommendations, // 推荐内容
  progress: ProgressRecord[],  // 进度记录
  favorites: string[],         // 收藏项ID列表
  history: HistoryRecord[],    // 历史记录
  dictionaryPlaceholder: DictionaryPlaceholder, // 查词占位
  reviewPlaceholder: ReviewPlaceholder, // 复习联动占位
  lastUpdatedAt: string,       // 最后更新时间
}
```

### ReadingStats

```javascript
{
  totalDays: number,       // 总学习天数
  totalMinutes: number,    // 总阅读时长(分钟)
  totalWords: number,      // 总单词数
  totalArticles: number,   // 总完成文章数
  streak: number,          // 连续学习天数
  todayProgress: number,   // 今日进度(0-100)
  todayNewWords: number,   // 今日新词数
  todayMinutes: number,    // 今日阅读时长(分钟)
}
```

### ReadingRecommendations

```javascript
{
  status: string,          // 状态: "placeholder" | "active"
  source: string,          // 推荐来源
  title: string,           // 推荐标题
  reason: string,          // 推荐理由
  itemIds: string[],       // 推荐项ID列表
}
```

### DictionaryPlaceholder

```javascript
{
  status: string,          // 状态: "placeholder"
  lastLookedUp: null,      // 最后查词记录
  pendingWords: string[],  // 待查词列表
}
```

### ReviewPlaceholder

```javascript
{
  status: string,          // 状态: "placeholder"
  pendingReviewCount: number, // 待复习数量
}
```

### ProgressRecord

```javascript
{
  recordType: "reading_progress_record",
  progressId: string,      // 记录ID
  itemId: string,          // 阅读项ID
  itemTitle: string,       // 阅读项标题
  category: string,        // 分类
  level: string,          // 等级
  progress: number,       // 进度(0-100)
  readMinutes: number,    // 阅读时长(分钟)
  newWordsCount: number,  // 新词数量
  isCompleted: boolean,   // 是否完成
  readDate: string,       // 阅读日期(ISO)
  source: string,         // 数据来源
}
```

### HistoryRecord

```javascript
{
  recordType: "reading_history_record",
  historyId: string,      // 记录ID
  itemId: string,         // 阅读项ID
  itemTitle: string,      // 阅读项标题
  category: string,       // 分类
  level: string,          // 等级
  action: string,         // 动作: "view" | "complete"
  timestamp: string,      // 时间戳(ISO)
  source: string,         // 数据来源
}
```

## API

### Default Data APIs

| API | Description |
|-----|-------------|
| `getDefaultReadingItems()` | 获取默认阅读项列表 |
| `getDefaultReadingCategories()` | 获取默认分类列表 |
| `getDefaultReadingLevels()` | 获取默认等级列表 |
| `getDefaultReadingModuleFrameworkState()` | 获取默认框架状态 |
| `getDefaultReadingRecommendations()` | 获取默认推荐内容 |
| `getDefaultReadingStats()` | 获取默认统计数据 |
| `getDefaultReadingProgress()` | 获取默认进度记录 |
| `getDefaultReadingFavorites()` | 获取默认收藏列表 |
| `getDefaultReadingHistory()` | 获取默认历史记录 |
| `getDefaultDictionaryPlaceholder()` | 获取默认查词占位 |
| `getDefaultReviewPlaceholder()` | 获取默认复习占位 |

### State Management APIs

| API | Description |
|-----|-------------|
| `createReadingModuleFrameworkState(initialData)` | 创建框架状态 |
| `getCurrentReadingModuleFrameworkState()` | 获取当前框架状态 |
| `updateReadingModuleFrameworkState(partial)` | 更新框架状态 |
| `resetReadingModuleFrameworkState()` | 重置框架状态 |
| `updateReadingStats(state, partial)` | 更新统计数据 |

### Registry APIs

| API | Description |
|-----|-------------|
| `createReadingItemRegistry(items)` | 创建阅读项注册表 |
| `getReadingItemById(registry, itemId)` | 根据ID获取阅读项 |
| `getReadingItemsByCategory(registry, category)` | 根据分类获取阅读项 |
| `getReadingItemsByLevel(registry, level)` | 根据等级获取阅读项 |

### Validation APIs

| API | Description |
|-----|-------------|
| `validateReadingItem(item)` | 验证阅读项 |
| `validateReadingCategory(category)` | 验证分类 |
| `validateReadingLevel(level)` | 验证等级 |
| `validateReadingItemRegistry(registry)` | 验证注册表 |
| `validateReadingFrameworkState(state)` | 验证框架状态 |

### Progress APIs

| API | Description |
|-----|-------------|
| `createReadingProgressRecord(input)` | 创建进度记录 |
| `applyReadingProgressToState(options)` | 应用进度到状态 |
| `getReadingItemProgress(state, itemId)` | 获取阅读项进度 |

### Favorite APIs

| API | Description |
|-----|-------------|
| `toggleReadingFavorite(options)` | 切换收藏状态 |
| `isReadingItemFavorite(state, itemId)` | 检查是否收藏 |
| `getFavoriteReadingItems(state)` | 获取收藏阅读项 |

### History APIs

| API | Description |
|-----|-------------|
| `createReadingHistoryRecord(input)` | 创建历史记录 |
| `applyReadingHistoryToState(options)` | 应用历史到状态 |
| `getReadingHistory(state)` | 获取历史记录 |

### Summary & Recommendation APIs

| API | Description |
|-----|-------------|
| `getReadingFrameworkSummary(state)` | 获取框架摘要 |
| `getRecommendedReadingItems(state, context)` | 获取推荐阅读项 |
| `createReadingRecommendationPlaceholder(context)` | 创建推荐占位 |

### Placeholder APIs

| API | Description |
|-----|-------------|
| `getDictionaryPlaceholder(state)` | 获取查词占位 |
| `getReviewPlaceholder(state)` | 获取复习占位 |

### Render API

| API | Description |
|-----|-------------|
| `renderReadingModuleFramework(container, state)` | 渲染阅读框架UI |

## Default Data

### Categories

| ID | Title | Icon | Color |
|----|-------|------|-------|
| daily | 日常 | coffee | moss |
| travel | 旅行 | plane | sky |
| culture | 文化 | globe | lavender |
| food | 美食 | utensils | coral |
| work | 职场 | briefcase | wheat |
| tech | 科技 | cpu | purple |

### Levels

| ID | Title | Description |
|----|-------|-------------|
| A1 | 入门 | 基础词汇，简单句子 |
| A2 | 初级 | 常用词汇，日常对话 |
| B1 | 中级 | 丰富词汇，复杂句型 |

### Reading Items

| ID | Title | Category | Level | Minutes |
|----|-------|----------|-------|---------|
| r1 | A cup of coffee, please | daily | A1 | 5 |
| r2 | At the airport | travel | A1 | 4 |
| r3 | A small dinner | food | A1 | 4 |
| r4 | Weekend in London | travel | A2 | 8 |
| r5 | American breakfast | food | A2 | 6 |
| r6 | First day at work | work | A2 | 10 |
| r7 | Tech trends 2024 | tech | B1 | 15 |
| r8 | British tea culture | culture | B1 | 12 |

## Usage

```javascript
// 初始化状态
var state = ReadingModuleFramework.createReadingModuleFrameworkState();

// 获取推荐
var recommendations = ReadingModuleFramework.getRecommendedReadingItems(state);

// 创建进度记录
var progressRecord = ReadingModuleFramework.createReadingProgressRecord({
  itemId: 'r1',
  progress: 100,
  isCompleted: true,
});

// 应用进度
state = ReadingModuleFramework.applyReadingProgressToState({
  state: state,
  progressRecord: progressRecord,
});

// 切换收藏
state = ReadingModuleFramework.toggleReadingFavorite({
  state: state,
  itemId: 'r1',
});

// 渲染UI
ReadingModuleFramework.renderReadingModuleFramework(container, state);
```

## Verification

运行以下命令验证框架：

```bash
node scripts/verify-reading-module-framework.mjs
```

## Dependencies

- 纯 JavaScript，无外部依赖
- 兼容 ES5 语法
- 支持浏览器环境（挂载到 window）
- 支持 Node.js 环境（module.exports）