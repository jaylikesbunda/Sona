import { WebSocket, WebSocketServer } from 'ws';
import type { AddressInfo } from 'net';
import type { ApiMethod, apiMethods, getApiDocs, validateParams } from './api.js';
import { formatForLLM, formatDiffForLLM, formatTreeForLLM, formatScenarioForLLM } from './llm-schemas.js';

export type { ApiMethod } from './api.js';
export { apiMethods, getApiDocs, validateParams } from './api.js';
export { formatForLLM, formatDiffForLLM, formatTreeForLLM, formatScenarioForLLM } from './llm-schemas.js';

export interface DevtoolsServerOptions {
  port?: number;
  host?: string;
  onConnection?: (client: WebSocket) => void;
  onMessage?: (client: WebSocket, message: unknown) => void;
  onError?: (error: Error) => void;
}

export interface JsonRpcRequest {
  jsonrpc: '2.0';
  id?: string | number;
  method: string;
  params?: Record<string, unknown>;
}

export interface JsonRpcResponse {
  jsonrpc: '2.0';
  id?: string | number;
  result?: unknown;
  error?: {
    code: number;
    message: string;
    data?: unknown;
  };
}

export type StateProvider = {
  getState(): unknown;
  getTree(maxDepth?: number): unknown;
  getBranches(): unknown;
  navigateTo(nodeId: string): boolean;
  createBranch(name?: string): unknown;
  switchBranch(branchId: string): boolean;
  diff(nodeIdA: string, nodeIdB: string): unknown;
  getSummary(): unknown;
  createScenario(name: string, steps: unknown[]): unknown;
  runScenario(scenarioId: string): boolean;
  listScenarios(): unknown;
  getDependencyGraph(): unknown;
  explain(signalId: string): unknown;
  exportState(): string;
  importState(json: string): boolean;
  subscribe(callback: (event: unknown) => void): () => void;
};

let globalStateProvider: StateProvider | null = null;

export function setStateProvider(provider: StateProvider): void {
  globalStateProvider = provider;
}

export function getStateProvider(): StateProvider | null {
  return globalStateProvider;
}

const methods: Record<string, (params: Record<string, unknown>, provider: StateProvider) => unknown> = {
  getState: () => {
    return globalStateProvider?.getState() ?? null;
  },
  getTree: (params) => {
    const maxDepth = typeof params.maxDepth === 'number' ? params.maxDepth : undefined;
    return globalStateProvider?.getTree(maxDepth) ?? null;
  },
  getBranches: () => {
    return globalStateProvider?.getBranches() ?? [];
  },
  getCurrentBranch: () => {
    const branches = globalStateProvider?.getBranches() as Array<{ id: string }> | null;
    return branches?.[0] ?? null;
  },
  navigate: (params) => {
    const nodeId = params.nodeId as string | undefined;
    if (!nodeId) return { success: false, error: 'nodeId required' };
    return { success: globalStateProvider?.navigateTo(nodeId) ?? false };
  },
  createBranch: (params) => {
    const name = params.name as string | undefined;
    return globalStateProvider?.createBranch(name) ?? null;
  },
  switchBranch: (params) => {
    const branchId = params.branchId as string | undefined;
    if (!branchId) return { success: false, error: 'branchId required' };
    return { success: globalStateProvider?.switchBranch(branchId) ?? false };
  },
  deleteBranch: (params) => {
    return { success: false, error: 'Use browser API for deleteBranch' };
  },
  diff: (params) => {
    const nodeIdA = params.nodeIdA as string | undefined;
    const nodeIdB = params.nodeIdB as string | undefined;
    if (!nodeIdA || !nodeIdB) return { error: 'nodeIdA and nodeIdB required' };
    return globalStateProvider?.diff(nodeIdA, nodeIdB) ?? [];
  },
  getSummary: () => {
    return globalStateProvider?.getSummary() ?? null;
  },
  getDependencyGraph: () => {
    return globalStateProvider?.getDependencyGraph() ?? { nodes: [], edges: [] };
  },
  explain: (params) => {
    const signalId = params.signalId as string | undefined;
    if (!signalId) return { error: 'signalId required' };
    return globalStateProvider?.explain(signalId) ?? null;
  },
  createScenario: (params) => {
    const name = params.name as string | undefined;
    const steps = params.steps as unknown[] | undefined;
    if (!name) return { error: 'name required' };
    return globalStateProvider?.createScenario(name, steps ?? []) ?? null;
  },
  runScenario: (params) => {
    const scenarioId = params.scenarioId as string | undefined;
    if (!scenarioId) return { success: false, error: 'scenarioId required' };
    return { success: globalStateProvider?.runScenario(scenarioId) ?? false };
  },
  listScenarios: () => {
    return globalStateProvider?.listScenarios() ?? [];
  },
  exportState: () => {
    return globalStateProvider?.exportState() ?? '';
  },
  importState: (params) => {
    const json = params.json as string | undefined;
    if (!json) return { success: false, error: 'json required' };
    return { success: globalStateProvider?.importState(json) ?? false };
  },
};

function handleRequest(request: JsonRpcRequest): JsonRpcResponse {
  const provider = globalStateProvider;
  
  if (!provider) {
    return {
      jsonrpc: '2.0',
      id: request.id,
      error: { code: -32001, message: 'State provider not initialized. Call setStateProvider() first.' }
    };
  }

  const handler = methods[request.method];
  
  if (!handler) {
    return {
      jsonrpc: '2.0',
      id: request.id,
      error: { code: -32601, message: `Method not found: ${request.method}` }
    };
  }

  try {
    const result = handler(request.params ?? {}, provider);
    return {
      jsonrpc: '2.0',
      id: request.id,
      result
    };
  } catch (error) {
    return {
      jsonrpc: '2.0',
      id: request.id,
      error: {
        code: -32603,
        message: error instanceof Error ? error.message : 'Internal error'
      }
    };
  }
}

export function createDevtoolsServer(options: DevtoolsServerOptions = {}): {
  server: WebSocketServer;
  url: string;
  broadcast: (event: unknown) => void;
  close: () => void;
} {
  const { port = 5199, host = 'localhost', onConnection, onMessage, onError } = options;

  const wss = new WebSocketServer({ port, host: host === '0.0.0.0' ? undefined : host });

  const clients = new Set<WebSocket>();

  wss.on('connection', (ws: WebSocket) => {
    clients.add(ws);
    onConnection?.(ws);

    ws.on('message', (data: Buffer) => {
      try {
        const message = JSON.parse(data.toString());
        onMessage?.(ws, message);

        if ('method' in message && typeof message.method === 'string') {
          const response = handleRequest(message as JsonRpcRequest);
          ws.send(JSON.stringify(response));
        }
      } catch {
        ws.send(JSON.stringify({
          jsonrpc: '2.0',
          error: { code: -32700, message: 'Parse error' }
        }));
      }
    });

    ws.on('error', (error: Error) => {
      onError?.(error);
    });

    ws.on('close', () => {
      clients.delete(ws);
    });
  });

  const address = wss.address() as AddressInfo;
  const url = `ws://${host === '0.0.0.0' ? 'localhost' : host}:${address.port}`;

  const broadcast = (event: unknown) => {
    const message = JSON.stringify({ type: 'event', data: event });
    clients.forEach((client) => {
      if (client.readyState === WebSocket.OPEN) {
        client.send(message);
      }
    });
  };

  const close = () => {
    return new Promise<void>((resolve) => {
      wss.close(() => resolve());
    });
  };

  console.log(`[Untitled DevTools Server] Listening on ${url}`);
  console.log('Available methods:', Object.keys(methods).join(', '));

  return { server: wss, url, broadcast, close };
}

export { handleRequest };