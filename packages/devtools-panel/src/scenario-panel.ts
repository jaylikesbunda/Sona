import { createScenario, runScenario, listScenarios, startRecording, stopRecording, deleteScenario as deleteScenarioFn, type Scenario } from '@untitled/devtools';

export interface ScenarioPanelOptions {
  container: HTMLElement;
  onRun?: (scenario: Scenario) => void;
  onRecordStart?: (name: string) => void;
  onRecordStop?: (scenario: Scenario) => void;
}

export function createScenarioPanel(options: ScenarioPanelOptions): {
  update: () => void;
  destroy: () => void;
} {
  const { container, onRun, onRecordStart, onRecordStop } = options;
  let recordingId: string | null = null;

  function render(scenarios: Scenario[]): void {
    const isRecording = recordingId !== null;
    
    container.innerHTML = `
      <div class="scenario-section">
        <input type="text" class="scenario-name-input" placeholder="Scenario name..." value="">
      </div>
      <div class="scenario-section">
        <button class="btn btn-primary recording-btn">
          ${isRecording ? '⏹ Stop Recording' : '⏺ Start Recording'}
        </button>
        ${isRecording ? '<span class="recording-indicator">Recording...</span>' : ''}
      </div>
      <div class="scenario-list">
        ${scenarios.length === 0 ? '<div class="empty-state">No scenarios yet</div>' : ''}
        ${scenarios.map((s: Scenario) => `
          <div class="scenario-item" data-scenario-id="${s.id}">
            <div class="scenario-name">${s.name}</div>
            <div class="scenario-meta">${s.steps.length} steps • Created ${new Date(s.recordedAt ?? Date.now()).toLocaleDateString()}</div>
            <div class="scenario-actions">
              <button class="btn btn-primary btn-small run-btn">▶ Run</button>
              <button class="btn btn-secondary btn-small edit-btn">Edit</button>
              <button class="btn btn-danger btn-small delete-btn">🗑</button>
            </div>
          </div>
        `).join('')}
      </div>
    `;
    
    attachEventListeners();
  }

  function attachEventListeners(): void {
    const recordingBtn = container.querySelector('.recording-btn');
    if (recordingBtn) {
      recordingBtn.addEventListener('click', () => {
        if (recordingId) {
          const scenario = stopRecording();
          if (scenario && onRecordStop) {
            onRecordStop(scenario);
          }
          recordingId = null;
        } else {
          const nameInput = container.querySelector('.scenario-name-input') as HTMLInputElement;
          const name = nameInput?.value?.trim() || `Scenario ${Date.now()}`;
          recordingId = startRecording(name);
          if (onRecordStart) {
            onRecordStart(name);
          }
        }
        update();
      });
    }

    container.querySelectorAll('.run-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const item = (e.target as HTMLElement).closest('.scenario-item') as HTMLElement;
        const scenarioId = item?.dataset.scenarioId;
        if (scenarioId) {
          const success = runScenario(scenarioId);
          if (success && onRun) {
            const scenarios = listScenarios();
            const scenario = scenarios.find((s: Scenario) => s.id === scenarioId);
            if (scenario) onRun(scenario);
          }
        }
      });
    });

    container.querySelectorAll('.delete-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const item = (e.target as HTMLElement).closest('.scenario-item') as HTMLElement;
        const scenarioId = item?.dataset.scenarioId;
        if (scenarioId && confirm('Delete this scenario?')) {
          deleteScenario(scenarioId);
          update();
        }
      });
    });
  }

  function deleteScenario(id: string): boolean {
    const scenarios = listScenarios();
    const scenario = scenarios.find((s: Scenario) => s.id === id);
    if (!scenario) return false;
    deleteScenarioFn(id);
    return true;
  }

  function update(): void {
    const scenarios = listScenarios();
    render(scenarios);
  }

  update();

  return {
    update,
    destroy: () => {
      container.innerHTML = '';
    }
  };
}

export { createScenario, runScenario };