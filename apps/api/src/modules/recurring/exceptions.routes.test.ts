import { afterAll, afterEach, beforeEach, describe, expect, it } from "vitest";
import { startApp } from "../../../test/app";
import { request } from "../../../test/client";
import { testDatabaseUrl } from "../../../test/database-url";
import { createTwoUsers } from "../../../test/users";
import { createPrismaClient } from "../../lib/prisma";

const HOUSING = "0199a1b2-0000-7000-8000-000000000003";
const MISSING = "0199a1b2-0000-7000-8000-00000000ffff";

type As = Parameters<typeof request>[3];

interface Occurrence {
  ruleId: string;
  originalDate: string;
  date: string;
  amountCents: number;
  edited: boolean;
  skipped: boolean;
}

const db = createPrismaClient(testDatabaseUrl());
let app: Awaited<ReturnType<typeof startApp>>;
let users: Awaited<ReturnType<typeof createTwoUsers>>;
let ruleId: string;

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

const createRule = async (as: As) => {
  const response = await call("POST", "/recurring-rules", { ...as, body: rent });
  expect(response.status).toBe(201);
  return ((await response.json()) as { id: string }).id;
};

const change = (as: As, id: string, originalDate: string, body: object) =>
  call("PATCH", `/recurring-rules/${id}/occurrences/${originalDate}`, { ...as, body });

const list = async (as: As, query = "from=2026-12-01&to=2027-02-28") => {
  const response = await call("GET", `/recurring-rules/occurrences?${query}`, as);
  expect(response.status).toBe(200);
  return ((await response.json()) as { items: Occurrence[] }).items;
};

beforeEach(async () => {
  await db.user.deleteMany();
  app = await startApp({ db });
  users = await createTwoUsers(app.url);
  ruleId = await createRule(users.ana);
});

afterEach(async () => {
  await app.close();
});

afterAll(async () => {
  await db.$disconnect();
});

describe("editing one occurrence", () => {
  it("changes its amount and date, and returns it", async () => {
    const response = await change(users.ana, ruleId, "2027-01-05", {
      amountCents: 99_900,
      date: "2027-01-12",
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      ruleId,
      originalDate: "2027-01-05",
      date: "2027-01-12",
      amountCents: 99_900,
      edited: true,
      skipped: false,
    });
  });

  it("leaves the rule and the other occurrences unchanged", async () => {
    const before = await (await call("GET", "/recurring-rules", users.ana)).json();

    await change(users.ana, ruleId, "2027-01-05", { amountCents: 99_900 });

    expect(await (await call("GET", "/recurring-rules", users.ana)).json()).toEqual(before);
    expect(
      (await list(users.ana)).map((i) => [i.originalDate, i.date, i.amountCents, i.edited]),
    ).toEqual([
      ["2026-12-05", "2026-12-05", 150_000, false],
      ["2027-01-05", "2027-01-05", 99_900, true],
      ["2027-02-05", "2027-02-05", 150_000, false],
    ]);
  });

  it("keeps editing the same occurrence when asked again, with the fields not sent unchanged", async () => {
    await change(users.ana, ruleId, "2027-01-05", { amountCents: 99_900 });
    await change(users.ana, ruleId, "2027-01-05", { date: "2027-01-20" });

    expect(await db.recurrenceException.count()).toBe(1);
    expect((await list(users.ana)).find((i) => i.originalDate === "2027-01-05")).toMatchObject({
      date: "2027-01-20",
      amountCents: 99_900,
    });
  });

  it("moves the occurrence across the period it is listed in", async () => {
    await change(users.ana, ruleId, "2026-12-05", { date: "2027-03-01" });

    expect((await list(users.ana)).map((i) => i.originalDate)).toEqual([
      "2027-01-05",
      "2027-02-05",
    ]);
    expect(
      (await list(users.ana, "from=2027-03-01&to=2027-03-31")).map((i) => i.originalDate),
    ).toEqual(["2026-12-05", "2027-03-05"]);
  });
});

describe("skipping one occurrence", () => {
  it("leaves it out of the list and out of nothing else", async () => {
    const response = await change(users.ana, ruleId, "2027-01-05", { skipped: true });

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ originalDate: "2027-01-05", skipped: true });
    expect((await list(users.ana)).map((i) => i.originalDate)).toEqual([
      "2026-12-05",
      "2027-02-05",
    ]);
  });

  it("can be listed on request and undone", async () => {
    await change(users.ana, ruleId, "2027-01-05", { skipped: true });

    const all = await list(users.ana, "from=2026-12-01&to=2027-02-28&includeSkipped=true");
    expect(all.map((i) => [i.originalDate, i.skipped])).toEqual([
      ["2026-12-05", false],
      ["2027-01-05", true],
      ["2027-02-05", false],
    ]);

    await change(users.ana, ruleId, "2027-01-05", { skipped: false });
    expect(await list(users.ana)).toHaveLength(3);
    // Nothing is left to remember once the occurrence is back to what the rule says.
    expect(await db.recurrenceException.count()).toBe(0);
  });

  it("is forgotten when the exception is deleted", async () => {
    await change(users.ana, ruleId, "2027-01-05", { skipped: true, amountCents: 1 });

    const response = await call(
      "DELETE",
      `/recurring-rules/${ruleId}/occurrences/2027-01-05`,
      users.ana,
    );

    expect(response.status).toBe(204);
    expect((await list(users.ana)).find((i) => i.originalDate === "2027-01-05")).toMatchObject({
      amountCents: 150_000,
      edited: false,
    });
  });
});

describe("exceptions and their rule", () => {
  it("follow the rule's end: an occurrence after it is not shown", async () => {
    await change(users.ana, ruleId, "2027-02-05", { amountCents: 1 });
    await call("PATCH", `/recurring-rules/${ruleId}`, {
      ...users.ana,
      body: { endDate: "2027-01-31" },
    });

    expect((await list(users.ana)).map((i) => i.originalDate)).toEqual([
      "2026-12-05",
      "2027-01-05",
    ]);
  });

  it("are deleted with their rule", async () => {
    await change(users.ana, ruleId, "2027-01-05", { skipped: true });

    await call("DELETE", `/recurring-rules/${ruleId}`, users.ana);

    expect(await db.recurrenceException.count()).toBe(0);
  });

  it("stay when the due day changes, without applying to another date", async () => {
    await change(users.ana, ruleId, "2027-01-05", { skipped: true });
    await call("PATCH", `/recurring-rules/${ruleId}`, { ...users.ana, body: { dueDay: 6 } });

    expect((await list(users.ana)).map((i) => i.date)).toEqual([
      "2026-12-06",
      "2027-01-06",
      "2027-02-06",
    ]);
  });
});

describe("what is refused", () => {
  it.each([
    ["nothing to change", {}],
    ["a zero amount", { amountCents: 0 }],
    ["a fractional amount", { amountCents: 1.5 }],
    ["an invalid date", { date: "2027-02-30" }],
    ["a skip that is not a boolean", { skipped: "yes" }],
    ["an unknown field", { description: "x" }],
  ])("%s", async (_name, body) => {
    expect((await change(users.ana, ruleId, "2027-01-05", body)).status).toBe(400);
    expect(await db.recurrenceException.count()).toBe(0);
  });

  it("a date the rule does not schedule, or one before it started", async () => {
    expect((await change(users.ana, ruleId, "2027-01-06", { skipped: true })).status).toBe(404);
    expect((await change(users.ana, ruleId, "2025-12-05", { skipped: true })).status).toBe(404);
  });

  it("a malformed date or rule id", async () => {
    expect((await change(users.ana, ruleId, "2027-1-5", { skipped: true })).status).toBe(400);
    expect((await change(users.ana, "not-a-uuid", "2027-01-05", { skipped: true })).status).toBe(
      400,
    );
  });

  it("a rule that is not the user's, or does not exist", async () => {
    expect((await change(users.bia, ruleId, "2027-01-05", { skipped: true })).status).toBe(404);
    expect((await change(users.ana, MISSING, "2027-01-05", { skipped: true })).status).toBe(404);
    expect(
      (await call("DELETE", `/recurring-rules/${ruleId}/occurrences/2027-01-05`, users.bia)).status,
    ).toBe(404);
    expect(await db.recurrenceException.count()).toBe(0);
  });

  it("an exception the database would not accept", async () => {
    await expect(
      db.recurrenceException.create({
        data: {
          userId: users.ana.id,
          recurringRuleId: ruleId,
          originalDate: new Date("2027-01-05T00:00:00Z"),
          amountCents: 0,
        },
      }),
    ).rejects.toThrow();
  });
});
