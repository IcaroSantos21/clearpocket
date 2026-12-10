import { emailSchema, registerRequestSchema } from "@clearpocket/shared";
import { describe, expect, it } from "vitest";

const valid = { email: "ana@example.com", password: "correct-horse-battery" };
const emailOfLength = (length: number) =>
  `${"a".repeat(64)}@${"b".repeat(63)}.${"c".repeat(63)}.${"d".repeat(length - 197)}.com`;

it("builds emails of the requested length", () => {
  expect(emailOfLength(254)).toHaveLength(254);
});

describe("emailSchema", () => {
  it("lowercases the email", () => {
    expect(emailSchema.parse("Ana.Silva@Example.COM")).toBe("ana.silva@example.com");
  });

  it("trims surrounding spaces", () => {
    expect(emailSchema.parse("  ana@example.com \n")).toBe("ana@example.com");
  });

  it.each(["", "   ", "ana", "ana@", "@example.com", "a na@example.com"])("rejects %j", (email) => {
    expect(emailSchema.safeParse(email).success).toBe(false);
  });

  it("accepts 254 characters and rejects 255", () => {
    expect(emailSchema.safeParse(emailOfLength(254)).success).toBe(true);
    expect(emailSchema.safeParse(emailOfLength(255)).success).toBe(false);
  });
});

describe("registerRequestSchema", () => {
  it.each([8, 128])("accepts a password with %i characters", (length) => {
    const input = { ...valid, password: "x".repeat(length) };
    expect(registerRequestSchema.safeParse(input).success).toBe(true);
  });

  it.each([7, 129])("rejects a password with %i characters", (length) => {
    const input = { ...valid, password: "x".repeat(length) };
    expect(registerRequestSchema.safeParse(input).success).toBe(false);
  });

  it("keeps the password exactly as typed", () => {
    const password = "  MiXed Case  ";
    expect(registerRequestSchema.parse({ ...valid, password }).password).toBe(password);
  });

  it("rejects missing fields", () => {
    expect(registerRequestSchema.safeParse({}).success).toBe(false);
  });

  it("rejects unknown fields", () => {
    const input = { ...valid, openingBalanceCents: 100 };
    expect(registerRequestSchema.safeParse(input).success).toBe(false);
  });
});
