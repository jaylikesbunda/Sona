import { createSignal, type Signal, type SignalGetter, type SignalSetter } from '@sona/core';

import type { ResumableState } from './resume.js';

export interface SSRContext {
  signals: Map<string, unknown>;
  handlers: Map<string, string>;
  nextId: number;
}

let currentContext: SSRContext | null = null;

export function getSSRContext(): SSRContext | null {
  return currentContext;
}

export function createSSRContext(): SSRContext {
  return {
    signals: new Map(),
    handlers: new Map(),
    nextId: 0,
  };
}

export function withSSRContext<T>(ctx: SSRContext, fn: () => T): T {
  const prev = currentContext;
  currentContext = ctx;
  try {
    return fn();
  } finally {
    currentContext = prev;
  }
}

export function trackSignal(id: string, value: unknown): void {
  if (currentContext) {
    currentContext.signals.set(id, value);
  }
}

export function trackHandler(id: string, fn: string): void {
  if (currentContext) {
    currentContext.handlers.set(id, fn);
  }
}

export function nextId(): string {
  if (currentContext) {
    return `s${currentContext.nextId++}`;
  }
  return `s${Math.random().toString(36).slice(2)}`;
}

export interface ResumableSignal<T> extends Signal<T> {
  _id: string;
  _isResumable: true;
}

export function createResumableSignal<T>(initialValue: T, id?: string): ResumableSignal<T> {
  const signalId = id ?? nextId();
  trackSignal(signalId, initialValue);
  
  const [get, set] = createSignal(initialValue);
  
  const resumableGet = (() => {
    trackSignal(signalId, get());
    return get();
  }) as SignalGetter<T>;
  
  const resumableSet: SignalSetter<T> = (value: T | ((prev: T) => T)) => {
    const newValue = typeof value === 'function' 
      ? (value as (prev: T) => T)(get()) 
      : value;
    trackSignal(signalId, newValue);
    set(newValue);
  };
  
  const signal = [resumableGet, resumableSet] as unknown as ResumableSignal<T>;
  signal._id = signalId;
  signal._isResumable = true;
  
  return signal;
}

export interface RenderResult {
  html: string;
  state: ResumableState;
}

export function serializeState(state: ResumableState): string {
  return JSON.stringify(state);
}

export function deserializeState(json: string): ResumableState {
  return JSON.parse(json);
}

export function renderToString(fn: () => string): RenderResult {
  const ctx = createSSRContext();
  const html = withSSRContext(ctx, fn);
  
  const state: ResumableState = {
    signals: Object.fromEntries(ctx.signals),
    handlers: Object.fromEntries(ctx.handlers),
  };
  
  return { html, state };
}

export function injectState(html: string, state: ResumableState): string {
  const stateScript = `<script type="application/json" id="__SONA_STATE__">${serializeState(state)}</script>`;
  
  if (html.includes('</body>')) {
    return html.replace('</body>', `${stateScript}</body>`);
  }
  return html + stateScript;
}

export function escapeHtml(str: string): string {
  const escapeMap: Record<string, string> = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  };
  return str.replace(/[&<>"']/g, (char) => escapeMap[char] ?? char);
}

export function renderAttr(name: string, value: unknown): string {
  if (value === null || value === undefined || value === false) {
    return '';
  }
  if (value === true) {
    return ` ${escapeHtml(name)}`;
  }
  return ` ${escapeHtml(name)}="${escapeHtml(String(value))}"`;
}

export interface ElementOptions {
  id?: string;
  class?: string;
  style?: string | Record<string, string>;
  [key: string]: unknown;
}

export function h(
  tag: string,
  props?: ElementOptions | null,
  ...children: (string | undefined | null)[]
): string {
  let attrs = '';
  
  if (props) {
    for (const [key, value] of Object.entries(props)) {
      if (key === 'children') continue;
      
      if (key === 'className') {
        attrs += renderAttr('class', value);
      } else if (key === 'htmlFor') {
        attrs += renderAttr('for', value);
      } else if (typeof value === 'function') {
        const handlerId = nextId();
        const fnStr = value.toString();
        trackHandler(handlerId, fnStr);
        attrs += ` data-handler="${handlerId}"`;
      } else {
        attrs += renderAttr(key, value);
      }
    }
  }
  
  const voidElements = new Set([
    'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input',
    'link', 'meta', 'param', 'source', 'track', 'wbr'
  ]);
  
  if (voidElements.has(tag)) {
    return `<${tag}${attrs}>`;
  }
  
  const content = children.filter(Boolean).join('');
  return `<${tag}${attrs}>${content}</${tag}>`;
}

export { SSRStream, createSSRStream, renderToStream, createAsyncChunk, serializeEventHandler, wrapWithBoostrap, type StreamOptions } from './stream.js';
export { 
  resume, 
  hydrate, 
  resumeSignal, 
  resumeHandler, 
  attachEventHandlers, 
  loadState,
  getSignal,
  setSignal,
  getHandler,
  setHandler,
  registerBinding,
  resumeBindings
} from './resume.js';
export type { ResumableState } from './resume.js';

export function Fragment(
  props: null | undefined,
  ...children: (string | undefined | null)[]
): string {
  return children.filter(Boolean).join('');
}
