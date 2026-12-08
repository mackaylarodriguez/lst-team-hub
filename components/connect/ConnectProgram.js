import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/router";
import Spinner from "@/components/Spinner";
import { showToast } from "@/components/Toast";
import { requireSession } from "@/lib/auth";
import { formatAvailability, formatDayList, isValidTimeZone, scorePair } from "@/lib/connectMatch";
import {
  addApplicant,
  confirmMatch,
  loadConnectState,
  openMatchFor,
  rejectSuggestion,
  saveConnectState,
  updateApplicant,
  updateMatchStatus,
} from "@/lib/connectStore";
import { isAdminRole } from "@/lib/roles";

const VIEWS = [
  ["pending", "Pending"],
  ["workers", "Workers"],
  ["readers", "Readers"],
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
    firstName: "",
    lastName: "",
    gender: "",
    alternateContact: "",
    nationality: "",
    lstExperience: "",
    englishSample: "",
    availableDays: [],
  };
}

function availabilityLabel(person) {
  if (person?.availableDays?.length) return formatDayList(person.availableDays);
  return formatAvailability(person?.availability);
}

function waitingPeople(state, applicantType) {
  return state.applicants.filter((item) => (
    item.applicantType === applicantType
    && (item.status === "awaiting_match" || item.status === "new")
    && !openMatchFor(state, item.id)
  ));
}

function readerSuggestions(state, reader) {
  return waitingPeople(state, "worker")
    .map((worker) => {
      const decision = state.decisions.find((item) => item.workerId === worker.id && item.readerId === reader.id);
      if (decision && (decision.status === "rejected" || decision.status === "confirmed")) return null;
      const scored = scorePair(worker, reader);
      if (!scored.suggested) return null;
      return { worker, reader, ...scored };
    })
    .filter(Boolean)
    .sort((a, b) => b.score - a.score || a.worker.fullName.localeCompare(b.worker.fullName));
}

function pendingCards(state) {
  return waitingPeople(state, "reader")
    .map((reader) => readerSuggestions(state, reader)[0])
    .filter(Boolean)
    .sort((a, b) => b.score - a.score || a.reader.fullName.localeCompare(b.reader.fullName));
}

function initials(name) {
  return String(name || "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("");
}

function PersonSide({ role, person, when }) {
  const kind = role === "Worker" ? "Worker" : "Reader";
  return (
    <div className={`connectPerson connectPerson${kind}`}>
      <div className="connectAvatar" aria-hidden="true">{initials(person.fullName)}</div>
      <div className="connectPersonBody">
        <span className="connectRole">{role}</span>
        <strong>{person.fullName}</strong>
        <span className="connectMeta">{locationOf(person) || "Location not set"}</span>
        <span className="connectMeta">{when}</span>
      </div>
    </div>
  );
}

function PairCard({ card, onMatch, onRematch }) {
  const slot = card.windows[0];
  const days = card.sharedDays || [];

  return (
    <article className="connectPairCard">
      <div className="connectPairPeople">
        <PersonSide
          role="Worker"
          person={card.worker}
          when={slot ? slot.workerLabel : availabilityLabel(card.worker)}
        />
        <div className="connectPairScore">{card.score}%</div>
        <PersonSide
          role="Reader"
          person={card.reader}
          when={slot ? slot.readerLabel : formatDayList(days) || availabilityLabel(card.reader)}
        />
      </div>
      {days.length ? (
        <div className="connectShared">
          {days.map((day) => (
            <span key={day} className="connectDayChip">{DAY_OPTIONS[day]?.slice(0, 3)}</span>
          ))}
        </div>
      ) : null}
      <div className="connectPairActions">
        <button type="button" className="btn" onClick={onRematch}>Rematch</button>
        <button type="button" className="btn btnPrimary" onClick={onMatch}>Match</button>
      </div>
    </article>
  );
}

export default function ConnectProgram() {
  const router = useRouter();
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [ready, setReady] = useState(false);
  const [state, setState] = useState(null);
  const [view, setView] = useState("pending");
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState("");
  const [notes, setNotes] = useState("");
  const [addStep, setAddStep] = useState("");
  const [draft, setDraft] = useState(emptyDraft("worker"));

  useEffect(() => {
    let cancelled = false;
    async function load() {
      const nextSession = await requireSession(router);
      if (cancelled || !nextSession) return;
      if (!isAdminRole(nextSession.actualRole)) {
        router.replace("/trips");
        return;
      }
      setSession(nextSession);
      setState(loadConnectState());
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

  const deck = useMemo(() => (state ? pendingCards(state) : []), [state]);

  if (loading || !state) {
    return (
      <div className="card pad" style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 16 }}>
        <Spinner size={40} />
        <div style={{ fontWeight: 900 }}>{loading ? "Loading Connect Program…" : "Redirecting…"}</div>
      </div>
    );
  }

  const actorName = session?.name || "Admin";
  const pool = view === "workers" || view === "readers" ? view.slice(0, -1) : "";
  const visiblePeople = state.applicants.filter((item) => {
    if (pool && item.applicantType !== pool) return false;
    const haystack = `${item.fullName} ${item.email} ${item.city} ${item.country} ${item.preferredLanguage}`.toLowerCase();
    return haystack.includes(query.trim().toLowerCase());
  });
  const addTitle = addStep === "worker" ? "Add Connect Worker" : addStep === "reader" ? "Add Connect Reader" : "Add";

  function applyResult(result, success) {
    if (result.error) {
      showToast(result.error, "error");
      return false;
    }
    setState(result.state);
    if (success) showToast(success, "success");
    return true;
  }

  function closeAdd() {
    setAddStep("");
    setDraft(emptyDraft("worker"));
  }

  function onAdd(event) {
    event.preventDefault();
    const isReader = draft.applicantType === "reader";
    const result = addApplicant(state, isReader ? draft : {
      ...draft,
      availability: [{ day: Number(draft.day), start: draft.start, end: draft.end }],
    });
    if (!applyResult(result, `Added ${result.applicant?.fullName || "applicant"}`)) return;
    setView(draft.applicantType === "worker" ? "workers" : "readers");
    setSelectedId(result.applicant.id);
    closeAdd();
  }

  function matchPair(card) {
    applyResult(confirmMatch(state, card.worker.id, card.reader.id, actorName), `${card.worker.fullName} matched with ${card.reader.fullName}`);
  }

  function rematchPair(card) {
    const next = readerSuggestions(state, card.reader).filter((row) => row.worker.id !== card.worker.id);
    setState(rejectSuggestion(state, card.worker.id, card.reader.id));
    showToast(
      next.length ? `Showing another worker for ${card.reader.fullName}` : `No other worker shares a day with ${card.reader.fullName}`,
      next.length ? "success" : "error",
    );
  }

  return (
    <div className="connectPage">
      <div className="connectHeader">
        <div>
          <h1 className="h1">Connect</h1>
          <p className="small" style={{ margin: "4px 0 0" }}>{deck.length} pending {deck.length === 1 ? "match" : "matches"}</p>
        </div>
        <button type="button" className="btn btnPrimary" onClick={() => setAddStep("choose")}>Add</button>
      </div>

      <div className="tabs connectQuietTabs">
        {VIEWS.map(([id, label]) => (
          <button key={id} type="button" className={view === id ? "tab tabActive" : "tab"} onClick={() => { setView(id); setSelectedId(""); setQuery(""); }}>
            {label}{id === "pending" ? ` ${deck.length}` : ""}
          </button>
        ))}
      </div>

      {view === "pending" ? (
        <section className="connectList">
          {deck.length ? deck.map((card) => (
            <PairCard
              key={card.reader.id}
              card={card}
              onMatch={() => matchPair(card)}
              onRematch={() => rematchPair(card)}
            />
          )) : (
            <div className="card pad connectEmpty">
              <h2 className="connectHeading">No pending matches</h2>
              <p className="small" style={{ marginBottom: 0 }}>A card shows up when a reader and a worker share a day.</p>
            </div>
          )}
        </section>
      ) : null}

      {pool ? (
        <section className="card pad">
          <input className="input" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search name, city, or language" aria-label="Search applicants" />
          <div className="connectTableWrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Location</th>
                  <th>Availability</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {visiblePeople.map((person) => (
                  <tr key={person.id} className={person.id === selectedId ? "connectRowActive" : "connectRow"} onClick={() => setSelectedId(person.id)}>
                    <td>{person.fullName}</td>
                    <td>{locationOf(person)}</td>
                    <td>{availabilityLabel(person)}</td>
                    <td><span className={statusClass(person.status)}>{APPLICANT_STATUS[person.status]}</span></td>
                  </tr>
                ))}
                {!visiblePeople.length ? <tr><td colSpan={4}>No one matches that search.</td></tr> : null}
              </tbody>
            </table>
          </div>
          {selected && selected.applicantType === pool ? (
            <article className="connectProfile">
              <h2 className="connectHeading">{selected.fullName}</h2>
              {selected.applicantType === "reader" ? (
                <div className="small" style={{ marginTop: 0, display: "grid", gap: 6 }}>
                  <div>{selected.email} · {selected.gender} · {selected.nationality}</div>
                  <div>{locationOf(selected)} · {availabilityLabel(selected)}</div>
                  <div>{selected.alternateContact}</div>
                  {selected.lstExperience ? <div>LST experience: {selected.lstExperience}</div> : null}
                  {selected.englishSample ? <div>English sample: {selected.englishSample}</div> : null}
                </div>
              ) : (
                <p className="small" style={{ marginTop: 0 }}>
                  {selected.email} · {selected.timeZone}{isValidTimeZone(selected.timeZone) ? "" : " needs a standard time zone"} · {selected.preferredLanguage} · {availabilityLabel(selected)}
                </p>
              )}
              <label className="connectLabel" htmlFor="connect-notes">Staff notes</label>
              <textarea id="connect-notes" className="input connectTextarea" value={notes} onChange={(event) => setNotes(event.target.value)} />
              <button type="button" className="btn" onClick={() => { setState(updateApplicant(state, selected.id, { staffNotes: notes })); showToast("Notes saved", "success"); }}>Save notes</button>
            </article>
          ) : null}
        </section>
      ) : null}

      {view === "confirmed" ? (
        <section className="card pad">
          <div className="connectTableWrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Pair</th>
                  <th>Time</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {state.matches.map((match) => {
                  const worker = state.applicants.find((item) => item.id === match.workerId);
                  const reader = state.applicants.find((item) => item.id === match.readerId);
                  return (
                    <tr key={match.id}>
                      <td>{worker?.fullName}<div className="small">{reader?.fullName}</div></td>
                      <td>{match.workerLocalLabel}<div className="small">{match.readerLocalLabel}</div></td>
                      <td>
                        <select className="input" value={match.status} aria-label={`Status for ${worker?.fullName || "match"}`} onChange={(event) => setState(updateMatchStatus(state, match.id, event.target.value, actorName))}>
                          {Object.entries(MATCH_STATUS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                        </select>
                      </td>
                    </tr>
                  );
                })}
                {!state.matches.length ? <tr><td colSpan={3}>No confirmed matches yet.</td></tr> : null}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      {addStep ? (
        <div className="appModalOverlay" role="dialog" aria-modal="true" aria-labelledby="connect-add-title" onClick={closeAdd}>
          <div className="card connectAddModal" onClick={(event) => event.stopPropagation()}>
            <div className="connectAddHeader">
              <h2 id="connect-add-title" className="connectHeading">{addTitle}</h2>
              <button type="button" className="btn" onClick={closeAdd}>Close</button>
            </div>
            {addStep === "choose" ? (
              <div className="connectChoice">
                <button type="button" className="btn" onClick={() => { setDraft(emptyDraft("worker")); setAddStep("worker"); }}>Add Connect Worker</button>
                <button type="button" className="btn" onClick={() => { setDraft(emptyDraft("reader")); setAddStep("reader"); }}>Add Connect Reader</button>
              </div>
            ) : draft.applicantType === "reader" ? (
              <form className="connectFormStack" onSubmit={onAdd}>
                <div className="connectNameRow">
                  <input className="input" required placeholder="First name" value={draft.firstName} onChange={(event) => setDraft({ ...draft, firstName: event.target.value })} />
                  <input className="input" required placeholder="Last name" value={draft.lastName} onChange={(event) => setDraft({ ...draft, lastName: event.target.value })} />
                </div>
                <select className="input" required value={draft.gender} onChange={(event) => setDraft({ ...draft, gender: event.target.value })} aria-label="Gender">
                  <option value="">Gender</option>
                  <option>Female</option>
                  <option>Male</option>
                </select>
                <input className="input" required type="email" placeholder="Email" value={draft.email} onChange={(event) => setDraft({ ...draft, email: event.target.value })} />
                <textarea className="input connectTextarea" required placeholder='Second contact, for example: "My WhatsApp number is 5565458888"' value={draft.alternateContact} onChange={(event) => setDraft({ ...draft, alternateContact: event.target.value })} />
                <input className="input" required placeholder="Nationality" value={draft.nationality} onChange={(event) => setDraft({ ...draft, nationality: event.target.value })} />
                <input className="input" required placeholder="Country where you live" value={draft.country} onChange={(event) => setDraft({ ...draft, country: event.target.value })} />
                <input className="input" required placeholder="City where you live" value={draft.city} onChange={(event) => setDraft({ ...draft, city: event.target.value })} />
                <textarea className="input connectTextarea" required placeholder="Prior experience with LST" value={draft.lstExperience} onChange={(event) => setDraft({ ...draft, lstExperience: event.target.value })} />
                <div>
                  <div className="connectLabel">Days available</div>
                  <div className="connectDays">
                    {DAY_OPTIONS.map((day, index) => {
                      const on = draft.availableDays.includes(index);
                      return (
                        <button key={day} type="button" className={on ? "connectDay connectDayOn" : "connectDay"} onClick={() => setDraft({ ...draft, availableDays: on ? draft.availableDays.filter((item) => item !== index) : [...draft.availableDays, index].sort() })}>
                          {day}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <textarea className="input connectTextarea" required placeholder="Three sentences in English: why they want to participate" value={draft.englishSample} onChange={(event) => setDraft({ ...draft, englishSample: event.target.value })} />
                <div className="connectActions">
                  <button type="button" className="btn" onClick={() => setAddStep("choose")}>Back</button>
                  <button type="submit" className="btn btnPrimary">Save</button>
                </div>
              </form>
            ) : (
              <form className="connectForm" onSubmit={onAdd}>
                <input className="input" required placeholder="Full name" value={draft.fullName} onChange={(event) => setDraft({ ...draft, fullName: event.target.value })} />
                <input className="input" required type="email" placeholder="Email" value={draft.email} onChange={(event) => setDraft({ ...draft, email: event.target.value })} />
                <input className="input" placeholder="Country" value={draft.country} onChange={(event) => setDraft({ ...draft, country: event.target.value })} />
                <input className="input" placeholder="City" value={draft.city} onChange={(event) => setDraft({ ...draft, city: event.target.value })} />
                <input className="input" required placeholder="Time zone, e.g. America/Sao_Paulo" list="connect-zones" value={draft.timeZone} onChange={(event) => setDraft({ ...draft, timeZone: event.target.value })} />
                <datalist id="connect-zones">
                  {["America/Los_Angeles", "America/Chicago", "America/New_York", "America/Mexico_City", "America/Sao_Paulo", "Europe/London", "Europe/Rome", "Asia/Taipei"].map((zone) => <option key={zone} value={zone} />)}
                </datalist>
                <input className="input" placeholder="Language" value={draft.preferredLanguage} onChange={(event) => setDraft({ ...draft, preferredLanguage: event.target.value })} />
                <select className="input" value={draft.day} onChange={(event) => setDraft({ ...draft, day: event.target.value })} aria-label="Available day">
                  {DAY_OPTIONS.map((day, index) => <option key={day} value={index}>{day}</option>)}
                </select>
                <input className="input" type="time" value={draft.start} onChange={(event) => setDraft({ ...draft, start: event.target.value })} aria-label="Available from" />
                <input className="input" type="time" value={draft.end} onChange={(event) => setDraft({ ...draft, end: event.target.value })} aria-label="Available until" />
                <div className="connectActions">
                  <button type="button" className="btn" onClick={() => setAddStep("choose")}>Back</button>
                  <button type="submit" className="btn btnPrimary">Save</button>
                </div>
              </form>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
