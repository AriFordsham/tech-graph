/* Tech Graph — reachability (transitive closure) of the language graph.

R[i][j] = true  iff language j is reachable from language i by following
machine edges (source -> target) one or more hops.
R[i][i] = true  (a language reaches itself via a path of length 0).

This is the single source of truth for the reachability matrix, used both by
the UI (src/components/ReachabilityMatrix.tsx) and the standalone generator
(scripts/reachability.ts) so the two stay in sync.
*/

import {
  MACHINES,
  LANGUAGES,
  expandMachines,
  type LanguageLabel,
} from '../graph';

export interface ReachabilityResult {
  languages: readonly LanguageLabel[];
  /** reach[i][j] is true iff languages[j] is reachable from languages[i]. */
  reach: boolean[][];
  index: Map<LanguageLabel, number>;
}

/** Compute the transitive closure of the directed language graph via BFS
 *  from every node. */
export function computeReachability(): ReachabilityResult {
  const languages: readonly LanguageLabel[] = LANGUAGES;
  const index = new Map<LanguageLabel, number>();
  languages.forEach((label, i) => index.set(label, i));

  // Adjacency: source -> set of targets (parallel edges deduplicated).
  const adj = new Map<number, Set<number>>();
  for (const m of expandMachines(MACHINES)) {
    const s = index.get(m.source)!;
    const t = index.get(m.target)!;
    if (!adj.has(s)) adj.set(s, new Set());
    adj.get(s)!.add(t);
  }

  const reach = Array.from({ length: languages.length }, () =>
    new Array<boolean>(languages.length).fill(false),
  );

  for (let s = 0; s < languages.length; s++) {
    const seen = reach[s];
    seen[s] = true; // length-0 path
    const stack = [s];
    while (stack.length) {
      const u = stack.pop()!;
      const targets = adj.get(u);
      if (!targets) continue;
      for (const v of targets) {
        if (!seen[v]) {
          seen[v] = true;
          stack.push(v);
        }
      }
    }
  }

  return { languages, reach, index };
}

/** True iff `to` is reachable from `from` (following machine direction). */
export function isReachable(
  reach: boolean[][],
  index: Map<LanguageLabel, number>,
  from: LanguageLabel,
  to: LanguageLabel,
): boolean {
  return reach[index.get(from)!][index.get(to)!];
}
