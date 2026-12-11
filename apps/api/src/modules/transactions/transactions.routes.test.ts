import { afterAll, afterEach, beforeEach, describe, expect, it } from "vitest";
import { startApp } from "../../../test/app";
import { request } from "../../../test/client";
import { testDatabaseUrl } from "../../../test/database-url";
import { createTwoUsers } from "../../../test/users";
import { createPrismaClient } from "../../lib/prisma";

const FOOD = "0199a1b2-0000-7000-8000-000000000001";
const HOUSING = "0199a1b2-0000-7000-8000-000000000003";
const MISSING = "0199a1b2-0000-7000-8000-00000000ffff";

interface Transaction {
  id: string;
  categoryId: string;
  date: string;
  description: string;
}

const db = createPrismaClient(testDatabaseUrl());
let app: Awaited<ReturnType<typeof startApp>>;
let users: Awaited<ReturnType<typeof createTwoUsers>>;

const call = (method: string, path: string, options?: Parameters<typeof request>[3]) =>
  request(app.url, method, path, options);

const lunch = {
  type: "expense",
  status: "posted",
  amountCents: 4590,
  date: "2026-12-08",
  categoryId: FOOD,
  description: "Lunch",
};

const create = async (as: Parameters<typeof request>[3], changes: object = {}) => {
  const response = await call("POST", "/transactions", { ...as, body: { ...lunch, ...changes } });
  expect(response.status).toBe(201);
  return (await response.json()) as Transaction;
};

const createCategory = async (as: Parameters<typeof request>[3], name: string) => {
  const response = await call("POST", "/categories", { ...as, body: { name } });
  expect(response.status).toBe(201);
  return ((await response.json()) as { id: string }).id;
};

const archive = (as: Parameters<typeof request>[3], id: string) =>
  call("PATCH", `/categories/${id}`, { ...as, body: { archived: true } });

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

describe("transactions", () => {
  it("are created and read back, with a calendar date and amounts in cents", async () => {
    const created = await create(users.ana);

    expect(created).toEqual({ ...lunch, id: created.id, recurringRuleId: null });
    const response = await call("GET", `/transactions/${created.id}`, users.ana);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(created);
  });

  it("have an empty description when none is sent", async () => {
    const created = await create(users.ana, { description: undefined });

    expect(created.description).toBe("");
  });

  it("change only the fields sent", async () => {
    const created = await create(users.ana, { status: "planned" });

    const response = await call("PATCH", `/transactions/${created.id}`, {
      ...users.ana,
      body: { status: "posted", date: "2027-01-05" },
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ...created, status: "posted", date: "2027-01-05" });
  });

  it("are deleted", async () => {
    const created = await create(users.ana);
    const path = `/transactions/${created.id}`;

    expect((await call("DELETE", path, users.ana)).status).toBe(204);

    expect((await call("GET", path, users.ana)).status).toBe(404);
    expect((await call("DELETE", path, users.ana)).status).toBe(404);
  });
});

describe("category of a transaction", () => {
  it("must exist and be a system one or the user's own", async () => {
    const foreign = await createCategory(users.bia, "Bia's");
    const own = await create(users.ana);

    for (const categoryId of [foreign, MISSING]) {
      const created = await call("POST", "/transactions", {
        ...users.ana,
        body: { ...lunch, categoryId },
      });
      const moved = await call("PATCH", `/transactions/${own.id}`, {
        ...users.ana,
        body: { categoryId },
      });
      for (const response of [created, moved]) {
        expect(response.status).toBe(404);
        expect(await response.json()).toMatchObject({ error: { code: "NOT_FOUND" } });
      }
    }
  });

  it("cannot be an archived one, but older transactions stay editable in it", async () => {
    const pets = await createCategory(users.ana, "Pets");
    const old = await create(users.ana, { categoryId: pets });
    const other = await create(users.ana);
    await archive(users.ana, pets);

    const created = await call("POST", "/transactions", {
      ...users.ana,
      body: { ...lunch, categoryId: pets },
    });
    const moved = await call("PATCH", `/transactions/${other.id}`, {
      ...users.ana,
      body: { categoryId: pets },
    });
    for (const response of [created, moved]) {
      expect(response.status).toBe(409);
      expect(await response.json()).toMatchObject({ error: { code: "CONFLICT" } });
    }

    // A form sends every field back, including the category it already had.
    const edited = await call("PATCH", `/transactions/${old.id}`, {
      ...users.ana,
      body: { categoryId: pets, description: "Vet" },
    });
    expect(edited.status).toBe(200);
  });

  it("does not stop the account from being deleted", async () => {
    const pets = await createCategory(users.ana, "Pets");
    await create(users.ana, { categoryId: pets });

    await db.user.delete({ where: { id: users.ana.id } });

    expect(await db.transaction.count()).toBe(0);
  });
});

describe("isolation", () => {
  it("does not let one user read, change or delete another's transaction", async () => {
    const created = await create(users.ana, { categoryId: HOUSING });
    const path = `/transactions/${created.id}`;

    const responses = [
      await call("GET", path, users.bia),
      await call("PATCH", path, { ...users.bia, body: { description: "Mine" } }),
      await call("DELETE", path, users.bia),
    ];

    for (const response of responses) {
      expect(response.status).toBe(404);
      expect(await response.json()).toMatchObject({ error: { code: "NOT_FOUND" } });
    }
    expect(await (await call("GET", path, users.ana)).json()).toEqual(created);
  });
});

describe("validation", () => {
  it.each([
    ["a zero amount", { amountCents: 0 }, "amountCents", "too_small"],
    ["a negative amount", { amountCents: -1 }, "amountCents", "too_small"],
    ["a fraction of a cent", { amountCents: 10.5 }, "amountCents", "invalid_type"],
    ["an amount over the limit", { amountCents: 2_147_483_648 }, "amountCents", "too_big"],
    ["a timestamp", { date: "2026-12-08T10:00:00Z" }, "date", "invalid_format"],
    ["a day that does not exist", { date: "2027-02-29" }, "date", "invalid_format"],
    ["the year zero", { date: "0000-01-01" }, "date", "invalid_format"],
    ["an unknown type", { type: "transfer" }, "type", "invalid_value"],
    ["an unknown status", { status: "paid" }, "status", "invalid_value"],
    ["a long description", { description: "a".repeat(201) }, "description", "too_big"],
    ["a control character", { description: "a\u0000b" }, "description", "invalid_format"],
    ["an owner in the body", { userId: MISSING }, "", "unrecognized_keys"],
  ])("rejects %s", async (_case, changes, field, code) => {
    const response = await call("POST", "/transactions", {
      ...users.ana,
      body: { ...lunch, ...changes },
    });

    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({
      error: { code: "VALIDATION_ERROR", details: [{ field, code }] },
    });
  });

  it("rejects an update with nothing to change", async () => {
    const created = await create(users.ana);

    const response = await call("PATCH", `/transactions/${created.id}`, {
      ...users.ana,
      body: {},
    });

    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ error: { details: [{ code: "too_small" }] } });
  });

  it("rejects an id that is not a UUID", async () => {
    expect((await call("GET", "/transactions/1", users.ana)).status).toBe(400);
  });
});
