import { describe, it, expect, beforeEach } from 'vitest';
import { 
  createTrackedSignal,
  undo,
  redo,
  getHistory,
  navigateTo,
  createBranch,
  switchBranch,
  deleteBranch,
  clearHistory,
  resetDevtools,
  getChildren
} from './index.js';

interface Todo {
  id: number;
  text: string;
  done: boolean;
}

describe('Time-Travel Todo Integration', () => {
  beforeEach(() => {
    resetDevtools();
  });

  describe('Todo CRUD with Single Signal', () => {
    it('should add todos', () => {
      const [todos, setTodos] = createTrackedSignal<Todo[]>([]);
      
      setTodos([{ id: 1, text: 'Buy groceries', done: false }]);
      expect(todos()).toHaveLength(1);
      expect(todos()[0].text).toBe('Buy groceries');
    });

    it('should toggle todo completion', () => {
      const [todos, setTodos] = createTrackedSignal<Todo[]>([
        { id: 1, text: 'Task', done: false }
      ]);
      
      setTodos([{ id: 1, text: 'Task', done: true }]);
      expect(todos()[0].done).toBe(true);
    });

    it('should delete todos', () => {
      const [todos, setTodos] = createTrackedSignal<Todo[]>([
        { id: 1, text: 'Task 1', done: false },
        { id: 2, text: 'Task 2', done: false }
      ]);
      
      setTodos([{ id: 1, text: 'Task 1', done: false }]);
      expect(todos()).toHaveLength(1);
      expect(todos()[0].id).toBe(1);
    });
  });

  describe('History Tracking', () => {
    it('should track history as signal changes', () => {
      const [todos, setTodos] = createTrackedSignal<Todo[]>([]);
      const initialHistoryLength = getHistory().length;
      
      setTodos([{ id: 1, text: 'Task', done: false }]);
      setTodos([{ id: 1, text: 'Task', done: true }]);
      
      const history = getHistory();
      expect(history.length).toBeGreaterThan(initialHistoryLength);
    });

    it('should grow history with changes', () => {
      const [todos, setTodos] = createTrackedSignal<Todo[]>([]);
      
      setTodos([{ id: 1, text: 'Task', done: false }]);
      setTodos([{ id: 1, text: 'Task', done: true }]);
      setTodos([{ id: 1, text: 'Task', done: false }]);
      
      const history = getHistory();
      expect(history.length).toBe(4);
    });

    it('should have root as first node', () => {
      const [todos, setTodos] = createTrackedSignal<Todo[]>([]);
      const history = getHistory();
      
      expect(history[0].label).toBe('root');
      expect(history[0].parentId).toBeNull();
    });
  });

  describe('Navigate to History Point', () => {
    it('should navigate to root state', () => {
      const [todos, setTodos] = createTrackedSignal<Todo[]>([]);
      
      setTodos([{ id: 1, text: 'Task', done: false }]);
      setTodos([{ id: 1, text: 'Task', done: true }]);
      
      const history = getHistory();
      navigateTo(history[0].id);
      
      expect(todos()).toEqual([]);
    });

    it('should return false for invalid node id', () => {
      const result = navigateTo('non-existent-node');
      expect(result).toBe(false);
    });

    it('should navigate to specific intermediate state', () => {
      const [todos, setTodos] = createTrackedSignal<Todo[]>([]);
      
      setTodos([{ id: 1, text: 'Task 1', done: false }]);
      setTodos([{ id: 1, text: 'Task 1', done: true }]);
      setTodos([{ id: 1, text: 'Task 1', done: false }]);
      
      const history = getHistory();
      navigateTo(history[2].id);
      
      expect(todos()).toEqual([{ id: 1, text: 'Task 1', done: true }]);
    });
  });

  describe('Branching', () => {
    it('should create branch with name', () => {
      const [todos, setTodos] = createTrackedSignal<Todo[]>([]);
      setTodos([{ id: 1, text: 'Main', done: false }]);
      
      const branch = createBranch('feature-branch');
      
      expect(branch.name).toBe('feature-branch');
      expect(branch.id).toContain('branch-');
    });

    it('should create branch from current state', () => {
      const [todos, setTodos] = createTrackedSignal<Todo[]>([]);
      setTodos([{ id: 1, text: 'Task', done: false }]);
      
      const branch = createBranch();
      
      expect(branch.rootNodeId).toBeDefined();
    });

    it('should switch to branch', () => {
      const [todos, setTodos] = createTrackedSignal<Todo[]>([]);
      setTodos([{ id: 1, text: 'Main', done: false }]);
      
      const branch = createBranch('feature');
      setTodos([{ id: 1, text: 'Main', done: false }, { id: 2, text: 'Feature', done: false }]);
      
      switchBranch(branch.id);
      expect(todos()).toHaveLength(1);
    });

    it('should not delete main branch', () => {
      const [, setTodos] = createTrackedSignal<Todo[]>([]);
      setTodos([{ id: 1, text: 'Task', done: false }]);
      
      const result = deleteBranch('main');
      expect(result).toBe(false);
    });

    it('should return true when deleting non-current branch', () => {
      const [, setTodos] = createTrackedSignal<Todo[]>([]);
      setTodos([{ id: 1, text: 'Task', done: false }]);
      
      const branch = createBranch('temp');
      switchBranch('main');
      
      const result = deleteBranch(branch.id);
      expect(result).toBe(true);
    });
  });

  describe('Undo/Redo', () => {
    it('should return false when at root', () => {
      const [todos, setTodos] = createTrackedSignal<Todo[]>([]);
      const result = undo();
      expect(result).toBe(false);
    });

    it('should undo last change', () => {
      const [todos, setTodos] = createTrackedSignal<Todo[]>([]);
      
      setTodos([{ id: 1, text: 'Task', done: false }]);
      expect(todos()).toHaveLength(1);
      
      undo();
      expect(todos()).toEqual([]);
    });

    it('should redo when changes undone', () => {
      const [todos, setTodos] = createTrackedSignal<Todo[]>([]);
      
      setTodos([{ id: 1, text: 'Task', done: false }]);
      undo();
      
      const result = redo();
      expect(result).toBe(true);
      expect(todos()).toHaveLength(1);
    });

    it('should return false for redo with empty stack', () => {
      const [todos, setTodos] = createTrackedSignal<Todo[]>([]);
      setTodos([{ id: 1, text: 'Task', done: false }]);
      
      const result = redo();
      expect(result).toBe(false);
    });

    it('should clear redo stack on new change', () => {
      const [todos, setTodos] = createTrackedSignal<Todo[]>([]);
      
      setTodos([{ id: 1, text: 'First', done: false }]);
      undo();
      setTodos([{ id: 1, text: 'Second', done: false }]);
      
      const result = redo();
      expect(result).toBe(false);
      expect(todos()[0].text).toBe('Second');
    });
  });

  describe('Children', () => {
    it('should get children of root after changes', () => {
      const [todos, setTodos] = createTrackedSignal<Todo[]>([]);
      const history = getHistory();
      
      setTodos([{ id: 1, text: 'Task', done: false }]);
      
      const children = getChildren(history[0].id);
      expect(children.length).toBe(1);
    });

    it('should return empty for leaf node children', () => {
      const [todos, setTodos] = createTrackedSignal<Todo[]>([]);
      const history = getHistory();
      
      const children = getChildren(history[history.length - 1].id);
      expect(children.length).toBe(0);
    });
  });

  describe('Clear and Reset', () => {
    it('should clear history', () => {
      const [todos, setTodos] = createTrackedSignal<Todo[]>([]);
      setTodos([{ id: 1, text: 'Task', done: false }]);
      
      clearHistory();
      
      const history = getHistory();
      expect(history.length).toBe(1);
      expect(history[0].label).toBe('root');
    });

    it('should reset devtools completely', () => {
      const [todos, setTodos] = createTrackedSignal<Todo[]>([]);
      setTodos([{ id: 1, text: 'Task', done: false }]);
      createBranch('branch');
      
      resetDevtools();
      
      const history = getHistory();
      expect(history.length).toBe(1);
    });
  });

  describe('Multi-Step Workflows', () => {
    it('should handle add -> toggle -> delete cycle', () => {
      const [todos, setTodos] = createTrackedSignal<Todo[]>([]);
      
      setTodos([{ id: 1, text: 'Task', done: false }]);
      expect(todos()).toHaveLength(1);
      
      setTodos([{ id: 1, text: 'Task', done: true }]);
      expect(todos()[0].done).toBe(true);
      
      setTodos([]);
      expect(todos()).toHaveLength(0);
    });

    it('should navigate between states in workflow', () => {
      const [todos, setTodos] = createTrackedSignal<Todo[]>([]);
      
      setTodos([{ id: 1, text: 'Step 1', done: false }]);
      setTodos([{ id: 1, text: 'Step 2', done: false }]);
      setTodos([{ id: 1, text: 'Step 3', done: false }]);
      
      const history = getHistory();
      
      navigateTo(history[1].id);
      expect(todos()).toHaveLength(1);
      expect(todos()[0].text).toBe('Step 1');
      
      navigateTo(history[3].id);
      expect(todos()).toHaveLength(1);
      expect(todos()[0].text).toBe('Step 3');
    });

    it('should work with computed values from changes', () => {
      const [count, setCount] = createTrackedSignal(0);
      
      setCount(1);
      setCount(2);
      setCount(3);
      
      const history = getHistory();
      
      navigateTo(history[0].id);
      expect(count()).toBe(0);
      
      navigateTo(history[3].id);
      expect(count()).toBe(3);
    });
  });
});