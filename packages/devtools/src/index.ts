import { createSignal, effect, type SignalGetter, type SignalSetter } from '@sona/core';

export interface SignalDelta {
  signalId: string;
  signalLabel?: string;
  path?: string;
  oldValue: unknown;
  newValue: unknown;
}

export interface StateNode {
  id: string;
  parentId: string | null;
  branchId: string;
  timestamp: number;
  label?: string;
  deltas: SignalDelta[];
  metadata?: Record<string, unknown>;
}

export interface Branch {
  id: string;
  name: string;
  rootNodeId: string;
  headNodeId: string;
  createdAt: number;
  parentBranchId: string | null;
}

export interface SignalSnapshot {
  id: string;
  label?: string;
  value: unknown;
  timestamp: number;
}

export interface EffectSnapshot {
  id: string;
  label?: string;
  dependencies: string[];
  lastRun: number;
  runCount: number;
}

interface TrackedSignal<T> {
  id: string;
  label?: string;
  getter: SignalGetter<T>;
  setter: SignalSetter<T>;
  initialValue: T;
}

interface TrackedEffect {
  id: string;
  label?: string;
  dependencies: Set<string>;
  lastRun: number;
  runCount: number;
}

type DevtoolsEvent =
  | { type: 'signal-created'; data: { id: string; label?: string; value: unknown } }
  | { type: 'signal-change'; data: { signalId: string; label?: string; oldValue: unknown; newValue: unknown; nodeId: string } }
  | { type: 'effect-created'; data: { id: string; label?: string } }
  | { type: 'effect-run'; data: { id: string; runCount: number } }
  | { type: 'effect-disposed'; data: { id: string } }
  | { type: 'node-navigated'; data: { nodeId: string; branchId: string; state: Record<string, unknown> } }
  | { type: 'branch-created'; data: { branch: Branch } }
  | { type: 'branch-switched'; data: { branchId: string; headNodeId: string } }
  | { type: 'branch-deleted'; data: { branchId: string } }
  | { type: 'tracking-paused'; data: Record<string, never> }
  | { type: 'tracking-resumed'; data: Record<string, never> }
  | { type: 'devtools-reset'; data: Record<string, never> }
  | { type: 'scenario-started'; data: { scenarioId: string } }
  | { type: 'scenario-completed'; data: { scenarioId: string; success: boolean } };

type EventListener = (event: DevtoolsEvent) => void;

interface GlobalState {
  signals: Map<string, TrackedSignal<unknown>>;
  effects: Map<string, TrackedEffect>;
  nodes: Map<string, StateNode>;
  branches: Map<string, Branch>;
  currentBranchId: string;
  currentHeadId: string;
  paused: boolean;
  signalIdCounter: number;
  effectIdCounter: number;
  nodeIdCounter: number;
  branchIdCounter: number;
  listeners: Set<EventListener>;
  scenarios: Map<string, Scenario>;
  recordingScenario: string | null;
  redoStack: string[];
}

const globalState: GlobalState = {
  signals: new Map(),
  effects: new Map(),
  nodes: new Map(),
  branches: new Map(),
  currentBranchId: 'main',
  currentHeadId: 'root',
  paused: false,
  signalIdCounter: 0,
  effectIdCounter: 0,
  nodeIdCounter: 0,
  branchIdCounter: 0,
  listeners: new Set(),
  scenarios: new Map(),
  recordingScenario: null,
  redoStack: [],
};

function initializeState(): void {
  const rootId = `node-${globalState.nodeIdCounter++}`;
  globalState.nodes.set(rootId, {
    id: rootId,
    parentId: null,
    branchId: 'main',
    timestamp: Date.now(),
    label: 'root',
    deltas: [],
  });
  globalState.currentHeadId = rootId;

  globalState.branches.set('main', {
    id: 'main',
    name: 'main',
    rootNodeId: rootId,
    headNodeId: rootId,
    createdAt: Date.now(),
    parentBranchId: null,
  });
}

initializeState();

export function subscribe(listener: EventListener): () => void {
  globalState.listeners.add(listener);
  return () => globalState.listeners.delete(listener);
}

function emitEvent(type: DevtoolsEvent['type'], data: DevtoolsEvent['data']): void {
  const event = { type, data } as DevtoolsEvent;
  globalState.listeners.forEach((listener) => {
    try {
      listener(event);
    } catch (e) {
      console.error('[Sona DevTools] Event listener error:', e);
    }
  });
}

export interface TrackedSignalOptions {
  label?: string;
  debug?: boolean;
  persist?: boolean;
}

export function createTrackedSignal<T>(
  initialValue: T,
  options?: TrackedSignalOptions
): [SignalGetter<T>, SignalSetter<T>, string] {
  const id = `signal-${globalState.signalIdCounter++}`;
  const [getter, setter] = createSignal<T>(initialValue);

  const trackedSetter: SignalSetter<T> = (value) => {
    if (globalState.paused) {
      setter(value as T);
      return;
    }

    const oldValue = getter();
    setter(value as T);
    const newValue = getter();

    if (!Object.is(oldValue, newValue)) {
      globalState.redoStack = [];

      const delta: SignalDelta = {
        signalId: id,
        signalLabel: options?.label,
        oldValue: deepClone(oldValue),
        newValue: deepClone(newValue),
      };

      const nodeId = createNode(delta, options?.debug ? new Error().stack : undefined);

      if (globalState.recordingScenario) {
        const scenario = globalState.scenarios.get(globalState.recordingScenario);
        if (scenario) {
          scenario.steps.push({
            type: 'setValue',
            target: options?.label || id,
            value: newValue,
            recordedNodeId: nodeId,
          });
        }
      }

      emitEvent('signal-change', {
        signalId: id,
        label: options?.label,
        oldValue,
        newValue,
        nodeId,
      });
    }
  };

  globalState.signals.set(id, {
    id,
    label: options?.label,
    getter: getter as SignalGetter<unknown>,
    setter: trackedSetter as SignalSetter<unknown>,
    initialValue,
  });

  emitEvent('signal-created', { id, label: options?.label, value: initialValue });

  return [getter, trackedSetter, id];
}

function deepClone<T>(value: T): T {
  if (value === undefined) return value;
  try {
    return JSON.parse(JSON.stringify(value));
  } catch {
    return value;
  }
}

function createNode(delta: SignalDelta, stackTrace?: string): string {
  const id = `node-${globalState.nodeIdCounter++}`;
  const currentBranch = globalState.branches.get(globalState.currentBranchId);

  const node: StateNode = {
    id,
    parentId: globalState.currentHeadId,
    branchId: globalState.currentBranchId,
    timestamp: Date.now(),
    deltas: [delta],
    metadata: stackTrace ? { stackTrace } : undefined,
  };

  globalState.nodes.set(id, node);

  if (currentBranch) {
    currentBranch.headNodeId = id;
  }

  globalState.currentHeadId = id;

  return id;
}

export interface TrackedEffectOptions {
  label?: string;
}

export function createTrackedEffect(
  fn: (onCleanup: (cb: () => void) => void) => void | (() => void),
  options?: TrackedEffectOptions
): () => void {
  const id = `effect-${globalState.effectIdCounter++}`;
  const tracked: TrackedEffect = {
    id,
    label: options?.label,
    dependencies: new Set(),
    lastRun: Date.now(),
    runCount: 0,
  };

  globalState.effects.set(id, tracked);
  emitEvent('effect-created', { id, label: options?.label });

  const wrappedFn = (onCleanup: (cb: () => void) => void) => {
    tracked.lastRun = Date.now();
    tracked.runCount++;
    emitEvent('effect-run', { id, runCount: tracked.runCount });
    return fn(onCleanup);
  };

  const dispose = effect(wrappedFn);

  return () => {
    globalState.effects.delete(id);
    emitEvent('effect-disposed', { id });
    dispose();
  };
}

export function getSignalSnapshots(): SignalSnapshot[] {
  return Array.from(globalState.signals.entries()).map(([id, tracked]) => ({
    id,
    label: tracked.label,
    value: tracked.getter(),
    timestamp: Date.now(),
  }));
}

export function getEffectSnapshots(): EffectSnapshot[] {
  return Array.from(globalState.effects.entries()).map(([id, tracked]) => ({
    id,
    label: tracked.label,
    dependencies: Array.from(tracked.dependencies),
    lastRun: tracked.lastRun,
    runCount: tracked.runCount,
  }));
}

export interface TreeNode {
  id: string;
  branchId: string;
  branchName: string;
  timestamp: number;
  label?: string;
  deltas: SignalDelta[];
  children: TreeNode[];
  isHead: boolean;
  isCurrent: boolean;
}

export function getTree(maxDepth?: number, branchId?: string): TreeNode | null {
  const branch = branchId
    ? globalState.branches.get(branchId)
    : globalState.branches.get(globalState.currentBranchId);

  if (!branch) return null;

  const rootNode = globalState.nodes.get(branch.rootNodeId);
  if (!rootNode) return null;

  const branchIdRef = branch.id;
  const branchNameRef = branch.name;
  const branchHeadIdRef = branch.headNodeId;

  function buildSubtree(nodeId: string, depth: number): TreeNode | null {
    if (maxDepth !== undefined && depth > maxDepth) return null;

    const node = globalState.nodes.get(nodeId);
    if (!node) return null;

    const children: TreeNode[] = [];
    for (const [id, n] of globalState.nodes) {
      if (n.parentId === nodeId && n.branchId === branchIdRef) {
        const child = buildSubtree(id, depth + 1);
        if (child) children.push(child);
      }
    }

    children.sort((a, b) => a.timestamp - b.timestamp);

    return {
      id: node.id,
      branchId: node.branchId,
      branchName: branchNameRef,
      timestamp: node.timestamp,
      label: node.label,
      deltas: node.deltas,
      children,
      isHead: node.id === branchHeadIdRef,
      isCurrent: node.id === globalState.currentHeadId,
    };
  }

  return buildSubtree(branch.rootNodeId, 0);
}

export function getBranches(): Branch[] {
  return Array.from(globalState.branches.values());
}

export function getCurrentBranch(): Branch | null {
  return globalState.branches.get(globalState.currentBranchId) || null;
}

export function getCurrentHead(): StateNode | null {
  return globalState.nodes.get(globalState.currentHeadId) || null;
}

export interface StateSnapshot {
  nodeId: string;
  branchId: string;
  timestamp: number;
  values: Record<string, { label?: string; value: unknown }>;
}

export function reconstructState(nodeId: string): StateSnapshot | null {
  const targetNode = globalState.nodes.get(nodeId);
  if (!targetNode) return null;

  const branch = globalState.branches.get(targetNode.branchId);
  if (!branch) return null;

  const rootNode = globalState.nodes.get(branch.rootNodeId);
  if (!rootNode) return null;

  const values: Record<string, { label?: string; value: unknown }> = {};

  for (const [id, tracked] of globalState.signals) {
    values[id] = {
      label: tracked.label,
      value: deepClone(tracked.initialValue),
    };
  }

  const path: StateNode[] = [];
  let current: StateNode | undefined = targetNode;
  while (current) {
    path.unshift(current);
    current = current.parentId ? globalState.nodes.get(current.parentId) : undefined;
  }

  for (const node of path) {
    for (const delta of node.deltas) {
      if (values[delta.signalId]) {
        values[delta.signalId].value = deepClone(delta.newValue);
      }
    }
  }

  return {
    nodeId: targetNode.id,
    branchId: targetNode.branchId,
    timestamp: targetNode.timestamp,
    values,
  };
}

export function navigateTo(nodeId: string): boolean {
  const snapshot = reconstructState(nodeId);
  if (!snapshot) return false;

  globalState.paused = true;

  for (const [id, data] of Object.entries(snapshot.values)) {
    const tracked = globalState.signals.get(id);
    if (tracked) {
      (tracked.setter as (v: unknown) => void)(data.value);
    }
  }

  globalState.currentHeadId = nodeId;
  globalState.currentBranchId = snapshot.branchId;

  const branch = globalState.branches.get(snapshot.branchId);
  if (branch) {
    branch.headNodeId = nodeId;
  }

  globalState.paused = false;

  emitEvent('node-navigated', {
    nodeId,
    branchId: snapshot.branchId,
    state: Object.fromEntries(
      Object.entries(snapshot.values).map(([k, v]) => [k, v.value])
    ),
  });

  return true;
}

export function createBranch(name?: string, fromNodeId?: string): Branch {
  const sourceNodeId = fromNodeId || globalState.currentHeadId;
  const sourceNode = globalState.nodes.get(sourceNodeId);
  const sourceBranch = globalState.branches.get(globalState.currentBranchId);

  const branchId = `branch-${globalState.branchIdCounter++}`;
  const branchName = name || `branch-${globalState.branchIdCounter}`;

  const branch: Branch = {
    id: branchId,
    name: branchName,
    rootNodeId: sourceNodeId,
    headNodeId: sourceNodeId,
    createdAt: Date.now(),
    parentBranchId: sourceBranch?.id || null,
  };

  globalState.branches.set(branchId, branch);

  emitEvent('branch-created', { branch });

  return branch;
}

export function switchBranch(branchId: string): boolean {
  const branch = globalState.branches.get(branchId);
  if (!branch) return false;

  const targetHead = globalState.nodes.get(branch.headNodeId);
  if (!targetHead) return false;

  const snapshot = reconstructState(branch.headNodeId);
  if (!snapshot) return false;

  globalState.paused = true;

  for (const [id, data] of Object.entries(snapshot.values)) {
    const tracked = globalState.signals.get(id);
    if (tracked) {
      (tracked.setter as (v: unknown) => void)(data.value);
    }
  }

  globalState.currentHeadId = branch.headNodeId;
  globalState.currentBranchId = branchId;

  const targetBranch = globalState.branches.get(branchId);
  if (targetBranch) {
    targetBranch.headNodeId = branch.headNodeId;
  }

  globalState.paused = false;

  emitEvent('branch-switched', { branchId, headNodeId: branch.headNodeId });

  return true;
}

export function deleteBranch(branchId: string): boolean {
  if (branchId === 'main') return false;

  const branch = globalState.branches.get(branchId);
  if (!branch) return false;

  const nodesToRemove: string[] = [];
  for (const [id, node] of globalState.nodes) {
    if (node.branchId === branchId) {
      nodesToRemove.push(id);
    }
  }

  nodesToRemove.forEach((id) => globalState.nodes.delete(id));

  globalState.branches.delete(branchId);

  emitEvent('branch-deleted', { branchId });

  if (globalState.currentBranchId === branchId) {
    globalState.currentBranchId = 'main';
    const mainBranch = globalState.branches.get('main');
    if (mainBranch) {
      navigateTo(mainBranch.headNodeId);
    }
  }

  return true;
}

export function getHistory(): StateNode[] {
  const path: StateNode[] = [];
  let currentId: string | null = globalState.currentHeadId;

  while (currentId) {
    const node = globalState.nodes.get(currentId);
    if (!node) break;
    path.unshift(node);
    currentId = node.parentId;
  }

  return path;
}

export function undo(): boolean {
  const history = getHistory();
  if (history.length <= 1) return false;

  globalState.redoStack.push(globalState.currentHeadId);

  const parentNodeId = history[history.length - 2].id;
  return navigateTo(parentNodeId);
}

export function redo(): boolean {
  if (globalState.redoStack.length === 0) return false;

  const nodeId = globalState.redoStack.pop()!;
  return navigateTo(nodeId);
}

export function goToNext(): boolean {
  const currentNode = globalState.nodes.get(globalState.currentHeadId);
  if (!currentNode) return false;

  for (const [id, node] of globalState.nodes) {
    if (node.parentId === currentNode.id && node.branchId === globalState.currentBranchId) {
      return navigateTo(id);
    }
  }

  return false;
}

export function getChildren(nodeId: string): StateNode[] {
  const children: StateNode[] = [];
  const node = globalState.nodes.get(nodeId);
  if (!node) return children;

  for (const [id, n] of globalState.nodes) {
    if (n.parentId === nodeId && n.branchId === node.branchId) {
      children.push(n);
    }
  }

  return children.sort((a, b) => a.timestamp - b.timestamp);
}

export function diff(nodeIdA: string, nodeIdB: string): SignalDelta[] {
  const stateA = reconstructState(nodeIdA);
  const stateB = reconstructState(nodeIdB);

  if (!stateA || !stateB) return [];

  const deltas: SignalDelta[] = [];

  for (const signalId of Object.keys(stateA.values)) {
    const valA = stateA.values[signalId]?.value;
    const valB = stateB.values[signalId]?.value;

    if (!Object.is(valA, valB)) {
      deltas.push({
        signalId,
        signalLabel: stateA.values[signalId]?.label,
        oldValue: valA,
        newValue: valB,
      });
    }
  }

  return deltas;
}

export function clearHistory(): void {
  globalState.nodes.clear();
  globalState.branches.clear();
  globalState.redoStack = [];

  initializeState();

  for (const listener of globalState.listeners) {
    listener({ type: 'devtools-reset', data: {} });
  }
}

export function pauseTracking(): void {
  globalState.paused = true;
  emitEvent('tracking-paused', {});
}

export function resumeTracking(): void {
  globalState.paused = false;
  emitEvent('tracking-resumed', {});
}

export function isPaused(): boolean {
  return globalState.paused;
}

export function resetDevtools(): void {
  globalState.signals.clear();
  globalState.effects.clear();
  globalState.nodes.clear();
  globalState.branches.clear();
  globalState.scenarios.clear();
  globalState.recordingScenario = null;
  globalState.redoStack = [];

  globalState.signalIdCounter = 0;
  globalState.effectIdCounter = 0;
  globalState.nodeIdCounter = 0;
  globalState.branchIdCounter = 0;
  globalState.paused = false;

  initializeState();

  emitEvent('devtools-reset', {});
}

export interface ScenarioStep {
  type: 'setValue' | 'triggerEvent' | 'wait' | 'assert';
  target: string;
  value?: unknown;
  timeout?: number;
  recordedNodeId?: string;
}

export interface Scenario {
  id: string;
  name: string;
  steps: ScenarioStep[];
  recordedAt?: number;
}

export function createScenario(name: string, steps: ScenarioStep[]): Scenario {
  const id = `scenario-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
  const scenario: Scenario = {
    id,
    name,
    steps,
  };
  globalState.scenarios.set(id, scenario);
  return scenario;
}

export function startRecording(name: string): string {
  const id = `scenario-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
  const scenario: Scenario = {
    id,
    name,
    steps: [],
    recordedAt: Date.now(),
  };
  globalState.scenarios.set(id, scenario);
  globalState.recordingScenario = id;
  return id;
}

export function stopRecording(): Scenario | null {
  const id = globalState.recordingScenario;
  if (!id) return null;

  globalState.recordingScenario = null;
  return globalState.scenarios.get(id) || null;
}

export function runScenario(scenarioId: string, fromNodeId?: string): boolean {
  const scenario = globalState.scenarios.get(scenarioId);
  if (!scenario) return false;

  if (fromNodeId) {
    navigateTo(fromNodeId);
  }

  emitEvent('scenario-started', { scenarioId });

  for (const step of scenario.steps) {
    if (step.type === 'setValue' && step.value !== undefined) {
      const signal = Array.from(globalState.signals.values()).find(
        (s) => s.label === step.target || s.id === step.target
      );
      if (signal) {
        signal.setter(step.value);
      }
    } else if (step.type === 'wait' && step.timeout) {
      const start = Date.now();
      while (Date.now() - start < step.timeout) {
        // busy wait (not ideal but works in sync context)
      }
    }
  }

  emitEvent('scenario-completed', { scenarioId, success: true });
  return true;
}

export function listScenarios(): Scenario[] {
  return Array.from(globalState.scenarios.values());
}

export function getScenario(id: string): Scenario | null {
  return globalState.scenarios.get(id) || null;
}

export function deleteScenario(id: string): boolean {
  return globalState.scenarios.delete(id);
}

export interface DependencyGraph {
  nodes: Array<{ id: string; type: 'signal' | 'effect'; label?: string }>;
  edges: Array<{ from: string; to: string }>;
}

export function getDependencyGraph(): DependencyGraph {
  const nodes: DependencyGraph['nodes'] = [];
  const edges: DependencyGraph['edges'] = [];

  for (const [id, signal] of globalState.signals) {
    nodes.push({ id, type: 'signal', label: signal.label });
  }

  for (const [id, effect] of globalState.effects) {
    nodes.push({ id, type: 'effect', label: effect.label });
    for (const dep of effect.dependencies) {
      edges.push({ from: dep, to: id });
    }
  }

  return { nodes, edges };
}

export function explain(signalId: string): {
  id: string;
  label?: string;
  currentValue: unknown;
  initialValue: unknown;
  changeCount: number;
  changes: StateNode[];
  affectedEffects: Array<{ id: string; label?: string }>;
} | null {
  const tracked = globalState.signals.get(signalId);
  if (!tracked) return null;

  const changes: StateNode[] = [];
  for (const node of globalState.nodes.values()) {
    for (const delta of node.deltas) {
      if (delta.signalId === signalId) {
        changes.push(node);
        break;
      }
    }
  }

  const affectedEffects = Array.from(globalState.effects.values())
    .filter((e) => e.dependencies.has(signalId))
    .map((e) => ({ id: e.id, label: e.label }));

  return {
    id: signalId,
    label: tracked.label,
    currentValue: tracked.getter(),
    initialValue: tracked.initialValue,
    changeCount: changes.length,
    changes,
    affectedEffects,
  };
}

export function getSignalValue<T>(signalId: string): T | undefined {
  const tracked = globalState.signals.get(signalId) as TrackedSignal<T> | undefined;
  return tracked?.getter();
}

export function setSignalValue<T>(signalId: string, value: T): boolean {
  const tracked = globalState.signals.get(signalId) as TrackedSignal<T> | undefined;
  if (!tracked) return false;
  tracked.setter(value);
  return true;
}

export interface ExportState {
  version: number;
  exportedAt: number;
  signals: Array<{
    id: string;
    label?: string;
    initialValue: unknown;
    currentValue: unknown;
  }>;
  nodes: StateNode[];
  branches: Branch[];
  currentBranchId: string;
  currentHeadId: string;
  scenarios: Scenario[];
}

export function exportState(): string {
  const state: ExportState = {
    version: 1,
    exportedAt: Date.now(),
    signals: Array.from(globalState.signals.entries()).map(([id, s]) => ({
      id,
      label: s.label,
      initialValue: deepClone(s.initialValue),
      currentValue: deepClone(s.getter()),
    })),
    nodes: Array.from(globalState.nodes.values()),
    branches: Array.from(globalState.branches.values()),
    currentBranchId: globalState.currentBranchId,
    currentHeadId: globalState.currentHeadId,
    scenarios: Array.from(globalState.scenarios.values()),
  };
  return JSON.stringify(state, null, 2);
}

export function importState(json: string): boolean {
  try {
    const state: ExportState = JSON.parse(json);

    if (!state.signals || !state.nodes || !state.branches) return false;

    resetDevtools();

    for (const signalData of state.signals) {
      if (signalData.id && signalData.currentValue !== undefined) {
        const [getter, setter] = createSignal<unknown>(signalData.currentValue);
        globalState.signals.set(signalData.id, {
          id: signalData.id,
          label: signalData.label,
          getter: getter as SignalGetter<unknown>,
          setter: setter as SignalSetter<unknown>,
          initialValue: signalData.initialValue ?? signalData.currentValue,
        });
      }
    }

    for (const node of state.nodes) {
      globalState.nodes.set(node.id, node);
    }

    for (const branch of state.branches) {
      globalState.branches.set(branch.id, branch);
    }

    if (state.scenarios) {
      for (const scenario of state.scenarios) {
        globalState.scenarios.set(scenario.id, scenario);
      }
    }

    globalState.currentBranchId = state.currentBranchId;
    globalState.currentHeadId = state.currentHeadId;

    return true;
  } catch {
    return false;
  }
}

export function getFullState(): ExportState {
  const json = exportState();
  return JSON.parse(json);
}

export function setMaxHistory(_max: number): void {
  // No-op for branching model; history is unlimited (could add pruning later)
}

export interface LLMSummary {
  currentState: Record<string, { label?: string; value: unknown }>;
  recentChanges: Array<{
    timestamp: number;
    signalId: string;
    signalLabel?: string;
    oldValue: unknown;
    newValue: unknown;
  }>;
  branches: Array<{ id: string; name: string; headNodeId: string }>;
  currentBranch: string;
  signalsCount: number;
  effectsCount: number;
}

export function getLLMSummary(): LLMSummary {
  const currentSnapshot = reconstructState(globalState.currentHeadId);
  const values = currentSnapshot?.values || {};

  const recentChanges: LLMSummary['recentChanges'] = [];
  const history = getHistory();
  const recent = history.slice(-10);

  for (const node of recent) {
    for (const delta of node.deltas) {
      recentChanges.push({
        timestamp: node.timestamp,
        signalId: delta.signalId,
        signalLabel: delta.signalLabel,
        oldValue: delta.oldValue,
        newValue: delta.newValue,
      });
    }
  }

  return {
    currentState: Object.fromEntries(
      Object.entries(values).map(([k, v]) => [k, { label: v.label, value: v.value }])
    ),
    recentChanges,
    branches: Array.from(globalState.branches.values()).map((b) => ({
      id: b.id,
      name: b.name,
      headNodeId: b.headNodeId,
    })),
    currentBranch: globalState.currentBranchId,
    signalsCount: globalState.signals.size,
    effectsCount: globalState.effects.size,
  };
}

declare global {
  interface Window {
    __SONA_DEVTOOLS__?: {
      getSignalSnapshots: typeof getSignalSnapshots;
      getEffectSnapshots: typeof getEffectSnapshots;
      getTree: typeof getTree;
      getBranches: typeof getBranches;
      getCurrentBranch: typeof getCurrentBranch;
      getCurrentHead: typeof getCurrentHead;
      getHistory: typeof getHistory;
      reconstructState: typeof reconstructState;
      navigateTo: typeof navigateTo;
      createBranch: typeof createBranch;
      switchBranch: typeof switchBranch;
      deleteBranch: typeof deleteBranch;
      diff: typeof diff;
      clearHistory: typeof clearHistory;
      undo: typeof undo;
      redo: typeof redo;
      goToNext: typeof goToNext;
      getChildren: typeof getChildren;
      pauseTracking: typeof pauseTracking;
      resumeTracking: typeof resumeTracking;
      createScenario: typeof createScenario;
      startRecording: typeof startRecording;
      stopRecording: typeof stopRecording;
      runScenario: typeof runScenario;
      listScenarios: typeof listScenarios;
      getDependencyGraph: typeof getDependencyGraph;
      explain: typeof explain;
      exportState: typeof exportState;
      importState: typeof importState;
      getFullState: typeof getFullState;
      getLLMSummary: typeof getLLMSummary;
      resetDevtools: typeof resetDevtools;
      subscribe: typeof subscribe;
    };
  }
}

export function initDevtools(): void {
  if (typeof window !== 'undefined') {
    window.__SONA_DEVTOOLS__ = {
      getSignalSnapshots,
      getEffectSnapshots,
      getTree,
      getBranches,
      getCurrentBranch,
      getCurrentHead,
      getHistory,
      reconstructState,
      navigateTo,
      createBranch,
      switchBranch,
      deleteBranch,
      diff,
      clearHistory,
      undo,
      redo,
      goToNext,
      getChildren,
      pauseTracking,
      resumeTracking,
      createScenario,
      startRecording,
      stopRecording,
      runScenario,
      listScenarios,
      getDependencyGraph,
      explain,
      exportState,
      importState,
      getFullState,
      getLLMSummary,
      resetDevtools,
      subscribe,
    };

console.log(
      '[Sona DevTools] Ready.\n' +
        'Access via window.__SONA_DEVTOOLS__\n' +
        'New: Branching history, diff, scenarios, LLM summary\n' +
        'Commands: createBranch(), switchBranch(), navigateTo(id), diff(a, b)\n' +
        'Scenarios: createScenario(name, steps), runScenario(id)'
    );
  }
}

export function debugSignal<T>(name: string, getter: () => T): () => T {
  return () => {
    const value = getter();
    console.log(`[Sona Signal] ${name}:`, value);
    return value;
  };
}

export function logUpdates(enabled = true): () => void {
  if (!enabled) return () => {};

  return effect(() => {
    console.log('[Sona] State updated at', new Date().toISOString());
  });
}

export { effect } from '@sona/core';