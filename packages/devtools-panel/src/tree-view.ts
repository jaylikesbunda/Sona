import type { TreeNode } from '@untitled/devtools';

export interface TreeViewOptions {
  container: HTMLElement;
  maxDepth?: number;
  onSelect?: (nodeId: string) => void;
}

export function createTreeView(options: TreeViewOptions): {
  update: (tree: TreeNode | null) => void;
  destroy: () => void;
} {
  const { container, maxDepth = 50, onSelect } = options;
  
  let selectedNodeId: string | null = null;

  const handleClick = (e: Event) => {
    const target = e.target as HTMLElement;
    const nodeEl = target.closest('[data-node-id]') as HTMLElement;
    
    if (nodeEl && nodeEl.dataset.nodeId) {
      selectedNodeId = nodeEl.dataset.nodeId;
      if (onSelect) {
        onSelect(selectedNodeId);
      }
      updateSelection();
    }
  };

  container.addEventListener('click', handleClick);

  function updateSelection(): void {
    container.querySelectorAll('[data-node-id]').forEach(el => {
      el.classList.toggle('selected', (el as HTMLElement).dataset.nodeId === selectedNodeId);
    });
  }

  function renderNode(node: TreeNode, depth: number): string {
    const indent = depth * 16;
    const time = new Date(node.timestamp).toLocaleTimeString();
    const isSelected = node.id === selectedNodeId;
    const changes = node.deltas.map(d => d.signalLabel ?? d.signalId).join(', ');
    const label = node.label ? ` [${node.label}]` : '';
    const changesStr = changes ? ` (${changes})` : '';

    let html = `
      <div 
        class="tree-node${isSelected ? ' selected' : ''}${node.isHead ? ' head' : ''}${node.isCurrent ? ' current' : ''}"
        data-node-id="${node.id}"
        style="padding-left: ${indent + 8}px"
      >
        <span class="node-icon">${node.isHead ? '⭐' : node.children.length > 0 ? '📁' : '📄'}</span>
        <span class="node-label">${label}${changesStr}</span>
        <span class="node-time">${time}</span>
        ${node.branchId !== 'main' ? `<span class="branch-badge">${node.branchId}</span>` : ''}
      </div>
    `;

    if (depth < maxDepth) {
      for (const child of node.children) {
        html += renderNode(child, depth + 1);
      }
    }

    return html;
  }

  return {
    update: (tree: TreeNode | null) => {
      if (!tree) {
        container.innerHTML = '<div class="empty-state">No state changes</div>';
        return;
      }
      container.innerHTML = renderNode(tree, 0);
    },
    destroy: () => {
      container.removeEventListener('click', handleClick);
    }
  };
}