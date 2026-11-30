// A service date is the London date on which the evening starts.
export function serviceWeekday(date: unknown): number | null {
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const parsed = new Date(date + 'T12:00:00Z');
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date
    ? parsed.getUTCDay() : null;
}

export function isSpecialOpeningDate(date: unknown): date is string {
  const weekday = serviceWeekday(date);
  return weekday !== null && weekday < 3;
}

export function isTableServiceDate(date: string, specialOpenings: readonly string[]): boolean {
  const weekday = serviceWeekday(date);
  return weekday !== null && (weekday >= 3 || specialOpenings.includes(date));
}
