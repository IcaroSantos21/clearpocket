import { createHash } from "node:crypto";
import { Writable } from "node:stream";
import { afterAll, afterEach, beforeEach, describe, expect, it } from "vitest";
import { startApp } from "../../../test/app";
import { testDatabaseUrl } from "../../../test/database-url";
import { createLogger } from "../../lib/logger";
import { createPrismaClient } from "../../lib/prisma";

const db = createPrismaClient(testDatabaseUrl());
const input = { email: "ana@example.com", password: "correct-horse-battery" };
let logs = "";
const logger = createLogger(
  new Writable({
    write(chunk, _encoding, done) {
      logs += chunk;
      done();
    },
  }),
  "info",
);
let app: Awaited<ReturnType<typeof startApp>>;

const register = (body: unknown, headers: Record<string, string> = {}) =>
  fetch(`${app.url}/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });

const cookieToken = (response: Response) =>
  /^__Host-session=([^;]+)/.exec(response.headers.get("set-cookie") ?? "")?.[1] ?? "";

// A fresh app per test starts with empty rate limit counters.
beforeEach(async () => {
  await db.user.deleteMany();
  app = await startApp({ db, logger });
  logs = "";
});

afterEach(async () => {
  await app.close();
});

afterAll(async () => {
  await db.$disconnect();
});

describe("POST /auth/register", () => {
  it("creates the account with the defaults of a new user", async () => {
    const response = await register({ ...input, email: " Ana@Example.COM " });

    expect(response.status).toBe(201);
    const body = await response.json();
    expect(body).toEqual({
      id: expect.any(String),
      email: "ana@example.com",
      locale: "en",
      currency: "BRL",
      openingBalanceCents: 0,
    });
  });

  it("starts a session with a protected cookie and a CSRF token", async () => {
    const response = await register(input);

    const cookie = response.headers.get("set-cookie") ?? "";
    expect(cookie).toMatch(/^__Host-session=[\w-]{43};/);
    for (const attribute of ["Path=/", "HttpOnly", "Secure", "SameSite=Lax", "Expires="]) {
      expect(cookie).toContain(attribute);
    }
    const csrfToken = response.headers.get("x-csrf-token");
    expect(csrfToken).toMatch(/^[\w-]{43}$/);

    const session = await db.session.findFirstOrThrow();
    const token = cookieToken(response);
    expect(session.id).toBe(createHash("sha256").update(token).digest("hex"));
    expect(session.csrfToken).toBe(csrfToken);
    const days = (session.expiresAt.getTime() - Date.now()) / 86_400_000;
    expect(days).toBeGreaterThan(29.9);
    expect(days).toBeLessThanOrEqual(30);
  });

  it("never logs the password, the session id or the CSRF token", async () => {
    const response = await register(input);
    await response.text();

    expect(logs).toContain("/auth/register");
    expect(logs).not.toContain(input.password);
    expect(logs).not.toContain(cookieToken(response));
    expect(logs).not.toContain(response.headers.get("x-csrf-token"));
  });

  it("returns EMAIL_ALREADY_USED for a duplicate email, without a session", async () => {
    await register(input);

    const response = await register({ ...input, email: "ANA@example.com" });

    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({ error: { code: "EMAIL_ALREADY_USED" } });
    expect(response.headers.get("set-cookie")).toBeNull();
    expect(await db.session.count()).toBe(1);
  });

  it("returns a validation error code for a weak password", async () => {
    const response = await register({ ...input, password: "short" });

    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({
      error: { code: "VALIDATION_ERROR", details: [{ field: "password", code: "too_small" }] },
    });
    expect(await db.user.count()).toBe(0);
  });

  it("rejects unknown fields", async () => {
    const response = await register({ ...input, openingBalanceCents: 100 });

    expect(response.status).toBe(400);
    expect(await db.user.count()).toBe(0);
  });

  it("rejects malformed JSON", async () => {
    const response = await register("{");

    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({
      error: { details: [{ code: "INVALID_JSON" }] },
    });
  });

  it("ignores a body that is not sent as JSON", async () => {
    const response = await register(`email=${input.email}&password=${input.password}`, {
      "Content-Type": "application/x-www-form-urlencoded",
    });

    expect(response.status).toBe(400);
    expect(await db.user.count()).toBe(0);
  });
});
