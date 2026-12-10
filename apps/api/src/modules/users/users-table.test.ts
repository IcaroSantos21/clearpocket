import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { testDatabaseUrl } from "../../../test/database-url";
import { createPrismaClient } from "../../lib/prisma";

const db = createPrismaClient(testDatabaseUrl());
const data = { email: "ana@example.com", passwordHash: "not-a-real-hash" };

beforeEach(async () => {
  await db.user.deleteMany();
});

afterAll(async () => {
  await db.$disconnect();
});

describe("users table", () => {
  it("applies the defaults of a new user", async () => {
    const user = await db.user.create({ data });

    expect(user).toMatchObject({
      email: "ana@example.com",
      locale: "en",
      currency: "BRL",
      openingBalanceCents: 0,
    });
  });

  it("rejects a second user with the same email", async () => {
    await db.user.create({ data });

    await expect(db.user.create({ data })).rejects.toMatchObject({ code: "P2002" });
  });

  it("rejects an email that is not lowercase", async () => {
    await expect(db.user.create({ data: { ...data, email: "Ana@example.com" } })).rejects.toThrow(
      "users_email_lowercase_check",
    );
  });

  it("leaves the password hash out of query results by default", async () => {
    await db.user.create({ data });

    const user = await db.user.findUniqueOrThrow({ where: { email: data.email } });

    expect(user).not.toHaveProperty("passwordHash");
  });
});
