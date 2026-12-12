import fs from 'node:fs';
import path from 'node:path';
import { renderLatexToHtml } from '../src/lib/mathRenderer.ts';

const md = fs.readFileSync('scripts/ch5_content.md', 'utf8');
console.log("Markdown characters:", md.length);

// 1. Check KaTeX display formulas
const displayBlocks = (md.match(/\$\$[\s\S]*?\$\$/g) || []).map((b) =>
  b.replace(/^\$\$/, '').replace(/\$\$$/, '').trim()
);
console.log("Display formulas count:", displayBlocks.length);
for (const expr of displayBlocks) {
  const rendered = renderLatexToHtml(expr, true);
  if (!rendered.ok || rendered.html.includes('katex-error')) {
    console.error("KaTeX DISPLAY ERROR on:", expr, rendered.error);
    process.exit(1);
  }
}

// 2. Check KaTeX inline formulas
const withoutDisplay = md.replace(/\$\$[\s\S]*?\$\$/g, ' ');
const inlineRx = /\$([^$\n]+?)\$/g;
let m;
let inlineCount = 0;
while ((m = inlineRx.exec(withoutDisplay)) !== null) {
  const inner = m[1].trim();
  if (!inner || /^[0-9]+$/.test(inner)) continue;
  inlineCount++;
  const rendered = renderLatexToHtml(inner, false);
  if (!rendered.ok || rendered.html.includes('katex-error')) {
    console.error("KaTeX INLINE ERROR on:", inner, rendered.error);
    process.exit(1);
  }
}
console.log("Inline formulas checked:", inlineCount);

// 3. Check forbidden words
const forbiddenPatterns = [
  /(?:^|[\s،,(.])و\s*غیره(?=$|[\s،,.):؛!؟])/u,
  /(?:^|[\s،,(.])الی\s*آخر(?=$|[\s،,.):؛!؟])/u,
  /(?:^|[\s،,(.])و\s*امثالهم(?=$|[\s،,.):؛!؟])/u,
  /(?:^|[\s،,(.])به\s*همین\s*ترتیب(?=$|[\s،,.):؛!؟])/u,
  /\betc\.(?=\s|$|[),،])/i,
  /شاگرد\s*من/u,
  /دوست\s*من/u,
  /پارت\s*[۰-۹0-9]+\s*از\s*[۰-۹0-9]+/u,
  /احتمالاً/u,
  /قاعدتاً/u
];
for (const rx of forbiddenPatterns) {
  if (rx.test(md)) {
    console.error("FORBIDDEN PATTERN FOUND:", rx);
    process.exit(1);
  }
}
console.log("Zero forbidden or hedging words verified!");

// 4. Check tables
const tableSeparators = md
  .split('\n')
  .map((l) => l.trim())
  .filter((l) => /^\|(?:\s*:?-{3,}:?\s*\|)+$/.test(l));
console.log("Tables found:", tableSeparators.length);
if (tableSeparators.length < 5) {
  console.error("Expected >= 5 tables, got", tableSeparators.length);
  process.exit(1);
}
for (const sep of tableSeparators) {
  const cols = sep.split('|').slice(1, -1).length;
  console.log(`Table column count: ${cols}`);
  if (cols < 2 || cols > 6) {
    console.error("Table columns out of bounds [2..6]:", cols);
    process.exit(1);
  }
}

// 5. Check quizzes
const quizzes = md.match(/\*\*پرسش\s+[۰-۹0-9]+/g) || [];
const answers = md.match(/>\s*\*\*پاسخ تشریحی:\*\*/g) || [];
console.log("Quizzes:", quizzes.length, "Answers:", answers.length);
if (quizzes.length !== 5 || answers.length !== 5) {
  console.error("Expected 5 quizzes and answers, got", quizzes.length, answers.length);
  process.exit(1);
}

// 6. Check worked examples
const examples = md.match(/مثال عددی/g) || [];
console.log("Examples found:", examples.length);
if (examples.length < 2) {
  console.error("Expected >= 2 worked examples, got", examples.length);
  process.exit(1);
}

// 7. Check advance organizer
if (!md.includes('پیش‌سازمان‌دهنده')) {
  console.error("Missing Advance Organizer!");
  process.exit(1);
}

console.log("ALL CHECKS PASSED PERFECTLY!");
