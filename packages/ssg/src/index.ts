import { mkdir, writeFile, readFile } from 'fs/promises';
import { dirname, join, relative, extname } from 'path';
import { fileURLToPath } from 'url';
import { globby } from 'globby';
import * as esbuild from 'esbuild';
import { minify } from 'html-minifier-terser';
import { transform as transformJSX } from '@untitled/compiler';

export interface SSGOptions {
  entryDir: string;
  outDir: string;
  entryPoint?: string;
  minify?: boolean;
}

interface Page {
  path: string;
  html: string;
  signals: Map<string, unknown>;
}

export async function build(options: SSGOptions): Promise<void> {
  const { entryDir, outDir, entryPoint = 'src/main.ts', minify: shouldMinify = true } = options;

  console.log('Building SSG...');
  console.log(`  Entry: ${entryDir}`);
  console.log(`  Output: ${outDir}`);

  await mkdir(outDir, { recursive: true });

  const clientBundle = await esbuild.build({
    entryPoints: [join(entryDir, entryPoint)],
    outdir: outDir,
    bundle: true,
    minify: shouldMinify,
    format: 'esm',
    splitting: true,
    metafile: true,
    loader: { '.tsx': 'ts', '.ts': 'ts' },
    plugins: [{
      name: 'untitled-jsx',
      setup(build: esbuild.PluginBuild) {
        build.onLoad({ filter: /\.(tsx|jsx)$/ }, async (args: esbuild.OnLoadArgs) => {
          const contents = await readFile(args.path, 'utf8');
          const result = transformJSX(contents, { filename: args.path });
          return { contents: result.code, loader: 'js' };
        });
      },
    }],
  });

  console.log('  Client bundle created');

  const assetFiles = Object.keys(clientBundle.metafile?.outputs || {})
    .filter(f => f.endsWith('.js') || f.endsWith('.css'));

  const htmlPath = join(entryDir, 'index.html');
  let htmlTemplate = await readFile(htmlPath, 'utf8');

  const scriptTag = htmlTemplate.match(/<script[^>]*src=["']([^"']+\.tsx?["'])[^>]*>/);
  if (scriptTag) {
    const mainBundle = assetFiles.find(f => f.includes('index') && f.endsWith('.js'));
    if (mainBundle) {
      const scriptName = mainBundle.split('/').pop();
      htmlTemplate = htmlTemplate.replace(
        scriptTag[0],
        `<script type="module" src="./${scriptName}"></script>`
      );
    }
  }

  if (shouldMinify) {
    htmlTemplate = await minify(htmlTemplate, {
      collapseWhitespace: true,
      removeComments: true,
      minifyCSS: true,
    });
  }

  const indexPath = join(outDir, 'index.html');
  await writeFile(indexPath, htmlTemplate);
  console.log(`  Wrote ${indexPath}`);

  console.log('SSG build complete!');
}

export async function renderStatic(
  component: () => Node,
  signals?: Map<string, unknown>
): Promise<string> {
  const node = component();
  
  if (node instanceof Element) {
    let html = node.outerHTML;
    
    if (signals && signals.size > 0) {
      const signalsJson = JSON.stringify(Object.fromEntries(signals));
      const script = `<script>window.__UNTITLED_SIGNALS__=${signalsJson}</script>`;
      html = html.replace('</body>', `${script}</body>`);
    }
    
    return html;
  }
  
  return '';
}

export function resumeSignals(): Map<string, unknown> | null {
  if (typeof window !== 'undefined' && (window as unknown as { __UNTITLED_SIGNALS__?: unknown }).__UNTITLED_SIGNALS__) {
    const data = (window as unknown as { __UNTITLED_SIGNALS__: Record<string, unknown> }).__UNTITLED_SIGNALS__;
    return new Map(Object.entries(data));
  }
  return null;
}
