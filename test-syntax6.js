const fs = require('fs');
const code = fs.readFileSync('app.js', 'utf8');
const lines = code.split('\n');

// Check 451-455 lines for hidden chars
console.log('Lines 451-455 (hex):');
for (let i = 450; i <= 455 && i < lines.length; i++) {
  const line = lines[i];
  console.log(`Line ${i+1}: "${line}"`);
  console.log('  Hex:', Buffer.from(line).toString('hex'));
}

// Check for trailing invisible chars after line 452
const line452 = lines[451];
console.log('\nLine 452 analysis:');
console.log('Length:', line452.length);
console.log('Last char code:', line452.charCodeAt(line452.length - 1));

// Try to compile from pageHooks to switchPage (including both)
let endLine = -1;
for (let i = 450; i < lines.length; i++) {
  if (lines[i].includes('function switchPage')) {
    endLine = i;
    break;
  }
}

const testCode = lines.slice(450, endLine + 5).join('\n');
try {
  new Function(testCode);
  console.log('\npageHooks end to switchPage: OK');
} catch(e) {
  console.log('\npageHooks end to switchPage: ERROR -', e.message);
}
