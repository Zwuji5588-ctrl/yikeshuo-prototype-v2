const fs = require('fs');
const code = fs.readFileSync('app.js', 'utf8');
const lines = code.split('\n');

// Find "const pageHooks = {"
let startLine = -1;
for (let i = 0; i < lines.length; i++) {
  if (lines[i].includes('const pageHooks = {')) {
    startLine = i;
    break;
  }
}
console.log('pageHooks starts at line', startLine + 1);

// Find the end line (first "};" after lesson)
let endLine = -1;
for (let i = startLine + 1; i < startLine + 100; i++) {
  if (lines[i].trim() === '};') {
    endLine = i;
    break;
  }
}
console.log('pageHooks ends at line', endLine + 1);

// Count braces from start to end (inclusive)
let braces = 0;
let inString = false;
let strChar = null;
let escape = false;

for (let i = startLine; i <= endLine; i++) {
  const line = lines[i];
  for (let j = 0; j < line.length; j++) {
    const char = line[j];
    
    if (escape) { escape = false; continue; }
    if (char === '\\') { escape = true; continue; }
    
    if (inString) {
      if (char === strChar) inString = false;
      continue;
    }
    
    if (char === '"' || char === "'" || char === '`') {
      inString = true;
      strChar = char;
      continue;
    }
    
    if (char === '{') braces++;
    if (char === '}') braces--;
  }
}

console.log('Final braces count (should be 0):', braces);
