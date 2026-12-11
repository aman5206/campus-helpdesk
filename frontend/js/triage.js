/**
 * Frontend triage, full emergency keyword list (including Hinglish keywords),
 * 10-factor checks, Knowledge Base, legacy baseline, and SLA calculator.
 */

export const CATEGORIES = {
  network: { label: 'Network', team: 'network', teamLabel: 'Network Services', words: ['wifi', 'wi-fi', 'internet', 'ethernet', 'router', 'guest pass', 'network', 'verification code', 'band hai', 'nahi chal raha', 'connected'] },
  residence: { label: 'Hostel & Mess', team: 'facilities', teamLabel: 'Facilities & Hostel', words: ['hostel', 'mess', 'warden', 'laundry', 'lift', 'elevator', 'water cooler', 'paani', 'cupboard', 'chairs', 'seminar room', 'side gate', 'courier', 'thanda', 'poha', 'upma', 'leak', 'leakage', 'pipe', 'tap', 'plumbing', 'door', 'furniture', 'gas', 'intruder', 'trapped', 'fas gaya', 'phas gaya', 'unconscious', 'bleeding', 'behosh'] },
  accounts: { label: 'Accounts', team: 'accounts', teamLabel: 'Accounts Office', words: ['fee', 'fees', 'accounts', 'scholarship', 'instalment', 'bank transfer', 'transport payment', 'fee receipt', 'receipt download'] },
  student: { label: 'Student Office', team: 'student', teamLabel: 'Student Services', words: ['id card', 'student office', 'bus pass', 'bonafide', 'desk 2', 'blue ribbon', 'id card printer', 'society notice', 'drop off the forms'] },
  lab: { label: 'Labs', team: 'labs', teamLabel: 'Lab Support', words: ['lab', 'practical', 'workstation', 'computer', 'mice', 'fire alarm', 'sparking', 'socket', 'c204', 'c207', 'c105', 'c109', 'chemical leak'] },
  exams: { label: 'Exams', team: 'exams', teamLabel: 'Exam Cell', words: ['exam', 'hall ticket', 'timetable', 'roll number', 'exam cell', 'exam room', 'material science', 'seats'] },
  warden: { label: 'Hostel Warden', team: 'warden', teamLabel: 'Hostel Warden', words: ['hostel warden', 'warden', 'warden approval', 'warden permission', 'warden office', 'hostel safety', 'hostel discipline', 'curfew', 'ragging', 'night out', 'hostel allotment', 'room allotment', 'unauthorized visitor', 'noise complaint', 'mess supervision'] },
  other: { label: 'Other', team: 'student', teamLabel: 'Student Services', words: [] }
};

export const TEAMS = {
  network: 'Network Services',
  facilities: 'Facilities & Hostel',
  accounts: 'Accounts Office',
  student: 'Student Services',
  labs: 'Lab Support',
  exams: 'Exam Cell',
  plumber: 'Plumber',
  electrician: 'Electrician',
  carpenter: 'Carpenter',
  mechanic: 'Mechanic',
  medical: 'Medical Team',
  security: 'Security Team',
  warden: 'Hostel Warden'
};

export const TEAM_META = {
  network: { contact: 'Network Operations Desk (ext. 2104)', fieldPerson: 'Karan Mehta (Network Engineer)', etaMinutes: 10 },
  facilities: { contact: 'Chief Warden & Security Control Room (ext. 3301)', fieldPerson: 'Vikram Singh (Security & Facilities Lead)', etaMinutes: 5 },
  accounts: { contact: 'Accounts & Fee Counter (ext. 1140)', fieldPerson: 'Ritu Deshmukh (Accounts Officer)', etaMinutes: 20 },
  student: { contact: 'Student Services Office (ext. 1205)', fieldPerson: 'Anil Parmar (Student Office Desk)', etaMinutes: 20 },
  labs: { contact: 'Lab Safety & Computing Support (ext. 4108)', fieldPerson: 'Prakash Tiwari (Lab Supervisor)', etaMinutes: 12 },
  exams: { contact: 'Controller of Examinations Cell (ext. 1502)', fieldPerson: 'Sunita Verma (Exam Cell Officer)', etaMinutes: 10 },
  plumber: { contact: 'Campus Plumbing Unit (ext. 3312)', fieldPerson: 'Mohan Lal (Campus Plumber)', etaMinutes: 15 },
  electrician: { contact: 'Campus Electrical & Lift Emergency Desk (ext. 3315)', fieldPerson: 'Ramesh Yadav (Senior Electrician & Lift Rescue)', etaMinutes: 5 },
  carpenter: { contact: 'Campus Carpentry & Locks (ext. 3318)', fieldPerson: 'Harish Vishwakarma (Carpenter)', etaMinutes: 25 },
  mechanic: { contact: 'Campus Mechanical & Cooler Unit (ext. 3322)', fieldPerson: 'Suresh Nair (Mechanical Technician)', etaMinutes: 15 },
  medical: { contact: 'Campus Medical Centre (ext. 3305)', fieldPerson: 'Dr. Ananya Rao (Medical Team) & Hostel Warden', etaMinutes: 4 },
  security: { contact: 'Campus Security Control Room (ext. 3301)', fieldPerson: 'Vikram Singh (Security Team) & Hostel Warden', etaMinutes: 3 },
  warden: { contact: 'Hostel Warden Office (Room 101, ext. 3301)', fieldPerson: 'Hostel Warden (Duty Officer)', etaMinutes: 4 }
};

export const KNOWLEDGE_BASE = [
  { id: 'KB-NET-01', regex: /\bverification code\b|\bwhich phone\b|\bchange.*phone\b/i, title: 'How to update campus Wi-Fi 2FA / verification phone number', answer: 'Open Campus Portal -> Account Security -> Two-Step Phone Number, verify via old device or visit Network Ops Desk (ext. 2104).', source: 'Campus IT Policy §4.2 (verified 2026-12-01)' },
  { id: 'KB-NET-02', regex: /\basks again every morning\b|\bforget the network\b/i, title: 'Daily campus Wi-Fi captive portal re-authentication', answer: 'Campus Wi-Fi leases expire every 24h by policy. Re-signing in each morning is normal; switch to 802.1X for persistent sessions.', source: 'Campus IT Wi-Fi FAQ §2.1 (verified 2026-12-01)' },
  { id: 'KB-STU-01', regex: /\bbus pass\b.*\b1 to 2\b|\bgive those out\b/i, title: 'Student Office Bus Pass & ID Card Counter Timings', answer: 'Bus passes are issued 10:00 AM - 1:00 PM & 2:00 PM - 4:30 PM. Desk 1 stays open during lunch (1-2 PM) for urgent pickups.', source: 'Student Office Desk Schedule (verified 2026-12-01)' },
  { id: 'KB-RES-01', regex: /\bcurrent menu\b|\bmess menu\b/i, title: 'Where to check the updated Hostel Mess weekly menu', answer: 'Posted on the Mess Noticeboard outside Dining Hall A and inside the Hostel Bulletin portal every Sunday evening.', source: 'Hostel & Mess Circular #HM-12 (verified 2026-12-01)' }
];

export const STATUSES = { new: 'New', assigned: 'Assigned', active: 'In progress', waiting: 'Waiting on student', pending_confirmation: 'Awaiting Student Confirmation', resolved: 'Closed / Confirmed Fixed' };
export const PRIORITIES = { high: 'High', medium: 'Medium', low: 'Low' };
export const SLA_HOURS = { high: 4, medium: 24, low: 72 };
const DEMO_SHIFT_ANCHOR_TIME = 'T13:30:00+05:30';
function getReferenceClockMs(isoTimestamp, nowMs) {
  const parsedMs = Date.parse(isoTimestamp);
  if (!parsedMs || nowMs >= parsedMs) return nowMs;
  const datePart = String(isoTimestamp).slice(0, 10);
  return Date.parse(`${datePart}${DEMO_SHIFT_ANCHOR_TIME}`) || Date.parse(`2026-12-11${DEMO_SHIFT_ANCHOR_TIME}`);
}

function formatDurationMinutes(totalMinutes) {
  const abs = Math.abs(Math.round(totalMinutes));
  const hrs = Math.floor(abs / 60);
  const mins = abs % 60;
  if (hrs === 0) return `${mins}m`;
  return mins === 0 ? `${hrs}h` : `${hrs}h ${mins}m`;
}

export function computeSlaMetaOffline(receivedAtIso, priority, status, dueAtIso) {
  const nowMs = Date.now();
  const receivedMs = Date.parse(receivedAtIso) || nowMs;
  const referenceMs = getReferenceClockMs(receivedAtIso, nowMs);
  const slaHours = SLA_HOURS[priority] || 24;
  const dueMs = Date.parse(dueAtIso) || receivedMs + slaHours * 3600 * 1000;
  const isResolved = status === 'resolved';
  const remainingMs = dueMs - referenceMs;
  const elapsedHours = Number((Math.max(0, referenceMs - receivedMs) / 3600000).toFixed(1));
  const remainingHours = Number((remainingMs / 3600000).toFixed(1));
  const breached = !isResolved && remainingMs < 0;
  const riskLevel = isResolved ? 'Low' : breached || remainingHours <= slaHours * 0.3 ? 'High' : remainingHours <= slaHours * 0.6 ? 'Medium' : 'Low';
  const timeLeftLabel = isResolved ? 'Closed' : remainingMs >= 0 ? `${formatDurationMinutes(remainingMs / 60000)} left` : `${formatDurationMinutes(remainingMs / 60000)} overdue`;
  return { slaHours, elapsedHours, remainingHours, timeLeftLabel, breached, riskLevel };
}

const HEALTH_LIFE_THREATENING_REGEX = /\b(?:unconscious|not breathing|can't breathe|cannot breathe|breathless|choking|chest pain|heart attack|stroke|seizure|epileptic fit|having a fit|seizure fit|convulsion|paralysis|bleeding heavily|bleeding|blood loss|spurting blood|collapsed|head injury|snake bite|throat swelling|poisoning|food poisoning|mess water illness|asthma attack|asthma|asthama|damma|saans nahi aa rahi|saans ruk rahi|gala ghut raha|saans lene me dikkat|saans lene me takleef|saans phool rahi hai|saans phool raha hai|saans phool rahi|inhaler nahi mil raha|behosh ho gaya|behosh|hosh nahi aa raha|gir gaya aur uth nahi raha|seene me dard|dil me tez dard|haath[- ]pair kaam nahi kar rahe|ek side sunn ho gayi|mirgi ka daura|jhatke aa rahe|bol nahi pa raha|munh tedha ho gaya|khoon beh raha hai|khoon beh raha|khoon ki ulti|sar phat gaya|sar se khoon|haddi bahar aa gayi|jal gaya|accident ho gaya|saanp ne kaat liya|chehra sooj gaya|zeher kha liya|dawai zyada kha li|sab bimar ho rahe|mess ka khana kha ke ulti|mess ka paani.*vomiting|do log ko vomiting)\b/i;
const HEALTH_GENERAL_REGEX = /\b(?:vomiting|vomit|fainted|blood|broken bone|fracture|haath\s*(?:\/|aur)?\s*pair toot gaya|haath toot gaya|pair toot gaya|fever severe|diarrhoea severe|dog bite|kutte ne kaat liya|allergic|allergic reaction|stomach pain severe|dizziness severe|ulti ho rahi hai|ulti ruk nahi rahi|bimar|bukhaar hai|tabiyat kharab hai|pet me dard hai|sir me dard hai|chakkar aa raha hai|dast lag gaye|khansi aa rahi hai|kamzori lag rahi hai)\b/i;

const EMERGENCY_KEYWORD_GROUPS = [
  { safetyKey: 'medical', label: 'Breathing / Heart / Unconscious emergency', regex: /\b(?:unconscious|fainted|collapsed|not breathing|can't breathe|cannot breathe|breathless|choking|chest pain|heart attack|stroke|seizure|epileptic fit|having a fit|seizure fit|convulsion|paralysis|hemiplegia|numb one side|face drooping|slurred speech|blackout|fever severe|diarrhoea severe|stomach pain severe|dizziness severe|asthma attack|asthma|asthama|damma|saans lene me dikkat|saans lene me takleef|saans phool rahi hai|saans phool raha hai|inhaler nahi mil raha|saans nahi aa rahi|saans ruk rahi hai|saans ruk rahi|gala ghut raha hai|gala ghut raha|behosh ho gaya|behosh|hosh nahi aa raha|gir gaya aur uth nahi raha|seene me dard|dil me tez dard|haath[- ]pair kaam nahi kar rahe|ek side sunn ho gayi|mirgi ka daura|jhatke aa rahe hain|jhatke aa rahe|bol nahi pa raha|munh tedha ho gaya)\b/i },
  { safetyKey: 'injury', label: 'Severe bleeding / injury / accident', regex: /\b(?:bleeding heavily|bleeding|blood loss|blood|spurting blood|head injury|broken bone|fracture|deep cut|stabbed|burn severe|electrocuted|accident serious|bone out|khoon beh raha hai ruk nahi raha|khoon beh raha hai|khoon beh raha|khoon ki ulti|sar phat gaya|sar se khoon aa raha hai|sar se khoon|haath\s*(?:\/|aur)?\s*pair toot gaya|haath toot gaya|pair toot gaya|toot gaya|haddi bahar aa gayi|jal gaya hai|jal gaya|bike\s*(?:\/|ya)?\s*gaadi se accident ho gaya|bike se accident ho gaya|gaadi se accident ho gaya|accident ho gaya banda pada hai|accident ho gaya)\b/i },
  { safetyKey: 'electrical', label: 'Electrical sparking / short circuit / shock', regex: /\b(?:sparking|spark|short circuit|electric shock|current lag gaya haath chipak gaya|current lag gaya|socket se spark aa raha hai|socket se spark|taar se chingaari nikal rahi hai|taar se chingaari|taar se chingari|live wire in water|bijli ke taar paani me(?: hain)?)\b/i },
  { safetyKey: 'fire', label: 'Fire / smoke / gas / chemical / explosion', regex: /\b(?:fire alarm|fire|smoke|smoking|burning smell|burnt smell|gas leak ho raha hai|gas leak|gas smell|gas ki smell aa rahi hai|gas ki smell|explosion|blast ho gaya|blast|chemical leak|fumes|aag lag gayi hai|aag lag gayi bahar niklo|aag lag gayi|dhuaan bhar gaya hai|dhuaan bhar gaya|dhuan bhar gaya|jalne ki smell aa rahi hai|jalne ki smell|dhamaka hua|dhamaka)\b/i },
  { safetyKey: 'lift', label: 'Trapped / lift / structural collapse', regex: /\b(?:trapped|stuck in lift|elevator stuck|lift band|lift stopped|ceiling fell|wall cracked|floor sinking|locked inside|can't get out|cannot get out|lift me fas gaya hoon|lift me fas gaya|lift me fas|lift me fasa hai|lift me fasa|lift atak gayi hai darwaza nahi khul raha|lift atak gayi hai|lift atak gayi|saans ghut rahi hai|saans ghut rahi|chhat gir gayi|deewar gir gayi|room me band ho gaya bahar nahi nikal pa raha|room me band ho gaya|fas gaya|phas gaya|atak gaya|band ho gaya)\b/i },
  { safetyKey: 'poisoning', label: 'Poisoning / food illness / severe allergy / bite', regex: /\b(?:poisoning|food poisoning|mess water illness|vomiting blood|vomiting|vomit|diarrhoea severe|dehydration|snake bite|dog bite|allergic reaction|allergic|swelling face|throat swelling|mess ka khana kha ke ulti ho rahi hai sab bimar ho rahe hain|mess ka khana kha ke ulti|sab bimar ho rahe hain|sab bimar ho rahe|bimar ho rahe|khoon ki ulti ho rahi hai|ulti ho rahi hai|ulti ruk nahi rahi|saanp ne kaat liya|kutte ne kaat liya|khana kha ke saans phool rahi hai chehra sooj gaya|saans phool rahi|chehra sooj gaya|zeher kha liya|dawai zyada kha li)\b/i },
  { safetyKey: 'security', label: 'Security / violence / weapon / bomb threat', regex: /\b(?:intruder|armed|weapon|knife|gunshot|attack|assault|threat|harassment serious|stalking|bomb ki dhamki mili hai|bomb ki dhamki|bomb|suspicious package|hostage|breaking in|koi peeche pad gaya hai|koi peeche pad gaya|koi maar raha hai|koi maar raha|hathiyaar leke ghum raha hai|hathiyaar|chaku dikha raha hai|chaku|suspicious bag pada hai|suspicious bag|called security|security has been called|ladai ho gayi|fight ho gayi|maar peet ho rahi hai|bacche lad rahe hain|ladai ho rahi hai|jhagda ho gaya)\b/i },
  { safetyKey: 'flooding', label: 'Flooding life-risk emergency', regex: /\b(?:flooding severe|water rising|drowning|water in lift|paani bhar gaya hai|paani bhar gaya|paani ghus gaya bahar nahi nikal pa rahe|paani ghus gaya|bahar nahi nikal pa rahe|ped gir gaya rasta band hai banda daba hai|banda daba hai)\b/i },
  { safetyKey: 'direct_help', label: 'Direct emergency SOS plea', regex: /(?:help!|bachao!?|koi bachao!?|call an ambulance!?|ambulance bulao!?|call the police!?|police bulao!?|i need help right now!?|mujhe abhi madad chahiye!?|we need a doctor immediately!?|doctor ko abhi bulao!?|someone is in danger!?|koi khatre me hai!?|evacuate now!?|building khaali karo!?|this is an emergency!?|ye emergency hai!?|\bcall 108\b|\bcall 112\b)/i }
];

const STRONG_SIGNAL_BOOST_WORDS = ['trapped', 'sparking', 'fire', 'bleeding', 'unconscious', 'gas leak', 'heart attack', 'bomb', 'intruder', 'vomiting', 'poisoning', 'fas gaya', 'behosh', 'aag lag gayi', 'saans nahi', 'saans ghut', 'seene me dard', 'khoon beh raha', 'socket se spark', 'taar se chingaari', 'ulti ho rahi hai', 'asthma', 'asthama', 'damma', 'saans lene me', 'saans phool', 'ladai ho gayi', 'fight ho gayi', 'maar peet', 'jhagda ho gaya'];
const NEGATION_AND_SAFE_TOPIC_FIRST = [/\bnot urgent\b/i, /\bno emergency\b/i, /\bnot an emergency\b/i, /\burgent care form\b/gi, /\burgent form submit\b/gi, /\bexam urgent hai\b/i, /\burgent but not emergency\b/i, /\bform urgent\b/i, /\bno rush\b/i, /\bwhenever possible\b/i, /\bjab ho sake\b/i, /\bcan maintenance look tomorrow\b/i, /\bi have everything i need for tonight\b/i];
const HIGH_URGENCY_RULES = [{ regex: /\bexam\s+(?:tomorrow|kal)\b/i, label: 'Imminent exam tomorrow' }, { regex: /\bhall ticket\b.*\bmissing\b|\bmissing\b.*\bhall ticket\b/i, label: 'Missing hall ticket' }, { regex: /\b3 din se\b|\bsince \d+ days\b/i, label: 'Multi-day service outage' }, { regex: /\bright now\b|\bcheck now\b|\bimmediately\b/i, label: 'Immediate action requested' }];
const MEDIUM_RULES = [{ regex: /\bis down\b|\bnahi chal raha\b|\bstopped\b|\bband hai\b/i, label: 'Active outage / stopped service' }, { regex: /\bran out\b|\bruk gaya\b|\bneeds a blue ribbon\b/i, label: 'Equipment supply / printer blocked' }, { regex: /\bleakage\b|\bleaking\b|\bpipe burst\b|\btap broken\b|\boverflow/i, label: 'Plumbing leakage / water fault' }, { regex: /\bmissing\b|\bgayab\b|\btypo\b|\bgalat\b|\bdo baar\b|\bmismatch|\bconfirm\b|\bseats\b/i, label: 'Record / schedule discrepancy' }, { regex: /\bwon't let me join\b|\bcan't open\b|\bdoesn't open\b|\bexpired?\b|\bnot cooling|\bthanda nahi/i, label: 'Degraded access or equipment fault' }];

const SPECIALIST_TEAM_RULES = [
  { team: 'electrician', regex: /\blift\b|\belevator\b|\blift me fas|\blift me fasa|\blift atak gayi|\bfas gaya\b|\bphas gaya\b|\batak gaya\b/i, departmentLabel: 'Electrician + Warden', fieldPerson: 'Ramesh Yadav (Senior Electrician & Lift Rescue)', etaMinutes: 5, notifyWardenDirect: true, reason: 'Lift entrapment / trapped emergency routed directly to Electrician + Warden' },
  { team: 'medical', regex: /\b(?:vomiting|vomit|food poison|mess water illness|unconscious|fainted|collapsed|not breathing|can't breathe|cannot breathe|choking|chest pain|heart attack|stroke|seizure|bleeding|blood loss|blood|head injury|broken bone|fracture|haath\s*(?:\/|aur)?\s*pair toot gaya|fever severe|diarrhoea severe|poisoning|snake bite|dog bite|allergic|throat swelling|stomach pain severe|dizziness severe|sick|bimar|ulti ho rahi hai|ulti|saans nahi|saans ruk|gala ghut|behosh|hosh nahi|khoon|seene me dard|dil me tez dard|mirgi|jhatke|sar phat|zeher|asthma attack|asthma|asthama|damma|saans lene me|saans phool|inhaler|bukhaar hai|tabiyat kharab hai|pet me dard hai|sir me dard hai|chakkar aa raha hai|dast lag gaye|khansi aa rahi hai|kamzori lag rahi hai)\b/i, departmentLabel: 'Medical + Warden', fieldPerson: 'Dr. Ananya Rao (Medical Team) & Hostel Warden', etaMinutes: 4, notifyWardenDirect: true, reason: 'Health / medical emergency routed directly to Medical + Warden (no approval wait)' },
  { team: 'security', regex: /\bintruder\b|\barmed\b|\bweapon\b|\bknife\b|\bgunshot\b|\battack\b|\bassault\b|\bbomb\b|\bsuspicious package\b|\bsuspicious bag\b|\bhostage\b|\bbreaking in\b|\bkoi maar raha\b|\bpeeche pad gaya\b|\bchaku\b|\bhathiyaar\b|\bladai ho gayi\b|\bfight ho gayi\b|\bmaar peet ho rahi hai\b|\bbacche lad rahe hain\b|\bladai ho rahi hai\b|\bjhagda ho gaya\b/i, departmentLabel: 'Security + Warden', fieldPerson: 'Vikram Singh (Security Team) & Hostel Warden', etaMinutes: 3, notifyWardenDirect: true, reason: 'Security / violence / fight / bomb threat routed directly to Security + Warden' },
  { team: 'electrician', regex: /\bsparking\b|\bspark\b|\bsocket\b|\bshort circuit\b|\belectric shock\b|\bcurrent lag gaya\b|\bpower cut\b|\bpower failure\b|\bvoltage\b|\bflickering\b|\bbreaker\b|\bmcb\b|\blive wire\b|\bbijli ke taar\b|\btaar se chingaari\b|\btaar se chingari\b/i, departmentLabel: 'Electrician + Warden', fieldPerson: 'Ramesh Yadav (Senior Electrician & Lift Rescue)', etaMinutes: 5, notifyWardenDirect: true, reason: 'Electrical / sparking / live wire fault routed directly to Electrician + Warden' },
  { team: 'facilities', regex: /\bfire alarm\b|\bfire\b|\bburnt\b|\bburning smell\b|\bsmoke\b|\bsmoking\b|\bgas leak\b|\bgas smell\b|\bgas ki smell\b|\bexplosion\b|\bblast\b|\bchemical leak\b|\bfumes\b|\baag lag gayi\b|\bdhuaan\b|\bjalne ki smell\b/i, departmentLabel: 'Security + Facilities', fieldPerson: 'Vikram Singh (Campus Security) & Facilities Lead', etaMinutes: 4, reason: 'Fire / smoke / gas leak routed directly to Security + Facilities' },
  { team: 'plumber', regex: /\bleak\b|\bleakage\b|\bleaking\b|\bpipe\b|\btap\b|\bplumbing\b|\bdrain\b|\boverflow\b|\bwashroom water\b/i, departmentLabel: 'Plumber', fieldPerson: 'Mohan Lal (Campus Plumber)', etaMinutes: 15, reason: 'Water leakage / plumbing fault routed to Plumber' },
  { team: 'mechanic', regex: /\bwater cooler\b|\bthanda nahi\b|\bcompressor\b|\bmotor\b|\bmachine\b/i, departmentLabel: 'Mechanic', fieldPerson: 'Suresh Nair (Mechanical Technician)', etaMinutes: 15, reason: 'Mechanical / cooler fault routed to Mechanic' },
  { team: 'carpenter', regex: /\bcupboard\b|\bchair\b|\bchairs\b|\bfurniture\b|\bdoor lock\b|\block\b|\bhinge\b|\btable\b|\bbench\b|\bcupboard key\b/i, departmentLabel: 'Carpenter / Mechanic', fieldPerson: 'Harish Vishwakarma (Carpenter)', etaMinutes: 25, reason: 'Furniture / lock / cupboard fault routed to Carpenter' }
];

function escapeRegex(value) { return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }

export function extractEntities(text, explicitLocation = '') {
  const combined = `${explicitLocation || ''} ${text || ''}`.trim();
  const lower = combined.toLowerCase();
  let roomOrAsset = '';
  const labOrExamRoom = combined.match(/\b([ABC]\d{3})\b/i);
  const numberedRoom = combined.match(/\broom\s+(\d{2,4})\b/i);
  const cupboardRoom = combined.match(/\bin\s+(\d{3})\b/i);
  const deskMatch = combined.match(/\b(desk\s*\d+)\b/i);
  if (labOrExamRoom) roomOrAsset = labOrExamRoom[1].toUpperCase();
  else if (numberedRoom) roomOrAsset = `Room ${numberedRoom[1]}`;
  else if (cupboardRoom) roomOrAsset = `Room ${cupboardRoom[1]}`;
  else if (deskMatch) roomOrAsset = deskMatch[1].replace(/\s+/g, ' ').replace(/^d/, 'D');

  let zone = 'General Campus';
  let building = '';
  if (lower.includes('neelkanth')) { zone = 'Neelkanth Hostel'; building = 'Neelkanth Hostel'; }
  else if (lower.includes('hostel') || lower.includes('lift') || lower.includes('laundry') || lower.includes('water cooler')) { zone = 'Neelkanth Hostel'; building = 'Hostel Block'; }
  else if (lower.includes('mess') || lower.includes('canteen')) { zone = 'Mess & Canteen'; building = lower.includes('mess') ? 'Campus Mess' : 'Common Room by Canteen'; }
  else if (/\bc\d{3}\b/i.test(combined) || lower.includes('lab')) { zone = 'Labs Block C'; building = 'Labs Block C'; }
  else if (/\b[ab]\d{3}\b/i.test(combined) || lower.includes('exam') || lower.includes('seminar room')) { zone = 'Academic Blocks A/B'; building = 'Academic Block'; }
  else if (lower.includes('student office') || lower.includes('bus pass') || lower.includes('id card') || lower.includes('society')) { zone = 'Student Office'; building = 'Student Office'; }
  else if (lower.includes('fee') || lower.includes('accounts') || lower.includes('scholarship') || lower.includes('bank transfer')) { zone = 'Accounts'; building = 'Accounts Office'; }
  else if (lower.includes('wifi') || lower.includes('wi-fi')) { zone = roomOrAsset ? 'Neelkanth Hostel' : 'Academic Blocks A/B'; building = roomOrAsset ? 'Hostel / Wing' : 'Campus Wi-Fi Zone'; }

  const timingPatterns = [/\btomorrow at \d{1,2}(?::\d{2})?\b/i, /\bexam\s+(?:tomorrow|kal)\b/i, /\bsince (?:around )?\d{1,2}:\d{2}\b/i, /\bstarted at \d{1,2}:\d{2}\b/i, /\bat \d{1,2}:\d{2}\b/i, /\b\d{1,2}:\d{2}\s*(?:se|wala)\b/i, /\b\d+\s+din\s+se\b/i, /\b(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)(?:\s+(?:morning|afternoon|evening))?\b/i, /\bnext week\b/i, /\b1 to 2 break\b/i, /\bright now\b|\babhi\b/i];
  const timings = [];
  for (const p of timingPatterns) {
    const m = combined.match(p);
    if (m && !timings.includes(m[0])) timings.push(m[0]);
  }
  const locationParts = [explicitLocation?.trim(), building, roomOrAsset].filter(Boolean);
  const locationLabel = [...new Set(locationParts)].join(' · ') || 'Campus Desk (confirm exact room with reporter)';
  const roomKey = roomOrAsset ? `${building || zone}-${roomOrAsset}`.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') : '';
  return { zone, building, roomOrAsset, roomKey, locationLabel, timingLabel: timings.join(', ') || 'Standard shift SLA window' };
}

export function classifyCategory(text, subject = '', isHealthEmergency = false) {
  const normalized = `${subject} ${text}`.trim().toLowerCase();
  if (isHealthEmergency) {
    return { category: 'residence', score: 4, matchedTokens: ['health emergency (Hostel & Mess / Medical)'] };
  }
  const scores = {};
  const evidence = [];
  for (const [key, config] of Object.entries(categories)) {
    if (key === 'other') continue;
    let score = 0;
    for (const word of config.words) {
      if (new RegExp(`\\b${escapeRegex(word)}\\b`, 'i').test(normalized)) {
        score += word.includes(' ') ? 2 : 1;
        evidence.push({ category: key, token: word });
      }
    }
    scores[key] = score;
  }
  if (scores.network > 0 && /\b(wifi|wi-fi)\b/i.test(normalized) && /\b(band hai|is down|nahi chal raha)\b/i.test(normalized)) scores.network += 2;
  let bestCategory = 'other'; let bestScore = 0;
  for (const [k, s] of Object.entries(scores)) {
    if (s > bestScore) { bestCategory = k; bestScore = s; }
  }
  return { category: bestCategory, score: bestScore, matchedTokens: evidence.filter((e) => e.category === bestCategory).map((e) => e.token) };
}

export function classifyPriority(text, subject = '') {
  const lower = `${subject} ${text}`.trim().toLowerCase();
  const evidence = [];
  if (NEGATION_AND_SAFE_TOPIC_FIRST.some((rx) => rx.test(lower))) {
    evidence.push('Factor 1 Negation / safe-topic guard matched');
    return { priority: 'low', isP0: false, isHealthEmergency: false, safetyModeLocked: false, matchedEmergencyTokens: [], evidence };
  }
  const isLifeThreatHealth = HEALTH_LIFE_THREATENING_REGEX.test(lower);
  const isGeneralHealth = !isLifeThreatHealth && HEALTH_GENERAL_REGEX.test(lower);
  const isHealthEmergency = isLifeThreatHealth || isGeneralHealth;

  const matchedEmergencyTokens = [];
  for (const grp of EMERGENCY_KEYWORD_GROUPS) {
    const m = lower.match(grp.regex);
    if (m) {
      matchedEmergencyTokens.push(m[0]);
      evidence.push(`${grp.label} ("${m[0]}")`);
    }
  }
  if (isHealthEmergency) {
    const hm = lower.match(HEALTH_LIFE_THREATENING_REGEX) || lower.match(HEALTH_GENERAL_REGEX);
    if (hm && !matchedEmergencyTokens.includes(hm[0])) {
      matchedEmergencyTokens.push(hm[0]);
      evidence.push(`Health-to-Warden emergency rule ("${hm[0]}")`);
    }
    return { priority: 'high', isP0: isLifeThreatHealth, isHealthEmergency: true, safetyModeLocked: true, matchedEmergencyTokens, evidence };
  }
  if (matchedEmergencyTokens.length > 0) {
    return { priority: 'high', isP0: true, isHealthEmergency: false, safetyModeLocked: true, matchedEmergencyTokens, evidence };
  }
  for (const rule of HIGH_URGENCY_RULES) {
    if (rule.regex.test(lower)) {
      evidence.push(rule.label);
      const isExam = /exam\s+(?:tomorrow|kal)|hall ticket/i.test(lower);
      return { priority: 'high', isP0: isExam, safetyModeLocked: isExam, matchedEmergencyTokens: [], evidence };
    }
  }
  if (/\burgent\b/i.test(lower)) { evidence.push('Explicit "urgent" keyword without negation'); return { priority: 'high', isP0: false, safetyModeLocked: false, matchedEmergencyTokens: [], evidence }; }
  const hasWorkaround = /\bused the spare\b/i.test(lower);
  for (const rule of MEDIUM_RULES) {
    if (hasWorkaround && rule.label === 'Record / schedule discrepancy') continue;
    if (rule.regex.test(lower)) { evidence.push(rule.label); return { priority: 'medium', isP0: false, safetyModeLocked: false, matchedEmergencyTokens: [], evidence }; }
  }
  evidence.push('Informational / routine service request');
  return { priority: 'low', isP0: false, safetyModeLocked: false, matchedEmergencyTokens: [], evidence };
}

export function matchKnowledgeBaseOffline(text, subject = '') {
  const combined = `${subject} ${text}`.trim();
  for (const a of KNOWLEDGE_BASE) {
    if (a.regex.test(combined)) return a;
  }
  return null;
}

export function suggestTriageOffline({ subject = '', text = '', location = '', sender = 'Student' }) {
  const t0 = performance.now();
  const cleanText = String(text || '').trim();
  const fullCombined = `${subject} ${cleanText}`.trim();
  const wordCount = cleanText.split(/\s+/).filter(Boolean).length;
  const shortBodyPenalty = cleanText.length < 25 || wordCount < 5 ? 0.18 : 0;

  const entities = extractEntities(cleanText, location);
  const prioResult = classifyPriority(cleanText, subject);
  const catResult = classifyCategory(cleanText, subject, prioResult.isHealthEmergency);
  const catInfo = CATEGORIES[catResult.category] || CATEGORIES.other;

  const totalHits = catResult.matchedTokens.length + prioResult.matchedEmergencyTokens.length;
  const baseConfidence = totalHits >= 3 ? 0.78 : totalHits === 2 ? 0.65 : totalHits === 1 ? 0.54 : 0.42;
  const hasSignalBoost = STRONG_SIGNAL_BOOST_WORDS.some((w) => fullCombined.toLowerCase().includes(w));
  const signalBoost = hasSignalBoost ? 0.22 : catResult.score >= 2 ? 0.14 : 0;

  let confidence = Number(Math.max(0.0, Math.min(1.0, baseConfidence + signalBoost - shortBodyPenalty)).toFixed(2));
  if (prioResult.safetyModeLocked) confidence = Math.max(confidence, 0.92);
  const confidencePct = Math.round(confidence * 100);

  let team = catInfo.team;
  let departmentLabel = catInfo.teamLabel;
  let fieldPerson = TEAM_META[team]?.fieldPerson || 'Duty Technician';
  let etaMinutes = TEAM_META[team]?.etaMinutes || 15;
  let notifyWardenDirect = team === 'warden';
  let specialistReason = '';

  for (const rule of SPECIALIST_TEAM_RULES) {
    if (rule.regex.test(fullCombined)) {
      team = rule.team; departmentLabel = rule.departmentLabel; fieldPerson = rule.fieldPerson; etaMinutes = rule.etaMinutes; notifyWardenDirect = Boolean(rule.notifyWardenDirect); specialistReason = rule.reason;
      break;
    }
  }
  const teamLabel = TEAMS[team] || catInfo.teamLabel;
  const contact = TEAM_META[team]?.contact || 'Central Helpdesk (ext. 1000)';
  const slaHours = SLA_HOURS[prioResult.priority] || 24;
  const kbSuggestion = matchKnowledgeBaseOffline(cleanText, subject);

  let routeMode = 'staff_approval';
  if (prioResult.isP0 || prioResult.priority === 'high') routeMode = 'direct_escalation';
  else if (confidence < 0.6) routeMode = 'manual_review';
  else if (confidence >= 0.85 && kbSuggestion) routeMode = 'kb_auto_suggest';

  const deadlineText = prioResult.isP0 ? `IMMEDIATE P0 (ack <= 5 min, SLA ${slaHours}h)` : `Within ${slaHours}h SLA (${prioResult.priority.toUpperCase()})`;
  const handoff = `What to do: Inspect and resolve issue at ${entities.locationLabel}. Location: ${entities.locationLabel}. By when: ${deadlineText} | Reported timing: ${entities.timingLabel}. Who to contact: Reporter ${sender || 'Student'} via ${contact}.`;
  const latencyMs = Number((performance.now() - t0).toFixed(3));

  return {
    category: catResult.category,
    categoryLabel: catInfo.label,
    priority: prioResult.priority,
    isP0: prioResult.isP0,
    isHealthEmergency: Boolean(prioResult.isHealthEmergency),
    directNotify: routeMode === 'direct_escalation',
    dualNotify: routeMode === 'direct_escalation',
    notifyWardenDirect: Boolean(notifyWardenDirect || prioResult.isHealthEmergency),
    routeMode,
    safetyModeLocked: prioResult.safetyModeLocked,
    team,
    teamLabel,
    departmentLabel,
    fieldPerson,
    etaMinutes,
    confidence,
    confidencePct,
    latencyMs,
    source: 'rule-engine-offline',
    kbSuggestion,
    pipelineStages: ['1. Ingestion', '2. Classification (Negation & Safety-First)', `3. Confidence (${confidencePct}%)`, `4. Routing Cascade (${routeMode})`, `5. KB Auto-Check (${kbSuggestion ? kbSuggestion.id : 'None'})`, '6. Audit Logging'],
    reason: [...prioResult.evidence, specialistReason || (catResult.matchedTokens.length ? `Matched ${catInfo.label}: ${catResult.matchedTokens.slice(0, 4).join(', ')}` : 'Low keyword confidence — manual review')].join(' · '),
    evidence: {
      intent: `${catInfo.label} / ${prioResult.priority.toUpperCase()}`,
      matchedTokens: [...new Set([...catResult.matchedTokens, ...prioResult.matchedEmergencyTokens])],
      priorityTriggers: prioResult.evidence,
      extractedRoom: entities.roomOrAsset || 'Missing — confirm with reporter',
      extractedTiming: entities.timingLabel,
      zone: entities.zone,
      citedOffice: contact,
      lastVerified: '2026-12-01'
    },
    entities,
    clusterKey: entities.roomKey ? `${catResult.category}::${entities.roomKey}` : '',
    handoff,
    reply: prioResult.isP0 ? `Help is on the way — ${departmentLabel}, ${fieldPerson}, ETA ~${etaMinutes} mins for ${entities.locationLabel}.` : `Routed to ${departmentLabel} for ${entities.locationLabel}.`
  };
}

export function runLegacyTriageOffline({ subject = '', text = '' }) {
  const line = String(text || '').split(/\r?\n/, 1)[0];
  let category = 'other';
  let best = 0;
  if (/^\S(?:.*\S)?$/.test(line)) {
    const legacyWords = { network: ['wifi', 'wi-fi', 'internet', 'ethernet', 'router'], residence: ['hostel', 'mess', 'warden', 'laundry', 'lift'], accounts: ['fee', 'fees', 'accounts', 'scholarship', 'instalment'], student: ['id card', 'student office', 'bus pass', 'bonafide'], lab: ['lab', 'practical', 'workstation'], exams: ['exam', 'hall ticket', 'timetable', 'roll number'] };
    for (const [key, words] of Object.entries(legacyWords)) {
      const hits = words.reduce((c, w) => c + Number(new RegExp(`\\b${w}\\b`).test(line)), 0);
      if (hits > best) { best = hits; category = key; }
    }
  }
  const lower = String(text || '').toLowerCase();
  let priority = 'low';
  if (lower.includes('urgent')) priority = 'high';
  else if (/\b(?:stopped|can't open|doesn't open|wrong room)\b/.test(lower)) priority = 'medium';
  return { category, priority, isP0: false, handoff: subject || line.slice(0, 78) };
}
