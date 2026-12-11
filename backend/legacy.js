/**
 * Legacy starter rules preserved verbatim from Synapse_Kit2 (rules.js + ai.js)
 * for side-by-side Before/After benchmark evaluation on M01-M40.
 */

export const legacyCategories = {
  network: { label: 'Network', words: ['wifi', 'wi-fi', 'internet', 'ethernet', 'router'] },
  residence: { label: 'Hostel & Mess', words: ['hostel', 'mess', 'warden', 'laundry', 'lift'] },
  accounts: { label: 'Accounts', words: ['fee', 'fees', 'accounts', 'scholarship', 'instalment'] },
  student: { label: 'Student Office', words: ['id card', 'student office', 'bus pass', 'bonafide'] },
  lab: { label: 'Labs', words: ['lab', 'practical', 'workstation'] },
  exams: { label: 'Exams', words: ['exam', 'hall ticket', 'timetable', 'roll number'] },
  other: { label: 'Other', words: [] }
};

const teamForCategory = {
  network: 'network',
  residence: 'facilities',
  accounts: 'accounts',
  student: 'student',
  lab: 'labs',
  exams: 'exams'
};

function firstLine(text) {
  return String(text || '').split(/\r?\n/, 1)[0];
}

function keywordHits(line, words) {
  return words.reduce((count, word) => {
    const token = new RegExp(`\\b${word}\\b`);
    return count + Number(token.test(line));
  }, 0);
}

export function legacyCategoryFor(text) {
  const line = firstLine(text);
  if (!/^\S(?:.*\S)?$/.test(line)) return 'other';
  let best = 'other';
  let points = 0;
  for (const [key, category] of Object.entries(legacyCategories)) {
    const score = keywordHits(line, category.words);
    if (score > points) {
      best = key;
      points = score;
    }
  }
  return best;
}

export function legacyPriorityFor(text) {
  const note = String(text || '').toLowerCase();
  if (note.includes('urgent')) return 'high';
  if (/\b(?:stopped|can't open|doesn't open|wrong room)\b/.test(note)) return 'medium';
  return 'low';
}

export function runLegacyTriage({ subject = '', text = '' }) {
  const category = legacyCategoryFor(text);
  const priority = legacyPriorityFor(text);
  return {
    category,
    priority,
    isP0: false,
    team: teamForCategory[category] ?? '',
    handoff: subject || firstLine(text).slice(0, 78),
    reason: priority === 'high' ? 'The report contains the word urgent.' : 'Checked for common desk keywords.'
  };
}
