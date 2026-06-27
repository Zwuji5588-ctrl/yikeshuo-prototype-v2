# Course Content System v1

本文档定义「亦可说」课程内容系统 v1 的目标、边界和数据标准，为后续 Seven-Step Lesson Runner 做准备。

---

## 一、系统职责

Course Content System 负责：

- 阶段课程结构（stage → unit → lesson）
- 单元结构
- 课节结构
- 七步课程内容数据
- 课程目标
- 场景
- 核心表达（target chunks）
- 听力输入
- 重点拆解
- 跟读内容
- 替换练习
- 开口输出任务
- 评测规则
- 复习材料
- 练习关联

---

## 二、系统边界

Course Content System 不负责：

- 页面渲染
- 用户点击流程
- 课程步骤运行（由 Seven-Step Lesson Runner 负责）
- 语音评分
- 推荐逻辑
- 阶段升级判断
- 复习调度
- 会员权限
- 成长激励

---

## 三、数据标准

### 3.1 顶层结构

```
CourseContent {
  version: string,
  stages: Stage[]
}
```

### 3.2 Stage

```
Stage {
  stageId: string,
  stageName: string,
  units: Unit[]
}
```

### 3.3 Unit

```
Unit {
  unitId: string,
  unitName: string,
  lessons: Lesson[]
}
```

### 3.4 Lesson

每节课至少包含以下字段：

| 字段 | 类型 | 说明 |
|------|------|------|
| lessonId | string | 课程唯一标识 |
| stageId | string | 所属阶段 |
| unitId | string | 所属单元 |
| title | string | 课程标题 |
| goal | string | 学习目标 |
| scene | object | 场景信息 |
| targetChunks | array | 核心表达列表 |
| steps | array | 七步内容（固定 7 步） |
| assessmentRules | object | 评测规则 |
| reviewMaterial | object | 复习材料 |
| practiceLinks | object | 练习关联 |

### 3.5 七步步骤类型（固定顺序）

| 顺序 | stepType | 名称 |
|------|----------|------|
| 1 | scene_intro | 场景导入 |
| 2 | listening_input | 听懂输入 |
| 3 | key_breakdown | 重点拆解 |
| 4 | imitation | 跟读模仿 |
| 5 | substitution | 替换表达 |
| 6 | speaking_output | 开口输出 |
| 7 | feedback_review | 反馈复盘 |

### 3.6 TargetChunk

```
TargetChunk {
  chunkId: string,
  text: string,
  meaning: string,
  type: string  // "expression" | "vocabulary" | "grammar" | "pronunciation"
}
```

### 3.7 AssessmentRules

```
AssessmentRules {
  targetChunkIds: string[],
  expectedOutput: string,
  passScore: number  // 0-1
}
```

### 3.8 ReviewMaterial

```
ReviewMaterial {
  lightReviewChunkIds: string[],
  rescuePackId: string
}
```

### 3.9 PracticeLinks

```
PracticeLinks {
  pronunciation: string[],
  vocabulary: string[],
  grammar: string[],
  expression: string[]
}
```

---

## 四、验证规则

- `validateCourseContent(courseContent)` 验证整个课程内容
- `validateStage(stage)` 验证阶段
- `validateUnit(unit)` 验证单元
- `validateLesson(lesson)` 验证课节
- `validateLessonSteps(lesson)` 验证七步顺序和数量

验证失败返回结构化错误，不 throw：

```
{
  valid: boolean,
  errors: [
    { path: string, message: string }
  ]
}
```

---

## 五、当前样例课程

v1 只包含 2 节样例课程：

- `pre-a1-001` — Hello, I'm...
- `pre-a1-005` — Thank you

不大量新增课程内容。后续阶段逐步补充。

---

## 六、文件清单

| 文件 | 说明 |
|------|------|
| `js/data/course-content-schema.js` | Schema 常量和验证函数 |
| `js/data/course-content-v1.js` | v1 课程内容数据 |
| `scripts/verify-course-content-system.mjs` | 验证脚本 |

---

## 七、与现有系统的关系

- **不替换** `js/data/mvp-learning-data.js`（现有 MVP 数据保留）
- **不接入** `app.js`（本次不连接 UI）
- **不改** StageEngine / CourseEngine / AssessmentEngine / PracticeEngine / ReinforcementEngine / LearningState
- 后续 Seven-Step Lesson Runner 将基于本系统数据运行
