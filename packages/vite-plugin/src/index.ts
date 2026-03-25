import type { Plugin, HmrContext } from 'vite';
import { transform as transformJSX } from '@sona/compiler';

interface SonaPluginOptions {
  importSource?: string;
}

const hmrRuntimeCode = `
import { hmrUpdateAll } from '@sona/dom';
if (import.meta.hot) {
  import.meta.hot.accept((newModule) => {
    if (newModule) {
      hmrUpdateAll();
    }
  });
  import.meta.hot.dispose(() => {
    hmrUpdateAll();
  });
}
`;

export default function sonaPlugin(options: SonaPluginOptions = {}): Plugin {
  const importSource = options.importSource ?? '@sona/dom';

  return {
    name: 'sona:vite-plugin',
    enforce: 'pre',

    config() {
      return {
        esbuild: {
          jsx: 'preserve',
        },
      };
    },

    transform(code: string, id: string) {
      if (id.endsWith('.tsx') || id.endsWith('.jsx')) {
        const result = transformJSX(code, {
          filename: id,
          importSource,
        });
        
        const isEntry = id.includes('/main.') || id.includes('/index.') || id.includes('/App.');
        const hmrCode = isEntry ? '' : hmrRuntimeCode;
        
        return {
          code: result.code + hmrCode,
          map: null,
        };
      }
      return null;
    },

    handleHotUpdate(ctx: HmrContext) {
      const sonaModules = ctx.modules.filter(
        (mod) => mod.id && (mod.id.endsWith('.tsx') || mod.id.endsWith('.jsx'))
      );
      
      if (sonaModules.length > 0) {
        ctx.server.ws.send({
          type: 'custom',
          event: 'sona:hmr',
          data: { timestamp: Date.now() }
        });
      }
      
      return sonaModules;
    },
  };
}

export { sonaPlugin };
