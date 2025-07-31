export function getRelativeDateRangeDays(days: number, latestDate: string): { start: string; end: string } {
  const now = new Date(latestDate);
  const start = new Date(now);
  start.setDate(now.getDate() - days);
  return {
    start: start.toISOString().split('T')[0],
    end: now.toISOString().split('T')[0],
  };
}
