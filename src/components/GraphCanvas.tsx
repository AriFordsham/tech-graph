/* Tech Graph — Cytoscape canvas layer.

Owns the Cytoscape core instance, its ref, the tap handler and the window
resize listener. Notifies the parent via onInit (passes the core) and
onLanguageTap (passes the tapped language's label). All graph behaviour (highlighting,
fitting, navigation) lives in the parent and is driven through the cy ref.
*/

import cytoscape from 'cytoscape';
import fcose from 'cytoscape-fcose';
import { useEffect, useRef } from 'react';
import { toCyElements } from '../lib/cyElements';

cytoscape.use(fcose);

export const CY_STYLE: cytoscape.StylesheetStyle[] = [
  {
    selector: 'node',
    style: {
      label: 'data(label)',
      // Box languages with labels centered inside, sized to fit the label text.
      shape: 'roundrectangle',
      'text-valign': 'center',
      'text-halign': 'center',
      color: '#ffffff',
      'font-size': '10',
      'font-weight': 600,
      'text-wrap': 'wrap',
      'text-max-width': '120',
      'text-outline-width': 0,
      'background-color': 'data(color)',
      'border-width': 2,
      'border-color': '#cbd5e1',
      'border-opacity': 0.7,
      width: 'data(width)',
      height: 'data(height)',
      'z-index': 10,
    },
  },
  {
    // Group (compound parent) nodes: the containing box with label inside.
    selector: 'node[isGroup]',
    style: {
      label: 'data(label)',
      shape: 'rectangle',
      'text-valign': 'center',
      'text-halign': 'center',
      color: '#0f172a',
      'font-size': '10',
      'font-weight': 700,
      'text-wrap': 'wrap',
      'text-max-width': '140',
      'text-outline-width': 0,
      'background-color': '#f1f5f9',
      'border-width': 2,
      'border-style': 'solid',
      'border-color': '#64748b',
      'border-opacity': 0.9,
      'padding': '10',
      width: 220,
      height: 140,
      'z-index': 20,
    },
  },
  {
    // Leaf nodes that live inside a group: slightly smaller border.
    selector: 'node[parent]',
    style: {
      'border-width': 1,
      'border-color': '#64748b',
      'border-opacity': 0.5,
    },
  },
  {
    selector: 'edge',
    style: {
      width: 'data(width)',
      'line-color': 'data(color)',
      'target-arrow-color': 'data(color)',
      'target-arrow-shape': 'triangle',
      'curve-style': 'bezier',
      label: 'data(label)',
      // Larger labels in white boxes along edges.
      'font-size': '8',
      'font-weight': 600,
      'text-rotation': 'none',
      'edge-distances': 'intersection',
      'text-background-color': '#ffffff',
      'text-background-opacity': 0.9,
      'text-background-padding': '2',
      'text-background-shape': 'rectangle',
      color: '#0f172a',
      'text-wrap': 'wrap',
      // Force labels to wrap earlier so they render compact / square-ish
      // rather than as long horizontal strips.
      'text-max-width': '70',
      opacity: 0.95,
      'z-index': 5,
    },
  },
  { selector: '.language-dimmed', style: { opacity: 0.15 } },
  { selector: '.machine-dimmed', style: { opacity: 0.12 } },
  {
    selector: '.highlighted-language',
    style: { 'border-width': 4, 'border-color': '#f59e0b', 'z-index': 9999, opacity: 1 },
  },
  {
    selector: '.highlighted-machine',
    style: { width: 5, opacity: 1, 'z-index': 9998 },
  },
];

export const CY_LAYOUT = {
  name: 'fcose',
  animate: false,
  padding: 80,
  quality: 'default',
  randomize: false,
  nodeRepulsion: 400000,
  idealEdgeLength: 150,
  gravity: 1.7,
  numIter: 2500,
  nestingFactor: 0,
};

interface GraphCanvasProps {
  onInit: (cy: cytoscape.Core) => void;
  onLanguageTap: (label: string) => void;
}

export default function GraphCanvas({ onInit, onLanguageTap }: GraphCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const cyRef = useRef<cytoscape.Core | null>(null);

  useEffect(() => {
    const cy = cytoscape({
      container: containerRef.current!,
      elements: toCyElements(),
      style: CY_STYLE,
      wheelSensitivity: 0.2,
      boxSelectionEnabled: false,
      autoungrabify: true,
    });
    cyRef.current = cy;
    onInit(cy);

    // Ensure Cytoscape measures the container before fitting.
    cy.resize();

    cy.on('layoutend', () => {
      cy.animate({ fit: { eles: cy.elements(), padding: 40 } }, { duration: 700 });
    });
    // Run the layout after the elements exist — otherwise every language lands at
    // (0,0) and renders stacked on top of each other.
    cy.layout(CY_LAYOUT).run();
    // Fallback fit in case layoutend doesn't fire or runs before container is measured.
    requestAnimationFrame(() => {
      cy.animate({ fit: { eles: cy.elements(), padding: 40 } }, { duration: 700 });
    });

    cy.on('tap', 'node', (evt) => {
      const language = evt.target;
      const url = language.data('url');
      if (url) {
        window.open(url, '_blank');
      }
      onLanguageTap(language.data('label'));
    });

    cy.on('tap', 'edge', (evt) => {
      const url = evt.target.data('url');
      if (url) {
        window.open(url, '_blank');
      }
    });

    // Visual feedback: pointer cursor over clickable edges (those with a url).
    cy.on('mouseover', 'edge', (evt) => {
      if (evt.target.data('url')) {
        cy.container().style.cursor = 'pointer';
      }
    });
    cy.on('mouseout', 'edge', () => {
      cy.container().style.cursor = 'grab';
    });

    // FIX: store the handler in a const so addEventListener/removeEventListener
    // reference the same function (the previous code removed a different
    // anonymous function, so the listener was never actually removed).
    const handleResize = () => cy.resize();
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      cy.destroy();
    };
  }, [onInit, onLanguageTap]);

  return <div id="cy" ref={containerRef} style={{ width: '100%', height: '100%' }} />;
}
