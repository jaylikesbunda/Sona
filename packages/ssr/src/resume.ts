import { createSignal, type SignalGetter, type SignalSetter, effect, batch } from '@sona/core';

export interface ResumableState {
  signals: Record<string, unknown>;
  handlers: Record<string, string>;
}

declare global {
  interface Window {
    __SONA_STATE__?: ResumableState;
  }
}

const signalRegistry: Map<string, [SignalGetter<unknown>, SignalSetter<unknown>]> = new Map();
const handlerRegistry: Map<string, (...args: unknown[]) => unknown> = new Map();

export function getSignal<T>(id: string): [SignalGetter<T>, SignalSetter<T>] | undefined {
  return signalRegistry.get(id) as [SignalGetter<T>, SignalSetter<T>] | undefined;
}

export function setSignal<T>(id: string, signal: [SignalGetter<T>, SignalSetter<T>]): void {
  signalRegistry.set(id, signal as [SignalGetter<unknown>, SignalSetter<unknown>]);
}

export function getHandler(id: string): ((...args: unknown[]) => unknown) | undefined {
  return handlerRegistry.get(id);
}

export function setHandler(id: string, handler: (...args: unknown[]) => unknown): void {
  handlerRegistry.set(id, handler);
}

export function loadState(): ResumableState | null {
  if (typeof window === 'undefined') return null;
  
  if (window.__SONA_STATE__) {
    return window.__SONA_STATE__;
  }
  
  const stateEl = document.getElementById('__SONA_STATE__');
  if (stateEl?.textContent) {
    try {
      const state = JSON.parse(stateEl.textContent) as ResumableState;
      window.__SONA_STATE__ = state;
      return state;
    } catch (e) {
      console.error('Failed to parse Sona state:', e);
    }
  }
  
  return null;
}

export function resumeSignal<T>(id: string, initialValue?: T): [SignalGetter<T>, SignalSetter<T>] {
  const existing = getSignal<T>(id);
  if (existing) return existing;
  
  const state = loadState();
  const value = state?.signals[id] ?? initialValue;
  
  const [get, set] = createSignal(value as T);
  setSignal(id, [get, set]);
  
  return [get, set];
}

export function resumeHandler(id: string): ((...args: unknown[]) => unknown) | undefined {
  const existing = getHandler(id);
  if (existing) return existing;
  
  const state = loadState();
  const fnStr = state?.handlers[id];
  
  if (fnStr) {
    try {
      const fn = new Function('return ' + fnStr)();
      setHandler(id, fn);
      return fn;
    } catch (e) {
      console.error(`Failed to resume handler ${id}:`, e);
    }
  }
  
  return undefined;
}

export function attachEventHandlers(root: Element = document.documentElement): void {
  const elements = root.querySelectorAll('[data-handler]');
  
  elements.forEach((el) => {
    const handlerId = el.getAttribute('data-handler');
    if (!handlerId) return;
    
    const handler = resumeHandler(handlerId);
    if (typeof handler !== 'function') return;
    
    const eventAttrs = Array.from(el.attributes).filter(
      (attr) => attr.name.startsWith('on') && attr.name !== 'data-handler'
    );
    
    eventAttrs.forEach((attr) => {
      const eventName = attr.name.slice(2).toLowerCase();
      el.addEventListener(eventName, handler as EventListener);
    });
  });
}

export interface ReactiveBinding {
  id: string;
  element: Element;
  attribute: string;
  getValue: SignalGetter<unknown>;
}

const bindings: ReactiveBinding[] = [];

export function registerBinding(binding: ReactiveBinding): void {
  bindings.push(binding);
}

export function resumeBindings(): void {
  effect(() => {
    for (const binding of bindings) {
      const value = binding.getValue();
      if (binding.attribute === 'textContent') {
        (binding.element as HTMLElement).textContent = String(value ?? '');
      } else {
        (binding.element as HTMLElement).setAttribute(binding.attribute, String(value ?? ''));
      }
    }
  });
}

export function resume(root?: Element): void {
  const state = loadState();
  if (!state) {
    console.warn('No Sona state found. Skipping resumption.');
    return;
  }
  
  for (const id of Object.keys(state.signals)) {
    resumeSignal(id);
  }
  
  attachEventHandlers(root);
  resumeBindings();
}

export function hydrate(root?: Element): void {
  resume(root);
}

export { batch, effect };
