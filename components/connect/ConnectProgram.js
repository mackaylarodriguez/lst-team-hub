import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/router";
import Spinner from "@/components/Spinner";
import { showToast } from "@/components/Toast";
import { requireSession } from "@/lib/auth";
import { formatAvailability, isValidTimeZone } from "@/lib/connectMatch";
import {
  addApplicant,
  confirmMatch,
  countAwaitingSuggestions,
  createSeedState,
  dismissInboxEmail,
  importSignupEmail,
  loadConnectState,
  openMatchFor,
  rejectSuggestion,
  saveConnectState,
  saveSuggestion,
  suggestionRows,
  updateApplicant,
  updateMatchStatus,
} from "@/lib/connectStore";
import { isManagerRole } from "@/lib/roles";

const TABS = [
  ["overview", "Overview"],
  ["workers", "Workers"],
  ["readers", "Readers"],
  ["matching", "Matching"],
  ["confirmed", "Confirmed"],
];

const APPLICANT_STATUS = {
  new: "New",
  awaiting_match: "Awaiting match",
  matched: "Matched",
  inactive: "Inactive",
};

const MATCH_STATUS = {
  pending_confirmation: "Pending confirmation",
  active: "Active",
  on_hold: "On hold",
  completed: "Completed",
  discontinued: "Discontinued",
};

const DAY_OPTIONS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

function statusClass(status) {
  if (status === "matched" || status === "active" || status === "completed") return "badge badgeSuccess";
  if (status === "awaiting_match" || status === "on_hold" || status === "saved") return "badge badgeWarn";
  if (status === "discontinued" || status === "inactive") return "badge badgeDanger";
  return "badge badgeInfo";
}

function locationOf(person) {
  return [person.city, person.country].filter(Boolean).join(", ");
}

function formatWhen(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

function emptyDraft(applicantType) {
  return {
    applicantType,
    fullName: "",
    email: "",
    country: "",
    city: "",
    timeZone: "",
    preferredLanguage: "English",
    meetingFrequency: "Weekly",
    durationMinutes: 60,
    schedulingNotes: "",
    day: "2",
    start: "18:00",
    end: "20:00",
  };
}

export default function ConnectProgram() {
  const router = useRouter();
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [ready, setReady] = useState(false);
  const [state, setState] = useState(null);
  const [tab, setTab] = useState("overview");
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [matchFilter, setMatchFilter] = useState("all");
  const [selectedId, setSelectedId] = useState("");
  const [workerId, setWorkerId] = useState("");
  const [notes, setNotes] = useState("");
  const [paste, setPaste] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [draft, setDraft] = useState(emptyDraft("worker"));

  useEffect(() => {
    let cancelled = false;
    async function load() {
      const nextSession = await requireSession(router);
      if (cancelled || !nextSession) return;
      if (!isManagerRole(nextSession.permissionRole || nextSession.role)) {
        router.replace("/trips");
        return;
      }
      const nextState = loadConnectState();
      const firstWorker = nextState.applicants.find((item) => item.applicantType === "worker" && item.status === "awaiting_match");
      setSession(nextSession);
      setState(nextState);
      setWorkerId(firstWorker?.id || "");
      setReady(true);
      setLoading(false);
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [router]);

  useEffect(() => {
    if (ready && state) saveConnectState(state);
  }, [ready, state]);

  const selected = state?.applicants.find((item) => item.id === selectedId) || null;
  useEffect(() => {
    setNotes(selected?.staffNotes || "");
  }, [selected]);

  const stats = useMemo(() => {
    if (!state) return [];
    const people = (type) => state.applicants.filter((item) => item.applicantType === type && item.status !== "inactive");
    const waiting = (type) => people(type).filter((item) => item.status === "awaiting_match" || item.status === "new");
    return [
      { label: "Workers applying", value: people("worker").length, tab: "workers", filter: "all" },
      { label: "Readers applying", value: people("reader").length, tab: "readers", filter: "all" },
      { label: "Workers awaiting a match", value: waiting("worker").length, tab: "workers", filter: "awaiting_match" },
      { label: "Readers awaiting a match", value: waiting("reader").length, tab: "readers", filter: "awaiting_match" },
      { label: "Suggestions to review", value: countAwaitingSuggestions(state), tab: "matching" },
      { label: "Confirmed matches", value: state.matches.filter((item) => item.status !== "discontinued").length, tab: "confirmed", matchFilter: "all" },
      { label: "Active connections", value: state.matches.filter((item) => item.status === "active").length, tab: "confirmed", matchFilter: "active" },
    ];
  }, [state]);

  if (loading || !state) {
    return (
      <div className="card pad" style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 16 }}>
        <Spinner size={40} />
        <div style={{ fontWeight: 900 }}>{loading ? "Loading Connect Program…" : "Redirecting…"}</div>
      </div>
    );
  }

  const actorName = session?.name || "Staff";
  const pool = tab === "workers" || tab === "readers" ? tab.slice(0, -1) : "";
  const visiblePeople = state.applicants.filter((item) => {
    if (pool && item.applicantType !== pool) return false;
    if (statusFilter !== "all" && item.status !== statusFilter && !(statusFilter === "awaiting_match" && item.status === "new")) return false;
    const haystack = `${item.fullName} ${item.email} ${item.city} ${item.country} ${item.preferredLanguage}`.toLowerCase();
    return haystack.includes(query.trim().toLowerCase());
  });
  const waitingWorkers = state.applicants.filter((item) => item.applicantType === "worker" && (item.status === "awaiting_match" || item.status === "new"));
  const activeWorkerId = waitingWorkers.some((item) => item.id === workerId) ? workerId : (waitingWorkers[0]?.id || "");
  const activeWorker = state.applicants.find((item) => item.id === activeWorkerId) || null;
  const suggestions = activeWorker ? suggestionRows(state, activeWorker.id) : [];
  const visibleMatches = state.matches.filter((item) => matchFilter === "all" || item.status === matchFilter);

  function openStat(stat) {
    setTab(stat.tab);
    setQuery("");
    setSelectedId("");
    setShowForm(false);
    if (stat.filter) setStatusFilter(stat.filter);
    if (stat.matchFilter) setMatchFilter(stat.matchFilter);
  }

  function applyResult(result, success) {
    if (result.error) {
      showToast(result.error, "error");
      return false;
    }
    setState(result.state);
    if (success) showToast(success, "success");
    return true;
  }

  function onImport(raw, inboxId) {
    const result = importSignupEmail(state, raw, actorName);
    if (!applyResult(result, result.updated ? `Updated ${result.applicant.fullName}` : `Added ${result.applicant?.fullName || "applicant"}`)) return;
    const next = inboxId ? dismissInboxEmail(result.state, inboxId) : result.state;
    setState(next);
    setPaste("");
    setTab(result.applicant.applicantType === "worker" ? "workers" : "readers");
    setStatusFilter("all");
    setSelectedId(result.applicant.id);
  }

  function onAdd(event) {
    event.preventDefault();
    const result = addApplicant(state, {
      ...draft,
      availability: [{ day: Number(draft.day), start: draft.start, end: draft.end }],
    });
    if (!applyResult(result, `Added ${result.applicant?.fullName || "applicant"}`)) return;
    setSelectedId(result.applicant.id);
    setShowForm(false);
    setDraft(emptyDraft(draft.applicantType));
  }

  function onConfirm(readerId) {
    const result = confirmMatch(state, activeWorkerId, readerId, actorName);
    if (!applyResult(result, "Match confirmed")) return;
    setTab("confirmed");
  }

  return (
    <div className="connectPage">
      <h1 className="h1" style={{ marginBottom: 6 }}>Connect Program</h1>
      <p className="small" style={{ marginTop: 0, marginBottom: 16, maxWidth: 720 }}>
        Match international workers with volunteer readers. Suggestions use overlapping local times.
        A staff member confirms every match. These records are separate from trips, recruiting, and sites.
      </p>

      <div className="tabs" style={{ marginBottom: 16 }}>
        {TABS.map(([id, label]) => (
          <button key={id} type="button" className={tab === id ? "tab tabActive" : "tab"} onClick={() => { setTab(id); setSelectedId(""); setShowForm(false); }}>
            {label}
          </button>
        ))}
      </div>

      {tab === "overview" ? (
        <>
          <div className="connectStatGrid">
            {stats.map((stat) => (
              <button key={stat.label} type="button" className="card connectStat" onClick={() => openStat(stat)}>
                <b>{stat.value}</b>
                <span>{stat.label}</span>
              </button>
            ))}
          </div>
          <section className="card pad">
            <h2 className="connectHeading">New signup emails</h2>
            <p className="small" style={{ marginTop: 0 }}>
              Sample Neon survey notifications. Import adds the person to the worker or reader list. This is not your real inbox.
            </p>
            {state.inbox.length ? state.inbox.map((email) => (
              <article key={email.id} className="connectEmail">
                <div>
                  <strong>{email.subject}</strong>
                  <div className="small">{formatWhen(email.receivedAt)}</div>
                </div>
                <button type="button" className="btn btnPrimary" onClick={() => onImport(email.body, email.id)}>Import</button>
              </article>
            )) : <p className="small">No sample emails left. Reset the demo to see them again.</p>}
            <label className="connectLabel" htmlFor="connect-paste">Paste a signup email</label>
            <textarea id="connect-paste" className="input connectTextarea" value={paste} onChange={(event) => setPaste(event.target.value)} placeholder={"Full name: …\nEmail: …\nTime zone: America/Sao_Paulo\nAvailability: Tuesday 7:00 PM-9:00 PM"} />
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button type="button" className="btn btnPrimary" disabled={!paste.trim()} onClick={() => onImport(paste)}>Add from email</button>
              <button type="button" className="btn" onClick={() => { setState(createSeedState()); setSelectedId(""); setWorkerId("worker-ana"); showToast("Sample Connect data reset", "success"); }}>Reset sample data</button>
            </div>
          </section>
        </>
      ) : null}

      {pool ? (
        <section className="card pad">
          <div className="connectToolbar">
            <input className="input" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search name, email, city, or language" aria-label="Search applicants" />
            <select className="input" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} aria-label="Filter by status">
              <option value="all">All statuses</option>
              {Object.entries(APPLICANT_STATUS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
            <button type="button" className="btn btnPrimary" onClick={() => { setShowForm((current) => !current); setDraft(emptyDraft(pool)); }}>
              {showForm ? "Close" : `Add ${pool}`}
            </button>
          </div>
          {showForm ? (
            <form className="connectForm" onSubmit={onAdd}>
              <input className="input" required placeholder="Full name" value={draft.fullName} onChange={(event) => setDraft({ ...draft, fullName: event.target.value })} />
              <input className="input" required type="email" placeholder="Email" value={draft.email} onChange={(event) => setDraft({ ...draft, email: event.target.value })} />
              <input className="input" placeholder="Country" value={draft.country} onChange={(event) => setDraft({ ...draft, country: event.target.value })} />
              <input className="input" placeholder="City or region" value={draft.city} onChange={(event) => setDraft({ ...draft, city: event.target.value })} />
              <input className="input" required placeholder="Time zone, e.g. America/Sao_Paulo" list="connect-zones" value={draft.timeZone} onChange={(event) => setDraft({ ...draft, timeZone: event.target.value })} />
              <datalist id="connect-zones">
                {["America/Los_Angeles", "America/Denver", "America/Chicago", "America/New_York", "America/Mexico_City", "America/Sao_Paulo", "America/Recife", "Europe/London", "Europe/Lisbon", "Europe/Rome", "Asia/Taipei"].map((zone) => <option key={zone} value={zone} />)}
              </datalist>
              <input className="input" placeholder="Preferred language" value={draft.preferredLanguage} onChange={(event) => setDraft({ ...draft, preferredLanguage: event.target.value })} />
              <select className="input" value={draft.day} onChange={(event) => setDraft({ ...draft, day: event.target.value })} aria-label="Available day">
                {DAY_OPTIONS.map((day, index) => <option key={day} value={index}>{day}</option>)}
              </select>
              <input className="input" type="time" value={draft.start} onChange={(event) => setDraft({ ...draft, start: event.target.value })} aria-label="Available from" />
              <input className="input" type="time" value={draft.end} onChange={(event) => setDraft({ ...draft, end: event.target.value })} aria-label="Available until" />
              <button type="submit" className="btn btnPrimary">Save applicant</button>
            </form>
          ) : null}
          <div className="connectTableWrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Location</th>
                  <th>Language</th>
                  <th>Availability</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {visiblePeople.map((person) => (
                  <tr key={person.id} className={person.id === selectedId ? "connectRowActive" : "connectRow"} onClick={() => setSelectedId(person.id)}>
                    <td>{person.fullName}</td>
                    <td>{locationOf(person)}</td>
                    <td>{person.preferredLanguage}</td>
                    <td>{formatAvailability(person.availability)}</td>
                    <td><span className={statusClass(person.status)}>{APPLICANT_STATUS[person.status]}</span></td>
                  </tr>
                ))}
                {!visiblePeople.length ? <tr><td colSpan={5}>No applicants match this search.</td></tr> : null}
              </tbody>
            </table>
          </div>
          {selected && selected.applicantType === pool ? (
            <article className="connectProfile">
              <h2 className="connectHeading">{selected.fullName}</h2>
              <dl className="connectFacts">
                <div><dt>Email</dt><dd>{selected.email}</dd></div>
                <div><dt>Location</dt><dd>{locationOf(selected)}</dd></div>
                <div><dt>Time zone</dt><dd>{selected.timeZone}{isValidTimeZone(selected.timeZone) ? "" : " — needs a standard time zone name"}</dd></div>
                <div><dt>Language</dt><dd>{selected.preferredLanguage}</dd></div>
                <div><dt>Availability</dt><dd>{formatAvailability(selected.availability)} local time</dd></div>
                <div><dt>Frequency</dt><dd>{selected.meetingFrequency}</dd></div>
                <div><dt>Duration</dt><dd>{selected.durationMinutes} minutes</dd></div>
                <div><dt>Submitted</dt><dd>{formatWhen(selected.submittedAt)}</dd></div>
                <div><dt>Scheduling notes</dt><dd>{selected.schedulingNotes || "None"}</dd></div>
                <div><dt>Source</dt><dd>{selected.source === "email" ? "Signup email" : selected.source === "manual" ? "Added by staff" : "Sample record"}</dd></div>
              </dl>
              <label className="connectLabel" htmlFor="connect-notes">Staff notes</label>
              <textarea id="connect-notes" className="input connectTextarea" value={notes} onChange={(event) => setNotes(event.target.value)} />
              <button type="button" className="btn" onClick={() => { setState(updateApplicant(state, selected.id, { staffNotes: notes })); showToast("Notes saved", "success"); }}>Save notes</button>
            </article>
          ) : null}
        </section>
      ) : null}

      {tab === "matching" ? (
        <div className="connectMatchLayout">
          <aside className="card pad">
            <h2 className="connectHeading">Workers waiting</h2>
            {waitingWorkers.map((worker) => (
              <button key={worker.id} type="button" className={worker.id === activeWorkerId ? "connectPick connectPickActive" : "connectPick"} onClick={() => setWorkerId(worker.id)}>
                <strong>{worker.fullName}</strong>
                <span>{locationOf(worker)}</span>
                <span>{formatAvailability(worker.availability)}</span>
              </button>
            ))}
            {!waitingWorkers.length ? <p className="small">Everyone waiting already has a match.</p> : null}
          </aside>
          <section className="connectSuggestions">
            {activeWorker ? (
              <div className="card pad" style={{ marginBottom: 12 }}>
                <h2 className="connectHeading">{activeWorker.fullName}</h2>
                <p className="small" style={{ margin: 0 }}>
                  {locationOf(activeWorker)} · {activeWorker.timeZone} · {activeWorker.preferredLanguage} · {activeWorker.meetingFrequency} · {activeWorker.durationMinutes} min
                </p>
              </div>
            ) : null}
            {suggestions.map((row) => (
              <article key={row.reader.id} className="card pad connectSuggestion">
                <div className="connectSuggestionTop">
                  <div>
                    <h3 className="connectHeading">{row.reader.fullName} · {row.score}%</h3>
                    <p className="small" style={{ margin: 0 }}>{locationOf(row.reader)} · {row.reader.timeZone}</p>
                  </div>
                  <span className={statusClass(row.decision)}>{row.decision === "saved" ? "Saved" : "Suggested"}</span>
                </div>
                {row.windows.length ? (
                  <ul className="connectWindows">
                    {row.windows.map((window) => (
                      <li key={`${window.workerLabel}-${window.readerLabel}`}>
                        <span>{activeWorker.fullName.split(" ")[0]}: {window.workerLabel}</span>
                        <span>{row.reader.fullName.split(" ")[0]}: {window.readerLabel}</span>
                      </li>
                    ))}
                  </ul>
                ) : <p className="small">No shared time.</p>}
                <p className="small">{row.reasons.join(" ")}</p>
                {row.openMatch ? <p className="small">Already in an open connection, so this pair cannot be confirmed.</p> : null}
                <div className="connectActions">
                  <button type="button" className="btn btnPrimary" disabled={Boolean(row.openMatch) || !row.windows.length} onClick={() => onConfirm(row.reader.id)}>Confirm match</button>
                  <button type="button" className="btn" onClick={() => setState(saveSuggestion(state, activeWorkerId, row.reader.id))}>Save for later</button>
                  <button type="button" className="btn btnDanger" onClick={() => setState(rejectSuggestion(state, activeWorkerId, row.reader.id))}>Not a fit</button>
                </div>
              </article>
            ))}
            {activeWorker && !suggestions.length ? <div className="card pad">No readers have a usable time overlap with {activeWorker.fullName}.</div> : null}
          </section>
        </div>
      ) : null}

      {tab === "confirmed" ? (
        <section className="card pad">
          <div className="connectToolbar">
            <select className="input" value={matchFilter} onChange={(event) => setMatchFilter(event.target.value)} aria-label="Filter matches">
              <option value="all">All matches</option>
              {Object.entries(MATCH_STATUS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </div>
          <div className="connectTableWrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Worker</th>
                  <th>Reader</th>
                  <th>Meeting time</th>
                  <th>Approved</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {visibleMatches.map((match) => {
                  const worker = state.applicants.find((item) => item.id === match.workerId);
                  const reader = state.applicants.find((item) => item.id === match.readerId);
                  return (
                    <tr key={match.id} className={match.id === selectedId ? "connectRowActive" : undefined} onClick={() => setSelectedId(match.id)}>
                      <td>{worker?.fullName}<div className="small">{worker ? locationOf(worker) : ""}</div></td>
                      <td>{reader?.fullName}<div className="small">{reader ? locationOf(reader) : ""}</div></td>
                      <td>
                        {worker?.fullName.split(" ")[0]}: {match.workerLocalLabel}
                        <div className="small">{reader?.fullName.split(" ")[0]}: {match.readerLocalLabel} · {match.meetingFrequency}</div>
                      </td>
                      <td>{formatWhen(match.approvedAt)}<div className="small">{match.approvedBy}</div></td>
                      <td>
                        <select className="input" value={match.status} aria-label={`Status for ${worker?.fullName || "match"}`} onClick={(event) => event.stopPropagation()} onChange={(event) => setState(updateMatchStatus(state, match.id, event.target.value, actorName))}>
                          {Object.entries(MATCH_STATUS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                        </select>
                      </td>
                    </tr>
                  );
                })}
                {!visibleMatches.length ? <tr><td colSpan={5}>No matches in this view.</td></tr> : null}
              </tbody>
            </table>
          </div>
          {state.events.filter((event) => event.matchId === selectedId).length ? (
            <div className="connectProfile">
              <h2 className="connectHeading">History</h2>
              <ul className="connectHistory">
                {state.events.filter((event) => event.matchId === selectedId).map((event) => (
                  <li key={event.id}><strong>{event.action}</strong> · {event.actorName} · {formatWhen(event.at)}{event.note ? ` · ${event.note}` : ""}</li>
                ))}
              </ul>
            </div>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}
