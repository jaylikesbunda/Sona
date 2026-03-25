// Minimal client runtime for resumability - inlined in HTML
export const clientRuntime = `
(function() {
  // Minimal signal implementation for client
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
      },
      id
    ];
  }
  
  function effect(fn) {
    activeEffect = fn;
    fn();
    activeEffect = null;
  }
  
  function batch(fn) {
    fn();
  }
  
  // Load state from server
  function loadState() {
    const el = document.getElementById('__UNTITLED_STATE__');
    if (!el) return null;
    return JSON.parse(el.textContent);
  }
  
  // Resume signals from serialized state
  function resume() {
    const state = loadState();
    if (!state) return;
    
    const signalMap = new Map();
    
    // Create signals with server values
    for (const [id, value] of Object.entries(state.signals)) {
      const [get, set, sigId] = createSignal(value);
      signalMap.set(id, { get, set });
    }
    
    // Wire up event handlers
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
    
    // Set up reactive updates
    for (const [id, signal] of signalMap) {
      document.querySelectorAll('[data-bind="' + id + '"]').forEach(el => {
        effect(() => {
          el.textContent = signal.get();
        });
      });
    }
    
    console.log('Untitled: Resumed from server state - zero hydration!');
  }
  
  // Expose globals
  window.__UNTITLED__ = { createSignal, effect, batch, resume, loadState };
  
  // Auto-resume on load
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', resume);
  } else {
    resume();
  }
})();
`;
