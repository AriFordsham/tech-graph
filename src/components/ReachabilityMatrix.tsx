/* Tech Graph — reachability matrix page.

Renders the transitive closure of the directed language graph (source -> target
machines) as a matrix:

  ●  target language is reachable from the source language
  ○  not reachable
  ●  on the diagonal  = a language reaches itself (path of length 0)

Read-only reference view. Opens full-screen over the graph; click "Back to
graph" to return to the map.
*/

import { Card } from './ui/card';
import { Button } from './ui/button';
import { cn } from '../lib/utils';
import { computeReachability, type ReachabilityResult } from '../lib/reachability';

interface ReachabilityMatrixProps {
  onClose: () => void;
}

export default function ReachabilityMatrix({ onClose }: ReachabilityMatrixProps) {
  const result: ReachabilityResult = computeReachability();
  const { languages, reach } = result;
  const n = languages.length;

  const rootLabel = 'physical hardware';
  const rootIdx = languages.indexOf(rootLabel);
  const reachingRoot = rootIdx >= 0
    ? languages.filter((_, i) => reach[i][rootIdx]).length
    : 0;

  let unreachablePairs = 0;
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      if (i !== j && !reach[i][j]) unreachablePairs++;
    }
  }

  // Languages that reach no other language (sinks — only reach themselves).
  const sinks = languages.filter((_, i) =>
    languages.every((_, j) => j === i || !reach[i][j]),
  );

  return (
    <div className="matrix-page" role="region" aria-label="Reachability matrix">
      <header className="matrix-head">
        <Button type="button" variant="outline" size="sm" onClick={onClose} aria-label="Back to graph">
          ← Back to graph
        </Button>
        <div className="matrix-title">
          <h2>Reachability matrix</h2>
          <p>
            Ordered pairs (source → target) following machine edges in the
            graph's direction. {n} languages total.
          </p>
        </div>
      </header>

      <div className="matrix-wrap">
        <Card>
          <div className="matrix-table-container">
            <table className="matrix-table" aria-label="Language reachability">
              <caption className="sr-only">
                ● reachable · ○ not reachable · diagonal ● = self (length-0 path)
              </caption>
              <colgroup>
                <col style={{ width: 170 }} />
              </colgroup>
              <thead>
                <tr>
                  <th className="corner-cell" scope="col">
                    From \ To
                  </th>
                  {languages.map((label) => (
                    <th key={label} scope="col" title={label}>
                      {label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {languages.map((rowLabel, i) => (
                  <tr key={rowLabel}>
                    <th className="row-label-cell" scope="row" title={rowLabel}>
                      {rowLabel}
                    </th>
                    {languages.map((_, j) => (
                      <td
                        key={j}
                        className={cn(
                          'matrix-cell',
                          reach[i][j] ? 'matrix-cell--yes' : 'matrix-cell--no',
                          i === j ? 'matrix-cell--self' : '',
                        )}
                      >
                        {reach[i][j] ? '●' : '○'}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="matrix-footer">
            <div className="matrix-legend">
              <span className="legend-item">
                <span className="legend-symbol legend-symbol--yes">●</span>{' '}
                reachable
              </span>
              <span className="legend-item">
                <span className="legend-symbol legend-symbol--no">○</span>{' '}
                not reachable
              </span>
              <span className="legend-item">
                <span className="legend-symbol legend-symbol--self">●</span>{' '}
                diagonal = self
              </span>
            </div>
            <div className="matrix-summary">
              <p>
                <strong>{reachingRoot} of {n}</strong> languages reach{' '}
                <em>{rootLabel}</em> (the graph root).{' '}
                {unreachablePairs > 0
                  ? `${unreachablePairs} ordered pair(s) (source → target, source ≠ target) are not reachable.`
                  : 'Every ordered pair of distinct languages is reachable.'}
              </p>
              {sinks.length > 0 && (
                <p>
                  Sink languages (reach only themselves): <em>{sinks.join(', ')}</em>.
                </p>
              )}
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
