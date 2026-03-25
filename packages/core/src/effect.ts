import type { EffectFn } from './context.js';
import { setActiveEffect, cleanupEffect, runEffect, getActiveScope, setActiveScope, startBatch, endBatch } from './context.js';

export interface EffectOptions {
  lazy?: boolean;
}

export function effect(
  fn: (onCleanup: (cb: () => void) => void) => void | (() => void),
  options?: EffectOptions
): () => void {
  let cleanup: (() => void) | undefined;
  let scope: Set<EffectFn> | null = null;
  
  const effectFn: EffectFn = () => {
    cleanupEffect(effectFn);
    
    const prevScope = getActiveScope();
    scope = new Set();
    setActiveScope(scope);
    
    cleanup = undefined;
    
    const onCleanup = (cb: () => void) => {
      cleanup = cb;
    };
    
    const maybeCleanup = fn(onCleanup);
    if (maybeCleanup && typeof maybeCleanup === 'function') {
      cleanup = maybeCleanup;
    }
    
    effectFn._cleanup = cleanup;
    setActiveScope(prevScope);
  };
  
  if (!options?.lazy) {
    runEffect(effectFn);
  }
  
  return () => {
    cleanupEffect(effectFn);
    if (scope) {
      scope.forEach((child) => cleanupEffect(child));
    }
  };
}

export function batch<T>(fn: () => T): T {
  startBatch();
  try {
    return fn();
  } finally {
    endBatch();
  }
}
