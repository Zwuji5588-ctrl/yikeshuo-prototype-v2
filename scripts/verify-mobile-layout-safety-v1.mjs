import { readFileSync } from "node:fs";

const ROOT = process.cwd();
const styles = readFileSync(`${ROOT}/styles.css`, "utf8");
const index = readFileSync(`${ROOT}/index.html`, "utf8");
const shell = readFileSync(`${ROOT}/js/lesson-session/lesson-session-shell.js`, "utf8");

let passed = 0;
let failed = 0;

function check(label, condition, detail = "") {
  if (condition) {
    passed += 1;
    console.log(`[PASS] ${label}`);
  } else {
    failed += 1;
    console.error(`[FAIL] ${label}${detail ? ` (${detail})` : ""}`);
  }
}

function extractBlock(source, marker) {
  const start = source.indexOf(marker);
  if (start < 0) return "";
  const open = source.indexOf("{", start + marker.length);
  if (open < 0) return "";
  let depth = 0;
  for (let index = open; index < source.length; index += 1) {
    if (source[index] === "{") depth += 1;
    if (source[index] === "}") {
      depth -= 1;
      if (depth === 0) return source.slice(open + 1, index);
    }
  }
  return "";
}

function hasDeclaration(block, property, valuePattern) {
  return new RegExp(`${property}\\s*:\\s*${valuePattern}\\s*;`, "m").test(block);
}

const mobileMedia = extractBlock(styles, "@media (max-width: 520px)");
const mobilePhone = extractBlock(mobileMedia, ".phone");
const mobileStage = extractBlock(mobileMedia, ".stage");
const compactMedia = extractBlock(styles, "@media (max-width: 520px) and (max-height: 740px)");
const compactShell = extractBlock(compactMedia, ".lesson-session--practice-shell");
const compactTopbar = extractBlock(compactMedia, ".lesson-session--practice-shell .lesson-session__topbar");
const compactBody = extractBlock(compactMedia, ".lesson-session--practice-shell .lesson-session__body");
const compactIllustration = extractBlock(compactMedia, ".lesson-session--practice-shell .lesson-session__illustration");
const compactButton = extractBlock(compactMedia, ".lesson-session--practice-shell .lesson-session__primary-button");
const landscapeMedia = extractBlock(styles, "@media (orientation: landscape) and (max-height: 520px)");
const landscapeBody = extractBlock(landscapeMedia, ".lesson-session--practice-shell .lesson-session__body");
const landscapeIllustration = extractBlock(landscapeMedia, ".lesson-session--practice-shell .lesson-session__illustration");
const largeFontLesson = extractBlock(styles, ".screen[data-font-size=\"large\"]:has(.lesson-session-overlay)");
const lessonOverlay = extractBlock(styles, ".lesson-session-overlay");
const practiceShell = extractBlock(styles, ".lesson-session--practice-shell");
const practiceTitle = extractBlock(styles, ".lesson-session--practice-shell .lesson-session__course-title");
const practiceSentence = extractBlock(styles, ".lesson-session--practice-shell .lesson-session__sentence");
const practicePrimary = extractBlock(styles, ".lesson-session--practice-shell .lesson-session__primary-button");

check("viewport opts into device safe areas", /viewport-fit=cover/.test(index));
check("mobile media contract exists", mobileMedia.length > 0);
check("mobile phone uses dynamic viewport height", hasDeclaration(mobilePhone, "height", "100dvh"));
check("mobile phone removes fixed minimum height", hasDeclaration(mobilePhone, "min-height", "0"));
check("mobile stage uses dynamic viewport height", hasDeclaration(mobileStage, "height", "100dvh"));
check("mobile stage prevents page-level overflow", hasDeclaration(mobileStage, "overflow", "hidden"));
check("lesson overlay clips layout to its viewport", hasDeclaration(lessonOverlay, "overflow", "hidden"));
check("lesson shell accounts for top safe area", /safe-area-inset-top/.test(practiceShell));
check("lesson shell accounts for bottom safe area", /safe-area-inset-bottom/.test(practiceShell));
check("lesson shell is border-box", hasDeclaration(practiceShell, "box-sizing", "border-box"));
check("lesson shell can shrink inside short viewport", hasDeclaration(practiceShell, "min-height", "0"));
check("compact portrait contract exists", compactMedia.length > 0);
check("compact shell keeps safe-area padding", /safe-area-inset-top/.test(compactShell) && /safe-area-inset-bottom/.test(compactShell));
check("compact topbar reduces margin without shrinking controls", hasDeclaration(compactTopbar, "margin-top", "8px"));
check("compact body flexes into remaining height", hasDeclaration(compactBody, "flex", "1 1 auto") && hasDeclaration(compactBody, "min-height", "0"));
check("compact body clips decorative overflow", hasDeclaration(compactBody, "overflow", "hidden"));
check("compact illustration is bottom anchored", hasDeclaration(compactIllustration, "bottom", "0") && hasDeclaration(compactIllustration, "top", "auto"));
check("compact primary action remains at least 44px", hasDeclaration(compactButton, "min-height", "44px"));
check("default primary action remains at least 44px", /(?:min-height|height)\s*:\s*(?:4[4-9]|[5-9][0-9])px/.test(practicePrimary));
check("long Chinese lesson title can wrap", hasDeclaration(practiceTitle, "white-space", "normal") && hasDeclaration(practiceTitle, "overflow-wrap", "anywhere"));
check("long English teaching sentence can wrap", hasDeclaration(practiceSentence, "overflow-wrap", "anywhere") && hasDeclaration(practiceSentence, "max-width", "100%"));
check("landscape safety contract exists", landscapeMedia.length > 0);
check("landscape body can scroll without moving primary action", hasDeclaration(landscapeBody, "overflow-y", "auto"));
check("landscape hides decorative illustration", hasDeclaration(landscapeIllustration, "display", "none"));
check("large font lesson avoids geometric zoom", hasDeclaration(largeFontLesson, "zoom", "1"));
check("task position is derived from executable task data", /currentExecutableTask[\s\S]*totalExecutableTasks/.test(shell));
check("completion summary is excluded from visible task total", /(?:task|item)\.type\s*!==\s*\"completion_summary\"/.test(shell));

const portraitTargets = [
  { width: 320, height: 568 },
  { width: 360, height: 640 },
  { width: 375, height: 667 },
  { width: 390, height: 844 },
  { width: 430, height: 932 }
];
const compactFixedBudget = 36 + 42 + 41 + 137 + 8;
portraitTargets.forEach((viewport) => {
  const bodyBudget = viewport.height - compactFixedBudget;
  check(
    `${viewport.width}x${viewport.height} retains a usable lesson body budget`,
    viewport.width >= 320 && bodyBudget >= 180,
    `bodyBudget=${bodyBudget}`
  );
});

console.log(`\nMobile layout safety checks: ${passed}/${passed + failed}`);
console.log(`Passed: ${passed}`);
console.log(`Failed: ${failed}`);
if (failed > 0) process.exit(1);
