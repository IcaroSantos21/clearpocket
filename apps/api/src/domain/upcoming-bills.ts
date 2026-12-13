import type { UpcomingBill } from "@clearpocket/shared";
import { toBill, type PlannedBill } from "./alerts";
import { addDays } from "./calendar";

const DAYS_AHEAD = 30;
const MAX_BILLS = 10;

/** Planned expenses still to pay, by due date (DSH-03). Overdue ones stay until posted. */
export const listUpcomingBills = (
  today: string,
  planned: readonly PlannedBill[],
): UpcomingBill[] => {
  const last = addDays(today, DAYS_AHEAD);
  return planned
    .filter(({ type, date }) => type === "expense" && date <= last)
    .sort((a, b) => a.date.localeCompare(b.date) || a.description.localeCompare(b.description))
    .slice(0, MAX_BILLS)
    .map((bill) => toBill(today, bill));
};
