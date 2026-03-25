import type { SignalDelta } from '@untitled/devtools';

export interface DiffViewerOptions {
  container: HTMLElement;
}

export interface DiffData {
  nodeIdA: string;
  nodeIdB: string;
  deltas: SignalDelta[];
}

export function createDiffViewer(options: DiffViewerOptions): {
  show: (data: DiffData) => void;
  clear: () => void;
} {
  const { container } = options;

  function formatValue(value: unknown, maxLength = 100): string {
    const str = typeof value === 'object' ? JSON.stringify(value, null, 2) : String(value);
    return str.length > maxLength ? str.slice(0, maxLength) + '...' : str;
  }

  function renderValue(value: unknown, type: 'old' | 'new'): string {
    const formatted = formatValue(value);
    const className = type === 'new' ? 'diff-add' : 'diff-remove';
    return `<span class="${className}">${formatted}</span>`;
  }

  return {
    show: (data: DiffData) => {
      if (data.deltas.length === 0) {
        container.innerHTML = `
          <div class="diff-empty">
            <p>No differences between states</p>
            <p class="diff-meta">Node A: ${data.nodeIdA}</p>
            <p class="diff-meta">Node B: ${data.nodeIdB}</p>
          </div>
        `;
        return;
      }

      const html = `
        <div class="diff-header">
          <span>Comparing ${data.nodeIdA} → ${data.nodeIdB}</span>
          <span class="diff-count">${data.deltas.length} change${data.deltas.length !== 1 ? 's' : ''}</span>
        </div>
        <div class="diff-content">
          ${data.deltas.map(delta => `
            <div class="delta-item">
              <div class="delta-signal">${delta.signalLabel ?? delta.signalId}</div>
              ${delta.path ? `<div class="delta-path">Path: ${delta.path}</div>` : ''}
              <div class="delta-change">
                <div class="delta-old">
                  <span class="delta-label">Before:</span>
                  ${renderValue(delta.oldValue, 'old')}
                </div>
                <div class="delta-new">
                  <span class="delta-label">After:</span>
                  ${renderValue(delta.newValue, 'new')}
                </div>
              </div>
            </div>
          `).join('')}
        </div>
      `;
      
      container.innerHTML = html;
    },
    clear: () => {
      container.innerHTML = '<div class="empty-state">Select two nodes to compare</div>';
    }
  };
}

export function computeDiff(objA: Record<string, unknown>, objB: Record<string, unknown>): Array<{path: string; oldValue: unknown; newValue: unknown}> {
  const diffs: Array<{path: string; oldValue: unknown; newValue: unknown}> = [];
  
  function compare(a: unknown, b: unknown, path: string): void {
    if (Object.is(a, b)) return;
    
    if (typeof a !== typeof b || Array.isArray(a) !== Array.isArray(b)) {
      diffs.push({ path, oldValue: a, newValue: b });
      return;
    }
    
    if (typeof a !== 'object' || a === null || b === null) {
      diffs.push({ path, oldValue: a, newValue: b });
      return;
    }
    
    const aObj = a as Record<string, unknown>;
    const bObj = b as Record<string, unknown>;
    const allKeys = new Set([...Object.keys(aObj), ...Object.keys(bObj)]);
    
    for (const key of allKeys) {
      const newPath = path ? `${path}.${key}` : key;
      if (!(key in aObj)) {
        diffs.push({ path: newPath, oldValue: undefined, newValue: bObj[key] });
      } else if (!(key in bObj)) {
        diffs.push({ path: newPath, oldValue: aObj[key], newValue: undefined });
      } else {
        compare(aObj[key], bObj[key], newPath);
      }
    }
  }
  
  compare(objA, objB, '');
  return diffs;
}