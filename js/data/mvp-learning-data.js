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
