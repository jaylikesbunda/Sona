import { describe, it, expect } from 'vitest';
import { createSignal, effect, computed, batch, untrack } from '../src/index.js';

describe('signal', () => {
  it('should read and write values', () => {
    const [count, setCount] = createSignal(0);
    expect(count()).toBe(0);
    setCount(5);
    expect(count()).toBe(5);
  });

  it('should not trigger on same value', () => {
    const [count, setCount] = createSignal(0);
    let runs = 0;
    effect(() => {
      count();
      runs++;
    });
    expect(runs).toBe(1);
    setCount(0);
    expect(runs).toBe(1);
  });

  it('should accept updater function', () => {
    const [count, setCount] = createSignal(5);
    setCount((prev) => prev + 1);
    expect(count()).toBe(6);
  });
});

describe('effect', () => {
  it('should run on creation', () => {
    let runs = 0;
    effect(() => { runs++; });
    expect(runs).toBe(1);
  });

  it('should re-run when signal changes', () => {
    const [count, setCount] = createSignal(0);
    let doubled = 0;
    effect(() => {
      doubled = count() * 2;
    });
    expect(doubled).toBe(0);
    setCount(5);
    expect(doubled).toBe(10);
  });

  it('should handle cleanup', () => {
    const [count, setCount] = createSignal(0);
    let cleanups = 0;
    const dispose = effect((onCleanup) => {
      count();
      onCleanup(() => { cleanups++; });
    });
    expect(cleanups).toBe(0);
    setCount(1);
    expect(cleanups).toBe(1);
    dispose();
    expect(cleanups).toBe(2);
  });

  it('should handle returned cleanup function', () => {
    let cleanups = 0;
    const dispose = effect(() => () => { cleanups++; });
    expect(cleanups).toBe(0);
    dispose();
    expect(cleanups).toBe(1);
  });
});

describe('computed', () => {
  it('should compute derived value', () => {
    const [count] = createSignal(5);
    const doubled = computed(() => count() * 2);
    expect(doubled()).toBe(10);
  });

  it('should be lazy', () => {
    let computations = 0;
    const [count] = createSignal(5);
    const doubled = computed(() => {
      computations++;
      return count() * 2;
    });
    expect(computations).toBe(0);
    doubled();
    expect(computations).toBe(1);
    doubled();
    expect(computations).toBe(1);
  });
});

describe('batch', () => {
  it('should batch multiple updates', () => {
    const [a, setA] = createSignal(1);
    const [b, setB] = createSignal(2);
    let runs = 0;
    effect(() => {
      a();
      b();
      runs++;
    });
    expect(runs).toBe(1);
    batch(() => {
      setA(10);
      setB(20);
    });
    expect(runs).toBe(2);
  });
});

describe('untrack', () => {
  it('should not track in untrack', () => {
    const [count, setCount] = createSignal(0);
    let runs = 0;
    effect(() => {
      untrack(() => count());
      runs++;
    });
    expect(runs).toBe(1);
    setCount(5);
    expect(runs).toBe(1);
  });
});
