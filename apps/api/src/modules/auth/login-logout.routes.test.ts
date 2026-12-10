import { afterAll, afterEach, beforeEach, describe, expect, it } from "vitest";
import { startApp } from "../../../test/app";
import { request, sessionFrom } from "../../../test/client";
import { testDatabaseUrl } from "../../../test/database-url";
import { createPrismaClient } from "../../lib/prisma";

const db = createPrismaClient(testDatabaseUrl());
const input = { email: "ana@example.com", password: "correct-horse-battery" };
let app: Awaited<ReturnType<typeof startApp>>;

const register = async () => sessionFrom(await post("/auth/register", { body: input }));
const login = (body: unknown = input) => post("/auth/login", { body });
const post = (path: string, options?: Parameters<typeof request>[3]) =>
  request(app.url, "POST", path, options);

// A fresh app per test starts with empty rate limit counters.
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

describe("POST /auth/login", () => {
  it("returns the user and starts a session with a protected cookie", async () => {
    await register();

    const response = await login({ ...input, email: " ANA@example.com" });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      id: expect.any(String),
      email: input.email,
      locale: "en",
      currency: "BRL",
      openingBalanceCents: 0,
    });
    const cookie = response.headers.get("set-cookie") ?? "";
    for (const attribute of ["__Host-session=", "HttpOnly", "Secure", "SameSite=Lax"]) {
      expect(cookie).toContain(attribute);
    }
    expect(response.headers.get("x-csrf-token")).toBeTruthy();
    expect(await db.session.count()).toBe(2);
  });

  it("answers a wrong password and an unknown email in exactly the same way", async () => {
    await register();

    const wrongPassword = await login({ ...input, password: "wrong-password" });
    const unknownEmail = await login({ ...input, email: "nobody@example.com" });

    const expected = { error: { code: "INVALID_CREDENTIALS", message: "Invalid credentials" } };
    for (const response of [wrongPassword, unknownEmail]) {
      expect(response.status).toBe(401);
      expect(await response.json()).toEqual(expected);
      expect(response.headers.get("set-cookie")).toBeNull();
    }
  });

  it("does not reveal the password rules to a failed login", async () => {
    await register();

    const response = await login({ ...input, password: "x" });

    expect(response.status).toBe(401);
  });

  it("rejects an invalid body", async () => {
    const response = await login({ email: input.email });

    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ error: { code: "VALIDATION_ERROR" } });
  });

  it("replaces the session the browser already had", async () => {
    const previous = await register();

    await post("/auth/login", { body: input, token: previous.token });

    expect(await db.session.count()).toBe(1);
  });

  it("clears the expired sessions of the user", async () => {
    await register();
    await db.session.updateMany({ data: { expiresAt: new Date(Date.now() - 1000) } });

    await login();

    expect(await db.session.count()).toBe(1);
  });

  it("returns FORBIDDEN for a non-ASCII token of the right length", async () => {
    const { token } = await register();

    const response = await post("/auth/logout", { token, csrfToken: "é".repeat(43) });

    expect(response.status).toBe(403);
  });
});

describe("POST /auth/logout", () => {
  it("deletes the session on the server and clears the cookie", async () => {
    const session = await register();

    const response = await post("/auth/logout", session);

    expect(response.status).toBe(204);
    expect(response.headers.get("set-cookie")).toMatch(
      /^__Host-session=;.*Expires=Thu, 01 Jan 1970/,
    );
    expect(await db.session.count()).toBe(0);
    expect((await post("/auth/logout", session)).status).toBe(401);
  });

  it("keeps the other sessions of the user", async () => {
    await register();
    const second = sessionFrom(await login());

    await post("/auth/logout", second);

    expect(await db.session.count()).toBe(1);
  });

  it.each([
    ["no cookie", undefined],
    ["an unknown session", "unknown"],
    ["a malformed value", "%E0%A4%A"],
  ])("returns UNAUTHORIZED with %s", async (_case, token) => {
    const response = await post("/auth/logout", { token });

    expect(response.status).toBe(401);
    expect(await response.json()).toMatchObject({ error: { code: "UNAUTHORIZED" } });
  });

  it("finds the session among other cookies", async () => {
    const { token, csrfToken } = await register();

    const response = await post("/auth/logout", {
      csrfToken,
      headers: { Cookie: `theme=dark; __Host-session=${token}; other` },
    });

    expect(response.status).toBe(204);
  });

  it("rejects an expired session and deletes it", async () => {
    const session = await register();
    await db.session.updateMany({ data: { expiresAt: new Date(Date.now() - 1000) } });

    expect((await post("/auth/logout", session)).status).toBe(401);
    expect(await db.session.count()).toBe(0);
  });

  it.each([
    ["without a CSRF token", undefined],
    ["with a wrong CSRF token", "wrong"],
  ])("returns FORBIDDEN %s and keeps the session", async (_case, csrfToken) => {
    const { token } = await register();

    const response = await post("/auth/logout", { token, csrfToken });

    expect(response.status).toBe(403);
    expect(await response.json()).toMatchObject({ error: { code: "FORBIDDEN" } });
    expect(await db.session.count()).toBe(1);
  });
});
