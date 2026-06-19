const fs = require('fs');
const code = fs.readFileSync('app.js', 'utf8');
const lines = code.split('\n');

// Count braces from line 375 (const pageHooks = {) to 454 (function switchPage)
let braces = 0;
let parens = 0;
let inString = null;
let escape = false;

for (let i = 374; i < 454; i++) {
  const line = lines[i];
  for (let j = 0; j < line.length; j++) {
    const char = line[j];
    
    if (escape) {
      escape = false;
      continue;
    }
    
    if (char === '\\') {
      escape = true;
      continue;
    }
    
    if (inString) {
      if (char === inString) {
        inString = null;
      }
      continue;
    }
    
    if (char === '"' || char === "'" || char === '`') {
      inString = char;
      continue;
    }
    
    if (char === '{') braces++;
    if (char === '}') braces--;
    if (char === '(') parens++;
    if (char === ')') parens--;
  }
  
  if (braces !== 0 || parens !== 0) {
    console.log(`Line ${i+1}: braces=${braces}, parens=${parens} - "${line.trim().substring(0, 60)}"`);
  }
}

console.log('\nFinal: braces =', braces, ', parens =', parens);
