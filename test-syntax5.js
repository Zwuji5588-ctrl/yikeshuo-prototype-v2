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

// Find the line "};" after lesson entry
let endLine = -1;
for (let i = pageHooksLine + 1; i < pageHooksLine + 100; i++) {
  if (lines[i].trim() === '};') {
    endLine = i;
    break;
  }
}

console.log('pageHooks: line', pageHooksLine + 1, 'to line', endLine + 1);
console.log('---');

// Extract and test pageHooks section
const pageHooksCode = lines.slice(pageHooksLine, endLine + 1).join('\n');
try {
  new Function(pageHooksCode);
  console.log('pageHooks section: OK');
} catch(e) {
  console.log('pageHooks section: ERROR -', e.message);
  // Show context around error
  const context = lines.slice(Math.max(0, endLine - 10), endLine + 1);
  console.log('Context:');
  console.log(context.join('\n'));
}
