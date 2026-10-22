export function previousPeriodRange(start, end) {
  if (!start || !end) return { start: "", end: "" };
  const first = new Date(`${start}T00:00:00`);
  const last = new Date(`${end}T00:00:00`);
  const days = Math.round((last - first) / 86400000) + 1;
  const previousEnd = new Date(first);
  previousEnd.setDate(previousEnd.getDate() - 1);
  const previousStart = new Date(previousEnd);
  previousStart.setDate(previousStart.getDate() - days + 1);
  return { start: previousStart.toISOString().slice(0, 10), end: previousEnd.toISOString().slice(0, 10) };
}

function localIso(date) {
  const year = date.getFullYear(); const month = String(date.getMonth() + 1).padStart(2, "0"); const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function todayIso() { return localIso(new Date()); }

export function monthRange(offset = 0, reference = new Date()) {
  const first = new Date(reference.getFullYear(), reference.getMonth() + offset, 1); const last = new Date(reference.getFullYear(), reference.getMonth() + offset + 1, 0);
  return { start: localIso(first), end: localIso(last) };
}

export function resolvePreset(preset, dataBounds) {
  const today = new Date(); const todayValue = localIso(today); const yesterday = new Date(today); yesterday.setDate(yesterday.getDate() - 1);
  if (preset === "latest" && dataBounds?.end) {
    const latest = new Date(`${dataBounds.end}T00:00:00`);
    return { start: monthRange(0, latest).start, end: dataBounds.end };
  }
  if (preset === "today") return { start: todayValue, end: todayValue };
  if (preset === "yesterday") return { start: localIso(yesterday), end: localIso(yesterday) };
  if (preset === "monthCurrent") return { start: monthRange(0, today).start, end: todayValue };
  if (preset === "monthPrevious") return monthRange(-1, today);
  if (preset === "all") return dataBounds;
  const days = { last7: 7, last14: 14, last30: 30, last60: 60 }[preset] || 7; const end = new Date(today); const start = new Date(today); start.setDate(start.getDate() - days + 1);
  return { start: localIso(start), end: localIso(end) };
}

export function resolveComparison(mode, start, end) {
  if (mode === "none") return { start: "", end: "" };
  if (mode === "previousMonth") return monthRange(-1, new Date(`${start}T00:00:00`));
  return previousPeriodRange(start, end);
}

export function dateBounds(rows, field = "date") {
  const values = rows.map((row) => row[field]).filter(Boolean).sort();
  return { start: values[0] || "", end: values.at(-1) || "" };
}
