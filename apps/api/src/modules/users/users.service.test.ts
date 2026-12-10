import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { ZodError } from "zod";
import { testDatabaseUrl } from "../../../test/database-url";
import { verifyPassword } from "../../lib/password";
import { createPrismaClient } from "../../lib/prisma";
import { createUser, findUserByEmail } from "./users.service";

const db = createPrismaClient(testDatabaseUrl());
const input = { email: "ana@example.com", password: "correct-horse-battery" };
const publicFields = ["currency", "email", "id", "locale", "openingBalanceCents"];

beforeEach(async () => {
  await db.user.deleteMany();
});

afterAll(async () => {
  await db.$disconnect();
});

describe("createUser", () => {
  it("persists the user and returns only its public fields", async () => {
    const user = await createUser(db, input);

    expect(Object.keys(user).sort()).toEqual(publicFields);
    expect(await db.user.count({ where: { id: user.id, email: input.email } })).toBe(1);
  });

  it("stores a hash of the password, never the password", async () => {
    const { id } = await createUser(db, input);

    const { passwordHash } = await db.user.findUniqueOrThrow({
      where: { id },
      select: { passwordHash: true },
    });

    expect(passwordHash).not.toContain(input.password);
    expect(await verifyPassword(passwordHash, input.password)).toBe(true);
  });

  it("stores the email normalized", async () => {
    const { id } = await createUser(db, { ...input, email: "  Ana@Example.COM " });

    const stored = await db.user.findUniqueOrThrow({ where: { id } });

    expect(stored.email).toBe("ana@example.com");
  });

  it("rejects an email already used, whatever its case", async () => {
    await createUser(db, input);

    await expect(createUser(db, { ...input, email: "ANA@example.com" })).rejects.toMatchObject({
      status: 409,
      code: "EMAIL_ALREADY_USED",
      details: undefined,
    });
    expect(await db.user.count()).toBe(1);
  });

  it("creates only one user when the same email is registered concurrently", async () => {
    const results = await Promise.allSettled([createUser(db, input), createUser(db, input)]);

    expect(results.map((result) => result.status).sort()).toEqual(["fulfilled", "rejected"]);
    expect(results.find((result) => result.status === "rejected")?.reason).toMatchObject({
      code: "EMAIL_ALREADY_USED",
    });
    expect(await db.user.count()).toBe(1);
  });

  it.each([
    ["an invalid email", { ...input, email: "ana" }],
    ["a short password", { ...input, password: "short" }],
    ["an unknown field", { ...input, openingBalanceCents: 100 }],
  ])("rejects %s without writing", async (_case, invalid) => {
    await expect(createUser(db, invalid)).rejects.toBeInstanceOf(ZodError);
    expect(await db.user.count()).toBe(0);
  });
});

describe("findUserByEmail", () => {
  it("finds the user whatever the case of the email, without the hash", async () => {
    const created = await createUser(db, input);

    const found = await findUserByEmail(db, " ANA@Example.com ");

    expect(found).toEqual(created);
    expect(found).not.toHaveProperty("passwordHash");
  });

  it("returns null for an unknown email", async () => {
    expect(await findUserByEmail(db, "nobody@example.com")).toBeNull();
  });

  it("rejects an invalid email", async () => {
    await expect(findUserByEmail(db, "ana")).rejects.toBeInstanceOf(ZodError);
  });
});
