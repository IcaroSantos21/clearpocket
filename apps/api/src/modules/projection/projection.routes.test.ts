import type { Projection } from "@clearpocket/shared";
import { afterAll, afterEach, beforeEach, describe, expect, it } from "vitest";
import { startApp } from "../../../test/app";
import { request } from "../../../test/client";
import { testDatabaseUrl } from "../../../test/database-url";
import { createTwoUsers } from "../../../test/users";
import { createPrismaClient } from "../../lib/prisma";

const HOUSING = "0199a1b2-0000-7000-8000-000000000003";
const TODAY = "2026-12-10";

type As = Parameters<typeof request>[3];

const db = createPrismaClient(testDatabaseUrl());
let app: Awaited<ReturnType<typeof startApp>>;
let users: Awaited<ReturnType<typeof createTwoUsers>>;

const call = (method: string, path: string, options?: As) =>
  request(app.url, method, path, options);

const post = async (as: As, path: string, body: object) => {
  const response = await call("POST", path, { ...as, body });
  expect(response.status).toBe(201);
  return (await response.json()) as { id: string };
};

const projection = async (as: As, query = `today=${TODAY}`) => {
  const response = await call("GET", `/projection?${query}`, as);
  expect(response.status).toBe(200);
  return (await response.json()) as Projection;
};

const rent = {
  type: "expense",
  amountCents: 150_000,
  categoryId: HOUSING,
  description: "Rent",
  frequency: "monthly",
  dueDay: 20,
  startDate: "2026-01-01",
};

beforeEach(async () => {
  await db.user.deleteMany();
  app = await startApp({ db });
  users = await createTwoUsers(app.url);
  await call("PATCH", "/me", { ...users.ana, body: { openingBalanceCents: 100_000 } });
});

afterEach(async () => {
  await app.close();
});

afterAll(async () => {
  await db.$disconnect();
});

describe("GET /projection", () => {
  it("projects 30 days from the balance, with rules, planned items and assumptions", async () => {
    const { id } = await post(users.ana, "/recurring-rules", rent);
    await post(users.ana, "/transactions", {
      type: "income",
      status: "planned",
      amountCents: 20_000,
      categoryId: HOUSING,
      date: "2026-12-15",
    });

    const result = await projection(users.ana);

    expect(result.series).toHaveLength(31);
    expect(result.firstNegativeDate).toBe("2026-12-20");
    expect(result.series.at(-1)).toMatchObject({ date: "2027-01-09", balanceCents: -30_000 });
    expect(result.assumptions.map((item) => item.code)).toEqual([
      "WINDOW",
      "RECURRING_RULES_INCLUDED",
      "PLANNED_TRANSACTIONS_INCLUDED",
      "UNREGISTERED_BILLS_EXCLUDED",
    ]);
    expect(result.assumptions[1]?.params).toEqual({
      rules: [{ ruleId: id, categoryId: HOUSING, description: "Rent" }],
    });
  });

  it.each([60, 90, 365])("takes a window of %i days", async (days) => {
    const result = await projection(users.ana, `today=${TODAY}&days=${days}`);

    expect(result.series).toHaveLength(days + 1);
  });

  it("does not count an occurrence already posted", async () => {
    const { id } = await post(users.ana, "/recurring-rules", { ...rent, endDate: "2026-12-31" });
    await post(users.ana, `/recurring-rules/${id}/occurrences/2026-12-20/post`, {
      date: TODAY,
    });

    const result = await projection(users.ana);

    expect(result.series[0]?.balanceCents).toBe(-50_000);
    expect(result.series.at(-1)?.balanceCents).toBe(-50_000);
  });

  it("shows each user only their own money", async () => {
    await post(users.ana, "/recurring-rules", rent);

    const result = await projection(users.bia);

    expect(result.firstNegativeDate).toBeNull();
    expect(result.series.every((day) => day.balanceCents === 0)).toBe(true);
    expect(result.assumptions).toHaveLength(2);
  });

  it.each(["days=0", "days=366", "days=1.5", "days=abc", "today=2026-02-30", "userId=1"])(
    "refuses %s",
    async (query) => {
      expect((await call("GET", `/projection?${query}`, users.ana)).status).toBe(400);
    },
  );
});
