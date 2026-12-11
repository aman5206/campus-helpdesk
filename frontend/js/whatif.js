import { el } from './staff.js?v=1.8.0';
import { TEAMS } from './triage.js?v=1.8.0';

export function generatePredictiveOffline(requests, clusters, dismissedIds = new Set()) {
  const alerts = [];

  for (const cluster of clusters) {
    const id = `PRED-REPEAT-${cluster.clusterKey}`;
    const suggestedTeam = cluster.category === 'student' ? 'student' : cluster.category === 'residence' ? 'facilities' : 'network';
    alerts.push({
      id,
      type: 'Repeat-Issue Warning',
      severity: 'Amber',
      title: `This may happen again: ${cluster.zone} · ${cluster.roomOrAsset}`,
      zone: cluster.zone,
      room: cluster.roomOrAsset,
      suggestedTeam,
      suggestedTaskTitle:
        cluster.category === 'student'
          ? `Stock spare ribbons & service ${cluster.roomOrAsset} ID printer`
          : `Inspect floor switch, AP & cabling in ${cluster.zone} ${cluster.roomOrAsset}`,
      reason: `${cluster.count} independent reports hit the same location (${cluster.roomOrAsset}) in one morning shift.`,
      evidence: `Tickets: ${cluster.requestIds.join(', ')} (${cluster.totalAffected} affected)`,
      provenance: 'Sample data',
      dismissed: dismissedIds.has(id)
    });
  }

  const hasC207 = requests.some((r) => r.roomOrAsset === 'C207' && /sparking|smoking|socket/i.test(r.text));
  const hasC204 = requests.some((r) => r.roomOrAsset === 'C204' && /fire alarm|burnt/i.test(r.text));
  if (hasC207 || hasC204) {
    const id = 'PRED-FAILURE-LABS-BLOCK-C';
    alerts.push({
      id,
      type: 'Likely Next Failure',
      severity: 'Red',
      title: 'Inspect all sockets & electrical circuits in Labs Block C',
      zone: 'Labs Block C',
      room: 'Labs Block C (C204-C207)',
      suggestedTeam: 'electrician',
      suggestedTaskTitle: 'Inspect all sockets and MCB panels in Labs Block C',
      reason: 'Sparking socket (C207) and burnt-smell fire alarm (C204) on the same wing indicate shared circuit overload risk.',
      evidence: 'Evidence IDs: M05, M27',
      provenance: 'Sample data',
      dismissed: dismissedIds.has(id)
    });
  }

  const hasLiftTrap = requests.some((r) => /lift/i.test(r.text) && r.review.isP0);
  if (hasLiftTrap) {
    const id = 'PRED-FAILURE-HOSTEL-LIFT';
    alerts.push({
      id,
      type: 'Likely Next Failure',
      severity: 'Red',
      title: 'Lift inspection — Neelkanth Hostel interlock & emergency alarm',
      zone: 'Neelkanth Hostel',
      room: 'Hostel Lift',
      suggestedTeam: 'mechanic',
      suggestedTaskTitle: 'Lift inspection — Neelkanth Hostel interlock, relay & backup power',
      reason: 'Mid-floor lift entrapment indicates door-interlock or relay wear risk on subsequent hostel trips.',
      evidence: 'Evidence IDs: M36',
      provenance: 'Sample data',
      dismissed: dismissedIds.has(id)
    });
  }

  const zoneCounts = {};
  for (const req of requests) {
    if (!zoneCounts[req.zone]) zoneCounts[req.zone] = { total: 0, openHigh: 0, ids: [] };
    zoneCounts[req.zone].total++;
    if (req.review.status !== 'resolved' && req.review.priority === 'high') zoneCounts[req.zone].openHigh++;
    zoneCounts[req.zone].ids.push(req.id);
  }

  for (const [zone, stats] of Object.entries(zoneCounts).sort((a, b) => b[1].openHigh - a[1].openHigh || b[1].total - a[1].total).slice(0, 2)) {
    const id = `PRED-HOTSPOT-${zone.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
    alerts.push({
      id,
      type: 'Hotspot Forecast',
      severity: stats.openHigh > 0 ? 'Red' : 'Amber',
      title: `Hotspot warning: ${zone} likely to see continued complaint volume`,
      zone,
      room: zone,
      suggestedTeam: zone === 'Labs Block C' ? 'labs' : 'facilities',
      suggestedTaskTitle: `Pre-shift walkthrough & preventive check in ${zone}`,
      reason: `${zone} accounts for ${stats.total} requests (${stats.openHigh} open High/P0).`,
      evidence: `Sample IDs: ${stats.ids.slice(0, 5).join(', ')}`,
      provenance: 'Sample data',
      dismissed: dismissedIds.has(id)
    });
  }

  const atRisk = requests.filter((r) => r.review.status !== 'resolved' && !r.sla?.breached && (r.sla?.remainingHours ?? 24) <= (r.sla?.slaHours || 24) * 0.45);
  if (atRisk.length > 0) {
    const id = 'PRED-SLA-EARLY-RISK';
    alerts.push({
      id,
      type: 'SLA Breach Risk',
      severity: 'Amber',
      title: `${atRisk.length} open ticket(s) likely to breach SLA if not prioritized`,
      zone: atRisk[0].zone,
      room: atRisk[0].roomOrAsset || atRisk[0].zone,
      suggestedTeam: atRisk[0].review.team || 'facilities',
      suggestedTaskTitle: `Expedite SLA-at-risk queue (${atRisk.slice(0, 3).map((x) => x.id).join(', ')})`,
      reason: `Remaining SLA window dropped below 45% (${atRisk[0].sla?.timeLeftLabel}).`,
      evidence: `At-risk: ${atRisk.slice(0, 4).map((x) => `${x.id} (${x.sla?.timeLeftLabel})`).join(', ')}`,
      provenance: 'Sample data',
      dismissed: dismissedIds.has(id)
    });
  }

  const examCount = requests.filter((r) => r.review.category === 'exams' || /\bexam\b/i.test(r.text)).length;
  const mult = examCount >= 4 ? 2.5 : 2.0;
  const openCount = requests.filter((r) => r.review.status !== 'resolved').length;
  const peakId = 'PRED-PEAK-LOAD';
  alerts.push({
    id: peakId,
    type: 'Peak-Load Forecast',
    severity: 'Amber',
    title: `Exam-week morning spike forecast: ~${Math.round(openCount * mult)} tickets (${mult}x load)`,
    zone: 'Academic Blocks A/B',
    room: 'Campus-wide',
    suggestedTeam: 'exams',
    suggestedTaskTitle: 'Pre-stage Exam Cell & Network morning shift capacity',
    recommendedMultiplier: mult,
    reason: `Morning shift density + ${examCount} exam-sensitive cases project a ${mult}x surge.`,
    evidence: 'Morning window 07:49-12:55 density + exam tickets',
    provenance: 'Sample data',
    dismissed: dismissedIds.has(peakId)
  });

  return {
    alerts: alerts.filter((a) => !a.dismissed),
    hotspots: zoneCounts,
    provenance: 'Sample data'
  };
}

export function calculateWhatIfOffline(requests, params) {
  const onDutyStaff = Math.max(1, Number(params.onDutyStaff ?? 3));
  const teamCapacityPerShift = Math.max(1, Number(params.teamCapacityPerShift ?? 8));
  const highSlaHours = Math.max(1, Number(params.highSlaHours ?? 4));
  const mediumSlaHours = Math.max(2, Number(params.mediumSlaHours ?? 24));
  const loadMultiplier = Math.min(3, Math.max(1, Number(params.loadMultiplier ?? 1)));

  const open = requests.filter((r) => r.review.status !== 'resolved');
  const scaledTotal = Math.round(open.length * loadMultiplier);
  const highCount = Math.round(open.filter((r) => r.review.priority === 'high').length * loadMultiplier);
  const medCount = Math.round(open.filter((r) => r.review.priority === 'medium').length * loadMultiplier);
  const lowCount = Math.max(0, scaledTotal - highCount - medCount);

  const triageRate = onDutyStaff * 2.5;
  const resolutionRate = (teamCapacityPerShift * 6) / 8;
  const effectiveRatePerHour = Math.max(1, Math.min(triageRate, resolutionRate));

  const backlogClearanceHours = Number((scaledTotal / effectiveRatePerHour).toFixed(1));
  const highQueueHours = Number((highCount / effectiveRatePerHour).toFixed(1));
  const medQueueHours = Number(((highCount + medCount) / effectiveRatePerHour).toFixed(1));

  const highBreaches = highQueueHours > highSlaHours
    ? Math.round(highCount * Math.min(1, (highQueueHours - highSlaHours) / highQueueHours))
    : 0;
  const medBreaches = medQueueHours > mediumSlaHours
    ? Math.round(medCount * Math.min(1, (medQueueHours - mediumSlaHours) / medQueueHours))
    : 0;
  const projectedBreachRatePct = scaledTotal > 0 ? Number((((highBreaches + medBreaches) / scaledTotal) * 100).toFixed(1)) : 0;

  const teamLoad = {};
  for (const r of open) {
    const t = r.review.team || 'unassigned';
    teamLoad[t] = (teamLoad[t] || 0) + loadMultiplier;
  }

  return {
    inputs: { onDutyStaff, teamCapacityPerShift, highSlaHours, mediumSlaHours, loadMultiplier },
    metrics: {
      openTicketsBase: open.length,
      scaledTicketLoad: scaledTotal,
      highCount,
      medCount,
      lowCount,
      effectiveRatePerHour: Number(effectiveRatePerHour.toFixed(1)),
      backlogClearanceHours,
      highBreaches,
      medBreaches,
      projectedBreachRatePct
    },
    teamLoad
  };
}

export function renderWhatIfLab({ container, requests, presetMultiplier = 1, onRunServerWhatIf }) {
  container.replaceChildren();
  const card = el('section', undefined, 'panel-card');
  card.append(
    el('h2', 'What-If / SLA & Staffing Scenario Lab'),
    el('p', 'Adjust on-duty helpdesk staff, receiving-team capacity, SLA targets, and exam-week spike load to forecast backlog clearance and SLA breach risk.', 'muted')
  );

  const state = {
    onDutyStaff: 3,
    teamCapacityPerShift: 8,
    highSlaHours: 4,
    mediumSlaHours: 24,
    loadMultiplier: presetMultiplier || 1
  };

  const sliderGrid = el('div', undefined, 'slider-grid');
  const resultsBox = el('div', undefined, 'summary-strip');
  const teamBox = el('div', undefined, 'panel-card');

  const updateView = async () => {
    let data = await onRunServerWhatIf(state);
    if (!data) data = calculateWhatIfOffline(requests, state);
    const m = data.metrics;

    resultsBox.replaceChildren(
      metricCard('Scaled Ticket Load', m.scaledTicketLoad),
      metricCard('Throughput / Hour', `${m.effectiveRatePerHour} req/h`),
      metricCard('Backlog Clearance', `${m.backlogClearanceHours} hrs`, m.backlogClearanceHours > 16),
      metricCard('SLA Breach Rate', `${m.projectedBreachRatePct}%`, m.projectedBreachRatePct > 15),
      metricCard('High / Med Breaches', `${m.highBreaches} / ${m.medBreaches}`, m.highBreaches > 0)
    );

    teamBox.replaceChildren(el('h3', 'Projected Open Ticket Volume by Team (Unranked)'));
    const tbl = document.createElement('table');
    tbl.className = 'data-table';
    tbl.innerHTML = '<thead><tr><th>Receiving Team</th><th>Projected Load</th><th>Status vs Shift Capacity</th></tr></thead>';
    const tbody = document.createElement('tbody');
    for (const [key, count] of Object.entries(data.teamLoad)) {
      const tr = document.createElement('tr');
      const label = TEAMS[key] || 'Pending Staff Assignment';
      const over = count > state.teamCapacityPerShift;
      tr.innerHTML = `<td>${label}</td><td>${Number(count).toFixed(1)}</td><td>${over ? 'Over capacity — add shift support' : 'Within shift capacity'}</td>`;
      tbody.append(tr);
    }
    tbl.append(tbody);
    teamBox.append(tbl);
  };

  const addSlider = (key, title, min, max, step, unit) => {
    const wrap = el('div', undefined, 'slider-card');
    const header = el('div', undefined, 'p0-banner-head');
    const valSpan = el('strong', `${state[key]}${unit}`);
    header.append(el('span', title), valSpan);

    const input = document.createElement('input');
    input.type = 'range';
    input.min = String(min);
    input.max = String(max);
    input.step = String(step);
    input.value = String(state[key]);
    input.addEventListener('input', () => {
      state[key] = Number(input.value);
      valSpan.textContent = `${state[key]}${unit}`;
      updateView();
    });
    wrap.append(header, input);
    sliderGrid.append(wrap);
  };

  addSlider('onDutyStaff', 'On-duty Helpdesk Staff', 1, 10, 1, ' staff');
  addSlider('teamCapacityPerShift', 'Team Capacity / Shift', 2, 20, 1, ' tickets');
  addSlider('highSlaHours', 'High Priority SLA Target', 1, 12, 1, 'h');
  addSlider('mediumSlaHours', 'Medium Priority SLA Target', 6, 48, 2, 'h');
  addSlider('loadMultiplier', 'Exam-Week Load Multiplier', 1, 3, 0.5, 'x');

  card.append(sliderGrid, resultsBox, teamBox);
  container.append(card);
  updateView();
}

function metricCard(label, value, alert = false) {
  const c = el('div', undefined, `kpi-card${alert ? ' kpi-alert' : ''}`);
  c.append(el('small', label), el('strong', String(value)));
  return c;
}
