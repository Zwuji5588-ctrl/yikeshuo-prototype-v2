const fs = require('fs');
const code = fs.readFileSync('app.js', 'utf8');
const lines = code.split('\n');

// Find switchPage
let switchLine = -1;
for (let i = 0; i < lines.length; i++) {
  if (lines[i].includes('function switchPage')) {
    switchLine = i;
    break;
  }
}

// Find the "};" that closes pageHooks (should be before switchPage)
let endPageHooks = -1;
for (let i = 450; i < switchLine; i++) {
  if (lines[i].trim() === '};') {
    endPageHooks = i;
    break;
  }
}

console.log('pageHooks ends at line', endPageHooks + 1);
console.log('switchPage at line', switchLine + 1);

// Test from pageHooks end to switchPage
const testCode = lines.slice(endPageHooks, switchLine + 5).join('\n');
console.log('\nTest code (lines ' + (endPageHooks+1) + ' to ' + (switchLine+5) + '):');
console.log(testCode);
console.log('---');

try {
  new Function(testCode);
  console.log('Result: OK');
} catch(e) {
  console.log('Result: ERROR -', e.message);
}
