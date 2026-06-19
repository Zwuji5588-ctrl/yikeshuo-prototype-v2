const fs = require('fs');
const code = fs.readFileSync('app.js', 'utf8');
const lines = code.split('\n');

// Find where braces become imbalanced
let braces = 0;
for (let i = 374; i < 454; i++) {
  const line = lines[i];
  let inString = false;
  let strChar = null;
  let escape = false;
  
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
      if (char === strChar) {
        inString = false;
      }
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
  
  if (braces < 0) {
    console.log(`Line ${i+1}: braces went negative! braces=${braces} - "${line.trim()}"`);
    break;
  }
  
  if (i < 380 || (braces > 0 && i > 440)) {
    console.log(`Line ${i+1}: braces=${braces} - "${line.trim().substring(0, 60)}"`);
  }
}

console.log('\nFinal braces:', braces);
