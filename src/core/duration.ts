/**
 * Formats a number of hours as a short, human label, e.g. 11.2333 -> "11h 14m".
 * Pure function: no browser APIs, so it is shared by the extension, the tests and the landing-page demo.
 */
export function formatHours(hours: number): string {
  if (!Number.isFinite(hours) || hours < 0) return '–';
  const totalMinutes = Math.round(hours * 60);
  if (totalMinutes < 1) return '< 1m';
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}
