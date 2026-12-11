import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { performance } from 'node:perf_hooks';
import { runLegacyTriage } from './legacy.js';
import { suggestTriage } from './triage.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * Expert-verified ground truth for all 40 starter messages (M01-M40)
 * grounded directly in PS.md, DEVLOG.md, and data/messages.json.
 */
export const GROUND_TRUTH_M01_M40 = {
  M01: { category: 'network', priority: 'medium', isP0: false },
  M02: { category: 'network', priority: 'medium', isP0: false },
  M03: { category: 'network', priority: 'medium', isP0: false },
  M04: { category: 'network', priority: 'low', isP0: false },
  M05: { category: 'lab', priority: 'high', isP0: true },
  M06: { category: 'accounts', priority: 'medium', isP0: false },
  M07: { category: 'residence', priority: 'low', isP0: false },
  M08: { category: 'network', priority: 'medium', isP0: false },
  M09: { category: 'exams', priority: 'high', isP0: true },
  M10: { category: 'student', priority: 'medium', isP0: false },
  M11: { category: 'student', priority: 'medium', isP0: false },
  M12: { category: 'student', priority: 'medium', isP0: false },
  M13: { category: 'residence', priority: 'low', isP0: false },
  M14: { category: 'lab', priority: 'low', isP0: false },
  M15: { category: 'accounts', priority: 'medium', isP0: false },
  M16: { category: 'exams', priority: 'medium', isP0: false },
  M17: { category: 'residence', priority: 'high', isP0: true },
  M18: { category: 'residence', priority: 'low', isP0: false },
  M19: { category: 'network', priority: 'medium', isP0: false },
  M20: { category: 'accounts', priority: 'low', isP0: false },
  M21: { category: 'residence', priority: 'low', isP0: false },
  M22: { category: 'exams', priority: 'medium', isP0: false },
  M23: { category: 'student', priority: 'low', isP0: false },
  M24: { category: 'lab', priority: 'low', isP0: false },
  M25: { category: 'residence', priority: 'low', isP0: false },
  M26: { category: 'accounts', priority: 'low', isP0: false },
  M27: { category: 'lab', priority: 'high', isP0: true },
  M28: { category: 'network', priority: 'medium', isP0: false },
  M29: { category: 'lab', priority: 'low', isP0: false },
  M30: { category: 'student', priority: 'low', isP0: false },
  M31: { category: 'exams', priority: 'medium', isP0: false },
  M32: { category: 'residence', priority: 'low', isP0: false },
  M33: { category: 'student', priority: 'low', isP0: false },
  M34: { category: 'residence', priority: 'low', isP0: false },
  M35: { category: 'accounts', priority: 'low', isP0: false },
  M36: { category: 'residence', priority: 'high', isP0: true },
  M37: { category: 'lab', priority: 'low', isP0: false },
  M38: { category: 'student', priority: 'medium', isP0: false },
  M39: { category: 'residence', priority: 'low', isP0: false },
  M40: { category: 'network', priority: 'low', isP0: false }
};

export async function runBenchmark(messagesPath = path.resolve(__dirname, './data/messages.json')) {
  const messages = JSON.parse(fs.readFileSync(messagesPath, 'utf-8'));

  let legacyCatCorrect = 0;
  let legacyPriCorrect = 0;
  let legacyJointCorrect = 0;
  let legacyP0Caught = 0;
  let legacyUrgentUnderPrioritized = 0;
  let legacyM04M07FalseHigh = 0;

  let newCatCorrect = 0;
  let newPriCorrect = 0;
  let newJointCorrect = 0;
  let newP0Caught = 0;
  let newUrgentUnderPrioritized = 0;
  let newM04M07FalseHigh = 0;

  const p0Total = Object.values(GROUND_TRUTH_M01_M40).filter((g) => g.isP0).length;
  const rows = [];

  const t0Legacy = performance.now();
  const legacyOutputs = messages.map((m) =>
    runLegacyTriage({ subject: m.text.split(/\r?\n/, 1)[0].slice(0, 78), text: m.text })
  );
  const legacyMs = performance.now() - t0Legacy;

  const t0New = performance.now();
  const newOutputs = [];
  for (const m of messages) {
    newOutputs.push(
      await suggestTriage({
        subject: m.text.split(/\r?\n/, 1)[0].slice(0, 78),
        text: m.text,
        sender: m.sender,
        simulateOffline: true
      })
    );
  }
  const newMs = performance.now() - t0New;

  messages.forEach((m, idx) => {
    const gt = GROUND_TRUTH_M01_M40[m.id];
    const leg = legacyOutputs[idx];
    const upd = newOutputs[idx];

    if (leg.category === gt.category) legacyCatCorrect++;
    if (leg.priority === gt.priority) legacyPriCorrect++;
    if (leg.category === gt.category && leg.priority === gt.priority) legacyJointCorrect++;
    if (gt.isP0 && leg.priority === 'high') legacyP0Caught++;
    if (gt.priority === 'high' && leg.priority !== 'high') legacyUrgentUnderPrioritized++;
    if ((m.id === 'M04' || m.id === 'M07') && leg.priority === 'high') legacyM04M07FalseHigh++;

    if (upd.category === gt.category) newCatCorrect++;
    if (upd.priority === gt.priority) newPriCorrect++;
    if (upd.category === gt.category && upd.priority === gt.priority) newJointCorrect++;
    if (gt.isP0 && upd.priority === 'high' && upd.isP0) newP0Caught++;
    if (gt.priority === 'high' && upd.priority !== 'high') newUrgentUnderPrioritized++;
    if ((m.id === 'M04' || m.id === 'M07') && upd.priority === 'high') newM04M07FalseHigh++;

    rows.push({
      id: m.id,
      expected: gt,
      legacy: { category: leg.category, priority: leg.priority },
      upgraded: {
        category: upd.category,
        priority: upd.priority,
        isP0: upd.isP0,
        room: upd.entities.roomOrAsset,
        clusterKey: upd.clusterKey
      }
    });
  });

  const total = messages.length;
  return {
    totalMessages: total,
    legacy: {
      categoryAccuracyPct: Number(((legacyCatCorrect / total) * 100).toFixed(1)),
      priorityAccuracyPct: Number(((legacyPriCorrect / total) * 100).toFixed(1)),
      jointAccuracyPct: Number(((legacyJointCorrect / total) * 100).toFixed(1)),
      p0RecallPct: Number(((legacyP0Caught / p0Total) * 100).toFixed(1)),
      p0Caught: `${legacyP0Caught}/${p0Total}`,
      urgentUnderPrioritized: legacyUrgentUnderPrioritized,
      falsePositiveHighOnM04M07Pct: Number(((legacyM04M07FalseHigh / 2) * 100).toFixed(1)),
      avgLatencyMs: Number((legacyMs / total).toFixed(3))
    },
    upgraded: {
      categoryAccuracyPct: Number(((newCatCorrect / total) * 100).toFixed(1)),
      priorityAccuracyPct: Number(((newPriCorrect / total) * 100).toFixed(1)),
      jointAccuracyPct: Number(((newJointCorrect / total) * 100).toFixed(1)),
      p0RecallPct: Number(((newP0Caught / p0Total) * 100).toFixed(1)),
      p0Caught: `${newP0Caught}/${p0Total}`,
      urgentUnderPrioritized: newUrgentUnderPrioritized,
      falsePositiveHighOnM04M07Pct: Number(((newM04M07FalseHigh / 2) * 100).toFixed(1)),
      avgLatencyMs: Number((newMs / total).toFixed(3))
    },
    rows
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const report = await runBenchmark();
  console.log(JSON.stringify({ legacy: report.legacy, upgraded: report.upgraded }, null, 2));
}
