(function () {
  const chunks = {
    chunk_hello: {
      id: "chunk_hello",
      text: "Hello",
      meaning: "打招呼"
    },
    chunk_im: {
      id: "chunk_im",
      text: "I'm...",
      meaning: "介绍自己"
    },
    chunk_nice_to_meet_you: {
      id: "chunk_nice_to_meet_you",
      text: "Nice to meet you.",
      meaning: "很高兴认识你"
    },
    chunk_i_like: {
      id: "chunk_i_like",
      text: "I like...",
      meaning: "我喜欢..."
    },
    chunk_i_want: {
      id: "chunk_i_want",
      text: "I want...",
      meaning: "我想要..."
    },
    chunk_coffee: {
      id: "chunk_coffee",
      text: "coffee",
      meaning: "咖啡"
    },
    chunk_thank_you: {
      id: "chunk_thank_you",
      text: "Thank you.",
      meaning: "谢谢你"
    }
  };

  const lessons = {
    "pre-a1-001": {
      id: "pre-a1-001",
      title: "Hello, I'm...",
      cefrLevel: "Pre-A1",
      goal: "我能用英语打招呼并介绍自己。",
      coreExpression: "Hello, I'm Zhang.",
      coreChunkIds: ["chunk_hello", "chunk_im"],
      slots: { name: ["Zhang", "Li", "Wang"] }
    },
    "pre-a1-002": {
      id: "pre-a1-002",
      title: "Nice to meet you",
      displayTitle: "回应介绍",
      cefrLevel: "Pre-A1",
      goal: "听到别人介绍自己后，用英语礼貌回应。",
      coreExpression: "Nice to meet you.",
      coreChunkIds: ["chunk_nice_to_meet_you"],
      nextLessonId: "pre-a1-003"
    },
    "pre-a1-003": {
      id: "pre-a1-003",
      title: "I like...",
      displayTitle: "表达喜欢",
      cefrLevel: "Pre-A1",
      goal: "我能用 I like... 表达自己喜欢的东西。",
      coreExpression: "I like coffee.",
      coreChunkIds: ["chunk_i_like", "chunk_coffee"],
      nextLessonId: "pre-a1-004"
    },
    "pre-a1-004": {
      id: "pre-a1-004",
      title: "I want...",
      displayTitle: "表达想要",
      cefrLevel: "Pre-A1",
      goal: "我能用 I want... 表达自己想要某个东西。",
      coreExpression: "I want coffee.",
      coreChunkIds: ["chunk_i_want", "chunk_coffee"],
      nextLessonId: "pre-a1-005"
    },
    "pre-a1-005": {
      id: "pre-a1-005",
      title: "Thank you",
      displayTitle: "感谢与回应",
      cefrLevel: "Pre-A1",
      goal: "我能用 Thank you. 表达感谢。",
      coreExpression: "Thank you.",
      coreChunkIds: ["chunk_thank_you"],
      nextLessonId: "pre-a1-006"
    },
    "pre-a1-006": {
      id: "pre-a1-006",
      title: "Sorry",
      displayTitle: "道歉表达",
      cefrLevel: "Pre-A1",
      placeholder: true
    }
  };

  const rescueTasks = {
    rescue_pack_pre_a1_001_im: {
      id: "rescue_pack_pre_a1_001_im",
      type: "rescue_pack",
      title: "再练一次 I'm...",
      targetChunkIds: ["chunk_im"],
      sourceLessonId: "pre-a1-001"
    },
    rescue_pack_pre_a1_002_nice_to_meet_you: {
      id: "rescue_pack_pre_a1_002_nice_to_meet_you",
      type: "rescue_pack",
      title: "Nice to meet you. 强化",
      targetChunkIds: ["chunk_nice_to_meet_you"],
      sourceLessonId: "pre-a1-002"
    },
    rescue_pack_pre_a1_003_i_like: {
      id: "rescue_pack_pre_a1_003_i_like",
      type: "rescue_pack",
      title: "I like... 强化",
      targetChunkIds: ["chunk_i_like"],
      sourceLessonId: "pre-a1-003"
    },
    rescue_pack_pre_a1_004_i_want: {
      id: "rescue_pack_pre_a1_004_i_want",
      type: "rescue_pack",
      title: "I want... 强化",
      targetChunkIds: ["chunk_i_want"],
      sourceLessonId: "pre-a1-004"
    },
    rescue_pack_pre_a1_005_thank_you: {
      id: "rescue_pack_pre_a1_005_thank_you",
      type: "rescue_pack",
      title: "Thank you 强化",
      targetChunkIds: ["chunk_thank_you"],
      sourceLessonId: "pre-a1-005"
    }
  };

  window.MvpLearningData = {
    chunks,
    lessons,
    rescueTasks,
    names: ["Zhang", "Li", "Wang"],
    getLesson(id) {
      return lessons[id] || null;
    },
    getTask(id) {
      return rescueTasks[id] || null;
    }
  };
})();
