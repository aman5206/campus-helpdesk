import { renderBenchmarkView } from './benchmark.js?v=1.8.0';
import { createCampusMapWidget, renderMapAndAnalytics, renderShiftReport } from './map.js?v=1.8.0';
import {
  el,
  fillSelect,
  renderPredictivePanel,
  renderRequestList,
  renderStaffTicket,
  renderStudentTicket,
  renderSummaryAndClusters
} from './staff.js?v=1.8.0';
import { renderTeamNotifications, renderTeamTicket } from './team.js?v=1.8.0';
import { computeSlaMetaOffline, matchKnowledgeBaseOffline, PRIORITIES, SLA_HOURS, STATUSES, suggestTriageOffline, TEAMS } from './triage.js?v=1.8.0';
import { generatePredictiveOffline, renderWhatIfLab } from './whatif.js?v=1.8.0';

const API_BASE = window.API_BASE_URL || 'http://localhost:3000';
const SESSION_KEY = 'campus-helpdesk-session-v1';
const OFFLINE_STORAGE_KEY = 'campus-helpdesk-offline-store-v1';

const FALLBACK_ACCOUNTS = [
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

const byId = (id) => document.getElementById(id);

const ui = {
  signin: byId('signin'),
  signinForm: byId('signin-form'),
  picker: byId('account-picker'),
  workspace: byId('workspace'),
  accountName: byId('account-name'),
  accountRole: byId('account-role'),
  pageTitle: byId('page-title'),
  pageDesc: byId('page-description'),
  notice: byId('notice'),
  backendStatus: byId('backend-status'),
  offlineAiToggle: byId('simulate-offline-toggle'),
  newRequestBtn: byId('new-request'),

  navRequests: byId('nav-requests'),
  navStaffReview: byId('nav-staff-review'),
  navIntake: byId('nav-intake'),
  navWhatIf: byId('nav-whatif'),
  navBenchmark: byId('nav-benchmark'),
  navMap: byId('nav-map'),
  navShift: byId('nav-shift'),
  navAnonymous: byId('nav-anonymous'),
  navHub: byId('nav-hub'),

  viewRequests: byId('view-requests'),
  viewWhatIf: byId('view-whatif'),
  viewBenchmark: byId('view-benchmark'),
  viewMap: byId('view-map'),
  viewShift: byId('view-shift'),
  viewAnonymous: byId('view-anonymous'),
  viewHub: byId('view-hub'),

  summaryStrip: byId('staff-summary-strip'),
  p0Banner: byId('p0-banner'),
  teamNotifications: byId('team-notifications'),
  predictivePanel: byId('predictive-panel'),
  clusterStrip: byId('cluster-strip'),
  query: byId('query'),
  statusFilter: byId('status-filter'),
  priorityFilter: byId('priority-filter'),
  priorityField: byId('priority-field'),
  requestCount: byId('request-count'),
  requestList: byId('request-list'),
  ticket: byId('ticket'),

  intakeDialog: byId('intake'),
  intakeForm: byId('intake-form'),
  intakeTitle: byId('intake-title'),
  reporterField: byId('reporter-field'),
  intakeSubject: byId('intake-subject'),
  intakeLocation: byId('intake-location'),
  intakeMapPicker: byId('intake-map-picker'),
  intakePinReset: byId('intake-pin-reset'),
  intakeMessage: byId('intake-message'),
  voiceInputBtn: byId('voice-input-btn'),
  voiceStatus: byId('voice-status'),
  kbSuggestBox: byId('kb-suggest-box'),
  meTooMatches: byId('me-too-matches'),
  intakePhoto: byId('intake-photo'),
  intakeError: byId('intake-error'),
  submitIntake: byId('submit-intake')
};

const state = {
  backendConnected: false,
  user: null,
  token: '',
  csrfToken: '',
  hodToken: '',
  accounts: FALLBACK_ACCOUNTS,
  seedMessages: [],
  requests: [],
  clusters: [],
  mapPins: [],
  activeOutages: [],
  teamNotifications: [],
  predictive: null,
  preventiveTasks: [],
  whatIfPresetMultiplier: 1,
  selectedId: null,
  activeTab: 'requests',
  simulateAiOffline: false,
  pendingPhotoData: '',
  pendingMapLocation: null
};

function setNotice(msg) {
  ui.notice.textContent = msg || '';
}

function updateBackendBadge(connected) {
  state.backendConnected = connected;
  if (connected) {
    ui.backendStatus.textContent = 'Backend: Connected (localhost:3000)';
    ui.backendStatus.className = 'status-dot status-online';
  } else {
    ui.backendStatus.textContent = 'Backend: Offline — using local data';
    ui.backendStatus.className = 'status-dot status-offline';
  }
}

async function fetchFromAPI(path, options = {}) {
  const headers = { ...(options.headers || {}) };
  if (state.token) headers.Authorization = `Bearer ${state.token}`;
  if (state.csrfToken) headers['X-CSRF-Token'] = state.csrfToken;
  if (state.hodToken) headers['X-HOD-Token'] = state.hodToken;
  if (options.body && !headers['Content-Type']) headers['Content-Type'] = 'application/json';

  try {
    const resp = await fetch(`${API_BASE}${path}`, { ...options, headers, credentials: 'include' });
    updateBackendBadge(true);
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      return { ok: false, status: resp.status, error: data.error || 'Request failed' };
    }
    return { ok: true, status: resp.status, data };
  } catch {
    updateBackendBadge(false);
    return { ok: false, offline: true };
  }
}

async function loadSeedSnapshot() {
  if (state.seedMessages.length > 0) return state.seedMessages;
  try {
    const resp = await fetch('./data/messages.json');
    state.seedMessages = await resp.json();
  } catch {
    state.seedMessages = [];
  }
  return state.seedMessages;
}

function readOfflineStore() {
  try {
    return JSON.parse(localStorage.getItem(OFFLINE_STORAGE_KEY) || '{}');
  } catch {
    return {};
  }
}

function writeOfflineStore(data) {
  localStorage.setItem(OFFLINE_STORAGE_KEY, JSON.stringify(data));
}

function buildOfflineData(seed) {
  const store = readOfflineStore();
  const extraSubmissions = Array.isArray(store.submissions) ? store.submissions : [];
  const overrides = store.overrides || {};
  const dispatches = store.dispatches || {};
  const meTooExtras = store.meToo || {};
  const updatesMap = store.updates || {};
  const dismissedIds = new Set(store.dismissedPredictions || []);
  const preventiveTasks = Array.isArray(store.preventiveTasks) ? store.preventiveTasks : [];

  const combined = [...extraSubmissions, ...seed].map((entry) => {
    const subject = entry.subject || entry.text.split(/\r?\n/, 1)[0].slice(0, 78);
    const sug = suggestTriageOffline({ subject, text: entry.text, location: entry.location || '', sender: entry.sender });
    const studentMatch = FALLBACK_ACCOUNTS.find((a) => a.role === 'Student' && a.name === entry.sender);
    const ov = overrides[entry.id] || {};
    const priority = ov.priority || sug.priority;
    const isUrgentDirect = Boolean(sug.directNotify);
    const status = ov.status || (isUrgentDirect ? 'assigned' : 'new');
    const team = ov.team ?? (isUrgentDirect ? sug.team : '');
    const handoff = ov.handoff ?? (isUrgentDirect ? sug.handoff : '');
    const slaHours = SLA_HOURS[priority] || 24;
    const receivedMs = Date.parse(entry.receivedAt) || Date.now();
    const slaDueAt = new Date(receivedMs + slaHours * 3600 * 1000).toISOString();
    const sla = computeSlaMetaOffline(entry.receivedAt, priority, status, slaDueAt);

    const notifications = isUrgentDirect
      ? [
          {
            id: 1,
            team,
            recipientName: sug.fieldPerson,
            room: sug.entities.roomOrAsset || sug.entities.zone,
            timing: sug.entities.timingLabel,
            priority: sug.isP0 ? 'P0' : 'HIGH',
            notificationType: sug.dualNotify ? 'Dual-Field' : 'Direct',
            message: `[Direct Urgent Alert — No Staff Approval Needed] ${entry.id} at ${sug.entities.locationLabel}`,
            acknowledged: Boolean(ov.acknowledged),
            acknowledgedBy: ov.acknowledgedBy || '',
            acknowledgedAt: ov.acknowledgedAt || '',
            at: entry.receivedAt
          },
          ...(sug.dualNotify
            ? [
                {
                  id: 2,
                  team: 'staff_desk',
                  recipientName: 'Meghna Rao (Duty Staff)',
                  room: sug.entities.roomOrAsset || sug.entities.zone,
                  timing: sug.entities.timingLabel,
                  priority: sug.isP0 ? 'P0' : 'HIGH',
                  notificationType: 'Dual-Staff',
                  message: `[Dual Alert -> Duty Staff] ${entry.id} triggered P0/Safety dispatch simultaneously to ${sug.fieldPerson}.`,
                  acknowledged: Boolean(ov.acknowledged),
                  acknowledgedBy: ov.acknowledgedBy || '',
                  acknowledgedAt: ov.acknowledgedAt || '',
                  at: entry.receivedAt
                }
              ]
            : [])
        ]
      : [];

    return {
      id: entry.id,
      sender: entry.sender,
      studentId: entry.studentId || studentMatch?.id || '',
      role: entry.role || 'Student',
      subject,
      location: entry.location || sug.entities.locationLabel,
      text: entry.text,
      channel: entry.channel || 'Imported message',
      photoData: entry.photoData || '',
      workerPhotoData: ov.workerPhotoData || '',
      receivedAt: entry.receivedAt,
      clusterKey: sug.clusterKey,
      zone: sug.entities.zone,
      roomOrAsset: sug.entities.roomOrAsset,
      building: entry.building || sug.entities.building || '',
      mapX: entry.mapX ?? null,
      mapY: entry.mapY ?? null,
      meTooCount: (entry.meTooCount || 1) + (meTooExtras[entry.id] || 0),
      slaHours,
      slaDueAt,
      sla: {
        ...sla,
        escalated: sla.breached || Boolean(ov.isP0 ?? sug.isP0) || Boolean(ov.escalatedToSenior)
      },
      aiSuggestion: sug,
      review: {
        category: ov.category ?? sug.category,
        priority,
        isP0: Boolean(ov.isP0 ?? sug.isP0),
        directNotified: isUrgentDirect,
        escalatedToSenior: Boolean(ov.escalatedToSenior),
        hostelAlert: Boolean(ov.hostelAlert),
        team,
        fieldPerson: sug.fieldPerson,
        etaMinutes: sug.etaMinutes,
        handoff,
        status,
        resolutionNote: ov.resolutionNote || '',
        updates: updatesMap[entry.id] || [],
        auditLogs: ov.auditLogs || [
          {
            stage: isUrgentDirect ? 'Notified Directly' : 'AI Suggested',
            actorName: 'Offline Triage Engine',
            actorRole: 'System',
            details: isUrgentDirect
              ? `Notified directly — no approval needed. Sent to ${sug.fieldPerson} (ETA ~${sug.etaMinutes}m).`
              : `Suggested ${sug.categoryLabel} / ${sug.priority.toUpperCase()} -> ${sug.departmentLabel}`,
            at: entry.receivedAt
          }
        ],
        dispatches: dispatches[entry.id] || [],
        notifications
      }
    };
  });

  const groups = new Map();
  for (const r of combined) {
    if (!r.clusterKey) continue;
    if (!groups.has(r.clusterKey)) groups.set(r.clusterKey, []);
    groups.get(r.clusterKey).push(r);
  }
  const clusters = [];
  const clusterMap = new Map();
  for (const [key, items] of groups.entries()) {
    if (items.length >= 2) {
      const c = {
        clusterKey: key,
        zone: items[0].zone,
        roomOrAsset: items[0].roomOrAsset,
        category: items[0].review.category,
        count: items.length,
        totalAffected: items.reduce((s, i) => s + i.meTooCount, 0),
        requestIds: items.map((i) => i.id),
        sampleSubject: items[0].subject,
        allResolved: items.every((i) => i.review.status === 'resolved')
      };
      clusters.push(c);
      clusterMap.set(key, c);
    }
  }

  const enriched = combined
    .map((r) => ({ ...r, clusterInfo: clusterMap.get(r.clusterKey) || null }))
    .sort((a, b) => Number(b.review.isP0) - Number(a.review.isP0) || Date.parse(b.receivedAt) - Date.parse(a.receivedAt));

  const predictive = generatePredictiveOffline(enriched, clusters, dismissedIds);

  let visible = enriched;
  if (state.user?.role === 'Student') visible = enriched.filter((r) => r.studentId === state.user.id);
  if (state.user?.role === 'Team') visible = enriched.filter((r) => r.review.team === state.user.team);
  if (state.user?.role === 'warden') {
    const wardenNotesMap = (store.wardenNotes && store.wardenNotes[state.user.id]) || {};
    visible = enriched
      .filter(
        (r) =>
          r.review.category === 'warden' ||
          r.review.team === 'warden' ||
          r.review.isP0 ||
          r.review.priority === 'high' ||
          /hostel|neelkanth|mess/i.test(`${r.zone} ${r.location}`)
      )
      .map((r) => ({ ...r, wardenPrivateNotes: wardenNotesMap[r.id] || [] }));
  }

  const activeOutages = enriched
    .filter((r) => r.review.status !== 'resolved' && r.roomOrAsset)
    .slice(0, 12)
    .map((r) => ({ id: r.id, subject: r.subject, zone: r.zone, roomOrAsset: r.roomOrAsset, meTooCount: r.meTooCount }));

  return { requests: visible, clusters, mapPins: enriched, activeOutages, teamNotifications: [], predictive, preventiveTasks };
}

async function refreshData() {
  if (state.user?.role === 'Teacher') {
    state.requests = [];
    state.clusters = [];
    renderActiveView();
    return;
  }
  const res = await fetchFromAPI('/api/requests');
  if (res.ok) {
    state.requests = res.data.requests;
    state.clusters = res.data.clusters;
    state.mapPins = res.data.mapPins || res.data.requests || [];
    state.activeOutages = res.data.activeOutages || [];
    state.teamNotifications = res.data.teamNotifications || [];
    state.predictive = res.data.predictive || null;
    state.preventiveTasks = res.data.preventiveTasks || [];
  } else {
    const seed = await loadSeedSnapshot();
    const offline = buildOfflineData(seed);
    state.requests = offline.requests;
    state.clusters = offline.clusters;
    state.mapPins = offline.mapPins || offline.requests || [];
    state.activeOutages = offline.activeOutages;
    state.teamNotifications = [];
    state.predictive = offline.predictive;
    state.preventiveTasks = offline.preventiveTasks;
  }
  renderActiveView();
}

function switchTab(tabName) {
  state.activeTab = tabName;
  const navMap = {
    requests: ui.navRequests,
    whatif: ui.navWhatIf,
    benchmark: ui.navBenchmark,
    map: ui.navMap,
    shift: ui.navShift,
    anonymous: ui.navAnonymous,
    hub: ui.navHub
  };
  const viewMap = {
    requests: ui.viewRequests,
    whatif: ui.viewWhatIf,
    benchmark: ui.viewBenchmark,
    map: ui.viewMap,
    shift: ui.viewShift,
    anonymous: ui.viewAnonymous,
    hub: ui.viewHub
  };
  for (const [k, btn] of Object.entries(navMap)) {
    btn.setAttribute('aria-current', k === tabName ? 'page' : 'false');
    viewMap[k].hidden = k !== tabName;
  }
  renderActiveView();
}

async function renderActiveView() {
  if (!state.user) return;
  const role = state.user.role;
  const isStaff = role === 'Staff' || role === 'Admin' || role === 'warden';
  const isTeam = role === 'Team';
  const isTeacher = role === 'Teacher';
  const isStudent = role === 'Student';

  // Role-based menu enforcement (Task 2): show ONLY what this role needs
  ui.newRequestBtn.hidden = true;
  ui.offlineAiToggle.hidden = role !== 'Staff';
  ui.navRequests.hidden = isTeacher || role === 'Admin';
  if (ui.navStaffReview) ui.navStaffReview.hidden = role !== 'Staff';
  ui.navIntake.hidden = !isStudent;
  ui.navWhatIf.hidden = role !== 'Staff';
  ui.navBenchmark.hidden = !(role === 'Staff' || role === 'Admin');
  ui.navMap.hidden = false;
  ui.navShift.hidden = !(role === 'Staff' || role === 'warden' || role === 'Admin');
  ui.navAnonymous.hidden = isTeam;
  ui.navHub.hidden = !(isStudent || isTeacher);
  ui.priorityField.hidden = isStudent;

  if (state.activeTab === 'requests') {
    if (isStaff) {
      if (role === 'warden' && (state.teamNotifications?.length || state.preventiveTasks?.length)) {
        renderTeamNotifications(
          ui.teamNotifications,
          state.teamNotifications,
          state.preventiveTasks,
          (id) => {
            state.selectedId = id;
            renderRequestsPane();
          },
          handleAcknowledge,
          handleMarkTaskDone
        );
      } else {
        ui.teamNotifications.hidden = true;
      }
      renderSummaryAndClusters({
        summaryContainer: ui.summaryStrip,
        p0Container: ui.p0Banner,
        clusterContainer: ui.clusterStrip,
        requests: state.requests,
        clusters: state.clusters,
        onSelectRequest: (id) => {
          state.selectedId = id;
          renderRequestsPane();
        },
        onBulkCluster: handleBulkCluster
      });
      renderPredictivePanel({
        container: ui.predictivePanel,
        predictive: state.predictive,
        preventiveTasks: state.preventiveTasks,
        onDismissPrediction: handleDismissPrediction,
        onCreatePreventiveTask: handleCreatePreventiveTask,
        onOpenWhatIfPreset: (mult) => {
          state.whatIfPresetMultiplier = mult;
          switchTab('whatif');
        },
        onMarkTaskDone: handleMarkTaskDone
      });
    } else if (isTeam) {
      ui.summaryStrip.hidden = true;
      ui.p0Banner.hidden = true;
      ui.predictivePanel.hidden = true;
      ui.clusterStrip.hidden = true;
      renderTeamNotifications(
        ui.teamNotifications,
        state.teamNotifications,
        state.preventiveTasks,
        (id) => {
          state.selectedId = id;
          renderRequestsPane();
        },
        handleAcknowledge,
        handleMarkTaskDone
      );
    } else {
      ui.summaryStrip.hidden = true;
      ui.p0Banner.hidden = true;
      ui.predictivePanel.hidden = true;
      ui.clusterStrip.hidden = true;
      ui.teamNotifications.hidden = true;
    }
    renderRequestsPane();
  } else if (state.activeTab === 'whatif') {
    renderWhatIfLab({
      container: ui.viewWhatIf,
      requests: state.requests,
      presetMultiplier: state.whatIfPresetMultiplier,
      onRunServerWhatIf: async (params) => {
        const res = await fetchFromAPI('/api/triage/whatif', { method: 'POST', body: JSON.stringify(params) });
        return res.ok ? res.data : null;
      }
    });
  } else if (state.activeTab === 'benchmark') {
    const seed = await loadSeedSnapshot();
    await renderBenchmarkView({
      container: ui.viewBenchmark,
      seedMessages: seed,
      fetchBenchmark: async () => {
        const res = await fetchFromAPI('/api/triage/benchmark');
        return res.ok ? res.data : null;
      }
    });
  } else if (state.activeTab === 'map') {
    renderMapAndAnalytics({
      container: ui.viewMap,
      requests: state.requests,
      clusters: state.clusters,
      mapPins: state.mapPins,
      currentUser: state.user
    });
  } else if (state.activeTab === 'shift') {
    renderShiftReport({
      container: ui.viewShift,
      requests: state.requests,
      clusters: state.clusters,
      userRole: state.user?.role || ''
    });
  } else if (state.activeTab === 'anonymous') {
    await renderAnonymousSection();
  } else if (state.activeTab === 'hub') {
    await renderStudentHubSection();
  }
}

function renderRequestsPane() {
  const role = state.user.role;
  const q = ui.query.value.trim().toLowerCase();
  const statusVal = ui.statusFilter.value;
  const prioVal = ui.priorityFilter.value;

  const visible = state.requests.filter((r) => {
    const hay = `${r.id} ${r.subject} ${r.text} ${r.location} ${r.roomOrAsset} ${r.sender}`.toLowerCase();
    if (q && !hay.includes(q)) return false;
    if (statusVal && r.review.status !== statusVal) return false;
    if (role !== 'Student' && prioVal && r.review.priority !== prioVal) return false;
    return true;
  });

  const selected = visible.find((r) => r.id === state.selectedId) || visible[0] || null;
  state.selectedId = selected?.id || null;
  ui.requestCount.textContent = `${visible.length} of ${state.requests.length} requests`;

  renderRequestList(ui.requestList, visible, state.selectedId, role, (id) => {
    state.selectedId = id;
    renderRequestsPane();
  });

  if (role === 'Staff' || role === 'Admin' || role === 'warden') {
    renderStaffTicket({
      container: ui.ticket,
      request: selected,
      userRole: role,
      simulateOffline: state.simulateAiOffline,
      onSuggest: handleSuggest,
      onSaveReview: (changes) => handleSaveReview(selected.id, changes),
      onSendUpdate: (text) => handleSendUpdate(selected.id, text),
      onDispatchP0: handleDispatchP0,
      onSimulateEscalation: handleSimulateEscalation,
      onSaveWardenNote: handleSaveWardenNote
    });
  } else if (role === 'Team') {
    renderTeamTicket({
      container: ui.ticket,
      request: selected,
      onTeamStatus: handleTeamStatus,
      onAcknowledge: handleAcknowledge,
      onOpenMap: () => switchTab('map')
    });
  } else {
    renderStudentTicket(ui.ticket, selected, handleConfirmFix, handleEmergencyHelp);
  }
}

async function handleAcknowledge(requestId) {
  const res = await fetchFromAPI(`/api/requests/${requestId}/acknowledge`, { method: 'POST' });
  if (!res.ok && res.offline) {
    const store = readOfflineStore();
    store.overrides = store.overrides || {};
    store.overrides[requestId] = {
      ...(store.overrides[requestId] || {}),
      acknowledged: true,
      acknowledgedBy: state.user.name,
      acknowledgedAt: new Date().toISOString()
    };
    writeOfflineStore(store);
  }
  setNotice(`Notification acknowledged for ${requestId}.`);
  await refreshData();
}

async function handleSimulateEscalation(requestId) {
  const res = await fetchFromAPI(`/api/requests/${requestId}/check-escalation`, {
    method: 'POST',
    body: JSON.stringify({ simulateElapsedMinutes: 6 })
  });
  if (res.ok) {
    setNotice(
      res.data.escalated
        ? `Unacknowledged timeout reached: ${requestId} auto-escalated to Senior / Warden (2nd notification sent).`
        : `${requestId} already acknowledged or already escalated.`
    );
  } else {
    setNotice('Timeout escalation check simulated.');
  }
  await refreshData();
}

async function handleSaveWardenNote(requestId, note, hostelAlert) {
  const res = await fetchFromAPI(`/api/requests/${requestId}/warden-note`, {
    method: 'POST',
    body: JSON.stringify({ note, hostelAlert })
  });
  if (!res.ok && res.offline) {
    const store = readOfflineStore();
    if (note) {
      store.wardenNotes = store.wardenNotes || {};
      store.wardenNotes[state.user.id] = store.wardenNotes[state.user.id] || {};
      store.wardenNotes[state.user.id][requestId] = store.wardenNotes[state.user.id][requestId] || [];
      store.wardenNotes[state.user.id][requestId].unshift({
        id: Date.now(),
        requestId,
        note,
        at: new Date().toISOString()
      });
    }
    if (typeof hostelAlert === 'boolean') {
      store.overrides = store.overrides || {};
      store.overrides[requestId] = { ...(store.overrides[requestId] || {}), hostelAlert };
    }
    writeOfflineStore(store);
  } else if (!res.ok) {
    setNotice(res.error || 'Could not update warden note.');
    return;
  }
  setNotice(
    typeof hostelAlert === 'boolean'
      ? `${hostelAlert ? 'Hostel-level alert marked' : 'Hostel-level alert cleared'} for ${requestId}.`
      : `Private warden note saved for ${requestId}.`
  );
  await refreshData();
}

async function handleEmergencyHelp(requestId) {
  const res = await fetchFromAPI(`/api/requests/${requestId}/emergency-help`, { method: 'POST' });
  if (res.ok) {
    setNotice(`Emergency Help ping sent! Security & Chief Warden alerted for ${requestId}.`);
  } else {
    setNotice(`Offline emergency alert logged for ${requestId}. Call campus security ext. 100.`);
  }
  await refreshData();
}

async function handleDismissPrediction(predictionId) {
  const res = await fetchFromAPI('/api/requests/predictive/dismiss', {
    method: 'POST',
    body: JSON.stringify({ predictionId })
  });
  if (!res.ok && res.offline) {
    const store = readOfflineStore();
    store.dismissedPredictions = [...(store.dismissedPredictions || []), predictionId];
    writeOfflineStore(store);
  }
  setNotice(`Dismissed predictive alert.`);
  await refreshData();
}

async function handleCreatePreventiveTask(alert) {
  const res = await fetchFromAPI('/api/requests/predictive/tasks', {
    method: 'POST',
    body: JSON.stringify({
      predictionId: alert.id,
      title: alert.suggestedTaskTitle || alert.title,
      zone: alert.zone,
      room: alert.room,
      team: alert.suggestedTeam || 'facilities',
      reason: alert.reason,
      evidence: alert.evidence
    })
  });
  if (!res.ok && res.offline) {
    const store = readOfflineStore();
    store.preventiveTasks = store.preventiveTasks || [];
    store.preventiveTasks.unshift({
      id: Date.now(),
      predictionId: alert.id,
      title: alert.suggestedTaskTitle || alert.title,
      zone: alert.zone,
      room: alert.room,
      team: alert.suggestedTeam || 'facilities',
      reason: alert.reason,
      evidence: alert.evidence,
      provenance: 'Sample data',
      status: 'Open'
    });
    writeOfflineStore(store);
  }
  setNotice(`Preventive task created for ${TEAMS[alert.suggestedTeam] || alert.suggestedTeam}.`);
  await refreshData();
}

async function handleMarkTaskDone(taskId) {
  const res = await fetchFromAPI(`/api/requests/predictive/tasks/${taskId}/done`, { method: 'PATCH' });
  if (!res.ok && res.offline) {
    const store = readOfflineStore();
    store.preventiveTasks = (store.preventiveTasks || []).map((t) =>
      t.id === taskId ? { ...t, status: 'Done', completedBy: state.user.name } : t
    );
    writeOfflineStore(store);
  }
  setNotice('Preventive task marked Done.');
  await refreshData();
}

async function renderAnonymousSection() {
  ui.viewAnonymous.replaceChildren();
  const card = el('section', undefined, 'panel-card');
  const role = state.user.role;

  if (role === 'Student') {
    card.append(
      el('h2', 'Anonymous Teacher Report'),
      el(
        'p',
        'Your identity is never attached to this report. Only Admin / HOD views full details; the teacher sees only the issue summary and date. Save your tracking code.',
        'muted'
      )
    );

    if (role === 'Student') {
      const form = el('form', undefined, 'review-form');
      const teacherIn = document.createElement('input');
      teacherIn.placeholder = 'e.g., Prof. K. Mehta';
      teacherIn.required = true;
      const catIn = document.createElement('select');
      for (const c of ['Grading & Feedback Clarity', 'Pacing & Syllabus Coverage', 'Lab Conduct & Safety', 'Schedule / Communication']) {
        const opt = el('option', c);
        opt.value = c;
        catIn.append(opt);
      }
      const sumIn = document.createElement('input');
      sumIn.placeholder = 'Short summary of issue';
      sumIn.required = true;
      const detIn = el('textarea');
      detIn.rows = 3;
      detIn.placeholder = 'Describe the concern objectively without mentioning your name.';
      detIn.required = true;

      const subBtn = el('button', 'Submit Anonymous Report', 'primary');
      subBtn.type = 'submit';
      const outMsg = el('p', '', 'notice');

      form.append(
        labeledNode('Teacher Name', teacherIn),
        labeledNode('Category', catIn),
        labeledNode('Issue Summary', sumIn),
        labeledNode('Details', detIn),
        subBtn,
        outMsg
      );

      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const res = await fetchFromAPI('/api/campus/anonymous-reports', {
          method: 'POST',
          body: JSON.stringify({
            teacherName: teacherIn.value,
            category: catIn.value,
            issueSummary: sumIn.value,
            details: detIn.value
          })
        });
        if (res.ok) {
          outMsg.textContent = `${res.data.message}`;
          form.reset();
        } else {
          outMsg.textContent = res.error || 'Offline: Anonymous submissions require active backend connection.';
        }
      });
      card.append(form);
    }

    const trackForm = el('form', undefined, 'review-form');
    trackForm.append(el('h3', 'Track Anonymous Report'));
    const codeIn = document.createElement('input');
    codeIn.placeholder = 'e.g., #A-201';
    const trackBtn = el('button', 'Check Status');
    trackBtn.type = 'submit';
    const trackOut = el('div', undefined, 'assistant');
    trackOut.hidden = true;
    trackForm.append(labeledNode('Tracking Code', codeIn), trackBtn, trackOut);
    trackForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const res = await fetchFromAPI(`/api/campus/anonymous-reports/track/${encodeURIComponent(codeIn.value.trim())}`);
      trackOut.hidden = false;
      if (res.ok) {
        const r = res.data.report;
        trackOut.replaceChildren(
          el('strong', `${r.trackingCode} · Status: ${r.status}`),
          el('p', `Date: ${r.reportedDate} · Category: ${r.category}`),
          el('p', `Issue: ${r.issueSummary}`),
          el('p', r.adminNotes ? `HOD Note: ${r.adminNotes}` : 'Awaiting HOD review.')
        );
      } else {
        trackOut.replaceChildren(el('p', res.error || 'Report code not found.'));
      }
    });
    card.append(trackForm);
  } else if (role === 'Admin' || role === 'Teacher' || role === 'warden' || role === 'Staff') {
    const isPrivileged = role === 'Admin' || role === 'warden' || role === 'Staff';
    const res = await fetchFromAPI('/api/campus/anonymous-reports');
    card.append(
      el(
        'h2',
        isPrivileged
          ? `Anonymous Teacher Reports — ${role === 'warden' ? 'Hostel Warden Review' : role === 'Staff' ? 'Staff Review' : 'Admin / HOD Review'}`
          : 'Anonymous Teacher Feedback'
      ),
      el(
        'p',
        isPrivileged
          ? 'PIN-gated confidential HOD / Warden review view. Student name, roll number, and photo are never stored.'
          : 'Privacy-redacted view: shows only the issue category, summary, and date. Reporter identity is never recorded or shown.',
        'muted'
      )
    );
    if (isPrivileged && !res.ok && res.status === 403) {
      const pinForm = el('form', undefined, 'review-form');
      const pinIn = document.createElement('input');
      pinIn.type = 'password';
      pinIn.placeholder = 'Enter Admin / HOD PIN';
      pinIn.required = true;
      const unlockBtn = el('button', 'Unlock Confidential View', 'primary');
      unlockBtn.type = 'submit';
      const pinErr = el('p', '', 'error');
      pinForm.append(labeledNode('Admin / HOD PIN', pinIn), unlockBtn, pinErr);
      pinForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const unlockRes = await fetchFromAPI('/api/campus/anonymous-reports/unlock', {
          method: 'POST',
          body: JSON.stringify({ pin: pinIn.value })
        });
        if (unlockRes.ok) {
          state.hodToken = unlockRes.data.hodToken;
          await renderAnonymousSection();
        } else {
          pinErr.textContent = unlockRes.error || 'Invalid PIN.';
        }
      });
      card.append(pinForm);
    } else if (res.ok) {
      const tbl = document.createElement('table');
      tbl.className = 'data-table';
      tbl.innerHTML = isPrivileged
        ? '<thead><tr><th>Code</th><th>Teacher</th><th>Issue &amp; Details</th><th>Date</th><th>Status &amp; Review</th></tr></thead>'
        : '<thead><tr><th>Code</th><th>Category</th><th>Issue Summary</th><th>Date</th><th>Status</th></tr></thead>';
      const tbody = document.createElement('tbody');
      for (const r of res.data.reports) {
        const tr = document.createElement('tr');
        if (isPrivileged) {
          tr.innerHTML = `<td><strong>${r.trackingCode}</strong></td><td>${r.teacherName}</td><td><strong>${r.issueSummary}</strong><br><span class="muted">${r.details}</span></td><td>${r.reportedDate}</td><td>${r.status}</td>`;
        } else {
          tr.innerHTML = `<td>${r.trackingCode}</td><td>${r.category}</td><td>${r.issueSummary}</td><td>${r.reportedDate}</td><td>${r.status}</td>`;
        }
        tbody.append(tr);
      }
      tbl.append(tbody);
      card.append(tbl);
    } else {
      card.append(el('p', 'Connect backend server to inspect live anonymous reports.'));
    }
  }

  ui.viewAnonymous.append(card);
}

async function renderStudentHubSection() {
  ui.viewHub.replaceChildren();
  const card = el('section', undefined, 'panel-card');
  card.append(
    el('h2', 'Student Hub — Attendance, Notes & Timetable'),
    el('p', 'Academic workspace kept separate from helpdesk triage.', 'muted')
  );

  const searchIn = document.createElement('input');
  searchIn.type = 'search';
  searchIn.placeholder = 'Search notes by subject or topic (e.g., Material Science, DHCP, Flip-Flops)...';

  const notesList = el('div', undefined, 'cluster-cards');
  const attendanceWrap = el('div', undefined, 'request-body');
  const timetableWrap = el('div', undefined, 'request-body');

  const loadHub = async () => {
    const res = await fetchFromAPI(`/api/campus/hub?q=${encodeURIComponent(searchIn.value.trim())}`);
    const data = res.ok
      ? res.data
      : {
          attendance: [
            { subject: 'Computer Networks', code: 'CS-302', attended: 28, total: 32, percentage: 87.5, status: 'Safe' },
            { subject: 'Material Science', code: 'ME-304', attended: 22, total: 30, percentage: 73.3, status: 'Low (<75%)' }
          ],
          timetable: [
            { day: 'Monday', time: '09:00 - 10:00', subject: 'Computer Networks', room: 'A302', faculty: 'Prof. S. Verma' },
            { day: 'Tuesday', time: '10:00 - 11:00', subject: 'Material Science', room: 'A302', faculty: 'Prof. S. Verma' }
          ],
          notes: [
            { subject: 'Material Science', topic: 'Phase Diagrams', title: 'Unit 3 Lecture Notes', summary: 'Connect backend server to search full uploaded curriculum notes.', uploadedBy: 'Prof. K. Mehta' }
          ]
        };

    notesList.replaceChildren();
    for (const n of data.notes) {
      const nc = el('div', undefined, 'cluster-card');
      nc.append(
        el('strong', `${n.subject} · ${n.topic}`),
        el('span', n.title),
        el('span', n.summary, 'muted'),
        el('span', `Uploaded by ${n.uploadedBy}`, 'row-meta')
      );
      notesList.append(nc);
    }
    if (data.notes.length === 0) notesList.append(el('p', 'No notes matched your search.', 'muted'));

    attendanceWrap.replaceChildren(el('h3', 'Attendance View'));
    const attTbl = document.createElement('table');
    attTbl.className = 'data-table';
    attTbl.innerHTML = '<thead><tr><th>Subject</th><th>Code</th><th>Attended</th><th>%</th><th>Status</th></tr></thead>';
    const attBody = document.createElement('tbody');
    for (const a of data.attendance) {
      const tr = document.createElement('tr');
      tr.innerHTML = `<td>${a.subject}</td><td>${a.code}</td><td>${a.attended}/${a.total}</td><td><strong>${a.percentage}%</strong></td><td>${a.status}</td>`;
      attBody.append(tr);
    }
    attTbl.append(attBody);
    attendanceWrap.append(attTbl);

    timetableWrap.replaceChildren(el('h3', 'Weekly Timetable View'));
    const ttTbl = document.createElement('table');
    ttTbl.className = 'data-table';
    ttTbl.innerHTML = '<thead><tr><th>Day</th><th>Time</th><th>Subject</th><th>Room</th><th>Faculty</th></tr></thead>';
    const ttBody = document.createElement('tbody');
    for (const t of data.timetable) {
      const tr = document.createElement('tr');
      tr.innerHTML = `<td>${t.day}</td><td>${t.time}</td><td>${t.subject}</td><td>${t.room}</td><td>${t.faculty}</td>`;
      ttBody.append(tr);
    }
    ttTbl.append(ttBody);
    timetableWrap.append(ttTbl);
  };

  searchIn.addEventListener('input', loadHub);
  card.append(labeledNode('Notes Search (by Subject or Topic)', searchIn), notesList);

  if (state.user.role === 'Teacher' || state.user.role === 'Admin') {
    const upForm = el('form', undefined, 'review-form');
    upForm.append(el('h3', 'Upload Study Notes (Faculty)'));
    const subIn = document.createElement('input');
    subIn.placeholder = 'Subject (e.g., Operating Systems)';
    subIn.required = true;
    const topIn = document.createElement('input');
    topIn.placeholder = 'Topic (e.g., Deadlock Avoidance)';
    topIn.required = true;
    const titIn = document.createElement('input');
    titIn.placeholder = 'Title (e.g., Week 5 Lecture Deck)';
    titIn.required = true;
    const sumIn = el('textarea');
    sumIn.rows = 2;
    sumIn.placeholder = 'Key takeaways or topic summary';
    const upBtn = el('button', 'Publish Note to Student Hub', 'primary');
    upBtn.type = 'submit';
    upForm.append(labeledNode('Subject', subIn), labeledNode('Topic', topIn), labeledNode('Title', titIn), labeledNode('Summary', sumIn), upBtn);
    upForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const res = await fetchFromAPI('/api/campus/hub/notes', {
        method: 'POST',
        body: JSON.stringify({ subject: subIn.value, topic: topIn.value, title: titIn.value, summary: sumIn.value })
      });
      if (res.ok) {
        upForm.reset();
        setNotice('Study note published to Student Hub.');
        await loadHub();
      }
    });
    card.append(upForm);
  }

  card.append(attendanceWrap, timetableWrap);
  ui.viewHub.append(card);
  await loadHub();
}

function labeledNode(text, control) {
  const lbl = el('label', text);
  lbl.append(control);
  return lbl;
}

async function handleSuggest(request) {
  const res = await fetchFromAPI('/api/triage/suggest', {
    method: 'POST',
    body: JSON.stringify({
      subject: request.subject,
      text: request.text,
      location: request.location,
      sender: request.sender,
      simulateOffline: state.simulateAiOffline
    })
  });
  if (res.ok) return res.data;
  if (state.simulateAiOffline) {
    return { unavailable: true, message: 'AI triage is simulated offline. Proceed with manual routing.' };
  }
  return {
    unavailable: false,
    suggestion: suggestTriageOffline({
      subject: request.subject,
      text: request.text,
      location: request.location,
      sender: request.sender
    })
  };
}

async function handleSaveReview(requestId, changes) {
  if (changes.status === 'assigned' && (!changes.team || !changes.handoff)) {
    setNotice('Choose a receiving team and write a non-empty handoff before assigning.');
    return;
  }
  const res = await fetchFromAPI(`/api/assign/${requestId}/review`, {
    method: 'PUT',
    body: JSON.stringify(changes)
  });

  if (!res.ok && res.offline) {
    const store = readOfflineStore();
    store.overrides = store.overrides || {};
    const prev = store.overrides[requestId] || {};
    const logs = prev.auditLogs || [];
    logs.push({
      stage: changes.manualMode ? 'Manual Routed' : 'Approved',
      actorName: state.user.name,
      actorRole: state.user.role,
      details: `Saved ${changes.category} / ${changes.priority} -> ${changes.team} (${changes.status})`,
      at: new Date().toISOString()
    });
    store.overrides[requestId] = { ...prev, ...changes, auditLogs: logs };
    writeOfflineStore(store);
  } else if (!res.ok) {
    setNotice(res.error);
    return;
  }
  setNotice(`Routing saved and notification sent for ${requestId}.`);
  await refreshData();
}

async function handleSendUpdate(requestId, text) {
  const res = await fetchFromAPI(`/api/assign/${requestId}/updates`, {
    method: 'POST',
    body: JSON.stringify({ text })
  });
  if (!res.ok && res.offline) {
    const store = readOfflineStore();
    store.updates = store.updates || {};
    store.updates[requestId] = store.updates[requestId] || [];
    store.updates[requestId].push({ author: state.user.name, role: state.user.role, text, at: new Date().toISOString() });
    writeOfflineStore(store);
  }
  setNotice(`Update sent to student for ${requestId}.`);
  await refreshData();
}

async function handleDispatchP0(requestId, unit) {
  const res = await fetchFromAPI(`/api/requests/${requestId}/dispatch`, {
    method: 'POST',
    body: JSON.stringify({ targetUnit: unit })
  });
  if (!res.ok && res.offline) {
    const store = readOfflineStore();
    store.dispatches = store.dispatches || {};
    store.dispatches[requestId] = store.dispatches[requestId] || [];
    store.dispatches[requestId].push({
      targetUnit: unit,
      notes: `Immediate P0 dispatch sent to ${unit}.`,
      dispatchedBy: state.user.name,
      dispatchedAt: new Date().toISOString()
    });
    writeOfflineStore(store);
  }
  setNotice(`P0 emergency dispatch logged for ${unit} (${requestId}).`);
  await refreshData();
}

async function handleBulkCluster(cluster, action) {
  const team = cluster.category === 'student' ? 'student' : cluster.category === 'residence' ? 'facilities' : 'network';
  const handoff = `What to do: Resolve repeat incident for ${cluster.roomOrAsset} (${cluster.count} linked tickets). Location: ${cluster.zone} · ${cluster.roomOrAsset}. By when: Within 4h SLA. Who to contact: Campus Helpdesk (${TEAMS[team]}).`;
  const res = await fetchFromAPI('/api/assign/cluster/bulk', {
    method: 'POST',
    body: JSON.stringify({ clusterKey: cluster.clusterKey, action, team, handoff, priority: 'high' })
  });
  if (!res.ok && res.offline) {
    const store = readOfflineStore();
    store.overrides = store.overrides || {};
    for (const id of cluster.requestIds) {
      store.overrides[id] = {
        ...(store.overrides[id] || {}),
        status: action === 'resolve' ? 'resolved' : 'assigned',
        team,
        handoff,
        priority: 'high'
      };
    }
    writeOfflineStore(store);
  }
  setNotice(`Cluster ${cluster.roomOrAsset} (${cluster.count} tickets) ${action === 'resolve' ? 'bulk resolved' : 'bulk assigned to ' + TEAMS[team]}.`);
  await refreshData();
}

async function handleTeamStatus(requestId, status, resolutionNote, workerPhotoData = '') {
  const res = await fetchFromAPI(`/api/assign/${requestId}/team-status`, {
    method: 'PATCH',
    body: JSON.stringify({ status, resolutionNote, workerPhotoData })
  });
  if (!res.ok && res.offline) {
    const store = readOfflineStore();
    store.overrides = store.overrides || {};
    store.overrides[requestId] = {
      ...(store.overrides[requestId] || {}),
      status,
      resolutionNote,
      workerPhotoData: workerPhotoData || store.overrides[requestId]?.workerPhotoData || ''
    };
    writeOfflineStore(store);
  } else if (!res.ok) {
    setNotice(res.error);
    return;
  }
  setNotice(
    status === 'pending_confirmation'
      ? `Ticket ${requestId} marked Work Done — awaiting student confirmation.`
      : `Ticket ${requestId} updated to "${STATUSES[status] || status}".`
  );
  await refreshData();
}

async function handleConfirmFix(requestId, confirmed, feedback) {
  const res = await fetchFromAPI(`/api/requests/${requestId}/confirm-fix`, {
    method: 'POST',
    body: JSON.stringify({ confirmed, feedback })
  });
  if (!res.ok && res.offline) {
    const store = readOfflineStore();
    store.overrides = store.overrides || {};
    store.overrides[requestId] = {
      ...(store.overrides[requestId] || {}),
      status: confirmed ? 'resolved' : 'assigned',
      isP0: !confirmed,
      escalatedToSenior: !confirmed,
      priority: confirmed ? (store.overrides[requestId]?.priority || 'medium') : 'high'
    };
    writeOfflineStore(store);
  }
  setNotice(
    confirmed
      ? `Thank you! Ticket ${requestId} confirmed fixed and closed.`
      : `Ticket ${requestId} reopened and escalated to Senior Lead (P0).`
  );
  await refreshData();
}

function updateKbSuggestion() {
  const article = matchKnowledgeBaseOffline(ui.intakeMessage.value, ui.intakeSubject.value);
  if (!article) {
    ui.kbSuggestBox.hidden = true;
    return;
  }
  ui.kbSuggestBox.hidden = false;
  ui.kbSuggestBox.replaceChildren(
    el('strong', `Instant Knowledge Base Answer (${article.id}): ${article.title}`),
    el('p', article.answer),
    el('span', `Source: ${article.source}`, 'row-meta')
  );
  const solvedBtn = el('button', 'Solved — Close Without Opening Ticket', 'primary');
  solvedBtn.type = 'button';
  solvedBtn.addEventListener('click', () => {
    ui.intakeDialog.close();
    setNotice(`Resolved via Knowledge Base (${article.id}) — no ticket needed.`);
  });
  ui.kbSuggestBox.append(solvedBtn);
}

function updateMeTooSuggestions() {
  updateKbSuggestion();
  const combined = `${ui.intakeSubject.value} ${ui.intakeLocation.value} ${ui.intakeMessage.value}`.toLowerCase();
  if (combined.trim().length < 4 || state.activeOutages.length === 0) {
    ui.meTooMatches.hidden = true;
    return;
  }
  const matches = state.activeOutages.filter((o) => {
    const roomMatch = o.roomOrAsset && combined.includes(o.roomOrAsset.toLowerCase());
    const zoneMatch = o.zone && combined.includes(o.zone.split(' ')[0].toLowerCase()) && combined.includes('wifi');
    return roomMatch || zoneMatch;
  });
  if (matches.length === 0) {
    ui.meTooMatches.hidden = true;
    return;
  }

  ui.meTooMatches.hidden = false;
  ui.meTooMatches.replaceChildren(el('strong', 'Matching active outage detected — click "+1 Me Too" instead of creating a duplicate:'));
  for (const m of matches.slice(0, 2)) {
    const row = el('div', undefined, 'me-too-item');
    row.append(el('span', `${m.id} (${m.roomOrAsset}): ${m.subject} · ${m.meTooCount} affected`));
    const btn = el('button', '+1 Me Too', 'primary');
    btn.type = 'button';
    btn.addEventListener('click', async () => {
      const res = await fetchFromAPI(`/api/requests/${m.id}/me-too`, { method: 'POST' });
      if (!res.ok && res.offline) {
        const store = readOfflineStore();
        store.meToo = store.meToo || {};
        store.meToo[m.id] = (store.meToo[m.id] || 0) + 1;
        writeOfflineStore(store);
      }
      ui.intakeDialog.close();
      setNotice(`Joined existing outage ${m.id} (+1 Me Too recorded).`);
      await refreshData();
    });
    row.append(btn);
    ui.meTooMatches.append(row);
  }
}

function applyRoleLabels() {
  ui.offlineAiToggle.textContent = state.simulateAiOffline ? 'Simulate AI Offline: ON' : 'Simulate AI Offline: OFF';
  if (!state.user) return;
  const r = state.user.role;
  ui.navRequests.textContent =
    r === 'Student'
      ? 'My Requests'
      : r === 'warden'
        ? 'Hostel P0 / High Requests'
        : r === 'Team'
          ? 'My Team Queue'
          : 'Requests';
  ui.navShift.textContent = r === 'warden' ? 'Shift Report (Hostel)' : 'Shift Report';
  ui.navIntake.textContent = 'Log a message';
}

async function openWorkspace(user, token, csrfToken = '') {
  state.user = user;
  state.token = token;
  state.csrfToken = csrfToken || state.csrfToken;
  state.hodToken = '';
  sessionStorage.setItem(SESSION_KEY, JSON.stringify({ user, token, csrfToken: state.csrfToken }));

  ui.signin.hidden = true;
  ui.workspace.hidden = false;
  ui.accountName.textContent = user.name;
  ui.accountRole.textContent = user.role === 'Team' ? `${user.role} · ${TEAMS[user.team]}` : user.role;

  if (user.role === 'Admin') {
    ui.pageTitle.textContent = 'Admin / HOD Console';
    ui.pageDesc.textContent = 'PIN-gated Anonymous Teacher Reports, Campus Shift Report, Benchmark (M01-M40), and Campus Map.';
    switchTab('anonymous');
  } else if (user.role === 'Staff' || user.role === 'warden') {
    ui.pageTitle.textContent = user.role === 'warden' ? 'Hostel Warden Console' : 'Service Desk';
    ui.pageDesc.textContent =
      user.role === 'warden'
        ? 'Hostel P0 / High emergencies, Campus Map, PIN-gated Anonymous Reports, and Daily Hostel Shift Report.'
        : 'P0/High emergencies notify teams directly; review Low/Medium drafts, predictive alerts, and SLA timers.';
    switchTab('requests');
  } else if (user.role === 'Team') {
    ui.pageTitle.textContent = `${TEAMS[user.team]} Queue`;
    ui.pageDesc.textContent = 'Acknowledge direct alerts within 5m/15m, inspect highlighted map pins, and attach worker photo proof.';
    switchTab('requests');
  } else if (user.role === 'Teacher') {
    ui.pageTitle.textContent = 'Faculty Hub & Feedback';
    ui.pageDesc.textContent = 'Publish subject notes to Student Hub and view privacy-redacted anonymous feedback summaries.';
    switchTab('hub');
  } else {
    ui.pageTitle.textContent = 'My Requests';
    ui.pageDesc.textContent = 'Log a message with a clickable Campus Map pin, track live P0 ETA, confirm fixed work, or open Student Hub.';
    switchTab('requests');
  }

  applyRoleLabels();
  await refreshData();
}

ui.signinForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const accountId = ui.picker.value;
  const res = await fetchFromAPI('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ accountId })
  });
  if (res.ok) {
    await openWorkspace(res.data.user, res.data.token, res.data.csrfToken || '');
  } else {
    const fallbackUser = state.accounts.find((a) => a.id === accountId);
    if (fallbackUser) await openWorkspace(fallbackUser, 'offline-demo-token', '');
  }
});

byId('signout').addEventListener('click', async () => {
  await fetchFromAPI('/api/auth/logout', { method: 'POST' });
  sessionStorage.removeItem(SESSION_KEY);
  state.user = null;
  state.token = '';
  state.csrfToken = '';
  state.hodToken = '';
  ui.workspace.hidden = true;
  ui.signin.hidden = false;
});

ui.voiceInputBtn.addEventListener('click', () => {
  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!Recognition) {
    ui.voiceStatus.textContent = 'Voice input unavailable in this browser — type directly above.';
    return;
  }
  const rec = new Recognition();
  rec.lang = 'en-IN';
  rec.interimResults = false;
  ui.voiceStatus.textContent = 'Listening... speak your campus issue.';
  rec.onresult = (event) => {
    const transcript = event.results?.[0]?.[0]?.transcript || '';
    if (transcript) {
      ui.intakeMessage.value = ui.intakeMessage.value ? `${ui.intakeMessage.value} ${transcript}` : transcript;
      ui.voiceStatus.textContent = 'Transcript added — edit text above before submitting.';
      updateMeTooSuggestions();
    }
  };
  rec.onerror = () => {
    ui.voiceStatus.textContent = 'Could not capture audio — please type in the box above.';
  };
  rec.start();
});

ui.navRequests.addEventListener('click', () => switchTab('requests'));
if (ui.navStaffReview) {
  ui.navStaffReview.addEventListener('click', () => {
    switchTab('requests');
    setTimeout(() => {
      const reviewEl = ui.ticket.querySelector('.review-form');
      if (reviewEl) reviewEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  });
}
ui.navWhatIf.addEventListener('click', () => switchTab('whatif'));
ui.navBenchmark.addEventListener('click', () => switchTab('benchmark'));
ui.navMap.addEventListener('click', () => switchTab('map'));
ui.navShift.addEventListener('click', () => switchTab('shift'));
ui.navAnonymous.addEventListener('click', () => switchTab('anonymous'));
ui.navHub.addEventListener('click', () => switchTab('hub'));

const mountIntakeMapPicker = (initialPin = null) => {
  if (!ui.intakeMapPicker) return;
  createCampusMapWidget({
    container: ui.intakeMapPicker,
    requests: state.requests,
    mapPins: state.mapPins,
    currentUser: state.user,
    interactivePicker: true,
    initialPin,
    onSelectLocation: ({ building, autoPrefix, mapX, mapY, map_x, map_y }) => {
      state.pendingMapLocation = { mapX, mapY, map_x, map_y, building };
      const cur = ui.intakeLocation.value.trim();
      const roomSuffixMatch = cur.match(/(,\s*Room\s+\S+|\s+Room\s+\S+)/i);
      const suffix = roomSuffixMatch ? roomSuffixMatch[0] : '';
      ui.intakeLocation.value = `${autoPrefix}${suffix}`;
      updateMeTooSuggestions();
    }
  });
};

const openIntakeModal = () => {
  ui.intakeForm.reset();
  state.pendingPhotoData = '';
  state.pendingMapLocation = null;
  window.__mapLocation = null;
  ui.intakeError.textContent = '';
  ui.voiceStatus.textContent = '';
  ui.kbSuggestBox.hidden = true;
  ui.meTooMatches.hidden = true;
  const isStaff = state.user?.role === 'Staff' || state.user?.role === 'Admin';
  ui.reporterField.hidden = !isStaff;
  ui.intakeForm.elements.reporter.required = isStaff;
  ui.intakeTitle.textContent = isStaff ? 'Log a student message' : 'Log a message';
  ui.submitIntake.textContent = isStaff ? 'Save request' : 'Submit request';
  if (ui.intakePinReset) {
    ui.intakePinReset.onclick = () => {
      state.pendingMapLocation = null;
      window.__mapLocation = null;
      mountIntakeMapPicker(null);
    };
  }
  ui.intakeDialog.showModal();
  mountIntakeMapPicker(null);
};

ui.newRequestBtn.addEventListener('click', openIntakeModal);
ui.navIntake.addEventListener('click', openIntakeModal);
byId('close-intake').addEventListener('click', () => ui.intakeDialog.close());

ui.intakeSubject.addEventListener('input', updateMeTooSuggestions);
ui.intakeLocation.addEventListener('input', updateMeTooSuggestions);
ui.intakeMessage.addEventListener('input', updateMeTooSuggestions);

ui.intakePhoto.addEventListener('change', () => {
  const file = ui.intakePhoto.files?.[0];
  if (!file) {
    state.pendingPhotoData = '';
    return;
  }
  if (file.size > 1_000_000) {
    ui.intakeError.textContent = 'Photo must be under 1 MB.';
    ui.intakePhoto.value = '';
    return;
  }
  const reader = new FileReader();
  reader.onload = () => {
    state.pendingPhotoData = String(reader.result || '');
  };
  reader.readAsDataURL(file);
});

ui.intakeForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const fd = new FormData(ui.intakeForm);
  const mapPin = state.pendingMapLocation || window.__mapLocation || {};
  const payload = {
    reporter: String(fd.get('reporter') || '').trim(),
    subject: String(fd.get('subject') || '').trim(),
    location: String(fd.get('location') || '').trim(),
    text: String(fd.get('message') || '').trim(),
    photoData: state.pendingPhotoData,
    mapX: mapPin.mapX ?? mapPin.map_x ?? null,
    mapY: mapPin.mapY ?? mapPin.map_y ?? null,
    map_x: mapPin.map_x ?? mapPin.mapX ?? null,
    map_y: mapPin.map_y ?? mapPin.mapY ?? null,
    building: mapPin.building ?? ''
  };
  if (!payload.subject || !payload.text) {
    ui.intakeError.textContent = 'Please fill in subject and description.';
    return;
  }

  const res = await fetchFromAPI('/api/requests', {
    method: 'POST',
    body: JSON.stringify(payload)
  });

  if (res.ok) {
    state.selectedId = res.data.id;
  } else if (res.offline) {
    const id = 'REQ-' + Math.random().toString(36).slice(2, 10).toUpperCase();
    const store = readOfflineStore();
    store.submissions = store.submissions || [];
    store.submissions.unshift({
      id,
      sender: state.user.role === 'Staff' ? payload.reporter : state.user.name,
      studentId: state.user.role === 'Student' ? state.user.id : '',
      role: 'Student',
      subject: payload.subject,
      location: payload.location,
      building: payload.building,
      mapX: payload.mapX,
      mapY: payload.mapY,
      text: payload.text,
      photoData: payload.photoData,
      channel: state.user.role === 'Staff' ? 'Desk intake' : 'Student portal',
      receivedAt: new Date().toISOString()
    });
    writeOfflineStore(store);
    state.selectedId = id;
  } else {
    ui.intakeError.textContent = res.error;
    return;
  }

  ui.intakeDialog.close();
  setNotice(`Request saved as ${state.selectedId}.`);
  await refreshData();
});

ui.offlineAiToggle.addEventListener('click', () => {
  state.simulateAiOffline = !state.simulateAiOffline;
  ui.offlineAiToggle.textContent = `Simulate AI Offline: ${state.simulateAiOffline ? 'ON' : 'OFF'}`;
  ui.offlineAiToggle.classList.toggle('active', state.simulateAiOffline);
  setNotice(
    state.simulateAiOffline
      ? 'AI Triage set to Simulated Offline — use Manual Routing in the review form.'
      : 'AI Triage restored to active rule-based + evidence mode.'
  );
  renderRequestsPane();
});

ui.query.addEventListener('input', renderRequestsPane);
ui.statusFilter.addEventListener('change', renderRequestsPane);
ui.priorityFilter.addEventListener('change', renderRequestsPane);

async function init() {
  // Remove any previously saved UI language preference so the workspace always renders in English
  try {
    localStorage.removeItem('campus-helpdesk-lang-v1');
  } catch {
    // ignore storage access issues
  }
  // Populate demo account picker synchronously first so sign-in never appears empty
  fillSelect(
    ui.picker,
    Object.fromEntries(state.accounts.map((a) => [a.id, a.label]))
  );
  fillSelect(ui.statusFilter, STATUSES, 'All statuses');
  fillSelect(ui.priorityFilter, PRIORITIES, 'All priorities');
  updateBackendBadge(false);
  // Pre-render the inline SVG Campus Map inside the intake dialog on page load so it is never empty
  mountIntakeMapPicker(null);

  const accRes = await fetchFromAPI('/api/auth/accounts');
  if (accRes.ok && Array.isArray(accRes.data.accounts)) {
    state.accounts = accRes.data.accounts;
  }
  fillSelect(
    ui.picker,
    Object.fromEntries(state.accounts.map((a) => [a.id, a.label]))
  );

  const checkHealth = async () => {
    await fetchFromAPI('/api/health');
  };
  await checkHealth();
  setInterval(checkHealth, 15000);

  const saved = sessionStorage.getItem(SESSION_KEY);
  if (saved) {
    try {
      const parsed = JSON.parse(saved);
      if (parsed?.user && parsed?.token) {
        await openWorkspace(parsed.user, parsed.token, parsed.csrfToken || '');
      }
    } catch {
      sessionStorage.removeItem(SESSION_KEY);
    }
  }
}

init();
