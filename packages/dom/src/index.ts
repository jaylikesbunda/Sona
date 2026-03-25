import { effect, batch, type Computed } from '@sona/core';

export type MaybeSignal<T> = T | Computed<T> | (() => T);

interface HMRBoundary {
  element: Element;
  render: () => Element;
  current: Element | null;
}

const hmrBoundaries: Map<string, HMRBoundary> = new Map();
const hmrRegistrations: Map<string, () => Element> = new Map();
let hmrIdCounter = 0;

export function registerComponent(id: string, render: () => Element): void {
  hmrRegistrations.set(id, render);
}

export function createRoot(
  parent: Element,
  render: () => Element,
  id?: string
): () => void {
  const boundaryId = id ?? `sona-root-${hmrIdCounter++}`;
  
  const boundary: HMRBoundary = {
    element: parent,
    render,
    current: null,
  };
  
  hmrBoundaries.set(boundaryId, boundary);
  
  boundary.current = render();
  parent.appendChild(boundary.current);
  
  return () => {
    if (boundary.current) {
      boundary.current.remove();
      boundary.current = null;
    }
    hmrBoundaries.delete(boundaryId);
  };
}

export function hmrReplace(id: string, newRender: () => Element): void {
  const boundary = hmrBoundaries.get(id);
  if (boundary) {
    boundary.render = newRender;
    const oldNode = boundary.current;
    boundary.current = newRender();
    if (oldNode) {
      oldNode.replaceWith(boundary.current);
    } else {
      boundary.element.appendChild(boundary.current);
    }
  }
}

export function hmrUpdateAll(): void {
  batch(() => {
    for (const [_id, boundary] of hmrBoundaries) {
      const oldNode = boundary.current;
      boundary.current = boundary.render();
      if (oldNode) {
        oldNode.replaceWith(boundary.current);
      } else {
        boundary.element.appendChild(boundary.current);
      }
    }
  });
}

export interface ErrorInfo {
  error: Error;
  componentStack?: string;
}

export type ErrorFallbackFn = (error: Error, reset: () => void) => Element;

interface ErrorBoundaryContext {
  handleError: (error: Error) => void;
}

let errorBoundaryContext: ErrorBoundaryContext | null = null;

export function throwError(error: Error): void {
  if (errorBoundaryContext) {
    errorBoundaryContext.handleError(error);
  } else {
    throw error;
  }
}

export interface ErrorBoundaryProps {
  fallback: ErrorFallbackFn;
  children: () => Element;
  onError?: (error: Error, info: ErrorInfo) => void;
}

export function ErrorBoundary(props: ErrorBoundaryProps): Element {
  const container = document.createElement('div');
  container.setAttribute('data-error-boundary', '');
  
  let currentError: Error | null = null;
  let childDispose: (() => void) | null = null;
  
  const reset = () => {
    currentError = null;
    renderChild();
  };
  
  const handleError = (error: Error) => {
    currentError = error;
    if (props.onError) {
      props.onError(error, { error });
    }
    renderFallback(error);
  };
  
  const renderFallback = (error: Error) => {
    container.innerHTML = '';
    const fallback = props.fallback(error, reset);
    container.appendChild(fallback);
  };
  
  const renderChild = () => {
    container.innerHTML = '';
    if (childDispose) {
      childDispose();
      childDispose = null;
    }
    
    const prevContext = errorBoundaryContext;
    errorBoundaryContext = { handleError };
    
    try {
      const child = props.children();
      container.appendChild(child);
    } catch (err) {
      handleError(err instanceof Error ? err : new Error(String(err)));
    } finally {
      errorBoundaryContext = prevContext;
    }
  };
  
  renderChild();
  
  return container;
}

export function withErrorHandling<T>(fn: () => T, onError?: (error: Error) => void): T | undefined {
  try {
    return fn();
  } catch (err) {
    const error = err instanceof Error ? err : new Error(String(err));
    if (errorBoundaryContext) {
      errorBoundaryContext.handleError(error);
    } else if (onError) {
      onError(error);
    } else {
      console.error('Unhandled error:', error);
    }
    return undefined;
  }
}

function isFunction<T>(value: unknown): value is () => T {
  return typeof value === 'function';
}

export interface ElementProps {
  [key: string]: unknown;
}

export function createElement(
  tag: string,
  props?: ElementProps | null,
  ...children: (Node | MaybeSignal<string | number | null | undefined> | null | undefined)[]
): HTMLElement {
  const el = document.createElement(tag);

  if (props) {
    for (const [key, value] of Object.entries(props)) {
      if (key === 'ref' && typeof value === 'function') {
        (value as (el: HTMLElement) => void)(el);
        continue;
      }

      if (key.startsWith('on') && typeof value === 'function') {
        const eventName = key.slice(2).toLowerCase();
        el.addEventListener(eventName, value as EventListener);
        continue;
      }

      if (key === 'class' || key === 'className') {
        if (isFunction(value)) {
          effect(() => {
            el.className = String(value() ?? '');
          });
        } else {
          el.className = String(value ?? '');
        }
        continue;
      }

      if (key === 'style') {
        if (typeof value === 'string') {
          el.style.cssText = value;
        } else if (typeof value === 'object' && value !== null) {
          for (const [prop, val] of Object.entries(value as Record<string, unknown>)) {
            if (isFunction(val)) {
              effect(() => {
                el.style.setProperty(prop, String(val() ?? ''));
              });
            } else {
              el.style.setProperty(prop, String(val ?? ''));
            }
          }
        }
        continue;
      }

      if (isFunction(value)) {
        effect(() => {
          const v = value();
          if (v === null || v === undefined || v === false) {
            el.removeAttribute(key);
          } else {
            el.setAttribute(key, String(v));
          }
        });
      } else if (value !== null && value !== undefined && value !== false) {
        el.setAttribute(key, String(value));
      }
    }
  }

  for (const child of children) {
    if (child === null || child === undefined) continue;

    if (child instanceof Node) {
      el.appendChild(child);
    } else if (isFunction(child)) {
      const marker = document.createTextNode('');
      el.appendChild(marker);
      effect(() => {
        const value = child();
        const text = value === null || value === undefined ? '' : String(value);
        marker.textContent = text;
      });
    } else {
      el.appendChild(document.createTextNode(String(child)));
    }
  }

  return el;
}

export function createText(content: MaybeSignal<string | number | null | undefined>): Text {
  if (isFunction(content)) {
    const text = document.createTextNode('');
    effect(() => {
      const value = content();
      text.textContent = value === null || value === undefined ? '' : String(value);
    });
    return text;
  }
  return document.createTextNode(content === null || content === undefined ? '' : String(content));
}

export function insert(
  parent: Element,
  child: Node | MaybeSignal<string | number | null | undefined> | null | undefined
): void {
  if (child === null || child === undefined) return;

  if (child instanceof Node) {
    parent.appendChild(child);
  } else if (isFunction(child)) {
    const text = document.createTextNode('');
    parent.appendChild(text);
    effect(() => {
      const value = child();
      text.textContent = value === null || value === undefined ? '' : String(value);
    });
  } else {
    parent.appendChild(document.createTextNode(String(child)));
  }
}

export function show<T>(
  condition: () => boolean,
  trueNode: () => T,
  falseNode?: () => T
): Node {
  const marker = document.createComment('');
  const container = document.createDocumentFragment();
  container.appendChild(marker);

  let current: ChildNode | null = null;

  effect(() => {
    const shouldShow = condition();
    const nodeFactory = shouldShow ? trueNode : falseNode;

    if (current) {
      current.remove();
      current = null;
    }

    if (nodeFactory) {
      const result = nodeFactory();
      if (result instanceof Node) {
        current = result as unknown as ChildNode;
      } else {
        current = document.createTextNode(String(result));
      }
      marker.after(current);
    }
  });

  return container;
}

export function each<T, K = T>(
  list: () => T[],
  mapFn: (item: () => T, index: () => number) => Node,
  keyFn?: (item: T, index: number) => K
): Node {
  const marker = document.createComment('');
  const container = document.createDocumentFragment();
  container.appendChild(marker);

  type ItemData = {
    node: ChildNode;
    item: T;
    index: number;
  };

  let items: ItemData[] = [];

  effect(() => {
    const newItems = list();
    const keyToItem = new Map<K | number, ItemData>();

    for (const data of items) {
      const key = keyFn ? keyFn(data.item, data.index) : data.index;
      keyToItem.set(key, data);
    }

    const newNodes: ItemData[] = [];
    const toRemove: ItemData[] = [];

    for (let i = 0; i < newItems.length; i++) {
      const item = newItems[i];
      const key = keyFn ? keyFn(item, i) : i;
      const existing = keyToItem.get(key);

      if (existing) {
        existing.index = i;
        existing.item = item;
        newNodes.push(existing);
        keyToItem.delete(key);
      } else {
        const idx = () => i;
        const getItem = () => newItems[i];
        const node = mapFn(getItem, idx) as ChildNode;
        newNodes.push({ node, item, index: i });
      }
    }

    for (const [, data] of keyToItem) {
      toRemove.push(data);
    }

    for (const data of toRemove) {
      data.node.remove();
    }

    for (let i = newNodes.length - 1; i >= 0; i--) {
      const node = newNodes[i].node;
      if (i === newNodes.length - 1) {
        marker.after(node);
      } else {
        newNodes[i + 1].node.before(node);
      }
    }

    items = newNodes;
  });

  return container;
}

export { effect } from '@sona/core';
