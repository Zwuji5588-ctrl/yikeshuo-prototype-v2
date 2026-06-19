const fs = require('fs');
const code = fs.readFileSync('app.js', 'utf8');
const lines = code.split('\n');

// Find switchPage line
let switchLine = -1;
for (let i = 0; i < lines.length; i++) {
  if (lines[i].includes('function switchPage')) {
    switchLine = i;
    break;
  }
}

// Test from beginning to switchPage
const testCode = lines.slice(0, switchLine + 10).join('\n');
try {
  new Function(testCode);
  console.log('Beginning to switchPage: OK');
} catch(e) {
  console.log('Beginning to switchPage: ERROR -', e.message);
  // Find where the error is
  let lines_tested = 0;
  let step = 100;
  for (let i = step; i < testCode.length; i += step) {
    try {
      new Function(testCode.substring(0, i));
    } catch(e2) {
      // Count lines up to this point
      const substring = testCode.substring(0, i);
      const lineCount = substring.split('\n').length;
      console.log('Error near line', lineCount);
      console.log('Context:');
      const contextLines = substring.split('\n').slice(-10);
      console.log(contextLines.join('\n'));
      break;
    }
  }
}
