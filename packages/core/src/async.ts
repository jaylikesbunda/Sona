import { createSignal, effect, type SignalGetter, type SignalSetter } from './index.js';

export interface AsyncState<T> {
  (): T | undefined;
  loading: () => boolean;
  error: () => Error | null;
  data: () => T | undefined;
  mutate: (updater: (prev: T | undefined) => T) => void;
  refetch: () => void;
}

export interface AsyncSignalOptions<T> {
  initialValue?: T;
  dedupe?: number;
  retry?: number;
  retryDelay?: number;
  onSuccess?: (data: T) => void;
  onError?: (error: Error) => void;
  onSettled?: () => void;
  staleWhileRevalidate?: boolean;
  enabled?: () => boolean;
}

interface FetchState<T> {
  data: T | undefined;
  loading: boolean;
  error: Error | null;
  lastFetch: number;
  version: number;
}

export function createAsyncSignal<T>(
  fetcher: () => Promise<T>,
  options: AsyncSignalOptions<T> = {}
): AsyncState<T> {
  const {
    initialValue,
    dedupe = 0,
    retry = 0,
    retryDelay = 1000,
    onSuccess,
    onError,
    onSettled,
    staleWhileRevalidate = false,
    enabled,
  } = options;

  const [state, setState] = createSignal<FetchState<T>>({
    data: initialValue,
    loading: false,
    error: null,
    lastFetch: 0,
    version: 0,
  });

  let currentVersion = 0;
  let pendingFetch: Promise<T> | null = null;

  const fetchData = async (attempt: number = 0): Promise<void> => {
    const version = ++currentVersion;
    
    if (dedupe > 0) {
      const now = Date.now();
      const lastFetch = state().lastFetch;
      if (now - lastFetch < dedupe && state().data !== undefined) {
        return;
      }
    }

    if (!staleWhileRevalidate) {
      setState(s => ({ ...s, loading: true, error: null }));
    }

    try {
      if (pendingFetch) {
        const result = await pendingFetch;
        if (version === currentVersion) {
          setState(s => ({ 
            ...s, 
            data: result, 
            loading: false, 
            error: null,
            lastFetch: Date.now(),
            version 
          }));
          onSuccess?.(result);
          onSettled?.();
        }
        return;
      }

      pendingFetch = fetcher();
      const result = await pendingFetch;
      pendingFetch = null;

      if (version === currentVersion) {
        setState(s => ({ 
          ...s, 
          data: result, 
          loading: false, 
          error: null,
          lastFetch: Date.now(),
          version 
        }));
        onSuccess?.(result);
        onSettled?.();
      }
    } catch (err) {
      pendingFetch = null;
      const error = err instanceof Error ? err : new Error(String(err));

      if (attempt < retry) {
        setTimeout(() => fetchData(attempt + 1), retryDelay * (attempt + 1));
        return;
      }

      if (version === currentVersion) {
        setState(s => ({ ...s, loading: false, error }));
        onError?.(error);
        onSettled?.();
      }
    }
  };

  const getter = (): T | undefined => {
    if (enabled && !enabled()) {
      return state().data;
    }

    const currentState = state();
    if (!currentState.loading && currentState.error === null) {
      fetchData();
    }
    
    return currentState.data;
  };

  const asyncState: AsyncState<T> = Object.assign(getter, {
    loading: () => state().loading,
    error: () => state().error,
    data: () => state().data,
    mutate: (updater: (prev: T | undefined) => T) => {
      setState(s => ({ ...s, data: updater(s.data) }));
    },
    refetch: () => {
      currentVersion++;
      fetchData();
    },
  });

  return asyncState;
}

export interface Resource<T> extends AsyncState<T> {}

export function createResource<T>(
  fetcher: () => Promise<T>,
  options?: AsyncSignalOptions<T>
): Resource<T> {
  return createAsyncSignal(fetcher, options);
}

export interface AsyncSignal<T> extends AsyncState<T> {}

export interface SuspenseProps {
  fallback: () => Node;
  children: () => Node;
}

const suspenseContext: { 
  resources: Set<AsyncState<unknown>>;
  onResolve: (() => void) | null;
} = {
  resources: new Set(),
  onResolve: null,
};

export function suspend<T>(resource: AsyncState<T>): T {
  if (!resource.loading() && resource.data() !== undefined) {
    return resource.data() as T;
  }
  
  const value = resource();
  
  if (resource.loading()) {
    suspenseContext.resources.add(resource as AsyncState<unknown>);
    throw new Promise(resolve => {
      effect(() => {
        if (!resource.loading()) {
          suspenseContext.resources.delete(resource as AsyncState<unknown>);
          resolve(undefined);
        }
      });
    });
  }
  
  if (resource.error()) {
    throw resource.error();
  }
  
  return value as T;
}

export function whenReady<T>(resource: AsyncSignal<T>, fn: (data: T) => Node): Node {
  const data = resource();
  
  if (resource.loading()) {
    return document.createTextNode('');
  }
  
  if (resource.error()) {
    throw resource.error();
  }
  
  return fn(data as T);
}
