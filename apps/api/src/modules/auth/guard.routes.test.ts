import { afterAll, afterEach, beforeEach, describe, expect, it } from "vitest";
import { startApp } from "../../../test/app";
import { request, sessionFrom } from "../../../test/client";
import { testDatabaseUrl } from "../../../test/database-url";
import { createPrismaClient } from "../../lib/prisma";

const db = createPrismaClient(testDatabaseUrl());
const input = { email: "ana@example.com", password: "correct-horse-battery" };
const wrong = { ...input, password: "wrong-password" };
let app: Awaited<ReturnType<typeof startApp>>;

const call = (method: string, path: string, options?: Parameters<typeof request>[3]) =>
  request(app.url, method, path, options);
const register = (body: unknown = input) => call("POST", "/auth/register", { body });
const login = (body: unknown = input) => call("POST", "/auth/login", { body });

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

describe("GET /auth/me", () => {
  it("returns the current user and the CSRF token of the session", async () => {
    const registered = await register();
    const user = await registered.json();
    const session = sessionFrom(registered);

    const response = await call("GET", "/auth/me", { token: session.token });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(user);
    expect(response.headers.get("x-csrf-token")).toBe(session.csrfToken);
    expect(response.headers.get("cache-control")).toBe("no-store");
  });

  it("returns the user of the session, not another one", async () => {
    await register();
    const bia = sessionFrom(await register({ ...input, email: "bia@example.com" }));

    const response = await call("GET", "/auth/me", bia);

    expect(await response.json()).toMatchObject({ email: "bia@example.com" });
  });

  it.each([undefined, "unknown"])("returns 401 with the session %j", async (token) => {
    const response = await call("GET", "/auth/me", { token });

    expect(response.status).toBe(401);
    expect(await response.json()).toMatchObject({ error: { code: "UNAUTHORIZED" } });
  });
});

describe("rate limiting", () => {
  const expectRateLimited = async (response: Response) => {
    expect(response.status).toBe(429);
    expect(await response.json()).toMatchObject({ error: { code: "RATE_LIMITED" } });
    expect(response.headers.get("retry-after")).toBeTruthy();
  };

  it("blocks login after 10 failures, even with the right password", async () => {
    await register();
    for (let attempt = 0; attempt < 10; attempt++) {
      expect((await login(wrong)).status).toBe(401);
    }

    await expectRateLimited(await login());
  });

  it("does not count successful logins", async () => {
    await register();

    for (let attempt = 0; attempt < 12; attempt++) {
      expect((await login()).status).toBe(200);
    }
  });

  it("blocks the sixth registration within an hour", async () => {
    for (let i = 0; i < 5; i++) {
      expect((await register({ ...input, email: `user${i}@example.com` })).status).toBe(201);
    }

    await expectRateLimited(await register());
    expect(await db.user.count()).toBe(5);
  });
});

describe.each(["/auth/register", "/auth/login"])("origin check on %s", (path) => {
  const send = (headers: Record<string, string>) => call("POST", path, { body: input, headers });

  it.each([
    ["a cross-site request", { "Sec-Fetch-Site": "cross-site" }],
    ["a request from a sibling subdomain", { "Sec-Fetch-Site": "same-site" }],
    ["a foreign Origin", { Origin: "https://evil.example" }],
    ["an opaque Origin", { Origin: "null" }],
  ])("rejects %s", async (_case, headers) => {
    const response = await send(headers);

    expect(response.status).toBe(403);
    expect(await response.json()).toMatchObject({ error: { code: "FORBIDDEN" } });
    expect(response.headers.get("set-cookie")).toBeNull();
    expect(await db.user.count()).toBe(0);
  });

  it("accepts a same-origin request, even through a proxy that rewrites Host", async () => {
    const response = await send({
      "Sec-Fetch-Site": "same-origin",
      Origin: "http://localhost:5173",
    });

    expect(response.status).not.toBe(403);
  });

  it("accepts an Origin matching the host when the browser sends no fetch metadata", async () => {
    const response = await send({ Origin: new URL(app.url).origin });

    expect(response.status).not.toBe(403);
  });
});

describe("security headers", () => {
  it("sets the helmet headers and no CORS permission", async () => {
    const response = await call("GET", "/health", {
      headers: { Origin: "https://evil.example" },
    });

    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    expect(response.headers.get("strict-transport-security")).toBeTruthy();
    expect(response.headers.get("content-security-policy")).toBeTruthy();
    expect(response.headers.get("access-control-allow-origin")).toBeNull();
    expect(response.headers.get("x-powered-by")).toBeNull();
  });
});
