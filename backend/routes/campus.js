import { Router } from 'express';
import jwt from 'jsonwebtoken';
import { hashSecret, verifySecret } from '../db.js';
import { getJwtSecret, requireAuth } from './auth.js';

let cachedPinValue = '';
let cachedPinHash = '';
function getHodPinHash() {
  const currentPin = process.env.ADMIN_HOD_PIN || '2026';
  if (!cachedPinHash || cachedPinValue !== currentPin) {
    cachedPinValue = currentPin;
    cachedPinHash = hashSecret(currentPin);
  }
  return cachedPinHash;
}

const SAMPLE_ATTENDANCE = [
  { subject: 'Computer Networks', code: 'CS-302', attended: 28, total: 32, percentage: 87.5, status: 'Safe' },
  { subject: 'Material Science', code: 'ME-304', attended: 22, total: 30, percentage: 73.3, status: 'Low (<75%)' },
  { subject: 'Digital Electronics', code: 'EC-208', attended: 27, total: 30, percentage: 90.0, status: 'Safe' },
  { subject: 'Operating Systems', code: 'CS-306', attended: 25, total: 31, percentage: 80.6, status: 'Safe' }
];

const SAMPLE_TIMETABLE = [
  { day: 'Monday', time: '09:00 - 10:00', subject: 'Computer Networks', room: 'A302', faculty: 'Prof. S. Verma' },
  { day: 'Monday', time: '11:00 - 13:00', subject: 'Digital Electronics Lab', room: 'C207', faculty: 'Prof. K. Mehta' },
  { day: 'Tuesday', time: '10:00 - 11:00', subject: 'Material Science', room: 'A302', faculty: 'Prof. S. Verma' },
  { day: 'Wednesday', time: '14:00 - 16:00', subject: 'Networks Practical', room: 'C105', faculty: 'Prof. R. Tiwari' },
  { day: 'Thursday', time: '09:00 - 10:00', subject: 'Operating Systems', room: 'B114', faculty: 'Prof. K. Mehta' },
  { day: 'Friday', time: '10:00 - 11:00', subject: 'Material Science Tutorial', room: 'A305', faculty: 'Prof. S. Verma' }
];

function hasValidHodPin(req) {
  const pinToken = req.headers['x-hod-token'] || '';
  if (pinToken) {
    try {
      const decoded = jwt.verify(String(pinToken), getJwtSecret());
      if (decoded.scope === 'hod_anonymous_reports') return true;
    } catch {
      // fall through
    }
  }
  const rawPin = req.headers['x-hod-pin'] || '';
  return rawPin ? verifySecret(String(rawPin), getHodPinHash()) : false;
}

export function createCampusRouter(db) {
  const router = Router();

  // Admin / HOD / Warden / Staff unlocks full Anonymous Teacher Reports via PIN (scrypt-verified)
  router.post('/anonymous-reports/unlock', requireAuth(['Admin', 'warden', 'Staff']), (req, res) => {
    const pin = String(req.body?.pin || '').trim();
    if (!verifySecret(pin, getHodPinHash())) {
      return res.status(403).json({ error: 'Invalid Admin / HOD PIN.' });
    }
    const hodToken = jwt.sign({ scope: 'hod_anonymous_reports', by: req.user.id }, getJwtSecret(), { expiresIn: '2h' });
    return res.json({ unlocked: true, hodToken });
  });

  // Student submits an anonymous teacher report — name, roll number, and photo are NEVER stored
  router.post('/anonymous-reports', requireAuth(['Student']), (req, res) => {
    const { teacherName = '', category = '', issueSummary = '', details = '' } = req.body || {};
    if (!String(teacherName).trim() || !String(issueSummary).trim() || !String(details).trim()) {
      return res.status(400).json({ error: 'Teacher name, issue summary, and details are required.' });
    }

    const rowCount = db.prepare('SELECT COUNT(*) AS count FROM anonymous_reports').get().count;
    const codeNum = 201 + rowCount;
    const trackingCode = `Anonymous Report #A-${codeNum}`;
    const now = new Date().toISOString();
    const reportedDate = now.slice(0, 10);

    db.prepare(`
      INSERT INTO anonymous_reports (
        tracking_code, teacher_name, category, issue_summary, details, status, admin_notes, reported_date, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, 'Submitted', '', ?, ?, ?)
    `).run(
      trackingCode,
      String(teacherName).trim(),
      String(category || 'Teaching & Conduct').trim(),
      String(issueSummary).trim(),
      String(details).trim(),
      reportedDate,
      now,
      now
    );

    return res.status(201).json({
      trackingCode,
      status: 'Submitted',
      reportedDate,
      message: `Report filed anonymously. Save tracking code "${trackingCode}" to check status.`
    });
  });

  // Track anonymous report by code (no reporter identity exists)
  router.get('/anonymous-reports/track/:code', requireAuth(['Student', 'Staff', 'Admin', 'warden']), (req, res) => {
    const raw = decodeURIComponent(req.params.code).trim();
    const normalized = raw.startsWith('Anonymous Report') ? raw : `Anonymous Report ${raw.startsWith('#') ? raw : '#' + raw}`;
    const row = db
      .prepare('SELECT tracking_code AS trackingCode, category, issue_summary AS issueSummary, status, admin_notes AS adminNotes, reported_date AS reportedDate FROM anonymous_reports WHERE tracking_code = ?')
      .get(normalized);

    if (!row) {
      return res.status(404).json({ error: `No anonymous report found for "${raw}".` });
    }
    return res.json({ report: row });
  });

  // Admin / HOD / Warden / Staff (PIN-gated) sees full report; Teacher sees ONLY issue summary and date
  router.get('/anonymous-reports', requireAuth(['Admin', 'Teacher', 'warden', 'Staff']), (req, res) => {
    if (req.user.role === 'Admin' || req.user.role === 'warden' || req.user.role === 'Staff') {
      if (!hasValidHodPin(req)) {
        return res.status(403).json({
          pinRequired: true,
          error: 'HOD PIN verification required to view confidential Anonymous Teacher Reports.'
        });
      }
      const rows = db
        .prepare('SELECT tracking_code AS trackingCode, teacher_name AS teacherName, category, issue_summary AS issueSummary, details, status, admin_notes AS adminNotes, reported_date AS reportedDate FROM anonymous_reports ORDER BY created_at DESC')
        .all();
      return res.json({ roleView: 'admin', reports: rows });
    }

    const teacherRows = db
      .prepare('SELECT tracking_code AS trackingCode, category, issue_summary AS issueSummary, reported_date AS reportedDate, status FROM anonymous_reports ORDER BY created_at DESC')
      .all();
    return res.json({ roleView: 'teacher-redacted', reports: teacherRows });
  });

  router.patch('/anonymous-reports/:code', requireAuth(['Admin', 'warden', 'Staff']), (req, res) => {
    if (!hasValidHodPin(req)) {
      return res.status(403).json({ pinRequired: true, error: 'HOD PIN required.' });
    }
    const raw = decodeURIComponent(req.params.code).trim();
    const normalized = raw.startsWith('Anonymous Report') ? raw : `Anonymous Report ${raw.startsWith('#') ? raw : '#' + raw}`;
    const existing = db.prepare('SELECT * FROM anonymous_reports WHERE tracking_code = ?').get(normalized);
    if (!existing) {
      return res.status(404).json({ error: 'Anonymous report not found.' });
    }

    const { status = existing.status, adminNotes = existing.admin_notes } = req.body || {};
    const now = new Date().toISOString();
    db.prepare('UPDATE anonymous_reports SET status = ?, admin_notes = ?, updated_at = ? WHERE tracking_code = ?')
      .run(status, String(adminNotes || ''), now, normalized);

    const updated = db
      .prepare('SELECT tracking_code AS trackingCode, teacher_name AS teacherName, category, issue_summary AS issueSummary, details, status, admin_notes AS adminNotes, reported_date AS reportedDate FROM anonymous_reports WHERE tracking_code = ?')
      .get(normalized);
    return res.json({ report: updated });
  });

  // Student Hub: Attendance + Timetable + Notes search
  router.get('/hub', requireAuth(['Student', 'Teacher', 'Staff', 'Admin', 'warden']), (req, res) => {
    const q = String(req.query.q || '').trim().toLowerCase();
    let notes = db.prepare('SELECT id, subject, topic, title, summary, uploaded_by AS uploadedBy, created_at AS createdAt FROM hub_notes ORDER BY id DESC').all();
    if (q) {
      notes = notes.filter(
        (n) =>
          n.subject.toLowerCase().includes(q) ||
          n.topic.toLowerCase().includes(q) ||
          n.title.toLowerCase().includes(q) ||
          n.summary.toLowerCase().includes(q)
      );
    }
    res.json({
      attendance: SAMPLE_ATTENDANCE,
      timetable: SAMPLE_TIMETABLE,
      notes
    });
  });

  router.post('/hub/notes', requireAuth(['Teacher', 'Admin']), (req, res) => {
    const { subject = '', topic = '', title = '', summary = '' } = req.body || {};
    if (!String(subject).trim() || !String(topic).trim() || !String(title).trim()) {
      return res.status(400).json({ error: 'Subject, topic, and note title are required.' });
    }
    const now = new Date().toISOString();
    const info = db.prepare(`
      INSERT INTO hub_notes (subject, topic, title, summary, uploaded_by, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(
      String(subject).trim(),
      String(topic).trim(),
      String(title).trim(),
      String(summary || '').trim(),
      req.user.name,
      now
    );

    const created = db
      .prepare('SELECT id, subject, topic, title, summary, uploaded_by AS uploadedBy, created_at AS createdAt FROM hub_notes WHERE id = ?')
      .get(info.lastInsertRowid);
    return res.status(201).json({ note: created });
  });

  return router;
}
