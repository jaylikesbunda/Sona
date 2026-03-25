import { createSignal, effect, type SignalGetter } from '@sona/core';
import { createElement, show } from '@sona/dom';

export interface Route {
  path: string;
  component: () => Node;
  children?: Route[];
  loader?: () => Promise<unknown>;
}

export interface FileRoute {
  path: string;
  pattern: RegExp;
  params: string[];
  loader: () => Promise<{ default: () => Node }>;
}

export interface RouterOptions {
  routes: Route[];
  mode?: 'hash' | 'history';
  base?: string;
}

type Params = Record<string, string>;

interface MatchedRoute {
  route: Route;
  params: Params;
}

const [currentPath, setCurrentPath] = createSignal(window.location.pathname);
const [currentParams, setCurrentParams] = createSignal<Params>({});

export function getPath(): SignalGetter<string> {
  return currentPath;
}

export function getParams(): SignalGetter<Params> {
  return currentParams;
}

export function getParam(key: string): SignalGetter<string | undefined> {
  return () => currentParams()[key];
}

function matchPath(pattern: string, path: string): Params | null {
  const patternParts = pattern.split('/').filter(Boolean);
  const pathParts = path.split('/').filter(Boolean);

  if (patternParts.length !== pathParts.length) {
    return null;
  }

  const params: Params = {};

  for (let i = 0; i < patternParts.length; i++) {
    const patternPart = patternParts[i];
    const pathPart = pathParts[i];

    if (patternPart.startsWith(':')) {
      const paramName = patternPart.slice(1);
      params[paramName] = decodeURIComponent(pathPart);
    } else if (patternPart !== pathPart) {
      return null;
    }
  }

  return params;
}

function matchRoute(routes: Route[], path: string): MatchedRoute | null {
  for (const route of routes) {
    const params = matchPath(route.path, path);
    if (params !== null) {
      return { route, params };
    }
    
    if (route.children) {
      const childMatch = matchRoute(route.children, path);
      if (childMatch) {
        return childMatch;
      }
    }
  }
  return null;
}

export function createRouter(options: RouterOptions): () => Node {
  const { routes, mode = 'history', base = '' } = options;

  function navigate(path: string): void {
    const fullPath = base + path;
    if (mode === 'hash') {
      window.location.hash = fullPath;
    } else {
      window.history.pushState(null, '', fullPath);
    }
    updateCurrentPath();
  }

  function updateCurrentPath(): void {
    let path: string;
    if (mode === 'hash') {
      path = window.location.hash.slice(1) || '/';
    } else {
      path = window.location.pathname;
      if (base && path.startsWith(base)) {
        path = path.slice(base.length) || '/';
      }
    }
    setCurrentPath(path);

    const matched = matchRoute(routes, path);
    setCurrentParams(matched?.params || {});
  }

  function handlePopState(): void {
    updateCurrentPath();
  }

  function handleClick(e: MouseEvent): void {
    const target = e.target as HTMLElement;
    const link = target.closest('a');
    
    if (link && link.href && !link.target && !e.metaKey && !e.ctrlKey && !e.shiftKey) {
      const href = link.getAttribute('href');
      if (href && href.startsWith('/')) {
        e.preventDefault();
        navigate(href);
      }
    }
  }

  window.addEventListener('popstate', handlePopState);
  document.addEventListener('click', handleClick);

  updateCurrentPath();

  return function Router(): Node {
    return show(
      () => {
        const path = currentPath();
        const matched = matchRoute(routes, path);
        return matched !== null;
      },
      () => {
        const path = currentPath();
        const matched = matchRoute(routes, path);
        return matched!.route.component();
      },
      () => createElement('div', null, '404 - Not Found')
    );
  };
}

export function Link(props: { href: string; class?: string; children?: Node[] }): Node {
  return createElement('a', { 
    href: props.href, 
    class: props.class 
  }, ...(props.children || []));
}

export function navigate(path: string): void {
  const fullPath = path;
  window.history.pushState(null, '', fullPath);
  setCurrentPath(path);
}

export { currentPath, currentParams };
