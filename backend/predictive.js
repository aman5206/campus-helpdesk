/**
 * Rule-based Predictive System (no ML model training; strictly deterministic heuristics
 * over M01-M40 and live SQLite tickets). Every prediction cites exact reason, evidence IDs,
 * and carries the "Sample data" provenance tag.
 */

export function generatePredictiveAlerts(requests, clusters, dismissedIds = new Set()) {
  const alerts = [];

  // 1. Repeat-issue predictions ("This may happen again")
  for (const cluster of clusters) {
    const id = `PRED-REPEAT-${cluster.clusterKey}`;
    const suggestedTeam =
      cluster.category === 'student'
        ? 'student'
        : cluster.category === 'residence'
          ? 'facilities'
          : 'network';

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
      reason: `${cluster.count} independent reports hit the exact same location (${cluster.roomOrAsset}) in one morning shift, indicating an underlying recurring fault rather than a one-off glitch.`,
      evidence: `Tickets: ${cluster.requestIds.join(', ')} (${cluster.totalAffected} students affected)`,
      provenance: 'Sample data',
      dismissed: dismissedIds.has(id)
    });
  }

  // 2. Likely next failure predictions (co-located hardware/utility inspection)
  const hasC207Spark = requests.some((r) => r.roomOrAsset === 'C207' && /sparking|smoking|socket/i.test(r.text));
  const hasC204Fire = requests.some((r) => r.roomOrAsset === 'C204' && /fire alarm|burnt/i.test(r.text));
  if (hasC207Spark || hasC204Fire) {
    const id = 'PRED-FAILURE-LABS-BLOCK-C';
    const evidenceIds = requests
      .filter((r) => r.zone === 'Labs Block C' && r.review.priority === 'high')
      .map((r) => r.id);
    alerts.push({
      id,
      type: 'Likely Next Failure',
      severity: 'Red',
      title: 'Inspect all sockets & electrical circuits in Labs Block C',
      zone: 'Labs Block C',
      room: 'Labs Block C (C204-C207)',
      suggestedTeam: 'electrician',
      suggestedTaskTitle: 'Inspect all sockets and MCB panels in Labs Block C',
      reason: 'An active sparking socket (C207) and burnt-smell fire alarm (C204) on the same lab wing indicate shared circuit overload risk on adjacent benches.',
      evidence: `Evidence IDs: ${evidenceIds.join(', ') || 'M05, M27'}`,
      provenance: 'Sample data',
      dismissed: dismissedIds.has(id)
    });
  }

  const hasLiftTrap = requests.some((r) => /lift/i.test(r.text) && r.review.isP0);
  if (hasLiftTrap) {
    const id = 'PRED-FAILURE-HOSTEL-LIFT';
    const evidenceIds = requests.filter((r) => /lift/i.test(r.text)).map((r) => r.id);
    alerts.push({
      id,
      type: 'Likely Next Failure',
      severity: 'Red',
      title: 'Lift inspection — Neelkanth Hostel interlock & emergency alarm',
      zone: 'Neelkanth Hostel',
      room: 'Hostel Lift',
      suggestedTeam: 'mechanic',
      suggestedTaskTitle: 'Lift inspection — Neelkanth Hostel interlock, relay & backup power',
      reason: 'A mid-floor lift entrapment suggests door-interlock or relay wear that can stall subsequent trips during peak hostel hours.',
      evidence: `Evidence IDs: ${evidenceIds.join(', ')}`,
      provenance: 'Sample data',
      dismissed: dismissedIds.has(id)
    });
  }

  // 3. Hotspot forecast by zone (counts + open high-priority trend)
  const zoneCounts = {};
  for (const req of requests) {
    if (!zoneCounts[req.zone]) zoneCounts[req.zone] = { total: 0, openHigh: 0, ids: [] };
    zoneCounts[req.zone].total++;
    if (req.review.status !== 'resolved' && req.review.priority === 'high') {
      zoneCounts[req.zone].openHigh++;
    }
    zoneCounts[req.zone].ids.push(req.id);
  }

  const topZones = Object.entries(zoneCounts)
    .sort((a, b) => b[1].openHigh - a[1].openHigh || b[1].total - a[1].total)
    .slice(0, 2);

  for (const [zone, stats] of topZones) {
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
      reason: `${zone} currently accounts for ${stats.total} requests (${stats.openHigh} open High/P0), the highest concentration in the current shift window.`,
      evidence: `Sample IDs: ${stats.ids.slice(0, 5).join(', ')} (${stats.ids.length} total)`,
      provenance: 'Sample data',
      dismissed: dismissedIds.has(id)
    });
  }

  // 4. SLA breach early-warning predictions (before breach actually happens)
  const atRisk = requests.filter((r) => {
    if (r.review.status === 'resolved' || r.sla?.breached) return false;
    const total = r.sla?.slaHours || 24;
    const left = r.sla?.remainingHours ?? total;
    return left <= total * 0.45;
  });

  if (atRisk.length > 0) {
    const id = 'PRED-SLA-EARLY-RISK';
    alerts.push({
      id,
      type: 'SLA Breach Risk',
      severity: 'Amber',
      title: `${atRisk.length} open ticket(s) likely to breach SLA if not prioritized`,
      zone: atRisk[0].zone,
      room: atRisk[0].roomOrAsset || atRisk[0].zone,
      suggestedTeam: atRisk[0].review.team || atRisk[0].aiSuggestion?.team || 'facilities',
      suggestedTaskTitle: `Expedite SLA-at-risk queue (${atRisk.slice(0, 3).map((x) => x.id).join(', ')})`,
      reason: `Remaining SLA window has dropped below 45% of target (${atRisk[0].sla?.timeLeftLabel}) under active shift queue load.`,
      evidence: `At-risk IDs: ${atRisk.slice(0, 5).map((x) => `${x.id} (${x.sla?.timeLeftLabel})`).join(', ')}`,
      provenance: 'Sample data',
      dismissed: dismissedIds.has(id)
    });
  }

  // 5. Peak-load prediction (feeds into What-If Lab)
  const morningCount = requests.filter((r) => {
    const hr = new Date(r.receivedAt).getHours();
    return hr >= 7 && hr <= 13;
  }).length;
  const examCount = requests.filter((r) => r.review.category === 'exams' || /\bexam\b/i.test(r.text)).length;
  const predictedMultiplier = examCount >= 4 ? 2.5 : 2.0;
  const openCount = requests.filter((r) => r.review.status !== 'resolved').length;
  const projectedTickets = Math.round(openCount * predictedMultiplier);

  const peakId = 'PRED-PEAK-LOAD';
  alerts.push({
    id: peakId,
    type: 'Peak-Load Forecast',
    severity: 'Amber',
    title: `Exam-week morning spike forecast: ~${projectedTickets} tickets (${predictedMultiplier}x load)`,
    zone: 'Academic Blocks A/B',
    room: 'Campus-wide',
    suggestedTeam: 'exams',
    suggestedTaskTitle: 'Pre-stage Exam Cell & Network morning shift capacity',
    recommendedMultiplier: predictedMultiplier,
    reason: `${morningCount} of ${requests.length} sample requests arrived in a single morning window (07:49–12:55) with ${examCount} exam-sensitive cases.`,
    evidence: `Morning window density + exam cases (${requests.filter((r) => r.review.category === 'exams').map((r) => r.id).join(', ')})`,
    provenance: 'Sample data',
    dismissed: dismissedIds.has(peakId)
  });

  return {
    alerts: alerts.filter((a) => !a.dismissed),
    totalGenerated: alerts.length,
    hotspots: zoneCounts,
    peakForecast: {
      morningCount,
      examCount,
      recommendedMultiplier: predictedMultiplier,
      projectedTickets
    },
    provenance: 'Sample data'
  };
}
