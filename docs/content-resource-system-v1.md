# Content Resource System v1

本文档说明「亦可说」内容资源系统 v1 的目标、边界和未来资源接入方式。

当前开发策略：**先搭大框架，再填细节。** 本次只建立资源索引和资源服务框架，不导入真实图片、音频或字体，资源路径使用 placeholder。

---

## 一、目标

为课程音频、标准音频、TTS 音频、鹦鹉插画、徽章资源、阅读文章、单词数据、图标资源、场景图片提供统一资源管理框架。

---

## 二、Content Resource System 负责

* 课程音频资源索引
* 标准音频资源索引
* TTS 音频资源索引
* 鹦鹉插画资源索引
* 徽章资源索引
* 阅读文章资源索引
* 单词数据资源索引
* 图标资源索引
* 场景图片资源索引
* 资源路径规范
* 资源 manifest
* mock resource registry
* 资源查询服务
* 未来 CDN / OSS 资源适配占位

---

## 三、Content Resource System 不负责

* UI 渲染
* 课程内容定义
* 七步课程执行
* 语音评分
* 学习推荐
* 成长激励规则
* 会员权限
* 真实文件上传
* 真实 CDN / OSS 接入
* 图片生成
* 音频生成

---

## 四、文件清单

| 文件 | 作用 |
|------|------|
| `js/resources/resource-schema.js` | 资源常量、资源 ID 生成、资源/manifest/query 验证函数 |
| `js/resources/resource-manifest-v1.js` | 资源 manifest v1，14 个 placeholder 资源项 |
| `js/resources/mock-resource-registry.js` | MockResourceRegistry，基于 manifest 的内存查询注册表 |
| `js/resources/resource-service.js` | ResourceService，包装 registry 提供业务化查询 |
| `scripts/verify-content-resource-system.mjs` | 自动验证脚本 |
| `docs/content-resource-system-v1.md` | 本文档 |

---

## 五、资源类型

| 类型 | 说明 |
|------|------|
| `course_audio` | 课程音频 |
| `standard_audio` | 标准音频（跟读模仿用） |
| `tts_audio` | TTS 合成音频 |
| `parrot_illustration` | 鹦鹉插画 |
| `badge_image` | 徽章图片 |
| `reading_article` | 阅读文章 |
| `word_data` | 单词数据 |
| `icon` | 图标资源 |
| `scene_image` | 场景图片 |

---

## 六、资源状态

| 状态 | 说明 |
|------|------|
| `placeholder` | 占位，路径未对应真实文件 |
| `ready` | 资源已就绪 |
| `missing` | 资源缺失 |
| `deprecated` | 资源已废弃 |

---

## 七、资源存储类型

| 存储类型 | 说明 |
|----------|------|
| `local_placeholder` | 本地占位 |
| `local_asset` | 本地资源文件 |
| `oss_placeholder` | OSS 占位 |
| `cdn_placeholder` | CDN 占位 |

---

## 八、资源对象结构

```
{
  resourceId,
  type,
  key,
  title,
  description,
  path,
  storageType,
  status,
  locale,
  tags,
  relatedStageId,
  relatedUnitId,
  relatedLessonId,
  relatedChunkId,
  metadata,
  createdAt,
  updatedAt
}
```

---

## 九、资源路径规范（placeholder）

```
assets/audio/standard/pre-a1-005-thank-you.mp3
assets/audio/tts/pre-a1-005-thank-you-tts.mp3
assets/images/parrot/parrot_cheer.png
assets/badges/streak-7.png
assets/images/scene/basic-greeting.png
assets/reading/pre-a1-reading-placeholder.json
assets/words/basic-words-placeholder.json
assets/icons/tab-home.png
```

这些路径只是未来资源路径规范，不要求文件真实存在。

---

## 十、与七步课程的未来连接

未来七步课程中的语音相关步骤可从 ResourceService 获取资源：

* `listening_input`：通过 `getStandardAudioForLesson(lessonId)` 获取标准音频
* `imitation`：通过 `getStandardAudioForLesson(lessonId)` 获取跟读音频
* `speaking_output`：可参考场景图 `getSceneImageForLesson(lessonId)`
* `feedback_review`：展示反馈

**本次不接入 Seven-Step Lesson Runner，只保留未来连接说明。**

---

## 十一、与其他系统的关系

| 系统 | 关系 |
|------|------|
| Course Content System | 资源通过 `relatedLessonId` / `relatedChunkId` / `relatedStageId` 与课程内容关联，但本次不改 Course Content |
| Seven-Step Lesson Runner | 未来由 Runner 主动查询资源，本次不接入 |
| Speech Capability System | 未来标准音频可由 SpeechCapabilityService 播放，本次不接入 |
| User Data System | 无直接依赖 |
| Learning Decision System | 无直接依赖 |

---

## 十二、当前禁止事项

* 不导入真实图片 / 音频 / 字体
* 不访问文件系统读取真实资源
* 不接 OSS / CDN
* 不写 fetch / XMLHttpRequest / WebSocket
* 不写 localStorage / IndexedDB
* 不做徽章功能（徽章图片只做索引）
* 不做成长激励
* 不做会员权限
* 不接入 UI
* 不改 app.js / styles.css / index.html
* 不改任何学习引擎
* 不改 Course Content System / Seven-Step Lesson Runner / Speech Capability System / User Data System

---

## 十三、验证

```
node scripts/verify-content-resource-system.mjs
```

成功输出：`All content resource system checks passed`

---

## 十四、未来扩展

* 真实资源文件导入与路径校验
* OSS / CDN adapter 实现
* 资源版本管理
* 按需加载
* 资源编辑器
* 多语言资源
