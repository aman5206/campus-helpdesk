import { el } from './staff.js?v=1.8.0';
import { PRIORITIES, STATUSES, TEAMS } from './triage.js?v=1.8.0';

export const MAP_ZONES = [
  { name: 'Neelkanth Hostel', zone: 'Neelkanth Hostel', autoPrefix: 'hostel · Neelkanth Hostel', x1: 60, y1: 60, x2: 320, y2: 200 },
  { name: 'Academic Block A', zone: 'Academic Blocks A/B', autoPrefix: 'block-a · Academic Block A', x1: 380, y1: 60, x2: 620, y2: 190 },
  { name: 'Academic Block B', zone: 'Academic Blocks A/B', autoPrefix: 'block-b · Academic Block B', x1: 680, y1: 60, x2: 940, y2: 190 },
  { name: 'Labs Block C', zone: 'Labs Block C', autoPrefix: 'lab · Labs Block C', x1: 60, y1: 260, x2: 320, y2: 410 },
  { name: 'Student Office', zone: 'Student Office', autoPrefix: 'student · Student Office', x1: 380, y1: 260, x2: 620, y2: 400 },
  { name: 'Library', zone: 'Academic Blocks A/B', autoPrefix: 'library · Library', x1: 680, y1: 260, x2: 940, y2: 400 },
  { name: 'Mess', zone: 'Mess & Canteen', autoPrefix: 'mess · Mess', x1: 60, y1: 470, x2: 320, y2: 590 },
  { name: 'Admin Block', zone: 'Accounts', autoPrefix: 'admin · Admin Block', x1: 380, y1: 470, x2: 620, y2: 590 },
  { name: 'Sports Ground', zone: 'General Campus', autoPrefix: 'sports · Sports Ground', x1: 680, y1: 470, x2: 940, y2: 590 }
];

export function buildingAt(x, y) {
  const z = MAP_ZONES.find((item) => x >= item.x1 && x <= item.x2 && y >= item.y1 && y <= item.y2);
  return z ? z.name : 'Campus (general)';
}

function pinPriorityColor(req) {
  if (req.review?.status === 'resolved') return '#16a34a';
  if (req.review?.isP0) return '#dc2626';
  if (req.review?.priority === 'high') return '#f59e0b';
  if (req.review?.priority === 'medium') return '#3b82f6';
  return '#16a34a';
}

function buildCampusSvgMarkup({ dynamicPinsMarkup = '', userPinMarkup = '' }) {
  return `
    <svg id="campusMap" viewBox="0 0 1000 680" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Campus map">
      <rect width="1000" height="680" fill="#f7f3e8"/>
      <rect x="20" y="20" width="960" height="640" rx="14" fill="#eef3e6"/>
      <rect class="road" x="480" y="20" width="40" height="640"/>
      <rect class="road" x="20" y="300" width="960" height="32"/>
      <line x1="500" y1="20" x2="500" y2="660" stroke="#fff" stroke-width="3" stroke-dasharray="14 12"/>
      <line x1="20" y1="316" x2="980" y2="316" stroke="#fff" stroke-width="3" stroke-dasharray="14 12"/>
      <g fill="#7fb069"><circle cx="350" cy="50" r="14"/><circle cx="650" cy="50" r="14"/><circle cx="350" cy="650" r="14"/><circle cx="650" cy="650" r="14"/></g>

      <g id="zone-hostel">
        <rect class="bld" x="60" y="60" width="260" height="140" rx="12" fill="#ffe8a3"/>
        <text class="bld-label" x="75" y="95">Neelkanth Hostel</text>
        <text class="bld-sub" x="75" y="118">Room 217 · Room 318 · Lift</text>
        <text class="bld-sub" x="75" y="138">Hostel Block</text>
        <rect x="285" y="120" width="22" height="34" rx="4" fill="#1e3d2f"/><text x="290" y="142" fill="#fff" font-size="11">LIFT</text>
      </g>
      <g id="zone-academic-a">
        <rect class="bld" x="380" y="60" width="240" height="130" rx="12" fill="#dbeafe"/>
        <text class="bld-label" x="395" y="95">Academic Block A</text>
        <text class="bld-sub" x="395" y="118">A302 · Exam Room</text>
        <text class="bld-sub" x="395" y="138">Classrooms</text>
      </g>
      <g id="zone-academic-b">
        <rect class="bld" x="680" y="60" width="260" height="130" rx="12" fill="#dbeafe"/>
        <text class="bld-label" x="695" y="95">Academic Block B</text>
        <text class="bld-sub" x="695" y="118">B114</text>
        <text class="bld-sub" x="695" y="138">Classrooms</text>
      </g>

      <g id="zone-labs-c">
        <rect class="bld" x="60" y="260" width="260" height="150" rx="12" fill="#ffd6d6"/>
        <text class="bld-label" x="75" y="295">Labs Block C</text>
        <text class="bld-sub" x="75" y="318">C204 · C207 · C105 · C109</text>
        <text class="bld-sub" x="75" y="338">Lab / Fire / Sparking</text>
      </g>
      <g id="zone-student-office">
        <rect class="bld" x="380" y="260" width="240" height="140" rx="12" fill="#e6d9ff"/>
        <text class="bld-label" x="395" y="295">Student Office</text>
        <text class="bld-sub" x="395" y="318">Desk 2 · ID Printer</text>
        <text class="bld-sub" x="395" y="338">Exam Cell nearby</text>
      </g>
      <g id="zone-library">
        <rect class="bld" x="680" y="260" width="260" height="140" rx="12" fill="#d1fae5"/>
        <text class="bld-label" x="695" y="295">Library</text>
        <text class="bld-sub" x="695" y="318">Reading Hall</text>
        <text class="bld-sub" x="695" y="338">Wi-Fi</text>
      </g>

      <g id="zone-mess">
        <rect class="bld" x="60" y="470" width="260" height="120" rx="12" fill="#ffedd5"/>
        <text class="bld-label" x="75" y="505">Mess</text>
        <text class="bld-sub" x="75" y="528">Canteen / Common Room</text>
        <text class="bld-sub" x="75" y="548">Food · Water</text>
      </g>
      <g id="zone-admin">
        <rect class="bld" x="380" y="470" width="240" height="120" rx="12" fill="#e5e7eb"/>
        <text class="bld-label" x="395" y="505">Admin Block</text>
        <text class="bld-sub" x="395" y="528">Accounts · Exam Cell</text>
        <text class="bld-sub" x="395" y="548">Student Services</text>
      </g>
      <g id="zone-sports">
        <rect class="bld" x="680" y="470" width="260" height="120" rx="12" fill="#dcfce7"/>
        <text class="bld-label" x="695" y="505">Sports Ground</text>
        <text class="bld-sub" x="695" y="528">Ground · Gate →</text>
        <text class="bld-sub" x="695" y="548">Main Gate at bottom</text>
      </g>

      <rect x="450" y="640" width="100" height="20" rx="6" fill="#1e3d2f"/>
      <text x="500" y="634" text-anchor="middle" font-size="13" font-weight="800" fill="#1e3d2f">MAIN GATE</text>

      <g id="pins">
        <g class="pin" data-room="Room 217" data-req-id="M01" data-building="Neelkanth Hostel" data-label="Room 217 — Wi-Fi (M01-M03, +2 Me Too)"><circle cx="190" cy="130" r="16" fill="#f59e0b"/><text x="190" y="134">217</text></g>
        <g class="pin" data-room="Room 318" data-req-id="M18" data-building="Neelkanth Hostel" data-label="Room 318 — Cupboard lock (M18)"><circle cx="265" cy="88" r="13" fill="#3b82f6"/><text x="265" y="92">318</text></g>
        <g class="pin" data-room="C204" data-req-id="M05" data-building="Labs Block C" data-label="C204 — Fire alarm / burnt smell (M05, P0)"><circle cx="140" cy="330" r="16" fill="#dc2626"/><text x="140" y="334">204</text></g>
        <g class="pin" data-room="C207" data-req-id="M27" data-building="Labs Block C" data-label="C207 — Sparking socket (M27, P0)"><circle cx="245" cy="365" r="16" fill="#dc2626"/><text x="245" y="369">207</text></g>
        <g class="pin" data-room="C105" data-req-id="M14" data-building="Labs Block C" data-label="C105 — Lab access (M14)"><circle cx="190" cy="285" r="13" fill="#3b82f6"/><text x="190" y="289">105</text></g>
        <g class="pin" data-room="Desk 2" data-req-id="M10" data-building="Student Office" data-label="Desk 2 — ID printer (M10-M12, +2 Me Too)"><circle cx="500" cy="330" r="16" fill="#f59e0b"/><text x="500" y="334">D2</text></g>
        <g class="pin" data-room="B114" data-req-id="M31" data-building="Academic Block B" data-label="B114 — Exam room seats (M31)"><circle cx="810" cy="130" r="14" fill="#3b82f6"/><text x="810" y="134">114</text></g>
        <g class="pin" data-room="A302" data-req-id="M16" data-building="Academic Block A" data-label="A302 — Exam room (M16)"><circle cx="500" cy="120" r="14" fill="#f59e0b"/><text x="500" y="124">302</text></g>
        ${dynamicPinsMarkup}
      </g>
      <g id="userPin">${userPinMarkup}</g>
    </svg>
  `;
}

/**
 * Shared offline SVG campus map widget used BOTH in Campus Map page AND in "Log a message" intake dialog.
 */
export function createCampusMapWidget({
  container,
  requests = [],
  mapPins = null,
  currentUser = null,
  interactivePicker = false,
  initialPin = null,
  onSelectLocation = null
}) {
  container.replaceChildren();

  const mergedMap = new Map();
  for (const p of mapPins || []) mergedMap.set(p.id, p);
  for (const r of requests || []) mergedMap.set(r.id, r);
  const allTickets = [...mergedMap.values()];

  const isHighlightedForUser = (req) => {
    if (!currentUser) return false;
    if (currentUser.role === 'Team' && req.review?.team === currentUser.team) return true;
    if (currentUser.role === 'warden' && (req.review?.team === 'warden' || req.review?.category === 'warden' || req.review?.isP0)) return true;
    return false;
  };

  // Render dynamic pins submitted with saved mapX/mapY coordinates (in 1000x680 space)
  const customPins = allTickets.filter(
    (r) => r.mapX !== null && r.mapX !== undefined && r.mapY !== null && r.mapY !== undefined
  );

  const dynamicPinsMarkup = customPins
    .map((req) => {
      const x = Math.max(20, Math.min(980, Number(req.mapX)));
      const y = Math.max(20, Math.min(660, Number(req.mapY)));
      const fill = pinPriorityColor(req);
      const highlighted = isHighlightedForUser(req);
      const pulse = highlighted
        ? `<circle class="pin-pulse" cx="${x}" cy="${y}" r="18" fill="none" stroke="${fill}" stroke-width="3"></circle>
           <rect x="${x - 36}" y="${y - 34}" width="72" height="16" rx="4" fill="#1e3d2f"></rect>
           <text x="${x}" y="${y - 23}" font-size="9" font-weight="800" fill="#fff">Your ticket</text>`
        : '';
      const shortCode = req.roomOrAsset || req.id.slice(-4);
      return `
        <g class="pin" data-req-id="${req.id}" data-building="${req.building || req.zone}">
          ${pulse}
          <circle cx="${x}" cy="${y}" r="${highlighted ? 16 : 14}" fill="${fill}"/>
          <text x="${x}" y="${y + 4}">${shortCode}</text>
        </g>
      `;
    })
    .join('');

  const initialUserPin =
    initialPin && initialPin.mapX !== null && initialPin.mapX !== undefined
      ? `<g class="pin"><circle cx="${initialPin.mapX}" cy="${initialPin.mapY}" r="16" fill="#dc2626"/><text x="${initialPin.mapX}" y="${initialPin.mapY + 4}">NEW</text></g>`
      : '';

  const card = el('div', undefined, 'map-card');
  const head = el('div', undefined, 'map-head');
  const titleB = el('b', 'Campus Map');
  const controls = document.createElement('span');
  const outBtn = el('button', '− Zoom out');
  outBtn.type = 'button';
  const inBtn = el('button', '+ Zoom in');
  inBtn.type = 'button';
  const resetBtn = el('button', 'Reset');
  resetBtn.type = 'button';
  controls.append(outBtn, ' ', inBtn, ' ', resetBtn);
  head.append(titleB, controls);

  const svgHost = document.createElement('div');
  svgHost.innerHTML = buildCampusSvgMarkup({ dynamicPinsMarkup, userPinMarkup: initialUserPin });
  const svg = svgHost.querySelector('#campusMap');
  const userPinGroup = svgHost.querySelector('#userPin');

  const legend = el('div', undefined, 'legend');
  legend.innerHTML = `
    <span><i class="dot" style="background:#dc2626"></i>Red = P0</span>
    <span><i class="dot" style="background:#f59e0b"></i>Amber = High</span>
    <span><i class="dot" style="background:#3b82f6"></i>Blue = Medium</span>
    <span><i class="dot" style="background:#16a34a"></i>Green = Low / Resolved</span>
  `;

  const selectedBox = el('div', undefined, 'map-selected');
  selectedBox.id = interactivePicker ? 'intake-selected-location' : 'selected';
  const mapHint = 'Click anywhere on the map to drop or drag a pin · Click a building pin to view its ticket';
  if (initialPin?.building) {
    selectedBox.innerHTML = `${initialPin.building} — x: ${Math.round(initialPin.mapX)}, y: ${Math.round(initialPin.mapY)}<small>${mapHint}</small>`;
  } else {
    selectedBox.innerHTML = `Selected location: —<small>${mapHint}</small>`;
  }

  let vb = { x: 0, y: 0, w: 1000, h: 680 };
  const zoomMap = (f) => {
    const cx = vb.x + vb.w / 2;
    const cy = vb.y + vb.h / 2;
    vb.w = Math.max(350, Math.min(1200, vb.w * f));
    vb.h = Math.max(240, Math.min(820, vb.h * f));
    vb.x = cx - vb.w / 2;
    vb.y = cy - vb.h / 2;
    svg.setAttribute('viewBox', `${vb.x} ${vb.y} ${vb.w} ${vb.h}`);
  };
  const resetMap = () => {
    vb = { x: 0, y: 0, w: 1000, h: 680 };
    svg.setAttribute('viewBox', '0 0 1000 680');
  };
  outBtn.addEventListener('click', () => zoomMap(1.18));
  inBtn.addEventListener('click', () => zoomMap(0.85));
  resetBtn.addEventListener('click', resetMap);

  const svgPoint = (evt) => {
    const ctm = svg.getScreenCTM();
    if (ctm) {
      const pt = svg.createSVGPoint();
      pt.x = evt.clientX;
      pt.y = evt.clientY;
      return pt.matrixTransform(ctm.inverse());
    }
    const rect = svg.getBoundingClientRect();
    return {
      x: ((evt.clientX - rect.left) / (rect.width || 1)) * 1000,
      y: ((evt.clientY - rect.top) / (rect.height || 1)) * 680
    };
  };

  const dropUserPinAt = (px, py) => {
    const x = Math.max(20, Math.min(980, Math.round(px)));
    const y = Math.max(20, Math.min(660, Math.round(py)));
    const b = buildingAt(x, y);
    userPinGroup.innerHTML = `<g class="pin"><circle cx="${x}" cy="${y}" r="16" fill="#dc2626"/><text x="${x}" y="${y + 4}">NEW</text></g>`;
    selectedBox.innerHTML = `${b} — x: ${x}, y: ${y}<small>${mapHint}</small>`;
    window.__mapLocation = { building: b, map_x: x, map_y: y };
    if (onSelectLocation) {
      const zObj = MAP_ZONES.find((z) => z.name === b);
      onSelectLocation({
        building: b,
        zone: zObj?.zone || 'General Campus',
        autoPrefix: zObj?.autoPrefix || b,
        mapX: x,
        mapY: y,
        map_x: x,
        map_y: y
      });
    }
  };

  const reqById = new Map(allTickets.map((r) => [r.id, r]));
  svg.querySelectorAll('.pin[data-req-id], .pin[data-room]').forEach((pinEl) => {
    pinEl.addEventListener('click', (evt) => {
      evt.stopPropagation();
      const id = pinEl.getAttribute('data-req-id');
      const r = id ? reqById.get(id) : null;
      if (r) {
        const teamLabel = r.review?.team ? (TEAMS[r.review.team] || r.review.team) : 'Pending Staff Review';
        const timing = r.aiSuggestion?.evidence?.extractedTiming || `${r.slaHours || 24}h SLA`;
        const prioLabel = r.review?.isP0 ? 'P0' : (PRIORITIES[r.review?.priority || 'low'] || r.review?.priority || 'Low');
        const statusLabel = STATUSES[r.review?.status || 'new'] || r.review?.status || 'New';
        selectedBox.innerHTML = `<strong>${r.id} — ${r.location || r.roomOrAsset || r.building || r.zone}</strong><small>${r.subject} · ${timing} · ${prioLabel} · ${teamLabel} · ${statusLabel}${isHighlightedForUser(r) ? ' (Your ticket)' : ''}</small>`;
      } else {
        const label = pinEl.getAttribute('data-label') || pinEl.getAttribute('data-room');
        selectedBox.innerHTML = `<strong>${label}</strong><small>${mapHint}</small>`;
      }
    });
  });

  let dragging = false;
  svg.addEventListener('pointerdown', (evt) => {
    if (evt.target.closest && evt.target.closest('.pin[data-req-id], .pin[data-room]')) return;
    dragging = true;
    try {
      svg.setPointerCapture(evt.pointerId);
    } catch {
      // ignore pointer capture issues in non-pointer events
    }
    const p = svgPoint(evt);
    dropUserPinAt(p.x, p.y);
  });
  svg.addEventListener('pointermove', (evt) => {
    if (!dragging) return;
    const p = svgPoint(evt);
    dropUserPinAt(p.x, p.y);
  });
  svg.addEventListener('pointerup', () => {
    dragging = false;
  });

  card.append(head, svgHost, legend, selectedBox);
  container.append(card);
}

export function renderMapAndAnalytics({ container, requests, clusters, mapPins = null, currentUser = null }) {
  container.replaceChildren();
  const outer = el('section', undefined, 'panel-card');
  outer.append(
    el('h2', 'Campus Map'),
    el('p', 'Offline interactive SVG campus map with priority pins, repeat hotspots, and highlighted team tickets.', 'muted')
  );

  const mapHost = el('div');
  createCampusMapWidget({
    container: mapHost,
    requests,
    mapPins,
    currentUser,
    interactivePicker: false
  });

  outer.append(mapHost);
  container.append(outer);
}

export function renderShiftReport({ container, requests, clusters, userRole = '' }) {
  container.replaceChildren();
  const card = el('section', undefined, 'panel-card shift-report-card');
  const p0Total = requests.filter((r) => r.review.isP0);
  const unresolvedP0 = p0Total.filter((r) => r.review.status !== 'resolved');
  const resolvedList = requests.filter((r) => r.review.status === 'resolved');
  const pendingList = requests.filter((r) => r.review.status !== 'resolved');
  const breachedList = requests.filter((r) => r.sla?.breached);
  const repeatWarnings = clusters.filter((c) => !c.allResolved);
  const pendingFollowups = requests.filter((r) => r.review.status !== 'resolved' && (!r.review.updates || r.review.updates.length === 0));
  const generatedIso = new Date().toISOString();

  const payload = {
    generatedAt: generatedIso,
    totalP0: p0Total.length,
    resolvedCount: resolvedList.length,
    pendingCount: pendingList.length,
    breachedSlaCount: breachedList.length,
    unresolvedP0Count: unresolvedP0.length,
    unresolvedP0: unresolvedP0.map((r) => ({ id: r.id, subject: r.subject, location: r.location, team: r.review.team || 'Unassigned' })),
    repeatRoomWarnings: repeatWarnings,
    pendingFollowupsCount: pendingFollowups.length,
    pendingFollowups: pendingFollowups.slice(0, 15).map((r) => ({ id: r.id, sender: r.sender, subject: r.subject, priority: r.review.priority }))
  };

  card.append(
    el('h2', 'End-of-Shift & Daily Handoff Report'),
    el('p', `Generated: ${generatedIso.replace('T', ' ').slice(0, 16)} UTC`, 'row-meta print-only-meta'),
    el(
      'p',
      `P0: ${p0Total.length} · Resolved: ${resolvedList.length} · Pending: ${pendingList.length} · SLA Breached: ${breachedList.length}`,
      'muted'
    )
  );

  // Download / Print controls restricted strictly to Duty Staff (Meghna) and Admin / HOD
  const canDownloadOrPrint = userRole === 'Staff' || userRole === 'Admin';
  if (canDownloadOrPrint) {
    const actions = el('div', undefined, 'cluster-actions no-print');
    const printBtn = el('button', 'Download / Print Report', 'primary');
    printBtn.id = 'shift-print-btn';
    printBtn.type = 'button';
    printBtn.addEventListener('click', () => window.print());

    const jsonBtn = el('button', 'Download JSON');
    jsonBtn.id = 'shift-json-btn';
    jsonBtn.type = 'button';
    jsonBtn.addEventListener('click', () => downloadBlob('shift-handoff-report.json', JSON.stringify(payload, null, 2), 'application/json'));

    const csvBtn = el('button', 'Download CSV');
    csvBtn.id = 'shift-csv-btn';
    csvBtn.type = 'button';
    csvBtn.addEventListener('click', () => {
      const lines = ['id,priority,isP0,status,zone,room,team,subject'];
      for (const r of requests) {
        lines.push([r.id, r.review.priority, r.review.isP0, r.review.status, r.zone, r.roomOrAsset, r.review.team, `"${r.subject.replace(/"/g, '""')}"`].join(','));
      }
      downloadBlob('shift-handoff-report.csv', lines.join('\n'), 'text/csv');
    });

    actions.append(printBtn, jsonBtn, csvBtn);
    card.append(actions);
  }

  const p0Sec = el('div', undefined, 'request-body');
  p0Sec.append(el('h3', `Unresolved P0 Emergencies (${unresolvedP0.length})`));
  if (unresolvedP0.length === 0) p0Sec.append(el('p', 'No data yet.', 'muted'));
  for (const r of unresolvedP0) {
    p0Sec.append(el('p', `${r.id} · ${r.location} — ${r.subject} [${TEAMS[r.review.team] || r.review.team || 'Unassigned'}]`));
  }

  const clSec = el('div', undefined, 'request-body');
  clSec.append(el('h3', `Repeat-Room Clusters (${repeatWarnings.length})`));
  if (repeatWarnings.length === 0) clSec.append(el('p', 'No data yet.', 'muted'));
  for (const c of repeatWarnings) {
    clSec.append(el('p', `${c.zone} · ${c.roomOrAsset}: ${c.count} (${c.requestIds.join(', ')})`));
  }

  const fuSec = el('div', undefined, 'request-body');
  fuSec.append(el('h3', `Pending Student Follow-ups (${pendingFollowups.length})`));
  if (pendingFollowups.length === 0) fuSec.append(el('p', 'No data yet.', 'muted'));
  for (const r of pendingFollowups.slice(0, 10)) {
    fuSec.append(el('p', `${r.id} · ${r.sender} (${PRIORITIES[r.review.priority] || r.review.priority}): ${r.subject}`));
  }

  card.append(p0Sec, clSec, fuSec);
  container.append(card);
}

function downloadBlob(filename, content, mime) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
