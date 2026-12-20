import { afterAll, afterEach, beforeEach, describe, expect, it } from "vitest";
import { startApp } from "../../../test/app";
import { request, sessionFrom } from "../../../test/client";
import { testDatabaseUrl } from "../../../test/database-url";
import { createTwoUsers, TEST_PASSWORD } from "../../../test/users";
import { createPrismaClient } from "../../lib/prisma";

const db = createPrismaClient(testDatabaseUrl());
let app: Awaited<ReturnType<typeof startApp>>;

const call = (method: string, path: string, options?: Parameters<typeof request>[3]) =>
  request(app.url, method, path, options);

/** Every route that needs a session. A new protected route is added here. */
const protectedRoutes = [
  ["GET", "/auth/me"],
  ["POST", "/auth/logout"],
  ["PATCH", "/me"],
  ["GET", "/categories"],
  ["POST", "/categories"],
  ["PATCH", "/categories/0199a1b2-0000-7000-8000-000000000001"],
  ["GET", "/budgets?month=2026-12"],
  ["GET", "/dashboard/summary"],
  ["GET", "/dashboard/safe-to-spend"],
  ["GET", "/alerts"],
  ["GET", "/projection"],
  ["GET", "/insights?from=2026-12-01&to=2026-12-19"],
  ["PUT", "/budgets/0199a1b2-0000-7000-8000-000000000001/2026-12"],
  ["GET", "/recurring-rules"],
  ["GET", "/recurring-rules/occurrences?from=2026-12-01&to=2026-12-31"],
  ["POST", "/recurring-rules"],
  ["PATCH", "/recurring-rules/0199a1b2-0000-7000-8000-000000000001"],
  ["DELETE", "/recurring-rules/0199a1b2-0000-7000-8000-000000000001"],
  ["PATCH", "/recurring-rules/0199a1b2-0000-7000-8000-000000000001/occurrences/2026-12-05"],
  ["DELETE", "/recurring-rules/0199a1b2-0000-7000-8000-000000000001/occurrences/2026-12-05"],
  ["POST", "/recurring-rules/0199a1b2-0000-7000-8000-000000000001/occurrences/2026-12-05/post"],
  ["GET", "/transactions"],
  ["POST", "/transactions"],
  ["GET", "/transactions/0199a1b2-0000-7000-8000-000000000001"],
  ["PATCH", "/transactions/0199a1b2-0000-7000-8000-000000000001"],
  ["DELETE", "/transactions/0199a1b2-0000-7000-8000-000000000001"],
] as const;

beforeEach(async () => {
  await db.user.deleteMany();
  app = await startApp({ db });
});

afterEach(async () => {
  await app.close();
});

afterAll(async () => {
  await db.$disconnect();
});

describe("auth flow", () => {
  it("registers, reads itself, logs out and logs in again", async () => {
    const email = "ana@example.com";
    const registered = await call("POST", "/auth/register", {
      body: { email, password: TEST_PASSWORD },
    });
    const user = await registered.json();
    const first = sessionFrom(registered);
    expect(registered.status).toBe(201);

    expect(await (await call("GET", "/auth/me", first)).json()).toEqual(user);
    expect((await call("POST", "/auth/logout", first)).status).toBe(204);
    expect((await call("GET", "/auth/me", first)).status).toBe(401);

    const loggedIn = await call("POST", "/auth/login", {
      body: { email, password: TEST_PASSWORD },
    });
    const second = sessionFrom(loggedIn);
    expect(loggedIn.status).toBe(200);
    expect(second.token).not.toBe(first.token);
    expect(await (await call("GET", "/auth/me", second)).json()).toEqual(user);
  });
});

describe("request errors", () => {
  it.each([
    ["an oversized body", 413, "application/json", JSON.stringify({ email: "a".repeat(200_000) })],
    ["an unsupported charset", 415, "application/json; charset=latin1", "{}"],
  ])("answers %s with %i, not 500", async (_case, status, contentType, body) => {
    const response = await fetch(`${app.url}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": contentType },
      body,
    });

    expect(response.status).toBe(status);
    expect(await response.json()).toMatchObject({
      error: { code: "VALIDATION_ERROR", details: [{ code: "INVALID_BODY" }] },
    });
  });
});

describe("register with a live session", () => {
  it("revokes the session the browser already had", async () => {
    const { ana } = await createTwoUsers(app.url);

    await call("POST", "/auth/register", {
      token: ana.token,
      body: { email: "carla@example.com", password: TEST_PASSWORD },
    });

    expect((await call("GET", "/auth/me", ana)).status).toBe(401);
  });
});

describe("protected routes", () => {
  it.each(protectedRoutes)("%s %s without a cookie returns 401", async (method, path) => {
    const response = await call(method, path);

    expect(response.status).toBe(401);
    expect(await response.json()).toMatchObject({ error: { code: "UNAUTHORIZED" } });
  });
});

describe("user isolation", () => {
  it("shows each user only their own account", async () => {
    const { ana, bia } = await createTwoUsers(app.url);

    for (const { id, email, token } of [ana, bia]) {
      const response = await call("GET", "/auth/me", { token });
      expect(await response.json()).toMatchObject({ id, email });
    }
  });

  it("does not let the id in a request change another account", async () => {
    const { ana, bia } = await createTwoUsers(app.url);

    const response = await call("PATCH", "/me", {
      ...ana,
      body: { id: bia.id, openingBalanceCents: 100 },
    });

    expect(response.status).toBe(400);
    const stored = await db.user.findUniqueOrThrow({ where: { id: bia.id } });
    expect(stored.openingBalanceCents).toBe(0);
  });

  it("keeps the other user's data and session through a change and a logout", async () => {
    const { ana, bia } = await createTwoUsers(app.url);

    await call("PATCH", "/me", { ...ana, body: { openingBalanceCents: 100, locale: "pt-BR" } });
    await call("POST", "/auth/logout", ana);

    const response = await call("GET", "/auth/me", { token: bia.token });
    expect(await response.json()).toMatchObject({ openingBalanceCents: 0, locale: "en" });
  });

  it("does not accept one user's CSRF token with the other's session", async () => {
    const { ana, bia } = await createTwoUsers(app.url);

    const response = await call("POST", "/auth/logout", {
      token: ana.token,
      csrfToken: bia.csrfToken,
    });

    expect(response.status).toBe(403);
  });
});
