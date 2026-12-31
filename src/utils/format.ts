/**
 * Formats a duration in seconds into a concise, human-readable study time label.
 */
export function formatStudyTime(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds || 0));
  if (safe === 0) return '0m';
  if (safe < 60) return `${safe}s`;
  const totalMinutes = Math.floor(safe / 60);
  if (totalMinutes < 60) return `${totalMinutes}m`;
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
}
