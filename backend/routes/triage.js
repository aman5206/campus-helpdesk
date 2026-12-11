import { Router } from 'express';
import { runBenchmark } from '../benchmark.js';
import { matchKnowledgeBase, suggestTriage } from '../triage.js';
import { requireAuth } from './auth.js';

/**
 * Computes What-If backlog clearance, SLA breach risk, and team load under custom sliders.
 */
export function calculateWhatIfScenario(requests, params = {}) {
  const onDutyStaff = Math.max(1, Number(params.onDutyStaff ?? 3));
  const teamCapacityPerShift = Math.max(1, Number(params.teamCapacityPerShift ?? 8));
  const highSlaHours = Math.max(1, Number(params.highSlaHours ?? 4));
  const mediumSlaHours = Math.max(2, Number(params.mediumSlaHours ?? 24));
  const loadMultiplier = Math.min(3, Math.max(1, Number(params.loadMultiplier ?? 1)));

  const openRequests = requests.filter((r) => r.status !== 'resolved');
  const scaledTotal = Math.round(openRequests.length * loadMultiplier);
  const highCount = Math.round(openRequests.filter((r) => r.priority === 'high').length * loadMultiplier);
  const medCount = Math.round(openRequests.filter((r) => r.priority === 'medium').length * loadMultiplier);
  const lowCount = Math.max(0, scaledTotal - highCount - medCount);

  // Effective throughput: each duty staff handles ~10 triages/shift; teams resolve teamCapacityPerShift * 6 teams
  const triageRatePerHour = onDutyStaff * 2.5;
  const resolutionRatePerHour = (teamCapacityPerShift * 6) / 8;
  const effectiveRatePerHour = Math.max(1, Math.min(triageRatePerHour, resolutionRatePerHour));

  const backlogClearanceHours = Number((scaledTotal / effectiveRatePerHour).toFixed(1));
  const highQueueHours = Number((highCount / effectiveRatePerHour).toFixed(1));
  const medQueueHours = Number(((highCount + medCount) / effectiveRatePerHour).toFixed(1));

  const highBreaches = highQueueHours > highSlaHours
    ? Math.round(highCount * Math.min(1, (highQueueHours - highSlaHours) / highQueueHours))
    : 0;
  const medBreaches = medQueueHours > mediumSlaHours
    ? Math.round(medCount * Math.min(1, (medQueueHours - mediumSlaHours) / medQueueHours))
    : 0;

  const projectedBreachRatePct = scaledTotal > 0
    ? Number((((highBreaches + medBreaches) / scaledTotal) * 100).toFixed(1))
    : 0;

  const teamLoad = {};
  for (const r of openRequests) {
    const teamKey = r.team || 'unassigned';
    teamLoad[teamKey] = (teamLoad[teamKey] || 0) + loadMultiplier;
  }

  return {
    inputs: {
      onDutyStaff,
      teamCapacityPerShift,
      highSlaHours,
      mediumSlaHours,
      loadMultiplier
    },
    metrics: {
      openTicketsBase: openRequests.length,
      scaledTicketLoad: scaledTotal,
      highCount,
      medCount,
      lowCount,
      effectiveRatePerHour: Number(effectiveRatePerHour.toFixed(1)),
      backlogClearanceHours,
      highBreaches,
      medBreaches,
      projectedBreachRatePct
    },
    teamLoad
  };
}

export function createTriageRouter(db) {
  const router = Router();

  router.post('/suggest', requireAuth(['Staff']), async (req, res) => {
    const { subject = '', text = '', location = '', sender = '', simulateOffline = false } = req.body || {};

    if (simulateOffline) {
      return res.json({
        unavailable: true,
        source: 'simulated-offline',
        message: 'AI triage is simulated offline. Proceed with manual category, priority, team, and handoff routing.'
      });
    }

    const suggestion = await suggestTriage({
      subject,
      text,
      location,
      sender,
      geminiApiKey: process.env.GEMINI_API_KEY || '',
      simulateOffline: false
    });

    return res.json({
      unavailable: false,
      suggestion
    });
  });

  router.post('/kb-suggest', requireAuth(['Student', 'Staff']), (req, res) => {
    const { subject = '', text = '' } = req.body || {};
    const article = matchKnowledgeBase(text, subject);
    return res.json({ article });
  });

  router.get('/benchmark', async (_req, res, next) => {
    try {
      const report = await runBenchmark();
      res.json(report);
    } catch (error) {
      next(error);
    }
  });

  router.post('/whatif', requireAuth(['Staff', 'Team']), (req, res) => {
    const rows = db.prepare('SELECT status, priority, team FROM requests').all();
    const result = calculateWhatIfScenario(rows, req.body || {});
    res.json(result);
  });

  return router;
}
