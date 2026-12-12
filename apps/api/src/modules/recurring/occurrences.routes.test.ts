import { afterAll, afterEach, beforeEach, describe, expect, it } from "vitest";
import { startApp } from "../../../test/app";
import { request } from "../../../test/client";
import { testDatabaseUrl } from "../../../test/database-url";
import { createTwoUsers } from "../../../test/users";
import { createPrismaClient } from "../../lib/prisma";

const HOUSING = "0199a1b2-0000-7000-8000-000000000003";

type As = Parameters<typeof request>[3];

interface Occurrence {
  ruleId: string;
  originalDate: string;
  date: string;
  amountCents: number;
  type: string;
  categoryId: string;
  description: string;
  edited: boolean;
  skipped: boolean;
}

const db = createPrismaClient(testDatabaseUrl());
let app: Awaited<ReturnType<typeof startApp>>;
let users: Awaited<ReturnType<typeof createTwoUsers>>;

const call = (method: string, path: string, options?: As) =>
  request(app.url, method, path, options);

const rent = {
  type: "expense",
  amountCents: 150_000,
  categoryId: HOUSING,
  description: "Rent",
  frequency: "monthly",
  dueDay: 5,
  startDate: "2026-01-01",
};

const createRule = async (as: As, changes: object = {}) => {
  const response = await call("POST", "/recurring-rules", { ...as, body: { ...rent, ...changes } });
  expect(response.status).toBe(201);
  return ((await response.json()) as { id: string }).id;
};

const occurrences = async (as: As, from: string, to: string) => {
  const response = await call("GET", `/recurring-rules/occurrences?from=${from}&to=${to}`, as);
  expect(response.status).toBe(200);
  return ((await response.json()) as { items: Occurrence[] }).items;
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

describe("occurrences of recurring rules", () => {
  it("are computed for the period, linked to their rule and not stored", async () => {
    const id = await createRule(users.ana);

    const items = await occurrences(users.ana, "2026-12-01", "2027-02-28");

    expect(items).toEqual([
      {
        ruleId: id,
        originalDate: "2026-12-05",
        date: "2026-12-05",
        edited: false,
        skipped: false,
        ...pick(rent),
      },
      {
        ruleId: id,
        originalDate: "2027-01-05",
        date: "2027-01-05",
        edited: false,
        skipped: false,
        ...pick(rent),
      },
      {
        ruleId: id,
        originalDate: "2027-02-05",
        date: "2027-02-05",
        edited: false,
        skipped: false,
        ...pick(rent),
      },
    ]);
    expect(await db.transaction.count()).toBe(0);
  });

  it("give the same answer when asked again", async () => {
    await createRule(users.ana);

    expect(await occurrences(users.ana, "2026-12-01", "2027-03-31")).toEqual(
      await occurrences(users.ana, "2026-12-01", "2027-03-31"),
    );
    expect(await db.transaction.count()).toBe(0);
  });

  it("follow an edit of the rule for the dates ahead", async () => {
    const id = await createRule(users.ana);
    await call("PATCH", `/recurring-rules/${id}`, {
      ...users.ana,
      body: { amountCents: 160_000, dueDay: 10 },
    });

    const items = await occurrences(users.ana, "2026-12-01", "2026-12-31");

    expect(items.map((item) => [item.date, item.amountCents])).toEqual([["2026-12-10", 160_000]]);
  });

  it("stop at the end of the rule, keeping what came before", async () => {
    const id = await createRule(users.ana);
    await call("PATCH", `/recurring-rules/${id}`, {
      ...users.ana,
      body: { endDate: "2026-12-31" },
    });

    const items = await occurrences(users.ana, "2026-11-01", "2027-03-31");

    expect(items.map((item) => item.date)).toEqual(["2026-11-05", "2026-12-05"]);
  });

  it("move day 31 to the last day of shorter months", async () => {
    await createRule(users.ana, { dueDay: 31 });

    expect((await occurrences(users.ana, "2027-02-01", "2027-04-30")).map((i) => i.date)).toEqual([
      "2027-02-28",
      "2027-03-31",
      "2027-04-30",
    ]);
  });

  it("do not include the rules of another user, or of a deleted rule", async () => {
    await createRule(users.bia);
    const id = await createRule(users.ana);
    await call("DELETE", `/recurring-rules/${id}`, users.ana);

    expect(await occurrences(users.ana, "2026-12-01", "2026-12-31")).toEqual([]);
  });

  it.each([
    ["no period", ""],
    ["no end", "?from=2026-12-01"],
    ["a backwards period", "?from=2026-12-31&to=2026-12-01"],
    ["an invalid date", "?from=2026-02-30&to=2026-03-01"],
    ["more than a year", "?from=2026-01-01&to=2027-01-02"],
    ["an unknown parameter", "?from=2026-12-01&to=2026-12-31&x=1"],
  ])("refuse %s", async (_name, query) => {
    const response = await call("GET", `/recurring-rules/occurrences${query}`, users.ana);

    expect(response.status).toBe(400);
  });

  it("accept a period of exactly one year", async () => {
    await createRule(users.ana);

    expect(await occurrences(users.ana, "2026-01-01", "2026-12-31")).toHaveLength(12);
  });
});

const pick = (rule: typeof rent) => ({
  amountCents: rule.amountCents,
  type: rule.type,
  categoryId: rule.categoryId,
  description: rule.description,
});
