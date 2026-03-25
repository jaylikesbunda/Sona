import { serializeState, type ResumableState, type SSRContext, createSSRContext, withSSRContext, nextId, trackHandler } from './index.js';

export interface StreamOptions {
  bootstrap?: string;
  onShellReady?: () => void;
  onAllReady?: () => void;
  onError?: (error: Error) => void;
}

export class SSRStream {
  private ctx: SSRContext;
  private buffer: string[] = [];
  private pending: Promise<void>[] = [];
  private state: ResumableState = { signals: {}, handlers: {} };
  private options: StreamOptions;
  
  constructor(options: StreamOptions = {}) {
    this.ctx = createSSRContext();
    this.options = options;
  }
  
  push(chunk: string): void {
    this.buffer.push(chunk);
  }
  
  async pushAsync(promise: Promise<string>): Promise<void> {
    const placeholder = `<!--ASYNC:${this.pending.length}-->`;
    this.buffer.push(placeholder);
    
    const p = promise.then((content) => {
      const idx = this.buffer.indexOf(placeholder);
      if (idx !== -1) {
        this.buffer[idx] = content;
      }
    });
    
    this.pending.push(p);
  }
  
  getContext(): SSRContext {
    return this.ctx;
  }
  
  async flush(): Promise<string> {
    await Promise.all(this.pending);
    
    this.state = {
      signals: Object.fromEntries(this.ctx.signals),
      handlers: Object.fromEntries(this.ctx.handlers),
    };
    
    return this.buffer.join('');
  }
  
  getState(): ResumableState {
    return this.state;
  }
}

export function createSSRStream(options?: StreamOptions): SSRStream {
  return new SSRStream(options);
}

export async function renderToStream(
  fn: (stream: SSRStream) => Promise<void> | void,
  options: StreamOptions = {}
): Promise<{ html: string; state: ResumableState }> {
  const stream = createSSRStream(options);
  
  await withSSRContext(stream.getContext(), async () => {
    await fn(stream);
  });
  
  const html = await stream.flush();
  const state = stream.getState();
  
  return { html, state };
}

export function createAsyncChunk<T>(
  stream: SSRStream,
  promise: Promise<T>,
  render: (data: T) => string
): string {
  const id = nextId();
  
  stream.pushAsync(promise.then(render));
  
  return `<template id="chunk-${id}"></template>`;
}

export function serializeEventHandler(stream: SSRStream, handler: (...args: unknown[]) => unknown): string {
  const handlerId = nextId();
  const fnStr = handler.toString();
  trackHandler(handlerId, fnStr);
  return `data-handler="${handlerId}"`;
}

export function wrapWithBoostrap(html: string, bootstrapScript: string, state: ResumableState): string {
  const stateJson = serializeState(state);
  const stateScript = `<script type="application/json" id="__UNTITLED_STATE__">${stateJson}</script>`;
  const loaderScript = `<script type="module">${bootstrapScript}</script>`;
  
  return html + stateScript + loaderScript;
}
