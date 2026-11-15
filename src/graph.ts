/* Tech Graph — graph data (single source of truth).

Design
------
- Languages = languages / language-like abstractions; machines = technologies
  (programs) connecting languages, of two types:
    - interpret  : the source is interpreted/executed by the target
    - translate  : the source is translated/compiled into the target
- `ROOT_LANGUAGE` is a top-level standalone variable naming the root language.

Conventions
-----------

- Machines should be contemporary and usable; research is okay but not experimental or unmaintained.

- 'translate' means it crreates an artifact that can then be used on the target without the tool. If the tool needs to be present to run the language, it is 'interpret' even if it uses translation/JIT techniques

- Languages (solely for translation) should either be generally human-written (or at least read); intermediate languages should only be shown if they are the target for more than one translation. Otherwise they are considered just part of compilation pipeline.

- Where a class of machines perform broadly the same function (web browser, C compiler), a translation should be included just for the class, not for individual implementations.

- Links should link to the canonical homepage or reference for the language or machine. If such a reference doesn't exist, something sensible such as a Wikipedia page should be used instead.

- Where intermediate languages are included, the graph should be minimum-spanning. E.g. for LLVM C compiler, C -> LLVM IR -> x86, with no machine for C -> x86,even if it is typically used transparently.

*/

export type MachineType = 'interpret' | 'translate';

const languageList = [
  'physical hardware',
  'x86 machine code',
  'ARM machine code',
  'x86 Assembly',
  'ARM Assembly',
  'C',
  'C++',
  'JavaScript',
  'Python',
  'WebAssembly',
  'WebAssembly text format',
  'CPython bytecode',
  'LLVM IR',
  'LLVM IR bitcode',
  'Java',
  'Java bytecode',
] as const;

/** Union of every valid language label; machines may only reference these labels. */
export type LanguageLabel = typeof languageList[number];

/** Root (base-language) language — top-level standalone variable. */
export const ROOT_LANGUAGE: LanguageLabel = 'physical hardware';

/** Shared language colour. */
export const LANGUAGE_COLOR = '#2563eb';

/** All languages (label is the key; each entry is just a label string). */
export const LANGUAGES: readonly LanguageLabel[] = languageList;

/** Enforce language uniqueness at load time. */
if (new Set(LANGUAGES).size !== LANGUAGES.length) {
  throw new Error(
    'Duplicate language labels — language labels must be unique (the label is the key).',
  );
}

/** Language hyperlinks, keyed by language label (the label is the key). */
export const LANGUAGE_LINKS: Map<LanguageLabel, string> = new Map([
  [
    'physical hardware',
    'https://en.wikipedia.org/wiki/Computer_hardware',
  ],
  ['x86 machine code', 'https://cdrdv2.intel.com/v1/dl/getContent/671200'],
  ['ARM machine code', 'https://support.arm.com/architectures/a-profile-architecture'],
  ['x86 Assembly', 'https://cdrdv2.intel.com/v1/dl/getContent/671200'],
  ['ARM Assembly', 'https://support.arm.com/architectures/a-profile-architecture'],
  ['C', 'https://www.c-language.org/'],
  ['C++', 'https://isocpp.org/'],
  ['JavaScript', 'https://ecma-international.org/publications-and-standards/standards/ecma-262/'],
  ['Python', 'https://docs.python.org/3/reference/index.html'],
  ['WebAssembly', 'https://webassembly.github.io/spec/core/'],
  ['WebAssembly text format', 'https://webassembly.github.io/spec/core/text/index.html'],
  ['CPython bytecode', 'https://github.com/python/cpython/blob/main/InternalDocs/interpreter.md'],
  ['LLVM IR', 'https://llvm.org/docs/LangRef.html'],
  ['LLVM IR bitcode', 'https://llvm.org/docs/BitCodeFormat.html'],
  ['Java', 'https://docs.oracle.com/javase/specs/jls/se27/html/index.html'],
  ['Java bytecode', 'https://docs.oracle.com/javase/specs/jvms/se7/html/'],
]);

// --- Group support ------------------------------------------------------

/** Every group id. Add entries here and to `GROUP_MEMBERS` when groups
 * are needed. */
export const GROUPS = ['Assembly language', 'Machine code', 'C/C++'] as const;

/** Union of every valid group id. */
export type GroupId = typeof GROUPS[number];

/** Total map from each group to its member nodes. Every group in `GROUPS`
 * must appear as a key; every member must be a real language label. */
export const GROUP_MEMBERS: Record<
  GroupId,
  readonly (typeof LANGUAGES[number])[]
> = {
  'Assembly language': ['x86 Assembly', 'ARM Assembly'],
  'Machine code': ['x86 machine code', 'ARM machine code'],
  'C/C++': ['C', 'C++'],
} satisfies Record<
  GroupId,
  readonly (typeof LANGUAGES[number])[]
>;

/** Anything an edge can point to: a bare node label (light syntax, the
 * common case) or a tagged group reference. */
export type NodeId = typeof LANGUAGES[number] | { group: GroupId };

/** True iff `id` is a group reference rather than a bare node label. */
export function isGroup(id: NodeId): id is { group: GroupId } {
  return typeof id === 'object';
}

/** Expand a `NodeId` to the list of leaf nodes it denotes. */
export function expandNode(
  id: NodeId,
): readonly (typeof LANGUAGES[number])[] {
  return isGroup(id) ? GROUP_MEMBERS[id.group] : [id];
}

/** Reverse lookup: which group (if any) a leaf node belongs to. */
const NODE_TO_GROUP: Map<LanguageLabel, GroupId> = new Map();
for (const [groupId, members] of Object.entries(GROUP_MEMBERS)) {
  for (const member of members) {
    NODE_TO_GROUP.set(member as LanguageLabel, groupId as GroupId);
  }
}

/** The group containing `node`, or `undefined` if it is not in a group. */
export function nodeToGroup(node: LanguageLabel): GroupId | undefined {
  return NODE_TO_GROUP.get(node);
}

/** A machine edge after expansion: source/target are always leaf nodes,
 * with optional group metadata so callers can map back to the group box. */
export interface ExpandedMachine extends Omit<Machine, 'source' | 'target'> {
  source: LanguageLabel;
  target: LanguageLabel;
  /** Group containing the source leaf, if the original source was a group. */
  sourceGroup: GroupId | undefined;
  /** Group containing the target leaf, if the original target was a group. */
  targetGroup: GroupId | undefined;
}

/** All group labels (the group ids themselves), for search and navigation UI. */
export const GROUP_LABELS: readonly GroupId[] = GROUPS;

export interface Machine {
  source: NodeId;
  target: NodeId;
  type: MachineType;
  label: string;
  /** Optional hyperlink followed when the machine is tapped. */
  url?: string;
}

/** All machines. `source`/`target` are checked against `NodeId` at compile time. */
export const MACHINES: readonly Machine[] = [
  { source: 'x86 machine code', target: 'physical hardware', type: 'interpret', label: 'x86 processor', url: 'https://en.wikipedia.org/wiki/List_of_x86_manufacturers' },
  { source: 'ARM machine code', target: 'physical hardware', type: 'interpret', label: 'ARM processor', url: 'https://en.wikipedia.org/wiki/List_of_ARM_processors' },
  { source: 'ARM machine code', target: 'x86 machine code', type: 'interpret', label: 'emulator', url: 'https://en.wikipedia.org/wiki/List_of_emulators' },
  { source: 'x86 machine code', target: 'ARM machine code', type: 'interpret', label: 'emulator', url: 'https://en.wikipedia.org/wiki/List_of_emulators' },
  { source: 'C', target: { group: 'Assembly language' }, type: 'translate', label: 'C compiler', url: 'https://en.wikipedia.org/wiki/List_of_compilers#C_compilers' },
  { source: { group: 'C/C++' }, target: 'LLVM IR bitcode', type: 'translate', label: 'Clang', url: 'https://clang.llvm.org/' },
  { source: { group: 'C/C++' }, target: { group: 'Assembly language' }, type: 'translate', label: 'C++ compiler', url: 'https://en.wikipedia.org/wiki/List_of_compilers#C++_compilers' },
  { source: 'LLVM IR', target: 'LLVM IR bitcode', type: 'translate', label: 'llvm-as', url: 'https://llvm.org/docs/CommandGuide/llvm-as.html' },
  { source: 'LLVM IR bitcode', target: 'LLVM IR', type: 'translate', label: 'llvm-dis', url: 'https://llvm.org/docs/CommandGuide/llvm-dis.html' },
  { source: 'LLVM IR', target: 'C', type: 'translate', label: 'binary lifter', url: 'https://github.com/gmh5225/awesome-llvm-security/blob/main/.claude/skills/binary-lifting/SKILL.md#production-grade-tools' },
  { source: 'LLVM IR', target: { group: 'Assembly language' }, type: 'translate', label: 'llc', url: 'https://llvm.org/docs/CommandGuide/llc.html' },
  { source: 'LLVM IR bitcode', target: { group: 'Assembly language' }, type: 'translate', label: 'llc', url: 'https://llvm.org/docs/CommandGuide/llc.html' },
  { source: 'LLVM IR', target: 'WebAssembly', type: 'translate', label: 'llc', url: 'https://llvm.org/docs/CommandGuide/llc.html' },
  { source: 'LLVM IR bitcode', target: 'WebAssembly', type: 'translate', label: 'llc', url: 'https://llvm.org/docs/CommandGuide/llc.html' },
  { source: 'x86 Assembly', target: 'x86 machine code', type: 'translate', label: 'x86 assembler' },
  { source: 'ARM Assembly', target: 'ARM machine code', type: 'translate', label: 'ARM assembler' },
  { source: { group: 'Machine code' }, target: 'LLVM IR', type: 'translate', label: 'binary lifter', url: 'https://github.com/gmh5225/awesome-llvm-security/blob/main/.claude/skills/binary-lifting/SKILL.md#production-grade-tools' },
  { source: 'LLVM IR bitcode', target: { group: 'Machine code' }, type: 'interpret', label: 'lli', url: 'https://llvm.org/docs/CommandGuide/lli.html' },
  { source: 'JavaScript', target: { group: 'Machine code' }, type: 'interpret', label: 'JavaScript engine', url: 'https://gist.github.com/guest271314/bd292fc33e1b30dede0643a283fadc6a' },
  { source: 'JavaScript', target: { group: 'Machine code' }, type: 'translate', label: 'bun', url: 'https://bun.com/docs/compiler' },
  { source: 'JavaScript', target: 'C', type: 'translate', label: 'QuickJS', url: 'https://bellard.org/quickjs/quickjs.html#qjsc-compiler' },
  { source: 'Java', target: 'Java bytecode', type: 'translate', label: 'Java compiler', url: 'https://en.wikipedia.org/wiki/List_of_compilers#Java_compilers' },
  { source: 'Java', target: 'JavaScript', type: 'translate', label: 'GWT', url: 'https://www.gwtproject.org/' },
  { source: 'Java', target: 'JavaScript', type: 'translate', label: 'J2CL', url: 'https://github.com/google/j2cl' },
  { source: 'Java bytecode', target: { group: 'Machine code' }, type: 'interpret', label: 'JVM', url: 'https://en.wikipedia.org/wiki/List_of_Java_virtual_machines' },
  { source: 'Java bytecode', target: { group: 'Machine code' }, type: 'translate', label: 'native-image', url: 'https://www.graalvm.org/jdk25/reference-manual/native-image/' },
  { source: { group: 'C/C++' }, target: { group: 'Machine code' }, type: 'interpret', label: 'Cling', url: 'https://root.cern/cling/' },
  { source: 'Python', target: { group: 'Machine code' }, type: 'interpret', label: 'Python interpreter', url: 'https://wiki.python.org/python/implementations/PythonImplementations.html' },
  { source: 'Python', target: 'CPython bytecode', type: 'translate', label: 'py_compile', url: 'https://docs.python.org/3/library/py_compile.html' },
  { source: 'CPython bytecode', target: 'Python', type: 'translate', label: 'Python decompiler', url: 'https://stackoverflow.com/a/14808336/12153248' },
  { source: 'Python', target: 'C', type: 'translate', label: 'Cython', url: 'https://cython.org/' },
  { source: 'CPython bytecode', target: { group: 'Machine code' }, type: 'interpret', label: 'python', url: 'https://www.python.org/' },
  { source: 'Python', target: 'WebAssembly', type: 'interpret', label: 'Pyodide', url: 'https://pyodide.org/' },
  { source: 'WebAssembly', target: { group: 'Machine code' }, type: 'interpret', label: 'WebAssembly runtime', url: 'https://github.com/jcbhmr/awesome-webassembly-runtimes' },
  { source: 'WebAssembly', target: 'JavaScript', type: 'translate', label: 'wasm2js', url: 'https://github.com/webassembly/binaryen' },
  { source: 'WebAssembly', target: 'C', type: 'translate', label: 'wasm2c', url: 'https://webassembly.github.io/wabt/doc/wasm2c.1.html' },
  { source: 'WebAssembly', target: 'WebAssembly text format', type: 'translate', label: 'wasm2wat', url: 'https://webassembly.github.io/wabt/doc/wasm2wat.1.html' },
  { source: 'WebAssembly text format', target: 'WebAssembly', type: 'translate', label: 'wat2wasm', url: 'https://webassembly.github.io/wabt/doc/wat2wasm.1.html' },
  { source: 'Java bytecode', target: 'WebAssembly', type: 'translate', label: 'TeavM', url: 'https://www.teavm.org/' },
  { source: 'Java bytecode', target: 'WebAssembly', type: 'interpret', label: 'CheerpJ', url: 'https://cheerpj.com/' },
  { source: 'Java bytecode', target: 'JavaScript', type: 'translate', label: 'TeavM', url: 'https://www.teavm.org/' },
  { source: 'Java bytecode', target: 'C', type: 'translate', label: 'TeavM', url: 'https://www.teavm.org/docs/c-backend/getting-started.html' },
];

/** Expand every machine so that `source`/`target` are leaf nodes only.
 * An edge to/from a group becomes one edge per member node (cartesian
 * product when both ends are groups). Each expanded edge carries
 * `sourceGroup`/`targetGroup` so callers can map back to the group box. */
export function expandMachines(
  machines: readonly Machine[],
): ExpandedMachine[] {
  const result: ExpandedMachine[] = [];
  for (const m of machines) {
    const sources = expandNode(m.source);
    const targets = expandNode(m.target);
    const sourceGroup = isGroup(m.source)
      ? m.source.group
      : nodeToGroup(m.source as LanguageLabel);
    const targetGroup = isGroup(m.target)
      ? m.target.group
      : nodeToGroup(m.target as LanguageLabel);
    for (const s of sources) {
      for (const t of targets) {
        result.push({
          ...m,
          source: s,
          target: t,
          sourceGroup,
          targetGroup,
        });
      }
    }
  }
  return result;
}

/** All machine labels, for search and navigation UI. */
export const MACHINE_LABELS: readonly string[] = MACHINES.map((m) => m.label);
