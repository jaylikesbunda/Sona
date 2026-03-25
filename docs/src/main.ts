import { createSignal, computed, effect } from '@sona/core';
import { createElement, createRoot, ErrorBoundary } from '@sona/dom';
import { marked } from 'marked';

const docs: Record<string, { title: string; content: string }> = {
  'getting-started': {
    title: 'Getting Started',
    content: `
# Getting Started

Welcome to **Sona** - a fine-grained reactive UI framework with sub-3KB runtime and zero hydration.

## Quick Start

\`\`\`bash
# Create a new project
npm create sona@latest my-app
cd my-app
npm install
npm run dev
\`\`\`

## Manual Setup

\`\`\`bash
# Install packages
npm install @sona/core @sona/dom
npm install -D @sona/vite-plugin
\`\`\`

## Your First Component

\`\`\`tsx
import { createSignal, computed } from '@sona/core';
import { createElement } from '@sona/dom';

function Counter() {
  const [count, setCount] = createSignal(0);
  const doubled = computed(() => count() * 2);

  return createElement('div', { class: 'counter' },
    createElement('button', { onClick: () => setCount(c => c - 1) }, '-'),
    createElement('span', null, count),
    createElement('button', { onClick: () => setCount(c => c + 1) }, '+'),
    createElement('p', null, () => \`Doubled: \${doubled()}\`)
  );
}

document.getElementById('app')?.appendChild(Counter());
\`\`\`

## Key Concepts

- **Signals**: Reactive values that notify subscribers when changed
- **Effects**: Side effects that run when dependencies change
- **Computed**: Derived values that automatically update
- **Fine-grained reactivity**: Only the exact DOM nodes that need updating change
    `
  },
  'signals': {
    title: 'Signals',
    content: `
# Signals

Signals are the foundation of reactivity in Sona. They hold values and notify subscribers when those values change.

## Creating Signals

\`\`\`tsx
import { createSignal } from '@sona/core';

const [count, setCount] = createSignal(0);
const [name, setName] = createSignal('World');
\`\`\`

## Reading & Writing

\`\`\`tsx
// Read the current value
console.log(count()); // 0

// Set a new value
setCount(5);

// Update using a function
setCount(c => c + 1);
\`\`\`

## Untrack

Sometimes you need to read a signal without creating a dependency:

\`\`\`tsx
import { untrack } from '@sona/core';

effect(() => {
  // This effect won't re-run when count changes
  console.log('Count is:', untrack(count));
});
\`\`\`
    `
  },
  'effects': {
    title: 'Effects',
    content: `
# Effects

Effects run side effects when their dependencies change.

## Basic Usage

\`\`\`tsx
import { effect, createSignal } from '@sona/core';

const [count, setCount] = createSignal(0);

effect(() => {
  console.log('Count changed to:', count());
  return () => console.log('Cleanup');
});
\`\`\`

## Cleanup

Return a cleanup function to run before the next effect execution:

\`\`\`tsx
effect((onCleanup) => {
  const timer = setInterval(() => {}, 1000);
  onCleanup(() => clearInterval(timer));
});
\`\`\`

## Batching

Batch multiple updates to prevent unnecessary re-runs:

\`\`\`tsx
import { batch } from '@sona/core';

batch(() => {
  setCount(1);
  setName('Updated');
  // Effects run once after batch completes
});
\`\`\`
    `
  },
  'computed': {
    title: 'Computed',
    content: `
# Computed Values

Computed values are derived from signals and automatically update when dependencies change.

\`\`\`tsx
import { createSignal, computed } from '@sona/core';

const [firstName, setFirstName] = createSignal('John');
const [lastName, setLastName] = createSignal('Doe');

const fullName = computed(() => \`\${firstName()} \${lastName()}\`);

console.log(fullName()); // "John Doe"
setFirstName('Jane');
console.log(fullName()); // "Jane Doe"
\`\`\`

## Caching

Computed values are cached and only recompute when dependencies change:

\`\`\`tsx
const expensive = computed(() => {
  console.log('Computing...');
  return heavyCalculation();
});

expensive(); // Logs: "Computing..."
expensive(); // Cached, no log
\`\`\`
    `
  },
  'error-boundaries': {
    title: 'Error Boundaries',
    content: `
# Error Boundaries

Catch and handle errors gracefully in your component tree.

\`\`\`tsx
import { ErrorBoundary, createElement } from '@sona/dom';

function App() {
  return createElement('div', null,
    ErrorBoundary({
      fallback: (error, reset) => 
        createElement('div', { class: 'error' },
          createElement('h2', null, 'Something went wrong'),
          createElement('p', null, error.message),
          createElement('button', { onClick: reset }, 'Try again')
        ),
      children: () => RiskyComponent()
    })
  );
}
\`\`\`

## Error Callback

\`\`\`tsx
ErrorBoundary({
  fallback: (error, reset) => FallbackUI(error, reset),
  children: () => ChildComponent(),
  onError: (error, info) => {
    logError(error);
  }
});
\`\`\`
    `
  },
  'hmr': {
    title: 'HMR',
    content: `
# Hot Module Replacement

Sona supports HMR out of the box with Vite.

## Setup

The Vite plugin automatically handles HMR:

\`\`\`ts
// vite.config.ts
import untitled from '@sona/vite-plugin';

export default {
  plugins: [untitled()]
};
\`\`\`

## createRoot

For HMR to work correctly, wrap your app with \`createRoot\`:

\`\`\`tsx
import { createRoot } from '@sona/dom';

createRoot(
  document.getElementById('app')!,
  () => App()
);
\`\`\`

Signal state is preserved across HMR updates!
    `
  }
};

function parseMarkdown(md: string): string {
  return marked.parse(md) as string;
}

function Sidebar(currentPage: () => string, navigate: (page: string) => void) {
  const pages = [
    { id: 'getting-started', label: 'Getting Started' },
    { id: 'signals', label: 'Signals' },
    { id: 'effects', label: 'Effects' },
    { id: 'computed', label: 'Computed' },
    { id: 'error-boundaries', label: 'Error Boundaries' },
    { id: 'hmr', label: 'HMR' },
  ];

  const nav = createElement('nav', { class: 'sidebar' });
  
  const logo = createElement('div', { class: 'logo' },
    createElement('span', { class: 'logo-icon' }, 'U'),
    createElement('span', { class: 'logo-text' }, 'Sona')
  );
  nav.appendChild(logo);

  const ul = createElement('ul', null);
  for (const page of pages) {
    const li = createElement('li', null);
    const a = createElement('a', {
      href: '#' + page.id,
      class: () => currentPage() === page.id ? 'active' : '',
      onClick: (e: Event) => {
        e.preventDefault();
        navigate(page.id);
      }
    }, page.label);
    li.appendChild(a);
    ul.appendChild(li);
  }
  nav.appendChild(ul);

  return nav;
}

function Content(page: () => string) {
  const container = createElement('main', { class: 'content' });
  
  effect(() => {
    const doc = docs[page()];
    if (doc) {
      container.innerHTML = parseMarkdown(doc.content);
    }
  });

  return container;
}

function App() {
  const [currentPage, setCurrentPage] = createSignal('getting-started');
  
  const navigate = (page: string) => {
    setCurrentPage(page);
    history.pushState(null, '', '#' + page);
  };

  window.addEventListener('hashchange', () => {
    const hash = window.location.hash.slice(1) || 'getting-started';
    setCurrentPage(hash);
  });

  const initialHash = window.location.hash.slice(1) || 'getting-started';
  setCurrentPage(initialHash);

  return createElement('div', { class: 'app' },
    Sidebar(currentPage, navigate),
    Content(currentPage)
  );
}

createRoot(document.getElementById('app')!, () => App());
