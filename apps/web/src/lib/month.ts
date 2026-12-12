import { monthSchema, type Month } from "@clearpocket/shared";

/** The month where the user is, not in UTC. */
export const currentMonth = (now = new Date()): Month =>
  `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;

/** `delta` months after (or before) `month`. */
export const shiftMonth = (month: Month, delta: number): Month => {
  const [year, number] = month.split("-").map(Number) as [number, number];
  const index = year * 12 + (number - 1) + delta;
  return `${String(Math.floor(index / 12)).padStart(4, "0")}-${String((index % 12) + 1).padStart(2, "0")}`;
};

/** A month typed into the address, or `null` when it is not one. */
export const parseMonth = (value: string | null): Month | null =>
  monthSchema.safeParse(value).data ?? null;
