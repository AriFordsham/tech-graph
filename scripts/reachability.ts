/* Tech Graph — reachability matrix generator (standalone CLI tool).

Prints the transitive closure of the language graph as a Markdown table plus a
summary. The actual computation lives in src/lib/reachability.ts and is shared
with the UI so the two always agree.

Run:
  npx tsc scripts/reachability.ts --rootDir . --module commonjs --moduleResolution node \
    --target ES2020 --outDir /tmp/opencode/reach-out --esModuleInterop --skipLibCheck --noEmit false
  node /tmp/opencode/reach-out/scripts/reachability.js
*/

import { computeReachability } from '../src/lib/reachability';
import type { LanguageLabel } from '../src/graph';

const { languages, reach, index } = computeReachability();

const pad = (s: string, w: number) => s.padEnd(w, ' ');
const maxLabelLen = Math.max(...languages.map((l) => l.length), 'Reachable from \\ to'.length);
const w = Math.max(maxLabelLen, 10);

const header = pad('Reachable from \\ to', w) + ' | ' + languages.map((l) => pad(l, w)).join(' | ');
const sep = '-'.repeat(w) + '-|-' + languages.map(() => '-'.repeat(w)).join('-|-');

const rows: string[] = [header, sep];
for (let i = 0; i < languages.length; i++) {
  const cells = languages.map((_, j) => (reach[i][j] ? '●' : '○'));
  rows.push(pad(languages[i], w) + ' | ' + cells.map((c) => pad(c, w)).join(' | '));
}

console.log(rows.join('\n'));

// ---------- Summary ----------
console.log('\n--- Summary ---');
const rootIdx = index.get('physical hardware')!;
const reachingRoot = languages
  .map((l, i) => ({ l, i }))
  .filter(({ i }) => reach[i][rootIdx])
  .map(({ l }) => l);
console.log(`Languages that reach 'physical hardware' (${reachingRoot.length}/${languages.length}):`);
console.log('  ' + reachingRoot.join(', '));

const deadEnds = languages
  .map((l, i) => ({ l, i }))
  .filter(
    ({ i }) =>
      !reach[i].some((_, j) => j !== i && reach[i][j]) && // no outgoing reach to others
      languages.every((_, j) => j === i || !reach[j][i]),
  )
  .map(({ l }) => l);
console.log(`Sink languages (no outgoing machine edge): ${deadEnds.join(', ') || 'none'}`);

const unreachablePairs: Array<[LanguageLabel, LanguageLabel]> = [];
for (let i = 0; i < languages.length; i++) {
  for (let j = 0; j < languages.length; j++) {
    if (i !== j && !reach[i][j]) unreachablePairs.push([languages[i], languages[j]]);
  }
}
console.log(`Unreachable ordered pairs (i -> j, i≠j): ${unreachablePairs.length}`);
if (unreachablePairs.length) {
  console.log('  ' + unreachablePairs.map(([a, b]) => `${a} ↛ ${b}`).join('\n  '));
}
