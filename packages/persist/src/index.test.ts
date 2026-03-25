import { describe, it, expect, beforeEach, vi } from 'vitest';
import { createPersistedSignal, clearPersistedData, getPersistedData, setPersistedData, createSessionSignal, createLocalSignal } from './index.js';

describe('createPersistedSignal', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  it('should create a signal with initial value', () => {
    const [get, set] = createPersistedSignal('test', { key: 'test1', storage: 'memory' });
    expect(get()).toBe('test');
    set('updated');
    expect(get()).toBe('updated');
  });

  it('should load initial value from storage', () => {
    localStorage.setItem('test2', JSON.stringify('stored'));
    const [get] = createPersistedSignal('initial', { key: 'test2', storage: 'localStorage' });
    expect(get()).toBe('stored');
  });

  it('should persist value to storage when set', () => {
    const [get, set] = createPersistedSignal('initial', { key: 'test3', storage: 'localStorage' });
    set('changed');
    expect(localStorage.getItem('test3')).toBe(JSON.stringify('changed'));
  });

  it('should use custom deserialize when loading from storage', () => {
    localStorage.setItem('test4', JSON.stringify({ count: 5 }));
    const [get] = createPersistedSignal({ count: 0 }, { 
      key: 'test4', 
      storage: 'localStorage',
      deserialize: (v) => ({ ...JSON.parse(v), loaded: true })
    });
    expect(get()).toEqual({ count: 5, loaded: true });
  });

  it('should handle errors gracefully with onError callback', () => {
    const errorHandler = vi.fn();
    const [get, set] = createPersistedSignal('test', { 
      key: 'test5', 
      storage: 'memory',
      onError: errorHandler
    });
    set('updated');
    expect(errorHandler).not.toHaveBeenCalled();
  });

  it('should fallback to memory storage when adapter not available', () => {
    const [get, set] = createPersistedSignal('test', { key: 'test7', storage: 'indexedDB' as any });
    set('updated');
    expect(get()).toBe('updated');
  });
});

describe('clearPersistedData', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('should clear data and metadata for a key', () => {
    localStorage.setItem('test11', JSON.stringify('value'));
    localStorage.setItem('test11__meta', JSON.stringify({ version: 1 }));
    clearPersistedData('test11', 'localStorage');
    expect(localStorage.getItem('test11')).toBe(null);
    expect(localStorage.getItem('test11__meta')).toBe(null);
  });
});

describe('getPersistedData', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('should return deserialized data for a key', () => {
    localStorage.setItem('test12', JSON.stringify({ count: 42 }));
    const data = getPersistedData<{ count: number }>('test12', { storage: 'localStorage' });
    expect(data).toEqual({ count: 42 });
  });

  it('should return null for non-existent key', () => {
    const data = getPersistedData('nonexistent', { storage: 'localStorage' });
    expect(data).toBe(null);
  });

  it('should use custom deserialize function', () => {
    localStorage.setItem('test13', 'custom:data');
    const data = getPersistedData('test13', { 
      storage: 'localStorage',
      deserialize: (v) => v.replace('custom:', '')
    });
    expect(data).toBe('data');
  });
});

describe('setPersistedData', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('should persist data with default serialization', () => {
    setPersistedData('test14', { count: 10 }, { storage: 'localStorage' });
    expect(localStorage.getItem('test14')).toBe(JSON.stringify({ count: 10 }));
  });

  it('should persist data with custom serialization', () => {
    setPersistedData('test15', { count: 10 }, { 
      storage: 'localStorage',
      serialize: (v) => `custom:${JSON.stringify(v)}`
    });
    expect(localStorage.getItem('test15')).toBe('custom:{"count":10}');
  });

  it('should store version metadata when provided', () => {
    setPersistedData('test16', 'value', { storage: 'localStorage', version: 2 });
    const meta = JSON.parse(localStorage.getItem('test16__meta')!);
    expect(meta.version).toBe(2);
  });
});

describe('createSessionSignal', () => {
  beforeEach(() => {
    sessionStorage.clear();
  });

  it('should create a signal that persists to sessionStorage', () => {
    const [get, set] = createSessionSignal('initial', 'session-test');
    expect(get()).toBe('initial');
    set('session-updated');
    expect(sessionStorage.getItem('session-test')).toBe(JSON.stringify('session-updated'));
    expect(get()).toBe('session-updated');
  });
});

describe('createLocalSignal', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('should create a signal that persists to localStorage', () => {
    const [get, set] = createLocalSignal('initial', 'local-test');
    expect(get()).toBe('initial');
    set('local-updated');
    expect(localStorage.getItem('local-test')).toBe(JSON.stringify('local-updated'));
    expect(get()).toBe('local-updated');
  });
});