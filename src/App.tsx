/* Tech Graph — React app using shadcn/ui primitives + Cytoscape.js.
 *
 * Shell component: owns the Cytoscape ref, all navigation/search state and the
 * top-level layout. Graph initialisation, tap handling and resize listening live
 * in GraphCanvas; the overlays are SearchLozenge / DirectionsPanel /
 * ZoomControls.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import cytoscape from 'cytoscape';
import {
  LANGUAGES,
  MACHINES,
  MACHINE_LABELS,
  GROUP_LABELS,
  expandMachines,
  GROUPS,
  GROUP_MEMBERS,
  nodeToGroup,
  isGroup,
  type LanguageLabel,
  type GroupId,
} from './graph';
import { languageId } from './lib/cyElements';
import GraphCanvas from './components/GraphCanvas';
import Key from './components/Key';
import ReachabilityMatrix from './components/ReachabilityMatrix';
import SearchLozenge from './components/SearchLozenge';
import DirectionsPanel from './components/DirectionsPanel';
import ZoomControls from './components/ZoomControls';
import { cn } from './lib/utils';
import './App.css';

export default function App() {
  const cyRef = useRef<cytoscape.Core | null>(null);

  const [navigateMode, setNavigateMode] = useState(false);
  const [view, setView] = useState<'graph' | 'matrix'>('graph');
  const [searchQuery, setSearchQuery] = useState('');
  const [fromValue, setFromValue] = useState('');
  const [toValue, setToValue] = useState('');

  const languageLabels = useMemo(() => [...LANGUAGES], []);
  const searchOptions = useMemo(
    () => [...new Set([...languageLabels, ...MACHINE_LABELS, ...GROUP_LABELS])],
    [],
  );

  // Hidden entry point: the reachability matrix is not linked from the home
  // page. It opens only via the secret link, e.g. ?iykyk or #iykyk.
  useEffect(() => {
    const search = new URLSearchParams(window.location.search);
    const hash = window.location.hash.replace('#', '');
    if (search.has('iykyk') || hash === 'iykyk') {
      setView('matrix');
    }
  }, []);

  const handleInit = useCallback((cy: cytoscape.Core) => {
    cyRef.current = cy;
    window.__cy = cy;
  }, []);

  const handleLanguageTap = useCallback((label: string) => {
    const cy = cyRef.current;
    if (!cy) return;
    const language = cy.nodes().toArray().find((n) => n.data('label') === label);
    if (!language) return;
    cy.elements().removeClass(
      'language-dimmed machine-dimmed highlighted-language highlighted-machine',
    );
    language.addClass('highlighted-language');
  }, []);

  const handleSearch = useCallback((label?: string) => {
    const cy = cyRef.current;
    if (!cy) return;
    const q = (label ?? searchQuery).trim();
    if (!q) return;

    // Search languages (nodes) first, then machines (edges).
    let element = cy.nodes()
      .toArray()
      .find((n) => n.data('label').toLowerCase() === q.toLowerCase());
    let isLanguage = !!element;

    if (!element) {
      element = cy.edges()
        .toArray()
        .find((e) => e.data('label').toLowerCase() === q.toLowerCase());
      isLanguage = false;
    }

    if (!element) {
      return;
    }

    cy.elements().removeClass(
      'language-dimmed machine-dimmed highlighted-language highlighted-machine',
    );
    element.addClass(isLanguage ? 'highlighted-language' : 'highlighted-machine');
    cy.animate({ fit: { eles: element, padding: 80 } }, { duration: 700 });
  }, [searchQuery]);

  const handleNavigate = useCallback(() => {
    const cy = cyRef.current;
    if (!cy) return;
    cy.elements().removeClass(
      'language-dimmed machine-dimmed highlighted-language highlighted-machine',
    );

    const fromId = fromValue;
    const toId = toValue;

    if (!fromId || !toId) {
      return;
    }

    // Resolve from/to values to leaf language labels. A value that matches a
    // group id expands to all of that group's members; otherwise it is treated
    // as a single language label.
    const resolveToLeaves = (value: string): LanguageLabel[] => {
      if (GROUPS.includes(value as GroupId)) {
        return [...GROUP_MEMBERS[value as GroupId]];
      }
      return [value as LanguageLabel];
    };

    const fromLeaves = resolveToLeaves(fromId);
    const toLeaves = resolveToLeaves(toId);
    if (fromLeaves.length === 0 || toLeaves.length === 0) {
      return;
    }

    // If from and to resolve to the same single leaf, just highlight it.
    if (
      fromLeaves.length === 1 &&
      toLeaves.length === 1 &&
      fromLeaves[0] === toLeaves[0]
    ) {
      const leaf = fromLeaves[0];
      const node = cy
        .nodes()
        .toArray()
        .find((n) => n.data('label') === leaf);
      if (node) {
        node.addClass('highlighted-language');
        cy.animate({ fit: { eles: node, padding: 100 } }, { duration: 700 });
      }
      return;
    }

    // Build adjacency from the expanded (flat, leaf-only) graph so algorithms
    // never treat a group as its own logical node.
    const expanded = expandMachines(MACHINES);
    const adj = new Map<LanguageLabel, Set<LanguageLabel>>();
    const revAdj = new Map<LanguageLabel, Set<LanguageLabel>>();
    for (const m of expanded) {
      if (!adj.has(m.source)) adj.set(m.source, new Set());
      adj.get(m.source)!.add(m.target);
      if (!revAdj.has(m.target)) revAdj.set(m.target, new Set());
      revAdj.get(m.target)!.add(m.source);
    }

    // Forward reachable from any from-leaf.
    const forward = new Set<LanguageLabel>();
    let queue = [...fromLeaves];
    while (queue.length) {
      const u = queue.shift()!;
      if (forward.has(u)) continue;
      forward.add(u);
      for (const v of adj.get(u) ?? []) {
        if (!forward.has(v)) queue.push(v);
      }
    }

    // Backward reachable to any to-leaf (walk edges in reverse).
    const backward = new Set<LanguageLabel>();
    queue = [...toLeaves];
    while (queue.length) {
      const v = queue.shift()!;
      if (backward.has(v)) continue;
      backward.add(v);
      for (const u of revAdj.get(v) ?? []) {
        if (!backward.has(u)) queue.push(u);
      }
    }

    // Leaves on some directed path from->to.
    const subgraphLeaves = new Set<LanguageLabel>(
      [...forward].filter((leaf) => backward.has(leaf)),
    );

    if (subgraphLeaves.size === 0) {
      return;
    }

    // --- Map subgraph leaves back to Cytoscape elements -----------------
    const cyNodes = cy.nodes().toArray();

    const subgraphNodeIds = new Set<string>();
    const subgraphGroupIds = new Set<string>();

    for (const leaf of subgraphLeaves) {
      const node = cyNodes.find((n) => n.data('label') === leaf);
      if (node) {
        subgraphNodeIds.add(node.id());
        const group = nodeToGroup(leaf);
        if (group) subgraphGroupIds.add(group);
      }
    }

    // Include group boxes that contain any subgraph leaf.
    for (const groupId of subgraphGroupIds) {
      const node = cyNodes.find((n) => n.id() === groupId);
      if (node) subgraphNodeIds.add(node.id());
    }

    const allNodes = cy.nodes();
    const allEdges = cy.edges();

    const subgraphNodes = allNodes.filter((n) => subgraphNodeIds.has(n.id()));

    // --- Highlight edges ------------------------------------------------
    // An original machine edge is on the subgraph if any of its expanded
    // leaf-to-leaf versions has both endpoints in the subgraph.
    const subgraphEdgeIds = new Set<string>();
    for (const m of MACHINES) {
      const hitsSubgraph = expandMachines([m]).some(
        (em) => subgraphLeaves.has(em.source) && subgraphLeaves.has(em.target),
      );
      if (!hitsSubgraph) continue;

      const s = isGroup(m.source) ? m.source.group : languageId(m.source);
      const t = isGroup(m.target) ? m.target.group : languageId(m.target);
      const edge = allEdges
        .toArray()
        .find(
          (ed) =>
            ed.data('source') === s &&
            ed.data('target') === t &&
            ed.data('label') === m.label,
        );
      if (edge) subgraphEdgeIds.add(edge.id());
    }

    const subgraphEdges = allEdges.filter((e) => subgraphEdgeIds.has(e.id()));

    if (subgraphNodes.empty()) {
      return;
    }

    cy.elements().addClass('language-dimmed machine-dimmed');
    subgraphNodes.removeClass('language-dimmed').addClass('highlighted-language');
    subgraphEdges.removeClass('machine-dimmed').addClass('highlighted-machine');

    cy.animate(
      { fit: { eles: subgraphNodes.union(subgraphEdges), padding: 60 } },
      { duration: 900 },
    );
  }, [fromValue, toValue]);

  // Exposed for e2e test reliability (setting controlled inputs via Puppeteer
  // can double-type characters); not used in production code paths.
  window.__setFromValue = (v: string) => setFromValue(v);
  window.__setToValue = (v: string) => setToValue(v);

  const handleClear = useCallback(() => {
    const cy = cyRef.current;
    if (!cy) return;
    setFromValue('');
    setToValue('');
    setNavigateMode(false);
    cy.elements().removeClass(
      'language-dimmed machine-dimmed highlighted-language highlighted-machine',
    );
    cy.animate({ fit: { eles: cy.elements(), padding: 40 } }, { duration: 600 });
  }, []);

  const handleZoomIn = useCallback(() => {
    const cy = cyRef.current;
    if (!cy) return;
    cy.animate({ zoom: cy.zoom() * 1.4 }, { duration: 400 });
  }, []);

  const handleZoomOut = useCallback(() => {
    const cy = cyRef.current;
    if (!cy) return;
    cy.animate({ zoom: cy.zoom() / 1.4 }, { duration: 400 });
  }, []);

  const handleFitAll = useCallback(() => {
    const cy = cyRef.current;
    if (!cy) return;
    cy.elements().removeClass(
      'language-dimmed machine-dimmed highlighted-language highlighted-machine',
    );
    cy.animate({ fit: { eles: cy.elements(), padding: 40 } }, { duration: 700 });
  }, []);

  return (
    <div className="app">
      {view === 'matrix' ? (
        <ReachabilityMatrix onClose={() => setView('graph')} />
      ) : (
        <>
          <GraphCanvas onInit={handleInit} onLanguageTap={handleLanguageTap} />
          <div className={cn('overlay', 'nav-controls')}>
            <div className="top-left">
              {!navigateMode ? (
                <SearchLozenge
                  value={searchQuery}
                  onChange={setSearchQuery}
                  onSelect={(label) => {
                    setSearchQuery(label);
                    handleSearch(label);
                  }}
                  onSearch={handleSearch}
                  onDirections={() => {
                    setFromValue(searchQuery);
                    setNavigateMode(true);
                  }}
                  options={searchOptions}
                  fixed={false}
                />
              ) : (
                <DirectionsPanel
                  fromValue={fromValue}
                  onFromChange={setFromValue}
                  toValue={toValue}
                  onToChange={setToValue}
                  onNavigate={handleNavigate}
                  onClose={handleClear}
                  languageLabels={languageLabels}
                />
              )}
            </div>
          </div>
          <ZoomControls onZoomIn={handleZoomIn} onZoomOut={handleZoomOut} onFitAll={handleFitAll} />
          <Key />
        </>
      )}
    </div>
  );
}
