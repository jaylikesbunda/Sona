import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createAsyncSignal, createResource, suspend } from './async.js';

describe('createAsyncSignal', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('should create an async signal with initial value', () => {
    const fetcher = vi.fn().mockResolvedValue('data');
    const signal = createAsyncSignal(fetcher, { initialValue: 'initial' });
    
    expect(signal.data()).toBe('initial');
    expect(signal.loading()).toBe(false);
    expect(signal.error()).toBe(null);
  });

  it('should fetch data when accessed', async () => {
    const fetcher = vi.fn().mockResolvedValue('fetched data');
    const signal = createAsyncSignal(fetcher);
    
    signal();
    
    expect(signal.loading()).toBe(true);
    
    await vi.runAllTimersAsync();
    
    expect(signal.data()).toBe('fetched data');
    expect(signal.loading()).toBe(false);
  });

  it('should handle errors', async () => {
    const error = new Error('fetch failed');
    const fetcher = vi.fn().mockRejectedValue(error);
    const onError = vi.fn();
    
    const signal = createAsyncSignal(fetcher, { onError });
    
    signal();
    await vi.runAllTimersAsync();
    
    expect(signal.error()).toBe(error);
    expect(onError).toHaveBeenCalledWith(error);
  });

  it('should support dedupe', async () => {
    const fetcher = vi.fn().mockResolvedValue('data');
    const signal = createAsyncSignal(fetcher, { dedupe: 100 });
    
    signal();
    await vi.runAllTimersAsync();
    
    signal();
    await vi.runAllTimersAsync();
    
    expect(fetcher).toHaveBeenCalledTimes(1);
    
    vi.advanceTimersByTime(101);
    signal();
    await vi.runAllTimersAsync();
    
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it('should support retry', async () => {
    const fetcher = vi.fn()
      .mockRejectedValueOnce(new Error('fail'))
      .mockRejectedValueOnce(new Error('fail'))
      .mockResolvedValue('success');
    
    const signal = createAsyncSignal(fetcher, { retry: 2, retryDelay: 10 });
    
    signal();
    await vi.runAllTimersAsync();
    
    expect(fetcher).toHaveBeenCalledTimes(3);
    expect(signal.data()).toBe('success');
  });

  it('should support refetch', async () => {
    const fetcher = vi.fn()
      .mockResolvedValueOnce('data1')
      .mockResolvedValueOnce('data2');
    
    const signal = createAsyncSignal(fetcher);
    
    signal();
    await vi.runAllTimersAsync();
    
    expect(signal.data()).toBe('data1');
    
    signal.refetch();
    await vi.runAllTimersAsync();
    
    expect(signal.data()).toBe('data2');
  });

  it('should support mutate for optimistic updates', async () => {
    const fetcher = vi.fn().mockResolvedValue('server data');
    const signal = createAsyncSignal(fetcher, { initialValue: 'initial' });
    
    signal.mutate(prev => prev + ' + local');
    
    expect(signal.data()).toBe('initial + local');
  });

  it('should call onSuccess callback', async () => {
    const onSuccess = vi.fn();
    const fetcher = vi.fn().mockResolvedValue('data');
    const signal = createAsyncSignal(fetcher, { onSuccess });
    
    signal();
    await vi.runAllTimersAsync();
    
    expect(onSuccess).toHaveBeenCalledWith('data');
  });

  it('should call onSettled callback', async () => {
    const onSettled = vi.fn();
    const fetcher = vi.fn().mockResolvedValue('data');
    const signal = createAsyncSignal(fetcher, { onSettled });
    
    signal();
    await vi.runAllTimersAsync();
    
    expect(onSettled).toHaveBeenCalled();
  });
});

describe('createResource', () => {
  it('should be an alias for createAsyncSignal', () => {
    const fetcher = vi.fn().mockResolvedValue('data');
    const resource = createResource(fetcher, { initialValue: 'initial' });
    
    expect(resource.data).toBeDefined();
    expect(resource.loading).toBeDefined();
    expect(resource.error).toBeDefined();
  });
});

describe('suspend', () => {
  it('should return data when not loading', () => {
    const fetcher = vi.fn().mockResolvedValue('data');
    const signal = createAsyncSignal(fetcher, { initialValue: 'initial' });
    
    const result = suspend(signal);
    expect(result).toBe('initial');
  });

  it('should throw promise when loading', async () => {
    const fetcher = vi.fn().mockResolvedValue('data');
    const signal = createAsyncSignal(fetcher);
    
    signal();
    
    expect(() => suspend(signal)).toThrow(Promise);
  });
});
