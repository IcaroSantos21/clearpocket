import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "./password";

const password = "correct-horse-battery";

describe("hashPassword", () => {
  it("returns an argon2id hash that does not contain the password", async () => {
    const hash = await hashPassword(password);

    expect(hash).toMatch(/^\$argon2id\$/);
    expect(hash).not.toContain(password);
  });

  it("salts each hash", async () => {
    expect(await hashPassword(password)).not.toBe(await hashPassword(password));
  });
});

describe("verifyPassword", () => {
  it("accepts the right password", async () => {
    expect(await verifyPassword(await hashPassword(password), password)).toBe(true);
  });

  it("rejects a wrong password", async () => {
    expect(await verifyPassword(await hashPassword(password), "wrong-password")).toBe(false);
  });
});
