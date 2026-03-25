import type { Plugin, ViteDevServer, ResolvedConfig, ModuleNode } from 'vite';
import * as fs from 'fs';
import * as path from 'path';
import { parseRoutePath, pathToRegex } from './file-router.js';
import type { RouteManifest } from './file-router.js';

export interface FileRouterOptions {
  routesDir?: string;
  extensions?: string[];
}

export function fileRouterPlugin(options: FileRouterOptions = {}): Plugin {
  const routesDir = options.routesDir ?? 'src/routes';
  const extensions = options.extensions ?? ['.tsx', '.ts', '.jsx', '.js'];
  
  let root: string;
  
  function scanRoutes(dir: string, base: string = ''): string[] {
    const routes: string[] = [];
    
    if (!fs.existsSync(dir)) {
      return routes;
    }
    
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      
      if (entry.isDirectory()) {
        routes.push(...scanRoutes(fullPath, path.join(base, entry.name)));
      } else if (entry.isFile()) {
        const ext = path.extname(entry.name);
        if (extensions.includes(ext)) {
          routes.push(path.join(base, entry.name));
        }
      }
    }
    
    return routes;
  }
  
  function generateRouteCode(files: string[]): string {
    const manifest: RouteManifest = { routes: [] };
    
    const sortedFiles = files.sort((a, b) => {
      const aDynamic = a.includes('[');
      const bDynamic = b.includes('[');
      if (aDynamic && !bDynamic) return 1;
      if (!aDynamic && bDynamic) return -1;
      return a.localeCompare(b);
    });
    
    for (const file of sortedFiles) {
      const { path: routePath, params } = parseRoutePath(file);
      const { pattern } = pathToRegex(routePath, params);
      
      manifest.routes.push({
        path: routePath,
        pattern: pattern,
        params,
        file,
      });
    }
    
    const routeImports = manifest.routes.map((route, i) => {
      return `const Route${i} = () => import('/${routesDir}/${route.file}').then(m => m.default);`;
    }).join('\n');
    
    const routeArray = manifest.routes.map((route, i) => {
      return `  { path: '${route.path}', pattern: ${route.pattern.toString()}, params: ${JSON.stringify(route.params)}, load: Route${i} }`;
    }).join(',\n');
    
    return `
${routeImports}

export const routes = [
${routeArray}
];

export const manifest = ${JSON.stringify(manifest, null, 2)
  .replace(/"pattern": "([^"]+)"/g, (_, p) => `"pattern": ${new RegExp(p).toString()}`)};
`;
  }
  
  return {
    name: 'untitled:file-router',
    enforce: 'pre',
    
    configResolved(config: ResolvedConfig) {
      root = config.root;
    },
    
    resolveId(id: string) {
      if (id === 'virtual:untitled-routes') {
        return '\0' + id;
      }
      return null;
    },
    
    load(id: string) {
      if (id === '\0virtual:untitled-routes') {
        const fullRoutesDir = path.resolve(root, routesDir);
        const files = scanRoutes(fullRoutesDir);
        return generateRouteCode(files);
      }
      return null;
    },
    
    configureServer(server: ViteDevServer) {
      const fullRoutesDir = path.resolve(root, routesDir);
      
      server.watcher.add(fullRoutesDir);
      
      server.watcher.on('add', (file: string) => {
        if (file.startsWith(fullRoutesDir)) {
          const mod = server.moduleGraph.getModuleById('\0virtual:untitled-routes');
          if (mod) server.moduleGraph.invalidateModule(mod);
        }
      });
      
      server.watcher.on('unlink', (file: string) => {
        if (file.startsWith(fullRoutesDir)) {
          const mod = server.moduleGraph.getModuleById('\0virtual:untitled-routes');
          if (mod) server.moduleGraph.invalidateModule(mod);
        }
      });
    },
  };
}

export { parseRoutePath, pathToRegex, type RouteManifest };
