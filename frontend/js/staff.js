import { CATEGORIES, PRIORITIES, STATUSES, TEAMS } from './triage.js?v=1.8.0';

export function el(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined && text !== null) node.textContent = text;
  if (className) node.className = className;
  return node;
}

export function fillSelect(select, map, emptyLabel) {
  select.replaceChildren();
  const entries = emptyLabel ? [['', emptyLabel], ...Object.entries(map)] : Object.entries(map);
  for (const [val, label] of entries) {
    const opt = el('option', label);
    opt.value = val;
    select.append(opt);
  }
}

const dateFmt = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric',
  month: 'short',
  hour: 'numeric',
  minute: '2-digit',
  timeZone: 'Asia/Kolkata'
});

export function formatTime(iso) {
  const ms = Date.parse(iso);
  return Number.isNaN(ms) ? iso : dateFmt.format(new Date(ms));
}

export function renderPredictivePanel({
  container,
  predictive,
  preventiveTasks,
  onDismissPrediction,
  onCreatePreventiveTask,
  onOpenWhatIfPreset,
  onMarkTaskDone
}) {
  const alerts = predictive?.alerts || [];
  const tasks = preventiveTasks || [];
  if (alerts.length === 0 && tasks.length === 0) {
    container.hidden = true;
    return;
  }

  container.hidden = false;
  container.replaceChildren();
  const head = el('div', undefined, 'p0-banner-head');
  head.append(
    el('strong', `Predictive Alerts (${alerts.length} rule-based forecasts — no ML training, cited evidence)`),
    el('span', 'Sample data', 'pill')
  );
  container.append(head);

  if (alerts.length > 0) {
    const cards = el('div', undefined, 'cluster-cards');
    for (const alert of alerts) {
      const card = el('div', undefined, 'cluster-card');
      const topRow = el('div', undefined, 'badges');
      topRow.append(
        el('span', alert.type, alert.severity === 'Red' ? 'pill pill-p0' : 'pill pill-waiting'),
        el('span', alert.provenance || 'Sample data', 'pill')
      );
      card.append(
        topRow,
        el('strong', alert.title),
        el('span', `Reason: ${alert.reason}`),
        el('span', `Evidence: ${alert.evidence}`, 'muted')
      );

      const actions = el('div', undefined, 'cluster-actions');
      const taskBtn = el('button', 'Create preventive task', 'primary');
      taskBtn.type = 'button';
      taskBtn.addEventListener('click', () => onCreatePreventiveTask(alert));
      actions.append(taskBtn);

      if (alert.recommendedMultiplier) {
        const whatIfBtn = el('button', `Open in What-If (${alert.recommendedMultiplier}x)`);
        whatIfBtn.type = 'button';
        whatIfBtn.addEventListener('click', () => onOpenWhatIfPreset(alert.recommendedMultiplier));
        actions.append(whatIfBtn);
      }

      const dismissBtn = el('button', 'Dismiss');
      dismissBtn.type = 'button';
      dismissBtn.addEventListener('click', () => onDismissPrediction(alert.id));
      actions.append(dismissBtn);

      card.append(actions);
      cards.append(card);
    }
    container.append(cards);
  }

  if (tasks.length > 0) {
    container.append(el('strong', `Preventive Task List (${tasks.length} scheduled)`));
    const tList = el('div', undefined, 'cluster-cards');
    for (const t of tasks) {
      const tc = el('div', undefined, 'cluster-card');
      tc.append(
        el('strong', `${t.title} [${t.status}]`),
        el('span', `Team: ${TEAMS[t.team] || t.team} · Zone: ${t.zone} · ${t.provenance || 'Sample data'}`, 'muted'),
        el('span', t.evidence, 'row-meta')
      );
      if (t.status !== 'Done') {
        const doneBtn = el('button', 'Mark Preventive Task Done');
        doneBtn.type = 'button';
        doneBtn.addEventListener('click', () => onMarkTaskDone(t.id));
        tc.append(doneBtn);
      } else {
        tc.append(el('span', `Completed by ${t.completedBy}`, 'row-meta'));
      }
      tList.append(tc);
    }
    container.append(tList);
  }
}

export function renderSummaryAndClusters({
  summaryContainer,
  p0Container,
  clusterContainer,
  requests,
  clusters,
  onSelectRequest,
  onBulkCluster
}) {
  const openCount = requests.filter((r) => r.review.status !== 'resolved').length;
  const p0Open = requests.filter((r) => r.review.isP0 && r.review.status !== 'resolved');
  const breached = requests.filter((r) => r.sla?.breached);
  const willBreachToday = requests.filter((r) => r.review.status !== 'resolved' && r.sla?.riskLevel === 'High');

  summaryContainer.hidden = false;
  summaryContainer.replaceChildren(
    kpiCard('Total Tickets', requests.length),
    kpiCard('Open Queue', openCount),
    kpiCard('P0 Escalations', p0Open.length, p0Open.length > 0),
    kpiCard('Will Breach Today', willBreachToday.length, willBreachToday.length > 0),
    kpiCard('SLA Breached', breached.length, breached.length > 0),
    kpiCard('Repeat-Room Clusters', clusters.length)
  );

  if (p0Open.length > 0) {
    p0Container.hidden = false;
    p0Container.replaceChildren();
    const head = el('div', undefined, 'p0-banner-head');
    head.append(
      el('strong', `P0 Escalation Queue (${p0Open.length} life-safety / exam / reopened emergencies pinned at top — auto-notified directly)`),
      el('span', 'SLA: High 4h · Auto-escalates in 5m (P0) / 15m (High) if unacknowledged', 'muted')
    );
    const chips = el('div', undefined, 'p0-list');
    for (const item of p0Open) {
      const btn = el('button', `${item.id} · ${item.roomOrAsset || item.zone} (${item.sla?.timeLeftLabel || 'P0'}) — ${item.subject.slice(0, 42)}`, 'p0-chip');
      btn.type = 'button';
      btn.addEventListener('click', () => onSelectRequest(item.id));
      chips.append(btn);
    }
    p0Container.append(head, chips);
  } else {
    p0Container.hidden = true;
  }

  if (clusters.length > 0) {
    clusterContainer.hidden = false;
    clusterContainer.replaceChildren();
    clusterContainer.append(el('strong', `Repeat-Room Incident Clusters (${clusters.length} detected — distinct rooms kept separate)`));
    const cards = el('div', undefined, 'cluster-cards');
    for (const cluster of clusters) {
      const card = el('div', undefined, 'cluster-card');
      card.append(
        el('strong', `${cluster.zone} · ${cluster.roomOrAsset} (${cluster.count} reports)`),
        el('span', `Tickets: ${cluster.requestIds.join(', ')} · Affected: ${cluster.totalAffected}`, 'muted'),
        el('span', cluster.sampleSubject)
      );
      const actions = el('div', undefined, 'cluster-actions');
      const assignBtn = el('button', cluster.allResolved ? 'Cluster Resolved' : 'Bulk Assign Cluster', 'primary');
      assignBtn.type = 'button';
      assignBtn.disabled = cluster.allResolved;
      assignBtn.addEventListener('click', () => onBulkCluster(cluster, 'assign'));

      const resolveBtn = el('button', 'Bulk Resolve');
      resolveBtn.type = 'button';
      resolveBtn.disabled = cluster.allResolved;
      resolveBtn.addEventListener('click', () => onBulkCluster(cluster, 'resolve'));

      actions.append(assignBtn, resolveBtn);
      card.append(actions);
      cards.append(card);
    }
    clusterContainer.append(cards);
  } else {
    clusterContainer.hidden = true;
  }
}

function kpiCard(label, value, alert = false) {
  const card = el('div', undefined, `kpi-card${alert ? ' kpi-alert' : ''}`);
  card.append(el('small', label), el('strong', String(value)));
  return card;
}

export function renderRequestList(container, requests, selectedId, role, onSelect) {
  container.replaceChildren();
  if (!requests.length) {
    container.append(el('p', 'No data yet — zero matching tickets.', 'empty'));
    return;
  }
  for (const req of requests) {
    const row = el('button', undefined, 'request-row');
    row.type = 'button';
    row.dataset.id = req.id;
    row.setAttribute('aria-current', String(req.id === selectedId));
    row.addEventListener('click', () => onSelect(req.id));

    const metaText = `${req.id} · ${role === 'Student' ? formatTime(req.receivedAt) : req.sender} · ${req.roomOrAsset || req.zone}`;
    const badges = el('span', undefined, 'badges');
    badges.append(el('span', STATUSES[req.review.status] || req.review.status, `pill pill-${req.review.status}`));

    if (req.review.isP0) badges.append(el('span', 'P0', 'pill pill-p0'));
    if (req.review.directNotified) badges.append(el('span', 'Notified directly', 'pill pill-assigned'));
    if (req.review.escalatedToSenior) badges.append(el('span', 'Senior Escalation', 'pill pill-breach'));
    if (role !== 'Student' && req.review.priority) {
      badges.append(el('span', PRIORITIES[req.review.priority] || req.review.priority, `pill priority-${req.review.priority}`));
    }
    if (role !== 'Student' && req.review.status !== 'resolved' && req.sla?.riskLevel) {
      badges.append(el('span', `Risk: ${req.sla.riskLevel}`, req.sla.riskLevel === 'High' ? 'pill pill-breach' : 'pill'));
    }
    if (req.sla?.breached) {
      badges.append(el('span', `SLA: ${req.sla.timeLeftLabel}`, 'pill pill-breach'));
    } else if (req.review.status !== 'resolved' && req.sla?.timeLeftLabel) {
      badges.append(el('span', `SLA: ${req.sla.timeLeftLabel}`, 'pill'));
    }
    if (req.clusterInfo) {
      badges.append(el('span', `Cluster ×${req.clusterInfo.count}`, 'pill pill-cluster'));
    }
    if (req.meTooCount > 1) {
      badges.append(el('span', `+${req.meTooCount - 1} Me Too`, 'pill'));
    }

    row.append(el('span', metaText, 'row-meta'), el('strong', req.subject), badges);
    container.append(row);
  }
}

function buildSlaCalculatorBox(request) {
  const box = el('section', undefined, 'assistant');
  box.append(
    el('h3', 'SLA Time Calculator'),
    el(
      'p',
      `Received: ${formatTime(request.receivedAt)} · SLA Window: ${request.sla?.slaHours || 24}h · Due: ${formatTime(request.slaDueAt)} · Status: ${request.sla?.timeLeftLabel || 'Active'}${request.sla?.breached ? ' (AUTO-ESCALATED)' : ''}`
    )
  );
  return box;
}

export function renderStaffTicket({
  container,
  request,
  userRole = 'Staff',
  simulateOffline,
  onSuggest,
  onSaveReview,
  onSendUpdate,
  onDispatchP0,
  onSimulateEscalation,
  onSaveWardenNote
}) {
  container.replaceChildren();
  if (!request) {
    container.append(el('p', 'Select a request from the queue to review triage, direct notifications, handoff, and audit log.', 'empty'));
    return;
  }

  const head = el('header', undefined, 'ticket-head');
  const meta = el('div', undefined, 'ticket-meta');
  meta.append(el('span', request.id), el('span', STATUSES[request.review.status] || request.review.status, `pill pill-${request.review.status}`));
  if (request.review.isP0) meta.append(el('span', 'P0 ESCALATION', 'pill pill-p0'));
  if (request.review.hostelAlert) meta.append(el('span', 'HOSTEL-LEVEL ALERT', 'pill pill-breach'));
  if (request.review.directNotified) meta.append(el('span', 'Notified directly — no approval needed', 'pill pill-assigned'));
  if (request.review.escalatedToSenior) meta.append(el('span', 'ESCALATED TO SENIOR / WARDEN', 'pill pill-breach'));
  if (request.sla?.breached) meta.append(el('span', `SLA BREACHED (${request.sla.timeLeftLabel})`, 'pill pill-breach'));
  if (request.clusterInfo) meta.append(el('span', `Repeat Room Cluster (${request.clusterInfo.requestIds.join(', ')})`, 'pill pill-cluster'));

  head.append(
    meta,
    el('h2', request.subject),
    el('p', `${request.sender} · ${request.channel} · ${formatTime(request.receivedAt)} · Affected: ${request.meTooCount || 1}`, 'muted')
  );

  const original = el('section', undefined, 'request-body');
  original.append(el('h3', 'Original report'));
  if (request.location) original.append(el('p', `Detected location: ${request.location}`, 'location'));
  if (request.mapX !== null && request.mapX !== undefined) {
    original.append(el('p', `Marked Map Pin: ${request.building || request.zone} (x: ${Math.round(request.mapX)}, y: ${Math.round(request.mapY)})`, 'row-meta'));
  }
  original.append(el('p', request.text, 'original'));
  if (request.photoData) {
    const img = document.createElement('img');
    img.src = request.photoData;
    img.alt = 'Student attached photo';
    img.className = 'photo-preview';
    original.append(img);
  }
  if (request.workerPhotoData) {
    original.append(el('h3', 'Worker Photo Proof'));
    const wImg = document.createElement('img');
    wImg.src = request.workerPhotoData;
    wImg.alt = 'Worker completion photo proof';
    wImg.className = 'photo-preview';
    original.append(wImg);
  }

  container.append(head, original, buildSlaCalculatorBox(request));

  if (request.review.directNotified) {
    const directBanner = el('section', undefined, 'p0-banner');
    directBanner.append(
      el('strong', 'Notified directly — no approval needed'),
      el('p', `Auto-dispatched to ${TEAMS[request.review.team] || request.review.team} (${request.review.fieldPerson || 'Field Technician'}, ETA ~${request.review.etaMinutes || 10} mins). Staff can review and correct routing below if needed.`)
    );
    const escCheckBtn = el('button', 'Check / Simulate 5m P0 Timeout Auto-Escalation');
    escCheckBtn.type = 'button';
    escCheckBtn.addEventListener('click', () => onSimulateEscalation(request.id));
    directBanner.append(escCheckBtn);
    container.append(directBanner);
  }

  const categoryNames = Object.fromEntries(Object.entries(CATEGORIES).map(([k, v]) => [k, v.label]));
  const reviewForm = el('form', undefined, 'review-form');
  const grid = el('div', undefined, 'review-fields');
  const catSel = el('select');
  catSel.name = 'category';
  fillSelect(catSel, categoryNames, 'Choose category');
  catSel.value = request.review.category || '';

  const prioSel = el('select');
  prioSel.name = 'priority';
  fillSelect(prioSel, PRIORITIES, 'Choose priority');
  prioSel.value = request.review.priority || '';

  const teamSel = el('select');
  teamSel.name = 'team';
  fillSelect(teamSel, TEAMS, 'Unassigned');
  teamSel.value = request.review.team || '';

  const handoffBox = el('textarea');
  handoffBox.name = 'handoff';
  handoffBox.rows = 3;
  handoffBox.maxLength = 1200;
  handoffBox.value = request.review.handoff || '';
  handoffBox.placeholder = 'What to do, exact room/location, by when (SLA), and who to contact. Never truncated.';

  // Task 1: Selecting Category = Hostel Warden auto-routes to Warden & prepares full handoff if empty
  catSel.addEventListener('change', () => {
    if (catSel.value === 'warden') {
      teamSel.value = 'warden';
      if (!handoffBox.value.trim()) {
        const loc = request.location || request.roomOrAsset || request.zone || 'Hostel Block';
        const slaHours = prioSel.value === 'high' ? 4 : prioSel.value === 'low' ? 72 : 24;
        handoffBox.value = `What to do: Hostel Warden review and resolve "${request.subject}". Location: ${loc}. By when: Within ${slaHours}h SLA. Who to contact: Reporter ${request.sender} via Hostel Warden Office (ext. 3301).`;
      }
    }
  });

  const statusSel = el('select');
  statusSel.name = 'status';
  const editableStatuses =
    userRole === 'warden'
      ? Object.fromEntries(Object.entries(STATUSES).filter(([k]) => k !== 'resolved' && k !== 'pending_confirmation'))
      : STATUSES;
  fillSelect(statusSel, editableStatuses);
  statusSel.value = editableStatuses[request.review.status] ? request.review.status : 'assigned';

  grid.append(
    labeled('Category', catSel),
    labeled('Priority', prioSel),
    labeled('Assign / Correct Team', teamSel),
    labeled('Status', statusSel)
  );

  const p0CheckWrap = document.createElement('label');
  p0CheckWrap.style.display = 'flex';
  p0CheckWrap.style.alignItems = 'center';
  p0CheckWrap.style.gap = '.45rem';
  const p0Check = document.createElement('input');
  p0Check.type = 'checkbox';
  p0Check.name = 'isP0';
  p0Check.style.width = 'auto';
  p0Check.checked = Boolean(request.review.isP0);
  p0CheckWrap.append(p0Check, document.createTextNode('Pin as P0 Emergency (Life-safety / Exam tomorrow)'));

  const saveBtn = el('button', request.review.directNotified ? 'Save Routing Correction' : 'Approve & Notify Team', 'primary');
  saveBtn.type = 'submit';
  reviewForm.append(
    el('h3', request.review.directNotified ? 'Post-Dispatch Staff Review & Correction' : 'Staff Review, Override & Routing'),
    grid,
    p0CheckWrap,
    labeled('Structured Team Handoff (non-truncated)', handoffBox),
    saveBtn
  );

  const replyForm = el('form', undefined, 'reply-form');
  const replyBox = el('textarea');
  replyBox.name = 'reply';
  replyBox.rows = 2;
  replyBox.maxLength = 1200;
  replyBox.required = true;
  replyBox.placeholder = 'Send a status update to the student.';
  const sendBtn = el('button', 'Send student update');
  sendBtn.type = 'submit';
  replyForm.append(labeled('Reply to student', replyBox), sendBtn);
  replyForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const txt = replyBox.value.trim();
    if (txt) onSendUpdate(txt);
  });

  const aiPanel = el('section', undefined, 'assistant');
  const aiHead = el('div', undefined, 'assistant-head');
  aiHead.append(
    el('h3', 'AI Triage Assistant (Rule Engine + Evidence)'),
    el('span', simulateOffline ? 'SIMULATED OFFLINE — MANUAL FALLBACK' : 'Online · Evidence-cited', 'assistant-label')
  );
  const aiStatus = el('p', '', 'assistant-result');
  const draftArea = el('div', undefined, 'draft-area');
  const aiActions = el('div', undefined, 'assistant-actions');
  const genBtn = el('button', 'Generate AI Triage Draft', 'assistant-button');
  genBtn.type = 'button';

  const renderSuggestionPreview = (sug) => {
    draftArea.replaceChildren();
    if (!sug || !sug.category) return;
    const dl = el('dl', undefined, 'recommendation');
    const items = [
      ['Category', sug.categoryLabel || categoryNames[sug.category]],
      ['Priority', `${PRIORITIES[sug.priority] || sug.priority}${sug.isP0 ? ' (P0)' : ''}${sug.safetyModeLocked ? ' [Safety Lock]' : ''}`],
      ['AI Rec. Team', `${sug.departmentLabel || TEAMS[sug.team]} (${sug.fieldPerson || 'Duty Tech'})`],
      ['Assigned Team', request.review.team ? `${TEAMS[request.review.team] || request.review.team}` : 'Pending human approval'],
      ['Confidence & Latency', `${Math.round((sug.confidence || 0.8) * 100)}% · ${sug.latencyMs ?? '<1'} ms · Mode: ${sug.routeMode || 'staff_approval'}`],
      ['Pipeline Trace', (sug.pipelineStages || []).join(' -> ') || '6-stage rule pipeline'],
      ['Reason', sug.reason],
      ['Evidence & Citation', `Tokens: ${(sug.evidence?.matchedTokens || []).join(', ') || 'none'} | Room: ${sug.evidence?.extractedRoom || 'none'} | Cited: ${sug.evidence?.citedOffice || 'Campus Directory'} (verified ${sug.evidence?.lastVerified || '2026-12-01'})`],
      ['KB Match', sug.kbSuggestion ? `${sug.kbSuggestion.id}: ${sug.kbSuggestion.title}` : 'None'],
      ['Handoff', sug.handoff]
    ];
    for (const [k, v] of items) {
      dl.append(el('dt', k), el('dd', v || '—'));
    }
    const applyBtn = el('button', 'Use Draft in Review Form', 'primary');
    applyBtn.type = 'button';
    applyBtn.addEventListener('click', () => {
      if (sug.category) catSel.value = sug.category;
      if (sug.priority) prioSel.value = sug.priority;
      if (sug.team) teamSel.value = sug.team;
      p0Check.checked = Boolean(sug.isP0);
      handoffBox.value = sug.handoff || '';
      if (sug.reply) replyBox.value = sug.reply;
      statusSel.value = 'assigned';
      aiStatus.textContent = 'AI draft applied to review fields. Review and save when ready.';
    });
    draftArea.append(dl, applyBtn);
  };

  if (request.aiSuggestion?.category && !simulateOffline) {
    renderSuggestionPreview(request.aiSuggestion);
  }

  genBtn.addEventListener('click', async () => {
    genBtn.disabled = true;
    aiStatus.textContent = 'Running triage engine...';
    const result = await onSuggest(request);
    genBtn.disabled = false;
    if (result?.unavailable) {
      draftArea.replaceChildren();
      aiStatus.textContent = result.message || 'AI assistant is offline. Continue with manual routing below.';
    } else if (result?.suggestion) {
      aiStatus.textContent = `Triage computed via ${result.suggestion.source}. Review evidence below.`;
      renderSuggestionPreview(result.suggestion);
    }
  });

  aiActions.append(genBtn);
  aiPanel.append(
    aiHead,
    el('p', 'Review extracted room, timing, specialist team, and evidence triggers. If AI is offline, assign manually below.'),
    aiActions,
    aiStatus,
    draftArea
  );

  reviewForm.addEventListener('submit', (e) => {
    e.preventDefault();
    onSaveReview({
      category: catSel.value,
      priority: prioSel.value,
      isP0: p0Check.checked,
      team: teamSel.value,
      status: statusSel.value,
      handoff: handoffBox.value.trim(),
      manualMode: simulateOffline
    });
  });

  const dispatchBox = el('section', undefined, 'dispatch-box');
  dispatchBox.append(el('h3', 'P0 Emergency Dispatch Log (Security / Medical / Warden)'));
  const dispatchRow = el('div', undefined, 'cluster-actions');
  for (const unit of ['Security', 'Medical', 'Warden']) {
    const dBtn = el('button', `Dispatch ${unit}`, 'danger-btn');
    dBtn.type = 'button';
    dBtn.addEventListener('click', () => onDispatchP0(request.id, unit));
    dispatchRow.append(dBtn);
  }
  dispatchBox.append(dispatchRow);
  if (request.review.dispatches?.length) {
    for (const d of request.review.dispatches) {
      const item = el('article', undefined, 'update');
      item.append(el('p', `${d.targetUnit} · Dispatched by ${d.dispatchedBy} · ${formatTime(d.dispatchedAt)}`, 'row-meta'), el('p', d.notes));
      dispatchBox.append(item);
    }
  } else {
    dispatchBox.append(el('p', 'No manual extra dispatches recorded yet.', 'muted'));
  }

  const notifSec = el('section', undefined, 'thread');
  notifSec.append(el('h3', 'Notification Log (Who Was Notified, When & Acknowledgment)'));
  if (!request.review.notifications?.length) {
    notifSec.append(el('p', 'No notifications sent yet (awaiting staff approval for Low/Medium case).', 'muted'));
  } else {
    for (const n of request.review.notifications) {
      const art = el('article', undefined, 'update');
      const ackLabel = n.acknowledged ? `Acknowledged by ${n.acknowledgedBy} at ${formatTime(n.acknowledgedAt)}` : 'Unacknowledged';
      art.append(
        el('p', `[${n.notificationType}] ${n.recipientName || TEAMS[n.team] || n.team} · ${formatTime(n.at)} · ${ackLabel}`, 'row-meta'),
        el('p', n.message)
      );
      notifSec.append(art);
    }
  }

  const thread = el('section', undefined, 'thread');
  thread.append(el('h3', 'Student Updates'));
  if (!request.review.updates?.length) {
    thread.append(el('p', 'No updates sent yet.', 'muted'));
  } else {
    for (const u of request.review.updates) {
      const art = el('article', undefined, 'update');
      art.append(el('p', `${u.author} (${u.role}) · ${formatTime(u.at)}`, 'row-meta'), el('p', u.text));
      thread.append(art);
    }
  }

  const auditSec = el('section', undefined, 'thread');
  auditSec.append(el('h3', 'Audit Log (AI Suggested -> Direct Notify / Staff Reviewed -> Acknowledged -> Team Done -> Student Confirmed)'));
  for (const log of request.review.auditLogs || []) {
    const art = el('article', undefined, 'update');
    art.append(el('p', `[${log.stage}] ${log.actorName} · ${formatTime(log.at)}`, 'row-meta'), el('p', log.details));
    auditSec.append(art);
  }

  const similarSec = el('section', undefined, 'thread');
  similarSec.append(el('h3', 'Similar / Past Room Tickets'));
  if (!request.similarTickets?.length) {
    similarSec.append(el('p', 'No prior tickets matched for this room or category.', 'muted'));
  } else {
    for (const s of request.similarTickets) {
      const art = el('article', undefined, 'update');
      art.append(
        el('p', `${s.id} · ${s.roomOrAsset} · Status: ${s.status}`, 'row-meta'),
        el('p', `${s.subject}${s.resolutionNote ? ' — Fix: ' + s.resolutionNote : ''}`)
      );
      similarSec.append(art);
    }
  }

  if (userRole === 'warden') {
    const wardenBox = el('section', undefined, 'assistant');
    wardenBox.append(
      el('h3', 'Warden Controls & Private Notes (Hostel Oversight)'),
      el('p', 'Escalate hostel/P0 tickets, mark hostel-level alerts, and save private notes (isolated from other wardens). Only the reporting student can close a ticket.', 'muted')
    );

    const alertBtn = el(
      'button',
      request.review.hostelAlert ? 'Clear Hostel-Level Alert' : 'Mark Hostel-Level Alert',
      request.review.hostelAlert ? '' : 'danger-btn'
    );
    alertBtn.type = 'button';
    alertBtn.addEventListener('click', () => {
      if (onSaveWardenNote) onSaveWardenNote(request.id, '', !request.review.hostelAlert);
    });
    wardenBox.append(alertBtn);

    const noteForm = el('form', undefined, 'reply-form');
    const noteIn = el('textarea');
    noteIn.rows = 2;
    noteIn.maxLength = 800;
    noteIn.placeholder = 'Private warden note (only visible to you)...';
    const noteBtn = el('button', 'Save Private Warden Note', 'primary');
    noteBtn.type = 'submit';
    noteForm.append(labeled('Private Note', noteIn), noteBtn);
    noteForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const txt = noteIn.value.trim();
      if (txt && onSaveWardenNote) onSaveWardenNote(request.id, txt, null);
    });
    wardenBox.append(noteForm);

    const privNotes = request.wardenPrivateNotes || [];
    if (privNotes.length > 0) {
      for (const pn of privNotes) {
        const art = el('article', undefined, 'update');
        art.append(el('p', `Your Private Note · ${formatTime(pn.at)}`, 'row-meta'), el('p', pn.note));
        wardenBox.append(art);
      }
    }
    container.append(wardenBox, dispatchBox, notifSec, similarSec, thread, auditSec);
  } else {
    container.append(aiPanel, reviewForm, dispatchBox, notifSec, similarSec, thread, auditSec);
  }
}

export function renderStudentTicket(container, request, onConfirmFix, onEmergencyHelp) {
  container.replaceChildren();
  if (!request) {
    container.append(el('p', 'Select a request to view its live status, SLA timer, and updates.', 'empty'));
    return;
  }
  const head = el('header', undefined, 'ticket-head');
  const meta = el('div', undefined, 'ticket-meta');
  meta.append(el('span', request.id), el('span', STATUSES[request.review.status] || request.review.status, `pill pill-${request.review.status}`));
  if (request.review.isP0) meta.append(el('span', 'P0 EMERGENCY', 'pill pill-p0'));
  if (request.review.directNotified) meta.append(el('span', 'Notified directly — no approval needed', 'pill pill-assigned'));
  if (request.sla?.timeLeftLabel) meta.append(el('span', `SLA: ${request.sla.timeLeftLabel}`, request.sla.breached ? 'pill pill-breach' : 'pill'));
  head.append(meta, el('h2', request.subject), el('p', `${request.sender} · ${request.channel} · ${formatTime(request.receivedAt)}`, 'muted'));

  container.append(head);

  if (request.review.isP0 && request.review.status !== 'resolved') {
    const teamLabel = TEAMS[request.review.team] || 'Campus Emergency Response';
    const person = request.review.fieldPerson || 'Duty Technician';
    const eta = request.review.etaMinutes || 5;
    const liveBox = el('section', undefined, 'p0-banner');
    liveBox.append(
      el('h3', `Help is on the way — ${teamLabel}, ${person}, ETA ~${eta} mins`),
      el('p', 'Your P0 emergency bypassed staff queue delays and notified the response team directly.')
    );
    const helpBtn = el('button', 'Emergency Help — Ping Security & Warden Now', 'danger-btn');
    helpBtn.type = 'button';
    helpBtn.addEventListener('click', () => onEmergencyHelp(request.id));
    liveBox.append(helpBtn);
    container.append(liveBox);
  }

  const body = el('section', undefined, 'request-body');
  body.append(el('h3', 'Original report'));
  if (request.location) body.append(el('p', request.location, 'location'));
  body.append(el('p', request.text, 'original'));
  if (request.photoData) {
    const img = document.createElement('img');
    img.src = request.photoData;
    img.alt = 'Attached issue photo';
    img.className = 'photo-preview';
    body.append(img);
  }

  const routing = el('section', undefined, 'request-body');
  routing.append(
    el('h3', 'Routing & SLA Status'),
    el('p', request.review.team ? `Assigned to ${TEAMS[request.review.team] || request.review.team}` : 'Pending review by Helpdesk Staff', 'owner')
  );
  if (request.review.resolutionNote) {
    routing.append(el('p', `Team work summary: ${request.review.resolutionNote}`));
  }
  if (request.workerPhotoData) {
    routing.append(el('h3', 'Worker Completion Photo Proof'));
    const wImg = document.createElement('img');
    wImg.src = request.workerPhotoData;
    wImg.alt = 'Worker completion proof';
    wImg.className = 'photo-preview';
    routing.append(wImg);
  }

  container.append(body, routing);

  if (request.review.status === 'pending_confirmation') {
    const confirmBox = el('section', undefined, 'p0-banner');
    confirmBox.append(
      el('h3', 'Confirm Fix Before Ticket Closes'),
      el('p', 'The assigned team marked this work as Done. Please verify whether your problem is actually fixed:')
    );
    const feedbackInput = document.createElement('input');
    feedbackInput.type = 'text';
    feedbackInput.placeholder = 'Optional note (e.g., speed tested or still dropping)';

    const btnRow = el('div', undefined, 'cluster-actions');
    const yesBtn = el('button', 'Yes, it is fixed', 'primary');
    yesBtn.type = 'button';
    yesBtn.addEventListener('click', () => onConfirmFix(request.id, true, feedbackInput.value));

    const noBtn = el('button', 'No, still not fixed (Reopen & Escalate)', 'danger-btn');
    noBtn.type = 'button';
    noBtn.addEventListener('click', () => onConfirmFix(request.id, false, feedbackInput.value));

    btnRow.append(yesBtn, noBtn);
    confirmBox.append(feedbackInput, btnRow);
    container.append(confirmBox);
  }

  const thread = el('section', undefined, 'thread');
  thread.append(el('h3', 'Live Status Timeline & Updates'));
  if (!request.review.updates?.length) {
    thread.append(el('p', 'No updates sent yet.', 'muted'));
  } else {
    for (const u of request.review.updates) {
      const art = el('article', undefined, 'update');
      art.append(el('p', `${u.author} · ${formatTime(u.at)}`, 'row-meta'), el('p', u.text));
      thread.append(art);
    }
  }
  for (const log of request.review.auditLogs || []) {
    const art = el('article', undefined, 'update');
    art.append(el('p', `[${log.stage}] ${formatTime(log.at)}`, 'row-meta'), el('p', log.details));
    thread.append(art);
  }
  container.append(thread);
}

function labeled(labelText, control) {
  const lbl = el('label', labelText);
  lbl.append(control);
  return lbl;
}
