#!/usr/bin/env node
import { createDevtoolsServer, setStateProvider } from './index.js';

const port = parseInt(process.env.DEVTOOLS_PORT ?? '5199', 10);
const host = process.env.DEVTOOLS_HOST ?? 'localhost';

console.log('[Sona DevTools Server] Starting...');
console.log(`[Sona DevTools Server] Port: ${port}`);
console.log(`[Sona DevTools Server] Host: ${host}`);
console.log('');
console.log('[Sona DevTools Server] Note: This standalone server requires a state provider.');
console.log('[Sona DevTools Server] For browser usage, use initDevtools() from @untitled/devtools-panel');
console.log('[Sona DevTools Server] which auto-connects and sets up bidirectional sync.');
console.log('');

const { url, close } = createDevtoolsServer({
  port,
  host,
  onError: (error) => {
    console.error('[Sona DevTools Server] Error:', error.message);
  }
});

console.log(`[Sona DevTools Server] Ready at ${url}`);
console.log('');
console.log('JSON-RPC Methods available:');
console.log('  getState, getTree, getBranches, getCurrentBranch');
console.log('  navigate, createBranch, switchBranch, diff');
console.log('  getSummary, getDependencyGraph, explain');
console.log('  createScenario, runScenario, listScenarios');
console.log('  exportState, importState');
console.log('');

const stateProvider = {
  getState: () => ({ signals: [], effects: [] }),
  getTree: () => null,
  getBranches: () => [],
  navigateTo: () => false,
  createBranch: () => null,
  switchBranch: () => false,
  diff: () => [],
  getSummary: () => null,
  createScenario: () => null,
  runScenario: () => false,
  listScenarios: () => [],
  getDependencyGraph: () => ({ nodes: [], edges: [] }),
  explain: () => null,
  exportState: () => '{}',
  importState: () => false,
  subscribe: () => () => {},
};

setStateProvider(stateProvider);

process.on('SIGINT', async () => {
  console.log('\n[Sona DevTools Server] Shutting down...');
  await close();
  process.exit(0);
});

process.on('SIGTERM', async () => {
  console.log('\n[Sona DevTools Server] Shutting down...');
  await close();
  process.exit(0);
});