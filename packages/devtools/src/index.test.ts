import { describe, it, expect, beforeEach, vi } from 'vitest';
import { 
  createTrackedSignal,
  createTrackedEffect,
  subscribe,
  undo,
  redo,
  getHistory,
  navigateTo,
  createBranch,
  switchBranch,
  deleteBranch,
  getChildren,
  diff,
  clearHistory,
  pauseTracking,
  resumeTracking,
  isPaused,
  resetDevtools,
  getTree,
  getSignalSnapshots,
  getEffectSnapshots
} from './index.js';

describe('devtools', () => {
  beforeEach(() => {
    resetDevtools();
  });

  describe('createTrackedSignal', () => {
    it('should create a tracked signal', () => {
      const [get, set, id] = createTrackedSignal(0);
      expect(typeof get).toBe('function');
      expect(typeof set).toBe('function');
      expect(typeof id).toBe('string');
      expect(id.startsWith('signal-')).toBe(true);
    });

    it('should track value changes', () => {
      const [get, set] = createTrackedSignal(0);
      expect(get()).toBe(0);
      set(5);
      expect(get()).toBe(5);
    });

    it('should record history on change', () => {
      const [get, set] = createTrackedSignal('initial');
      set('updated');
      const history = getHistory();
      expect(history.length).toBe(2);
      expect(history[history.length - 1].deltas[0].newValue).toBe('updated');
    });

    it('should not create history node for same value', () => {
      const [get, set] = createTrackedSignal('same');
      const initialLength = getHistory().length;
      set('same');
      expect(getHistory().length).toBe(initialLength);
    });

    it('should accept updater function', () => {
      const [get, set] = createTrackedSignal(5);
      set((prev) => prev + 1);
      expect(get()).toBe(6);
    });

    it('should support label option', () => {
      const [get, set, id] = createTrackedSignal(0, { label: 'counter' });
      set(1);
      const history = getHistory();
      expect(history[history.length - 1].deltas[0].signalLabel).toBe('counter');
    });

    it('should emit signal-created event', () => {
      const events: any[] = [];
      const unsubscribe = subscribe((e) => events.push(e));
      createTrackedSignal(0, { label: 'test' });
      expect(events[0].type).toBe('signal-created');
      expect(events[0].data.label).toBe('test');
      unsubscribe();
    });

    it('should emit signal-change event', () => {
      const events: any[] = [];
      const unsubscribe = subscribe((e) => events.push(e));
      const [, set] = createTrackedSignal(0);
      set(1);
      const changeEvent = events.find((e) => e.type === 'signal-change');
      expect(changeEvent).toBeDefined();
      expect(changeEvent.data.oldValue).toBe(0);
      expect(changeEvent.data.newValue).toBe(1);
      unsubscribe();
    });
  });

  describe('createTrackedEffect', () => {
    it('should create a tracked effect', () => {
      const dispose = createTrackedEffect(() => {});
      expect(typeof dispose).toBe('function');
      dispose();
    });

    it('should run effect immediately', () => {
      let runs = 0;
      const dispose = createTrackedEffect(() => { runs++; });
      expect(runs).toBe(1);
      dispose();
    });

    it('should track dependencies', () => {
      const [get, set] = createTrackedSignal(0);
      let lastValue = 0;
      const dispose = createTrackedEffect(() => {
        lastValue = get();
      });
      expect(lastValue).toBe(0);
      set(5);
      expect(lastValue).toBe(5);
      dispose();
    });
  });

  describe('undo/redo', () => {
    it('should return false when at root', () => {
      const result = undo();
      expect(result).toBe(false);
    });

    it('should undo last change', () => {
      const [get, set] = createTrackedSignal(0);
      set(1);
      set(2);
      expect(get()).toBe(2);
      const result = undo();
      expect(result).toBe(true);
      expect(get()).toBe(1);
    });

    it('should return false for redo when no changes undone', () => {
      const [get, set] = createTrackedSignal(0);
      set(1);
      const result = redo();
      expect(result).toBe(false);
    });

    it('should redo last undone change', () => {
      const [get, set] = createTrackedSignal(0);
      set(1);
      set(2);
      expect(get()).toBe(2);
      undo();
      expect(get()).toBe(1);
      const result = redo();
      expect(result).toBe(true);
      expect(get()).toBe(2);
    });

    it('should clear redo stack on new change', () => {
      const [get, set] = createTrackedSignal(0);
      set(1);
      set(2);
      undo();
      undo();
      expect(get()).toBe(0);
      set(99);
      const result = redo();
      expect(result).toBe(false);
      expect(get()).toBe(99);
    });

    it('should clear redo stack on navigateTo', () => {
      const [get, set] = createTrackedSignal(0);
      set(1);
      set(2);
      const history = getHistory();
      undo();
      undo();
      expect(get()).toBe(0);
      navigateTo(history[history.length - 1].id);
      set(99);
      const result = redo();
      expect(result).toBe(false);
    });
  });

  describe('getHistory', () => {
    it('should return path from root to current', () => {
      const [get, set] = createTrackedSignal(0);
      const history = getHistory();
      expect(history.length).toBe(1);
      expect(history[0].label).toBe('root');
    });

    it('should grow with changes', () => {
      const [get, set] = createTrackedSignal(0);
      set(1);
      set(2);
      const history = getHistory();
      expect(history.length).toBe(3);
    });
  });

  describe('navigateTo', () => {
    it('should navigate to a specific node', () => {
      const [get, set] = createTrackedSignal(0);
      set(1);
      set(2);
      const history = getHistory();
      const nodeToGoTo = history[0];
      navigateTo(nodeToGoTo.id);
      expect(get()).toBe(0);
    });

    it('should return false for invalid node id', () => {
      const result = navigateTo('invalid-node-id');
      expect(result).toBe(false);
    });
  });

  describe('branching', () => {
    it('should create a branch', () => {
      const [get, set] = createTrackedSignal(0);
      set(1);
      const branch = createBranch('feature-1');
      expect(branch).toBeDefined();
      expect(branch.id).toContain('branch-');
      expect(branch.name).toBe('feature-1');
    });

    it('should switch to a branch', () => {
      const [get, set] = createTrackedSignal(0);
      set(1);
      const branch = createBranch('feature-1');
      set(10);
      switchBranch(branch.id);
      expect(get()).toBe(1);
    });

    it('should emit branch-created event', () => {
      const events: any[] = [];
      const unsubscribe = subscribe((e) => events.push(e));
      const branch = createBranch('test-branch');
      const event = events.find((e) => e.type === 'branch-created');
      expect(event).toBeDefined();
      expect(event.data.branch.name).toBe('test-branch');
      unsubscribe();
    });

    it('should switch back to main branch', () => {
      const [get, set] = createTrackedSignal(0);
      const branch = createBranch('feature');
      switchBranch(branch.id);
      switchBranch('main');
      expect(get()).toBe(0);
    });

    it('should return true when deleting current branch', () => {
      const [, set] = createTrackedSignal(0);
      set(1);
      const branch = createBranch('feature');
      switchBranch(branch.id);
      const result = deleteBranch(branch.id);
      expect(result).toBe(true);
    });
  });

  describe('getChildren', () => {
    it('should return children of a node', () => {
      const [get, set] = createTrackedSignal(0);
      const history = getHistory();
      const rootId = history[0].id;
      set(1);
      const children = getChildren(rootId);
      expect(children.length).toBe(1);
    });

    it('should return empty array for leaf node', () => {
      const [, set] = createTrackedSignal(0);
      const history = getHistory();
      const leafId = history[history.length - 1].id;
      const children = getChildren(leafId);
      expect(children.length).toBe(0);
    });
  });

  describe('diff', () => {
    it('should return differences between two nodes', () => {
      const [get, set] = createTrackedSignal(0);
      set(1);
      set(2);
      const history = getHistory();
      const [node1, node2] = [history[0], history[2]];
      const deltas = diff(node1.id, node2.id);
      expect(deltas.length).toBe(1);
      expect(deltas[0].oldValue).toBe(0);
      expect(deltas[0].newValue).toBe(2);
    });

    it('should return empty array for same node', () => {
      const [get, set] = createTrackedSignal(0);
      set(1);
      const history = getHistory();
      const deltas = diff(history[1].id, history[1].id);
      expect(deltas.length).toBe(0);
    });
  });

  describe('pause/resume tracking', () => {
    it('should pause tracking', () => {
      pauseTracking();
      expect(isPaused()).toBe(true);
    });

    it('should resume tracking', () => {
      pauseTracking();
      resumeTracking();
      expect(isPaused()).toBe(false);
    });

    it('should not record changes when paused', () => {
      const [get, set] = createTrackedSignal(0);
      set(1);
      set(2);
      pauseTracking();
      set(3);
      set(4);
      resumeTracking();
      const history = getHistory();
      const lastNode = history[history.length - 1];
      expect(lastNode.deltas[0].newValue).toBe(2);
    });

    it('should emit tracking-paused and tracking-resumed events', () => {
      const events: any[] = [];
      const unsubscribe = subscribe((e) => events.push(e));
      pauseTracking();
      resumeTracking();
      const pausedEvent = events.find((e) => e.type === 'tracking-paused');
      const resumedEvent = events.find((e) => e.type === 'tracking-resumed');
      expect(pausedEvent).toBeDefined();
      expect(resumedEvent).toBeDefined();
      unsubscribe();
    });
  });

  describe('clearHistory', () => {
    it('should clear all nodes except root', () => {
      const [, set] = createTrackedSignal(0);
      set(1);
      set(2);
      clearHistory();
      const history = getHistory();
      expect(history.length).toBe(1);
      expect(history[0].label).toBe('root');
    });

    it('should reset to main branch', () => {
      const [, set] = createTrackedSignal(0);
      set(1);
      createBranch('feature');
      clearHistory();
      const history = getHistory();
      expect(history[0].branchId).toBe('main');
    });
  });

  describe('resetDevtools', () => {
    it('should reset all state', () => {
      const [, set] = createTrackedSignal(0);
      set(1);
      createBranch('feature');
      resetDevtools();
      const history = getHistory();
      expect(history.length).toBe(1);
      expect(isPaused()).toBe(false);
    });
  });

  describe('subscribe', () => {
    it('should receive events', () => {
      const events: any[] = [];
      const unsubscribe = subscribe((e) => events.push(e));
      createTrackedSignal(0);
      expect(events.length).toBeGreaterThan(0);
      unsubscribe();
    });

    it('should return unsubscribe function', () => {
      const events: any[] = [];
      const unsubscribe = subscribe((e) => events.push(e));
      unsubscribe();
      createTrackedSignal(0);
      expect(events.length).toBe(0);
    });
  });

  describe('getTree', () => {
    it('should return the state tree', () => {
      const [, set] = createTrackedSignal(0);
      set(1);
      const tree = getTree();
      expect(tree).not.toBeNull();
      expect(tree!.id).toBe('node-0');
    });

    it('should respect maxDepth', () => {
      const [, set] = createTrackedSignal(0);
      set(1);
      set(2);
      const tree = getTree(1);
      expect(tree!.children.length).toBe(1);
    });
  });

  describe('getSignalSnapshots', () => {
    it('should return all signal snapshots', () => {
      createTrackedSignal(0, { label: 'a' });
      createTrackedSignal('text', { label: 'b' });
      const snapshots = getSignalSnapshots();
      expect(snapshots.length).toBe(2);
    });
  });

  describe('getEffectSnapshots', () => {
    it('should return all effect snapshots', () => {
      createTrackedEffect(() => {}, { label: 'test-effect' });
      const snapshots = getEffectSnapshots();
      expect(snapshots.length).toBe(1);
      expect(snapshots[0].label).toBe('test-effect');
    });
  });
});