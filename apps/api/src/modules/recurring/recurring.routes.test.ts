import { afterAll, afterEach, beforeEach, describe, expect, it } from "vitest";
import { startApp } from "../../../test/app";
import { request } from "../../../test/client";
import { testDatabaseUrl } from "../../../test/database-url";
import { createTwoUsers } from "../../../test/users";
import { createPrismaClient } from "../../lib/prisma";

const HOUSING = "0199a1b2-0000-7000-8000-000000000003";
const MISSING = "0199a1b2-0000-7000-8000-00000000ffff";

type As = Parameters<typeof request>[3];

interface Rule {
  id: string;
  categoryId: string;
  type: string;
  amountCents: number;
  description: string;
  frequency: string;
  dueDay: number;
  startDate: string;
  endDate: string | null;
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
  endDate: null,
};

const create = async (as: As, changes: object = {}) => {
  const response = await call("POST", "/recurring-rules", { ...as, body: { ...rent, ...changes } });
  expect(response.status).toBe(201);
  return (await response.json()) as Rule;
};

const patch = (as: As, id: string, body: object) =>
  call("PATCH", `/recurring-rules/${id}`, { ...as, body });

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

describe("recurring rules", () => {
  it("are created and listed, with calendar dates and amounts in cents", async () => {
    const created = await create(users.ana);

    expect(created).toEqual({ ...rent, id: created.id });
    const response = await call("GET", "/recurring-rules", users.ana);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ items: [created] });
  });

  it("have an empty description when none is sent", async () => {
    expect((await create(users.ana, { description: undefined })).description).toBe("");
  });

  it.each([
    ["monthly", 31, "2026-03-10"],
    ["weekly", 7, "2026-03-10"],
    ["yearly", 29, "2024-02-29"],
  ])("accept a %s rule with due day %i", async (frequency, dueDay, startDate) => {
    const created = await create(users.ana, { frequency, dueDay, startDate });

    expect(created).toMatchObject({ frequency, dueDay, startDate });
  });

  it("list the newest first and only the user's own", async () => {
    const first = await create(users.ana, { description: "First" });
    const second = await create(users.ana, { description: "Second" });
    await create(users.bia);

    const response = await call("GET", "/recurring-rules", users.ana);

    expect(((await response.json()) as { items: Rule[] }).items.map((rule) => rule.id)).toEqual([
      second.id,
      first.id,
    ]);
  });

  it.each([
    ["a zero amount", { amountCents: 0 }],
    ["a fractional amount", { amountCents: 10.5 }],
    ["an amount above the maximum", { amountCents: 2_147_483_648 }],
    ["an unknown type", { type: "transfer" }],
    ["an unknown frequency", { frequency: "daily" }],
    ["due day 0", { dueDay: 0 }],
    ["due day 32", { dueDay: 32 }],
    ["a weekly due day of 8", { frequency: "weekly", dueDay: 8 }],
    ["a non-integer due day", { dueDay: 1.5 }],
    ["an invalid date", { startDate: "2026-02-30" }],
    ["an end before the start", { startDate: "2026-06-01", endDate: "2026-05-31" }],
    ["an unknown field", { userId: "x" }],
    ["a multi-line description", { description: "a\nb" }],
  ])("refuse %s", async (_name, changes) => {
    const response = await call("POST", "/recurring-rules", {
      ...users.ana,
      body: { ...rent, ...changes },
    });

    expect(response.status).toBe(400);
    expect(await db.recurringRule.count()).toBe(0);
  });

  it("accept an end on the same day as the start", async () => {
    expect(
      await create(users.ana, { startDate: "2026-06-01", endDate: "2026-06-01" }),
    ).toMatchObject({
      endDate: "2026-06-01",
    });
  });

  it("need a category the user can use", async () => {
    const other = await call("POST", "/categories", { ...users.bia, body: { name: "Pets" } });
    const { id: foreign } = (await other.json()) as { id: string };
    const own = await call("POST", "/categories", { ...users.ana, body: { name: "Gym" } });
    const { id: gym } = (await own.json()) as { id: string };
    await call("PATCH", `/categories/${gym}`, { ...users.ana, body: { archived: true } });

    const post = (categoryId: string) =>
      call("POST", "/recurring-rules", { ...users.ana, body: { ...rent, categoryId } });

    expect((await post(foreign)).status).toBe(404);
    expect((await post(MISSING)).status).toBe(404);
    expect((await post(gym)).status).toBe(409);
  });

  it("change only the fields sent", async () => {
    const created = await create(users.ana);

    const response = await patch(users.ana, created.id, { amountCents: 160_000, dueDay: 10 });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ...created, amountCents: 160_000, dueDay: 10 });
  });

  it("are ended by setting an end date, and reopened by clearing it", async () => {
    const created = await create(users.ana);

    const ended = await patch(users.ana, created.id, { endDate: "2026-12-31" });
    expect(await ended.json()).toMatchObject({ endDate: "2026-12-31" });

    const reopened = await patch(users.ana, created.id, { endDate: null });
    expect(await reopened.json()).toMatchObject({ endDate: null });
  });

  it("keep the transactions already posted when the rule is ended", async () => {
    const created = await create(users.ana);
    await db.transaction.create({
      data: {
        userId: users.ana.id,
        categoryId: HOUSING,
        recurringRuleId: created.id,
        type: "expense",
        status: "posted",
        amountCents: 150_000,
        date: new Date("2026-02-05T00:00:00Z"),
      },
    });

    await patch(users.ana, created.id, { endDate: "2026-03-01" });

    expect(await db.transaction.count({ where: { recurringRuleId: created.id } })).toBe(1);
  });

  it("are checked as a whole on update", async () => {
    const created = await create(users.ana, { dueDay: 15 });

    // Due day 15 does not exist for a weekly rule.
    expect((await patch(users.ana, created.id, { frequency: "weekly" })).status).toBe(400);
    // The end cannot be before the start already stored.
    expect((await patch(users.ana, created.id, { endDate: "2025-12-31" })).status).toBe(400);
    expect((await patch(users.ana, created.id, { frequency: "weekly", dueDay: 1 })).status).toBe(
      200,
    );
    expect((await patch(users.ana, created.id, {})).status).toBe(400);
    expect((await patch(users.ana, created.id, { userId: "x" })).status).toBe(400);
  });

  it("can move to another category, but not to an archived one", async () => {
    const created = await create(users.ana);
    const own = await call("POST", "/categories", { ...users.ana, body: { name: "Gym" } });
    const { id: gym } = (await own.json()) as { id: string };

    expect(await (await patch(users.ana, created.id, { categoryId: gym })).json()).toMatchObject({
      categoryId: gym,
    });
    await call("PATCH", `/categories/${gym}`, { ...users.ana, body: { archived: true } });
    // Keeping a category that was archived later is fine; moving into one is not.
    expect((await patch(users.ana, created.id, { description: "Gym fee" })).status).toBe(200);
    expect((await patch(users.ana, created.id, { categoryId: HOUSING })).status).toBe(200);
    expect((await patch(users.ana, created.id, { categoryId: gym })).status).toBe(409);
  });

  it("are deleted, and the transactions they generated stay without the link", async () => {
    const created = await create(users.ana);
    const { id: transactionId } = await db.transaction.create({
      data: {
        userId: users.ana.id,
        categoryId: HOUSING,
        recurringRuleId: created.id,
        type: "expense",
        status: "posted",
        amountCents: 150_000,
        date: new Date("2026-02-05T00:00:00Z"),
      },
    });

    const response = await call("DELETE", `/recurring-rules/${created.id}`, users.ana);

    expect(response.status).toBe(204);
    expect(await db.recurringRule.count()).toBe(0);
    const kept = await db.transaction.findUnique({ where: { id: transactionId } });
    expect(kept).toMatchObject({ recurringRuleId: null, amountCents: 150_000 });
  });

  it("are not reachable by another user, or when they do not exist", async () => {
    const created = await create(users.ana);

    expect((await patch(users.bia, created.id, { dueDay: 9 })).status).toBe(404);
    expect((await call("DELETE", `/recurring-rules/${created.id}`, users.bia)).status).toBe(404);
    expect((await patch(users.ana, MISSING, { dueDay: 9 })).status).toBe(404);
    expect((await call("DELETE", `/recurring-rules/${MISSING}`, users.ana)).status).toBe(404);
    expect((await call("DELETE", "/recurring-rules/not-a-uuid", users.ana)).status).toBe(400);
    expect(await db.recurringRule.count({ where: { id: created.id, dueDay: 5 } })).toBe(1);
  });
});
