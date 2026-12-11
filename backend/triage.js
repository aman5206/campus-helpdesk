import { performance } from 'node:perf_hooks';

/**
 * Rule-based 6-stage triage pipeline + 10-factor emergency engine (no ML model training).
 * Checks factors in strict order:
 *  1. Negation / safe-topic guard FIRST (M04, M07)
 *  2. Safety / emergency keywords (English + Hinglish + misspellings -> P0, safetyModeLocked)
 *  3. Keyword count (3+ high base, 2 medium, 1 low, 0 fallback)
 *  4. Short-body penalty (<25 chars OR <5 words)
 *  5. Signal boost (strong words: trapped, sparking, fire, bleeding, unconscious, gas leak)
 *  6. Location + timing extraction (kept in full, never truncated)
 *  7. Repeat / hotspot clustering hook
 *  8. Category + priority + department routing together
 *  9. Confidence = clamp(Base + Boost - Penalty, 0.0, 1.0), <0.60 -> manual_review
 * 10. Time sensitivity (exam tomorrow, right now, lift trapped now)
 */

export const CAMPUS_DIRECTORY = {
  network: { office: 'Network Operations Desk', ext: 'ext. 2104', sourceUrl: 'https://campus.local/directory/network-ops', lastVerified: '2026-12-01' },
  facilities: { office: 'Chief Warden & Security Control Room', ext: 'ext. 3301', sourceUrl: 'https://campus.local/directory/warden-security', lastVerified: '2026-12-01' },
  accounts: { office: 'Accounts & Fee Counter', ext: 'ext. 1140', sourceUrl: 'https://campus.local/directory/accounts', lastVerified: '2026-12-01' },
  student: { office: 'Student Services Office (Desks 1 & 2)', ext: 'ext. 1205', sourceUrl: 'https://campus.local/directory/student-office', lastVerified: '2026-12-01' },
  labs: { office: 'Lab Safety & Computing Support', ext: 'ext. 4108', sourceUrl: 'https://campus.local/directory/lab-support', lastVerified: '2026-12-01' },
  exams: { office: 'Controller of Examinations Cell', ext: 'ext. 1502', sourceUrl: 'https://campus.local/directory/exam-cell', lastVerified: '2026-12-01' },
  plumber: { office: 'Campus Plumbing Unit', ext: 'ext. 3312', sourceUrl: 'https://campus.local/directory/plumbing', lastVerified: '2026-12-01' },
  electrician: { office: 'Campus Electrical & Lift Emergency Desk', ext: 'ext. 3315', sourceUrl: 'https://campus.local/directory/electrical', lastVerified: '2026-12-01' },
  carpenter: { office: 'Campus Carpentry & Locks', ext: 'ext. 3318', sourceUrl: 'https://campus.local/directory/carpentry', lastVerified: '2026-12-01' },
  mechanic: { office: 'Campus Mechanical & Cooler Unit', ext: 'ext. 3322', sourceUrl: 'https://campus.local/directory/mechanical', lastVerified: '2026-12-01' },
  medical: { office: 'Campus Medical Centre & Ambulance', ext: 'ext. 3305', sourceUrl: 'https://campus.local/directory/medical', lastVerified: '2026-12-01' },
  security: { office: 'Campus Security Control Room', ext: 'ext. 3301', sourceUrl: 'https://campus.local/directory/security', lastVerified: '2026-12-01' },
  warden: { office: 'Hostel Warden Office (Room 101)', ext: 'ext. 3301', sourceUrl: 'https://campus.local/directory/warden', lastVerified: '2026-12-01' }
};

export const KNOWLEDGE_BASE = [
  {
    id: 'KB-NET-01',
    category: 'network',
    regex: /\bverification code\b|\bwhich phone\b|\bchange.*phone\b/i,
    title: 'How to update campus Wi-Fi 2FA / verification phone number',
    answer: 'Open Campus Portal -> Account Security -> Two-Step Phone Number, verify via old device or visit Network Ops Desk (ext. 2104) with your student ID.',
    source: 'Campus IT Policy §4.2 (verified 2026-12-01)'
  },
  {
    id: 'KB-NET-02',
    category: 'network',
    regex: /\basks again every morning\b|\bforget the network\b/i,
    title: 'Daily campus Wi-Fi captive portal re-authentication',
    answer: 'Campus guest/student SSID leases expire every 24h by security policy. Re-signing in each morning is expected; switch to the 802.1X profile for persistent laptop sessions.',
    source: 'Campus IT Wi-Fi FAQ §2.1 (verified 2026-12-01)'
  },
  {
    id: 'KB-STU-01',
    category: 'student',
    regex: /\bbus pass\b.*\b1 to 2\b|\bgive those out\b/i,
    title: 'Student Office Bus Pass & ID Card Counter Timings',
    answer: 'Printed bus passes are distributed 10:00 AM - 1:00 PM and 2:00 PM - 4:30 PM. During the 1:00 - 2:00 PM lunch break, Desk 1 stays open for urgent pickups.',
    source: 'Student Office Desk Schedule (verified 2026-12-01)'
  },
  {
    id: 'KB-RES-01',
    category: 'residence',
    regex: /\bcurrent menu\b|\bmess menu\b/i,
    title: 'Where to check the updated Hostel Mess weekly menu',
    answer: 'Updated weekly mess menus are posted on the Mess Noticeboard outside Dining Hall A and inside the Hostel Bulletin portal every Sunday evening.',
    source: 'Hostel & Mess Circular #HM-12 (verified 2026-12-01)'
  }
];

export const categories = {
  network: {
    label: 'Network',
    team: 'network',
    teamLabel: 'Network Services',
    words: ['wifi', 'wi-fi', 'internet', 'ethernet', 'router', 'guest pass', 'network', 'verification code', 'band hai', 'nahi chal raha', 'connected']
  },
  residence: {
    label: 'Hostel & Mess',
    team: 'facilities',
    teamLabel: 'Facilities & Hostel',
    words: [
      'hostel', 'mess', 'warden', 'laundry', 'lift', 'elevator', 'water cooler', 'paani',
      'cupboard', 'chairs', 'seminar room', 'side gate', 'courier', 'thanda', 'poha', 'upma',
      'leak', 'leakage', 'pipe', 'tap', 'plumbing', 'door', 'furniture', 'gas', 'intruder', 'trapped', 'fas gaya', 'phas gaya', 'unconscious', 'bleeding', 'behosh'
    ]
  },
  accounts: {
    label: 'Accounts',
    team: 'accounts',
    teamLabel: 'Accounts Office',
    words: ['fee', 'fees', 'accounts', 'scholarship', 'instalment', 'bank transfer', 'transport payment', 'fee receipt', 'receipt download']
  },
  student: {
    label: 'Student Office',
    team: 'student',
    teamLabel: 'Student Services',
    words: ['id card', 'student office', 'bus pass', 'bonafide', 'desk 2', 'blue ribbon', 'id card printer', 'society notice', 'drop off the forms']
  },
  lab: {
    label: 'Labs',
    team: 'labs',
    teamLabel: 'Lab Support',
    words: ['lab', 'practical', 'workstation', 'computer', 'mice', 'fire alarm', 'sparking', 'socket', 'c204', 'c207', 'c105', 'c109', 'chemical leak']
  },
  exams: {
    label: 'Exams',
    team: 'exams',
    teamLabel: 'Exam Cell',
    words: ['exam', 'hall ticket', 'timetable', 'roll number', 'exam cell', 'exam room', 'material science', 'seats']
  },
  warden: {
    label: 'Hostel Warden',
    team: 'warden',
    teamLabel: 'Hostel Warden',
    words: [
      'hostel warden', 'warden', 'warden approval', 'warden permission', 'warden office',
      'hostel safety', 'hostel discipline', 'curfew', 'ragging', 'night out',
      'hostel allotment', 'room allotment', 'unauthorized visitor', 'noise complaint', 'mess supervision'
    ]
  },
  other: { label: 'Other', team: 'student', teamLabel: 'Student Services', words: [] }
};

export const TEAMS = {
  network: { label: 'Network Services', contact: 'Network Operations Desk (ext. 2104)', fieldPerson: 'Karan Mehta (Network Engineer)', etaMinutes: 10 },
  facilities: { label: 'Facilities & Hostel', contact: 'Chief Warden & Security Control Room (ext. 3301)', fieldPerson: 'Vikram Singh (Security & Facilities Lead)', etaMinutes: 5 },
  accounts: { label: 'Accounts Office', contact: 'Accounts & Fee Counter (ext. 1140)', fieldPerson: 'Ritu Deshmukh (Accounts Officer)', etaMinutes: 20 },
  student: { label: 'Student Services', contact: 'Student Services Office (ext. 1205)', fieldPerson: 'Anil Parmar (Student Office Desk)', etaMinutes: 20 },
  labs: { label: 'Lab Support', contact: 'Lab Safety & Computing Support (ext. 4108)', fieldPerson: 'Prakash Tiwari (Lab Supervisor)', etaMinutes: 12 },
  exams: { label: 'Exam Cell', contact: 'Controller of Examinations Cell (ext. 1502)', fieldPerson: 'Sunita Verma (Exam Cell Officer)', etaMinutes: 10 },
  plumber: { label: 'Plumber', contact: 'Campus Plumbing Unit (ext. 3312)', fieldPerson: 'Mohan Lal (Campus Plumber)', etaMinutes: 15 },
  electrician: { label: 'Electrician', contact: 'Campus Electrical & Lift Emergency Desk (ext. 3315)', fieldPerson: 'Ramesh Yadav (Senior Electrician & Lift Rescue)', etaMinutes: 5 },
  carpenter: { label: 'Carpenter', contact: 'Campus Carpentry & Locks (ext. 3318)', fieldPerson: 'Harish Vishwakarma (Carpenter)', etaMinutes: 25 },
  mechanic: { label: 'Mechanic', contact: 'Campus Mechanical & Cooler Unit (ext. 3322)', fieldPerson: 'Suresh Nair (Mechanical Technician)', etaMinutes: 15 },
  medical: { label: 'Medical Team', contact: 'Campus Medical Centre (ext. 3305)', fieldPerson: 'Dr. Ananya Rao (Medical Team) & Hostel Warden', etaMinutes: 4 },
  security: { label: 'Security Team', contact: 'Campus Security Control Room (ext. 3301)', fieldPerson: 'Vikram Singh (Security Team) & Hostel Warden', etaMinutes: 3 },
  warden: { label: 'Hostel Warden', contact: 'Hostel Warden Office (Room 101, ext. 3301)', fieldPerson: 'Hostel Warden (Duty Officer)', etaMinutes: 4 }
};

export const SLA_HOURS = { high: 4, medium: 24, low: 72 };

const FIXED_SAFETY_REPLIES = {
  medical: 'MEDICAL EMERGENCY DISPATCHED: Stay with the affected person and keep airways clear. Campus Medical Officer & Chief Warden (ext. 3301) have been notified directly.',
  injury: 'TRAUMA / BLEEDING RESPONSE DISPATCHED: Apply firm clean pressure if bleeding and do not move injured limbs. Campus Medical & Warden (ext. 3301) have been notified directly.',
  fire: 'SAFETY ALERT ACKNOWLEDGED: Evacuate the area immediately and shut off nearby valves/switches if safe. Campus Security & Facilities Control (ext. 3301) have been dispatched directly.',
  electrical: 'ELECTRICAL HAZARD ACKNOWLEDGED: Do not touch the switchboard, socket, or wet cables. Campus Electrician (ext. 3315) has been notified directly to isolate the breaker.',
  lift: 'LIFT RESCUE DISPATCHED: Stay calm inside the cabin. Electrician + Chief Warden (ext. 3315 / ext. 3301) have been notified directly and are en route.',
  poisoning: 'POISONING / FOOD ILLNESS ALERT DISPATCHED: Stop using suspected food or water immediately. Campus Medical Officer & Chief Warden (ext. 3301) have been notified directly.',
  security: 'SECURITY EMERGENCY DISPATCHED: Move to a safe locked room immediately. Campus Security Control & Chief Warden (ext. 3301) have been notified directly.',
  flooding: 'LIFE-RISK FLOODING ALERT: Keep clear of submerged electrical lines or lift shafts. Electrician + Security & Warden (ext. 3315 / ext. 3301) have been dispatched directly.',
  direct_help: 'EMERGENCY HELP DISPATCHED: Campus Security, Medical & Duty Officer have been notified directly — help is en route.',
  exam: 'IMMINENT EXAM ESCALATION: Exam Cell (ext. 1502) has been notified directly to verify your roll number and issue your hall ticket before tomorrow morning.'
};

// Health-to-Warden Emergency Rule (runs BEFORE staff approval; life-threatening -> P0, non-life-threatening -> High)
export const HEALTH_LIFE_THREATENING_REGEX =
  /\b(?:unconscious|not breathing|can't breathe|cannot breathe|breathless|choking|chest pain|heart attack|stroke|seizure|epileptic fit|having a fit|seizure fit|convulsion|paralysis|bleeding heavily|bleeding|blood loss|spurting blood|collapsed|head injury|snake bite|throat swelling|poisoning|food poisoning|mess water illness|asthma attack|asthma|asthama|damma|saans nahi aa rahi|saans ruk rahi|gala ghut raha|saans lene me dikkat|saans lene me takleef|saans phool rahi hai|saans phool raha hai|saans phool rahi|inhaler nahi mil raha|behosh ho gaya|behosh|hosh nahi aa raha|gir gaya aur uth nahi raha|seene me dard|dil me tez dard|haath[- ]pair kaam nahi kar rahe|ek side sunn ho gayi|mirgi ka daura|jhatke aa rahe|bol nahi pa raha|munh tedha ho gaya|khoon beh raha hai|khoon beh raha|khoon ki ulti|sar phat gaya|sar se khoon|haddi bahar aa gayi|jal gaya|accident ho gaya|saanp ne kaat liya|chehra sooj gaya|zeher kha liya|dawai zyada kha li|sab bimar ho rahe|mess ka khana kha ke ulti|mess ka paani.*vomiting|do log ko vomiting)\b/i;

export const HEALTH_GENERAL_REGEX =
  /\b(?:vomiting|vomit|fainted|blood|broken bone|fracture|haath\s*(?:\/|aur)?\s*pair toot gaya|haath toot gaya|pair toot gaya|fever severe|diarrhoea severe|dog bite|kutte ne kaat liya|allergic|allergic reaction|stomach pain severe|dizziness severe|ulti ho rahi hai|ulti ruk nahi rahi|bimar|bukhaar hai|tabiyat kharab hai|pet me dard hai|sir me dard hai|chakkar aa raha hai|dast lag gaye|khansi aa rahi hai|kamzori lag rahi hai)\b/i;

// Complete 8-Group Emergency Keyword List (English + full Hinglish + spelling variants)
export const EMERGENCY_KEYWORD_GROUPS = [
  {
    safetyKey: 'medical',
    label: 'Breathing / Heart / Unconscious emergency',
    regex: /\b(?:unconscious|fainted|collapsed|not breathing|can't breathe|cannot breathe|breathless|choking|chest pain|heart attack|stroke|seizure|epileptic fit|having a fit|seizure fit|convulsion|paralysis|hemiplegia|numb one side|face drooping|slurred speech|blackout|fever severe|diarrhoea severe|stomach pain severe|dizziness severe|asthma attack|asthma|asthama|damma|saans lene me dikkat|saans lene me takleef|saans phool rahi hai|saans phool raha hai|inhaler nahi mil raha|saans nahi aa rahi|saans ruk rahi hai|saans ruk rahi|gala ghut raha hai|gala ghut raha|behosh ho gaya|behosh|hosh nahi aa raha|gir gaya aur uth nahi raha|seene me dard|dil me tez dard|haath[- ]pair kaam nahi kar rahe|ek side sunn ho gayi|mirgi ka daura|jhatke aa rahe hain|jhatke aa rahe|bol nahi pa raha|munh tedha ho gaya)\b/i
  },
  {
    safetyKey: 'injury',
    label: 'Severe bleeding / injury / accident',
    regex: /\b(?:bleeding heavily|bleeding|blood loss|blood|spurting blood|head injury|broken bone|fracture|deep cut|stabbed|burn severe|electrocuted|accident serious|bone out|khoon beh raha hai ruk nahi raha|khoon beh raha hai|khoon beh raha|khoon ki ulti|sar phat gaya|sar se khoon aa raha hai|sar se khoon|haath\s*(?:\/|aur)?\s*pair toot gaya|haath toot gaya|pair toot gaya|toot gaya|haddi bahar aa gayi|jal gaya hai|jal gaya|bike\s*(?:\/|ya)?\s*gaadi se accident ho gaya|bike se accident ho gaya|gaadi se accident ho gaya|accident ho gaya banda pada hai|accident ho gaya)\b/i
  },
  {
    safetyKey: 'electrical',
    label: 'Electrical sparking / short circuit / shock',
    regex: /\b(?:sparking|spark|short circuit|electric shock|current lag gaya haath chipak gaya|current lag gaya|socket se spark aa raha hai|socket se spark|taar se chingaari nikal rahi hai|taar se chingaari|taar se chingari|live wire in water|bijli ke taar paani me(?: hain)?)\b/i
  },
  {
    safetyKey: 'fire',
    label: 'Fire / smoke / gas / chemical / explosion',
    regex: /\b(?:fire alarm|fire|smoke|smoking|burning smell|burnt smell|gas leak ho raha hai|gas leak|gas smell|gas ki smell aa rahi hai|gas ki smell|explosion|blast ho gaya|blast|chemical leak|fumes|aag lag gayi hai|aag lag gayi bahar niklo|aag lag gayi|dhuaan bhar gaya hai|dhuaan bhar gaya|dhuan bhar gaya|jalne ki smell aa rahi hai|jalne ki smell|dhamaka hua|dhamaka)\b/i
  },
  {
    safetyKey: 'lift',
    label: 'Trapped / lift / structural collapse',
    regex: /\b(?:trapped|stuck in lift|elevator stuck|lift band|lift stopped|ceiling fell|wall cracked|floor sinking|locked inside|can't get out|cannot get out|lift me fas gaya hoon|lift me fas gaya|lift me fas|lift me fasa hai|lift me fasa|lift atak gayi hai darwaza nahi khul raha|lift atak gayi hai|lift atak gayi|saans ghut rahi hai|saans ghut rahi|chhat gir gayi|deewar gir gayi|room me band ho gaya bahar nahi nikal pa raha|room me band ho gaya|fas gaya|phas gaya|atak gaya|band ho gaya)\b/i
  },
  {
    safetyKey: 'poisoning',
    label: 'Poisoning / food illness / severe allergy / bite',
    regex: /\b(?:poisoning|food poisoning|mess water illness|vomiting blood|vomiting|vomit|diarrhoea severe|dehydration|snake bite|dog bite|allergic reaction|allergic|swelling face|throat swelling|mess ka khana kha ke ulti ho rahi hai sab bimar ho rahe hain|mess ka khana kha ke ulti|sab bimar ho rahe hain|sab bimar ho rahe|bimar ho rahe|khoon ki ulti ho rahi hai|ulti ho rahi hai|ulti ruk nahi rahi|saanp ne kaat liya|kutte ne kaat liya|khana kha ke saans phool rahi hai chehra sooj gaya|saans phool rahi|chehra sooj gaya|zeher kha liya|dawai zyada kha li)\b/i
  },
  {
    safetyKey: 'security',
    label: 'Security / violence / weapon / bomb threat',
    regex: /\b(?:intruder|armed|weapon|knife|gunshot|attack|assault|threat|harassment serious|stalking|bomb ki dhamki mili hai|bomb ki dhamki|bomb|suspicious package|hostage|breaking in|koi peeche pad gaya hai|koi peeche pad gaya|koi maar raha hai|koi maar raha|hathiyaar leke ghum raha hai|hathiyaar|chaku dikha raha hai|chaku|suspicious bag pada hai|suspicious bag|called security|security has been called|ladai ho gayi|fight ho gayi|maar peet ho rahi hai|bacche lad rahe hain|ladai ho rahi hai|jhagda ho gaya)\b/i
  },
  {
    safetyKey: 'flooding',
    label: 'Flooding life-risk emergency',
    regex: /\b(?:flooding severe|water rising|drowning|water in lift|paani bhar gaya hai|paani bhar gaya|paani ghus gaya bahar nahi nikal pa rahe|paani ghus gaya|bahar nahi nikal pa rahe|ped gir gaya rasta band hai banda daba hai|banda daba hai)\b/i
  },
  {
    safetyKey: 'direct_help',
    label: 'Direct emergency SOS plea',
    regex: /(?:help!|bachao!?|koi bachao!?|call an ambulance!?|ambulance bulao!?|call the police!?|police bulao!?|i need help right now!?|mujhe abhi madad chahiye!?|we need a doctor immediately!?|doctor ko abhi bulao!?|someone is in danger!?|koi khatre me hai!?|evacuate now!?|building khaali karo!?|this is an emergency!?|ye emergency hai!?|\bcall 108\b|\bcall 112\b)/i
  }
];

const STRONG_SIGNAL_BOOST_WORDS = [
  'trapped', 'sparking', 'fire', 'bleeding', 'unconscious', 'gas leak',
  'heart attack', 'bomb', 'intruder', 'vomiting', 'poisoning', 'fas gaya',
  'behosh', 'aag lag gayi', 'saans nahi', 'saans ghut', 'seene me dard',
  'khoon beh raha', 'socket se spark', 'taar se chingaari', 'ulti ho rahi hai',
  'asthma', 'asthama', 'damma', 'saans lene me', 'saans phool', 'ladai ho gayi',
  'fight ho gayi', 'maar peet', 'jhagda ho gaya'
];

const NEGATION_AND_SAFE_TOPIC_FIRST = [
  /\bnot urgent\b/i,
  /\bno emergency\b/i,
  /\bnot an emergency\b/i,
  /\burgent care form\b/gi,
  /\burgent form submit\b/gi,
  /\bexam urgent hai\b/i,
  /\burgent but not emergency\b/i,
  /\bform urgent\b/i,
  /\bno rush\b/i,
  /\bwhenever possible\b/i,
  /\bjab ho sake\b/i,
  /\bcan maintenance look tomorrow\b/i,
  /\bi have everything i need for tonight\b/i
];

const HIGH_URGENCY_RULES = [
  { regex: /\bexam\s+(?:tomorrow|kal)\b/i, safetyKey: 'exam', label: 'Imminent exam tomorrow' },
  { regex: /\bhall ticket\b.*\bmissing\b|\bmissing\b.*\bhall ticket\b/i, safetyKey: 'exam', label: 'Missing hall ticket' },
  { regex: /\b3 din se\b|\bsince \d+ days\b/i, safetyKey: 'exam', label: 'Multi-day service outage' },
  { regex: /\bright now\b|\bcheck now\b|\bimmediately\b/i, safetyKey: 'direct_help', label: 'Immediate action requested' }
];

const MEDIUM_RULES = [
  { regex: /\bis down\b|\bnahi chal raha\b|\bstopped\b|\bband hai\b/i, label: 'Active outage / stopped service' },
  { regex: /\bran out\b|\bruk gaya\b|\bneeds a blue ribbon\b/i, label: 'Equipment supply / printer blocked' },
  { regex: /\bleakage\b|\bleaking\b|\bpipe burst\b|\btap broken\b|\boverflow/i, label: 'Plumbing leakage / water fault' },
  { regex: /\bmissing\b|\bgayab\b|\btypo\b|\bgalat\b|\bdo baar\b|\bmismatch|\bconfirm\b|\bseats\b/i, label: 'Record / schedule discrepancy' },
  { regex: /\bwon't let me join\b|\bcan't open\b|\bdoesn't open\b|\bexpired?\b|\bnot cooling|\bthanda nahi/i, label: 'Degraded access or equipment fault' }
];

const SPECIALIST_TEAM_RULES = [
  {
    team: 'electrician',
    regex: /\blift\b|\belevator\b|\blift me fas|\blift me fasa|\blift atak gayi|\bfas gaya\b|\bphas gaya\b|\batak gaya\b/i,
    departmentLabel: 'Electrician + Warden',
    fieldPerson: 'Ramesh Yadav (Senior Electrician & Lift Rescue)',
    etaMinutes: 5,
    notifyWardenDirect: true,
    reason: 'Lift entrapment / trapped emergency routed directly to Electrician + Warden'
  },
  {
    team: 'medical',
    regex: /\b(?:vomiting|vomit|food poison|mess water illness|unconscious|fainted|collapsed|not breathing|can't breathe|cannot breathe|choking|chest pain|heart attack|stroke|seizure|bleeding|blood loss|blood|head injury|broken bone|fracture|haath\s*(?:\/|aur)?\s*pair toot gaya|fever severe|diarrhoea severe|poisoning|snake bite|dog bite|allergic|throat swelling|stomach pain severe|dizziness severe|sick|bimar|ulti ho rahi hai|ulti|saans nahi|saans ruk|gala ghut|behosh|hosh nahi|khoon|seene me dard|dil me tez dard|mirgi|jhatke|sar phat|zeher|asthma attack|asthma|asthama|damma|saans lene me|saans phool|inhaler|bukhaar hai|tabiyat kharab hai|pet me dard hai|sir me dard hai|chakkar aa raha hai|dast lag gaye|khansi aa rahi hai|kamzori lag rahi hai)\b/i,
    departmentLabel: 'Medical + Warden',
    fieldPerson: 'Dr. Ananya Rao (Medical Team) & Hostel Warden',
    etaMinutes: 4,
    notifyWardenDirect: true,
    reason: 'Health / medical emergency routed directly to Medical + Warden (no approval wait)'
  },
  {
    team: 'security',
    regex: /\bintruder\b|\barmed\b|\bweapon\b|\bknife\b|\bgunshot\b|\battack\b|\bassault\b|\bbomb\b|\bsuspicious package\b|\bsuspicious bag\b|\bhostage\b|\bbreaking in\b|\bkoi maar raha\b|\bpeeche pad gaya\b|\bchaku\b|\bhathiyaar\b|\bladai ho gayi\b|\bfight ho gayi\b|\bmaar peet ho rahi hai\b|\bbacche lad rahe hain\b|\bladai ho rahi hai\b|\bjhagda ho gaya\b/i,
    departmentLabel: 'Security + Warden',
    fieldPerson: 'Vikram Singh (Security Team) & Hostel Warden',
    etaMinutes: 3,
    notifyWardenDirect: true,
    reason: 'Security / violence / fight / bomb threat routed directly to Security + Warden'
  },
  {
    team: 'electrician',
    regex: /\bsparking\b|\bspark\b|\bsocket\b|\bshort circuit\b|\belectric shock\b|\bcurrent lag gaya\b|\bpower cut\b|\bpower failure\b|\bvoltage\b|\bflickering\b|\bbreaker\b|\bmcb\b|\blive wire\b|\bbijli ke taar\b|\btaar se chingaari\b|\btaar se chingari\b/i,
    departmentLabel: 'Electrician + Warden',
    fieldPerson: 'Ramesh Yadav (Senior Electrician & Lift Rescue)',
    etaMinutes: 5,
    notifyWardenDirect: true,
    reason: 'Electrical / sparking / live wire fault routed directly to Electrician + Warden'
  },
  {
    team: 'facilities',
    regex: /\bfire alarm\b|\bfire\b|\bburnt\b|\bburning smell\b|\bsmoke\b|\bsmoking\b|\bgas leak\b|\bgas smell\b|\bgas ki smell\b|\bexplosion\b|\bblast\b|\bchemical leak\b|\bfumes\b|\baag lag gayi\b|\bdhuaan\b|\bjalne ki smell\b/i,
    departmentLabel: 'Security + Facilities',
    fieldPerson: 'Vikram Singh (Campus Security) & Facilities Lead',
    etaMinutes: 4,
    reason: 'Fire / smoke / gas leak routed directly to Security + Facilities'
  },
  {
    team: 'plumber',
    regex: /\bleak\b|\bleakage\b|\bleaking\b|\bpipe\b|\btap\b|\bplumbing\b|\bdrain\b|\boverflow\b|\bwashroom water\b/i,
    departmentLabel: 'Plumber',
    fieldPerson: 'Mohan Lal (Campus Plumber)',
    etaMinutes: 15,
    reason: 'Water leakage / plumbing fault routed to Plumber'
  },
  {
    team: 'mechanic',
    regex: /\bwater cooler\b|\bthanda nahi\b|\bcompressor\b|\bmotor\b|\bmachine\b/i,
    departmentLabel: 'Mechanic',
    fieldPerson: 'Suresh Nair (Mechanical Technician)',
    etaMinutes: 15,
    reason: 'Mechanical / cooler fault routed to Mechanic'
  },
  {
    team: 'carpenter',
    regex: /\bcupboard\b|\bchair\b|\bchairs\b|\bfurniture\b|\bdoor lock\b|\block\b|\bhinge\b|\btable\b|\bbench\b|\bcupboard key\b/i,
    departmentLabel: 'Carpenter / Mechanic',
    fieldPerson: 'Harish Vishwakarma (Carpenter)',
    etaMinutes: 25,
    reason: 'Furniture / lock / cupboard fault routed to Carpenter'
  }
];

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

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
  if (lower.includes('neelkanth')) {
    zone = 'Neelkanth Hostel';
    building = 'Neelkanth Hostel';
  } else if (lower.includes('hostel') || lower.includes('lift') || lower.includes('laundry') || lower.includes('water cooler')) {
    zone = 'Neelkanth Hostel';
    building = 'Hostel Block';
  } else if (lower.includes('mess') || lower.includes('canteen')) {
    zone = 'Mess & Canteen';
    building = lower.includes('mess') ? 'Campus Mess' : 'Common Room by Canteen';
  } else if (/\bc\d{3}\b/i.test(combined) || lower.includes('lab')) {
    zone = 'Labs Block C';
    building = 'Labs Block C';
  } else if (/\b[ab]\d{3}\b/i.test(combined) || lower.includes('exam') || lower.includes('seminar room')) {
    zone = 'Academic Blocks A/B';
    building = 'Academic Block';
  } else if (lower.includes('student office') || lower.includes('bus pass') || lower.includes('id card') || lower.includes('society')) {
    zone = 'Student Office';
    building = 'Student Office';
  } else if (lower.includes('fee') || lower.includes('accounts') || lower.includes('scholarship') || lower.includes('bank transfer')) {
    zone = 'Accounts';
    building = 'Accounts Office';
  } else if (lower.includes('wifi') || lower.includes('wi-fi')) {
    zone = roomOrAsset ? 'Neelkanth Hostel' : 'Academic Blocks A/B';
    building = roomOrAsset ? 'Hostel / Wing' : 'Campus Wi-Fi Zone';
  }

  const timingPatterns = [
    /\btomorrow at \d{1,2}(?::\d{2})?\b/i,
    /\bexam\s+(?:tomorrow|kal)\b/i,
    /\bsince (?:around )?\d{1,2}:\d{2}\b/i,
    /\bstarted at \d{1,2}:\d{2}\b/i,
    /\bat \d{1,2}:\d{2}\b/i,
    /\b\d{1,2}:\d{2}\s*(?:se|wala)\b/i,
    /\b\d+\s+din\s+se\b/i,
    /\b(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)(?:\s+(?:morning|afternoon|evening))?\b/i,
    /\bnext week\b/i,
    /\b1 to 2 break\b/i,
    /\bright now\b|\babhi\b/i
  ];

  const timings = [];
  for (const pattern of timingPatterns) {
    const match = combined.match(pattern);
    if (match && !timings.includes(match[0])) timings.push(match[0]);
  }

  const locationParts = [explicitLocation?.trim(), building, roomOrAsset].filter(Boolean);
  const uniqueLocation = [...new Set(locationParts)].join(' · ') || 'Campus Desk (confirm exact room with reporter)';
  const roomKey = roomOrAsset
    ? `${building || zone}-${roomOrAsset}`.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
    : '';

  return {
    zone,
    building,
    roomOrAsset,
    roomKey,
    locationLabel: uniqueLocation,
    timingLabel: timings.join(', ') || 'Standard shift SLA window'
  };
}

export function classifyCategory(text, subject = '', isHealthEmergency = false) {
  const normalized = `${subject} ${text}`.trim().toLowerCase();
  if (isHealthEmergency) {
    return {
      category: 'residence',
      score: 4,
      matchedTokens: ['health emergency (Hostel & Mess / Medical)']
    };
  }
  const scores = {};
  const evidence = [];

  for (const [key, config] of Object.entries(categories)) {
    if (key === 'other') continue;
    let score = 0;
    for (const word of config.words) {
      const regex = new RegExp(`\\b${escapeRegex(word)}\\b`, 'i');
      if (regex.test(normalized)) {
        score += word.includes(' ') ? 2 : 1;
        evidence.push({ category: key, token: word });
      }
    }
    scores[key] = score;
  }

  if (scores.network > 0 && /\b(wifi|wi-fi)\b/i.test(normalized) && /\b(band hai|is down|nahi chal raha)\b/i.test(normalized)) {
    scores.network += 2;
  }

  let bestCategory = 'other';
  let bestScore = 0;
  for (const [key, score] of Object.entries(scores)) {
    if (score > bestScore) {
      bestCategory = key;
      bestScore = score;
    }
  }

  return {
    category: bestCategory,
    score: bestScore,
    matchedTokens: evidence.filter((e) => e.category === bestCategory).map((e) => e.token)
  };
}

export function selectSpecialistTeam(category, text, subject = '') {
  const combined = `${subject} ${text}`.trim();
  for (const rule of SPECIALIST_TEAM_RULES) {
    if (rule.regex.test(combined)) {
      return {
        team: rule.team,
        teamLabel: TEAMS[rule.team].label,
        departmentLabel: rule.departmentLabel,
        fieldPerson: rule.fieldPerson,
        etaMinutes: rule.etaMinutes,
        notifyWardenDirect: Boolean(rule.notifyWardenDirect),
        contact: TEAMS[rule.team].contact,
        specialistReason: rule.reason
      };
    }
  }
  const catInfo = categories[category] || categories.other;
  const teamMeta = TEAMS[catInfo.team] || TEAMS.student;
  return {
    team: catInfo.team,
    teamLabel: catInfo.teamLabel,
    departmentLabel: catInfo.teamLabel,
    fieldPerson: teamMeta.fieldPerson,
    etaMinutes: teamMeta.etaMinutes,
    notifyWardenDirect: catInfo.team === 'warden',
    contact: teamMeta.contact,
    specialistReason: ''
  };
}

export function classifyPriority(text, subject = '') {
  const fullText = `${subject} ${text}`.trim();
  const lower = fullText.toLowerCase();
  const evidence = [];

  // Factor 1: Negation / safe-topic guard FIRST (before broad urgent keywords)
  const hasExplicitNegationOrSafePhrase = NEGATION_AND_SAFE_TOPIC_FIRST.some((rx) => rx.test(lower));
  if (hasExplicitNegationOrSafePhrase) {
    evidence.push('Factor 1 Negation / safe-topic guard matched (suppressed urgent escalation)');
    return { priority: 'low', isP0: false, isHealthEmergency: false, safetyKey: '', safetyModeLocked: false, matchedEmergencyTokens: [], evidence };
  }

  // Health-to-Warden Emergency Rule (Task 2): runs BEFORE staff approval and overrides confidence
  const isLifeThreatHealth = HEALTH_LIFE_THREATENING_REGEX.test(lower);
  const isGeneralHealth = !isLifeThreatHealth && HEALTH_GENERAL_REGEX.test(lower);
  const isHealthEmergency = isLifeThreatHealth || isGeneralHealth;

  // Factor 2: Plain-code Emergency / Safety Keywords check BEFORE any LLM
  const matchedEmergencyTokens = [];
  let matchedSafetyKey = '';
  for (const grp of EMERGENCY_KEYWORD_GROUPS) {
    const m = lower.match(grp.regex);
    if (m) {
      matchedEmergencyTokens.push(m[0]);
      if (!matchedSafetyKey) matchedSafetyKey = grp.safetyKey;
      evidence.push(`${grp.label} ("${m[0]}")`);
    }
  }

  if (isHealthEmergency) {
    const healthMatch = lower.match(HEALTH_LIFE_THREATENING_REGEX) || lower.match(HEALTH_GENERAL_REGEX);
    if (healthMatch && !matchedEmergencyTokens.includes(healthMatch[0])) {
      matchedEmergencyTokens.push(healthMatch[0]);
      evidence.push(`Health-to-Warden emergency rule ("${healthMatch[0]}")`);
    }
    return {
      priority: 'high',
      isP0: isLifeThreatHealth,
      isHealthEmergency: true,
      safetyKey: matchedSafetyKey || 'medical',
      safetyModeLocked: true,
      matchedEmergencyTokens,
      evidence
    };
  }

  if (matchedEmergencyTokens.length > 0) {
    return {
      priority: 'high',
      isP0: true,
      isHealthEmergency: false,
      safetyKey: matchedSafetyKey,
      safetyModeLocked: true,
      matchedEmergencyTokens,
      evidence
    };
  }

  // Factor 10: Time sensitivity (exam tomorrow, right now)
  for (const rule of HIGH_URGENCY_RULES) {
    if (rule.regex.test(lower)) {
      evidence.push(rule.label);
      const isExamEmergency = /exam\s+(?:tomorrow|kal)|hall ticket/i.test(lower);
      return {
        priority: 'high',
        isP0: isExamEmergency,
        safetyKey: rule.safetyKey,
        safetyModeLocked: isExamEmergency,
        matchedEmergencyTokens: [],
        evidence
      };
    }
  }

  if (/\burgent\b/i.test(lower)) {
    evidence.push('Explicit "urgent" keyword without negation');
    return { priority: 'high', isP0: false, safetyKey: '', safetyModeLocked: false, matchedEmergencyTokens: [], evidence };
  }

  const hasWorkaround = /\bused the spare\b/i.test(lower);
  for (const rule of MEDIUM_RULES) {
    if (hasWorkaround && rule.label === 'Record / schedule discrepancy') continue;
    if (rule.regex.test(lower)) {
      evidence.push(rule.label);
      return { priority: 'medium', isP0: false, safetyKey: '', safetyModeLocked: false, matchedEmergencyTokens: [], evidence };
    }
  }

  evidence.push('Informational / routine service request');
  return { priority: 'low', isP0: false, safetyKey: '', safetyModeLocked: false, matchedEmergencyTokens: [], evidence };
}

export function matchKnowledgeBase(text, subject = '') {
  const combined = `${subject} ${text}`.trim();
  for (const article of KNOWLEDGE_BASE) {
    if (article.regex.test(combined)) return article;
  }
  return null;
}

export function buildStructuredHandoff({ category, team, priority, isP0, entities, text, sender }) {
  const lower = String(text || '').toLowerCase();
  let action = 'Inspect reported issue and resolve per standard checklist';

  if (/\bgas leak\b|\bgas smell\b|\bgas ki smell\b/i.test(lower)) {
    action = 'Evacuate floor, shut off main gas valve, ventilate rooms, and prohibit open flames/switches';
  } else if (/\bintruder\b|\barmed\b|\bweapon\b|\bknife\b|\bgunshot\b|\bbomb\b|\bhostage\b|\bkoi maar raha\b|\bpeeche pad gaya\b|\bladai ho gayi\b|\bfight ho gayi\b|\bmaar peet|\bbacche lad rahe|\bladai ho rahi|\bjhagda ho gaya\b/i.test(lower)) {
    action = 'Dispatch Campus Security & Hostel Warden immediately, secure perimeter, and verify student safety';
  } else if (/\bfire alarm\b|\bfire\b|\bburnt\b|\bsmoke\b|\baag lag gayi\b/i.test(lower) && !/\bsparking\b|\bsocket\b/i.test(lower)) {
    action = 'Evacuate lab perimeter, coordinate Security + Facilities sweep, isolate power, and inspect fire sensor';
  } else if (/\blift\b|\btrapped\b|\bfas gaya\b|\bphas gaya\b|\batak gaya\b/i.test(lower)) {
    action = 'Dispatch Electrician + Chief Warden immediately for lift power/interlock rescue and passenger safety';
  } else if (team === 'electrician' || /\bsparking\b|\bsocket\b|\bshort circuit\b|\bcurrent lag gaya\b/i.test(lower)) {
    action = 'Cut branch breaker immediately, inspect damaged socket/wiring, clear students until certified safe';
  } else if (/\bunconscious\b|\bbleeding\b|\bchest pain\b|\bheart attack\b|\bseizure\b|\bbehosh\b|\bkhoon\b|\bvomiting\b|\bmess ka paani\b|\bpoisoning\b|\basthma|\basthama\b|\bdamma\b|\bsaans lene me|\bsaans phool|\binhaler|\bbukhaar\b|\btabiyat kharab|\bpet me dard|\bsir me dard|\bchakkar|\bdast lag|\bkhansi|\bkamzori/i.test(lower)) {
    action = 'Dispatch Medical Officer & Chief Warden with first-aid/ambulance kit immediately and treat affected student(s)';
  } else if (team === 'plumber' || /\bleak/i.test(lower)) {
    action = 'Shut off local isolation valve, repair leaking pipe/tap joint, and test pressure';
  } else if (team === 'mechanic') {
    action = 'Service mechanical unit / water cooler compressor and verify normal operating temperature';
  } else if (team === 'carpenter') {
    action = 'Inspect furniture/cupboard lock or hinge and repair or replace hardware';
  } else if (/\bhall ticket\b/i.test(lower)) {
    action = 'Verify fee receipt & roll number in Exam Cell portal and issue hall ticket immediately';
  } else if (category === 'network' && /\b(wifi|wi-fi|band hai|is down|nahi chal raha)\b/i.test(lower)) {
    action = 'Check floor switch/AP uplink, reset DHCP/gateway lease, and verify internet connectivity';
  } else if (category === 'student' && /\bribbon\b|\bprinter\b/i.test(lower)) {
    action = 'Replace blue ribbon on Desk 2 ID printer and route urgent prints to Desk 1 meanwhile';
  } else if (category === 'accounts') {
    action = 'Verify payment/scholarship record in Accounts ledger and issue corrected receipt';
  } else if (category === 'exams') {
    action = 'Cross-check exam timetable/seating roster and publish confirmed room assignment';
  } else if (category === 'lab') {
    action = 'Verify lab access roster/workstation hardware ahead of scheduled practical';
  }

  const slaHours = SLA_HOURS[priority] || 24;
  const deadlineText = isP0
    ? `IMMEDIATE P0 (ack <= 5 min, SLA ${slaHours}h)`
    : `Within ${slaHours}h SLA (${priority.toUpperCase()})`;

  const teamInfo = TEAMS[team] || TEAMS.student;
  return [
    `What to do: ${action}.`,
    `Location: ${entities.locationLabel}.`,
    `By when: ${deadlineText} | Reported timing: ${entities.timingLabel}.`,
    `Who to contact: Reporter ${sender || 'Student'} via ${teamInfo.contact}.`
  ].join(' ');
}

export function buildSuggestedReply({ category, teamLabel, fieldPerson, etaMinutes, isP0, safetyKey, entities, text }) {
  if (isP0 && safetyKey && FIXED_SAFETY_REPLIES[safetyKey]) {
    return `${FIXED_SAFETY_REPLIES[safetyKey]} Help is on the way — ${teamLabel}, ${fieldPerson}, ETA ~${etaMinutes} mins (${entities.locationLabel}).`;
  }
  const lower = String(text || '').toLowerCase();
  if (/\bdesk 2\b.*\bprinter\b|\bribbon\b/i.test(lower)) {
    return 'Your ID card printer request at Student Office Desk 2 has been routed to Student Services. Desk 1 remains operational if you need immediate printing.';
  }
  if (category === 'network') {
    return `Logged for ${teamLabel} (${entities.locationLabel}). ${fieldPerson} is checking the access point/login configuration.`;
  }
  return `Your request has been reviewed and routed to ${teamLabel} for ${entities.locationLabel}. You will confirm once the fix is complete.`;
}

export async function suggestTriage({
  subject = '',
  text = '',
  location = '',
  sender = 'Student',
  geminiApiKey = '',
  simulateOffline = false
}) {
  const tStart = performance.now();

  // Factor 6: Ingestion + full location/timing extraction
  const cleanText = String(text || '').trim();
  const fullCombined = `${subject} ${cleanText}`.trim();
  const wordCount = cleanText.split(/\s+/).filter(Boolean).length;

  // Factor 4: Short-body penalty
  const shortBodyPenalty = cleanText.length < 25 || wordCount < 5 ? 0.18 : 0;
  const entities = extractEntities(cleanText, location);

  // Factors 1, 2, 10: Negation guard -> Health-to-Warden & Emergency keywords -> Time sensitivity
  const prioResult = classifyPriority(cleanText, subject);
  const catResult = classifyCategory(cleanText, subject, prioResult.isHealthEmergency);

  // Factor 3: Keyword count base confidence (3+ high 0.78, 2 medium 0.65, 1 low 0.54, 0 fallback 0.42)
  const totalKeywordHits = catResult.matchedTokens.length + prioResult.matchedEmergencyTokens.length;
  const baseConfidence = totalKeywordHits >= 3 ? 0.78 : totalKeywordHits === 2 ? 0.65 : totalKeywordHits === 1 ? 0.54 : 0.42;

  // Factor 5: Signal boost for strong emergency words
  const hasSignalBoost = STRONG_SIGNAL_BOOST_WORDS.some((w) => fullCombined.toLowerCase().includes(w));
  const signalBoost = hasSignalBoost ? 0.22 : catResult.score >= 2 ? 0.14 : 0;

  // Factor 9: Confidence = clamp(Base + Boost - Penalty, 0.0, 1.0)
  let confidence = Number(Math.max(0.0, Math.min(1.0, baseConfidence + signalBoost - shortBodyPenalty)).toFixed(2));
  if (prioResult.safetyModeLocked || prioResult.isHealthEmergency) {
    confidence = Math.max(confidence, 0.92);
  }
  const confidencePct = Math.round(confidence * 100);

  let source = 'rule-engine';
  let category = catResult.category;
  const priority = prioResult.priority;
  const isP0 = prioResult.isP0;

  // Gemini backup only when confidence < 0.60, NOT safety-locked, and online
  if (!simulateOffline && geminiApiKey && confidence < 0.6 && !prioResult.safetyModeLocked) {
    try {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(geminiApiKey)}`;
      const prompt = `Classify this campus helpdesk report into JSON {"category":"network|residence|accounts|student|lab|exams|other","reason":"short English reason"}:\nSubject: ${subject}\nLocation: ${location}\nText: ${cleanText}`;
      const resp = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] })
      });
      if (resp.ok) {
        const json = await resp.json();
        const rawText = json?.candidates?.[0]?.content?.parts?.[0]?.text || '';
        const jsonMatch = rawText.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          const parsed = JSON.parse(jsonMatch[0]);
          if (categories[parsed.category]) category = parsed.category;
          source = 'gemini-backup';
        }
      }
    } catch {
      // Fallback silently to rule engine
    }
  }

  const finalCatInfo = categories[category] || categories.other;
  const teamPick = selectSpecialistTeam(category, cleanText, subject);
  const kbSuggestion = matchKnowledgeBase(cleanText, subject);

  // Factor 8 & 9: Strict Routing Cascade
  let routeMode = 'staff_approval';
  if (isP0 || priority === 'high') {
    routeMode = 'direct_escalation';
  } else if (confidence < 0.6) {
    routeMode = 'manual_review';
  } else if (confidence >= 0.85 && kbSuggestion) {
    routeMode = 'kb_auto_suggest';
  }

  const directNotify = routeMode === 'direct_escalation';
  const notifyWardenDirect = Boolean(
    teamPick.notifyWardenDirect || prioResult.isHealthEmergency || teamPick.team === 'warden'
  );
  const dualNotify = directNotify;
  const handoff = buildStructuredHandoff({
    category,
    team: teamPick.team,
    priority,
    isP0,
    entities,
    text: cleanText,
    sender
  });

  const directoryRef = CAMPUS_DIRECTORY[teamPick.team] || CAMPUS_DIRECTORY.student;
  const reasonParts = [
    ...prioResult.evidence,
    teamPick.specialistReason ||
      (catResult.matchedTokens.length > 0
        ? `Matched ${finalCatInfo.label} tokens: ${catResult.matchedTokens.slice(0, 4).join(', ')}`
        : 'Low keyword confidence — flagged for manual staff review')
  ];

  const clusterKey = entities.roomKey ? `${category}::${entities.roomKey}` : '';
  const latencyMs = Number((performance.now() - tStart).toFixed(3));

  return {
    category,
    categoryLabel: finalCatInfo.label,
    priority,
    isP0,
    isHealthEmergency: Boolean(prioResult.isHealthEmergency),
    directNotify,
    dualNotify,
    notifyWardenDirect,
    routeMode,
    safetyModeLocked: prioResult.safetyModeLocked,
    team: teamPick.team,
    teamLabel: teamPick.teamLabel,
    departmentLabel: teamPick.departmentLabel,
    fieldPerson: teamPick.fieldPerson,
    etaMinutes: teamPick.etaMinutes,
    confidence,
    confidencePct,
    latencyMs,
    source,
    reason: reasonParts.join(' · '),
    kbSuggestion,
    pipelineStages: [
      '1. Ingestion',
      '2. Classification (Negation & Safety-First)',
      `3. Confidence (${confidencePct}% = base ${baseConfidence} + boost ${signalBoost} - penalty ${shortBodyPenalty})`,
      `4. Routing Cascade (${routeMode})`,
      `5. KB Auto-Check (${kbSuggestion ? kbSuggestion.id : 'No FAQ match'})`,
      '6. Audit Logging'
    ],
    evidence: {
      intent: `${finalCatInfo.label} / ${priority.toUpperCase()}`,
      matchedTokens: [...new Set([...catResult.matchedTokens, ...prioResult.matchedEmergencyTokens])],
      priorityTriggers: prioResult.evidence,
      extractedRoom: entities.roomOrAsset || 'Missing — confirm with reporter',
      extractedTiming: entities.timingLabel,
      zone: entities.zone,
      citedOffice: `${directoryRef.office} (${directoryRef.ext})`,
      citedSourceUrl: directoryRef.sourceUrl,
      lastVerified: directoryRef.lastVerified,
      shortBodyPenaltyApplied: shortBodyPenalty > 0,
      signalBoostApplied: hasSignalBoost
    },
    entities,
    clusterKey,
    handoff,
    reply: buildSuggestedReply({
      category,
      teamLabel: teamPick.departmentLabel,
      fieldPerson: teamPick.fieldPerson,
      etaMinutes: teamPick.etaMinutes,
      isP0,
      safetyKey: prioResult.safetyKey,
      entities,
      text: cleanText
    })
  };
}
