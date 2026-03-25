import { defineConfig } from 'vite';
import sona from '@sona/vite-plugin';

export default defineConfig({
  plugins: [sona()],
  root: 'src',
});
