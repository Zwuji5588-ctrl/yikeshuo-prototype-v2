const fs = require('fs');
const code = fs.readFileSync('app.js', 'utf8');

// Check specific area around line 454
const lines = code.split('\n');

// Find the line with "const pageHooks = {"
let pageHooksStart = -1;
for (let i = 0; i < lines.length; i++) {
  if (lines[i].includes('const pageHooks = {')) {
    pageHooksStart = i;
    break;
  }
}
console.log('pageHooks starts at line:', pageHooksStart + 1);

// Find the line with "function switchPage"
let switchPageStart = -1;
for (let i = 0; i < lines.length; i++) {
  if (lines[i].includes('function switchPage')) {
    switchPageStart = i;
    break;
  }
}
console.log('switchPage starts at line:', switchPageStart + 1);

// Check syntax from pageHooks to switchPage
const testCode = lines.slice(pageHooksStart, switchPageStart + 10).join('\n');
try {
  new Function(testCode);
  console.log('pageHooks to switchPage: OK');
} catch(e) {
  console.log('pageHooks to switchPage: ERROR - ' + e.message);
}

// Check for mismatched braces in pageHooks section
let braces = 0;
let parens = 0;
let brackets = 0;
for (let i = pageHooksStart; i < switchPageStart; i++) {
  for (const char of lines[i]) {
    if (char === '{') braces++;
    if (char === '}') braces--;
    if (char === '(') parens++;
    if (char === ')') parens--;
    if (char === '[') brackets++;
    if (char === ']') brackets--;
  }
}
console.log('Braces balance (should be 0):', braces);
console.log('Parens balance (should be 0):', parens);
console.log('Brackets balance (should be 0):', brackets);
