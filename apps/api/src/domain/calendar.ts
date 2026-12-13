// Arithmetic on calendar dates (`YYYY-MM-DD`), with no timezone.

const DAY_MS = 86_400_000;

const toIso = (ms: number) => new Date(ms).toISOString().slice(0, 10);

export const addDays = (isoDate: string, days: number): string =>
  toIso(Date.parse(`${isoDate}T00:00:00Z`) + days * DAY_MS);

/** Last day of the month that is `months` after the month of `isoDate`. */
export const endOfMonth = (isoDate: string, months = 0): string => {
  const [year, month] = isoDate.split("-").map(Number) as [number, number];
  // Day 0 of a month is the last day of the one before it.
  return toIso(Date.UTC(year, month + months, 0));
};

/** Negative when `to` is before `from`. */
export const daysBetween = (from: string, to: string): number =>
  (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS;
