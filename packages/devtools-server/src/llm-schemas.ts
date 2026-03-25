export interface LLMSummary {
  version: string;
  timestamp: string;
  overview: {
    signalCount: number;
    effectCount: number;
    historyNodeCount: number;
    branchCount: number;
    currentBranchName: string;
    currentHeadId: string;
  };
  currentSignals: Array<{
    id: string;
    label?: string;
    valuePreview: string;
    type: string;
  }>;
  recentChanges: Array<{
    nodeId: string;
    timestamp: string;
    changes: Array<{
      signalId: string;
      signalLabel?: string;
      from: string;
      to: string;
    }>;
    branch: string;
  }>;
  branches: Array<{
    id: string;
    name: string;
    nodeCount: number;
    headNodeId: string;
    parentBranchId?: string;
  }>;
  availableCommands: Array<{
    command: string;
    description: string;
    params: Record<string, string>;
  }>;
}

export function formatForLLM(data: {
  getLLMSummary: () => {
    currentState: Record<string, { label?: string; value: unknown }>;
    recentChanges: Array<{
      timestamp: number;
      signalId: string;
      signalLabel?: string;
      oldValue: unknown;
      newValue: unknown;
    }>;
    branches: Array<{ id: string; name: string; headNodeId: string }>;
    currentBranch: string;
    signalsCount: number;
    effectsCount: number;
  };
  getTree: (maxDepth?: number) => unknown;
  getBranches: () => unknown;
}): LLMSummary {
  const summary = data.getLLMSummary();
  
  const truncate = (val: unknown, maxLen = 100): string => {
    const str = typeof val === 'object' ? JSON.stringify(val) : String(val);
    return str.length > maxLen ? str.slice(0, maxLen) + '...' : str;
  };

  const getType = (val: unknown): string => {
    if (val === null) return 'null';
    if (val === undefined) return 'undefined';
    if (Array.isArray(val)) return 'array';
    return typeof val;
  };

  return {
    version: '1.0',
    timestamp: new Date().toISOString(),
    overview: {
      signalCount: summary.signalsCount,
      effectCount: summary.effectsCount,
      historyNodeCount: (data.getTree(999) as { children: unknown[] } | null)?.children?.length ?? 0,
      branchCount: summary.branches.length,
      currentBranchName: summary.currentBranch,
      currentHeadId: summary.branches.find(b => b.id === summary.currentBranch)?.headNodeId ?? '',
    },
    currentSignals: Object.entries(summary.currentState).map(([id, data]) => ({
      id,
      label: data.label,
      valuePreview: truncate(data.value),
      type: getType(data.value),
    })),
    recentChanges: summary.recentChanges.slice(0, 20).map(change => ({
      nodeId: '',
      timestamp: new Date(change.timestamp).toISOString(),
      changes: [{
        signalId: change.signalId,
        signalLabel: change.signalLabel,
        from: truncate(change.oldValue),
        to: truncate(change.newValue),
      }],
      branch: summary.currentBranch,
    })),
    branches: Array.from(data.getBranches() as Array<{ id: string; name: string; headNodeId: string }>).map(b => ({
      id: b.id,
      name: b.name,
      nodeCount: 0,
      headNodeId: b.headNodeId,
    })),
    availableCommands: [
      { command: 'getState', description: 'Get current signal values', params: {} },
      { command: 'getTree', description: 'Get branch tree structure', params: { maxDepth: 'number (optional)' } },
      { command: 'navigate', description: 'Navigate to a history node', params: { nodeId: 'string' } },
      { command: 'createBranch', description: 'Create new branch from current head', params: { name: 'string (optional)' } },
      { command: 'switchBranch', description: 'Switch to another branch', params: { branchId: 'string' } },
      { command: 'diff', description: 'Compare two nodes', params: { nodeIdA: 'string', nodeIdB: 'string' } },
      { command: 'explain', description: 'Explain a signal history', params: { signalId: 'string' } },
      { command: 'createScenario', description: 'Create test scenario', params: { name: 'string', steps: 'array' } },
      { command: 'runScenario', description: 'Execute scenario', params: { scenarioId: 'string' } },
      { command: 'exportState', description: 'Export full state as JSON', params: {} },
    ],
  };
}

export function formatDiffForLLM(deltas: Array<{
  signalId: string;
  signalLabel?: string;
  oldValue: unknown;
  newValue: unknown;
}>): string {
  const lines: string[] = ['## State Diff', ''];
  
  for (const delta of deltas) {
    const label = delta.signalLabel ?? delta.signalId;
    lines.push(`### ${label}`);
    lines.push(`- Before: ${JSON.stringify(delta.oldValue)}`);
    lines.push(`- After: ${JSON.stringify(delta.newValue)}`);
    lines.push('');
  }
  
  return lines.join('\n');
}

export function formatTreeForLLM(node: {
  id: string;
  branchId: string;
  branchName: string;
  timestamp: number;
  label?: string;
  deltas: Array<{ signalId: string; signalLabel?: string }>;
  children: unknown[];
}, indent = 0): string {
  const prefix = '  '.repeat(indent);
  const time = new Date(node.timestamp).toLocaleTimeString();
  const changes = node.deltas.map(d => d.signalLabel ?? d.signalId).join(', ');
  const label = node.label ? ` [${node.label}]` : '';
  const changesStr = changes ? ` (${changes})` : '';
  
  let result = `${prefix}${node.id}${label}${changesStr} @ ${time}\n`;
  
  const children = node.children as typeof node[];
  for (const child of children) {
    result += formatTreeForLLM(child, indent + 1);
  }
  
  return result;
}

export function formatScenarioForLLM(scenario: {
  id: string;
  name: string;
  steps: Array<{
    type: string;
    target: string;
    value?: unknown;
  }>;
}): string {
  const lines: string[] = [
    `## Scenario: ${scenario.name}`,
    `ID: ${scenario.id}`,
    '',
    '```',
  ];
  
  for (let i = 0; i < scenario.steps.length; i++) {
    const step = scenario.steps[i];
    lines.push(`${i + 1}. ${step.type}(${step.target}${step.value !== undefined ? `, ${JSON.stringify(step.value)}` : ''})`);
  }
  
  lines.push('```');
  return lines.join('\n');
}