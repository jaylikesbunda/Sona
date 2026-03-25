#!/usr/bin/env node
import { build } from './index.js';
import { resolve } from 'path';

const args = process.argv.slice(2);
const entryDir = resolve(args[0] || '.');
const outDir = resolve(args[1] || './dist');

build({
  entryDir,
  outDir,
  minify: true,
}).catch((err) => {
  console.error(err);
  process.exit(1);
});
