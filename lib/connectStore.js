import { parseAvailabilityText, scorePair } from "@/lib/connectMatch";

export const CONNECT_STORAGE_KEY = "lst-connect-program-demo-v1";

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
    person({
      id: "reader-priya",
      applicantType: "reader",
      fullName: "Priya Shah",
      email: "priya.shah@example.com",
      country: "United States",
      city: "New York",
      timeZone: "America/New_York",
      preferredLanguage: "English",
      meetingFrequency: "Weekly",
      durationMinutes: 60,
      status: "awaiting_match",
      availability: [{ day: 2, start: "16:00", end: "19:00" }],
    }),
    person({
      id: "reader-elena",
      applicantType: "reader",
      fullName: "Elena Ruiz",
      email: "elena.ruiz@example.com",
      country: "United States",
      city: "California",
      timeZone: "America/Los_Angeles",
      preferredLanguage: "English",
      meetingFrequency: "Weekly",
      durationMinutes: 60,
      status: "awaiting_match",
      availability: [{ day: 2, start: "15:00", end: "18:00" }],
    }),
    person({
      id: "reader-james",
      applicantType: "reader",
      fullName: "James Okonkwo",
      email: "james.okonkwo@example.com",
      country: "United Kingdom",
      city: "London",
      timeZone: "Europe/London",
      preferredLanguage: "English",
      meetingFrequency: "Weekly",
      durationMinutes: 45,
      status: "awaiting_match",
      availability: [{ day: 3, start: "17:00", end: "19:30" }],
    }),
    person({
      id: "reader-samuel",
      applicantType: "reader",
      fullName: "Samuel Park",
      email: "samuel.park@example.com",
      country: "United States",
      city: "Los Angeles",
      timeZone: "America/Los_Angeles",
      preferredLanguage: "English",
      meetingFrequency: "Weekly",
      durationMinutes: 60,
      status: "awaiting_match",
      availability: [{ day: 6, start: "17:00", end: "20:00" }],
    }),
    person({
      id: "reader-carmen",
      applicantType: "reader",
      fullName: "Carmen Alvarez",
      email: "carmen.alvarez@example.com",
      country: "United States",
      city: "Chicago",
      timeZone: "America/Chicago",
      preferredLanguage: "Spanish",
      meetingFrequency: "Weekly",
      durationMinutes: 60,
      status: "awaiting_match",
      availability: [{ day: 1, start: "18:00", end: "21:00" }],
    }),
    person({
      id: "reader-daniel",
      applicantType: "reader",
      fullName: "Daniel Lee",
      email: "daniel.lee@example.com",
      country: "United States",
      city: "Boston",
      timeZone: "America/New_York",
      preferredLanguage: "English",
      meetingFrequency: "Weekly",
      durationMinutes: 60,
      status: "matched",
      availability: [{ day: 2, start: "11:00", end: "12:00" }],
    }),
  ];

  const sofia = applicants.find((item) => item.id === "worker-sofia");
  const daniel = applicants.find((item) => item.id === "reader-daniel");
  const scored = scorePair(sofia, daniel, now);
  const window = scored.windows[0];

  return {
    applicants,
    decisions: [{ workerId: sofia.id, readerId: daniel.id, status: "confirmed" }],
    matches: [
      {
        id: "match-sofia-daniel",
        workerId: sofia.id,
        readerId: daniel.id,
        status: "active",
        workerLocalLabel: window?.workerLabel || "Tue 4:00–5:00 PM",
        readerLocalLabel: window?.readerLabel || "Tue 11:00 AM–12:00 PM",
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
  if (!draft.fullName || !email) return { state, error: "Name and email are required." };
  if (!draft.timeZone) return { state, error: "Time zone is required." };
  if (!draft.availability?.length) return { state, error: "Add at least one available day and time." };
  const existing = state.applicants.find((item) => item.email === email && item.applicantType === draft.applicantType);
  if (existing) return { state, error: "That email is already in this list. Open their profile to update it." };
  const applicant = {
    id: nextId(draft.applicantType),
    applicantType: draft.applicantType,
    fullName: draft.fullName.trim(),
    email,
    country: draft.country.trim(),
    city: draft.city.trim(),
    timeZone: draft.timeZone.trim(),
    preferredLanguage: draft.preferredLanguage.trim(),
    meetingFrequency: draft.meetingFrequency.trim() || "Weekly",
    durationMinutes: Number(draft.durationMinutes) || 60,
    schedulingNotes: draft.schedulingNotes.trim(),
    availability: draft.availability,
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
  if (!window) return { state, error: "No shared time was found, so this pair cannot be confirmed yet." };
  const match = {
    id: nextId("match"),
    workerId,
    readerId,
    status: "active",
    workerLocalLabel: window.workerLabel,
    readerLocalLabel: window.readerLabel,
    meetingFrequency: worker.meetingFrequency || reader.meetingFrequency,
    durationMinutes: worker.durationMinutes || reader.durationMinutes,
    approvedBy: actorName || "Staff",
    approvedAt: now.toISOString(),
  };
  const event = {
    id: nextId("event"),
    matchId: match.id,
    action: "Confirmed match",
    note: `${window.workerLabel} for the worker, ${window.readerLabel} for the reader.`,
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
