const fs = require('fs');
const code = fs.readFileSync('app.js', 'utf8');
const lines = code.split('\n');

// Check for syntax errors around switchPage
for (let i = 453; i < 530 && i < lines.length; i++) {
  const testCode = lines.slice(0, i+1).join('\n');
  try {
    new Function(testCode);
  } catch(e) {
    console.log(`Line ${i+1}: ERROR - ${e.message}`);
    console.log('Context:');
    console.log(lines.slice(Math.max(0, i-2), i+3).join('\n'));
    break;
  }
}
console.log('Syntax check complete');
