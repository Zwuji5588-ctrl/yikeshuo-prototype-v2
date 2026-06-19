const fs = require('fs');
const code = fs.readFileSync('app.js', 'utf8');
const lines = code.split('\n');

// Check lines 450-455
console.log('Lines 450-455:');
for (let i = 449; i <= 455 && i < lines.length; i++) {
  console.log(`Line ${i+1}: [${lines[i]}]`);
}

// Count braces for line 452
let braces = 0;
const line452 = lines[451];
console.log('\nLine 452 analysis:');
for (const char of line452) {
  if (char === '{') braces++;
  if (char === '}') braces--;
  console.log(`  '${char}' -> braces=${braces}`);
}

// Check if line 452 is included in the 374-454 range
console.log('\nRange check: 374 to 454 includes line 452:', 374 <= 451 && 451 < 454);
