import type { StateProvider } from './index.js';

export interface ApiMethod {
  name: string;
  description: string;
  params: Record<string, { type: string; required: boolean; description: string }>;
  returns: { type: string; description: string };
}

export const apiMethods: ApiMethod[] = [
  {
    name: 'getState',
    description: 'Get current state of all tracked signals',
    params: {},
    returns: { type: 'object', description: 'Object mapping signal IDs to their current values' }
  },
  {
    name: 'getTree',
    description: 'Get the branching history tree',
    params: { maxDepth: { type: 'number', required: false, description: 'Maximum depth to traverse' } },
    returns: { type: 'TreeNode', description: 'Root node of the tree with children' }
  },
  {
    name: 'getBranches',
    description: 'List all branches',
    params: {},
    returns: { type: 'Branch[]', description: 'Array of branch objects' }
  },
  {
    name: 'getCurrentBranch',
    description: 'Get the currently active branch',
    params: {},
    returns: { type: 'Branch', description: 'Current branch object' }
  },
  {
    name: 'navigate',
    description: 'Navigate to a specific node in the history tree',
    params: { nodeId: { type: 'string', required: true, description: 'ID of the node to navigate to' } },
    returns: { type: '{ success: boolean }', description: 'Whether navigation succeeded' }
  },
  {
    name: 'createBranch',
    description: 'Create a new branch from current head',
    params: { name: { type: 'string', required: false, description: 'Optional name for the branch' } },
    returns: { type: 'Branch', description: 'The newly created branch' }
  },
  {
    name: 'switchBranch',
    description: 'Switch to a different branch',
    params: { branchId: { type: 'string', required: true, description: 'ID of branch to switch to' } },
    returns: { type: '{ success: boolean }', description: 'Whether switch succeeded' }
  },
  {
    name: 'diff',
    description: 'Compare state between two nodes',
    params: {
      nodeIdA: { type: 'string', required: true, description: 'First node ID' },
      nodeIdB: { type: 'string', required: true, description: 'Second node ID' }
    },
    returns: { type: 'Delta[]', description: 'Array of signal deltas' }
  },
  {
    name: 'getSummary',
    description: 'Get LLM-optimized summary of current state',
    params: {},
    returns: { type: 'LLMSummary', description: 'Structured summary for LLM consumption' }
  },
  {
    name: 'getDependencyGraph',
    description: 'Get signal-effect dependency graph',
    params: {},
    returns: { type: 'DependencyGraph', description: 'Nodes and edges of dependencies' }
  },
  {
    name: 'explain',
    description: 'Explain the history and causal chain for a signal',
    params: { signalId: { type: 'string', required: true, description: 'ID of signal to explain' } },
    returns: { type: 'Explanation', description: 'Detailed explanation of signal' }
  },
  {
    name: 'createScenario',
    description: 'Create a new test scenario',
    params: {
      name: { type: 'string', required: true, description: 'Name for the scenario' },
      steps: { type: 'ScenarioStep[]', required: true, description: 'Array of scenario steps' }
    },
    returns: { type: 'Scenario', description: 'The created scenario' }
  },
  {
    name: 'runScenario',
    description: 'Execute a scenario',
    params: { scenarioId: { type: 'string', required: true, description: 'ID of scenario to run' } },
    returns: { type: '{ success: boolean }', description: 'Whether execution succeeded' }
  },
  {
    name: 'listScenarios',
    description: 'List all saved scenarios',
    params: {},
    returns: { type: 'Scenario[]', description: 'Array of scenarios' }
  },
  {
    name: 'exportState',
    description: 'Export entire state as JSON string',
    params: {},
    returns: { type: 'string', description: 'JSON string of exported state' }
  },
  {
    name: 'importState',
    description: 'Import state from JSON string',
    params: { json: { type: 'string', required: true, description: 'JSON string to import' } },
    returns: { type: '{ success: boolean }', description: 'Whether import succeeded' }
  }
];

export function getApiDocs(): string {
  const lines: string[] = [
    '# Untitled DevTools JSON-RPC API',
    '',
    '## Overview',
    '',
    'This API provides programmatic access to the Untitled DevTools state for LLM-assisted debugging.',
    'Connect via WebSocket to the devtools server and send JSON-RPC 2.0 requests.',
    '',
    '## Methods',
    ''
  ];
  
  for (const method of apiMethods) {
    lines.push(`### ${method.name}`);
    lines.push('');
    lines.push(method.description);
    lines.push('');
    
    const paramNames = Object.keys(method.params);
    if (paramNames.length > 0) {
      lines.push('**Parameters:**');
      lines.push('');
      lines.push('| Name | Type | Required | Description |');
      lines.push('|------|------|----------|-------------|');
      for (const [name, param] of Object.entries(method.params)) {
        lines.push(`| ${name} | ${param.type} | ${param.required ? 'Yes' : 'No'} | ${param.description} |`);
      }
      lines.push('');
    }
    
    lines.push(`**Returns:** ${method.returns.type}`);
    lines.push('');
  }
  
  return lines.join('\n');
}

export function validateParams(
  method: ApiMethod,
  params: Record<string, unknown>
): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  
  for (const [name, schema] of Object.entries(method.params)) {
    if (schema.required && !(name in params)) {
      errors.push(`Missing required parameter: ${name}`);
    }
    if (name in params) {
      const value = params[name];
      if (schema.type === 'string' && typeof value !== 'string') {
        errors.push(`Parameter ${name} must be a string`);
      }
      if (schema.type === 'number' && typeof value !== 'number') {
        errors.push(`Parameter ${name} must be a number`);
      }
      if (schema.type === 'boolean' && typeof value !== 'boolean') {
        errors.push(`Parameter ${name} must be a boolean`);
      }
    }
  }
  
  return { valid: errors.length === 0, errors };
}