import { createSignal, type SignalGetter, effect } from '@sona/core';
import { createElement, show } from '@sona/dom';
import type { Route } from './index.js';

export interface FileRouteConfig {
  path: string;
  component?: () => Promise<{ default: () => Node }>;
  layout?: () => Promise<{ default: () => Node }>;
  loader?: () => Promise<unknown>;
}

export interface RouteManifest {
  routes: ParsedRoute[];
}

export interface ParsedRoute {
  path: string;
  pattern: RegExp;
  params: string[];
  file: string;
  layout?: string;
}

const [currentPath, setCurrentPath] = createSignal(
  typeof window !== 'undefined' ? window.location.pathname : '/'
);
const [currentParams, setCurrentParams] = createSignal<Record<string, string>>({});
const [currentRoute, setCurrentRoute] = createSignal<ParsedRoute | null>(null);

export function getPath(): SignalGetter<string> {
  return currentPath;
}

export function getParams(): SignalGetter<Record<string, string>> {
  return currentParams;
}

export function getParam(key: string): SignalGetter<string | undefined> {
  return () => currentParams()[key];
}

export function getCurrentRoute(): SignalGetter<ParsedRoute | null> {
  return currentRoute;
}

export function parseRoutePath(filePath: string): { path: string; params: string[] } {
  let path = filePath
    .replace(/\.(tsx?|jsx?)$/, '')
    .replace(/\/index$/, '')
    .replace(/^\//, '') || '/';
  
  const params: string[] = [];
  
  path = path.replace(/\[([^\]]+)\]/g, (_, paramName) => {
    params.push(paramName);
    return `:${paramName}`;
  });
  
  if (path !== '/') {
    path = '/' + path;
  }
  
  return { path, params };
}

export function pathToRegex(path: string, params: string[]): { pattern: RegExp; paramOrder: string[] } {
  const paramOrder: string[] = [];
  let regexStr = '^' + path
    .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    .replace(/:([a-zA-Z_][a-zA-Z0-9_]*)/g, (_, paramName) => {
      paramOrder.push(paramName);
      return '([^/]+)';
    }) + '$';
  
  return { pattern: new RegExp(regexStr), paramOrder };
}

export function matchRoute(routes: ParsedRoute[], path: string): { route: ParsedRoute; params: Record<string, string> } | null {
  for (const route of routes) {
    const match = path.match(route.pattern);
    if (match) {
      const params: Record<string, string> = {};
      route.params.forEach((param, i) => {
        params[param] = decodeURIComponent(match[i + 1]);
      });
      return { route, params };
    }
  }
  return null;
}

export function generateRouteManifest(files: string[]): RouteManifest {
  const routes: ParsedRoute[] = [];
  
  const sortedFiles = files.sort((a, b) => {
    const aDynamic = a.includes('[');
    const bDynamic = b.includes('[');
    if (aDynamic && !bDynamic) return 1;
    if (!aDynamic && bDynamic) return -1;
    return a.localeCompare(b);
  });
  
  for (const file of sortedFiles) {
    const { path, params } = parseRoutePath(file);
    const { pattern } = pathToRegex(path, params);
    
    routes.push({
      path,
      pattern,
      params,
      file,
    });
  }
  
  return { routes };
}

export function createFileRouter(
  manifest: RouteManifest,
  loadRoute: (route: ParsedRoute) => Promise<() => Node>
): () => Node {
  function updatePath(): void {
    const path = window.location.pathname;
    setCurrentPath(path);
    
    const matched = matchRoute(manifest.routes, path);
    if (matched) {
      setCurrentParams(matched.params);
      setCurrentRoute(matched.route);
    } else {
      setCurrentParams({});
      setCurrentRoute(null);
    }
  }
  
  function handleClick(e: MouseEvent): void {
    const target = e.target as HTMLElement;
    const link = target.closest('a');
    
    if (link && link.href && !link.target && !e.metaKey && !e.ctrlKey && !e.shiftKey) {
      const href = link.getAttribute('href');
      if (href && href.startsWith('/')) {
        e.preventDefault();
        window.history.pushState(null, '', href);
        updatePath();
      }
    }
  }
  
  if (typeof window !== 'undefined') {
    window.addEventListener('popstate', updatePath);
    document.addEventListener('click', handleClick);
    updatePath();
  }
  
  const [currentComponent, setCurrentComponent] = createSignal<(() => Node) | null>(null);
  
  effect(() => {
    const route = currentRoute();
    if (route) {
      loadRoute(route).then((comp) => {
        setCurrentComponent(() => comp);
      });
    } else {
      setCurrentComponent(null);
    }
  });
  
  return function FileRouter(): Node {
    return show(
      () => currentComponent() !== null,
      () => {
        const comp = currentComponent();
        return comp ? comp() : createElement('div', null, '');
      },
      () => createElement('div', { class: 'not-found' },
        createElement('h1', null, '404'),
        createElement('p', null, 'Page not found'),
        createElement('a', { href: '/' }, 'Go home')
      )
    );
  };
}

export function navigate(path: string): void {
  window.history.pushState(null, '', path);
  setCurrentPath(path);
  
  const manifest = (globalThis as unknown as { __SONA_MANIFEST__: RouteManifest }).__SONA_MANIFEST__;
  if (manifest) {
    const matched = matchRoute(manifest.routes, path);
    if (matched) {
      setCurrentParams(matched.params);
      setCurrentRoute(matched.route);
    }
  }
}

export { currentPath, currentParams, currentRoute };
