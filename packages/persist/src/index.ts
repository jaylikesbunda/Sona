import { createSignal, effect, type Signal, type SignalGetter, type SignalSetter } from '@sona/core';

export type StorageType = 'localStorage' | 'sessionStorage' | 'memory' | 'indexedDB';

export interface PersistOptions<T> {
  key: string;
  storage?: StorageType;
  serialize?: (value: T) => string;
  deserialize?: (value: string) => T;
  syncAcrossTabs?: boolean;
  version?: number;
  migrate?: (oldVersion: number, data: unknown) => T;
  throttle?: number;
  onError?: (error: Error) => void;
}

interface StorageAdapter {
  get: (key: string) => string | null;
  set: (key: string, value: string) => void;
  remove: (key: string) => void;
}

const memoryStorage = new Map<string, string>();

const storageAdapters: Record<StorageType, StorageAdapter | null> = {
  localStorage: typeof window !== 'undefined' ? {
    get: (key) => localStorage.getItem(key),
    set: (key, value) => localStorage.setItem(key, value),
    remove: (key) => localStorage.removeItem(key),
  } : null,
  sessionStorage: typeof window !== 'undefined' ? {
    get: (key) => sessionStorage.getItem(key),
    set: (key, value) => sessionStorage.setItem(key, value),
    remove: (key) => sessionStorage.removeItem(key),
  } : null,
  memory: {
    get: (key) => memoryStorage.get(key) ?? null,
    set: (key, value) => memoryStorage.set(key, value),
    remove: (key) => memoryStorage.delete(key),
  },
  indexedDB: null,
};

function getDefaultSerializer<T>(): (value: T) => string {
  return (value) => JSON.stringify(value);
}

function getDefaultDeserializer<T>(): (value: string) => T {
  return (value) => JSON.parse(value);
}

export function createPersistedSignal<T>(
  initialValue: T,
  options: PersistOptions<T>
): [SignalGetter<T>, SignalSetter<T>] {
  const {
    key,
    storage = 'localStorage',
    serialize = getDefaultSerializer(),
    deserialize = getDefaultDeserializer(),
    syncAcrossTabs = false,
    version = 1,
    migrate,
    throttle = 0,
    onError,
  } = options;

  const adapter = storageAdapters[storage];
  if (!adapter) {
    console.warn(`[Sona Persist] Storage "${storage}" not available, falling back to memory`);
  }
  const activeAdapter = adapter ?? storageAdapters.memory!;

  const metaKey = `${key}__meta`;
  
  let storedValue: T = initialValue;
  let hasStoredValue = false;

  try {
    const raw = activeAdapter.get(key);
    if (raw !== null) {
      const meta = activeAdapter.get(metaKey);
      let data = deserialize(raw);
      
      if (meta) {
        const { version: storedVersion } = JSON.parse(meta);
        if (storedVersion !== version && migrate) {
          data = migrate(storedVersion, data);
        }
      }
      
      storedValue = data;
      hasStoredValue = true;
    }
  } catch (err) {
    onError?.(err instanceof Error ? err : new Error(String(err)));
  }

  const [getter, setter] = createSignal<T>(storedValue);
  
  let lastSave = 0;
  let pendingSave: ReturnType<typeof setTimeout> | null = null;
  
  const saveToStorage = (value: T): void => {
    const now = Date.now();
    const timeSinceLastSave = now - lastSave;
    
    const doSave = () => {
      try {
        activeAdapter.set(key, serialize(value));
        activeAdapter.set(metaKey, JSON.stringify({ version, updatedAt: now }));
        lastSave = now;
      } catch (err) {
        onError?.(err instanceof Error ? err : new Error(String(err)));
      }
    };

    if (throttle > 0 && timeSinceLastSave < throttle) {
      if (pendingSave) clearTimeout(pendingSave);
      pendingSave = setTimeout(doSave, throttle - timeSinceLastSave);
    } else {
      doSave();
    }
  };

  const persistedSetter: SignalSetter<T> = (value: T | ((prev: T) => T)) => {
    setter(value as T);
    const newValue = getter();
    saveToStorage(newValue);
  };

  if (syncAcrossTabs && typeof window !== 'undefined' && storage === 'localStorage') {
    const handleStorage = (e: StorageEvent) => {
      if (e.key === key && e.newValue !== null) {
        try {
          const newValue = deserialize(e.newValue);
          setter(newValue);
        } catch (err) {
          onError?.(err instanceof Error ? err : new Error(String(err)));
        }
      }
    };
    
    window.addEventListener('storage', handleStorage);
  }

  return [getter, persistedSetter];
}

export interface PersistedSignalOptions<T> extends PersistOptions<T> {
  label?: string;
}

export interface PersistedSignal<T> extends Signal<T> {
  clear: () => void;
  reset: () => void;
}

export function createPersistedSignalWithControls<T>(
  initialValue: T,
  options: PersistedSignalOptions<T>
): PersistedSignal<T> {
  const { key, storage = 'localStorage' } = options;
  
  const [getter, setter] = createPersistedSignal(initialValue, options);
  const adapter = storageAdapters[storage] ?? storageAdapters.memory!;
  
  const signal = [getter, setter] as unknown as PersistedSignal<T>;
  
  signal.clear = () => {
    adapter.remove(key);
    adapter.remove(`${key}__meta`);
  };
  
  signal.reset = () => {
    setter(initialValue as T);
  };
  
  return signal;
}

export function clearPersistedData(key: string, storage: StorageType = 'localStorage'): void {
  const adapter = storageAdapters[storage];
  if (adapter) {
    adapter.remove(key);
    adapter.remove(`${key}__meta`);
  }
}

export function getPersistedData<T>(
  key: string,
  options?: {
    storage?: StorageType;
    deserialize?: (value: string) => T;
  }
): T | null {
  const { storage = 'localStorage', deserialize = JSON.parse } = options ?? {};
  const adapter = storageAdapters[storage];
  
  if (!adapter) return null;
  
  try {
    const raw = adapter.get(key);
    return raw ? deserialize(raw) : null;
  } catch {
    return null;
  }
}

export function setPersistedData<T>(
  key: string,
  value: T,
  options?: {
    storage?: StorageType;
    serialize?: (value: T) => string;
    version?: number;
  }
): void {
  const { storage = 'localStorage', serialize = JSON.stringify, version } = options ?? {};
  const adapter = storageAdapters[storage];
  
  if (!adapter) return;
  
  try {
    adapter.set(key, serialize(value));
    if (version !== undefined) {
      adapter.set(`${key}__meta`, JSON.stringify({ version, updatedAt: Date.now() }));
    }
  } catch (err) {
    console.error('[Sona Persist] Failed to save:', err);
  }
}

export function createSessionSignal<T>(
  initialValue: T,
  key: string
): [SignalGetter<T>, SignalSetter<T>] {
  return createPersistedSignal(initialValue, { key, storage: 'sessionStorage' });
}

export function createLocalSignal<T>(
  initialValue: T,
  key: string
): [SignalGetter<T>, SignalSetter<T>] {
  return createPersistedSignal(initialValue, { key, storage: 'localStorage' });
}

export interface StoreOptions {
  storage?: StorageType;
  syncAcrossTabs?: boolean;
  version?: number;
}

export function createStore<T extends Record<string, unknown>>(
  initial: T,
  options: StoreOptions = {}
): {
  state: T;
  get<K extends keyof T>(key: K): T[K];
  set<K extends keyof T>(key: K, value: T[K]): void;
  update<K extends keyof T>(key: K, updater: (prev: T[K]) => T[K]): void;
  clear: () => void;
} {
  const { storage = 'memory', syncAcrossTabs = false, version = 1 } = options;
  const storeKey = `sona-store-${Date.now()}`;
  
  type AnySignal = [() => unknown, (v: unknown) => void];
  const signals = new Map<string, AnySignal>();
  
  for (const key of Object.keys(initial)) {
    const initialValue = initial[key as keyof T];
    const [getter, setter] = createPersistedSignal(initialValue, {
      key: `${storeKey}-${String(key)}`,
      storage,
      syncAcrossTabs,
      version,
    });
    signals.set(key, [
      getter as () => unknown,
      setter as (v: unknown) => void
    ]);
  }
  
  const state = new Proxy(initial, {
    get(_, prop) {
      const signal = signals.get(String(prop));
      return signal ? signal[0]() : undefined;
    },
    set(_, prop, value) {
      const signal = signals.get(String(prop));
      if (signal) {
        signal[1](value);
        return true;
      }
      return false;
    },
  }) as T;
  
  return {
    state,
    get: <K extends keyof T>(key: K): T[K] => 
      signals.get(String(key))![0]() as T[K],
    set: <K extends keyof T>(key: K, value: T[K]): void => 
      signals.get(String(key))![1](value),
    update: <K extends keyof T>(key: K, updater: (prev: T[K]) => T[K]): void => {
      const signal = signals.get(String(key))!;
      signal[1](updater(signal[0]() as T[K]));
    },
    clear: () => {
      for (const key of signals.keys()) {
        clearPersistedData(`${storeKey}-${String(key)}`, storage);
      }
    },
  };
}
