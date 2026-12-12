export type RecurrenceFrequency = "monthly" | "weekly" | "yearly";

export interface RecurrenceRule {
  frequency: RecurrenceFrequency;
  /**
   * Monthly and yearly: day of the month (1-31), moved to the last day of shorter months.
   * Weekly: weekday, 1 (Monday) to 7 (Sunday).
   */
  dueDay: number;
  /** `YYYY-MM-DD`. The month of a yearly rule comes from here. */
  startDate: string;
  /** `YYYY-MM-DD`, included. `null` while active. */
  endDate: string | null;
}

const DAY_MS = 86_400_000;

const toMs = (isoDate: string) => Date.parse(`${isoDate}T00:00:00Z`);
const toIso = (ms: number) => new Date(ms).toISOString().slice(0, 10);
const pad = (value: number) => String(value).padStart(2, "0");

const daysInMonth = (year: number, month: number) =>
  new Date(Date.UTC(year, month, 0)).getUTCDate();

/** The due day in a month, or its last day when the month is shorter. */
const dayIn = (year: number, month: number, dueDay: number) =>
  `${String(year).padStart(4, "0")}-${pad(month)}-${pad(Math.min(dueDay, daysInMonth(year, month)))}`;

const parts = (isoDate: string) => {
  const [year, month] = isoDate.split("-").map(Number) as [number, number];
  return { year, month };
};

/**
 * Dates of the rule inside `[from, to]`, both included, in order (spec §8.2, REC-01).
 * Weekend dates are not shifted.
 */
export const recurrenceDates = (rule: RecurrenceRule, from: string, to: string): string[] => {
  const first = from > rule.startDate ? from : rule.startDate;
  const last = rule.endDate !== null && rule.endDate < to ? rule.endDate : to;
  if (first > last) return [];

  const dates: string[] = [];

  if (rule.frequency === "weekly") {
    const start = toMs(first);
    // `getUTCDay` is 0 for Sunday; the rule counts Sunday as 7.
    const weekday = new Date(start).getUTCDay() || 7;
    const offset = (rule.dueDay - weekday + 7) % 7;
    for (let ms = start + offset * DAY_MS; ms <= toMs(last); ms += 7 * DAY_MS)
      dates.push(toIso(ms));
    return dates;
  }

  const begin = parts(first);
  const end = parts(last);

  if (rule.frequency === "monthly") {
    for (
      let index = begin.year * 12 + begin.month - 1;
      index <= end.year * 12 + end.month - 1;
      index++
    ) {
      dates.push(dayIn(Math.floor(index / 12), (index % 12) + 1, rule.dueDay));
    }
  } else {
    const { month } = parts(rule.startDate);
    for (let year = begin.year; year <= end.year; year++) {
      dates.push(dayIn(year, month, rule.dueDay));
    }
  }

  return dates.filter((date) => date >= first && date <= last);
};
