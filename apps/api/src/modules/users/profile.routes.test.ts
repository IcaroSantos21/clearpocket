import { afterAll, afterEach, beforeEach, describe, expect, it } from "vitest";
import { startApp } from "../../../test/app";
import { request, sessionFrom } from "../../../test/client";
import { testDatabaseUrl } from "../../../test/database-url";
import { createPrismaClient } from "../../lib/prisma";

const db = createPrismaClient(testDatabaseUrl());
let app: Awaited<ReturnType<typeof startApp>>;
let session: ReturnType<typeof sessionFrom>;

const signUp = async (email: string) =>
  sessionFrom(
    await request(app.url, "POST", "/auth/register", {
      body: { email, password: "correct-horse-battery" },
    }),
  );

const patch = (body: unknown, as: Partial<typeof session> = session) =>
  request(app.url, "PATCH", "/me", { ...as, body });

const stored = (email: string) => db.user.findUniqueOrThrow({ where: { email } });

beforeEach(async () => {
  await db.user.deleteMany();
  app = await startApp({ db });
  session = await signUp("ana@example.com");
});

afterEach(async () => {
  await app.close();
});

afterAll(async () => {
  await db.$disconnect();
});

describe("PATCH /me", () => {
  it("updates the settings and returns the public user", async () => {
    const changes = { locale: "pt-BR", currency: "USD", openingBalanceCents: 120_000 };

    const response = await patch(changes);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      id: expect.any(String),
      email: "ana@example.com",
      ...changes,
    });
    expect(await stored("ana@example.com")).toMatchObject(changes);
  });

  it("changes only the fields sent", async () => {
    await patch({ openingBalanceCents: -2_147_483_647 });

    await patch({ locale: "pt-BR" });

    expect(await stored("ana@example.com")).toMatchObject({
      locale: "pt-BR",
      currency: "BRL",
      openingBalanceCents: -2_147_483_647,
    });
  });

  it.each([
    [{ locale: "pt" }, "locale", "invalid_value"],
    [{ currency: "brl" }, "currency", "invalid_format"],
    [{ openingBalanceCents: 10.5 }, "openingBalanceCents", "invalid_type"],
    [{ openingBalanceCents: "100" }, "openingBalanceCents", "invalid_type"],
    [{ openingBalanceCents: null }, "openingBalanceCents", "invalid_type"],
    [{ openingBalanceCents: 2_147_483_648 }, "openingBalanceCents", "too_big"],
    [{ openingBalanceCents: -2_147_483_648 }, "openingBalanceCents", "too_small"],
    [{ email: "other@example.com" }, "", "unrecognized_keys"],
    [{ locale: "en", id: "0199a1b2-0000-7000-8000-00000000a001" }, "", "unrecognized_keys"],
    [{}, "", "too_small"],
  ])("rejects %j without changing the user", async (body, field, code) => {
    const before = await stored("ana@example.com");

    const response = await patch(body);

    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({
      error: { code: "VALIDATION_ERROR", details: [{ field, code }] },
    });
    expect(await stored("ana@example.com")).toEqual(before);
  });

  it("only changes the user of the session", async () => {
    const bia = await signUp("bia@example.com");

    await patch({ openingBalanceCents: 500 }, bia);

    expect((await stored("bia@example.com")).openingBalanceCents).toBe(500);
    expect((await stored("ana@example.com")).openingBalanceCents).toBe(0);
  });

  it("requires a session", async () => {
    expect((await patch({ locale: "en" }, {})).status).toBe(401);
  });

  it("requires the CSRF token of that session", async () => {
    const bia = await signUp("bia@example.com");

    const response = await patch(
      { locale: "pt-BR" },
      { token: session.token, csrfToken: bia.csrfToken },
    );

    expect(response.status).toBe(403);
    expect((await stored("ana@example.com")).locale).toBe("en");
  });
});
