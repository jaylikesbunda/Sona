# Sona

A fine-grained reactive UI framework with built-in time-travel debugging.

## Why Sona?

Unlike React or Vue, Sona has time-travel debugging **built into the core**. Every state change is recorded - you can instantly jump to any previous state, undo/redo, and create experimental branches without losing your main timeline.

**[Try the interactive demo →](demo-devtools.html)** - Watch it demonstrate time-travel in action.

## Features

- **Time-travel debugging** - Click any point in history to instantly restore that state
- **Branching experiments** - Create branches to try risky changes safely
- **Visual DevTools** - See your state tree, diffs, and navigate history visually
- **Fine-grained reactivity** - Signals, effects, and computed values for efficient updates
- **JSX support** - Familiar component syntax with automatic DOM attribute transformations
- **Multiple storage backends** - Persist state to localStorage, sessionStorage, memory, or indexedDB

## Quick Start

Currently Sona is available as a monorepo. To use it locally:

```bash
# Clone the repo
git clone https://github.com/your-username/sona.git
cd sona

# Install dependencies
pnpm install

# Run examples
cd examples/time-travel-todo
pnpm dev
```

Or install packages directly from source:

```bash
pnpm add @sona/core @sona/dom @sona/vite-plugin
```

*(Note: Packages will be available via `npm create sona@latest` after first npm release)*

```typescript
import { createSignal, computed, effect } from '@sona/core';
import { createElement, createRoot } from '@sona/dom';
import sona from '@sona/vite-plugin';

function Counter() {
  const [count, setCount] = createSignal(0);
  const doubled = computed(() => count() * 2);

  return createElement('div', null,
    createElement('p', null, () => `${count()} × 2 = ${doubled()}`),
    createElement('button', { onClick: () => setCount(c => c + 1) }, 'Increment')
  );
}

createRoot(document.getElementById('app')!, Counter);
```

## Packages

| Package | Description |
|---------|-------------|
| `@sona/core` | Core reactive primitives (signals, effects, computed, batch) |
| `@sona/dom` | DOM rendering and reactivity utilities |
| `@sona/compiler` | JSX transformation |
| `@sona/vite-plugin` | Vite plugin for JSX and HMR |
| `@sona/router` | Client-side routing |
| `@sona/ssr` | Server-side rendering |
| `@sona/persist` | State persistence (localStorage, sessionStorage, etc.) |
| `@sona/devtools` | Time-travel debugging and state tracking |
| `@sona/devtools-panel` | Visual DevTools UI component |

## Core Concepts

### Signals

Signals are reactive state containers. They hold a value and notify dependents when the value changes.

```typescript
import { createSignal } from '@sona/core';

const [count, setCount] = createSignal(0);

// Read the value
console.log(count()); // 0

// Update the value
setCount(5);
console.log(count()); // 5

// Update with a function
setCount(c => c + 1); // 6
```

### Effects

Effects run side effects when accessed signals change. They automatically track their dependencies.

```typescript
import { createSignal, effect } from '@sona/core';

const [name, setName] = createSignal('World');

effect(() => {
  console.log(`Hello, ${name()}!`);
});

setName('Sona'); // Logs: "Hello, Sona!"
```

Effects can return a cleanup function:

```typescript
const dispose = effect((onCleanup) => {
  const timer = setInterval(() => {
    console.log('tick');
  }, 1000);

  onCleanup(() => clearInterval(timer));
});

dispose(); // Stops the interval
```

### Computed

Computed values derive from other signals and cache their results.

```typescript
import { createSignal, computed } from '@sona/core';

const [items, setItems] = createSignal(['apple', 'banana']);
const count = computed(() => items().length);

console.log(count()); // 2
setItems([...items(), 'cherry']);
console.log(count()); // 3
```

### Batch

Batch multiple signal updates into a single effect notification:

```typescript
import { createSignal, effect, batch } from '@sona/core';

const [x, setX] = createSignal(0);
const [y, setY] = createSignal(0);

effect(() => {
  console.log(`Position: ${x()}, ${y()}`);
});

batch(() => {
  setX(10);
  setY(20);
}); // Logs "Position: 10, 20" only once
```

### Untrack

Access a signal without creating a dependency:

```typescript
import { createSignal, effect, untrack } from '@sona/core';

const [count, setCount] = createSignal(0);

effect(() => {
  console.log('Count:', count());
  console.log('Cached:', untrack(count)); // Doesn't trigger re-run
});
```

## Time-Travel Debugging

Sona includes powerful time-travel debugging capabilities through `@sona/devtools`.

### Basic Usage

```typescript
import { createTrackedSignal, undo, redo, getHistory } from '@sona/devtools';
import { initDevtools, initDevtoolsPanel } from '@sona/devtools';

initDevtools();
initDevtoolsPanel({ position: 'bottom-right', width: 450, height: 500 });

const [todos, setTodos] = createTrackedSignal([], { label: 'todos' });

// Make some changes
setTodos([{ id: 1, text: 'Learn Sona', done: false }]);
setTodos([{ id: 1, text: 'Learn Sona', done: true }]);

// Undo the last change
undo();

// Redo it
redo();

// Navigate to any point in history
const history = getHistory();
navigateTo(history[0].id); // Go to initial state
```

### Undo/Redo

```typescript
import { undo, redo } from '@sona/devtools';

// Undo the last change
undo();

// Redo the last undone change
redo();
```

Note: Undo/redo works within a single branch. Creating a new change clears the redo stack (standard git-like behavior).

### Branching

Experiment without affecting your main timeline:

```typescript
import { createBranch, switchBranch } from '@sona/devtools';

const [todos, setTodos] = createTrackedSignal([], { label: 'todos' });
setTodos([{ id: 1, text: 'Main task', done: false }]);

// Create a feature branch from current state
const featureBranch = createBranch('experiment');

// Make changes on the branch
setTodos([...todos(), { id: 2, text: 'Feature task', done: false }]);

// Switch back to main - your changes are preserved in the branch
switchBranch('main');
console.log(todos()); // [{ id: 1, text: 'Main task', done: false }]

// Switch back to your feature branch
switchBranch(featureBranch.id);
console.log(todos()); // [{ id: 1, text: 'Main task', done: false }, { id: 2, text: 'Feature task', done: false }]
```

### DevTools Panel

Add the visual panel to debug your application:

```typescript
import { initDevtoolsPanel } from '@sona/devtools-panel';

initDevtoolsPanel({
  position: 'bottom-right',
  width: 450,
  height: 500
});
```

The panel provides:
- State tree visualization with full history
- Branch management (create, switch, delete)
- Point-and-click navigation to any point in time
- Diff view between any two states

## State Persistence

Persist state across page reloads:

```typescript
import { createPersistedSignal, createLocalSignal, createSessionSignal } from '@sona/persist';

// Full control
const [theme, setTheme] = createPersistedSignal('light', {
  key: 'app-theme',
  storage: 'localStorage'
});

// Convenience helpers
const [preferences, setPreferences] = createLocalSignal({}, 'preferences');
const [tempData, setTempData] = createSessionSignal({}, 'temp');
```

Custom serialization:

```typescript
import { createPersistedSignal } from '@sona/persist';

const [user, setUser] = createPersistedSignal(null, {
  key: 'user',
  serialize: JSON.stringify,
  deserialize: JSON.parse
});
```

## JSX

Sona supports JSX with automatic attribute transformations:

```jsx
// HTML attributes are transformed:
// className -> class
// htmlFor -> for
// checked -> checked (for controlled inputs)

function MyComponent() {
  return (
    <div className="container">
      <label htmlFor="email">Email</label>
      <input
        type="checkbox"
        className="toggle"
        checked={true}
      />
    </div>
  );
}
```

## API Reference

### @sona/core

#### `createSignal<T>(initialValue, options?)`

Creates a reactive signal.

```typescript
const [value, setValue] = createSignal<T>(initialValue, {
  label?: string  // For debugging
});
```

#### `effect(fn, options?)`

Runs `fn` when accessed signals change. Returns a dispose function.

```typescript
const dispose = effect((onCleanup) => {
  // Effect body
  onCleanup(() => {
    // Cleanup
  });
}, {
  label?: string  // For debugging
});
```

#### `computed(fn)`

Creates a derived value that updates when dependencies change.

```typescript
const doubled = computed(() => count() * 2);
```

#### `batch(fn)`

Groups multiple signal updates into a single notification.

```typescript
batch(() => {
  setX(10);
  setY(20);
});
```

#### `untrack(fn)`

Executes `fn` without tracking dependencies.

```typescript
untrack(() => console.log(count()));
```

### @sona/dom

#### `createElement(tag, props, ...children)`

Creates a DOM element.

```typescript
createElement('div', { class: 'container' },
  createElement('h1', null, 'Hello'),
  createElement('p', null, 'World')
);
```

#### `createRoot(element, fn)`

Mounts a component to a DOM element.

```typescript
createRoot(document.getElementById('app')!, App);
```

#### `each(items, render)`

Renders a list of items.

```typescript
each(items, (item) =>
  createElement('li', { key: item.id }, item.text)
);
```

#### `show(condition, render)`

Conditionally renders content.

```typescript
show(() => count() > 0, () =>
  createElement('span', null, 'Count is positive')
);
```

### @sona/devtools

#### `createTrackedSignal<T>(initialValue, options?)`

Creates a signal with history tracking for time-travel debugging.

```typescript
const [todos, setTodos] = createTrackedSignal<Todo[]>([], {
  label?: string,
  debug?: boolean  // Capture stack traces
});
```

Returns `[getter, setter, id]`

#### `undo()` / `redo()`

Navigate through history.

```typescript
undo(); // Go back one step
redo(); // Go forward one step
```

#### `getHistory()`

Returns the path from root to current state.

```typescript
const history = getHistory();
// [rootNode, node1, node2, ..., currentNode]
```

#### `navigateTo(nodeId)`

Jump to any point in history.

```typescript
const history = getHistory();
navigateTo(history[0].id); // Go to root
```

#### `createBranch(name?)`

Create an isolated branch for experimentation.

```typescript
const branch = createBranch('feature-x');
```

#### `switchBranch(branchId)`

Switch to a different branch.

```typescript
switchBranch(branch.id);
```

#### `diff(nodeIdA, nodeIdB)`

Compare two history points.

```typescript
const deltas = diff(nodeA.id, nodeB.id);
// Returns SignalDelta[] showing what changed
```

### @sona/persist

#### `createPersistedSignal<T>(initialValue, options)`

Creates a signal that persists to storage.

```typescript
const [value, setValue] = createPersistedSignal(initialValue, {
  key: string,              // Storage key
  storage?: 'localStorage' | 'sessionStorage' | 'memory' | 'indexedDB',
  serialize?: (v) => string,
  deserialize?: (v) => T,
  throttle?: number,        // ms to wait before persisting
  onError?: (err) => void
});
```

#### `createLocalSignal<T>(initialValue, key)`

Shortcut for `createPersistedSignal` with localStorage.

#### `createSessionSignal<T>(initialValue, key)`

Shortcut for `createPersistedSignal` with sessionStorage.

## Interactive Demo

**[demo-devtools.html](demo-devtools.html)** - An automated walkthrough showcasing time-travel debugging with a kanban board. Watch it demonstrate:
- Tasks being added and moved through columns
- Clicking history nodes to travel back in time
- Creating experimental branches
- Undo/redo navigation

The demo runs automatically when you open the file.

## Examples

- [Counter](/examples/counter) - Basic signal counter
- [Todo App](/examples/persisted-settings) - Persistence example
- [Time-Travel Todo](/examples/time-travel-todo) - Full time-travel debugging demo

## License

MIT