import type { EffectFn } from './context.js';
import { track, trigger, getActiveEffect, setActiveEffect } from './context.js';

export interface SignalGetter<T> {
  (): T;
}

export interface SignalSetter<T> {
  (value: T): void;
  (updater: (prev: T) => T): void;
}

export type Signal<T> = [SignalGetter<T>, SignalSetter<T>];

interface SignalNode<T> {
  _value: T;
  _subscribers: Set<EffectFn>;
}

export function createSignal<T>(initialValue: T): Signal<T> {
  const node: SignalNode<T> = {
    _value: initialValue,
    _subscribers: new Set(),
  };

  const getter: SignalGetter<T> = () => {
    track(node._subscribers);
    return node._value;
  };

  const setter: SignalSetter<T> = (value: T | ((prev: T) => T)) => {
    const newValue = typeof value === 'function'
      ? (value as (prev: T) => T)(node._value)
      : value;
    
    if (Object.is(newValue, node._value)) return;
    
    node._value = newValue;
    trigger(node._subscribers);
  };

  return [getter, setter];
}

export function untrack<T>(fn: () => T): T {
  const prevEffect = getActiveEffect();
  setActiveEffect(null);
  try {
    return fn();
  } finally {
    setActiveEffect(prevEffect);
  }
}
