import { Router } from 'express';
import { addAuditLog, computeSlaDueAt, createTeamNotification, hydrateRequest } from '../db.js';
import { SLA_HOURS, TEAMS } from '../triage.js';
import { requireAuth } from './auth.js';
import { computeSlaMeta } from './requests.js';

export function createAssignRouter(db) {
  const router = Router();

  // Staff, Admin, or Warden reviews, overrides, or approves routing and sends notification to receiving team
  router.put('/:id/review', requireAuth(['Staff', 'Admin', 'warden']), (req, res) => {
    const existing = db.prepare('SELECT * FROM requests WHERE id = ?').get(req.params.id);
    if (!existing) {
      return res.status(404).json({ error: 'Request not found.' });
    }

    const { category = '', priority = 'low', isP0 = false, team = '', handoff = '', status = 'new', manualMode = false } = req.body || {};
    const effectiveTeam = team || (category === 'warden' ? 'warden' : '');
    if (req.user.role === 'warden' && (status === 'resolved' || status === 'pending_confirmation')) {
      return res.status(403).json({ error: 'Wardens cannot close tickets — only the reporting student can confirm fix.' });
    }
    const cleanHandoff = String(handoff).trim();

    if (status === 'assigned' && (!effectiveTeam || !cleanHandoff)) {
      return res.status(400).json({ error: 'Choose a receiving team and write a non-empty handoff before assigning.' });
    }

    let aiSug = {};
    try {
      aiSug = JSON.parse(existing.ai_suggestion_json || '{}');
    } catch {
      aiSug = {};
    }

    const now = new Date().toISOString();
    const slaHours = SLA_HOURS[priority] || 24;
    const slaDueAt = computeSlaDueAt(existing.received_at, priority);
    const fieldPerson = TEAMS[effectiveTeam]?.fieldPerson || existing.field_person || '';
    const etaMinutes = TEAMS[effectiveTeam]?.etaMinutes || existing.eta_minutes || 15;

    db.prepare(`
      UPDATE requests
      SET category = ?, priority = ?, is_p0 = ?, team = ?, field_person = ?, eta_minutes = ?, handoff = ?, status = ?,
          sla_hours = ?, sla_due_at = ?, updated_at = ?
      WHERE id = ?
    `).run(
      category,
      priority,
      isP0 ? 1 : 0,
      effectiveTeam,
      fieldPerson,
      etaMinutes,
      cleanHandoff,
      status,
      slaHours,
      slaDueAt,
      now,
      existing.id
    );

    const isOverridden =
      !manualMode &&
      aiSug.category &&
      (aiSug.category !== category || aiSug.priority !== priority || aiSug.team !== effectiveTeam);

    addAuditLog(db, {
      requestId: existing.id,
      stage: 'Staff Reviewed',
      actorName: req.user.name,
      actorRole: req.user.role,
      details: `Reviewed fields: ${category} / ${priority.toUpperCase()} -> ${effectiveTeam || 'unassigned'} (${status}).`
    });

    const outcomeStage = manualMode ? 'Manual Routed' : isOverridden ? 'Overridden' : 'Approved';
    addAuditLog(db, {
      requestId: existing.id,
      stage: outcomeStage,
      actorName: req.user.name,
      actorRole: req.user.role,
      details: `${outcomeStage} routing to ${effectiveTeam || 'unassigned'} with full handoff (${cleanHandoff.length} chars).`
    });

    if (status === 'assigned' && effectiveTeam) {
      const teamMeta = TEAMS[effectiveTeam] || TEAMS.student;
      const room = existing.room_or_asset || existing.zone;
      const timing = aiSug?.evidence?.extractedTiming || `${slaHours}h SLA`;
      createTeamNotification(db, {
        requestId: existing.id,
        team: effectiveTeam,
        recipientName: teamMeta.fieldPerson,
        room,
        timing,
        priority: isP0 ? 'P0' : priority.toUpperCase(),
        notificationType: existing.direct_notified ? 'Correction' : 'Approved',
        message: `[Staff ${isOverridden ? 'Corrected' : 'Approved'} -> ${teamMeta.label}] Ticket ${existing.id} at ${room} (Timing: ${timing}, Priority: ${isP0 ? 'P0' : priority.toUpperCase()}). ${cleanHandoff}`
      });
    }

    const updated = hydrateRequest(db, db.prepare('SELECT * FROM requests WHERE id = ?').get(existing.id));
    return res.json({ request: { ...updated, sla: computeSlaMeta(updated) } });
  });

  // Staff, Team, or Warden sends update message to student
  router.post('/:id/updates', requireAuth(['Staff', 'Team', 'Admin', 'warden']), (req, res) => {
    const existing = db.prepare('SELECT * FROM requests WHERE id = ?').get(req.params.id);
    if (!existing) {
      return res.status(404).json({ error: 'Request not found.' });
    }
    const text = String(req.body?.text || '').trim();
    if (!text) {
      return res.status(400).json({ error: 'Update message cannot be empty.' });
    }
    const now = new Date().toISOString();
    db.prepare(`
      INSERT INTO request_updates (request_id, author, role, text, created_at)
      VALUES (?, ?, ?, ?, ?)
    `).run(existing.id, req.user.name, req.user.role, text, now);

    const updated = hydrateRequest(db, db.prepare('SELECT * FROM requests WHERE id = ?').get(existing.id));
    return res.status(201).json({ request: { ...updated, sla: computeSlaMeta(updated) } });
  });

  // Bulk assign or bulk resolve a repeat-room cluster
  router.post('/cluster/bulk', requireAuth(['Staff', 'Admin', 'warden']), (req, res) => {
    const { clusterKey, action = 'assign', team = '', handoff = '', priority = 'medium' } = req.body || {};
    if (req.user.role === 'warden' && action === 'resolve') {
      return res.status(403).json({ error: 'Wardens cannot close tickets — only the reporting student can confirm fix.' });
    }
    if (!clusterKey) {
      return res.status(400).json({ error: 'clusterKey is required.' });
    }

    const members = db.prepare('SELECT * FROM requests WHERE cluster_key = ?').all(clusterKey);
    if (members.length === 0) {
      return res.status(404).json({ error: `No requests found in cluster ${clusterKey}.` });
    }

    if (action === 'assign' && (!team || !String(handoff).trim())) {
      return res.status(400).json({ error: 'Team and handoff are required for bulk cluster assignment.' });
    }

    const now = new Date().toISOString();
    const targetStatus = action === 'resolve' ? 'resolved' : 'assigned';

    for (const row of members) {
      const nextTeam = team || row.team || 'network';
      const nextHandoff = String(handoff).trim() || row.handoff || `Cluster action on ${clusterKey}`;
      db.prepare(`
        UPDATE requests
        SET status = ?, team = ?, handoff = ?, priority = ?, updated_at = ?
        WHERE id = ?
      `).run(targetStatus, nextTeam, nextHandoff, priority || row.priority, now, row.id);

      addAuditLog(db, {
        requestId: row.id,
        stage: action === 'resolve' ? 'Resolved' : 'Approved',
        actorName: req.user.name,
        actorRole: req.user.role,
        details: `Bulk cluster ${action} (${clusterKey}, ${members.length} linked tickets) -> ${nextTeam}.`
      });

      if (action === 'assign') {
        createTeamNotification(db, {
          requestId: row.id,
          team: nextTeam,
          room: row.room_or_asset || row.zone,
          timing: 'Cluster Bulk Dispatch',
          priority: priority.toUpperCase(),
          message: `Cluster ${clusterKey} (${members.length} linked tickets) assigned to ${TEAMS[nextTeam]?.label || nextTeam}.`
        });
      }
    }

    return res.json({
      clusterKey,
      updatedCount: members.length,
      status: targetStatus
    });
  });

  // Receiving Team updates assigned ticket: active -> pending_confirmation (Work Done + optional worker photo proof)
  router.patch('/:id/team-status', requireAuth(['Team', 'Staff', 'Admin']), (req, res) => {
    const existing = db.prepare('SELECT * FROM requests WHERE id = ?').get(req.params.id);
    if (!existing) {
      return res.status(404).json({ error: 'Request not found.' });
    }

    if (req.user.role === 'Team' && existing.team !== req.user.team) {
      return res.status(403).json({ error: 'This request is assigned to another receiving team.' });
    }

    const { status = 'active', resolutionNote = '', workerPhotoData = '' } = req.body || {};
    if (!['active', 'waiting', 'pending_confirmation', 'resolved'].includes(status)) {
      return res.status(400).json({ error: 'Invalid team status transition.' });
    }
    if (workerPhotoData && String(workerPhotoData).length > 1_500_000) {
      return res.status(400).json({ error: 'Worker photo proof exceeds 1 MB limit.' });
    }

    const cleanNote = String(resolutionNote).trim();
    if ((status === 'pending_confirmation' || status === 'resolved') && !cleanNote) {
      return res.status(400).json({ error: 'A resolution note is required when marking work done.' });
    }

    // Team completion puts ticket into pending_confirmation until the reporting student confirms fix
    const effectiveStatus = req.user.role === 'Team' && status === 'resolved' ? 'pending_confirmation' : status;
    const now = new Date().toISOString();

    db.prepare(`
      UPDATE requests
      SET status = ?, resolution_note = ?, worker_photo_data = COALESCE(NULLIF(?, ''), worker_photo_data), updated_at = ?
      WHERE id = ?
    `).run(effectiveStatus, cleanNote || existing.resolution_note, String(workerPhotoData || ''), now, existing.id);

    const statusLabel =
      effectiveStatus === 'pending_confirmation'
        ? 'Work Done — Awaiting Student Confirmation'
        : effectiveStatus === 'resolved'
          ? 'Resolved'
          : 'In Progress';

    if (cleanNote) {
      db.prepare(`
        INSERT INTO request_updates (request_id, author, role, text, created_at)
        VALUES (?, ?, ?, ?, ?)
      `).run(existing.id, req.user.name, req.user.role, `[${statusLabel}] ${cleanNote}`, now);
    }

    addAuditLog(db, {
      requestId: existing.id,
      stage: effectiveStatus === 'pending_confirmation' ? 'Team Marked Done' : effectiveStatus === 'resolved' ? 'Resolved' : 'Team Updated',
      actorName: req.user.name,
      actorRole: req.user.role,
      details: `Team marked "${effectiveStatus}"${cleanNote ? `: ${cleanNote}` : '.'}`
    });

    const updated = hydrateRequest(db, db.prepare('SELECT * FROM requests WHERE id = ?').get(existing.id));
    return res.json({ request: { ...updated, sla: computeSlaMeta(updated) } });
  });

  return router;
}
