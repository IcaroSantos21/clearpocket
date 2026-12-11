import { SYSTEM_CATEGORY_KEYS } from "@clearpocket/shared";
import { afterAll, afterEach, beforeEach, describe, expect, it } from "vitest";
import { startApp } from "../../../test/app";
import { request } from "../../../test/client";
import { testDatabaseUrl } from "../../../test/database-url";
import { createTwoUsers } from "../../../test/users";
import { createPrismaClient } from "../../lib/prisma";

interface Category {
  id: string;
  key: string | null;
  name: string | null;
  archivedAt: string | null;
}

const db = createPrismaClient(testDatabaseUrl());
let app: Awaited<ReturnType<typeof startApp>>;
let users: Awaited<ReturnType<typeof createTwoUsers>>;

const call = (method: string, path: string, options?: Parameters<typeof request>[3]) =>
  request(app.url, method, path, options);

const list = async (as: Parameters<typeof request>[3], query = "") => {
  const response = await call("GET", `/categories${query}`, as);
  expect(response.status).toBe(200);
  return ((await response.json()) as { items: Category[] }).items;
};

const create = async (as: Parameters<typeof request>[3], name: string) => {
  const response = await call("POST", "/categories", { ...as, body: { name } });
  expect(response.status).toBe(201);
  return (await response.json()) as Category;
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

describe("system categories", () => {
  it("come with a clean database, with a key and no name", async () => {
    const items = await list(users.ana);

    expect(items.map((item) => item.key)).toEqual([...SYSTEM_CATEGORY_KEYS]);
    expect(items.every((item) => item.name === null && item.archivedAt === null)).toBe(true);
  });

  it.each([{ name: "Groceries" }, { archived: true }])("reject the change %o", async (body) => {
    const [food] = await list(users.ana);

    const response = await call("PATCH", `/categories/${String(food?.id)}`, { ...users.ana, body });

    expect(response.status).toBe(403);
    expect(await response.json()).toMatchObject({ error: { code: "FORBIDDEN" } });
  });
});

describe("custom categories", () => {
  it("are created with a trimmed name and listed after the system ones", async () => {
    const pets = await create(users.ana, "  Pets ");
    await create(users.ana, "Books");

    expect(pets).toEqual({ id: pets.id, key: null, name: "Pets", archivedAt: null });
    const items = await list(users.ana);
    expect(items.slice(SYSTEM_CATEGORY_KEYS.length).map((item) => item.name)).toEqual([
      "Books",
      "Pets",
    ]);
  });

  it("are renamed", async () => {
    const pets = await create(users.ana, "Pets");

    const response = await call("PATCH", `/categories/${pets.id}`, {
      ...users.ana,
      body: { name: "Pet care" },
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ id: pets.id, name: "Pet care" });
  });

  it("are archived, hidden from the list unless asked for, and restored", async () => {
    const pets = await create(users.ana, "Pets");
    const path = `/categories/${pets.id}`;

    const archived = (await (
      await call("PATCH", path, { ...users.ana, body: { archived: true } })
    ).json()) as Category;
    expect(archived.archivedAt).not.toBeNull();
    expect((await list(users.ana)).map((item) => item.id)).not.toContain(pets.id);
    expect(await list(users.ana, "?includeArchived=true")).toContainEqual(archived);

    // Archiving again keeps the original date.
    const again = await call("PATCH", path, { ...users.ana, body: { archived: true } });
    expect(await again.json()).toEqual(archived);

    const restored = await call("PATCH", path, { ...users.ana, body: { archived: false } });
    expect(await restored.json()).toMatchObject({ archivedAt: null });
  });

  it("cannot repeat a name of the same user", async () => {
    await create(users.ana, "Pets");
    const books = await create(users.ana, "Books");

    const created = await call("POST", "/categories", { ...users.ana, body: { name: "Pets" } });
    const renamed = await call("PATCH", `/categories/${books.id}`, {
      ...users.ana,
      body: { name: "Pets" },
    });

    for (const response of [created, renamed]) {
      expect(response.status).toBe(409);
      expect(await response.json()).toMatchObject({ error: { code: "CONFLICT" } });
    }
    await create(users.bia, "Pets");
  });
});

describe("isolation", () => {
  it("hides one user's categories from another, who cannot change them", async () => {
    const pets = await create(users.ana, "Pets");

    const response = await call("PATCH", `/categories/${pets.id}`, {
      ...users.bia,
      body: { name: "Mine" },
    });

    expect(response.status).toBe(404);
    expect(await response.json()).toMatchObject({ error: { code: "NOT_FOUND" } });
    expect((await list(users.bia, "?includeArchived=true")).map((item) => item.id)).not.toContain(
      pets.id,
    );
    expect(await list(users.ana)).toContainEqual(pets);
  });
});

describe("validation", () => {
  it.each([
    ["an empty name", { name: "   " }, "name"],
    ["a long name", { name: "a".repeat(51) }, "name"],
    ["a control character", { name: "a\u0000b" }, "name"],
    ["an unknown field", { name: "Pets", userId: "x" }, ""],
  ])("rejects %s", async (_case, body, field) => {
    const response = await call("POST", "/categories", { ...users.ana, body });

    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({
      error: { code: "VALIDATION_ERROR", details: [{ field }] },
    });
  });

  it.each([
    ["PATCH", "/categories/not-a-uuid", { name: "Pets" }],
    ["PATCH", "/categories/0199a1b2-0000-7000-8000-000000000001", {}],
    ["GET", "/categories?includeArchived=yes", undefined],
  ])("rejects %s %s", async (method, path, body) => {
    const response = await call(method, path, { ...users.ana, body });

    expect(response.status).toBe(400);
    const { error } = (await response.json()) as {
      error: { code: string; details: { code: string }[] };
    };
    expect(error.code).toBe("VALIDATION_ERROR");
    // Only the codes the API contract lists.
    expect(error.details.map((detail) => detail.code)).not.toContain("custom");
  });
});
