/**
 * Consistent local-timezone calendar date utilities.
 * Avoids UTC off-by-one bugs (e.g., IST UTC+05:30 late-night studying logged under previous UTC day).
 */

export function toLocalDateKey(input: Date | string | number = new Date()): string {
  const d = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(d.getTime())) {
    return toLocalDateKey(new Date());
  }
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function parseLocalDateKey(dateKey: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey.trim());
  if (!match) {
    const parsed = new Date(dateKey);
    if (!Number.isNaN(parsed.getTime())) {
      return new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate());
    }
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  }
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
}

export function addDaysToDateKey(dateKey: string, days: number): string {
  const d = parseLocalDateKey(dateKey);
  d.setDate(d.getDate() + days);
  return toLocalDateKey(d);
}

export function diffDaysBetweenKeys(laterKey: string, earlierKey: string): number {
  const later = parseLocalDateKey(laterKey);
  const earlier = parseLocalDateKey(earlierKey);
  const msPerDay = 86_400_000;
  return Math.round((later.getTime() - earlier.getTime()) / msPerDay);
}

export function getDayOfWeek(dateKey: string): number {
  return parseLocalDateKey(dateKey).getDay(); // 0 = Sun ... 6 = Sat
}

export function isWeekendKey(dateKey: string): boolean {
  const dow = getDayOfWeek(dateKey);
  return dow === 0 || dow === 6;
}

export function getTodayKey(): string {
  return toLocalDateKey(new Date());
}

export function formatShortDate(dateKeyOrIso: string): string {
  const d = /^\d{4}-\d{2}-\d{2}$/.test(dateKeyOrIso)
    ? parseLocalDateKey(dateKeyOrIso)
    : new Date(dateKeyOrIso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function formatFullDate(dateKeyOrIso: string): string {
  const d = /^\d{4}-\d{2}-\d{2}$/.test(dateKeyOrIso)
    ? parseLocalDateKey(dateKeyOrIso)
    : new Date(dateKeyOrIso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString(undefined, {
    weekday: 'short',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function getDateRangeKeys(startKey: string, endKey: string): string[] {
  const keys: string[] = [];
  const total = diffDaysBetweenKeys(endKey, startKey);
  if (total < 0) return keys;
  const clamped = Math.min(total, 730);
  for (let i = 0; i <= clamped; i++) {
    keys.push(addDaysToDateKey(startKey, i));
  }
  return keys;
}

export function getDaysUntil(targetDateKey: string | undefined | null, fromKey: string = getTodayKey()): number | null {
  if (!targetDateKey || !/^\d{4}-\d{2}-\d{2}$/.test(targetDateKey)) return null;
  return diffDaysBetweenKeys(targetDateKey, fromKey);
}

export function safeFormatDateTime(iso: string | undefined | null): string {
  if (!iso) return 'Never';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatDateRangeLabel(days: number): string {
  if (days === 1) return 'Today';
  return `Last ${days} days`;
}
