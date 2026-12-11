import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { SLA_HOURS, suggestTriage, TEAMS } from './triage.js';

export function hashSecret(secret, salt = crypto.randomBytes(16).toString('hex')) {
  const derived = crypto.scryptSync(String(secret), salt, 32).toString('hex');
  return `${salt}:${derived}`;
}

export function verifySecret(secret, stored) {
  const [salt, expectedHex] = String(stored || '').split(':');
  if (!salt || !expectedHex) return false;
  const actualBuf = crypto.scryptSync(String(secret), salt, 32);
  const expectedBuf = Buffer.from(expectedHex, 'hex');
  if (actualBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const DEMO_ACCOUNTS = [
  { id: 'aman', name: 'Aman Verma', role: 'Student', team: '', label: 'Aman Verma · Student' },
  { id: 'sara', name: 'Sara Khan', role: 'Student', team: '', label: 'Sara Khan · Student' },
  { id: 'staff', name: 'Meghna Rao', role: 'Staff', team: '', label: 'Meghna Rao · Helpdesk Staff' },
  { id: 'warden', username: 'warden', name: 'Hostel Warden', role: 'warden', team: '', label: 'Hostel Warden · Warden' },
  { id: 'team-network', name: 'Network Services Lead', role: 'Team', team: 'network', label: 'Network Services · Receiving Team' },
  { id: 'team-facilities', name: 'Facilities & Hostel Lead', role: 'Team', team: 'facilities', label: 'Facilities & Hostel · Receiving Team' },
  { id: 'team-accounts', name: 'Accounts Office Lead', role: 'Team', team: 'accounts', label: 'Accounts Office · Receiving Team' },
  { id: 'team-student', name: 'Student Services Lead', role: 'Team', team: 'student', label: 'Student Services · Receiving Team' },
  { id: 'team-labs', name: 'Lab Support Lead', role: 'Team', team: 'labs', label: 'Lab Support · Receiving Team' },
  { id: 'team-exams', name: 'Exam Cell Lead', role: 'Team', team: 'exams', label: 'Exam Cell · Receiving Team' },
  { id: 'team-plumber', name: 'Campus Plumber Lead', role: 'Team', team: 'plumber', label: 'Plumber · Specialist Team' },
  { id: 'team-electrician', name: 'Campus Electrician Lead', role: 'Team', team: 'electrician', label: 'Electrician · Specialist Team' },
  { id: 'team-carpenter', name: 'Campus Carpenter Lead', role: 'Team', team: 'carpenter', label: 'Carpenter · Specialist Team' },
  { id: 'team-mechanic', name: 'Campus Mechanic Lead', role: 'Team', team: 'mechanic', label: 'Mechanic · Specialist Team' },
  { id: 'team-medical', name: 'Medical Team Lead', role: 'Team', team: 'medical', label: 'Medical Team · Emergency Team' },
  { id: 'team-security', name: 'Campus Security Lead', role: 'Team', team: 'security', label: 'Security Team · Emergency Team' },
  { id: 'admin', name: 'Dr. R. Nair', role: 'Admin', team: '', label: 'Dr. R. Nair · Admin / HOD' },
  { id: 'teacher', name: 'Prof. K. Mehta', role: 'Teacher', team: '', label: 'Prof. K. Mehta · Faculty' }
];

const DEFAULT_SEED_PATH = path.resolve(__dirname, './data/messages.json');

export function computeSlaDueAt(receivedAtIso, priority) {
  const hours = SLA_HOURS[priority] || 24;
  const baseMs = Date.parse(receivedAtIso) || Date.now();
  return new Date(baseMs + hours * 3600 * 1000).toISOString();
}

export async function initializeDatabase(dbPath = process.env.DB_PATH || path.resolve(__dirname, './data/app.db')) {
  const dir = path.dirname(dbPath);
  if (dbPath !== ':memory:' && !fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  const db = new DatabaseSync(dbPath);
  db.exec(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS requests (
      id TEXT PRIMARY KEY,
      sender TEXT NOT NULL,
      student_id TEXT DEFAULT '',
      role TEXT NOT NULL,
      subject TEXT NOT NULL,
      location TEXT DEFAULT '',
      text TEXT NOT NULL,
      channel TEXT DEFAULT 'Student portal',
      photo_data TEXT DEFAULT '',
      worker_photo_data TEXT DEFAULT '',
      received_at TEXT NOT NULL,
      category TEXT DEFAULT '',
      priority TEXT DEFAULT '',
      is_p0 INTEGER DEFAULT 0,
      direct_notified INTEGER DEFAULT 0,
      escalated_to_senior INTEGER DEFAULT 0,
      hostel_alert INTEGER DEFAULT 0,
      ai_recommended_team TEXT DEFAULT '',
      team TEXT DEFAULT '',
      field_person TEXT DEFAULT '',
      eta_minutes INTEGER DEFAULT 15,
      handoff TEXT DEFAULT '',
      status TEXT DEFAULT 'new',
      sla_hours INTEGER DEFAULT 24,
      sla_due_at TEXT DEFAULT '',
      cluster_key TEXT DEFAULT '',
      zone TEXT DEFAULT 'General Campus',
      room_or_asset TEXT DEFAULT '',
      building TEXT DEFAULT '',
      map_x REAL DEFAULT NULL,
      map_y REAL DEFAULT NULL,
      me_too_count INTEGER DEFAULT 1,
      ai_suggestion_json TEXT DEFAULT '{}',
      ai_source TEXT DEFAULT 'rule-engine',
      resolution_note TEXT DEFAULT '',
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS request_updates (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      request_id TEXT NOT NULL,
      author TEXT NOT NULL,
      role TEXT NOT NULL,
      text TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      request_id TEXT NOT NULL,
      stage TEXT NOT NULL,
      actor_name TEXT NOT NULL,
      actor_role TEXT NOT NULL,
      details TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS p0_dispatches (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      request_id TEXT NOT NULL,
      target_unit TEXT NOT NULL,
      notes TEXT NOT NULL,
      dispatched_by TEXT NOT NULL,
      dispatched_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS team_notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      request_id TEXT NOT NULL,
      team TEXT NOT NULL,
      recipient_name TEXT DEFAULT '',
      room TEXT DEFAULT '',
      timing TEXT DEFAULT '',
      priority TEXT NOT NULL,
      notification_type TEXT DEFAULT 'Direct',
      message TEXT NOT NULL,
      acknowledged INTEGER DEFAULT 0,
      acknowledged_by TEXT DEFAULT '',
      acknowledged_at TEXT DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS preventive_tasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      prediction_id TEXT DEFAULT '',
      title TEXT NOT NULL,
      zone TEXT NOT NULL,
      room TEXT DEFAULT '',
      team TEXT NOT NULL,
      reason TEXT NOT NULL,
      evidence TEXT NOT NULL,
      provenance TEXT DEFAULT 'Sample data',
      status TEXT DEFAULT 'Open',
      completed_by TEXT DEFAULT '',
      completed_at TEXT DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS dismissed_predictions (
      prediction_id TEXT PRIMARY KEY,
      dismissed_by TEXT NOT NULL,
      dismissed_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS anonymous_reports (
      tracking_code TEXT PRIMARY KEY,
      teacher_name TEXT NOT NULL,
      category TEXT NOT NULL,
      issue_summary TEXT NOT NULL,
      details TEXT NOT NULL,
      status TEXT DEFAULT 'Submitted',
      admin_notes TEXT DEFAULT '',
      reported_date TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS hub_notes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      subject TEXT NOT NULL,
      topic TEXT NOT NULL,
      title TEXT NOT NULL,
      summary TEXT NOT NULL,
      uploaded_by TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS warden_notes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      warden_id TEXT NOT NULL,
      request_id TEXT NOT NULL,
      note TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
  `);

  const reqCols = db.prepare('PRAGMA table_info(requests)').all().map((c) => c.name);
  if (!reqCols.includes('worker_photo_data')) db.exec(`ALTER TABLE requests ADD COLUMN worker_photo_data TEXT DEFAULT ''`);
  if (!reqCols.includes('escalated_to_senior')) db.exec(`ALTER TABLE requests ADD COLUMN escalated_to_senior INTEGER DEFAULT 0`);
  if (!reqCols.includes('hostel_alert')) db.exec(`ALTER TABLE requests ADD COLUMN hostel_alert INTEGER DEFAULT 0`);
  if (!reqCols.includes('building')) db.exec(`ALTER TABLE requests ADD COLUMN building TEXT DEFAULT ''`);
  if (!reqCols.includes('map_x')) db.exec(`ALTER TABLE requests ADD COLUMN map_x REAL DEFAULT NULL`);
  if (!reqCols.includes('map_y')) db.exec(`ALTER TABLE requests ADD COLUMN map_y REAL DEFAULT NULL`);
  if (!reqCols.includes('direct_notified')) db.exec(`ALTER TABLE requests ADD COLUMN direct_notified INTEGER DEFAULT 0`);
  if (!reqCols.includes('field_person')) db.exec(`ALTER TABLE requests ADD COLUMN field_person TEXT DEFAULT ''`);
  if (!reqCols.includes('eta_minutes')) db.exec(`ALTER TABLE requests ADD COLUMN eta_minutes INTEGER DEFAULT 15`);
  if (!reqCols.includes('ai_recommended_team')) db.exec(`ALTER TABLE requests ADD COLUMN ai_recommended_team TEXT DEFAULT ''`);

  const notifCols = db.prepare('PRAGMA table_info(team_notifications)').all().map((c) => c.name);
  if (!notifCols.includes('recipient_name')) db.exec(`ALTER TABLE team_notifications ADD COLUMN recipient_name TEXT DEFAULT ''`);
  if (!notifCols.includes('notification_type')) db.exec(`ALTER TABLE team_notifications ADD COLUMN notification_type TEXT DEFAULT 'Direct'`);
  if (!notifCols.includes('acknowledged')) db.exec(`ALTER TABLE team_notifications ADD COLUMN acknowledged INTEGER DEFAULT 0`);
  if (!notifCols.includes('acknowledged_by')) db.exec(`ALTER TABLE team_notifications ADD COLUMN acknowledged_by TEXT DEFAULT ''`);
  if (!notifCols.includes('acknowledged_at')) db.exec(`ALTER TABLE team_notifications ADD COLUMN acknowledged_at TEXT DEFAULT ''`);

  const countRow = db.prepare('SELECT COUNT(*) AS count FROM requests').get();
  if (countRow.count === 0) {
    await seedMessages(db, DEFAULT_SEED_PATH);
  } else {
    await upgradeExistingUrgentRows(db);
  }

  const anonCount = db.prepare('SELECT COUNT(*) AS count FROM anonymous_reports').get();
  if (anonCount.count === 0) {
    seedAnonymousAndHub(db);
  }

  return db;
}

/**
 * Ensures any previously seeded P0/High requests sitting in "new" without direct notification
 * are immediately auto-assigned and notified directly on startup.
 */
async function upgradeExistingUrgentRows(db) {
  const pendingUrgent = db
    .prepare(`SELECT * FROM requests WHERE status = 'new' AND direct_notified = 0 AND (is_p0 = 1 OR priority = 'high')`)
    .all();

  for (const row of pendingUrgent) {
    const sug = await suggestTriage({
      subject: row.subject,
      text: row.text,
      location: row.location,
      sender: row.sender
    });
    if (!sug.directNotify) continue;

    db.prepare(`
      UPDATE requests
      SET category = ?, priority = ?, is_p0 = ?, direct_notified = 1,
          ai_recommended_team = ?, team = ?, field_person = ?, eta_minutes = ?, handoff = ?, status = 'assigned', updated_at = ?
      WHERE id = ?
    `).run(
      sug.category,
      sug.priority,
      sug.isP0 ? 1 : 0,
      sug.team,
      sug.team,
      sug.fieldPerson,
      sug.etaMinutes,
      sug.handoff,
      new Date().toISOString(),
      row.id
    );

    emitDualOrDirectNotifications(db, {
      requestId: row.id,
      suggestion: sug,
      locationLabel: sug.entities.locationLabel,
      timingLabel: sug.entities.timingLabel,
      text: row.text,
      sender: row.sender,
      createdAt: row.received_at
    });
  }
}

function seedAnonymousAndHub(db) {
  const now = new Date().toISOString();
  const insertAnon = db.prepare(`
    INSERT INTO anonymous_reports (
      tracking_code, teacher_name, category, issue_summary, details, status, admin_notes, reported_date, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertAnon.run(
    'Anonymous Report #A-201',
    'Prof. K. Mehta',
    'Grading & Feedback Clarity',
    'Mid-term evaluation rubric not shared before lab viva',
    'Students requested written rubric breakdown before viva assessments in Lab C105.',
    'Under HOD Review',
    'HOD requested rubric PDF upload before Friday lab.',
    '2026-12-11',
    now,
    now
  );
  insertAnon.run(
    'Anonymous Report #A-202',
    'Prof. S. Verma',
    'Pacing & Syllabus Coverage',
    'Material Science slides uploaded after class instead of beforehand',
    'Uploading lecture slides prior to class helps students follow derivations.',
    'Action Taken',
    'Faculty agreed to post notes 24h prior in Student Hub.',
    '2026-12-10',
    now,
    now
  );

  const insertNote = db.prepare(`
    INSERT INTO hub_notes (subject, topic, title, summary, uploaded_by, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  insertNote.run(
    'Material Science',
    'Phase Diagrams & Iron-Carbon Equilibrium',
    'Unit 3 Lecture Notes + Solved Numericals',
    'Covers eutectic/eutectoid reactions, lever rule examples, and past exam questions for Room A302.',
    'Prof. K. Mehta',
    now
  );
  insertNote.run(
    'Digital Electronics',
    'Sequential Circuits & Flip-Flops',
    'Lab C207 Pre-Lab Manual & Timing Diagrams',
    'JK/D flip-flop truth tables, clock edge triggering, and wiring checklist for Lab C207.',
    'Prof. K. Mehta',
    now
  );
  insertNote.run(
    'Computer Networks',
    'DHCP, DNS & Campus Wi-Fi Authentication',
    'Module 4 Practical Guide',
    'Explains 802.1X handshake, captive portal timeouts, and packet capture lab steps.',
    'Prof. S. Verma',
    now
  );
}

export async function seedMessages(db, seedPath = DEFAULT_SEED_PATH) {
  const rows = JSON.parse(fs.readFileSync(seedPath, 'utf-8'));
  const insertReq = db.prepare(`
    INSERT INTO requests (
      id, sender, student_id, role, subject, location, text, channel, photo_data, worker_photo_data,
      received_at, category, priority, is_p0, direct_notified, escalated_to_senior, ai_recommended_team, team, field_person, eta_minutes,
      handoff, status, sla_hours, sla_due_at, cluster_key, zone, room_or_asset, me_too_count,
      ai_suggestion_json, ai_source, resolution_note, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, '', '', ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, '', ?)
  `);

  const insertAudit = db.prepare(`
    INSERT INTO audit_logs (request_id, stage, actor_name, actor_role, details, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  for (const row of rows) {
    const subject = row.text.split(/\r?\n/, 1)[0].slice(0, 78);
    const studentAccount = DEMO_ACCOUNTS.find((a) => a.role === 'Student' && a.name === row.sender);
    const suggestion = await suggestTriage({
      subject,
      text: row.text,
      location: '',
      sender: row.sender
    });

    const slaHours = SLA_HOURS[suggestion.priority] || 24;
    const slaDueAt = computeSlaDueAt(row.receivedAt, suggestion.priority);
    const isUrgentDirect = Boolean(suggestion.directNotify);

    insertReq.run(
      row.id,
      row.sender,
      studentAccount ? studentAccount.id : '',
      row.role,
      subject,
      suggestion.entities.locationLabel,
      row.text,
      'Imported message',
      row.receivedAt,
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
      JSON.stringify(suggestion),
      suggestion.source,
      row.receivedAt
    );

    insertAudit.run(
      row.id,
      'AI Suggested',
      'Triage Engine',
      'System',
      `Suggested ${suggestion.categoryLabel} / ${suggestion.priority.toUpperCase()}${suggestion.isP0 ? ' (P0)' : ''} -> ${suggestion.departmentLabel}. Reason: ${suggestion.reason}`,
      row.receivedAt
    );

    if (isUrgentDirect) {
      emitDualOrDirectNotifications(db, {
        requestId: row.id,
        suggestion,
        locationLabel: suggestion.entities.locationLabel,
        timingLabel: suggestion.entities.timingLabel,
        text: row.text,
        sender: row.sender,
        createdAt: row.receivedAt
      });
    }
  }
}

export function addAuditLog(db, { requestId, stage, actorName, actorRole, details, createdAt = new Date().toISOString() }) {
  db.prepare(`
    INSERT INTO audit_logs (request_id, stage, actor_name, actor_role, details, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(requestId, stage, actorName, actorRole, details, createdAt);
}

export function createTeamNotification(
  db,
  {
    requestId,
    team,
    recipientName = '',
    room = '',
    timing = '',
    priority = 'MEDIUM',
    notificationType = 'Direct',
    message,
    createdAt = new Date().toISOString()
  }
) {
  const resolvedRecipient = recipientName || TEAMS[team]?.fieldPerson || 'Field Technician';
  db.prepare(`
    INSERT INTO team_notifications (
      request_id, team, recipient_name, room, timing, priority, notification_type, message, acknowledged, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?)
  `).run(requestId, team, resolvedRecipient, room || 'General Campus', timing || 'Standard SLA', priority, notificationType, message, createdAt);
}

export function emitDualOrDirectNotifications(
  db,
  { requestId, suggestion, locationLabel, timingLabel, text, sender, createdAt = new Date().toISOString() }
) {
  const room = suggestion.entities.roomOrAsset || suggestion.entities.zone;
  const priorityLabel = suggestion.isP0 ? 'P0' : 'HIGH';

  // Destination (b): Direct alert to field specialist (e.g. Medical / Security / Electrician) — zero approval delay
  createTeamNotification(db, {
    requestId,
    team: suggestion.team,
    recipientName: suggestion.fieldPerson,
    room,
    timing: timingLabel,
    priority: priorityLabel,
    notificationType: suggestion.dualNotify ? 'Dual-Field' : 'Direct',
    message: `[Direct Urgent Alert — No Staff Approval Needed] ${requestId} at ${locationLabel} (${timingLabel}): "${text}" | Reporter: ${sender}`,
    createdAt
  });

  // Destination (a): Simultaneous dual alert to Meghna Rao (Duty Staff)
  if (suggestion.dualNotify) {
    createTeamNotification(db, {
      requestId,
      team: 'staff_desk',
      recipientName: 'Meghna Rao (Duty Staff)',
      room,
      timing: timingLabel,
      priority: priorityLabel,
      notificationType: 'Dual-Staff',
      message: `[Dual Alert -> Duty Staff] ${requestId} P0/Safety triggered at ${locationLabel} (${timingLabel}). Simultaneously notified ${suggestion.fieldPerson} (${suggestion.departmentLabel}).`,
      createdAt
    });
  }

  // Direct simultaneous alert to Hostel Warden when health, hostel safety, lift, or intruder triggered
  if (suggestion.notifyWardenDirect && suggestion.team !== 'warden') {
    createTeamNotification(db, {
      requestId,
      team: 'warden',
      recipientName: 'Hostel Warden (Duty Officer)',
      room,
      timing: timingLabel,
      priority: priorityLabel,
      notificationType: 'Dual-Warden',
      message: `[Direct Warden Emergency Alert — No Staff Approval Needed] ${requestId} (${suggestion.departmentLabel}) at ${locationLabel} (${timingLabel}): "${text}" | Reporter: ${sender}`,
      createdAt
    });
  }

  // Record in P0 Emergency Dispatch Log automatically for health & P0 safety incidents
  if (suggestion.isP0 || suggestion.isHealthEmergency) {
    const unitLabel = suggestion.departmentLabel || 'Emergency Response';
    db.prepare(`
      INSERT INTO p0_dispatches (request_id, target_unit, notes, dispatched_by, dispatched_at)
      VALUES (?, ?, ?, 'AI Dispatch Engine', ?)
    `).run(
      requestId,
      unitLabel,
      `Auto-dispatched directly without approval: ${locationLabel} (${timingLabel}) -> ${unitLabel} (${suggestion.fieldPerson}).`,
      createdAt
    );
  }

  addAuditLog(db, {
    requestId,
    stage: suggestion.dualNotify ? 'Notified Directly (Dual: Staff + Field)' : 'Notified Directly',
    actorName: 'AI Dispatch Engine',
    actorRole: 'System',
    details: suggestion.dualNotify
      ? `Notified directly — no approval needed. Dual dispatch sent simultaneously to (a) Meghna Rao (Duty Staff) AND (b) ${suggestion.notifyWardenDirect ? 'Hostel Warden + ' : ''}${suggestion.fieldPerson} (${suggestion.departmentLabel}, ETA ~${suggestion.etaMinutes}m).`
      : `Notified directly — no approval needed. Dispatched to ${suggestion.fieldPerson} (${suggestion.departmentLabel}, ETA ~${suggestion.etaMinutes}m).`,
    createdAt
  });
}

export function hydrateRequest(db, row) {
  if (!row) return null;
  const updates = db
    .prepare('SELECT id, author, role, text, created_at AS at FROM request_updates WHERE request_id = ? ORDER BY id ASC')
    .all(row.id);
  const auditLogs = db
    .prepare('SELECT id, stage, actor_name AS actorName, actor_role AS actorRole, details, created_at AS at FROM audit_logs WHERE request_id = ? ORDER BY id ASC')
    .all(row.id);
  const dispatches = db
    .prepare('SELECT id, target_unit AS targetUnit, notes, dispatched_by AS dispatchedBy, dispatched_at AS dispatchedAt FROM p0_dispatches WHERE request_id = ? ORDER BY id ASC')
    .all(row.id);
  const notifications = db
    .prepare(`
      SELECT id, team, recipient_name AS recipientName, room, timing, priority, notification_type AS notificationType,
             message, acknowledged, acknowledged_by AS acknowledgedBy, acknowledged_at AS acknowledgedAt, created_at AS at
      FROM team_notifications WHERE request_id = ? ORDER BY id DESC
    `)
    .all(row.id)
    .map((n) => ({ ...n, acknowledged: Boolean(n.acknowledged) }));

  let aiSuggestion = {};
  try {
    aiSuggestion = JSON.parse(row.ai_suggestion_json || '{}');
  } catch {
    aiSuggestion = {};
  }

  return {
    id: row.id,
    sender: row.sender,
    studentId: row.student_id,
    role: row.role,
    subject: row.subject,
    location: row.location,
    text: row.text,
    channel: row.channel,
    photoData: row.photo_data || '',
    workerPhotoData: row.worker_photo_data || '',
    receivedAt: row.received_at,
    clusterKey: row.cluster_key || '',
    zone: row.zone || 'General Campus',
    roomOrAsset: row.room_or_asset || '',
    building: row.building || '',
    mapX: row.map_x ?? null,
    mapY: row.map_y ?? null,
    meTooCount: row.me_too_count || 1,
    slaHours: row.sla_hours,
    slaDueAt: row.sla_due_at,
    aiSuggestion,
    review: {
      category: row.category,
      priority: row.priority,
      isP0: Boolean(row.is_p0),
      directNotified: Boolean(row.direct_notified),
      escalatedToSenior: Boolean(row.escalated_to_senior),
      hostelAlert: Boolean(row.hostel_alert),
      aiRecommendedTeam: row.ai_recommended_team || aiSuggestion.team || '',
      team: row.team,
      fieldPerson: row.field_person || aiSuggestion.fieldPerson || '',
      etaMinutes: row.eta_minutes || aiSuggestion.etaMinutes || 15,
      handoff: row.handoff,
      status: row.status,
      resolutionNote: row.resolution_note || '',
      updates,
      auditLogs,
      dispatches,
      notifications
    }
  };
}
