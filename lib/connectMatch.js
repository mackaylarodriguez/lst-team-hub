const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const DAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const DAY_ALIASES = {
  sun: 0, sunday: 0,
  mon: 1, monday: 1,
  tue: 2, tues: 2, tuesday: 2,
  wed: 3, weds: 3, wednesday: 3,
  thu: 4, thur: 4, thurs: 4, thursday: 4,
  fri: 5, friday: 5,
  sat: 6, saturday: 6,
};

export function isValidTimeZone(timeZone) {
  try {
    Intl.DateTimeFormat("en-US", { timeZone });
    return true;
  } catch {
    return false;
  }
}

export function getZonedParts(date, timeZone) {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hour12: false,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    weekday: "short",
  });
  const parts = {};
  for (const part of formatter.formatToParts(date)) {
    if (part.type !== "literal") parts[part.type] = part.value;
  }
  let hour = Number(parts.hour);
  if (hour === 24) hour = 0;
  return {
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
    hour,
    minute: Number(parts.minute),
    second: Number(parts.second),
    weekday: parts.weekday,
  };
}

function zonedOffsetMs(date, timeZone) {
  const parts = getZonedParts(date, timeZone);
  const asUtc = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second);
  return asUtc - date.getTime();
}

export function zonedTimeToUtc(timeZone, year, month, day, hour, minute) {
  const guess = Date.UTC(year, month - 1, day, hour, minute, 0);
  let utc = guess - zonedOffsetMs(new Date(guess), timeZone);
  utc = guess - zonedOffsetMs(new Date(utc), timeZone);
  return utc;
}

function addCivilDays(date, days) {
  const next = new Date(Date.UTC(date.year, date.month - 1, date.day));
  next.setUTCDate(next.getUTCDate() + days);
  return {
    year: next.getUTCFullYear(),
    month: next.getUTCMonth() + 1,
    day: next.getUTCDate(),
  };
}

function civilWeekday(date) {
  return new Date(Date.UTC(date.year, date.month - 1, date.day)).getUTCDay();
}

function clockToMinutes(value) {
  const [hour, minute] = String(value || "0:0").split(":").map((part) => Number(part));
  return hour * 60 + minute;
}

export function slotMinutes(start, end) {
  const from = clockToMinutes(start);
  const to = clockToMinutes(end);
  if (to > from) return to - from;
  return 24 * 60 - from + to;
}

function expandWindows(person, startDate, dayCount) {
  if (!isValidTimeZone(person.timeZone)) return [];
  const intervals = [];
  for (let index = 0; index < dayCount; index += 1) {
    const date = addCivilDays(startDate, index);
    const weekday = civilWeekday(date);
    for (const slot of person.availability || []) {
      if (Number(slot.day) !== weekday) continue;
      const [startHour, startMinute] = slot.start.split(":").map(Number);
      const [endHour, endMinute] = slot.end.split(":").map(Number);
      const start = zonedTimeToUtc(person.timeZone, date.year, date.month, date.day, startHour, startMinute);
      let end = zonedTimeToUtc(person.timeZone, date.year, date.month, date.day, endHour, endMinute);
      if (end <= start) {
        const next = addCivilDays(date, 1);
        end = zonedTimeToUtc(person.timeZone, next.year, next.month, next.day, endHour, endMinute);
      }
      intervals.push({ start, end });
    }
  }
  return intervals;
}

function formatClock(utcMs, timeZone) {
  const parts = {};
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "short",
    hour: "numeric",
    minute: "2-digit",
  });
  for (const part of formatter.formatToParts(new Date(utcMs))) {
    if (part.type !== "literal") parts[part.type] = part.value;
  }
  const day = getZonedParts(new Date(utcMs), timeZone);
  const clock = [parts.hour, parts.minute].filter(Boolean).join(":");
  const suffix = parts.dayPeriod ? ` ${parts.dayPeriod}` : "";
  return {
    label: `${parts.weekday} ${clock}${suffix}`,
    weekday: parts.weekday,
    dayKey: `${day.year}-${day.month}-${day.day}`,
  };
}

function formatRange(startMs, endMs, timeZone) {
  const start = formatClock(startMs, timeZone);
  const end = formatClock(endMs, timeZone);
  if (start.dayKey === end.dayKey) return `${start.label}–${end.label.replace(/^[A-Za-z]{3}\s/, "")}`;
  return `${start.label}–${end.label}`;
}

export function computeOverlap(worker, reader, now = new Date()) {
  const startDate = {
    year: now.getUTCFullYear(),
    month: now.getUTCMonth() + 1,
    day: now.getUTCDate(),
  };
  const left = expandWindows(worker, startDate, 14);
  const right = expandWindows(reader, startDate, 14);
  const windows = [];
  let totalMinutes = 0;
  for (const workerWindow of left) {
    for (const readerWindow of right) {
      const start = Math.max(workerWindow.start, readerWindow.start);
      const end = Math.min(workerWindow.end, readerWindow.end);
      const minutes = (end - start) / 60000;
      if (minutes < 15) continue;
      totalMinutes += minutes;
      const workerLabel = formatRange(start, end, worker.timeZone);
      const readerLabel = formatRange(start, end, reader.timeZone);
      if (!windows.some((item) => item.workerLabel === workerLabel && item.readerLabel === readerLabel)) {
        windows.push({ workerLabel, readerLabel, minutes: Math.round(minutes) });
      }
    }
  }
  return {
    weeklyMinutes: Math.round(totalMinutes / 2),
    windows,
  };
}

function languageTokens(value) {
  return String(value || "")
    .toLowerCase()
    .split(/[,/]| and /)
    .map((token) => token.trim())
    .filter(Boolean);
}

export function sharedLanguage(worker, reader) {
  const workerLanguages = languageTokens(worker.preferredLanguage);
  const readerLanguages = languageTokens(reader.preferredLanguage);
  return workerLanguages.find((language) => readerLanguages.includes(language)) || "";
}

function weeklyMinutes(person) {
  return (person.availability || []).reduce((sum, slot) => sum + slotMinutes(slot.start, slot.end), 0);
}

export function personDays(person) {
  const days = [];
  for (const day of person?.availableDays || []) days.push(Number(day));
  for (const slot of person?.availability || []) {
    if (slot?.day === undefined || slot?.day === null || slot?.day === "") continue;
    days.push(Number(slot.day));
  }
  return [...new Set(days.filter((day) => day >= 0 && day <= 6))].sort((a, b) => a - b);
}

function hasClockTimes(person) {
  return (person?.availability || []).some((slot) => slot.start && slot.end);
}

export function formatDayList(days) {
  return (days || []).map((day) => dayName(day)).filter(Boolean).join(", ");
}

export function scorePair(worker, reader, now = new Date()) {
  const sharedDays = personDays(worker).filter((day) => personDays(reader).includes(day));
  const bothHaveTimes = hasClockTimes(worker) && hasClockTimes(reader) && isValidTimeZone(worker.timeZone) && isValidTimeZone(reader.timeZone);
  if (!bothHaveTimes) {
    if (!sharedDays.length) {
      return {
        score: 0,
        suggested: false,
        reasons: ["No shared day."],
        weeklyMinutes: 0,
        windows: [],
        sharedDays: [],
        sharedLanguage: "",
      };
    }
    const weekdayCount = sharedDays.filter((day) => day >= 1 && day <= 5).length;
    const score = Math.min(100, Math.round((sharedDays.length / Math.max(personDays(worker).length, 1)) * 85) + (weekdayCount ? 10 : 0));
    return {
      score,
      suggested: true,
      reasons: [`Both can meet on ${formatDayList(sharedDays)}. They email each other to choose a time.`],
      weeklyMinutes: 0,
      windows: [],
      sharedDays,
      sharedLanguage: "english",
    };
  }

  const overlap = computeOverlap(worker, reader, now);
  const reasons = [];
  if (!isValidTimeZone(worker.timeZone) || !isValidTimeZone(reader.timeZone)) {
    return {
      score: 0,
      suggested: false,
      reasons: ["A time zone needs a standard name such as America/Sao_Paulo."],
      weeklyMinutes: 0,
      windows: [],
      sharedLanguage: "",
    };
  }
  if (overlap.weeklyMinutes < 30) {
    return {
      score: 0,
      suggested: false,
      reasons: ["No usable overlap in the next two weeks."],
      weeklyMinutes: overlap.weeklyMinutes,
      windows: overlap.windows,
      sharedLanguage: sharedLanguage(worker, reader),
    };
  }

  const capacity = Math.min(weeklyMinutes(worker), weeklyMinutes(reader));
  const ratio = capacity > 0 ? overlap.weeklyMinutes / capacity : 0;
  let score = Math.round(Math.min(1, ratio) * 70);
  reasons.push(`Schedules overlap about ${overlap.weeklyMinutes} minutes a week.`);

  const language = sharedLanguage(worker, reader);
  const languageLabel = language ? language.charAt(0).toUpperCase() + language.slice(1) : "";
  if (language) {
    score += 15;
    reasons.push(`Both can meet in ${languageLabel}.`);
  } else {
    reasons.push(`Languages differ (${worker.preferredLanguage} and ${reader.preferredLanguage}).`);
  }

  const workerFrequency = String(worker.meetingFrequency || "").trim().toLowerCase();
  const readerFrequency = String(reader.meetingFrequency || "").trim().toLowerCase();
  if (workerFrequency && workerFrequency === readerFrequency) {
    score += 10;
    reasons.push(`Both prefer ${worker.meetingFrequency.toLowerCase()} meetings.`);
  } else if (workerFrequency || readerFrequency) {
    reasons.push(`Frequency differs (${worker.meetingFrequency || "unspecified"} vs ${reader.meetingFrequency || "unspecified"}).`);
  }

  const durationGap = Math.abs(Number(worker.durationMinutes || 0) - Number(reader.durationMinutes || 0));
  if (worker.durationMinutes && reader.durationMinutes && durationGap <= 15) {
    score += 5;
    reasons.push(`Preferred lengths are close (${worker.durationMinutes} and ${reader.durationMinutes} minutes).`);
  } else if (worker.durationMinutes && reader.durationMinutes) {
    reasons.push(`Preferred lengths differ (${worker.durationMinutes} vs ${reader.durationMinutes} minutes).`);
  }

  return {
    score: Math.min(100, score),
    suggested: true,
    reasons,
    weeklyMinutes: overlap.weeklyMinutes,
    windows: overlap.windows,
    sharedDays,
    sharedLanguage: language,
  };
}

function parseClockToken(token, fallbackMeridian) {
  const match = String(token || "").trim().match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)?$/i);
  if (!match) return "";
  let hour = Number(match[1]);
  const minute = Number(match[2] || 0);
  const meridian = (match[3] || fallbackMeridian || "").toLowerCase();
  if (hour > 23 || minute > 59) return "";
  if (meridian === "pm" && hour < 12) hour += 12;
  if (meridian === "am" && hour === 12) hour = 0;
  if (!meridian && hour <= 12 && fallbackMeridian === "pm" && hour < 12) hour += 12;
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

export function parseAvailabilityText(value) {
  const chunks = String(value || "")
    .split(/;|\n/)
    .map((chunk) => chunk.trim())
    .filter(Boolean);
  const slots = [];
  for (const chunk of chunks) {
    const dayMatch = chunk.match(/^([A-Za-z]+)\b/);
    const day = DAY_ALIASES[(dayMatch?.[1] || "").toLowerCase()];
    const range = chunk.match(/(\d{1,2}(?::\d{2})?\s*(?:am|pm)?)\s*(?:-|–|—|to)\s*(\d{1,2}(?::\d{2})?\s*(?:am|pm)?)/i);
    if (day === undefined || !range) continue;
    const endMeridian = (range[2].match(/am|pm/i) || [])[0] || "";
    const start = parseClockToken(range[1], endMeridian);
    const end = parseClockToken(range[2], endMeridian);
    if (!start || !end || start === end) continue;
    slots.push({ day, start, end });
  }
  return slots;
}

export function formatSlot(slot) {
  if (!slot) return "";
  const start = formatMinutes(clockToMinutes(slot.start));
  const end = formatMinutes(clockToMinutes(slot.end));
  return `${DAY_SHORT[slot.day]} ${start}–${end}`;
}

function formatMinutes(total) {
  const normalized = ((total % (24 * 60)) + 24 * 60) % (24 * 60);
  const date = new Date(Date.UTC(2026, 0, 4, 0, normalized));
  return new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: "UTC",
  }).format(date);
}

export function formatAvailability(slots) {
  return (slots || []).map(formatSlot).filter(Boolean).join(", ");
}

export function dayName(day) {
  return DAY_NAMES[day] || "";
}
