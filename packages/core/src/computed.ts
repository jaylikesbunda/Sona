import { track, trigger, getActiveEffect, setActiveEffect, runEffect } from './context.js';
import type { EffectFn } from './context.js';
import type { SignalGetter } from './signal.js';

export interface Computed<T> extends SignalGetter<T> {}

interface ComputedNode<T> {
  _value: T | undefined;
  _dirty: boolean;
  _subscribers: Set<() => void>;
  _deps: Set<Set<EffectFn>>;
  _compute: () => T;
}

export function computed<T>(compute: () => T): Computed<T> {
  const node: ComputedNode<T> = {
    _value: undefined,
    _dirty: true,
    _subscribers: new Set(),
    _deps: new Set(),
    _compute: compute,
  };

  const getter = (): T => {
    if (node._dirty) {
      recompute(node);
    }
    track(node._subscribers);
    return node._value as T;
  };

  return getter;
}

function recompute<T>(node: ComputedNode<T>): void {
  const prevEffect = getActiveEffect();
  const trackingEffect: EffectFn = () => {
    node._dirty = true;
    trigger(node._subscribers);
  };
  
  trackingEffect._deps = node._deps;
  setActiveEffect(trackingEffect);
  
  node._deps.forEach((dep) => dep.delete(trackingEffect));
  node._deps.clear();
  
  try {
    node._value = node._compute();
    node._dirty = false;
  } finally {
    setActiveEffect(prevEffect);
  }
}
