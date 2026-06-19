const fs = require('fs');
const code = fs.readFileSync('app.js', 'utf8');
const lines = code.split('\n');

// Test from line 453 (after pageHooks) to switchPage
let switchLine = -1;
for (let i = 0; i < lines.length; i++) {
  if (lines[i].includes('function switchPage')) {
    switchLine = i;
    break;
  }
}

console.log('switchPage at line', switchLine + 1);

// Test from line 453 to switchPage + 5
const testCode = lines.slice(452, switchLine + 5).join('\n');
console.log('\nTest code:');
console.log(lines.slice(452, switchLine + 3).join('\n'));
console.log('---');

try {
  new Function(testCode);
  console.log('Result: OK');
} catch(e) {
  console.log('Result: ERROR -', e.message);
}
