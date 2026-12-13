import { afterAll, afterEach, beforeEach, describe, expect, it } from "vitest";
import { startApp } from "../../../test/app";
import { request } from "../../../test/client";
import { testDatabaseUrl } from "../../../test/database-url";
import { createTwoUsers } from "../../../test/users";
import { createPrismaClient } from "../../lib/prisma";

const FOOD = "0199a1b2-0000-7000-8000-000000000001";
const HOUSING = "0199a1b2-0000-7000-8000-000000000003";
const TODAY = "2026-12-10";

type As = Parameters<typeof request>[3];

const db = createPrismaClient(testDatabaseUrl());
let app: Awaited<ReturnType<typeof startApp>>;
let users: Awaited<ReturnType<typeof createTwoUsers>>;

const call = (method: string, path: string, options?: As) =>
  request(app.url, method, path, options);

const post = async (as: As, path: string, body: object) => {
  const response = await call("POST", path, { ...as, body });
  expect(response.status).toBe(201);
  return (await response.json()) as { id: string };
};

const transaction = (as: As, changes: object) =>
  post(as, "/transactions", {
    type: "expense",
    status: "posted",
    amountCents: 1_000,
    date: TODAY,
    categoryId: HOUSING,
    description: "",
    ...changes,
  });

const rule = (as: As, changes: object) =>
  post(as, "/recurring-rules", {
    type: "expense",
    amountCents: 1_000,
    categoryId: HOUSING,
    description: "Rent",
    frequency: "monthly",
    dueDay: 5,
    startDate: "2026-01-01",
    ...changes,
  });

const openingBalance = (as: As, openingBalanceCents: number) =>
  call("PATCH", "/me", { ...as, body: { openingBalanceCents } });

const get = async <Body>(as: As, path: string) => {
  const response = await call("GET", path, as);
  expect(response.status).toBe(200);
  return (await response.json()) as Body;
};

beforeEach(async () => {
  await db.user.deleteMany();
  app = await startApp({ db });
  users = await createTwoUsers(app.url);
});

afterEach(async () => {
  await app.close();
});

afterAll(async () => {
  await db.$disconnect();
});

describe("GET /dashboard/summary", () => {
  it("returns the balance, the month's posted totals and the upcoming bills", async () => {
    await openingBalance(users.ana, 100_000);
    await transaction(users.ana, { type: "income", amountCents: 300_000, date: "2026-12-01" });
    await transaction(users.ana, { amountCents: 40_000, date: "2026-12-31" });
    await transaction(users.ana, { amountCents: 25_000, date: "2026-11-30" });
    const gas = await transaction(users.ana, {
      status: "planned",
      amountCents: 9_000,
      date: "2026-12-20",
      description: "Gas",
    });
    const late = await transaction(users.ana, {
      status: "planned",
      amountCents: 700,
      date: "2026-12-02",
      description: "Late",
    });
    const rent = await rule(users.ana, { amountCents: 150_000 });

    const summary = await get(users.ana, `/dashboard/summary?today=${TODAY}`);

    expect(summary).toMatchObject({
      today: TODAY,
      month: "2026-12",
      balanceCents: 335_000,
      incomeCents: 300_000,
      expensesCents: 40_000,
      upcomingBills: [
        { date: "2026-12-02", days: -8, transactionId: late.id, ruleId: null },
        { date: "2026-12-20", days: 10, transactionId: gas.id, description: "Gas" },
        { date: "2027-01-05", days: 26, ruleId: rent.id, transactionId: null },
      ],
    });
  });

  it("has the last six months and the month's spending by category", async () => {
    await transaction(users.ana, { type: "income", amountCents: 9_000, date: "2026-07-01" });
    await transaction(users.ana, { amountCents: 8_000, date: "2026-06-30" });
    await transaction(users.ana, { categoryId: FOOD, amountCents: 500, date: "2026-12-02" });
    await transaction(users.ana, { categoryId: FOOD, amountCents: 700, date: "2026-12-09" });
    await transaction(users.ana, { amountCents: 1_000, date: "2026-12-09" });
    await transaction(users.ana, { status: "planned", amountCents: 4_000, date: "2026-12-09" });
    await transaction(users.bia, { amountCents: 6_000, date: "2026-12-09" });

    const summary = await get<{ months: unknown[]; categories: unknown[] }>(
      users.ana,
      `/dashboard/summary?today=${TODAY}`,
    );

    expect(summary.months).toHaveLength(6);
    expect(summary.months[0]).toEqual({ month: "2026-07", incomeCents: 9_000, expensesCents: 0 });
    expect(summary.months[5]).toEqual({ month: "2026-12", incomeCents: 0, expensesCents: 2_200 });
    expect(summary.categories).toEqual([
      { categoryId: FOOD, spentCents: 1_200 },
      { categoryId: HOUSING, spentCents: 1_000 },
    ]);
  });

  it("is all zeros for an empty account, whatever others have", async () => {
    await openingBalance(users.bia, 500_000);
    await transaction(users.bia, { status: "planned", date: "2026-12-20" });
    await rule(users.bia, {});

    expect(await get(users.ana, `/dashboard/summary?today=${TODAY}`)).toMatchObject({
      balanceCents: 0,
      incomeCents: 0,
      expensesCents: 0,
      upcomingBills: [],
    });
  });

  it("uses the server's date when none is sent", async () => {
    const summary = await get<{ today: string }>(users.ana, "/dashboard/summary");

    expect(summary.today).toBe(new Date().toISOString().slice(0, 10));
  });

  it.each(["today=2026-02-30", "today=9999-12-31", "month=2026-12"])("refuses %s", async (q) => {
    expect((await call("GET", `/dashboard/summary?${q}`, users.ana)).status).toBe(400);
  });
});

describe("GET /dashboard/safe-to-spend", () => {
  const safeToSpend = (as: As) => get(as, `/dashboard/safe-to-spend?today=${TODAY}`);

  it("stops the day before the next income and explains itself (case A)", async () => {
    await openingBalance(users.ana, 90_000);
    await rule(users.ana, { type: "income", dueDay: 30, amountCents: 300_000 });
    await rule(users.ana, { dueDay: 20, amountCents: 60_000 });

    expect(await safeToSpend(users.ana)).toEqual({
      safeToSpendCents: 30_000,
      horizonDate: "2026-12-29",
      horizonRule: "nextIncome",
      balanceCents: 90_000,
      incomeCents: 0,
      expensesCents: 60_000,
    });
  });

  it("goes to the end of next month without one, leaving past occurrences out (case B)", async () => {
    await openingBalance(users.ana, 220_000);
    // The rent of the 5th is behind: only December 20 and January 20 count.
    await rule(users.ana, { dueDay: 5, amountCents: 1, endDate: "2026-12-31" });
    await rule(users.ana, { dueDay: 20, amountCents: 100_000 });

    expect(await safeToSpend(users.ana)).toMatchObject({
      safeToSpendCents: 20_000,
      horizonDate: "2027-01-31",
      horizonRule: "endOfNextMonth",
    });
  });

  it("is negative when the bills are above the balance, ignoring other users", async () => {
    await openingBalance(users.ana, 50_000);
    await transaction(users.ana, { status: "planned", amountCents: 90_000, date: "2026-12-20" });
    await transaction(users.bia, { status: "planned", amountCents: 1, date: "2026-12-20" });

    expect(await safeToSpend(users.ana)).toMatchObject({ safeToSpendCents: -40_000 });
  });

  it("counts an occurrence moved to another date and drops a skipped one", async () => {
    await openingBalance(users.ana, 100_000);
    const { id } = await rule(users.ana, { dueDay: 20, amountCents: 10_000 });
    await call("PATCH", `/recurring-rules/${id}/occurrences/2026-12-20`, {
      ...users.ana,
      body: { skipped: true },
    });
    await call("PATCH", `/recurring-rules/${id}/occurrences/2026-11-20`, {
      ...users.ana,
      body: { date: "2026-12-15", amountCents: 7_000 },
    });

    // 100,000 - 7,000 (moved from November) - 10,000 (January).
    expect(await safeToSpend(users.ana)).toMatchObject({ safeToSpendCents: 83_000 });
  });
});

describe("GET /alerts", () => {
  it("returns the active alerts of the user only", async () => {
    await openingBalance(users.ana, 10_000);
    await call("PUT", `/budgets/${FOOD}/2026-12`, { ...users.ana, body: { limitCents: 1_000 } });
    await transaction(users.ana, { categoryId: FOOD, amountCents: 1_100, date: "2026-12-03" });
    await transaction(users.ana, { status: "planned", amountCents: 20_000, date: "2026-12-12" });

    const { items } = await get<{ items: { type: string }[] }>(users.ana, `/alerts?today=${TODAY}`);

    expect(items.map((alert) => alert.type)).toEqual([
      "BALANCE_BELOW_ZERO",
      "BILL_DUE_SOON",
      "BUDGET_EXCEEDED",
      "NO_UPCOMING_INCOME",
    ]);
    expect(await get(users.bia, `/alerts?today=${TODAY}`)).toEqual({
      items: [{ type: "NO_UPCOMING_INCOME", severity: "info", params: { month: "2027-01" } }],
    });
  });
});

describe("with a few thousand transactions", () => {
  it("answers each dashboard request in under 500 ms", async () => {
    await db.transaction.createMany({
      data: Array.from({ length: 5_000 }, (_, index) => ({
        userId: users.ana.id,
        categoryId: index % 2 ? FOOD : HOUSING,
        type: index % 10 ? ("expense" as const) : ("income" as const),
        status: index % 20 ? ("posted" as const) : ("planned" as const),
        amountCents: 1_000 + index,
        date: new Date(Date.UTC(2025, 0, 1 + (index % 730))),
      })),
    });

    for (const path of ["/dashboard/summary", "/dashboard/safe-to-spend", "/alerts"]) {
      const start = performance.now();
      await get(users.ana, `${path}?today=${TODAY}`);
      expect(performance.now() - start, path).toBeLessThan(500);
    }
  });
});
