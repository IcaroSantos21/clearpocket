import { afterAll, afterEach, beforeEach, describe, expect, it } from "vitest";
import { startApp } from "../../../test/app";
import { request } from "../../../test/client";
import { testDatabaseUrl } from "../../../test/database-url";
import { createTwoUsers } from "../../../test/users";
import { createPrismaClient } from "../../lib/prisma";

const FOOD = "0199a1b2-0000-7000-8000-000000000001";
const HOUSING = "0199a1b2-0000-7000-8000-000000000003";
const INCOME = "0199a1b2-0000-7000-8000-000000000007";
const MISSING = "0199a1b2-0000-7000-8000-00000000ffff";

type As = Parameters<typeof request>[3];

interface Row {
  categoryId: string;
  limitCents: number | null;
  spentCents: number;
  remainingCents: number | null;
  percent: number | null;
  state: string;
}

const db = createPrismaClient(testDatabaseUrl());
let app: Awaited<ReturnType<typeof startApp>>;
let users: Awaited<ReturnType<typeof createTwoUsers>>;

const call = (method: string, path: string, options?: As) =>
  request(app.url, method, path, options);

const setLimit = (as: As, categoryId: string, month: string, limitCents: unknown) =>
  call("PUT", `/budgets/${categoryId}/${month}`, { ...as, body: { limitCents } });

const list = async (as: As, month = "2026-12") => {
  const response = await call("GET", `/budgets?month=${month}`, as);
  expect(response.status).toBe(200);
  return (await response.json()) as {
    month: string;
    items: (Row & { category: { id: string } })[];
  };
};

const spend = async (as: As, categoryId: string, amountCents: number, extra: object = {}) => {
  const response = await call("POST", "/transactions", {
    ...as,
    body: {
      type: "expense",
      status: "posted",
      amountCents,
      date: "2026-12-08",
      categoryId,
      ...extra,
    },
  });
  expect(response.status).toBe(201);
};

const rowOf = (items: Row[], categoryId: string) => items.find((i) => i.categoryId === categoryId);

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

describe("budgets", () => {
  it("are set and read back with their consumption", async () => {
    const response = await setLimit(users.ana, FOOD, "2026-12", 100_000);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      categoryId: FOOD,
      month: "2026-12",
      limitCents: 100_000,
    });
    await spend(users.ana, FOOD, 85_000);

    const { month, items } = await list(users.ana);

    expect(month).toBe("2026-12");
    expect(rowOf(items, FOOD)).toMatchObject({
      limitCents: 100_000,
      spentCents: 85_000,
      remainingCents: 15_000,
      percent: 85,
      state: "nearLimit",
    });
  });

  it("replace the limit of the same category and month instead of adding another", async () => {
    await setLimit(users.ana, FOOD, "2026-12", 100_000);
    const response = await setLimit(users.ana, FOOD, "2026-12", 50_000);

    expect(response.status).toBe(200);
    expect(await db.budget.count({ where: { userId: users.ana.id } })).toBe(1);
    expect(rowOf((await list(users.ana)).items, FOOD)?.limitCents).toBe(50_000);
  });

  it("are independent per month", async () => {
    await setLimit(users.ana, FOOD, "2026-12", 100_000);
    await setLimit(users.ana, FOOD, "2027-01", 70_000);

    expect(rowOf((await list(users.ana, "2026-12")).items, FOOD)?.limitCents).toBe(100_000);
    expect(rowOf((await list(users.ana, "2027-01")).items, FOOD)?.limitCents).toBe(70_000);
    expect(rowOf((await list(users.ana, "2027-02")).items, FOOD)?.state).toBe("none");
  });

  it("count only posted expenses dated in the month", async () => {
    await setLimit(users.ana, FOOD, "2026-12", 100_000);
    await spend(users.ana, FOOD, 10_000, { date: "2026-12-01" });
    await spend(users.ana, FOOD, 10_000, { date: "2026-12-31" });
    await spend(users.ana, FOOD, 90_000, { date: "2026-11-30" });
    await spend(users.ana, FOOD, 90_000, { date: "2027-01-01" });
    await spend(users.ana, FOOD, 90_000, { status: "planned" });
    await spend(users.ana, FOOD, 90_000, { type: "income" });

    expect(rowOf((await list(users.ana)).items, FOOD)?.spentCents).toBe(20_000);
  });

  it("show a category without a budget with what was spent and no limit", async () => {
    await spend(users.ana, HOUSING, 30_000);

    expect(rowOf((await list(users.ana)).items, HOUSING)).toMatchObject({
      limitCents: null,
      spentCents: 30_000,
      remainingCents: null,
      percent: null,
      state: "none",
    });
  });

  it("report an exceeded budget with a negative remaining", async () => {
    await setLimit(users.ana, FOOD, "2026-12", 10_000);
    await spend(users.ana, FOOD, 12_000);

    expect(rowOf((await list(users.ana)).items, FOOD)).toMatchObject({
      remainingCents: -2_000,
      percent: 120,
      state: "exceeded",
    });
  });

  it("list active categories, hide the income one unless used, keep archived ones that are in use", async () => {
    const created = await call("POST", "/categories", { ...users.ana, body: { name: "Pets" } });
    const { id: pets } = (await created.json()) as { id: string };
    const archived = await call("POST", "/categories", { ...users.ana, body: { name: "Gym" } });
    const { id: gym } = (await archived.json()) as { id: string };
    await setLimit(users.ana, gym, "2026-12", 5_000);
    await call("PATCH", `/categories/${gym}`, { ...users.ana, body: { archived: true } });
    const unused = await call("POST", "/categories", { ...users.ana, body: { name: "Old" } });
    await call("PATCH", `/categories/${((await unused.json()) as { id: string }).id}`, {
      ...users.ana,
      body: { archived: true },
    });

    const ids = (await list(users.ana)).items.map((item) => item.categoryId);

    expect(ids).toContain(FOOD);
    expect(ids).toContain(pets);
    expect(ids).toContain(gym);
    expect(ids).not.toContain(INCOME);
    expect(ids).toHaveLength(7 + 2); // 7 system without income + Pets + Gym
  });

  it("do not leak between users", async () => {
    await setLimit(users.ana, FOOD, "2026-12", 100_000);
    await spend(users.ana, FOOD, 40_000);

    expect(rowOf((await list(users.bia)).items, FOOD)).toMatchObject({
      limitCents: null,
      spentCents: 0,
    });
    expect((await setLimit(users.bia, FOOD, "2026-12", 1_000)).status).toBe(200);
    expect(rowOf((await list(users.ana)).items, FOOD)?.limitCents).toBe(100_000);
  });

  it("cannot be set on another user's category, or on one that does not exist", async () => {
    const created = await call("POST", "/categories", { ...users.ana, body: { name: "Pets" } });
    const { id } = (await created.json()) as { id: string };

    expect((await setLimit(users.bia, id, "2026-12", 1_000)).status).toBe(404);
    expect((await setLimit(users.ana, MISSING, "2026-12", 1_000)).status).toBe(404);
  });

  it("cannot be created on an archived category, but one already set can be changed", async () => {
    const created = await call("POST", "/categories", { ...users.ana, body: { name: "Pets" } });
    const { id } = (await created.json()) as { id: string };
    await setLimit(users.ana, id, "2026-12", 1_000);
    await call("PATCH", `/categories/${id}`, { ...users.ana, body: { archived: true } });

    expect((await setLimit(users.ana, id, "2026-12", 2_000)).status).toBe(200);
    const response = await setLimit(users.ana, id, "2027-01", 2_000);
    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({ error: { code: "CONFLICT" } });
  });

  it.each([0, -1, 1.5, "100", null, 2_147_483_648])("refuse a limit of %s", async (limit) => {
    const response = await setLimit(users.ana, FOOD, "2026-12", limit);

    expect(response.status).toBe(400);
    expect(await db.budget.count()).toBe(0);
  });

  it.each(["2026-13", "2026-00", "2026-1", "0000-01", "2026-12-01", "december"])(
    "refuse the month %s",
    async (month) => {
      expect((await setLimit(users.ana, FOOD, month, 1_000)).status).toBe(400);
      expect((await call("GET", `/budgets?month=${month}`, users.ana)).status).toBe(400);
    },
  );

  it("require a month to list, refuse an unknown field and a malformed category id", async () => {
    expect((await call("GET", "/budgets", users.ana)).status).toBe(400);
    const extra = await call("PUT", `/budgets/${FOOD}/2026-12`, {
      ...users.ana,
      body: { limitCents: 1_000, userId: "x" },
    });
    expect(extra.status).toBe(400);
    expect((await setLimit(users.ana, "not-a-uuid", "2026-12", 1_000)).status).toBe(400);
  });

  it("go away with the category's owner", async () => {
    await setLimit(users.ana, FOOD, "2026-12", 100_000);
    await db.user.delete({ where: { id: users.ana.id } });

    expect(await db.budget.count()).toBe(0);
  });
});
