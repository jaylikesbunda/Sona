import {
  initDevtools,
  getTree,
  getBranches,
  createBranch,
  switchBranch,
  deleteBranch,
  navigateTo,
  diff,
  reconstructState,
  createScenario,
  runScenario,
  listScenarios,
  startRecording,
  stopRecording,
  subscribe,
  getLLMSummary,
  type TreeNode,
  type Branch,
  type Scenario,
} from '@sona/devtools';

export interface DevtoolsPanelOptions {
  container?: HTMLElement;
  position?: 'bottom-right' | 'bottom-left' | 'top-right' | 'top-left';
  width?: number;
  height?: number;
  minimized?: boolean;
  showOnInit?: boolean;
}

let panelInstance: DevtoolsPanel | null = null;

export function initDevtoolsPanel(options: DevtoolsPanelOptions = {}): DevtoolsPanel {
  if (panelInstance) {
    return panelInstance;
  }

  initDevtools();
  panelInstance = new DevtoolsPanel(options);
  return panelInstance;
}

export function getPanel(): DevtoolsPanel | null {
  return panelInstance;
}

export class DevtoolsPanel {
  private container: HTMLElement;
  private shadow: ShadowRoot;
  private options: Required<Pick<DevtoolsPanelOptions, 'position' | 'width' | 'height' | 'minimized' | 'showOnInit'>> & DevtoolsPanelOptions;
  private isVisible: boolean;
  private isMinimized: boolean;
  private selectedBranchId: string | null = null;
  private selectedNodeId: string | null = null;
  private unsubscribes: Array<() => void> = [];
  private recordingScenarioId: string | null = null;

  constructor(options: DevtoolsPanelOptions = {}) {
    this.options = {
      position: options.position ?? 'bottom-right',
      width: options.width ?? 420,
      height: options.height ?? 500,
      minimized: options.minimized ?? false,
      showOnInit: options.showOnInit ?? true,
      container: options.container,
    };

    this.isVisible = this.options.showOnInit ?? true;
    this.isMinimized = this.options.minimized ?? false;

    this.container = options.container ?? this.createContainer();
    this.shadow = this.container.attachShadow({ mode: 'open' });

    this.render();
    this.setupEventListeners();
    this.connectToDevtools();
  }

  private createContainer(): HTMLElement {
    const container = document.createElement('div');
    container.id = 'sona-devtools-panel';
    container.style.cssText = 'position: fixed; z-index: 999999; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;';
    document.body.appendChild(container);
    return container;
  }

  private getPositionStyles(): string {
    switch (this.options.position) {
      case 'bottom-left':
        return 'bottom: 16px; left: 16px; right: auto; top: auto;';
      case 'top-right':
        return 'top: 16px; right: 16px; bottom: auto; left: auto;';
      case 'top-left':
        return 'top: 16px; left: 16px; bottom: auto; right: auto;';
      case 'bottom-right':
      default:
        return 'bottom: 16px; right: 16px; left: auto; top: auto;';
    }
  }

  private render(): void {
    const styles = this.getStyles();
    const html = this.getPanelHTML();

    this.shadow.innerHTML = `<style>${styles}</style>${html}`;
    this.updateViews();
  }

  private getStyles(): string {
    return `
      :host {
        all: initial;
        box-sizing: border-box;
      }
      
      * {
        box-sizing: border-box;
      }
      
      .panel {
        position: fixed;
        ${this.getPositionStyles()}
        width: ${this.options.width}px;
        background: #1e1e2e;
        border-radius: 8px;
        box-shadow: 0 8px 32px rgba(0, 0, 0, 0.4);
        color: #cdd6f4;
        font-size: 13px;
        overflow: hidden;
        display: ${this.isVisible ? 'flex' : 'none'};
        flex-direction: column;
        max-height: 90vh;
      }
      
      .panel.minimized {
        height: auto;
        max-height: 48px;
      }
      
      .panel.hidden {
        display: none;
      }
      
      .header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 12px 16px;
        background: #181825;
        border-bottom: 1px solid #313244;
        cursor: move;
        user-select: none;
      }
      
      .header-title {
        font-weight: 600;
        font-size: 14px;
        display: flex;
        align-items: center;
        gap: 8px;
      }
      
      .header-actions {
        display: flex;
        gap: 4px;
      }
      
      .header-btn {
        background: none;
        border: none;
        color: #6c7086;
        cursor: pointer;
        padding: 4px 8px;
        border-radius: 4px;
        font-size: 12px;
      }
      
      .header-btn:hover {
        background: #313244;
        color: #cdd6f4;
      }
      
      .tabs {
        display: flex;
        background: #181825;
        border-bottom: 1px solid #313244;
      }
      
      .tab {
        padding: 10px 16px;
        background: none;
        border: none;
        color: #6c7086;
        cursor: pointer;
        font-size: 12px;
        border-bottom: 2px solid transparent;
        transition: all 0.15s;
      }
      
      .tab:hover {
        color: #cdd6f4;
      }
      
      .tab.active {
        color: #89b4fa;
        border-bottom-color: #89b4fa;
      }
      
      .content {
        flex: 1;
        overflow: auto;
        min-height: 200px;
      }
      
      .tab-content {
        padding: 16px;
        display: none;
      }
      
      .tab-content.active {
        display: block;
      }
      
      .tree-view {
        font-family: 'Fira Code', 'Consolas', monospace;
        font-size: 12px;
      }
      
      .tree-node {
        display: flex;
        align-items: center;
        padding: 4px 8px;
        margin: 2px 0;
        border-radius: 4px;
        cursor: pointer;
        transition: background 0.1s;
      }
      
      .tree-node:hover {
        background: #313244;
      }
      
      .tree-node.selected {
        background: #45475a;
      }
      
      .tree-node.head {
        color: #a6e3a1;
      }
      
      .tree-node.current {
        background: #45475a;
        border-left: 3px solid #89b4fa;
      }
      
      .node-icon {
        margin-right: 6px;
        color: #6c7086;
      }
      
      .node-label {
        flex: 1;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      
      .node-time {
        color: #6c7086;
        font-size: 11px;
        margin-left: 8px;
      }
      
      .branch-badge {
        display: inline-block;
        padding: 2px 6px;
        background: #45475a;
        border-radius: 4px;
        font-size: 10px;
        margin-left: 8px;
        color: #f5c2e7;
      }
      
      .diff-viewer {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 16px;
      }
      
      .diff-side {
        background: #181825;
        border-radius: 6px;
        overflow: hidden;
      }
      
      .diff-header {
        padding: 8px 12px;
        background: #313244;
        font-weight: 600;
        font-size: 12px;
      }
      
      .diff-content {
        padding: 12px;
        font-family: monospace;
        font-size: 12px;
        max-height: 300px;
        overflow: auto;
      }
      
      .delta-item {
        margin: 8px 0;
        padding: 8px;
        background: #313244;
        border-radius: 4px;
      }
      
      .delta-signal {
        font-weight: 600;
        color: #f9e2af;
        margin-bottom: 4px;
      }
      
      .delta-change {
        font-size: 11px;
      }
      
      .scenario-section {
        margin-bottom: 16px;
      }
      
      .scenario-list {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      
      .scenario-item {
        padding: 12px;
        background: #181825;
        border-radius: 6px;
        border: 1px solid #313244;
      }
      
      .scenario-name {
        font-weight: 600;
        margin-bottom: 4px;
      }
      
      .scenario-steps {
        font-size: 11px;
        color: #6c7086;
      }
      
      .scenario-actions {
        display: flex;
        gap: 8px;
        margin-top: 8px;
      }
      
      .btn {
        padding: 8px 16px;
        border: none;
        border-radius: 6px;
        cursor: pointer;
        font-size: 12px;
        font-weight: 500;
        transition: all 0.15s;
      }
      
      .btn-primary {
        background: #89b4fa;
        color: #1e1e2e;
      }
      
      .btn-primary:hover {
        background: #b4befe;
      }
      
      .btn-secondary {
        background: #313244;
        color: #cdd6f4;
      }
      
      .btn-secondary:hover {
        background: #45475a;
      }
      
      .btn-danger {
        background: #f38ba8;
        color: #1e1e2e;
      }
      
      .btn-danger:hover {
        background: #eba0ac;
      }
      
      .btn-small {
        padding: 4px 10px;
        font-size: 11px;
      }
      
      .input {
        padding: 8px 12px;
        background: #181825;
        border: 1px solid #313244;
        border-radius: 6px;
        color: #cdd6f4;
        font-size: 12px;
        width: 100%;
      }
      
      .input:focus {
        outline: none;
        border-color: #89b4fa;
      }
      
      .state-view {
        font-family: monospace;
        font-size: 12px;
      }
      
      .state-signal {
        padding: 8px 12px;
        margin: 4px 0;
        background: #181825;
        border-radius: 4px;
        border-left: 3px solid #89b4fa;
      }
      
      .state-signal-label {
        color: #f9e2af;
        font-weight: 600;
      }
      
      .state-signal-value {
        color: #a6e3a1;
        margin-top: 4px;
        word-break: break-all;
      }
      
      .summary-view {
        font-size: 12px;
      }
      
      .summary-section {
        margin-bottom: 12px;
      }
      
      .summary-title {
        font-weight: 600;
        color: #89b4fa;
        margin-bottom: 8px;
      }
      
      .empty-state {
        padding: 32px;
        text-align: center;
        color: #6c7086;
      }
      
      .branch-selector {
        display: flex;
        align-items: center;
        gap: 8px;
        margin-bottom: 12px;
      }
      
      .branch-select {
        flex: 1;
        padding: 6px 10px;
        background: #181825;
        border: 1px solid #313244;
        border-radius: 4px;
        color: #cdd6f4;
        font-size: 12px;
      }
      
      .branch-actions {
        display: flex;
        gap: 4px;
      }
      
      @keyframes fadeIn {
        from { opacity: 0; transform: translateY(10px); }
        to { opacity: 1; transform: translateY(0); }
      }
      
      .animate-in {
        animation: fadeIn 0.2s ease-out;
      }
    `;
  }

  private getPanelHTML(): string {
    return `
      <div class="panel ${this.isMinimized ? 'minimized' : ''}">
        <div class="header">
          <div class="header-title">
            <span>🔮</span>
            <span>Sona DevTools</span>
          </div>
          <div class="header-actions">
            <button class="header-btn" data-action="new-branch" title="New Branch">🌿</button>
            <button class="header-btn" data-action="undo" title="Undo">↩️</button>
            <button class="header-btn" data-action="export" title="Export">📤</button>
            <button class="header-btn" data-action="minimize" title="Minimize">−</button>
            <button class="header-btn" data-action="close" title="Close">×</button>
          </div>
        </div>
        
        <div class="tabs">
          <button class="tab active" data-tab="tree">Tree</button>
          <button class="tab" data-tab="state">State</button>
          <button class="tab" data-tab="diff">Diff</button>
          <button class="tab" data-tab="scenarios">Scenarios</button>
          <button class="tab" data-tab="llm">LLM</button>
        </div>
        
        <div class="content">
          <div class="tab-content active" data-content="tree">
            <div class="branch-selector">
              <select class="branch-select" id="branch-select">
                <option value="main">main</option>
              </select>
              <div class="branch-actions">
                <button class="btn btn-secondary btn-small" data-action="new-branch">+ Branch</button>
                <button class="btn btn-secondary btn-small" data-action="delete-branch">Delete</button>
              </div>
            </div>
            <div class="tree-view" id="tree-view">
              <div class="empty-state">No state changes yet</div>
            </div>
          </div>
          
          <div class="tab-content" data-content="state">
            <div class="state-view" id="state-view">
              <div class="empty-state">No signals to display</div>
            </div>
          </div>
          
          <div class="tab-content" data-content="diff">
            <div class="diff-viewer" id="diff-viewer">
              <div class="empty-state">Select two nodes to compare</div>
            </div>
          </div>
          
          <div class="tab-content" data-content="scenarios">
            <div class="scenario-section">
              <input type="text" class="input" id="scenario-name" placeholder="Scenario name...">
            </div>
            <div class="scenario-section">
              <button class="btn btn-primary" id="record-btn" data-action="start-recording">⏺ Start Recording</button>
            </div>
            <div class="scenario-list" id="scenario-list">
              <div class="empty-state">No scenarios yet</div>
            </div>
          </div>
          
          <div class="tab-content" data-content="llm">
            <div class="summary-view" id="llm-summary">
              <div class="empty-state">Loading...</div>
            </div>
            <button class="btn btn-primary" data-action="copy-llm" style="margin-top: 12px;">📋 Copy for LLM</button>
          </div>
        </div>
      </div>
    `;
  }

  private setupEventListeners(): void {
    this.shadow.addEventListener('click', (e: Event) => {
      const target = e.target as HTMLElement;
      const action = target.dataset.action;

      switch (action) {
        case 'minimize':
          this.toggleMinimize();
          break;
        case 'close':
          this.hide();
          break;
        case 'new-branch':
          this.createNewBranch();
          break;
        case 'delete-branch':
          this.deleteCurrentBranch();
          break;
        case 'undo':
          this.undo();
          break;
        case 'export':
          this.exportState();
          break;
        case 'start-recording':
          this.startRecording();
          break;
        case 'stop-recording':
          this.stopRecording();
          break;
        case 'copy-llm':
          this.copyLLMSummary();
          break;
      }

      if (target.classList.contains('tab')) {
        const tab = target.dataset.tab;
        this.switchTab(tab || 'tree');
      }

      if (target.classList.contains('tree-node')) {
        const nodeId = target.dataset.nodeId;
        if (nodeId) {
          this.selectNode(nodeId);
        }
      }

      if (target.classList.contains('scenario-run')) {
        const scenarioId = target.dataset.scenarioId;
        if (scenarioId) {
          this.runScenarioById(scenarioId);
        }
      }
    });

    const branchSelect = this.shadow.getElementById('branch-select');
    if (branchSelect) {
      branchSelect.addEventListener('change', (e: Event) => {
        const select = e.target as HTMLSelectElement;
        this.switchBranchById(select.value);
      });
    }

    this.setupDragAndDrop();
  }

  private setupDragAndDrop(): void {
    const header = this.shadow.querySelector('.header');
    if (!header) return;

    let isDragging = false;
    let startX = 0;
    let startY = 0;
    let startLeft = 0;
    let startTop = 0;

    (header as HTMLElement).addEventListener('mousedown', (e: MouseEvent) => {
      if ((e.target as HTMLElement).classList.contains('header-btn')) return;

      isDragging = true;
      startX = e.clientX;
      startY = e.clientY;

      const rect = this.container.getBoundingClientRect();
      startLeft = rect.left;
      startTop = rect.top;

      e.preventDefault();
    });

    const mouseMoveHandler = (e: MouseEvent) => {
      if (!isDragging) return;

      const deltaX = e.clientX - startX;
      const deltaY = e.clientY - startY;

      this.container.style.left = `${startLeft + deltaX}px`;
      this.container.style.top = `${startTop + deltaY}px`;
      this.container.style.right = 'auto';
      this.container.style.bottom = 'auto';
    };

    const mouseUpHandler = () => {
      isDragging = false;
    };

    document.addEventListener('mousemove', mouseMoveHandler);
    document.addEventListener('mouseup', mouseUpHandler);
  }

  private connectToDevtools(): void {
    const unsub = subscribe((() => {
      this.updateViews();
    }) as () => void);
    this.unsubscribes.push(unsub);
  }

  private updateViews(): void {
    this.updateBranchSelect();
    this.updateTreeView();
    this.updateStateView();
    this.updateLLMSummary();
    this.updateScenarioList();
  }

  private updateBranchSelect(): void {
    const select = this.shadow.getElementById('branch-select') as HTMLSelectElement;
    if (!select) return;

    const branches = getBranches();
    select.innerHTML = branches
      .map((b: Branch) => `<option value="${b.id}" ${b.id === this.selectedBranchId ? 'selected' : ''}>${b.name}</option>`)
      .join('');
  }

  private updateTreeView(): void {
    const container = this.shadow.getElementById('tree-view');
    if (!container) return;

    const tree = getTree(50, this.selectedBranchId || undefined);
    if (!tree) {
      container.innerHTML = '<div class="empty-state">No state changes yet</div>';
      return;
    }

    container.innerHTML = this.renderTreeNode(tree, 0);
  }

  private renderTreeNode(node: TreeNode, depth: number): string {
    const time = new Date(node.timestamp).toLocaleTimeString();
    const isCurrent = node.isCurrent ? 'current' : '';
    const isHead = node.isHead ? 'head' : '';
    const selected = node.id === this.selectedNodeId ? 'selected' : '';
    const changes = node.deltas.map(d => d.signalLabel ?? d.signalId).join(', ');
    const label = node.label ? ` [${node.label}]` : '';
    const changesStr = changes ? ` (${changes})` : '';

    let html = `
      <div class="tree-node ${isCurrent} ${isHead} ${selected}" data-node-id="${node.id}" style="padding-left: ${depth * 16 + 8}px">
        <span class="node-icon">${node.isHead ? '⭐' : node.children.length > 0 ? '📁' : '📄'}</span>
        <span class="node-label">${label}${changesStr}</span>
        <span class="node-time">${time}</span>
        ${node.branchId !== 'main' ? `<span class="branch-badge">${node.branchId}</span>` : ''}
      </div>
    `;

    for (const child of node.children) {
      html += this.renderTreeNode(child, depth + 1);
    }

    return html;
  }

  private updateStateView(): void {
    const container = this.shadow.getElementById('state-view');
    if (!container) return;

    const snap = reconstructState(this.selectedNodeId || 'current');
    if (!snap) {
      container.innerHTML = '<div class="empty-state">No state to display</div>';
      return;
    }

    const signals = Object.entries(snap.values);
    if (signals.length === 0) {
      container.innerHTML = '<div class="empty-state">No signals to display</div>';
      return;
    }

    container.innerHTML = signals
      .map(([id, data]) => {
        const label = (data as { label?: string }).label ?? id;
        const value = (data as { value: unknown }).value;
        return `
          <div class="state-signal">
            <div class="state-signal-label">${label}</div>
            <div class="state-signal-value">${JSON.stringify(value)}</div>
          </div>
        `;
      })
      .join('');
  }

  private updateLLMSummary(): void {
    const container = this.shadow.getElementById('llm-summary');
    if (!container) return;

    try {
      const summary = getLLMSummary();
      const currentState = summary.currentState as Record<string, { label?: string; value: unknown }>;
      container.innerHTML = `
        <div class="summary-view">
          <div class="summary-section">
            <div class="summary-title">📊 Overview</div>
            <div>Signals: ${summary.signalsCount}</div>
            <div>Effects: ${summary.effectsCount}</div>
            <div>Branches: ${summary.branches.length}</div>
            <div>Current: ${summary.currentBranch}</div>
          </div>
          <div class="summary-section">
            <div class="summary-title">📝 Current Signals</div>
            ${Object.entries(currentState)
      .map(([id, data]) => `<div><strong>${data.label ?? id}</strong>: ${JSON.stringify(data.value).slice(0, 50)}</div>`)
      .join('')}
          </div>
          <div class="summary-section">
            <div class="summary-title">🕐 Recent Changes</div>
            ${summary.recentChanges
      .slice(0, 5)
      .map((c: { signalLabel?: string; signalId: string; oldValue: unknown; newValue: unknown }) => `<div>${c.signalLabel ?? c.signalId}: ${JSON.stringify(c.oldValue).slice(0, 30)} → ${JSON.stringify(c.newValue).slice(0, 30)}</div>`)
      .join('')}
          </div>
        </div>
      `;
    } catch {
      container.innerHTML = '<div class="empty-state">Unable to generate summary</div>';
    }
  }

  private updateScenarioList(): void {
    const container = this.shadow.getElementById('scenario-list');
    if (!container) return;

    const scenarios = listScenarios();
    if (scenarios.length === 0) {
      container.innerHTML = '<div class="empty-state">No scenarios yet</div>';
      return;
    }

    container.innerHTML = scenarios
      .map((s: Scenario) => `
        <div class="scenario-item">
          <div class="scenario-name">${s.name}</div>
          <div class="scenario-steps">${s.steps.length} steps</div>
          <div class="scenario-actions">
            <button class="btn btn-primary btn-small scenario-run" data-scenario-id="${s.id}">▶ Run</button>
            <button class="btn btn-secondary btn-small" data-action="delete-scenario" data-scenario-id="${s.id}">🗑</button>
          </div>
        </div>
      `)
      .join('');
  }

  private switchTab(tab: string): void {
    this.shadow.querySelectorAll('.tab').forEach(t => {
      t.classList.toggle('active', t.getAttribute('data-tab') === tab);
    });
    this.shadow.querySelectorAll('.tab-content').forEach(c => {
      c.classList.toggle('active', c.getAttribute('data-content') === tab);
    });
  }

  private toggleMinimize(): void {
    this.isMinimized = !this.isMinimized;
    const panel = this.shadow.querySelector('.panel');
    if (panel) {
      panel.classList.toggle('minimized', this.isMinimized);
    }
  }

  public show(): void {
    this.isVisible = true;
    const panel = this.shadow.querySelector('.panel');
    if (panel) {
      panel.classList.remove('hidden');
    }
  }

  public hide(): void {
    this.isVisible = false;
    const panel = this.shadow.querySelector('.panel');
    if (panel) {
      panel.classList.add('hidden');
    }
  }

  public toggle(): void {
    if (this.isVisible) {
      this.hide();
    } else {
      this.show();
    }
  }

  private selectNode(nodeId: string): void {
    this.selectedNodeId = nodeId;
    navigateTo(nodeId);
    this.updateViews();
  }

  private createNewBranch(): void {
    const name = prompt('Enter branch name:');
    if (name) {
      createBranch(name);
      this.updateViews();
    }
  }

  private deleteCurrentBranch(): void {
    if (this.selectedBranchId && this.selectedBranchId !== 'main') {
      deleteBranch(this.selectedBranchId);
      this.selectedBranchId = 'main';
      this.updateViews();
    }
  }

  private switchBranchById(branchId: string): void {
    this.selectedBranchId = branchId;
    switchBranch(branchId);
    this.updateViews();
  }

  private undo(): void {
    import('@sona/devtools').then(({ undo }) => {
      undo();
      this.updateViews();
    });
  }

  private exportState(): void {
    import('@sona/devtools').then(({ exportState }) => {
      const json = exportState();
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `sona-state-${Date.now()}.json`;
      a.click();
      URL.revokeObjectURL(url);
    });
  }

  private startRecording(): void {
    const nameInput = this.shadow.getElementById('scenario-name') as HTMLInputElement;
    const name = nameInput?.value || `scenario-${Date.now()}`;
    this.recordingScenarioId = startRecording(name);
    
    const recordBtn = this.shadow.getElementById('record-btn');
    if (recordBtn) {
      recordBtn.textContent = '⏹ Stop Recording';
      recordBtn.dataset.action = 'stop-recording';
    }
    this.updateViews();
  }

  private stopRecording(): void {
    stopRecording();
    this.recordingScenarioId = null;
    
    const recordBtn = this.shadow.getElementById('record-btn');
    if (recordBtn) {
      recordBtn.textContent = '⏺ Start Recording';
      recordBtn.dataset.action = 'start-recording';
    }
    this.updateViews();
  }

  private runScenarioById(scenarioId: string): void {
    runScenario(scenarioId);
    this.updateViews();
  }

  private copyLLMSummary(): void {
    const summary = getLLMSummary();
    const text = JSON.stringify(summary, null, 2);
    navigator.clipboard.writeText(text);
    alert('LLM summary copied to clipboard!');
  }

  public destroy(): void {
    this.unsubscribes.forEach(unsub => unsub());
    this.container.remove();
    panelInstance = null;
  }
}