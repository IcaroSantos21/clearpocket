import { describe, expect, it } from "vitest";
import { json, stubApi } from "../../test/api";
import { apiFetch } from "./api-client";

describe("apiFetch CSRF token", () => {
  it("sends the token it received on writes, and not on reads", async () => {
    const api = stubApi({
      "GET /auth/me": () => json(200, {}, { "X-CSRF-Token": "token-1" }),
      "GET /health": () => json(200, {}),
      "PATCH /me": () => json(200, {}),
    });

    await apiFetch("/auth/me");
    await apiFetch("/health");
    await apiFetch("/me", { method: "PATCH", body: "{}" });

    expect(api.calls("GET /health")[0]?.headers.has("X-CSRF-Token")).toBe(false);
    expect(api.calls("PATCH /me")[0]?.headers.get("X-CSRF-Token")).toBe("token-1");
    expect(api.calls("PATCH /me")[0]?.headers.get("Content-Type")).toBe("application/json");
  });
});
