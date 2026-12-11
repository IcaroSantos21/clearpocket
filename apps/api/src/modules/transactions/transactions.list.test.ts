import { afterAll, afterEach, beforeEach, describe, expect, it } from "vitest";
import { startApp } from "../../../test/app";
import { request } from "../../../test/client";
import { testDatabaseUrl } from "../../../test/database-url";
import { createTwoUsers } from "../../../test/users";
import { createPrismaClient } from "../../lib/prisma";

const FOOD = "0199a1b2-0000-7000-8000-000000000001";
const HOUSING = "0199a1b2-0000-7000-8000-000000000003";

interface Page {
  items: { description: string }[];
  page: number;
  pageSize: number;
  total: number;
}

const db = createPrismaClient(testDatabaseUrl());
let app: Awaited<ReturnType<typeof startApp>>;
let users: Awaited<ReturnType<typeof createTwoUsers>>;

const create = async (as: Parameters<typeof request>[3], changes: object) => {
  const body = {
    type: "expense",
    status: "posted",
    amountCents: 100,
    date: "2026-12-01",
    categoryId: FOOD,
    ...changes,
  };
  const response = await request(app.url, "POST", "/transactions", { ...as, body });
  expect(response.status).toBe(201);
};

const list = async (query = "", as: Parameters<typeof request>[3] = users.ana) => {
  const response = await request(app.url, "GET", `/transactions${query}`, as);
  expect(response.status).toBe(200);
  return (await response.json()) as Page;
};

const names = async (query = "") => (await list(query)).items.map((item) => item.description);

beforeEach(async () => {
  await db.user.deleteMany();
  app = await startApp({ db });
  users = await createTwoUsers(app.url);
  // Created in this order on purpose: it differs from the order by date.
  await create(users.ana, { description: "lunch", date: "2026-12-08" });
  await create(users.ana, { description: "rent", date: "2026-12-05", categoryId: HOUSING });
  await create(users.ana, { description: "salary", date: "2026-12-30", type: "income" });
  await create(users.ana, { description: "bill", date: "2026-12-05", status: "planned" });
  await create(users.bia, { description: "bia's", date: "2026-12-08" });
});

afterEach(async () => {
  await app.close();
});

afterAll(async () => {
  await db.$disconnect();
});

describe("GET /transactions", () => {
  it("lists only the user's own, newest date first, then newest created", async () => {
    const page = await list();

    expect(page).toMatchObject({ page: 1, pageSize: 20, total: 4 });
    expect(page.items.map((item) => item.description)).toEqual(["salary", "lunch", "bill", "rent"]);
  });

  it.each([
    ["?from=2026-12-08", ["salary", "lunch"]],
    ["?to=2026-12-05", ["bill", "rent"]],
    ["?from=2026-12-05&to=2026-12-08", ["lunch", "bill", "rent"]],
    [`?categoryId=${HOUSING}`, ["rent"]],
    ["?type=income", ["salary"]],
    ["?status=planned", ["bill"]],
    ["?type=expense&status=posted&from=2026-12-06", ["lunch"]],
  ])("filters with %s", async (query, expected) => {
    expect(await names(query)).toEqual(expected);
  });

  it("paginates, counting every item that matches", async () => {
    const second = await list("?page=2&pageSize=3");
    const past = await list("?page=3&pageSize=3");

    expect(second).toMatchObject({ page: 2, pageSize: 3, total: 4 });
    expect(second.items.map((item) => item.description)).toEqual(["rent"]);
    expect(past).toMatchObject({ items: [], total: 4 });
  });

  it("does not reach another user through a category filter", async () => {
    expect(await list(`?categoryId=${FOOD}`, users.bia)).toMatchObject({ total: 1 });
  });

  it.each([
    ["page=0", "page"],
    ["page=1000001", "page"],
    ["page=1.5", "page"],
    ["pageSize=101", "pageSize"],
    ["from=2026-12-32", "from"],
    ["from=2026-12-08&to=2026-12-07", "to"],
    ["categoryId=food", "categoryId"],
    ["type=expense&type=income", "type"],
    ["userId=x", ""],
  ])("rejects ?%s", async (query, field) => {
    const response = await request(app.url, "GET", `/transactions?${query}`, users.ana);

    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({
      error: { code: "VALIDATION_ERROR", details: [{ field }] },
    });
  });
});
