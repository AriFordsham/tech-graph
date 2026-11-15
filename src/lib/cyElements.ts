/* Convert graph data (src/graph.ts) into Cytoscape elements.

Cytoscape requires an `id` for every element. Since the graph data uses the
language label as the key (no `id` field), element ids are derived here by
slugifying the label. Machine ids combine source/target/index for uniqueness.
*/

import cytoscape from 'cytoscape';
import {
  MACHINES,
  LANGUAGE_COLOR,
  LANGUAGE_LINKS,
  LANGUAGES,
  ROOT_LANGUAGE,
  GROUPS,
  isGroup,
  nodeToGroup,
  type LanguageLabel,
  type NodeId,
} from '../graph';

/** Derive a Cytoscape-safe element id from a language label. */
export function languageId(label: LanguageLabel): string {
  return label
    .toLowerCase()
    .replace(/\+\+/g, 'plus')      // 'C++' -> 'c-plus-plus' (keeps 'C' and 'C++' distinct)
    .replace(/[^a-z0-9]+/g, '-')   // runs of non-alnum -> single dash
    .replace(/^-|-$/g, '');
}

/** Derive a Cytoscape element id from a `NodeId` (group or language).
 * Group ids are used as-is; language labels are slugified. */
export function nodeElementId(id: NodeId): string {
  return isGroup(id) ? id.group : languageId(id);
}

/** Estimate the box dimensions needed to fit a language's label. */
export function computeLanguageDimensions(label: string): { width: number; height: number } {
  const fontSize = 10;
  const charWidth = fontSize * 0.5; // conservative avg char width (px)
  const lineHeight = fontSize * 1.25;
  const paddingX = 10;
  const paddingY = 6;
  const maxWidth = 120;

  const charsPerLine = Math.floor(maxWidth / charWidth);

  // Simple word wrap to count lines and find the longest line.
  const words = label.split(' ');
  let lines = 1;
  const lineLengths: number[] = [];
  let lineLen = 0;

  for (const word of words) {
    const wl = word.length;
    if (lineLen === 0) {
      lineLen = wl;
    } else if (lineLen + 1 + wl <= charsPerLine) {
      lineLen += 1 + wl;
    } else {
      lineLengths.push(lineLen);
      lineLen = wl;
      lines++;
    }
  }
  lineLengths.push(lineLen);
  const maxLineLen = Math.max(...lineLengths);

  const width = Math.max(maxLineLen * charWidth + paddingX, 32);
  const height = Math.max(lines * lineHeight + paddingY, 20);

  return { width, height };
}

export function toCyElements(): cytoscape.ElementDefinition[] {
  // --- Group parent nodes (containing boxes) ---------------------------
  const groupEls: cytoscape.ElementDefinition[] = GROUPS.map((groupId) => ({
    group: 'nodes' as const,
    data: {
      id: groupId,
      label: groupId,
      isGroup: true,
      color: LANGUAGE_COLOR,
    },
  }));

  // --- Language nodes, with `parent` set when the language is in a group
  const languageEls: cytoscape.ElementDefinition[] = LANGUAGES.map((label) => {
    const parent = nodeToGroup(label);
    return {
      group: 'nodes' as const,
      data: {
        id: languageId(label),
        label,
        root: label === ROOT_LANGUAGE,
        color: LANGUAGE_COLOR,
        parent: parent ?? undefined,
        url: LANGUAGE_LINKS.get(label) ?? undefined,
        ...computeLanguageDimensions(label),
      },
    };
  });

  // --- Machine edges, from the original MACHINES so edges can point to
  // --- group nodes (outer box) as well as leaf nodes inside boxes.
  const machineEls: cytoscape.ElementDefinition[] = MACHINES.map((e, i) => {
    const isInterpret = e.type === 'interpret';
    const s = nodeElementId(e.source);
    const t = nodeElementId(e.target);
    return {
      group: 'edges' as const,
      data: {
        id: `${s}--${t}--${i}`,
        source: s,
        target: t,
        label: e.label,
        type: e.type,
        url: e.url ?? undefined,
        color: isInterpret ? '#3b82f6' : '#f59e0b',
        width: 2,
      },
    };
  });

  return [...groupEls, ...languageEls, ...machineEls];
}
