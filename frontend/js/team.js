import { el, formatTime } from './staff.js?v=1.8.0';
import { PRIORITIES, STATUSES, TEAMS } from './triage.js?v=1.8.0';

/**
 * Renders the Receiving Team workspace showing AI notifications (with Acknowledge button),
 * preventive tasks assigned to this team, full non-truncated handoffs,
 * worker photo proof upload, and status controls (In Progress -> Mark Work Done).
 */
export function renderTeamNotifications(container, notifications, preventiveTasks, onSelectRequest, onAcknowledge, onMarkTaskDone) {
  const hasNotifs = notifications && notifications.length > 0;
  const hasTasks = preventiveTasks && preventiveTasks.length > 0;
  if (!hasNotifs && !hasTasks) {
    container.hidden = true;
    return;
  }

  container.hidden = false;
  container.replaceChildren();

  if (hasNotifs) {
    container.append(el('strong', `Direct & Approved Notifications (${notifications.length}) — Acknowledge P0 within 5m / High within 15m`));
    const list = el('div', undefined, 'cluster-cards');
    for (const n of notifications.slice(0, 6)) {
      const card = el('div', undefined, 'cluster-card');
      card.append(
        el('strong', `[${n.notificationType || 'Direct'}] ${n.requestId} · ${n.room} · ${n.priority}`),
        el('span', `To: ${n.recipientName || TEAMS[n.team]} · Timing: ${n.timing} · ${formatTime(n.at)}`, 'muted'),
        el('span', n.message)
      );
      const actions = el('div', undefined, 'cluster-actions');
      const openBtn = el('button', 'Open Ticket', 'primary');
      openBtn.type = 'button';
      openBtn.addEventListener('click', () => onSelectRequest(n.requestId));
      actions.append(openBtn);

      if (!n.acknowledged) {
        const ackBtn = el('button', 'Acknowledge Dispatch');
        ackBtn.type = 'button';
        ackBtn.addEventListener('click', () => onAcknowledge(n.requestId));
        actions.append(ackBtn);
      } else {
        actions.append(el('span', `Ack by ${n.acknowledgedBy}`, 'pill pill-assigned'));
      }
      card.append(actions);
      list.append(card);
    }
    container.append(list);
  }

  if (hasTasks) {
    container.append(el('strong', `Preventive Tasks Assigned to Team (${preventiveTasks.length})`));
    const tList = el('div', undefined, 'cluster-cards');
    for (const t of preventiveTasks) {
      const tc = el('div', undefined, 'cluster-card');
      tc.append(
        el('strong', `${t.title} [${t.status}]`),
        el('span', `${t.zone} · ${t.room} · ${t.provenance || 'Sample data'}`, 'muted'),
        el('span', t.reason)
      );
      if (t.status !== 'Done') {
        const doneBtn = el('button', 'Mark Preventive Task Done', 'primary');
        doneBtn.type = 'button';
        doneBtn.addEventListener('click', () => onMarkTaskDone(t.id));
        tc.append(doneBtn);
      }
      tList.append(tc);
    }
    container.append(tList);
  }
}

export function renderTeamTicket({ container, request, onTeamStatus, onAcknowledge, onOpenMap }) {
  container.replaceChildren();
  if (!request) {
    container.append(el('p', 'No data yet — zero matching tickets.', 'empty'));
    return;
  }

  const head = el('header', undefined, 'ticket-head');
  const meta = el('div', undefined, 'ticket-meta');
  meta.append(
    el('span', request.id),
    el('span', STATUSES[request.review.status] || request.review.status, `pill pill-${request.review.status}`)
  );
  if (request.review.isP0) meta.append(el('span', 'P0', 'pill pill-p0'));
  if (request.review.directNotified) meta.append(el('span', 'Notified directly — no approval needed', 'pill pill-assigned'));
  if (request.review.escalatedToSenior) meta.append(el('span', 'REOPENED / SENIOR ESCALATION', 'pill pill-breach'));
  if (request.review.priority) {
    meta.append(el('span', PRIORITIES[request.review.priority] || request.review.priority, `pill priority-${request.review.priority}`));
  }
  if (request.sla?.timeLeftLabel) {
    meta.append(el('span', `SLA: ${request.sla.timeLeftLabel}`, request.sla.breached ? 'pill pill-breach' : 'pill'));
  }

  head.append(
    meta,
    el('h2', request.subject),
    el('p', `Reporter: ${request.sender} · Assigned Team: ${TEAMS[request.review.team] || request.review.team} · ${formatTime(request.receivedAt)}`, 'muted')
  );

  const hasUnacked = (request.review.notifications || []).some((n) => !n.acknowledged);
  if (hasUnacked) {
    const ackBar = el('section', undefined, 'p0-banner');
    ackBar.append(el('strong', 'Pending Dispatch Acknowledgment — acknowledge to prevent automatic escalation to Senior / Warden.'));
    const ackBtn = el('button', 'Acknowledge Notification Now', 'primary');
    ackBtn.type = 'button';
    ackBtn.addEventListener('click', () => onAcknowledge(request.id));
    ackBar.append(ackBtn);
    container.append(head, ackBar);
  } else {
    container.append(head);
  }

  const handoffBox = el('section', undefined, 'assistant');
  handoffBox.append(
    el('h3', 'Verified Handoff Instructions'),
    el('p', request.review.handoff || 'No structured handoff provided.', 'original')
  );

  const orig = el('section', undefined, 'request-body');
  orig.append(el('h3', 'Original Student Report'));
  if (request.location) orig.append(el('p', `Location: ${request.location}`, 'location'));
  const markedBox = el('div', undefined, 'me-too-box');
  markedBox.append(
    el('strong', `Your ticket — Highlighted Location: ${request.roomOrAsset || request.building || request.zone}`),
    el('span', request.mapX !== null && request.mapX !== undefined
      ? `Student pinned exact campus spot (${Math.round(request.mapX)}, ${Math.round(request.mapY)}) — pulsing red/amber pin on Campus Map.`
      : `Zone pin: ${request.zone}${request.roomOrAsset ? ' · ' + request.roomOrAsset : ''}`, 'muted')
  );
  if (onOpenMap) {
    const mapBtn = el('button', 'View Highlighted Pin on Campus Map');
    mapBtn.type = 'button';
    mapBtn.addEventListener('click', () => onOpenMap());
    markedBox.append(mapBtn);
  }
  orig.append(markedBox);
  orig.append(el('p', request.text, 'original'));
  if (request.photoData) {
    const img = document.createElement('img');
    img.src = request.photoData;
    img.alt = 'Student photo';
    img.className = 'photo-preview';
    orig.append(img);
  }

  const actionForm = el('form', undefined, 'review-form');
  actionForm.append(el('h3', 'Receiving Team Action (Student Confirmation Required to Close)'));

  const noteLabel = el('label', 'Technician Action & Work Done Summary');
  const noteInput = el('textarea');
  noteInput.rows = 3;
  noteInput.maxLength = 1000;
  noteInput.value = request.review.resolutionNote || '';
  noteInput.placeholder = 'Describe repair/work completed (required before marking Work Done).';
  noteLabel.append(noteInput);

  const photoLabel = el('label', 'Attach Worker Photo Proof (optional, max 1 MB)');
  const photoInput = document.createElement('input');
  photoInput.type = 'file';
  photoInput.accept = 'image/*';
  photoLabel.append(photoInput);

  let workerPhotoData = '';
  photoInput.addEventListener('change', () => {
    const f = photoInput.files?.[0];
    if (!f) {
      workerPhotoData = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      workerPhotoData = String(reader.result || '');
    };
    reader.readAsDataURL(f);
  });

  const btnRow = el('div', undefined, 'cluster-actions');
  const inProgBtn = el('button', 'Mark In Progress', '');
  inProgBtn.type = 'button';
  inProgBtn.disabled = request.review.status === 'active' || request.review.status === 'resolved';
  inProgBtn.addEventListener('click', () => {
    onTeamStatus(request.id, 'active', noteInput.value.trim() || 'Team technician started work on site.', workerPhotoData);
  });

  const doneBtn = el('button', 'Mark Work Done (Send for Student Confirmation)', 'primary');
  doneBtn.type = 'submit';
  doneBtn.disabled = request.review.status === 'pending_confirmation' || request.review.status === 'resolved';

  btnRow.append(inProgBtn, doneBtn);
  actionForm.append(noteLabel, photoLabel, btnRow);

  if (request.workerPhotoData) {
    actionForm.append(el('p', 'Current Worker Photo Proof attached:', 'muted'));
    const wImg = document.createElement('img');
    wImg.src = request.workerPhotoData;
    wImg.alt = 'Worker completion photo proof';
    wImg.className = 'photo-preview';
    actionForm.append(wImg);
  }

  const errMsg = el('p', '', 'error');
  actionForm.append(errMsg);
  actionForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const note = noteInput.value.trim();
    if (!note) {
      errMsg.textContent = 'Enter a work summary note before marking Work Done.';
      return;
    }
    errMsg.textContent = '';
    onTeamStatus(request.id, 'pending_confirmation', note, workerPhotoData);
  });

  const auditSec = el('section', undefined, 'thread');
  auditSec.append(el('h3', 'Audit & Notification Trail'));
  for (const log of request.review.auditLogs || []) {
    const art = el('article', undefined, 'update');
    art.append(el('p', `[${log.stage}] ${log.actorName} · ${formatTime(log.at)}`, 'row-meta'), el('p', log.details));
    auditSec.append(art);
  }

  container.append(handoffBox, orig, actionForm, auditSec);
}
