(function () {
  "use strict";

  var RESOURCE_SYSTEM_VERSION = "1.0.0";

  function makeResource(type, key, data) {
    return {
      resourceId: "res_" + type + "_" + key,
      type: type,
      key: key,
      title: data.title,
      description: data.description,
      path: data.path,
      storageType: data.storageType || "local_placeholder",
      status: data.status || "placeholder",
      locale: data.locale || "en-US",
      tags: data.tags || [],
      relatedStageId: data.relatedStageId || null,
      relatedUnitId: data.relatedUnitId || null,
      relatedLessonId: data.relatedLessonId || null,
      relatedChunkId: data.relatedChunkId || null,
      metadata: data.metadata || {},
      createdAt: data.createdAt || "2026-06-01T00:00:00.000Z",
      updatedAt: data.updatedAt || "2026-06-01T00:00:00.000Z",
    };
  }

  var resources = [
    makeResource("standard_audio", "pre_a1_001_hello", {
      title: "Pre-A1-001 Hello 标准音频",
      description: "Hello, I'm Zhang. 标准朗读音频占位",
      path: "assets/audio/standard/pre-a1-001-hello.mp3",
      tags: ["standard", "pre-a1", "hello"],
      relatedStageId: "pre-a1",
      relatedUnitId: "basic-expressions",
      relatedLessonId: "pre-a1-001",
      relatedChunkId: "chunk_hello",
    }),
    makeResource("standard_audio", "pre_a1_005_thank_you", {
      title: "Pre-A1-005 Thank you 标准音频",
      description: "Thank you. 标准朗读音频占位",
      path: "assets/audio/standard/pre-a1-005-thank-you.mp3",
      tags: ["standard", "pre-a1", "thank-you"],
      relatedStageId: "pre-a1",
      relatedUnitId: "basic-expressions",
      relatedLessonId: "pre-a1-005",
      relatedChunkId: "chunk_thank_you",
    }),
    makeResource("tts_audio", "pre_a1_005_thank_you_tts", {
      title: "Pre-A1-005 Thank you TTS 音频",
      description: "Thank you. TTS 合成音频占位",
      path: "assets/audio/tts/pre-a1-005-thank-you-tts.mp3",
      storageType: "local_placeholder",
      tags: ["tts", "pre-a1", "thank-you"],
      relatedStageId: "pre-a1",
      relatedUnitId: "basic-expressions",
      relatedLessonId: "pre-a1-005",
      relatedChunkId: "chunk_thank_you",
    }),
    makeResource("parrot_illustration", "parrot_home", {
      title: "鹦鹉 home 插画",
      description: "首页鹦鹉插画占位",
      path: "assets/images/parrot/parrot_home.png",
      tags: ["parrot", "home"],
    }),
    makeResource("parrot_illustration", "parrot_cheer", {
      title: "鹦鹉 cheer 插画",
      description: "鼓励鹦鹉插画占位",
      path: "assets/images/parrot/parrot_cheer.png",
      tags: ["parrot", "cheer", "encourage"],
    }),
    makeResource("parrot_illustration", "parrot_speaking", {
      title: "鹦鹉 speaking 插画",
      description: "开口说话鹦鹉插画占位",
      path: "assets/images/parrot/parrot_speaking.png",
      tags: ["parrot", "speaking"],
    }),
    makeResource("badge_image", "streak_7", {
      title: "连续打卡 7 天徽章",
      description: "连续打卡 7 天徽章图片占位",
      path: "assets/badges/streak-7.png",
      tags: ["badge", "streak", "check-in"],
    }),
    makeResource("badge_image", "stage_pre_a1_complete", {
      title: "Pre-A1 阶段完成徽章",
      description: "Pre-A1 阶段完成徽章图片占位",
      path: "assets/badges/stage-pre-a1-complete.png",
      tags: ["badge", "stage", "pre-a1"],
      relatedStageId: "pre-a1",
    }),
    makeResource("scene_image", "basic_greeting", {
      title: "基础打招呼场景图",
      description: "初次见面打招呼场景图片占位",
      path: "assets/images/scene/basic-greeting.png",
      tags: ["scene", "greeting", "pre-a1"],
      relatedStageId: "pre-a1",
      relatedUnitId: "basic-expressions",
      relatedLessonId: "pre-a1-001",
    }),
    makeResource("scene_image", "thank_you", {
      title: "感谢场景图",
      description: "收到帮助后表达感谢场景图片占位",
      path: "assets/images/scene/thank-you.png",
      tags: ["scene", "thank-you", "pre-a1"],
      relatedStageId: "pre-a1",
      relatedUnitId: "basic-expressions",
      relatedLessonId: "pre-a1-005",
    }),
    makeResource("reading_article", "pre_a1_reading_placeholder", {
      title: "Pre-A1 阅读文章占位",
      description: "Pre-A1 阅读文章资源占位",
      path: "assets/reading/pre-a1-reading-placeholder.json",
      tags: ["reading", "pre-a1"],
      relatedStageId: "pre-a1",
      metadata: { wordCount: 0, level: "Pre-A1" },
    }),
    makeResource("word_data", "basic_words_placeholder", {
      title: "基础单词数据占位",
      description: "基础单词数据资源占位",
      path: "assets/words/basic-words-placeholder.json",
      tags: ["word", "vocabulary", "pre-a1"],
      relatedStageId: "pre-a1",
      metadata: { wordCount: 0 },
    }),
    makeResource("icon", "tab_home", {
      title: "首页 Tab 图标占位",
      description: "首页 Tab 图标资源占位",
      path: "assets/icons/tab-home.png",
      tags: ["icon", "tab", "home"],
    }),
    makeResource("icon", "tab_practice", {
      title: "练习 Tab 图标占位",
      description: "练习 Tab 图标资源占位",
      path: "assets/icons/tab-practice.png",
      tags: ["icon", "tab", "practice"],
    }),
  ];

  var resourceManifestV1 = {
    version: RESOURCE_SYSTEM_VERSION,
    resources: resources,
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = resourceManifestV1;
  }

  if (typeof window !== "undefined") {
    window.ResourceManifestV1 = resourceManifestV1;
  }
})();
