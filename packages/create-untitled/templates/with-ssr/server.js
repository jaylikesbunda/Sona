import express from 'express';
import { renderToString, h, createResumableSignal } from '@sona/ssr';

const app = express();

const clientRuntime = `
(function() {
  const signals = new Map();
  const subscribers = new Map();
  let activeEffect = null;
  
  function createSignal(value) {
    const id = 'sig_' + signals.size;
    signals.set(id, value);
    subscribers.set(id, new Set());
    
    return [
      function get() {
        if (activeEffect) subscribers.get(id).add(activeEffect);
        return signals.get(id);
      },
      function set(newValue) {
        if (typeof newValue === 'function') newValue = newValue(signals.get(id));
        if (Object.is(signals.get(id), newValue)) return;
        signals.set(id, newValue);
        subscribers.get(id).forEach(fn => fn());
      }
    ];
  }
  
  function effect(fn) {
    activeEffect = fn;
    fn();
    activeEffect = null;
  }
  
  function loadState() {
    const el = document.getElementById('__SONA_STATE__');
    if (!el) return null;
    return JSON.parse(el.textContent);
  }
  
  function resume() {
    const state = loadState();
    if (!state) return;
    
    const signalMap = new Map();
    
    for (const [id, value] of Object.entries(state.signals)) {
      const [get, set] = createSignal(value);
      signalMap.set(id, { get, set });
    }
    
    document.querySelectorAll('[data-signal]').forEach(el => {
      const sigId = el.getAttribute('data-signal');
      const action = el.getAttribute('data-action');
      const signal = signalMap.get(sigId);
      
      if (signal && action) {
        el.addEventListener('click', () => {
          if (action === 'increment') signal.set(v => v + 1);
          if (action === 'decrement') signal.set(v => v - 1);
        });
      }
    });
    
    for (const [id, signal] of signalMap) {
      document.querySelectorAll('[data-bind="' + id + '"]').forEach(el => {
        effect(() => {
          el.textContent = signal.get();
        });
      });
    }
    
    console.log('Sona: Resumed from server state - zero hydration!');
  }
  
  window.__SONA__ = { createSignal, effect, resume };
  
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', resume);
  } else {
    resume();
  }
})();
`;

function App() {
  const [count] = createResumableSignal(0);
  const signalId = count._id || 's0';
  
  return h('html', null,
    h('head', null,
      h('meta', { charset: 'utf-8' }),
      h('meta', { name: 'viewport', content: 'width=device-width, initial-scale=1' }),
      h('title', null, 'Sona SSR'),
      h('style', null, `
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body { 
          font-family: system-ui; 
          min-height: 100vh;
          display: flex;
          align-items: center;
          justify-content: center;
          background: linear-gradient(135deg, #0a0a0f, #1a1a2e);
          color: #e4e4e7;
        }
        .app { 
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
        .info { color: #71717a; font-size: 0.875rem; margin-bottom: 1rem; }
        .counter { display: flex; align-items: center; justify-content: center; gap: 1rem; }
        .count { font-size: 2rem; font-weight: 700; color: #818cf8; min-width: 3rem; }
        button { 
          width: 40px; height: 40px;
          font-size: 1.25rem; 
          background: #6366f1; 
          color: white; 
          border: none; 
          border-radius: 8px;
          cursor: pointer;
        }
        button:hover { background: #818cf8; }
      `)
    ),
    h('body', null,
      h('div', { id: 'app', class: 'app' },
        h('h1', null, 'Sona SSR'),
        h('p', { class: 'info' }, 'Zero hydration - instant interactivity'),
        h('div', { class: 'counter' },
          h('button', { 'data-signal': signalId, 'data-action': 'decrement' }, '-'),
          h('span', { class: 'count', 'data-bind': signalId }, String(count())),
          h('button', { 'data-signal': signalId, 'data-action': 'increment' }, '+')
        )
      ),
      h('script', null, clientRuntime)
    )
  );
}

app.get('/', (_req, res) => {
  const result = renderToString(() => App());
  const stateScript = `<script type="application/json" id="__SONA_STATE__">${JSON.stringify({ signals: result.state.signals })}</script>`;
  const html = result.html.replace('</body>', stateScript + '</body>');
  
  res.send('<!DOCTYPE html>' + html);
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`\n  {{PROJECT_NAME}} running at http://localhost:${PORT}\n`);
});
