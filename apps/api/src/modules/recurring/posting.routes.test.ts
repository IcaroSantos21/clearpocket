import { afterAll, afterEach, beforeEach, describe, expect, it } from "vitest";
import { startApp } from "../../../test/app";
import { request } from "../../../test/client";
import { testDatabaseUrl } from "../../../test/database-url";
import { createTwoUsers } from "../../../test/users";
import { createPrismaClient } from "../../lib/prisma";

const HOUSING = "0199a1b2-0000-7000-8000-000000000003";
const MISSING = "0199a1b2-0000-7000-8000-00000000ffff";
const TODAY = "2026-12-18";

type As = Parameters<typeof request>[3];

const db = createPrismaClient(testDatabaseUrl());
let app: Awaited<ReturnType<typeof startApp>>;
let users: Awaited<ReturnType<typeof createTwoUsers>>;
let ruleId: string;

const call = (method: string, path: string, options?: As) =>
  request(app.url, method, path, options);

const get = async <Body>(as: As, path: string) => {
  const response = await call("GET", path, as);
  expect(response.status).toBe(200);
  return (await response.json()) as Body;
};

const post = (as: As, originalDate = "2026-12-20", body: object = {}, id = ruleId) =>
  call("POST", `/recurring-rules/${id}/occurrences/${originalDate}/post`, { ...as, body });

const occurrenceDates = async (as: As) => {
  const { items } = await get<{ items: { originalDate: string }[] }>(
    as,
    "/recurring-rules/occurrences?from=2026-12-01&to=2027-01-31",
  );
  return items.map((item) => item.originalDate);
};

const safeToSpend = (as: As) =>
  get<{ safeToSpendCents: number; balanceCents: number; expensesCents: number }>(
    as,
    `/dashboard/safe-to-spend?today=${TODAY}`,
  );

beforeEach(async () => {
  await db.user.deleteMany();
  app = await startApp({ db });
  users = await createTwoUsers(app.url);
  await call("PATCH", "/me", { ...users.ana, body: { openingBalanceCents: 500_000 } });
  const response = await call("POST", "/recurring-rules", {
    ...users.ana,
    body: {
      type: "expense",
      amountCents: 150_000,
      categoryId: HOUSING,
      description: "Rent",
      frequency: "monthly",
      dueDay: 20,
      startDate: "2026-12-01",
      endDate: "2026-12-31",
    },
  });
  ruleId = ((await response.json()) as { id: string }).id;
});

afterEach(async () => {
  await app.close();
});

afterAll(async () => {
  await db.$disconnect();
});

describe("POST /recurring-rules/:id/occurrences/:originalDate/post", () => {
  it("creates a posted transaction linked to the rule and the scheduled date", async () => {
    const response = await post(users.ana);

    expect(response.status).toBe(201);
    const created = (await response.json()) as { id: string };
    expect(created).toMatchObject({
      type: "expense",
      status: "posted",
      amountCents: 150_000,
      date: "2026-12-20",
      categoryId: HOUSING,
      description: "Rent",
      recurringRuleId: ruleId,
    });
    const row = await db.transaction.findUniqueOrThrow({ where: { id: created.id } });
    expect(row.originalDate).toEqual(new Date("2026-12-20T00:00:00Z"));
  });

  it("takes the amount and date confirmed by the user", async () => {
    const response = await post(users.ana, "2026-12-20", { amountCents: 152_000, date: TODAY });

    expect(await response.json()).toMatchObject({ amountCents: 152_000, date: TODAY });
  });

  it("starts from the edit of that occurrence", async () => {
    await call("PATCH", `/recurring-rules/${ruleId}/occurrences/2026-12-20`, {
      ...users.ana,
      body: { amountCents: 160_000, date: "2026-12-22" },
    });

    expect(await (await post(users.ana)).json()).toMatchObject({
      amountCents: 160_000,
      date: "2026-12-22",
    });
  });

  it("counts the bill once, in the balance only", async () => {
    await post(users.ana, "2026-12-20", { date: TODAY });

    expect(await safeToSpend(users.ana)).toMatchObject({
      balanceCents: 350_000,
      expensesCents: 0,
      safeToSpendCents: 350_000,
    });
    expect(await occurrenceDates(users.ana)).toEqual([]);
    const summary = await get<{ upcomingBills: unknown[] }>(
      users.ana,
      `/dashboard/summary?today=${TODAY}`,
    );
    expect(summary.upcomingBills).toEqual([]);
    const alerts = await get<{ items: { type: string }[] }>(users.ana, `/alerts?today=${TODAY}`);
    expect(alerts.items.map((alert) => alert.type)).not.toContain("BILL_DUE_SOON");
  });

  it("brings the occurrence back when the transaction is deleted", async () => {
    const { id } = (await (await post(users.ana)).json()) as { id: string };

    await call("DELETE", `/transactions/${id}`, users.ana);

    expect(await occurrenceDates(users.ana)).toEqual(["2026-12-20"]);
    expect((await safeToSpend(users.ana)).expensesCents).toBe(150_000);
  });

  it("refuses to post the same occurrence twice, even at once", async () => {
    const [first, second] = await Promise.all([post(users.ana), post(users.ana)]);

    expect([first.status, second.status].sort()).toEqual([201, 409]);
    expect((await post(users.ana)).status).toBe(409);
    expect(await db.transaction.count()).toBe(1);
  });

  it("refuses a skipped occurrence", async () => {
    await call("PATCH", `/recurring-rules/${ruleId}/occurrences/2026-12-20`, {
      ...users.ana,
      body: { skipped: true },
    });

    expect((await post(users.ana)).status).toBe(409);
  });

  it("refuses to edit or skip what is already posted", async () => {
    await post(users.ana);

    const response = await call("PATCH", `/recurring-rules/${ruleId}/occurrences/2026-12-20`, {
      ...users.ana,
      body: { skipped: true },
    });

    expect(response.status).toBe(409);
  });

  it("refuses to reset what is already posted, keeping its edit", async () => {
    const path = `/recurring-rules/${ruleId}/occurrences/2026-12-20`;
    await call("PATCH", path, { ...users.ana, body: { amountCents: 160_000 } });
    await post(users.ana);

    expect((await call("DELETE", path, users.ana)).status).toBe(409);
    expect(await db.recurrenceException.count()).toBe(1);
  });

  it("keeps the transaction when the rule is deleted", async () => {
    await post(users.ana);

    expect((await call("DELETE", `/recurring-rules/${ruleId}`, users.ana)).status).toBe(204);
    expect(await db.transaction.count()).toBe(1);
  });

  it.each([
    ["a date the rule does not schedule", "2026-12-21"],
    ["a date after the end of the rule", "2027-01-20"],
  ])("returns 404 for %s", async (_label, originalDate) => {
    expect((await post(users.ana, originalDate)).status).toBe(404);
  });

  it("returns 404 for a missing rule and for another user's rule", async () => {
    expect((await post(users.ana, "2026-12-20", {}, MISSING)).status).toBe(404);
    expect((await post(users.bia)).status).toBe(404);
    expect(await db.transaction.count()).toBe(0);
  });

  it.each([
    { amountCents: 0 },
    { amountCents: 1.5 },
    { date: "2026-02-30" },
    { status: "planned" },
    { userId: MISSING },
  ])("rejects %j", async (body) => {
    expect((await post(users.ana, "2026-12-20", body)).status).toBe(400);
    expect(await db.transaction.count()).toBe(0);
  });
});
