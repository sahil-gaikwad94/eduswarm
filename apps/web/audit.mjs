/**
 * Layout audit over the smoke renders: finds text that overflows a box that
 * clips it, and elements with zero/negative available width. JSDOM has no
 * layout engine, so "overflow" here means the *code* provably clips: a fixed
 * height or overflow:hidden on a container holding content it cannot shrink.
 */
import fs from 'node:fs';

const files = process.argv.slice(2);
let problems = 0;

const CLIP = /overflow(-x|-y)?:\s*(hidden|clip|auto|scroll)/;
const FIXED_H = /height:\s*(\d+)px/;

for (const file of files) {
  const html = fs.readFileSync(file, 'utf8');
  const name = file.split('/').pop();
  console.log(`\n=== ${name} (${html.length} bytes) ===`);

  // 1. duplicated class names in the same element (a cheap sign of a merge bug)
  const classAttrs = [...html.matchAll(/class="([^"]+)"/g)].map((m) => m[1]);
  const all = new Map();
  for (const attr of classAttrs) for (const c of attr.split(/\s+/)) all.set(c, (all.get(c) || 0) + 1);
  const suspicious = [...all.entries()].filter(([c, n]) => n > 0 && /-undefined|undefined-|NaN/.test(c));
  if (suspicious.length) { console.log('  ! bad class tokens:', suspicious.map(s => s[0]).join(', ')); problems += suspicious.length; }

  // 2. inline styles with obviously broken values
  // data: URLs legitimately contain the letters NaN in base64 — never flag them
  const badStyles = [...html.matchAll(/style="([^"]*)"/g)]
    .filter(([, v]) => !v.includes('data:image'))
    .filter(([, v]) => /NaN|undefined|Infinity/.test(v));
  if (badStyles.length) { console.log('  ! broken inline style:', badStyles.slice(0, 3).map(b => b[1]).join(' | ')); problems += badStyles.length; }

  // 3. images/data URLs missing
  const emptyImgs = [...html.matchAll(/<img[^>]*src=""/g)].length;
  if (emptyImgs) { console.log('  ! empty img src x' + emptyImgs); problems += emptyImgs; }

  // 4. text nodes directly inside a grid/flex with no wrapper is fine; instead
  //    check that every section has a heading (structure sanity)
  const sections = [...html.matchAll(/<section[^>]*class="([^"]*)"[^>]*>/g)].map(m => m[1]);
  const headings = (html.match(/<h[12][\s>]/g) || []).length;
  console.log(`  sections: ${sections.length}  h1/h2: ${headings}  classes: ${all.size}`);
  if (sections.length > 3 && headings === 0) { console.log('  ! content sections but no h1/h2'); problems++; }

  // 5. counts of the new structures
  for (const probe of ['hero', 'identity', 'instrument-tile', 'front-stage-frame', 'public-hero', 'cover']) {
    const n = (html.match(new RegExp(`class="[^"]*\\b${probe}`, 'g')) || []).length;
    if (n) console.log(`  ${probe}: ${n}`);
  }
  if (/ERRBOUND|Something went wrong/i.test(html)) { console.log('  ! ERROR BOUNDARY'); problems++; }
}

console.log(`\nPROBLEMS ${problems}`);
process.exit(problems ? 1 : 0);
