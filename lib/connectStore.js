import { formatDayList, parseAvailabilityText, scorePair } from "@/lib/connectMatch";

export const CONNECT_STORAGE_KEY = "lst-connect-program-demo-v2";

const OPEN_MATCH = new Set(["pending_confirmation", "active", "on_hold"]);

function person(fields) {
  return {
    staffNotes: "",
    schedulingNotes: "",
    source: "sample",
    neonResponseId: "",
    submittedAt: "2026-11-12T15:00:00.000Z",
    ...fields,
  };
}

function reader(fields) {
  return person({
    applicantType: "reader",
    preferredLanguage: "English",
    availability: [],
    fullName: [fields.firstName, fields.lastName].filter(Boolean).join(" "),
    ...fields,
  });
}

export function createSeedState(now = new Date()) {
  const applicants = [
    person({
      id: "worker-ana",
      applicantType: "worker",
      fullName: "Ana Souza",
      email: "ana.souza@example.com",
      country: "Brazil",
      city: "São Paulo",
      timeZone: "America/Sao_Paulo",
      preferredLanguage: "English",
      meetingFrequency: "Weekly",
      durationMinutes: 60,
      status: "awaiting_match",
      availability: [{ day: 2, start: "19:00", end: "21:00" }],
      schedulingNotes: "Evenings after work.",
    }),
    person({
      id: "worker-luca",
      applicantType: "worker",
      fullName: "Luca Bianchi",
      email: "luca.bianchi@example.com",
      country: "Italy",
      city: "Rome",
      timeZone: "Europe/Rome",
      preferredLanguage: "English",
      meetingFrequency: "Weekly",
      durationMinutes: 45,
      status: "awaiting_match",
      availability: [{ day: 3, start: "18:00", end: "20:00" }],
    }),
    person({
      id: "worker-mei",
      applicantType: "worker",
      fullName: "Mei Lin",
      email: "mei.lin@example.com",
      country: "Taiwan",
      city: "Taipei",
      timeZone: "Asia/Taipei",
      preferredLanguage: "English",
      meetingFrequency: "Weekly",
      durationMinutes: 60,
      status: "awaiting_match",
      availability: [{ day: 0, start: "09:00", end: "12:00" }],
      schedulingNotes: "Sunday morning in Taipei.",
    }),
    person({
      id: "worker-diego",
      applicantType: "worker",
      fullName: "Diego Morales",
      email: "diego.morales@example.com",
      country: "Mexico",
      city: "Mexico City",
      timeZone: "America/Mexico_City",
      preferredLanguage: "Spanish",
      meetingFrequency: "Weekly",
      durationMinutes: 45,
      status: "awaiting_match",
      availability: [{ day: 1, start: "20:00", end: "21:30" }],
    }),
    person({
      id: "worker-sofia",
      applicantType: "worker",
      fullName: "Sofia Costa",
      email: "sofia.costa@example.com",
      country: "Portugal",
      city: "Lisbon",
      timeZone: "Europe/Lisbon",
      preferredLanguage: "English",
      meetingFrequency: "Weekly",
      durationMinutes: 60,
      status: "matched",
      availability: [{ day: 2, start: "16:00", end: "17:00" }],
    }),
    reader({
      id: "reader-priya",
      firstName: "Priya",
      lastName: "Shah",
      gender: "Female",
      email: "priya.shah@example.com",
      alternateContact: "WhatsApp +1 212 555 0148",
      nationality: "Indian",
      country: "United States",
      city: "New York",
      lstExperience: "I read about LST Connect through a friend at church.",
      availableDays: [1, 2, 3, 4],
      englishSample: "I want to practice conversation with someone learning English. I can meet on weekdays after work. I enjoy talking about everyday life.",
      status: "awaiting_match",
    }),
    reader({
      id: "reader-elena",
      firstName: "Elena",
      lastName: "Ruiz",
      gender: "Female",
      email: "elena.ruiz@example.com",
      alternateContact: "Facebook Messenger @ElenaRuiz",
      nationality: "Mexican",
      country: "United States",
      city: "Los Angeles",
      lstExperience: "No prior LST experience.",
      availableDays: [2, 5],
      englishSample: "I would like to help someone practice English. I am free on Tuesday and Friday evenings. I am patient and happy to talk slowly.",
      status: "awaiting_match",
    }),
    reader({
      id: "reader-james",
      firstName: "James",
      lastName: "Okonkwo",
      gender: "Male",
      email: "james.okonkwo@example.com",
      alternateContact: "WhatsApp +44 7700 900123",
      nationality: "Nigerian",
      country: "United Kingdom",
      city: "London",
      lstExperience: "I volunteered with LST at a campus event last year.",
      availableDays: [3, 4],
      englishSample: "I want to have a weekly conversation with an international friend. Wednesday and Thursday work best for me. I like hearing stories about home.",
      status: "awaiting_match",
    }),
    reader({
      id: "reader-samuel",
      firstName: "Samuel",
      lastName: "Park",
      gender: "Male",
      email: "samuel.park@example.com",
      alternateContact: "KakaoTalk samuel.park",
      nationality: "Korean",
      country: "United States",
      city: "Los Angeles",
      lstExperience: "None yet.",
      availableDays: [0, 6],
      englishSample: "I can meet on the weekend. I want to practice friendly conversation, not grammar lessons. I am glad to talk about school and family.",
      status: "awaiting_match",
    }),
    reader({
      id: "reader-carmen",
      firstName: "Carmen",
      lastName: "Alvarez",
      gender: "Female",
      email: "carmen.alvarez@example.com",
      alternateContact: "WhatsApp +1 312 555 0199",
      nationality: "Mexican",
      country: "United States",
      city: "Chicago",
      lstExperience: "I have hosted LST readers at my church.",
      availableDays: [1, 2],
      englishSample: "I want to encourage someone who is learning English. Monday and Tuesday are my best days. I can talk about work, food, and faith.",
      status: "awaiting_match",
    }),
    reader({
      id: "reader-daniel",
      firstName: "Daniel",
      lastName: "Lee",
      gender: "Male",
      email: "daniel.lee@example.com",
      alternateContact: "iMessage 617-555-0104",
      nationality: "American",
      country: "United States",
      city: "Boston",
      lstExperience: "This is my second year as an LST Connect reader.",
      availableDays: [2],
      englishSample: "I already meet one reader and can add another on Tuesday. I like a simple weekly conversation. I will email to find a time that works.",
      status: "matched",
    }),
  ];

  const sofia = applicants.find((item) => item.id === "worker-sofia");
  const daniel = applicants.find((item) => item.id === "reader-daniel");
  const scored = scorePair(sofia, daniel, now);
  const window = scored.windows[0];
  const sharedLabel = formatDayList(scored.sharedDays);

  return {
    applicants,
    decisions: [{ workerId: sofia.id, readerId: daniel.id, status: "confirmed" }],
    matches: [
      {
        id: "match-sofia-daniel",
        workerId: sofia.id,
        readerId: daniel.id,
        status: "active",
        workerLocalLabel: window?.workerLabel || sharedLabel || "Tuesday",
        readerLocalLabel: window?.readerLabel || sharedLabel || "Tuesday",
        meetingFrequency: "Weekly",
        durationMinutes: 60,
        approvedBy: "Demo staff",
        approvedAt: "2026-11-20T18:30:00.000Z",
      },
    ],
    events: [
      {
        id: "event-sofia-confirmed",
        matchId: "match-sofia-daniel",
        action: "Confirmed match",
        note: "Staff approved the Tuesday overlap.",
        actorName: "Demo staff",
        at: "2026-11-20T18:30:00.000Z",
      },
    ],
    inbox: [
      {
        id: "email-camila",
        receivedAt: "2026-11-28T14:05:00.000Z",
        subject: "New survey response: Connect International Worker",
        body: [
          "Survey: Connect International Worker",
          "Response ID: 88421",
          "Full name: Camila Ferreira",
          "Email: camila.ferreira@example.com",
          "Country: Brazil",
          "City: Recife",
          "Time zone: America/Recife",
          "Preferred language: Portuguese",
          "Availability: Thursday 6:00 PM-8:00 PM",
          "Preferred meeting frequency: Weekly",
          "Preferred conversation duration: 45 minutes",
          "Additional scheduling preferences: Prefers a video call.",
        ].join("\n"),
      },
      {
        id: "email-grace",
        receivedAt: "2026-11-29T16:40:00.000Z",
        subject: "New survey response: Connect Reader",
        body: [
          "Survey: Connect Reader",
          "Response ID: 88455",
          "Full name: Grace Miller",
          "Email: grace.miller@example.com",
          "Country: United States",
          "City: Chicago",
          "Time zone: America/Chicago",
          "Preferred language: Portuguese",
          "Availability: Thursday 3:00 PM-6:00 PM",
          "Preferred meeting frequency: Weekly",
          "Preferred conversation duration: 45 minutes",
          "Additional scheduling preferences: Can meet after school pickup.",
        ].join("\n"),
      },
    ],
  };
}

export function loadConnectState() {
  if (typeof window === "undefined") return createSeedState();
  try {
    const raw = window.localStorage.getItem(CONNECT_STORAGE_KEY);
    if (!raw) return createSeedState();
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed?.applicants) || !Array.isArray(parsed?.matches)) return createSeedState();
    return parsed;
  } catch {
    return createSeedState();
  }
}

export function saveConnectState(state) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(CONNECT_STORAGE_KEY, JSON.stringify(state));
}

export function applicantById(state, id) {
  return state.applicants.find((item) => item.id === id) || null;
}

export function openMatchFor(state, applicantId) {
  return state.matches.find((match) => (
    OPEN_MATCH.has(match.status) && (match.workerId === applicantId || match.readerId === applicantId)
  )) || null;
}

function nextId(prefix) {
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}

const LABEL_MAP = {
  "full name": "fullName",
  name: "fullName",
  email: "email",
  country: "country",
  city: "city",
  "city or region": "city",
  region: "city",
  "time zone": "timeZone",
  timezone: "timeZone",
  "preferred language": "preferredLanguage",
  language: "preferredLanguage",
  availability: "availability",
  "availability days": "availability",
  "preferred meeting frequency": "meetingFrequency",
  "meeting frequency": "meetingFrequency",
  "preferred conversation duration": "duration",
  "conversation duration": "duration",
  "additional scheduling preferences": "schedulingNotes",
  "scheduling preferences": "schedulingNotes",
  "response id": "neonResponseId",
  survey: "survey",
};

export function parseSignupEmail(raw) {
  const text = String(raw || "").replace(/\r/g, "");
  const fields = {};
  for (const line of text.split("\n")) {
    const match = line.match(/^\s*([^:]{2,80})\s*:\s*(.+)\s*$/);
    if (!match) continue;
    const key = LABEL_MAP[match[1].trim().toLowerCase()];
    if (key) fields[key] = match[2].trim();
  }
  const survey = `${fields.survey || ""} ${text}`.toLowerCase();
  let applicantType = "";
  if (survey.includes("reader")) applicantType = "reader";
  else if (survey.includes("worker")) applicantType = "worker";
  const durationMatch = String(fields.duration || "").match(/(\d+)/);
  return {
    applicantType,
    fullName: fields.fullName || "",
    email: String(fields.email || "").trim().toLowerCase(),
    country: fields.country || "",
    city: fields.city || "",
    timeZone: fields.timeZone || "",
    preferredLanguage: fields.preferredLanguage || "",
    meetingFrequency: fields.meetingFrequency || "",
    durationMinutes: durationMatch ? Number(durationMatch[1]) : 60,
    schedulingNotes: fields.schedulingNotes || "",
    availability: parseAvailabilityText(fields.availability || ""),
    neonResponseId: fields.neonResponseId || "",
  };
}

export function importSignupEmail(state, raw, actorName, now = new Date()) {
  const parsed = parseSignupEmail(raw);
  if (!parsed.applicantType) {
    return { state, error: "The email needs to say whether this is a worker or a reader survey." };
  }
  if (!parsed.fullName || !parsed.email) {
    return { state, error: "The email needs a name and an email address." };
  }

  const existing = state.applicants.find((item) => item.email === parsed.email && item.applicantType === parsed.applicantType);
  const applicant = {
    id: existing?.id || nextId(parsed.applicantType),
    applicantType: parsed.applicantType,
    fullName: parsed.fullName,
    email: parsed.email,
    country: parsed.country,
    city: parsed.city,
    timeZone: parsed.timeZone,
    preferredLanguage: parsed.preferredLanguage,
    meetingFrequency: parsed.meetingFrequency,
    durationMinutes: parsed.durationMinutes,
    schedulingNotes: parsed.schedulingNotes,
    availability: parsed.availability,
    staffNotes: existing?.staffNotes || "",
    source: "email",
    neonResponseId: parsed.neonResponseId,
    submittedAt: now.toISOString(),
    status: existing?.status === "matched" ? "matched" : "awaiting_match",
  };

  const applicants = existing
    ? state.applicants.map((item) => (item.id === existing.id ? applicant : item))
    : [applicant, ...state.applicants];

  return {
    state: { ...state, applicants },
    applicant,
    updated: Boolean(existing),
  };
}

export function dismissInboxEmail(state, emailId) {
  return { ...state, inbox: state.inbox.filter((item) => item.id !== emailId) };
}

export function addApplicant(state, draft, now = new Date()) {
  const email = String(draft.email || "").trim().toLowerCase();
  const isReader = draft.applicantType === "reader";
  const fullName = isReader
    ? [draft.firstName, draft.lastName].filter(Boolean).join(" ").trim()
    : String(draft.fullName || "").trim();
  if (!fullName || !email) return { state, error: "Name and email are required." };
  if (isReader) {
    if (!draft.alternateContact?.trim()) return { state, error: "Add a second way to contact this reader." };
    if (!draft.availableDays?.length) return { state, error: "Choose at least one available day." };
  } else {
    if (!draft.timeZone) return { state, error: "Time zone is required." };
    if (!draft.availability?.length) return { state, error: "Add at least one available day and time." };
  }
  const existing = state.applicants.find((item) => item.email === email && item.applicantType === draft.applicantType);
  if (existing) return { state, error: "That email is already in this list. Open their profile to update it." };
  const applicant = {
    id: nextId(draft.applicantType),
    applicantType: draft.applicantType,
    firstName: String(draft.firstName || "").trim(),
    lastName: String(draft.lastName || "").trim(),
    fullName,
    gender: String(draft.gender || "").trim(),
    email,
    alternateContact: String(draft.alternateContact || "").trim(),
    nationality: String(draft.nationality || "").trim(),
    country: String(draft.country || "").trim(),
    city: String(draft.city || "").trim(),
    lstExperience: String(draft.lstExperience || "").trim(),
    englishSample: String(draft.englishSample || "").trim(),
    availableDays: isReader ? [...draft.availableDays].sort((a, b) => a - b) : [],
    timeZone: String(draft.timeZone || "").trim(),
    preferredLanguage: isReader ? "English" : String(draft.preferredLanguage || "").trim(),
    meetingFrequency: String(draft.meetingFrequency || "").trim(),
    durationMinutes: Number(draft.durationMinutes) || null,
    schedulingNotes: String(draft.schedulingNotes || "").trim(),
    availability: isReader ? [] : draft.availability,
    staffNotes: "",
    source: "manual",
    neonResponseId: "",
    submittedAt: now.toISOString(),
    status: "awaiting_match",
  };
  return { state: { ...state, applicants: [applicant, ...state.applicants] }, applicant };
}

export function updateApplicant(state, id, patch) {
  return {
    ...state,
    applicants: state.applicants.map((item) => (item.id === id ? { ...item, ...patch } : item)),
  };
}

function setDecision(state, workerId, readerId, status) {
  const others = state.decisions.filter((item) => item.workerId !== workerId || item.readerId !== readerId);
  return [...others, { workerId, readerId, status }];
}

export function rejectSuggestion(state, workerId, readerId) {
  return { ...state, decisions: setDecision(state, workerId, readerId, "rejected") };
}

export function saveSuggestion(state, workerId, readerId) {
  return { ...state, decisions: setDecision(state, workerId, readerId, "saved") };
}

export function confirmMatch(state, workerId, readerId, actorName, now = new Date()) {
  const worker = applicantById(state, workerId);
  const reader = applicantById(state, readerId);
  if (!worker || !reader) return { state, error: "Choose both a worker and a reader." };
  if (openMatchFor(state, workerId) || openMatchFor(state, readerId)) {
    return { state, error: "One of these people already has an open connection." };
  }
  const scored = scorePair(worker, reader, now);
  const window = scored.windows[0];
  const sharedLabel = formatDayList(scored.sharedDays);
  if (!window && !sharedLabel) return { state, error: "No shared day was found, so this pair cannot be confirmed yet." };
  const match = {
    id: nextId("match"),
    workerId,
    readerId,
    status: "active",
    workerLocalLabel: window?.workerLabel || sharedLabel,
    readerLocalLabel: window?.readerLabel || sharedLabel,
    meetingFrequency: worker.meetingFrequency || reader.meetingFrequency,
    durationMinutes: worker.durationMinutes || reader.durationMinutes,
    approvedBy: actorName || "Staff",
    approvedAt: now.toISOString(),
  };
  const event = {
    id: nextId("event"),
    matchId: match.id,
    action: "Confirmed match",
    note: window
      ? `${window.workerLabel} for the worker, ${window.readerLabel} for the reader.`
      : `Shared days: ${sharedLabel}. They will email to choose a time.`,
    actorName: actorName || "Staff",
    at: now.toISOString(),
  };
  return {
    state: {
      ...state,
      decisions: setDecision(state, workerId, readerId, "confirmed"),
      matches: [match, ...state.matches],
      events: [event, ...state.events],
      applicants: state.applicants.map((item) => (
        item.id === workerId || item.id === readerId ? { ...item, status: "matched" } : item
      )),
    },
    match,
  };
}

export function updateMatchStatus(state, matchId, status, actorName, now = new Date()) {
  const match = state.matches.find((item) => item.id === matchId);
  if (!match) return state;
  const matches = state.matches.map((item) => (item.id === matchId ? { ...item, status } : item));
  let applicants = state.applicants;
  if (!OPEN_MATCH.has(status)) {
    applicants = applicants.map((item) => {
      if (item.id !== match.workerId && item.id !== match.readerId) return item;
      const stillOpen = matches.some((row) => OPEN_MATCH.has(row.status) && (row.workerId === item.id || row.readerId === item.id));
      return stillOpen ? item : { ...item, status: "awaiting_match" };
    });
  }
  const labels = {
    pending_confirmation: "Pending confirmation",
    active: "Active",
    on_hold: "On hold",
    completed: "Completed",
    discontinued: "Discontinued",
  };
  return {
    ...state,
    matches,
    applicants,
    events: [
      {
        id: nextId("event"),
        matchId,
        action: `Status set to ${labels[status] || status}`,
        note: "",
        actorName: actorName || "Staff",
        at: now.toISOString(),
      },
      ...state.events,
    ],
  };
}

export function suggestionRows(state, workerId, now = new Date()) {
  const worker = applicantById(state, workerId);
  if (!worker) return [];
  return state.applicants
    .filter((item) => item.applicantType === "reader" && item.status !== "inactive")
    .map((reader) => {
      const decision = state.decisions.find((item) => item.workerId === workerId && item.readerId === reader.id);
      return {
        reader,
        decision: decision?.status || "suggested",
        openMatch: openMatchFor(state, reader.id),
        ...scorePair(worker, reader, now),
      };
    })
    .filter((row) => row.decision !== "rejected" && row.decision !== "confirmed")
    .filter((row) => row.suggested || row.decision === "saved")
    .sort((a, b) => b.score - a.score || a.reader.fullName.localeCompare(b.reader.fullName));
}

export function countAwaitingSuggestions(state, now = new Date()) {
  return state.applicants
    .filter((item) => item.applicantType === "worker" && (item.status === "awaiting_match" || item.status === "new"))
    .reduce((sum, worker) => sum + suggestionRows(state, worker.id, now).filter((row) => !row.openMatch).length, 0);
}
