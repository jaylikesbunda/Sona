import { defineConfig } from 'vite';
import sona from '@sona/vite-plugin';
import { fileRouterPlugin } from '@sona/router/vite';

export default defineConfig({
  plugins: [
    sona(),
    fileRouterPlugin({ routesDir: 'src/routes' })
  ],
});
