import crypto from 'node:crypto';
import { Router } from 'express';
import { addAuditLog, computeSlaDueAt, createTeamNotification, DEMO_ACCOUNTS, emitDualOrDirectNotifications, hydrateRequest } from '../db.js';
import { generatePredictiveAlerts } from '../predictive.js';
import { SLA_HOURS, suggestTriage, TEAMS } from '../triage.js';
import { requireAuth } from './auth.js';

const DEMO_SHIFT_ANCHOR_TIME = 'T13:30:00+05:30';
function getReferenceClockMs(isoTimestamp, nowMs) {
  const parsedMs = Date.parse(isoTimestamp);
  if (!parsedMs || nowMs >= parsedMs) return nowMs;
  const datePart = String(isoTimestamp).slice(0, 10);
  return Date.parse(`${datePart}${DEMO_SHIFT_ANCHOR_TIME}`) || Date.parse(`2026-12-11${DEMO_SHIFT_ANCHOR_TIME}`);
}

function formatDurationMinutes(totalMinutes) {
  const abs = Math.abs(Math.round(totalMinutes));
  const hrs = Math.floor(abs / 60);
  const mins = abs % 60;
  if (hrs === 0) return `${mins}m`;
  return mins === 0 ? `${hrs}h` : `${hrs}h ${mins}m`;
}

export function computeSlaMeta(request, nowMs = Date.now()) {
  const receivedMs = Date.parse(request.receivedAt) || nowMs;
  const referenceTimeMs = getReferenceClockMs(request.receivedAt, nowMs);
  const dueMs = Date.parse(request.slaDueAt) || receivedMs + (request.slaHours || 24) * 3600 * 1000;
  const isResolved = request.review.status === 'resolved';
  const remainingMs = dueMs - referenceTimeMs;
  const elapsedHours = Number((Math.max(0, referenceTimeMs - receivedMs) / 3600000).toFixed(1));
  const remainingHours = Number((remainingMs / 3600000).toFixed(1));
  const breached = !isResolved && remainingMs < 0;
  const riskLevel = isResolved
    ? 'Low'
    : breached || remainingHours <= (request.slaHours || 24) * 0.3
      ? 'High'
      : remainingHours <= (request.slaHours || 24) * 0.6
        ? 'Medium'
        : 'Low';

  let timeLeftLabel = 'Closed';
  if (!isResolved) {
    timeLeftLabel = remainingMs >= 0
      ? `${formatDurationMinutes(remainingMs / 60000)} left`
      : `${formatDurationMinutes(remainingMs / 60000)} overdue`;
  }

  return {
    slaHours: request.slaHours || SLA_HOURS[request.review.priority] || 24,
    elapsedHours,
    remainingHours,
    timeLeftLabel,
    breached,
    riskLevel,
    escalated: breached || request.review.isP0 || request.review.escalatedToSenior
  };
}

export function buildClusters(requests) {
  const groups = new Map();
  for (const req of requests) {
    if (!req.clusterKey) continue;
    if (!groups.has(req.clusterKey)) groups.set(req.clusterKey, []);
    groups.get(req.clusterKey).push(req);
  }
  const clusters = [];
  for (const [clusterKey, items] of groups.entries()) {
    if (items.length >= 2) {
      clusters.push({
        clusterKey,
        zone: items[0].zone,
        roomOrAsset: items[0].roomOrAsset,
        category: items[0].review.category || items[0].aiSuggestion?.category || 'other',
        count: items.length,
        totalAffected: items.reduce((s, i) => s + (i.meTooCount || 1), 0),
        requestIds: items.map((i) => i.id),
        sampleSubject: items[0].subject,
        allResolved: items.every((i) => i.review.status === 'resolved')
      });
    }
  }
  return clusters;
}

/**
 * Auto-escalates unacknowledged P0 (> 5 mins) and High (> 15 mins) notifications
 * to Senior / Chief Warden by sending a second notification and updating audit logs.
 */
export function checkAndApplyAutoEscalations(db, { targetRequestId = null, simulateElapsedMinutes = null } = {}) {
  const rows = targetRequestId
    ? db.prepare('SELECT * FROM requests WHERE id = ?').all(targetRequestId)
    : db.prepare(`SELECT * FROM requests WHERE status = 'assigned' AND escalated_to_senior = 0 AND (is_p0 = 1 OR priority = 'high')`).all();

  const escalatedIds = [];
  const nowMs = Date.now();

  for (const row of rows) {
    if (row.status === 'resolved' || row.escalated_to_senior) continue;
    if (!row.is_p0 && row.priority !== 'high') continue;

    const latestNotif = db
      .prepare("SELECT * FROM team_notifications WHERE request_id = ? AND team != 'staff_desk' ORDER BY id DESC LIMIT 1")
      .get(row.id);

    if (!latestNotif || latestNotif.acknowledged) continue;

    const thresholdMinutes = row.is_p0 ? 5 : 15;
    const notifMs = Date.parse(latestNotif.created_at) || nowMs;
    const referenceMs = getReferenceClockMs(latestNotif.created_at, nowMs);
    const elapsedMinutes =
      simulateElapsedMinutes !== null && Number.isFinite(Number(simulateElapsedMinutes))
        ? Number(simulateElapsedMinutes)
        : (referenceMs - notifMs) / 60000;

    if (elapsedMinutes >= thresholdMinutes) {
      const nowIso = new Date().toISOString();
      db.prepare('UPDATE requests SET escalated_to_senior = 1, is_p0 = 1, updated_at = ? WHERE id = ?').run(nowIso, row.id);

      createTeamNotification(db, {
        requestId: row.id,
        team: row.team || 'facilities',
        recipientName: 'Senior Duty Officer, Hostel Warden & Admin/HOD',
        room: row.room_or_asset || row.zone,
        timing: `Unacknowledged > ${thresholdMinutes}m`,
        priority: 'P0 ESCALATION',
        notificationType: 'Escalation',
        message: `[AUTO-ESCALATION — 2nd Notification] ${row.id} (${row.room_or_asset || row.zone}) went unacknowledged past ${thresholdMinutes} minutes. Escalated to Senior + Warden + Admin/HOD.`
      });

      addAuditLog(db, {
        requestId: row.id,
        stage: 'Auto-Escalated (Timeout)',
        actorName: 'SLA Watchdog',
        actorRole: 'System',
        details: `Field team did not acknowledge within ${thresholdMinutes} minutes (${row.is_p0 ? 'P0' : 'High'}). Auto-escalated to Senior + Warden + Admin/HOD and dispatched 2nd notification.`
      });

      escalatedIds.push(row.id);
    }
  }

  return escalatedIds;
}

export function createRequestsRouter(db) {
  const router = Router();

  router.get('/', requireAuth(['Student', 'Staff', 'Team', 'Admin', 'warden']), (req, res) => {
    checkAndApplyAutoEscalations(db);

    const rows = db.prepare('SELECT * FROM requests ORDER BY is_p0 DESC, escalated_to_senior DESC, received_at DESC').all();
    const allHydrated = rows.map((r) => {
      const item = hydrateRequest(db, r);
      return { ...item, sla: computeSlaMeta(item) };
    });

    const clusters = buildClusters(allHydrated);
    const clusterByKey = new Map(clusters.map((c) => [c.clusterKey, c]));

    const enriched = allHydrated.map((item) => {
      const similarTickets = allHydrated
        .filter((other) => {
          if (other.id === item.id) return false;
          if (item.roomOrAsset && other.roomOrAsset === item.roomOrAsset) return true;
          return other.review.category === item.review.category && other.review.status === 'resolved';
        })
        .slice(0, 3)
        .map((s) => ({
          id: s.id,
          subject: s.subject,
          status: s.review.status,
          roomOrAsset: s.roomOrAsset || s.zone,
          resolutionNote: s.review.resolutionNote || ''
        }));

      return {
        ...item,
        clusterInfo: item.clusterKey && clusterByKey.has(item.clusterKey) ? clusterByKey.get(item.clusterKey) : null,
        similarTickets
      };
    });

    const dismissedRows = db.prepare('SELECT prediction_id FROM dismissed_predictions').all();
    const dismissedIds = new Set(dismissedRows.map((d) => d.prediction_id));
    const predictive = generatePredictiveAlerts(enriched, clusters, dismissedIds);

    let preventiveTasks = db
      .prepare('SELECT id, prediction_id AS predictionId, title, zone, room, team, reason, evidence, provenance, status, completed_by AS completedBy, completed_at AS completedAt, created_at AS createdAt FROM preventive_tasks ORDER BY id DESC')
      .all();

    let visible = enriched;
    let teamNotifications = [];
    if (req.user.role === 'Student') {
      visible = enriched.filter((r) => r.studentId === req.user.id);
    } else if (req.user.role === 'Staff') {
      teamNotifications = db
        .prepare(`
          SELECT id, request_id AS requestId, team, recipient_name AS recipientName, room, timing, priority,
                 notification_type AS notificationType, message, acknowledged, acknowledged_by AS acknowledgedBy,
                 acknowledged_at AS acknowledgedAt, created_at AS at
          FROM team_notifications WHERE team = 'staff_desk' OR notification_type IN ('Dual-Staff', 'Escalation') ORDER BY id DESC LIMIT 30
        `)
        .all()
        .map((n) => ({ ...n, acknowledged: Boolean(n.acknowledged) }));
    } else if (req.user.role === 'warden') {
      const privateNotesRows = db
        .prepare('SELECT id, request_id AS requestId, note, created_at AS at FROM warden_notes WHERE warden_id = ? ORDER BY id DESC')
        .all(req.user.id);
      const notesByReq = new Map();
      for (const n of privateNotesRows) {
        if (!notesByReq.has(n.requestId)) notesByReq.set(n.requestId, []);
        notesByReq.get(n.requestId).push(n);
      }

      visible = enriched
        .filter(
          (r) =>
            r.review.category === 'warden' ||
            r.review.team === 'warden' ||
            r.review.isP0 ||
            r.review.priority === 'high' ||
            /hostel|neelkanth|mess/i.test(`${r.zone} ${r.location}`)
        )
        .map((r) => ({ ...r, wardenPrivateNotes: notesByReq.get(r.id) || [] }));

      teamNotifications = db
        .prepare(`
          SELECT id, request_id AS requestId, team, recipient_name AS recipientName, room, timing, priority,
                 notification_type AS notificationType, message, acknowledged, acknowledged_by AS acknowledgedBy,
                 acknowledged_at AS acknowledgedAt, created_at AS at
          FROM team_notifications
          WHERE team = 'warden' OR notification_type IN ('Dual-Warden', 'Escalation') OR priority LIKE 'P0%'
          ORDER BY id DESC LIMIT 30
        `)
        .all()
        .map((n) => ({ ...n, acknowledged: Boolean(n.acknowledged) }));
    } else if (req.user.role === 'Team') {
      visible = enriched.filter((r) => r.review.team === req.user.team);
      preventiveTasks = preventiveTasks.filter((t) => t.team === req.user.team);
      teamNotifications = db
        .prepare(`
          SELECT id, request_id AS requestId, team, recipient_name AS recipientName, room, timing, priority,
                 notification_type AS notificationType, message, acknowledged, acknowledged_by AS acknowledgedBy,
                 acknowledged_at AS acknowledgedAt, created_at AS at
          FROM team_notifications WHERE team = ? ORDER BY id DESC LIMIT 25
        `)
        .all(req.user.team)
        .map((n) => ({ ...n, acknowledged: Boolean(n.acknowledged) }));
    }

    const activeOutages = enriched
      .filter((r) => r.review.status !== 'resolved' && r.roomOrAsset)
      .slice(0, 12)
      .map((r) => ({
        id: r.id,
        subject: r.subject,
        zone: r.zone,
        roomOrAsset: r.roomOrAsset,
        category: r.review.category,
        priority: r.review.priority,
        meTooCount: r.meTooCount,
        clusterKey: r.clusterKey
      }));

    // Non-PII map pins shared across all roles (Student, Staff, Warden, Admin, Receiving Teams)
    const mapPins = enriched.map((r) => ({
      id: r.id,
      subject: r.subject,
      text: r.text,
      zone: r.zone,
      building: r.building,
      roomOrAsset: r.roomOrAsset,
      location: r.location,
      mapX: r.mapX,
      mapY: r.mapY,
      clusterKey: r.clusterKey,
      clusterInfo: r.clusterInfo,
      meTooCount: r.meTooCount,
      slaHours: r.slaHours,
      aiSuggestion: { evidence: { extractedTiming: r.aiSuggestion?.evidence?.extractedTiming || '' } },
      review: {
        category: r.review.category,
        priority: r.review.priority,
        isP0: r.review.isP0,
        status: r.review.status,
        team: r.review.team
      }
    }));

    res.json({
      requests: visible,
      clusters,
      mapPins,
      activeOutages,
      teamNotifications,
      predictive,
      preventiveTasks
    });
  });

  router.post('/', requireAuth(['Student', 'Staff']), async (req, res) => {
    const {
      reporter = '',
      subject = '',
      location = '',
      text = '',
      photoData = '',
      mapX = null,
      mapY = null,
      map_x = null,
      map_y = null,
      building = ''
    } = req.body || {};
    const cleanSubject = String(subject).trim();
    const cleanText = String(text).trim();
    const cleanLocation = String(location).trim();
    const cleanBuilding = String(building || '').trim();
    const rawX = mapX !== null && mapX !== '' ? mapX : map_x;
    const rawY = mapY !== null && mapY !== '' ? mapY : map_y;
    const parsedMapX = rawX !== null && rawX !== '' && Number.isFinite(Number(rawX)) ? Number(rawX) : null;
    const parsedMapY = rawY !== null && rawY !== '' && Number.isFinite(Number(rawY)) ? Number(rawY) : null;

    if (!cleanSubject || !cleanText) {
      return res.status(400).json({ error: 'Subject and description are required.' });
    }
    if (req.user.role === 'Staff' && !String(reporter).trim()) {
      return res.status(400).json({ error: 'Student/reporter name is required for desk intake.' });
    }
    if (photoData && String(photoData).length > 1_500_000) {
      return res.status(400).json({ error: 'Photo attachment exceeds 1 MB limit.' });
    }

    const id = 'REQ-' + crypto.randomUUID().slice(0, 8).toUpperCase();
    const sender = req.user.role === 'Staff' ? String(reporter).trim() : req.user.name;
    const studentMatch = DEMO_ACCOUNTS.find(
      (a) => a.role === 'Student' && a.name.toLowerCase() === sender.toLowerCase()
    );
    const studentId = req.user.role === 'Student' ? req.user.id : studentMatch?.id || '';
    const channel = req.user.role === 'Staff' ? 'Desk intake' : 'Student portal';
    const now = new Date().toISOString();

    const suggestion = await suggestTriage({
      subject: cleanSubject,
      text: cleanText,
      location: cleanLocation,
      sender,
      geminiApiKey: process.env.GEMINI_API_KEY || ''
    });

    const slaHours = SLA_HOURS[suggestion.priority] || 24;
    const slaDueAt = computeSlaDueAt(now, suggestion.priority);
    const isUrgentDirect = Boolean(suggestion.directNotify);

    db.prepare(`
      INSERT INTO requests (
        id, sender, student_id, role, subject, location, text, channel, photo_data, worker_photo_data,
        received_at, category, priority, is_p0, direct_notified, escalated_to_senior, ai_recommended_team, team, field_person, eta_minutes,
        handoff, status, sla_hours, sla_due_at, cluster_key, zone, room_or_asset, building, map_x, map_y, me_too_count,
        ai_suggestion_json, ai_source, resolution_note, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, '', ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, '', ?)
    `).run(
      id,
      sender,
      studentId,
      req.user.role === 'Staff' ? 'Student' : req.user.role,
      cleanSubject,
      cleanLocation || suggestion.entities.locationLabel,
      cleanText,
      channel,
      String(photoData || ''),
      now,
      suggestion.category,
      suggestion.priority,
      suggestion.isP0 ? 1 : 0,
      isUrgentDirect ? 1 : 0,
      suggestion.team,
      isUrgentDirect ? suggestion.team : '',
      suggestion.fieldPerson || '',
      suggestion.etaMinutes || 15,
      isUrgentDirect ? suggestion.handoff : '',
      isUrgentDirect ? 'assigned' : 'new',
      slaHours,
      slaDueAt,
      suggestion.clusterKey,
      suggestion.entities.zone,
      suggestion.entities.roomOrAsset,
      cleanBuilding || suggestion.entities.building || '',
      parsedMapX,
      parsedMapY,
      JSON.stringify(suggestion),
      suggestion.source,
      now
    );

    addAuditLog(db, {
      requestId: id,
      stage: 'AI Suggested',
      actorName: 'Triage Engine',
      actorRole: 'System',
      details: `Suggested ${suggestion.categoryLabel} / ${suggestion.priority.toUpperCase()}${suggestion.isP0 ? ' (P0)' : ''} -> ${suggestion.departmentLabel}. Reason: ${suggestion.reason}`
    });

    // Direct instant notification for P0 / High urgent cases — no waiting for staff approval (dual route for P0/safety)
    if (isUrgentDirect) {
      emitDualOrDirectNotifications(db, {
        requestId: id,
        suggestion,
        locationLabel: suggestion.entities.locationLabel,
        timingLabel: suggestion.entities.timingLabel,
        text: cleanText,
        sender,
        createdAt: now
      });

      db.prepare(`
        INSERT INTO request_updates (request_id, author, role, text, created_at)
        VALUES (?, 'AI Dispatch Engine', 'System', ?, ?)
      `).run(
        id,
        `Help is on the way — ${suggestion.departmentLabel}, ${suggestion.fieldPerson}, ETA ~${suggestion.etaMinutes} mins.`,
        now
      );
    }

    const created = hydrateRequest(db, db.prepare('SELECT * FROM requests WHERE id = ?').get(id));
    return res.status(201).json({
      id,
      request: { ...created, sla: computeSlaMeta(created) }
    });
  });

  // Field team, staff, or warden acknowledges a notification
  router.post('/:id/acknowledge', requireAuth(['Team', 'Staff', 'Admin', 'warden']), (req, res) => {
    const existing = db.prepare('SELECT * FROM requests WHERE id = ?').get(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Request not found.' });

    const now = new Date().toISOString();
    db.prepare(`
      UPDATE team_notifications
      SET acknowledged = 1, acknowledged_by = ?, acknowledged_at = ?
      WHERE request_id = ? AND acknowledged = 0
    `).run(req.user.name, now, existing.id);

    addAuditLog(db, {
      requestId: existing.id,
      stage: 'Notification Acknowledged',
      actorName: req.user.name,
      actorRole: req.user.role,
      details: `${req.user.name} acknowledged dispatch notification and accepted field action.`
    });

    const updated = hydrateRequest(db, db.prepare('SELECT * FROM requests WHERE id = ?').get(existing.id));
    return res.json({ request: { ...updated, sla: computeSlaMeta(updated) } });
  });

  // Check / simulate 5-minute P0 or 15-minute High unacknowledged auto-escalation
  router.post('/:id/check-escalation', requireAuth(['Staff', 'Admin', 'Team', 'warden']), (req, res) => {
    const { simulateElapsedMinutes = null } = req.body || {};
    const escalatedIds = checkAndApplyAutoEscalations(db, {
      targetRequestId: req.params.id,
      simulateElapsedMinutes
    });
    const updated = hydrateRequest(db, db.prepare('SELECT * FROM requests WHERE id = ?').get(req.params.id));
    if (!updated) return res.status(404).json({ error: 'Request not found.' });
    return res.json({
      escalated: escalatedIds.includes(req.params.id),
      request: { ...updated, sla: computeSlaMeta(updated) }
    });
  });

  // Student one-tap emergency help button on P0 tickets
  router.post('/:id/emergency-help', requireAuth(['Student', 'Staff']), (req, res) => {
    const existing = db.prepare('SELECT * FROM requests WHERE id = ?').get(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Request not found.' });

    const now = new Date().toISOString();
    db.prepare(`
      INSERT INTO p0_dispatches (request_id, target_unit, notes, dispatched_by, dispatched_at)
      VALUES (?, 'Security + Warden', ?, ?, ?)
    `).run(
      existing.id,
      `Student triggered 1-tap emergency ping for ${existing.location || existing.subject}.`,
      req.user.name,
      now
    );

    createTeamNotification(db, {
      requestId: existing.id,
      team: existing.team || 'facilities',
      recipientName: 'Campus Security & Chief Warden',
      room: existing.room_or_asset || existing.zone,
      timing: 'IMMEDIATE SOS',
      priority: 'P0 SOS',
      notificationType: 'Escalation',
      message: `[1-Tap Student Emergency Help] ${existing.id} at ${existing.location}: Student ${req.user.name} requested immediate security/warden callback.`
    });

    addAuditLog(db, {
      requestId: existing.id,
      stage: 'Emergency Help Ping',
      actorName: req.user.name,
      actorRole: req.user.role,
      details: 'Student pressed 1-tap Emergency Help button — Security & Warden notified immediately.'
    });

    const updated = hydrateRequest(db, db.prepare('SELECT * FROM requests WHERE id = ?').get(existing.id));
    return res.status(201).json({ request: { ...updated, sla: computeSlaMeta(updated) } });
  });

  router.post('/:id/confirm-fix', requireAuth(['Student', 'Staff']), (req, res) => {
    const existing = db.prepare('SELECT * FROM requests WHERE id = ?').get(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Request not found.' });
    if (req.user.role === 'Student' && existing.student_id && existing.student_id !== req.user.id) {
      return res.status(403).json({ error: 'Only the reporting student can confirm resolution.' });
    }

    const { confirmed = true, feedback = '' } = req.body || {};
    const now = new Date().toISOString();
    const cleanFeedback = String(feedback).trim();

    if (confirmed) {
      db.prepare(`UPDATE requests SET status = 'resolved', updated_at = ? WHERE id = ?`).run(now, existing.id);
      const note = cleanFeedback ? `Confirmed fixed by student: ${cleanFeedback}` : 'Student confirmed: "Yes, it is fixed." Ticket closed.';
      db.prepare(`INSERT INTO request_updates (request_id, author, role, text, created_at) VALUES (?, ?, ?, ?, ?)`)
        .run(existing.id, req.user.name, req.user.role, note, now);

      addAuditLog(db, {
        requestId: existing.id,
        stage: 'Student Confirmed Fixed',
        actorName: req.user.name,
        actorRole: req.user.role,
        details: note
      });
    } else {
      const dueAt = computeSlaDueAt(now, 'high');
      db.prepare(`
        UPDATE requests
        SET status = 'assigned', priority = 'high', is_p0 = 1, escalated_to_senior = 1,
            sla_hours = 4, sla_due_at = ?, updated_at = ?
        WHERE id = ?
      `).run(dueAt, now, existing.id);

      const note = cleanFeedback
        ? `Student reported NOT fixed: ${cleanFeedback} — Reopened & escalated to Senior Lead.`
        : 'Student reported: "No, still not fixed." Ticket reopened and escalated to Senior Lead (P0).';

      db.prepare(`INSERT INTO request_updates (request_id, author, role, text, created_at) VALUES (?, ?, ?, ?, ?)`)
        .run(existing.id, req.user.name, req.user.role, note, now);

      addAuditLog(db, {
        requestId: existing.id,
        stage: 'Reopened & Escalated',
        actorName: req.user.name,
        actorRole: req.user.role,
        details: note
      });

      if (existing.team) {
        createTeamNotification(db, {
          requestId: existing.id,
          team: existing.team,
          recipientName: 'Senior Lead & Chief Warden',
          room: existing.room_or_asset || existing.zone,
          timing: 'IMMEDIATE REOPEN (P0)',
          priority: 'P0 REOPEN',
          notificationType: 'Escalation',
          message: `ESCALATED TO SENIOR: ${existing.id} (${existing.room_or_asset || existing.location}) marked NOT fixed by student.`
        });
      }
    }

    const updated = hydrateRequest(db, db.prepare('SELECT * FROM requests WHERE id = ?').get(existing.id));
    return res.json({ request: { ...updated, sla: computeSlaMeta(updated) } });
  });

  router.post('/:id/me-too', requireAuth(['Student', 'Staff']), (req, res) => {
    const existing = db.prepare('SELECT * FROM requests WHERE id = ?').get(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Active outage request not found.' });
    const nextCount = (existing.me_too_count || 1) + 1;
    const now = new Date().toISOString();
    db.prepare('UPDATE requests SET me_too_count = ?, updated_at = ? WHERE id = ?').run(nextCount, now, existing.id);

    addAuditLog(db, {
      requestId: existing.id,
      stage: 'Me Too Joined',
      actorName: req.user.name,
      actorRole: req.user.role,
      details: `${req.user.name} confirmed "+1 Me Too" instead of opening a duplicate ticket (affected count: ${nextCount}).`
    });

    const updated = hydrateRequest(db, db.prepare('SELECT * FROM requests WHERE id = ?').get(existing.id));
    return res.json({ request: { ...updated, sla: computeSlaMeta(updated) } });
  });

  router.post('/:id/dispatch', requireAuth(['Staff', 'Admin', 'warden']), (req, res) => {
    const { targetUnit = 'Security', notes = '' } = req.body || {};
    const existing = db.prepare('SELECT * FROM requests WHERE id = ?').get(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Request not found.' });
    const now = new Date().toISOString();
    const cleanNotes = String(notes).trim() || `Immediate P0 dispatch sent to ${targetUnit} for ${existing.location || existing.subject}.`;

    db.prepare(`
      INSERT INTO p0_dispatches (request_id, target_unit, notes, dispatched_by, dispatched_at)
      VALUES (?, ?, ?, ?, ?)
    `).run(existing.id, targetUnit, cleanNotes, req.user.name, now);

    addAuditLog(db, {
      requestId: existing.id,
      stage: 'P0 Dispatched',
      actorName: req.user.name,
      actorRole: req.user.role,
      details: `Dispatched ${targetUnit}: ${cleanNotes}`
    });

    const updated = hydrateRequest(db, db.prepare('SELECT * FROM requests WHERE id = ?').get(existing.id));
    return res.status(201).json({ request: { ...updated, sla: computeSlaMeta(updated) } });
  });

  // Warden private note & hostel-level alert toggle (isolated per warden_id)
  router.post('/:id/warden-note', requireAuth(['warden']), (req, res) => {
    const existing = db.prepare('SELECT * FROM requests WHERE id = ?').get(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Request not found.' });
    const { note = '', hostelAlert = null } = req.body || {};
    const cleanNote = String(note).trim();
    const now = new Date().toISOString();

    if (cleanNote) {
      db.prepare('INSERT INTO warden_notes (warden_id, request_id, note, created_at) VALUES (?, ?, ?, ?)')
        .run(req.user.id, existing.id, cleanNote, now);
    }
    if (typeof hostelAlert === 'boolean') {
      db.prepare('UPDATE requests SET hostel_alert = ?, updated_at = ? WHERE id = ?')
        .run(hostelAlert ? 1 : 0, now, existing.id);
      addAuditLog(db, {
        requestId: existing.id,
        stage: hostelAlert ? 'Hostel Alert Marked' : 'Hostel Alert Cleared',
        actorName: req.user.name,
        actorRole: req.user.role,
        details: hostelAlert
          ? `${req.user.name} flagged ${existing.id} as a Hostel-Level Alert (${existing.zone}).`
          : `${req.user.name} cleared Hostel-Level Alert flag on ${existing.id}.`
      });
    }

    const privateNotes = db
      .prepare('SELECT id, request_id AS requestId, note, created_at AS at FROM warden_notes WHERE warden_id = ? AND request_id = ? ORDER BY id DESC')
      .all(req.user.id, existing.id);
    const updated = hydrateRequest(db, db.prepare('SELECT * FROM requests WHERE id = ?').get(existing.id));
    return res.status(201).json({
      request: { ...updated, sla: computeSlaMeta(updated), wardenPrivateNotes: privateNotes }
    });
  });

  // Predictive System & Preventive Tasks APIs
  router.get('/predictive/alerts', requireAuth(['Staff', 'Admin', 'Team', 'warden']), (_req, res) => {
    const rows = db.prepare('SELECT * FROM requests').all();
    const hydrated = rows.map((r) => {
      const item = hydrateRequest(db, r);
      return { ...item, sla: computeSlaMeta(item) };
    });
    const clusters = buildClusters(hydrated);
    const dismissedIds = new Set(db.prepare('SELECT prediction_id FROM dismissed_predictions').all().map((d) => d.prediction_id));
    const predictive = generatePredictiveAlerts(hydrated, clusters, dismissedIds);
    const preventiveTasks = db
      .prepare('SELECT id, prediction_id AS predictionId, title, zone, room, team, reason, evidence, provenance, status, completed_by AS completedBy, completed_at AS completedAt, created_at AS createdAt FROM preventive_tasks ORDER BY id DESC')
      .all();

    res.json({ ...predictive, preventiveTasks });
  });

  router.post('/predictive/dismiss', requireAuth(['Staff', 'Admin', 'warden']), (req, res) => {
    const { predictionId = '' } = req.body || {};
    if (!predictionId) return res.status(400).json({ error: 'predictionId is required.' });
    db.prepare(`
      INSERT OR REPLACE INTO dismissed_predictions (prediction_id, dismissed_by, dismissed_at)
      VALUES (?, ?, ?)
    `).run(predictionId, req.user.name, new Date().toISOString());
    return res.json({ dismissed: predictionId });
  });

  router.post('/predictive/tasks', requireAuth(['Staff', 'Admin', 'warden']), (req, res) => {
    const { predictionId = '', title = '', zone = 'General Campus', room = '', team = 'facilities', reason = '', evidence = '' } = req.body || {};
    if (!String(title).trim()) return res.status(400).json({ error: 'Preventive task title is required.' });
    const now = new Date().toISOString();
    const info = db.prepare(`
      INSERT INTO preventive_tasks (prediction_id, title, zone, room, team, reason, evidence, provenance, status, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, 'Sample data', 'Open', ?)
    `).run(
      predictionId,
      String(title).trim(),
      String(zone).trim(),
      String(room).trim(),
      team,
      String(reason).trim(),
      String(evidence).trim(),
      now
    );

    const created = db
      .prepare('SELECT id, prediction_id AS predictionId, title, zone, room, team, reason, evidence, provenance, status, created_at AS createdAt FROM preventive_tasks WHERE id = ?')
      .get(info.lastInsertRowid);
    return res.status(201).json({ task: created });
  });

  router.patch('/predictive/tasks/:taskId/done', requireAuth(['Team', 'Staff', 'Admin']), (req, res) => {
    const existing = db.prepare('SELECT * FROM preventive_tasks WHERE id = ?').get(Number(req.params.taskId));
    if (!existing) return res.status(404).json({ error: 'Preventive task not found.' });
    const now = new Date().toISOString();
    db.prepare(`UPDATE preventive_tasks SET status = 'Done', completed_by = ?, completed_at = ? WHERE id = ?`)
      .run(req.user.name, now, existing.id);
    const updated = db
      .prepare('SELECT id, prediction_id AS predictionId, title, zone, room, team, reason, evidence, provenance, status, completed_by AS completedBy, completed_at AS completedAt, created_at AS createdAt FROM preventive_tasks WHERE id = ?')
      .get(existing.id);
    return res.json({ task: updated });
  });

  router.get('/analytics/summary', requireAuth(['Staff', 'Team', 'Student', 'Admin', 'warden']), (_req, res) => {
    const rows = db.prepare('SELECT * FROM requests').all();
    const hydrated = rows.map((r) => {
      const item = hydrateRequest(db, r);
      return { ...item, sla: computeSlaMeta(item) };
    });

    const byTeam = {};
    const byZone = {};
    let p0Count = 0;
    let breachedCount = 0;
    let resolvedCount = 0;
    let pendingConfirmCount = 0;
    let totalElapsedHours = 0;

    for (const item of hydrated) {
      const teamKey = item.review.team || item.aiSuggestion?.team || 'unassigned';
      byTeam[teamKey] = (byTeam[teamKey] || 0) + 1;
      byZone[item.zone] = (byZone[item.zone] || 0) + 1;
      if (item.review.isP0) p0Count++;
      if (item.sla.breached) breachedCount++;
      if (item.review.status === 'resolved') resolvedCount++;
      if (item.review.status === 'pending_confirmation') pendingConfirmCount++;
      totalElapsedHours += item.sla.elapsedHours;
    }

    const clusters = buildClusters(hydrated);
    const avgResponseHours = hydrated.length ? Number((totalElapsedHours / hydrated.length).toFixed(1)) : 0;

    res.json({
      totalRequests: hydrated.length,
      p0Count,
      breachedCount,
      resolvedCount,
      pendingConfirmCount,
      clusterCount: clusters.length,
      avgResponseHours,
      byTeam,
      byZone,
      clusters,
      teamLabels: Object.fromEntries(Object.entries(TEAMS).map(([k, v]) => [k, v.label]))
    });
  });

  router.get('/report/shift', requireAuth(['Staff', 'Team', 'Admin', 'warden']), (_req, res) => {
    const rows = db.prepare('SELECT * FROM requests ORDER BY is_p0 DESC, received_at DESC').all();
    const hydrated = rows.map((r) => {
      const item = hydrateRequest(db, r);
      return { ...item, sla: computeSlaMeta(item) };
    });

    const p0All = hydrated.filter((r) => r.review.isP0);
    const unresolvedP0 = p0All.filter((r) => r.review.status !== 'resolved');
    const resolvedP0 = p0All.filter((r) => r.review.status === 'resolved');
    const resolvedAll = hydrated.filter((r) => r.review.status === 'resolved');
    const repeatWarnings = buildClusters(hydrated).filter((c) => !c.allResolved);
    const pendingFollowups = hydrated.filter(
      (r) => r.review.status !== 'resolved' && r.review.updates.length === 0
    );
    const slaBreached = hydrated.filter((r) => r.sla.breached);

    res.json({
      generatedAt: new Date().toISOString(),
      totalOpen: hydrated.filter((r) => r.review.status !== 'resolved').length,
      totalResolved: resolvedAll.length,
      p0Total: p0All.length,
      p0Resolved: resolvedP0.length,
      unresolvedP0Count: unresolvedP0.length,
      unresolvedP0: unresolvedP0.map((r) => ({
        id: r.id,
        subject: r.subject,
        location: r.location,
        team: r.review.team || 'Unassigned',
        dispatches: r.review.dispatches.length
      })),
      repeatRoomWarnings: repeatWarnings,
      pendingFollowupsCount: pendingFollowups.length,
      pendingFollowups: pendingFollowups.slice(0, 10).map((r) => ({
        id: r.id,
        sender: r.sender,
        subject: r.subject,
        priority: r.review.priority
      })),
      slaBreachedCount: slaBreached.length
    });
  });

  return router;
}
