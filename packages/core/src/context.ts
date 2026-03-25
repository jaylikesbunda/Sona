let activeEffect: EffectFn | null = null;
let activeScope: Set<EffectFn> | null = null;
let batchDepth = 0;
let pendingEffects: Set<EffectFn> | null = null;

export interface EffectFn {
  (): void;
  _deps?: Set<Set<EffectFn>>;
  _cleanup?: () => void;
}

export function getActiveEffect(): EffectFn | null {
  return activeEffect;
}

export function setActiveEffect(effect: EffectFn | null): void {
  activeEffect = effect;
}

export function getActiveScope(): Set<EffectFn> | null {
  return activeScope;
}

export function setActiveScope(scope: Set<EffectFn> | null): void {
  activeScope = scope;
}

export function track(subscribers: Set<EffectFn>): void {
  if (activeEffect) {
    subscribers.add(activeEffect);
    if (!activeEffect._deps) {
      activeEffect._deps = new Set();
    }
    activeEffect._deps.add(subscribers);
  }
}

export function trigger(subscribers: Set<EffectFn>): void {
  if (batchDepth > 0) {
    if (!pendingEffects) {
      pendingEffects = new Set();
    }
    subscribers.forEach((effect) => pendingEffects!.add(effect));
    return;
  }
  
  const toRun = [...subscribers];
  toRun.forEach((effect) => runEffect(effect));
}

export function startBatch(): void {
  batchDepth++;
}

export function endBatch(): void {
  batchDepth--;
  if (batchDepth === 0 && pendingEffects) {
    const effects = [...pendingEffects];
    pendingEffects = null;
    effects.forEach((effect) => runEffect(effect));
  }
}

export function cleanupEffect(effect: EffectFn): void {
  if (effect._cleanup) {
    effect._cleanup();
    effect._cleanup = undefined;
  }
  if (effect._deps) {
    effect._deps.forEach((dep) => dep.delete(effect));
    effect._deps.clear();
  }
}

export function runEffect(effect: EffectFn): void {
  cleanupEffect(effect);
  const prevEffect = activeEffect;
  activeEffect = effect;
  
  try {
    effect();
  } finally {
    activeEffect = prevEffect;
  }
}
