const fs = require('fs');
const code = fs.readFileSync('app.js', 'utf8');
const lines = code.split('\n');

// Find exact line of "const pageHooks = {"
let pageHooksLine = -1;
for (let i = 0; i < lines.length; i++) {
  if (lines[i].includes('const pageHooks = {')) {
    pageHooksLine = i;
    break;
  }
}
console.log('pageHooks line:', pageHooksLine + 1);
console.log('Line content:', lines[pageHooksLine]);

// Find the closing "};" of pageHooks
// Look for "};" that follows "lesson:" entry
let braceCount = 0;
let pageHooksEnd = -1;
for (let i = pageHooksLine + 1; i < lines.length; i++) {
  const line = lines[i];
  if (line.includes('lesson:') || line.includes('"lesson"')) {
    // Found lesson entry, now find its end
    let inLesson = false;
    let lessonBraceCount = 0;
    for (let j = i; j < lines.length; j++) {
      for (const char of lines[j]) {
        if (char === '{') { lessonBraceCount++; inLesson = true; }
        if (char === '}') { lessonBraceCount--; }
      }
      if (inLesson && lessonBraceCount === 0) {
        // Found lesson end, next line should be pageHooks end
        console.log('lesson ends at line:', j + 1);
        console.log('Next line:', lines[j + 1]);
        pageHooksEnd = j + 2; // +1 for 0-index, +1 for next line
        break;
      }
    }
    break;
  }
}
console.log('Expected pageHooks end around line:', pageHooksEnd);
console.log('Content at end:', lines.slice(pageHooksEnd - 2, pageHooksEnd + 2));

// Try to compile just the pageHooks section
const pageHooksCode = lines.slice(pageHooksLine, pageHooksEnd).join('\n') + '\n}';
try {
  new Function(pageHooksCode);
  console.log('pageHooks section: OK');
} catch(e) {
  console.log('pageHooks section: ERROR -', e.message);
}
