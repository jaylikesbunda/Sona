import { createSignal, computed, effect } from '@sona/core';
import { createElement, createRoot } from '@sona/dom';

function Counter() {
  const [count, setCount] = createSignal(0);
  const doubled = computed(() => count() * 2);

  return createElement('div', { class: 'counter' },
    createElement('h1', null, 'Sona App'),
    createElement('p', null, 'Count: ', count),
    createElement('p', null, 'Doubled: ', doubled),
    createElement('div', { class: 'buttons' },
      createElement('button', { onClick: () => setCount(c => c - 1) }, '-'),
      createElement('button', { onClick: () => setCount(c => c + 1) }, '+')
    )
  );
}

const styles = `
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    font-family: system-ui, -apple-system, sans-serif;
    min-height: 100vh;
    display: flex;
    align-items: center;
    justify-content: center;
    background: linear-gradient(135deg, #0a0a0f, #1a1a2e);
    color: #e4e4e7;
  }
  .counter {
    padding: 2rem;
    background: rgba(24, 24, 27, 0.8);
    border-radius: 12px;
    text-align: center;
  }
  h1 {
    margin-bottom: 1rem;
    background: linear-gradient(135deg, #6366f1, #818cf8);
    -webkit-background-clip: text;
    -webkit-text-fill-color: transparent;
  }
  p { margin: 0.5rem 0; }
  .buttons { margin-top: 1rem; display: flex; gap: 0.5rem; justify-content: center; }
  button {
    padding: 0.5rem 1rem;
    font-size: 1rem;
    background: #6366f1;
    color: white;
    border: none;
    border-radius: 6px;
    cursor: pointer;
  }
  button:hover { background: #818cf8; }
`;

document.head.appendChild(document.createElement('style')).textContent = styles;

createRoot(document.getElementById('app')!, () => Counter());
