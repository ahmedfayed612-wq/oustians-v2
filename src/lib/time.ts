export const CAMPUS_TZ = "Africa/Cairo";

function tzOffsetMs(at: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(at);
  const g = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  const asUtc = Date.UTC(g("year"), g("month") - 1, g("day"), g("hour"), g("minute"), g("second"));
  return asUtc - at.getTime();
}

/** "2026-12-20T18:30" typed as Cairo wall-clock time → UTC ISO string. */
export function campusLocalToIso(local: string): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(local);
  if (!m) return null;
  const guess = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
  const offset = tzOffsetMs(new Date(guess), CAMPUS_TZ);
  return new Date(guess - offset).toISOString();
}

/** UTC ISO → "YYYY-MM-DDTHH:mm" in Cairo, for datetime-local inputs. */
export function isoToCampusLocal(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  const shifted = new Date(d.getTime() + tzOffsetMs(d, CAMPUS_TZ));
  return shifted.toISOString().slice(0, 16);
}
