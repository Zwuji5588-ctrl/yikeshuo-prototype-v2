const fs = require("fs");
const code = fs.readFileSync("app.js", "utf8");

// 逐字符检查语法错误
let position = 0;
let testLength = 100;

while (position < 2000) {
  try {
    new Function(code.substring(0, position + testLength));
    position += testLength;
  } catch(e) {
    // 缩小范围
    if (testLength > 1) {
      testLength = Math.floor(testLength / 2);
    } else {
      console.log("Error near position:", position);
      console.log("Context:");
      const start = Math.max(0, position - 20);
      const end = Math.min(code.length, position + 20);
      console.log(code.substring(start, end));
      break;
    }
  }
}