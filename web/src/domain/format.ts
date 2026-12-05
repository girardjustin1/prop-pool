/** Dates and times, shown in Eastern time (the pool's clock). */
const ET = 'America/New_York';

/** "Sun 1:00 PM" */
export const fmtKickoff = (iso: string) =>
  new Date(iso).toLocaleString('en-US', { weekday: 'short', hour: 'numeric', minute: '2-digit', timeZone: ET });

/** "1:00 PM" */
export const fmtTime = (iso: string) => new Date(iso).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: ET });

/** "Sunday, Dec 6" from "2026-12-06". */
export const fmtDay = (day: string) =>
  new Date(`${day}T17:00:00Z`).toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric', timeZone: ET });

/** "2h 55m", "12m", "now" — time from `now` until `iso`. */
export function fmtUntil(iso: string, now: string): string {
  const mins = Math.round((Date.parse(iso) - Date.parse(now)) / 60000);
  if (mins <= 0) return 'now';
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return h ? `${h}h ${m}m` : `${m}m`;
}
