import assert from 'node:assert/strict';
import test from 'node:test';
import { runBenchmark } from '../benchmark.js';
import { calculateWhatIfScenario } from '../routes/triage.js';
import { createApp } from '../server.js';
import { categories, suggestTriage } from '../triage.js';

let server;
let baseUrl;
let db;

test.before(async () => {
  const created = await createApp({ dbPath: ':memory:' });
  db = created.db;
  server = created.app.listen(0);
  const { port } = server.address();
  baseUrl = `http://127.0.0.1:${port}`;
});

test.after(() => {
  if (server) server.close();
  if (db) db.close();
});

async function loginAs(accountId) {
  const res = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ accountId })
  });
  assert.equal(res.status, 200);
  return res.json();
}

test('1. M04 negation bug fix: "not urgent" does not return High', async () => {
  const sug = await suggestTriage({
    text: 'not urgent, I logged into wifi fine but need to change which phone receives the verification code. Where is that setting?'
  });
  assert.equal(sug.category, 'network');
  assert.equal(sug.priority, 'low');
  assert.equal(sug.directNotify, false);
});

test('2. M07 document phrase bug fix: "hostel urgent care form" does not return High', async () => {
  const sug = await suggestTriage({
    text: "hostel urgent care form is missing from the shared folder. I'm updating the noticeboard next week. Could you send the current PDF?"
  });
  assert.equal(sug.category, 'residence');
  assert.equal(sug.priority, 'low');
});

test('3. M08 case and whitespace bug fix: "  wIfI ..." matches network', async () => {
  const sug = await suggestTriage({
    text: "  wIfI won't let me join from the common room by the canteen. The page opens and then closes.  "
  });
  assert.equal(sug.category, 'network');
  assert.equal(sug.priority, 'medium');
});

test('4. M17 Hinglish medical emergency returns High / P0 and routes to Medical + Warden', async () => {
  const sug = await suggestTriage({
    text: 'mess ka paani peene ke baad abhi do log ko vomiting ho rahi hai. Warden ko call kiya, pickup nahi hua.'
  });
  assert.equal(sug.category, 'residence');
  assert.equal(sug.priority, 'high');
  assert.equal(sug.isP0, true);
  assert.equal(sug.directNotify, true);
  assert.match(sug.departmentLabel, /Medical \+ Warden/);
});

test('5. M05 lab fire alarm in C204 returns High / P0 and routes to Security + Facilities', async () => {
  const sug = await suggestTriage({
    text: 'lab fire alarm kept going in C204 and I can smell something burnt. We stepped out, please send someone to check now.'
  });
  assert.equal(sug.category, 'lab');
  assert.equal(sug.priority, 'high');
  assert.equal(sug.isP0, true);
  assert.equal(sug.team, 'facilities');
  assert.match(sug.departmentLabel, /Security \+ Facilities/);
  assert.equal(sug.entities.roomOrAsset, 'C204');
});

test('6. M09 exam tomorrow at 9 missing hall ticket returns High / P0 -> Exam Cell', async () => {
  const sug = await suggestTriage({
    text: 'exam tomorrow at 9 and my hall ticket is missing from the portal. Exam cell has my fee receipt and roll number.'
  });
  assert.equal(sug.category, 'exams');
  assert.equal(sug.priority, 'high');
  assert.equal(sug.isP0, true);
  assert.equal(sug.team, 'exams');
});

test('7. M27 sparking socket in C207 returns High / P0 and routes to Electrician', async () => {
  const sug = await suggestTriage({
    text: "The sparking socket in electronics lab C207 is smoking now. Students are outside the room and I've called security."
  });
  assert.equal(sug.category, 'lab');
  assert.equal(sug.priority, 'high');
  assert.equal(sug.isP0, true);
  assert.equal(sug.team, 'electrician');
  assert.equal(sug.entities.roomOrAsset, 'C207');
});

test('8. M36 trapped in hostel lift returns High / P0 and routes to Electrician + Warden', async () => {
  const sug = await suggestTriage({
    text: 'Someone is trapped in the hostel lift between ground and first floor right now. We can hear him. Security has been called.'
  });
  assert.equal(sug.category, 'residence');
  assert.equal(sug.priority, 'high');
  assert.equal(sug.isP0, true);
  assert.equal(sug.team, 'electrician');
  assert.match(sug.departmentLabel, /Electrician \+ Warden/);
});

test('9. Specialist routing: Plumber for leakage, Carpenter for cupboard/furniture', async () => {
  const leak = await suggestTriage({ text: 'Water pipe leakage in Neelkanth hostel washroom near room 108' });
  assert.equal(leak.team, 'plumber');
  const wood = await suggestTriage({ text: 'hostel cupboard key no longer turns in 318' });
  assert.equal(wood.team, 'carpenter');
});

test('10. Structured handoff preserves room number, timing, action, SLA, and contact without truncation', async () => {
  const sug = await suggestTriage({
    text: 'wifi is down on the second floor of Neelkanth hostel, room 217. It connects then says no internet. Started at 7:40.',
    sender: 'Aman Verma'
  });
  assert.match(sug.handoff, /Room 217/);
  assert.match(sug.handoff, /7:40/);
  assert.match(sug.handoff, /What to do:/);
  assert.match(sug.handoff, /By when:/);
  assert.match(sug.handoff, /Who to contact:/);
});

test('11. Repeat-room clustering groups M01+M02+M03 and M10+M11+M12 accurately', async () => {
  const staff = await loginAs('staff');
  const res = await fetch(`${baseUrl}/api/requests`, {
    headers: { Authorization: `Bearer ${staff.token}` }
  });
  assert.equal(res.status, 200);
  const body = await res.json();
  const wifiCluster = body.clusters.find((c) => c.requestIds.includes('M01'));
  const deskCluster = body.clusters.find((c) => c.requestIds.includes('M10'));
  assert.ok(wifiCluster);
  assert.deepEqual(wifiCluster.requestIds.sort(), ['M01', 'M02', 'M03']);
  assert.ok(deskCluster);
  assert.deepEqual(deskCluster.requestIds.sort(), ['M10', 'M11', 'M12']);
});

test('12. Distinct rooms C204 vs C207 and B114 vs A302 remain separate clusters', async () => {
  const m05 = await suggestTriage({ text: 'lab fire alarm kept going in C204' });
  const m27 = await suggestTriage({ text: 'The sparking socket in electronics lab C207 is smoking now' });
  assert.notEqual(m05.clusterKey, m27.clusterKey);

  const m16 = await suggestTriage({ text: 'exam room on the timetable is A302' });
  const m31 = await suggestTriage({ text: 'Exam room B114 has 34 seats' });
  assert.notEqual(m16.clusterKey, m31.clusterKey);
});

test('13. Seed auto-notifies P0 seed cases directly while keeping Low/Medium in "new" awaiting staff approval', async () => {
  const staff = await loginAs('staff');
  const list = await fetch(`${baseUrl}/api/requests`, {
    headers: { Authorization: `Bearer ${staff.token}` }
  }).then((r) => r.json());

  const m36 = list.requests.find((r) => r.id === 'M36');
  const m04 = list.requests.find((r) => r.id === 'M04');
  assert.equal(m36.review.directNotified, true);
  assert.equal(m36.review.status, 'assigned');
  assert.ok(m36.review.auditLogs.some((l) => l.stage.startsWith('Notified Directly')));

  assert.equal(m04.review.directNotified, false);
  assert.equal(m04.review.status, 'new');
});

test('14. Before/After benchmark on M01-M40 achieves 100% priority accuracy, 5/5 P0 recall, 0/2 M04/M07 false-High', async () => {
  const report = await runBenchmark();
  assert.equal(report.totalMessages, 40);
  assert.equal(report.legacy.p0RecallPct, 0);
  assert.equal(report.legacy.falsePositiveHighOnM04M07Pct, 100);
  assert.equal(report.upgraded.categoryAccuracyPct, 100);
  assert.equal(report.upgraded.priorityAccuracyPct, 100);
  assert.equal(report.upgraded.jointAccuracyPct, 100);
  assert.equal(report.upgraded.p0RecallPct, 100);
  assert.equal(report.upgraded.p0Caught, '5/5');
  assert.equal(report.upgraded.urgentUnderPrioritized, 0);
  assert.equal(report.upgraded.falsePositiveHighOnM04M07Pct, 0);
  assert.ok(report.upgraded.avgLatencyMs < 5);
});

test('15. JWT enforcement: unauthenticated request returns 401 and Student cannot call review (403)', async () => {
  const unauth = await fetch(`${baseUrl}/api/requests`);
  assert.equal(unauth.status, 401);

  const aman = await loginAs('aman');
  const forbidden = await fetch(`${baseUrl}/api/assign/M01/review`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${aman.token}` },
    body: JSON.stringify({ category: 'network', priority: 'high', team: 'network', handoff: 'Test', status: 'assigned' })
  });
  assert.equal(forbidden.status, 403);
});

test('16. JWT enforcement: Team Network cannot update ticket assigned to Carpenter (403)', async () => {
  const staff = await loginAs('staff');
  const netTeam = await loginAs('team-network');
  await fetch(`${baseUrl}/api/assign/M18/review`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${staff.token}` },
    body: JSON.stringify({ category: 'residence', priority: 'low', team: 'carpenter', handoff: 'Fix cupboard key in room 318', status: 'assigned' })
  });
  const res = await fetch(`${baseUrl}/api/assign/M18/team-status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${netTeam.token}` },
    body: JSON.stringify({ status: 'active' })
  });
  assert.equal(res.status, 403);
});

test('17. Direct Urgent Notification Flow: Aman submits P0 Wi-Fi outage -> auto-assigned & notified directly WITHOUT staff approval', async () => {
  const aman = await loginAs('aman');
  const createRes = await fetch(`${baseUrl}/api/requests`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${aman.token}` },
    body: JSON.stringify({
      subject: 'Room 204 Wi-Fi down before exam',
      location: 'Room 204',
      text: 'Room 204, Wi-Fi 3 din se band hai, exam kal hai'
    })
  });
  assert.equal(createRes.status, 201);
  const { request } = await createRes.json();
  assert.equal(request.review.isP0, true);
  assert.equal(request.review.directNotified, true);
  assert.equal(request.review.status, 'assigned');
  assert.equal(request.review.team, 'network');
  assert.ok(request.review.notifications.length >= 1);
  assert.match(request.review.updates[0].text, /Help is on the way/);
  globalThis.__demoRequestId = request.id;

  // Staff can still review & adjust routing AFTER direct notification went out
  const staff = await loginAs('staff');
  const corrRes = await fetch(`${baseUrl}/api/assign/${request.id}/review`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${staff.token}` },
    body: JSON.stringify({
      category: 'network',
      priority: 'high',
      isP0: true,
      team: 'network',
      handoff: request.aiSuggestion.handoff,
      status: 'assigned'
    })
  });
  assert.equal(corrRes.status, 200);
});

test('18. Team Acknowledge prevents escalation; unacknowledged P0 > 5 mins auto-escalates with 2nd notification', async () => {
  const netTeam = await loginAs('team-network');
  const elecTeam = await loginAs('team-electrician');
  const id = globalThis.__demoRequestId;

  // Acknowledge demo request so it does not auto-escalate
  const ackRes = await fetch(`${baseUrl}/api/requests/${id}/acknowledge`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${netTeam.token}` }
  });
  assert.equal(ackRes.status, 200);
  assert.equal((await ackRes.json()).request.review.notifications[0].acknowledged, true);

  // Submit unacknowledged sparking socket P0 and simulate 6 minutes elapsed -> auto-escalate
  const sara = await loginAs('sara');
  const sparkRes = await fetch(`${baseUrl}/api/requests`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${sara.token}` },
    body: JSON.stringify({
      subject: 'Sparking socket in C208',
      location: 'C208',
      text: 'Sparking socket is smoking in C208 right now'
    })
  });
  const sparkReq = (await sparkRes.json()).request;
  assert.equal(sparkReq.review.team, 'electrician');

  const escRes = await fetch(`${baseUrl}/api/requests/${sparkReq.id}/check-escalation`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${elecTeam.token}` },
    body: JSON.stringify({ simulateElapsedMinutes: 6 })
  }).then((r) => r.json());

  assert.equal(escRes.escalated, true);
  assert.equal(escRes.request.review.escalatedToSenior, true);
  assert.ok(escRes.request.review.notifications.some((n) => n.notificationType === 'Escalation'));
  assert.ok(escRes.request.review.auditLogs.some((l) => l.stage === 'Auto-Escalated (Timeout)'));
});

test('19. Student 1-Tap Emergency Help, Worker Photo Proof, and Confirmation Gate ("Yes, fixed" vs "No, still not fixed")', async () => {
  const netTeam = await loginAs('team-network');
  const aman = await loginAs('aman');
  const id = globalThis.__demoRequestId;

  const helpRes = await fetch(`${baseUrl}/api/requests/${id}/emergency-help`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${aman.token}` }
  });
  assert.equal(helpRes.status, 201);

  const doneRes = await fetch(`${baseUrl}/api/assign/${id}/team-status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${netTeam.token}` },
    body: JSON.stringify({
      status: 'pending_confirmation',
      resolutionNote: 'Replaced PoE switch port for Room 204',
      workerPhotoData: 'data:image/png;base64,iVBORw0KGgo='
    })
  });
  assert.equal(doneRes.status, 200);
  assert.equal((await doneRes.json()).request.review.status, 'pending_confirmation');

  const confirmRes = await fetch(`${baseUrl}/api/requests/${id}/confirm-fix`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${aman.token}` },
    body: JSON.stringify({ confirmed: true, feedback: 'Wi-Fi works fast now' })
  });
  assert.equal(confirmRes.status, 200);
  assert.equal((await confirmRes.json()).request.review.status, 'resolved');

  // Test rejection -> reopen + senior escalation on M01
  const staff = await loginAs('staff');
  await fetch(`${baseUrl}/api/assign/M01/review`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${staff.token}` },
    body: JSON.stringify({ category: 'network', priority: 'medium', team: 'network', handoff: 'Check Room 217 AP', status: 'assigned' })
  });
  await fetch(`${baseUrl}/api/assign/M01/team-status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${netTeam.token}` },
    body: JSON.stringify({ status: 'pending_confirmation', resolutionNote: 'Rebooted AP' })
  });
  const rejectRes = await fetch(`${baseUrl}/api/requests/M01/confirm-fix`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${aman.token}` },
    body: JSON.stringify({ confirmed: false, feedback: 'Still drops after 2 mins' })
  }).then((r) => r.json());
  assert.equal(rejectRes.request.review.status, 'assigned');
  assert.equal(rejectRes.request.review.isP0, true);
  assert.equal(rejectRes.request.review.escalatedToSenior, true);
});

test('20. Predictive System generates 5 rule-based alerts tagged "Sample data", supports Dismiss & Preventive Tasks', async () => {
  const staff = await loginAs('staff');
  const elecTeam = await loginAs('team-electrician');

  const pred = await fetch(`${baseUrl}/api/requests/predictive/alerts`, {
    headers: { Authorization: `Bearer ${staff.token}` }
  }).then((r) => r.json());

  assert.equal(pred.provenance, 'Sample data');
  const types = new Set(pred.alerts.map((a) => a.type));
  assert.ok(types.has('Repeat-Issue Warning'));
  assert.ok(types.has('Likely Next Failure'));
  assert.ok(types.has('Hotspot Forecast'));
  assert.ok(types.has('Peak-Load Forecast'));

  const socketAlert = pred.alerts.find((a) => a.id === 'PRED-FAILURE-LABS-BLOCK-C');
  assert.ok(socketAlert);

  // Create preventive task from alert
  const taskRes = await fetch(`${baseUrl}/api/requests/predictive/tasks`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${staff.token}` },
    body: JSON.stringify({
      predictionId: socketAlert.id,
      title: socketAlert.suggestedTaskTitle,
      zone: socketAlert.zone,
      room: socketAlert.room,
      team: 'electrician',
      reason: socketAlert.reason,
      evidence: socketAlert.evidence
    })
  });
  assert.equal(taskRes.status, 201);
  const createdTask = (await taskRes.json()).task;
  assert.equal(createdTask.status, 'Open');

  // Electrician marks preventive task Done
  const doneTask = await fetch(`${baseUrl}/api/requests/predictive/tasks/${createdTask.id}/done`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${elecTeam.token}` }
  }).then((r) => r.json());
  assert.equal(doneTask.task.status, 'Done');

  // Dismiss peak-load prediction
  await fetch(`${baseUrl}/api/requests/predictive/dismiss`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${staff.token}` },
    body: JSON.stringify({ predictionId: 'PRED-PEAK-LOAD' })
  });
  const afterDismiss = await fetch(`${baseUrl}/api/requests/predictive/alerts`, {
    headers: { Authorization: `Bearer ${staff.token}` }
  }).then((r) => r.json());
  assert.equal(afterDismiss.alerts.some((a) => a.id === 'PRED-PEAK-LOAD'), false);
});

test('21. Simulate AI Offline returns unavailable=true and Staff can manually route ticket', async () => {
  const staff = await loginAs('staff');
  const offlineRes = await fetch(`${baseUrl}/api/triage/suggest`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${staff.token}` },
    body: JSON.stringify({ text: 'wifi issue', simulateOffline: true })
  }).then((r) => r.json());
  assert.equal(offlineRes.unavailable, true);

  const manualRes = await fetch(`${baseUrl}/api/assign/M08/review`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${staff.token}` },
    body: JSON.stringify({
      category: 'network',
      priority: 'medium',
      isP0: false,
      team: 'network',
      handoff: 'What to do: Check captive portal near canteen common room. By when: 24h SLA.',
      status: 'assigned',
      manualMode: true
    })
  });
  assert.equal(manualRes.status, 200);
  const updated = (await manualRes.json()).request;
  assert.ok(updated.review.auditLogs.some((l) => l.stage === 'Manual Routed'));
});

test('22. What-If Scenario calculations respond accurately to loadMultiplier and onDutyStaff sliders', () => {
  const sample = [
    { status: 'new', priority: 'high', team: 'network' },
    { status: 'new', priority: 'high', team: 'labs' },
    { status: 'new', priority: 'medium', team: 'student' },
    { status: 'new', priority: 'low', team: 'accounts' }
  ];
  const base = calculateWhatIfScenario(sample, { onDutyStaff: 2, teamCapacityPerShift: 4, loadMultiplier: 1 });
  const spike = calculateWhatIfScenario(sample, { onDutyStaff: 2, teamCapacityPerShift: 4, loadMultiplier: 3 });
  assert.equal(spike.metrics.scaledTicketLoad, base.metrics.scaledTicketLoad * 3);
  assert.ok(spike.metrics.backlogClearanceHours > base.metrics.backlogClearanceHours);
});

test('23. Student +1 Me Too, P0 Dispatch, and Bulk Cluster Assignment', async () => {
  const aman = await loginAs('aman');
  const staff = await loginAs('staff');

  const meTooRes = await fetch(`${baseUrl}/api/requests/M01/me-too`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${aman.token}` }
  }).then((r) => r.json());
  assert.equal(meTooRes.request.meTooCount, 2);

  const dispRes = await fetch(`${baseUrl}/api/requests/M17/dispatch`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${staff.token}` },
    body: JSON.stringify({ targetUnit: 'Medical', notes: 'Send doctor to mess' })
  });
  assert.equal(dispRes.status, 201);

  const list = await fetch(`${baseUrl}/api/requests`, {
    headers: { Authorization: `Bearer ${staff.token}` }
  }).then((r) => r.json());
  const deskCluster = list.clusters.find((c) => c.requestIds.includes('M10'));
  const bulkRes = await fetch(`${baseUrl}/api/assign/cluster/bulk`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${staff.token}` },
    body: JSON.stringify({
      clusterKey: deskCluster.clusterKey,
      action: 'assign',
      team: 'student',
      priority: 'medium',
      handoff: 'Replace blue ribbon on Desk 2 printer'
    })
  });
  assert.equal(bulkRes.status, 200);
  assert.equal((await bulkRes.json()).updatedCount, 3);
});

test('24. Anonymous Teacher Report hides student identity; Teacher sees only issue & date; Admin sees full report', async () => {
  const aman = await loginAs('aman');
  const teacher = await loginAs('teacher');
  const admin = await loginAs('admin');

  const subRes = await fetch(`${baseUrl}/api/campus/anonymous-reports`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${aman.token}` },
    body: JSON.stringify({
      teacherName: 'Prof. K. Mehta',
      category: 'Schedule / Communication',
      issueSummary: 'Lab viva schedule changed without 24h notice',
      details: 'Notice was posted 1 hour before afternoon lab.'
    })
  });
  assert.equal(subRes.status, 201);
  const subBody = await subRes.json();
  assert.match(subBody.trackingCode, /^Anonymous Report #A-\d+/);

  const teacherView = await fetch(`${baseUrl}/api/campus/anonymous-reports`, {
    headers: { Authorization: `Bearer ${teacher.token}` }
  }).then((r) => r.json());
  assert.equal(teacherView.roleView, 'teacher-redacted');
  assert.equal(teacherView.reports[0].teacherName, undefined);
  assert.equal(teacherView.reports[0].details, undefined);

  const adminBlocked = await fetch(`${baseUrl}/api/campus/anonymous-reports`, {
    headers: { Authorization: `Bearer ${admin.token}` }
  });
  assert.equal(adminBlocked.status, 403);

  const unlock = await fetch(`${baseUrl}/api/campus/anonymous-reports/unlock`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${admin.token}` },
    body: JSON.stringify({ pin: process.env.ADMIN_HOD_PIN || '2026' })
  }).then((r) => r.json());
  assert.equal(unlock.unlocked, true);

  const adminView = await fetch(`${baseUrl}/api/campus/anonymous-reports`, {
    headers: { Authorization: `Bearer ${admin.token}`, 'X-HOD-Token': unlock.hodToken }
  }).then((r) => r.json());
  assert.equal(adminView.roleView, 'admin');
  assert.ok(adminView.reports.some((r) => r.trackingCode === subBody.trackingCode));
});

test('25. Student Hub supports Attendance, Timetable, Teacher Note Upload, and Topic Search', async () => {
  const teacher = await loginAs('teacher');
  const aman = await loginAs('aman');

  const upRes = await fetch(`${baseUrl}/api/campus/hub/notes`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${teacher.token}` },
    body: JSON.stringify({
      subject: 'Operating Systems',
      topic: 'Deadlock Prevention',
      title: 'Banker Algorithm Solved Sheet',
      summary: 'Step-by-step safety sequence matrix.'
    })
  });
  assert.equal(upRes.status, 201);

  const hubRes = await fetch(`${baseUrl}/api/campus/hub?q=Deadlock`, {
    headers: { Authorization: `Bearer ${aman.token}` }
  }).then((r) => r.json());
  assert.ok(hubRes.attendance.length >= 4);
  assert.ok(hubRes.timetable.length >= 6);
  assert.ok(hubRes.notes.some((n) => n.topic === 'Deadlock Prevention'));
});

test('26. 6-Stage Pipeline, Confidence Threshold (<0.60 manual_review), Safety Lock, Curated Citation & KB Auto-Suggest', async () => {
  const vague = await suggestTriage({ text: 'help please' });
  assert.ok(vague.confidence < 0.6);
  assert.equal(vague.routeMode, 'manual_review');
  assert.equal(vague.pipelineStages.length, 6);
  assert.equal(vague.evidence.lastVerified, '2026-12-01');

  const safety = await suggestTriage({ text: 'lab fire alarm kept going in C204' });
  assert.equal(safety.safetyModeLocked, true);
  assert.match(safety.reply, /SAFETY ALERT ACKNOWLEDGED/);

  const aman = await loginAs('aman');
  const kbRes = await fetch(`${baseUrl}/api/triage/kb-suggest`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${aman.token}` },
    body: JSON.stringify({ text: 'need to change which phone receives the verification code' })
  }).then((r) => r.json());
  assert.equal(kbRes.article.id, 'KB-NET-01');
});

test('27. Security: HTTP-only cookie auth enforces CSRF token on mutations', async () => {
  const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ accountId: 'aman' })
  });
  const setCookie = loginRes.headers.get('set-cookie') || '';
  assert.match(setCookie, /auth_token=/);
  assert.match(setCookie, /HttpOnly/i);
  const { csrfToken } = await loginRes.json();
  const cookieHeader = setCookie.split(';')[0];

  const noCsrf = await fetch(`${baseUrl}/api/requests/M01/me-too`, {
    method: 'POST',
    headers: { Cookie: cookieHeader }
  });
  assert.equal(noCsrf.status, 403);

  const withCsrf = await fetch(`${baseUrl}/api/requests/M01/me-too`, {
    method: 'POST',
    headers: { Cookie: cookieHeader, 'X-CSRF-Token': csrfToken }
  });
  assert.equal(withCsrf.status, 200);
});

test('28. Separate aiRecommendedTeam vs team, SLA riskLevel, and similarTickets populated', async () => {
  const staff = await loginAs('staff');
  const list = await fetch(`${baseUrl}/api/requests`, {
    headers: { Authorization: `Bearer ${staff.token}` }
  }).then((r) => r.json());

  const m04 = list.requests.find((r) => r.id === 'M04');
  assert.equal(m04.review.aiRecommendedTeam, 'network');
  assert.equal(m04.review.team, '');
  assert.ok(['Low', 'Medium', 'High'].includes(m04.sla.riskLevel));

  const m01 = list.requests.find((r) => r.id === 'M01');
  assert.ok(m01.similarTickets.some((s) => s.id === 'M02' || s.id === 'M03'));
});

test('29. Five Unseen Emergency Sentences return P0 + safetyModeLocked + Dual Routing (Meghna Staff + Field Person)', async () => {
  const aman = await loginAs('aman');
  const unseenCases = [
    {
      label: 'Hinglish lift trapped',
      text: 'Help! Neelkanth hostel lift me fas gaya hoon darwaza nahi khul raha right now',
      expectedTeam: 'electrician'
    },
    {
      label: 'Gas leak mess',
      text: 'Strong gas leak smell in Mess kitchen right now, evacuate now!',
      expectedTeam: 'facilities'
    },
    {
      label: 'Student unconscious',
      text: 'Emergency! Student fainted and is unconscious near library corridor, call an ambulance!',
      expectedTeam: 'medical'
    },
    {
      label: 'Bleeding heavily',
      text: 'Deep cut and bleeding heavily in Lab C204 workshop, need a doctor immediately!',
      expectedTeam: 'medical'
    },
    {
      label: 'Armed intruder',
      text: 'Armed intruder with knife near hostel gate, call the police right now!',
      expectedTeam: 'security'
    }
  ];

  for (const c of unseenCases) {
    const sug = await suggestTriage({ subject: c.label, text: c.text });
    assert.equal(sug.priority, 'high', `${c.label} priority must be high`);
    assert.equal(sug.isP0, true, `${c.label} must be P0`);
    assert.equal(sug.safetyModeLocked, true, `${c.label} must lock safety mode`);
    assert.equal(sug.dualNotify, true, `${c.label} must trigger dualNotify`);
    assert.equal(sug.team, c.expectedTeam, `${c.label} team mismatch`);

    const sub = await fetch(`${baseUrl}/api/requests`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${aman.token}` },
      body: JSON.stringify({ subject: c.label, text: c.text })
    });
    assert.equal(sub.status, 201);
    const created = (await sub.json()).request;
    assert.equal(created.review.isP0, true);
    assert.equal(created.review.directNotified, true);
    assert.ok(
      created.review.notifications.some((n) => n.notificationType === 'Dual-Staff' && n.recipientName.includes('Meghna')),
      `${c.label} must notify Meghna (Dual-Staff)`
    );
    assert.ok(
      created.review.notifications.some((n) => n.notificationType === 'Dual-Field' && n.team === c.expectedTeam),
      `${c.label} must notify Field specialist (Dual-Field)`
    );
    assert.ok(
      created.review.auditLogs.some((l) => l.stage === 'Notified Directly (Dual: Staff + Field)'),
      `${c.label} audit log must record dual notification`
    );
  }
});

test('30. 10-Factor Scoring: Negation First ("not urgent", "no emergency"), Short-Body Penalty & Factor Boost', async () => {
  const neg = await suggestTriage({ subject: 'Routine check', text: 'Not urgent and no emergency, just asking about wifi maintenance schedule.' });
  assert.notEqual(neg.priority, 'high');
  assert.equal(neg.isP0, false);

  const shortVague = await suggestTriage({ text: 'help' });
  assert.ok(shortVague.confidence < 0.6);
  assert.equal(shortVague.routeMode, 'manual_review');

  const multiSignal = await suggestTriage({ text: 'Electric shock and sparking socket with smoke in C207, evacuate now!' });
  assert.equal(multiSignal.isP0, true);
  assert.ok(multiSignal.confidence >= 0.9);
  assert.equal(multiSignal.entities.roomOrAsset, 'C207');
});

test('31. Warden Unified Dropdown Placement, Dropdown Login, Hostel/P0 Scope, PIN Unlock & No Ticket Close', async () => {
  const accRes = await fetch(`${baseUrl}/api/auth/accounts`).then((r) => r.json());
  const labels = accRes.accounts.map((a) => a.label);
  assert.equal(labels[0], 'Aman Verma · Student');
  assert.equal(labels[1], 'Sara Khan · Student');
  assert.equal(labels[2], 'Meghna Rao · Helpdesk Staff');
  assert.equal(labels[3], 'Hostel Warden · Warden');
  assert.equal(labels[4], 'Network Services · Receiving Team');

  const badLogin = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ accountId: 'warden', password: 'wrongpassword' })
  });
  assert.equal(badLogin.status, 401);

  const dropdownLogin = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ accountId: 'warden' })
  });
  assert.equal(dropdownLogin.status, 200);
  const dropdownData = await dropdownLogin.json();
  assert.equal(dropdownData.user.role, 'warden');

  const goodLogin = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ accountId: 'warden', password: 'demo123' })
  });
  assert.equal(goodLogin.status, 200);
  const setCookie = goodLogin.headers.get('set-cookie') || '';
  assert.match(setCookie, /auth_token=/);
  assert.match(setCookie, /HttpOnly/i);
  const { token, csrfToken, user } = await goodLogin.json();
  assert.equal(user.role, 'warden');
  const cookieHeader = setCookie.split(';')[0];

  // Warden sees P0 & Hostel requests + clusters
  const listRes = await fetch(`${baseUrl}/api/requests`, {
    headers: { Cookie: cookieHeader }
  }).then((r) => r.json());
  assert.ok(listRes.requests.some((r) => r.id === 'M05'));
  assert.ok(listRes.requests.some((r) => r.id === 'M01'));
  assert.ok(listRes.clusters.length >= 2);

  // Warden can save private note & mark hostel-level alert (with CSRF check on cookie mutation)
  const noteRes = await fetch(`${baseUrl}/api/requests/M05/warden-note`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookieHeader, 'X-CSRF-Token': csrfToken },
    body: JSON.stringify({ note: 'Warden inspected C204 perimeter', hostelAlert: true })
  });
  assert.equal(noteRes.status, 201);
  const noteBody = await noteRes.json();
  assert.equal(noteBody.request.review.hostelAlert, true);
  assert.equal(noteBody.request.wardenPrivateNotes[0].note, 'Warden inspected C204 perimeter');

  // Warden unlocks Anonymous Teacher Reports with configured ADMIN_HOD_PIN
  const unlockRes = await fetch(`${baseUrl}/api/campus/anonymous-reports/unlock`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ pin: process.env.ADMIN_HOD_PIN || '2026' })
  }).then((r) => r.json());
  assert.equal(unlockRes.unlocked, true);

  const anonView = await fetch(`${baseUrl}/api/campus/anonymous-reports`, {
    headers: { Authorization: `Bearer ${token}`, 'X-HOD-Token': unlockRes.hodToken }
  }).then((r) => r.json());
  assert.equal(anonView.roleView, 'admin');

  // Warden CANNOT close a ticket (status: resolved must return 403)
  const closeTry = await fetch(`${baseUrl}/api/assign/M05/review`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({
      category: 'labs',
      priority: 'high',
      isP0: true,
      team: 'facilities',
      handoff: 'Keep C204 cordoned off',
      status: 'resolved'
    })
  });
  assert.equal(closeTry.status, 403);

  // Daily hostel shift report includes P0 & resolved totals
  const shiftRes = await fetch(`${baseUrl}/api/requests/report/shift`, {
    headers: { Authorization: `Bearer ${token}` }
  }).then((r) => r.json());
  assert.ok(shiftRes.p0Total >= 5);
});

test('32. Task 1: Hostel Warden Category Order, AI Suggestion, and Staff Review Routing to Warden', async () => {
  const keys = Object.keys(categories);
  assert.deepEqual(keys, ['network', 'residence', 'accounts', 'student', 'lab', 'exams', 'warden', 'other']);
  assert.equal(categories.warden.label, 'Hostel Warden');

  const sug = await suggestTriage({
    subject: 'Hostel discipline & safety check',
    text: 'Need hostel warden approval for curfew night out and hostel safety discipline inspection in Block B.'
  });
  assert.equal(sug.category, 'warden');
  assert.equal(sug.categoryLabel, 'Hostel Warden');
  assert.equal(sug.team, 'warden');

  const staff = await loginAs('staff');
  const warden = await loginAs('warden');

  const revRes = await fetch(`${baseUrl}/api/assign/M07/review`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${staff.token}` },
    body: JSON.stringify({
      category: 'warden',
      priority: 'medium',
      isP0: false,
      team: 'warden',
      handoff: 'What to do: Hostel Warden share urgent care PDF. Location: Hostel Block noticeboard. By when: Within 24h SLA. Who to contact: Nirmal Joshi.',
      status: 'assigned'
    })
  });
  assert.equal(revRes.status, 200);
  const revBody = await revRes.json();
  assert.equal(revBody.request.review.category, 'warden');
  assert.equal(revBody.request.review.team, 'warden');
  assert.ok(revBody.request.review.notifications.some((n) => n.team === 'warden'));
  assert.ok(revBody.request.review.auditLogs.some((l) => l.stage === 'Approved' || l.stage === 'Overridden'));

  const wardenList = await fetch(`${baseUrl}/api/requests`, {
    headers: { Authorization: `Bearer ${warden.token}` }
  }).then((r) => r.json());
  assert.ok(wardenList.requests.some((r) => r.id === 'M07'));
  assert.ok(wardenList.teamNotifications.some((n) => n.requestId === 'M07' && n.team === 'warden'));
});

test('33. Task 2: Health Issues Route Directly to Medical + Warden (No Approval Wait) + 5 New Health Cases', async () => {
  const aman = await loginAs('aman');

  // Exact verification sentence from VERIFY #2
  const criticalRes = await fetch(`${baseUrl}/api/requests`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${aman.token}` },
    body: JSON.stringify({
      subject: 'Unconscious student',
      text: 'Student is unconscious in Room 217, not breathing'
    })
  });
  assert.equal(criticalRes.status, 201);
  const critical = (await criticalRes.json()).request;
  assert.equal(critical.review.isP0, true);
  assert.equal(critical.review.directNotified, true);
  assert.equal(critical.review.team, 'medical');
  assert.ok(critical.review.notifications.some((n) => n.notificationType === 'Dual-Staff'));
  assert.ok(critical.review.notifications.some((n) => n.notificationType === 'Dual-Field' && n.team === 'medical'));
  assert.ok(critical.review.notifications.some((n) => n.notificationType === 'Dual-Warden' && n.team === 'warden'));
  assert.ok(critical.review.dispatches.some((d) => d.targetUnit.includes('Medical + Warden')));
  assert.ok(critical.review.updates.some((u) => u.text.includes('Help is on the way — Medical + Warden')));

  const newHealthSentences = [
    { text: 'Fever severe and chills since morning in Room 112', expectedP0: false },
    { text: 'Diarrhoea severe after dinner in hostel mess', expectedP0: false },
    { text: 'Dog bite near main gate right now', expectedP0: false },
    { text: 'Throat swelling and allergic reaction in Lab C105', expectedP0: true },
    { text: 'Seene me dard aur saans nahi aa rahi hai', expectedP0: true }
  ];

  for (const h of newHealthSentences) {
    const sug = await suggestTriage({ text: h.text });
    assert.equal(sug.priority, 'high');
    assert.equal(sug.isP0, h.expectedP0);
    assert.equal(sug.isHealthEmergency, true);
    assert.equal(sug.directNotify, true);
    assert.equal(sug.notifyWardenDirect, true);
    assert.equal(sug.team, 'medical');
    assert.equal(sug.departmentLabel, 'Medical + Warden');
  }
});

test('34. Task 3: Campus Map Pin Coordinates Persist in SQLite and Share Across Student, Staff, Warden & Team', async () => {
  const aman = await loginAs('aman');
  const staff = await loginAs('staff');
  const warden = await loginAs('warden');
  const netTeam = await loginAs('team-network');

  const postRes = await fetch(`${baseUrl}/api/requests`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${aman.token}` },
    body: JSON.stringify({
      subject: 'Broken router in Hostel',
      location: 'hostel · Hostel Block, Room 215',
      text: 'wifi is down right now in hostel room 215 exam tomorrow',
      mapX: 118,
      mapY: 96,
      building: 'Neelkanth Hostel'
    })
  });
  assert.equal(postRes.status, 201);
  const created = (await postRes.json()).request;
  assert.equal(created.mapX, 118);
  assert.equal(created.mapY, 96);
  assert.equal(created.building, 'Neelkanth Hostel');

  for (const actor of [aman, staff, warden, netTeam]) {
    const res = await fetch(`${baseUrl}/api/requests`, {
      headers: { Authorization: `Bearer ${actor.token}` }
    }).then((r) => r.json());
    const found = res.requests.find((r) => r.id === created.id);
    assert.ok(found, `Ticket must be visible to ${actor.user.role}`);
    assert.equal(found.mapX, 118);
    assert.equal(found.mapY, 96);

    // Every role receives full shared mapPins including M01-M40 key locations & new student pin
    assert.ok(Array.isArray(res.mapPins), `${actor.user.role} must receive mapPins`);
    assert.ok(res.mapPins.some((p) => p.id === 'M01' && p.roomOrAsset === 'Room 217'));
    assert.ok(res.mapPins.some((p) => p.id === 'M05' && p.roomOrAsset === 'C204' && p.review.isP0));
    assert.ok(res.mapPins.some((p) => p.id === 'M27' && p.roomOrAsset === 'C207' && p.review.isP0));
    assert.ok(res.mapPins.some((p) => p.id === 'M10' && p.roomOrAsset === 'Desk 2'));
    assert.ok(res.mapPins.some((p) => p.id === 'M31' && p.roomOrAsset === 'B114'));
    assert.ok(res.mapPins.some((p) => p.id === 'M16' && p.roomOrAsset === 'A302'));
    assert.ok(res.mapPins.some((p) => p.id === created.id && p.mapX === 118 && p.mapY === 96));
  }
});

test('35. Bug 2 Verification: Five Hinglish Emergency Cases Return P0 + Dual Notify & Negation Cases Stay Low', async () => {
  const aman = await loginAs('aman');

  const hinglishCases = [
    {
      text: 'lift me fas gaya hoon saans ghut rahi hai',
      expectedTeam: 'electrician',
      expectedDept: /Electrician \+ Warden/
    },
    {
      text: 'mess ka khana kha ke ulti ho rahi hai sab bimar ho rahe hain',
      expectedTeam: 'medical',
      expectedDept: /Medical \+ Warden/
    },
    {
      text: 'socket se spark aa raha hai',
      expectedTeam: 'electrician',
      expectedDept: /Electrician \+ Warden/
    },
    {
      text: 'behosh ho gaya hai Room 217 me',
      expectedTeam: 'medical',
      expectedDept: /Medical \+ Warden/
    },
    {
      text: 'khoon beh raha hai ruk nahi raha',
      expectedTeam: 'medical',
      expectedDept: /Medical \+ Warden/
    }
  ];

  for (const hc of [
    ...hinglishCases,
    { text: 'mere dost ko asthma hai saans lene me dikkat aa rahi hai', expectedTeam: 'medical', expectedDept: /Medical \+ Warden/ },
    { text: 'mere dost ko asthama hai saans phool rahi hai inhaler nahi mil raha', expectedTeam: 'medical', expectedDept: /Medical \+ Warden/ },
    { text: 'baccho ki ladai ho gayi koi maar raha hai', expectedTeam: 'security', expectedDept: /Security \+ Warden/ }
  ]) {
    const sug = await suggestTriage({ text: hc.text });
    assert.equal(sug.priority, 'high', `"${hc.text}" must be High`);
    assert.equal(sug.isP0, true, `"${hc.text}" must be P0`);
    assert.equal(sug.safetyModeLocked, true, `"${hc.text}" must lock safety mode`);
    assert.equal(sug.dualNotify, true, `"${hc.text}" must dual-notify`);
    assert.equal(sug.team, hc.expectedTeam, `"${hc.text}" team mismatch`);
    assert.match(sug.departmentLabel, hc.expectedDept);

    const postRes = await fetch(`${baseUrl}/api/requests`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${aman.token}` },
      body: JSON.stringify({ subject: hc.text.slice(0, 40), text: hc.text })
    });
    assert.equal(postRes.status, 201);
    const created = (await postRes.json()).request;
    assert.equal(created.review.isP0, true);
    assert.equal(created.review.directNotified, true);
    assert.ok(created.review.notifications.some((n) => n.notificationType === 'Dual-Staff'));
    assert.ok(created.review.notifications.some((n) => n.notificationType === 'Dual-Field' && n.team === hc.expectedTeam));
  }

  for (const nonP0Health of ['ulti ho rahi hai', 'bukhaar hai tabiyat kharab hai']) {
    const hSug = await suggestTriage({ text: nonP0Health });
    assert.equal(hSug.priority, 'high', `"${nonP0Health}" must be High`);
    assert.equal(hSug.isP0, false, `"${nonP0Health}" must stay High (not P0)`);
    assert.equal(hSug.directNotify, true);
    assert.equal(hSug.team, 'medical');
  }

  for (const safeText of ['not urgent', 'hostel urgent care form']) {
    const safeSug = await suggestTriage({ text: safeText });
    assert.equal(safeSug.priority, 'low', `"${safeText}" must stay Low`);
    assert.equal(safeSug.isP0, false, `"${safeText}" must NEVER be P0`);
    assert.equal(safeSug.directNotify, false);
  }
});
