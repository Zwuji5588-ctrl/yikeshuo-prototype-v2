(function () {
  "use strict";

  var COURSE_CONTENT_VERSION = "1.0.0";

  function makeSteps(sceneIntro, listening, breakdown, imitation, substitution, speaking, feedback) {
    return [
      { stepType: "scene_intro", title: "场景导入", content: sceneIntro },
      { stepType: "listening_input", title: "听懂输入", content: listening },
      { stepType: "key_breakdown", title: "重点拆解", content: breakdown },
      { stepType: "imitation", title: "跟读模仿", content: imitation },
      { stepType: "substitution", title: "替换表达", content: substitution },
      { stepType: "speaking_output", title: "开口输出", content: speaking },
      { stepType: "feedback_review", title: "反馈复盘", content: feedback },
    ];
  }

  var courseContent = {
    version: COURSE_CONTENT_VERSION,
    stages: [
      {
        stageId: "pre-a1",
        stageName: "Pre-A1 入门阶段",
        units: [
          {
            unitId: "basic-expressions",
            unitName: "基础表达",
            homeLifeMap: {
              nodes: [
                { id: "meet-people", label: "认识朋友", iconKey: "people" },
                { id: "self-intro", label: "自我介绍", iconKey: "person" },
                { id: "receive-help", label: "接受帮助", iconKey: "help" },
                { id: "say-thanks", label: "表达感谢", iconKey: "thanks" },
              ],
              lessonSceneMap: {
                "pre-a1-001": "meet-people",
                "pre-a1-005": "say-thanks",
              },
            },
            lessons: [
              {
                lessonId: "pre-a1-001",
                stageId: "pre-a1",
                unitId: "basic-expressions",
                title: "Hello, I'm...",
                goal: "能用英语打招呼并介绍自己",
                scene: {
                  title: "初次见面打招呼",
                  description: "你遇到一位新朋友，需要用英语打招呼并介绍自己的名字。",
                },
                targetChunks: [
                  {
                    chunkId: "chunk_hello",
                    text: "Hello",
                    meaning: "打招呼",
                    type: "expression",
                  },
                  {
                    chunkId: "chunk_im",
                    text: "I'm...",
                    meaning: "介绍自己",
                    type: "expression",
                  },
                ],
                steps: makeSteps(
                  { description: "展示初次见面场景，引入打招呼和自我介绍目标。" },
                  { audioScript: "Hello, I'm Zhang.", translation: "你好，我是张。" },
                  { chunks: ["chunk_hello", "chunk_im"], notes: "Hello 用于打招呼，I'm + 名字 用于自我介绍。" },
                  { targetText: "Hello, I'm Zhang.", instruction: "跟读标准音频。" },
                  { slots: ["Zhang", "Li", "Wang"], template: "Hello, I'm {name}." },
                  { task: "用英语打招呼并介绍自己的名字。", expectedOutput: "Hello, I'm ..." },
                  { summary: "回顾本课核心表达，记录掌握情况。" }
                ),
                assessmentRules: {
                  targetChunkIds: ["chunk_hello", "chunk_im"],
                  expectedOutput: "Hello, I'm ...",
                  passScore: 0.75,
                },
                reviewMaterial: {
                  lightReviewChunkIds: ["chunk_hello", "chunk_im"],
                  rescuePackId: "rescue_pack_pre_a1_001_hello",
                },
                practiceLinks: {
                  pronunciation: ["chunk_hello"],
                  vocabulary: [],
                  grammar: [],
                  expression: ["chunk_hello", "chunk_im"],
                },
              },
              {
                lessonId: "pre-a1-005",
                stageId: "pre-a1",
                unitId: "basic-expressions",
                title: "Thank you",
                goal: "能在日常场景中表达感谢",
                scene: {
                  title: "收到帮助后表达感谢",
                  description: "朋友帮你拿东西，你需要说谢谢。",
                },
                targetChunks: [
                  {
                    chunkId: "chunk_thank_you",
                    text: "Thank you",
                    meaning: "谢谢你",
                    type: "expression",
                  },
                ],
                steps: makeSteps(
                  { description: "展示收到帮助后表达感谢的场景。" },
                  { audioScript: "Thank you.", translation: "谢谢你。" },
                  { chunks: ["chunk_thank_you"], notes: "Thank you 用于表达感谢，适用于日常各种帮助场景。" },
                  { targetText: "Thank you.", instruction: "跟读标准音频。" },
                  { slots: ["感谢", "多谢"], template: "Thank you." },
                  { task: "在收到帮助后用英语表达感谢。", expectedOutput: "Thank you" },
                  { summary: "回顾本课核心表达，记录掌握情况。" }
                ),
                assessmentRules: {
                  targetChunkIds: ["chunk_thank_you"],
                  expectedOutput: "Thank you",
                  passScore: 0.75,
                },
                reviewMaterial: {
                  lightReviewChunkIds: ["chunk_thank_you"],
                  rescuePackId: "rescue_pack_pre_a1_005_thank_you",
                },
                practiceLinks: {
                  pronunciation: ["chunk_thank_you"],
                  vocabulary: [],
                  grammar: [],
                  expression: ["chunk_thank_you"],
                },
              },
            ],
          },
        ],
      },
    ],
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = courseContent;
  }

  if (typeof window !== "undefined") {
    window.CourseContentV1 = courseContent;
  }
})();
