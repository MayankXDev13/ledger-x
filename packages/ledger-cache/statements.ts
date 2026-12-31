// Keep exact bounds from a link until the user replaces them with a calendar date.
export function statementDateParam(value?: string | null): string {
  const input = value?.trim();
  if (!input || !/^\d{4}-\d{2}-\d{2}(?:T|$)/.test(input)) return "";
  if (!Number.isFinite(Date.parse(input))) return "";
  const day = input.slice(0, 10);
  // Date.parse can roll an impossible day into the following month.
  return new Date(day).toISOString().slice(0, 10) === day ? input : "";
}

export function statementPeriodError(start: string, end: string) {
  if (!start || !end) return null;
  // The API includes the whole UTC day for a date-only end.
  const through = end.length === 10 ? end + "T23:59:59.999Z" : end;
  return Date.parse(start) > Date.parse(through)
    ? "The start date must be on or before the end date."
    : null;
}

export function formatStatementPeriod(start: string | null, end: string | null) {
  const day = (value: string) =>
    new Date(value.slice(0, 10)).toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    });
  if (start && end) return `${day(start)} – ${day(end)}`;
  if (start) return `From ${day(start)}`;
  if (end) return `Until ${day(end)}`;
  return "All transactions";
}
