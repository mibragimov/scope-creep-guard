import { Chart } from 'chart.js/auto';

type BaselineTask = { name: string; hours: number };
type Baseline = {
  projectName: string;
  hourlyRate: number;
  budget: number;
  deadline: string;
  tasks: BaselineTask[];
};
type Change = {
  id: string;
  title: string;
  description: string;
  hoursImpact: number;
  dueDate: string;
  urgency: 'low' | 'medium' | 'high';
  status: 'proposed' | 'approved' | 'rejected';
};

type AppState = { baseline: Baseline | null; changes: Change[] };

const state: AppState = JSON.parse(localStorage.getItem('scope-creep-guard') || '{"baseline":null,"changes":[]}');
const pendingTasks: BaselineTask[] = state.baseline?.tasks ?? [];

const baselineForm = document.querySelector<HTMLFormElement>('#baseline-form')!;
const changeForm = document.querySelector<HTMLFormElement>('#change-form')!;
const taskList = document.querySelector<HTMLUListElement>('#task-list')!;
const changeList = document.querySelector<HTMLUListElement>('#change-list')!;
const metrics = document.querySelector<HTMLDivElement>('#metrics')!;
const changeOrder = document.querySelector<HTMLElement>('#change-order')!;
const insightsList = document.querySelector<HTMLUListElement>('#insights')!;
const addTaskBtn = document.querySelector<HTMLButtonElement>('#add-task')!;
const downloadBtn = document.querySelector<HTMLButtonElement>('#download-md')!;
const simHours = document.querySelector<HTMLInputElement>('#sim-hours')!;
const simOutput = document.querySelector<HTMLElement>('#sim-output')!;
const resetDataBtn = document.querySelector<HTMLButtonElement>('#reset-data')!;

const chart = new Chart(document.querySelector<HTMLCanvasElement>('#impact-chart')!, {
  type: 'bar',
  data: {
    labels: ['Baseline Hours', 'Approved Change Hours', 'Projected Total'],
    datasets: [{ label: 'Hours', data: [0, 0, 0], backgroundColor: ['#60a5fa', '#f59e0b', '#22c55e'] }],
  },
  options: { responsive: true, plugins: { legend: { display: false } } },
});

function save() {
  localStorage.setItem('scope-creep-guard', JSON.stringify(state));
}

function baselineHours() {
  return (state.baseline?.tasks || []).reduce((sum, t) => sum + t.hours, 0);
}

function approvedChangeHours() {
  return state.changes.filter(c => c.status === 'approved').reduce((sum, c) => sum + c.hoursImpact, 0);
}

function riskLabel(creepPct: number) {
  if (creepPct < 10) return 'Low';
  if (creepPct < 25) return 'Medium';
  return 'High';
}

function renderTasks() {
  taskList.innerHTML = pendingTasks.length
    ? pendingTasks.map(t => `<li>${t.name} — ${t.hours}h</li>`).join('')
    : '<li>No baseline tasks yet</li>';
}

function renderChanges() {
  const ordered = [...state.changes].sort((a, b) => +new Date(a.dueDate) - +new Date(b.dueDate));
  changeList.innerHTML = ordered.length
    ? ordered
        .map(
          c => `<li><strong>${c.title}</strong><span class="tag ${c.status}">${c.status}</span><br/>${c.description}<br/>+${c.hoursImpact}h • due ${c.dueDate} • urgency ${c.urgency}
          <div class="action-row">
            <button data-id="${c.id}" data-status="approved" type="button">Approve</button>
            <button data-id="${c.id}" data-status="rejected" type="button">Reject</button>
            <button data-id="${c.id}" data-status="proposed" type="button">Mark Proposed</button>
          </div></li>`,
        )
        .join('')
    : '<li>No change requests logged</li>';
}

function renderMetrics() {
  if (!state.baseline) {
    metrics.innerHTML = '<p>Set a baseline to unlock risk metrics.</p>';
    return;
  }

  const baseHours = baselineHours();
  const approvedHours = approvedChangeHours();
  const total = baseHours + approvedHours;
  const creepPct = baseHours ? (approvedHours / baseHours) * 100 : 0;
  const projectedCost = total * state.baseline.hourlyRate;
  const profitDelta = state.baseline.budget - projectedCost;

  metrics.innerHTML = `
    <div class="metric"><div>Scope Creep</div><div class="value">${creepPct.toFixed(1)}%</div><small>${riskLabel(creepPct)} risk</small></div>
    <div class="metric"><div>Projected Cost</div><div class="value">$${projectedCost.toFixed(0)}</div><small>vs budget $${state.baseline.budget}</small></div>
    <div class="metric"><div>Margin Delta</div><div class="value">$${profitDelta.toFixed(0)}</div><small>${profitDelta >= 0 ? 'still profitable' : 'over budget'}</small></div>
    <div class="metric"><div>Deadline Pressure</div><div class="value">${deadlinePressure()}</div><small>based on approved + pending</small></div>
  `;

  chart.data.datasets[0].data = [baseHours, approvedHours, total];
  chart.update();

  simHours.max = String(Math.max(200, Math.round(baseHours * 2)));
  simulate();
}

function deadlinePressure() {
  if (!state.baseline) return '—';
  const deadline = new Date(state.baseline.deadline).getTime();
  const soonestChange = state.changes
    .filter(c => c.status !== 'rejected')
    .map(c => new Date(c.dueDate).getTime())
    .sort((a, b) => a - b)[0];
  if (!soonestChange) return 'Normal';
  const gapDays = Math.round((deadline - soonestChange) / (1000 * 60 * 60 * 24));
  if (gapDays < 0) return 'Critical';
  if (gapDays < 3) return 'Tight';
  return 'Normal';
}

function simulate() {
  if (!state.baseline) {
    simOutput.textContent = 'Create baseline first to run scenarios.';
    return;
  }
  const hypotheticalApproved = Number(simHours.value);
  const baseHours = baselineHours();
  const projectedCost = (baseHours + hypotheticalApproved) * state.baseline.hourlyRate;
  const delta = state.baseline.budget - projectedCost;
  simOutput.textContent = `If approved changes hit ${hypotheticalApproved}h: projected cost $${projectedCost.toFixed(0)}, margin delta $${delta.toFixed(0)}.`;
}

function renderInsights() {
  if (!state.baseline) {
    insightsList.innerHTML = '<li>Define baseline scope first.</li>';
    return;
  }
  const baseHours = baselineHours();
  const approvedHours = approvedChangeHours();
  const creepPct = baseHours ? (approvedHours / baseHours) * 100 : 0;
  const openHighUrgency = state.changes.filter(c => c.urgency === 'high' && c.status !== 'rejected').length;
  const overBudget = (baseHours + approvedHours) * state.baseline.hourlyRate > state.baseline.budget;
  const insights = [
    creepPct > 20 ? 'Scope creep crossed 20%: ask for signed change order before next sprint.' : 'Scope creep under 20%: current control is healthy.',
    openHighUrgency > 0 ? `${openHighUrgency} high-urgency request(s) still open: prioritize triage with the client.` : 'No high-urgency unresolved requests.',
    overBudget ? 'Projected total exceeds budget: renegotiate timeline or reduce change backlog.' : 'Projected total remains within budget.',
  ];
  insightsList.innerHTML = insights.map(i => `<li>${i}</li>`).join('');
}

function renderChangeOrder() {
  if (!state.baseline) {
    changeOrder.textContent = 'Create a project baseline to generate change orders.';
    return;
  }

  const approved = state.changes.filter(c => c.status === 'approved');
  const totalHours = approved.reduce((sum, c) => sum + c.hoursImpact, 0);
  const totalCost = totalHours * state.baseline.hourlyRate;

  changeOrder.textContent = `# Change Order — ${state.baseline.projectName}
Date: ${new Date().toISOString().slice(0, 10)}
Original Deadline: ${state.baseline.deadline}

## Approved Changes
${approved.length ? approved.map((c, i) => `${i + 1}. ${c.title} (+${c.hoursImpact}h)\n   - ${c.description}`).join('\n') : '- None'}

## Financial Impact
- Added Effort: ${totalHours}h
- Billable Change Amount: $${totalCost.toFixed(2)}
- New Projected Total: $${(state.baseline.tasks.reduce((s, t) => s + t.hours, 0) * state.baseline.hourlyRate + totalCost).toFixed(2)}

## Acceptance
Client approval confirms schedule and budget impact for the items listed above.
`;
}

function renderAll() {
  renderTasks();
  renderChanges();
  renderMetrics();
  renderInsights();
  renderChangeOrder();
}

addTaskBtn.addEventListener('click', () => {
  const name = (baselineForm.elements.namedItem('taskName') as HTMLInputElement).value.trim();
  const hours = Number((baselineForm.elements.namedItem('taskHours') as HTMLInputElement).value);
  if (!name || !hours) return;
  pendingTasks.push({ name, hours });
  (baselineForm.elements.namedItem('taskName') as HTMLInputElement).value = '';
  (baselineForm.elements.namedItem('taskHours') as HTMLInputElement).value = '';
  renderTasks();
});

baselineForm.addEventListener('submit', e => {
  e.preventDefault();
  const f = new FormData(baselineForm);
  state.baseline = {
    projectName: String(f.get('projectName')),
    hourlyRate: Number(f.get('hourlyRate')),
    budget: Number(f.get('budget')),
    deadline: String(f.get('deadline')),
    tasks: [...pendingTasks],
  };
  save();
  renderAll();
});

changeForm.addEventListener('submit', e => {
  e.preventDefault();
  const f = new FormData(changeForm);
  const item: Change = {
    id: crypto.randomUUID(),
    title: String(f.get('title')),
    description: String(f.get('description')),
    hoursImpact: Number(f.get('hoursImpact')),
    dueDate: String(f.get('dueDate')),
    urgency: String(f.get('urgency')) as Change['urgency'],
    status: String(f.get('status')) as Change['status'],
  };
  state.changes.unshift(item);
  save();
  changeForm.reset();
  renderAll();
});

downloadBtn.addEventListener('click', () => {
  const blob = new Blob([changeOrder.textContent || ''], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'change-order.md';
  a.click();
  URL.revokeObjectURL(url);
});

changeList.addEventListener('click', e => {
  const target = e.target as HTMLElement;
  if (target.tagName !== 'BUTTON') return;
  const id = target.getAttribute('data-id');
  const status = target.getAttribute('data-status') as Change['status'];
  const item = state.changes.find(c => c.id === id);
  if (!item) return;
  item.status = status;
  save();
  renderAll();
});

simHours.addEventListener('input', simulate);

resetDataBtn.addEventListener('click', () => {
  if (!confirm('Delete all baseline + change data?')) return;
  state.baseline = null;
  state.changes = [];
  pendingTasks.splice(0, pendingTasks.length);
  baselineForm.reset();
  changeForm.reset();
  save();
  renderAll();
});

if (state.baseline) {
  (baselineForm.elements.namedItem('projectName') as HTMLInputElement).value = state.baseline.projectName;
  (baselineForm.elements.namedItem('hourlyRate') as HTMLInputElement).value = String(state.baseline.hourlyRate);
  (baselineForm.elements.namedItem('budget') as HTMLInputElement).value = String(state.baseline.budget);
  (baselineForm.elements.namedItem('deadline') as HTMLInputElement).value = state.baseline.deadline;
}

renderAll();
