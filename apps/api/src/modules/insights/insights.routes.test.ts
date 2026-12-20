import type { InsightsReport } from "@clearpocket/shared";
import { afterAll, afterEach, beforeEach, describe, expect, it } from "vitest";
import { startApp } from "../../../test/app";
import { request } from "../../../test/client";
import { testDatabaseUrl } from "../../../test/database-url";
import { createTwoUsers } from "../../../test/users";
import { createPrismaClient } from "../../lib/prisma";

const FOOD = "0199a1b2-0000-7000-8000-000000000001";
const PERIOD = "from=2026-12-01&to=2026-12-19";

type As = Parameters<typeof request>[3];

const db = createPrismaClient(testDatabaseUrl());
let app: Awaited<ReturnType<typeof startApp>>;
let users: Awaited<ReturnType<typeof createTwoUsers>>;

const call = (method: string, path: string, options?: As) =>
  request(app.url, method, path, options);

const spend = async (as: As, date: string, amountCents: number, changes: object = {}) => {
  const response = await call("POST", "/transactions", {
    ...as,
    body: {
      type: "expense",
      status: "posted",
      categoryId: FOOD,
      date,
      amountCents,
      description: "Market",
      ...changes,
    },
  });
  expect(response.status).toBe(201);
  return ((await response.json()) as { id: string }).id;
};

const insights = async (as: As, query = PERIOD) => {
  const response = await call("GET", `/insights?${query}`, as);
  expect(response.status).toBe(200);
  return (await response.json()) as InsightsReport;
};

beforeEach(async () => {
  await db.user.deleteMany();
  app = await startApp({ db });
  users = await createTwoUsers(app.url);
});

afterEach(async () => {
  await app.close();
});

afterAll(async () => {
  await db.$disconnect();
});

describe("GET /insights", () => {
  it("compares with the same days of the month before and shows what is behind it", async () => {
    await spend(users.ana, "2026-11-19", 20_000);
    await spend(users.ana, "2026-11-20", 90_000);
    const id = await spend(users.ana, "2026-12-19", 30_000);

    expect(await insights(users.ana)).toEqual({
      period: { from: "2026-12-01", to: "2026-12-19" },
      previousPeriod: { from: "2026-11-01", to: "2026-11-19" },
      items: [
        {
          code: "SPENDING_INCREASED",
          params: {
            categoryId: FOOD,
            currentCents: 30_000,
            previousCents: 20_000,
            increaseCents: 10_000,
            percent: 50,
            topTransactions: [
              { id, date: "2026-12-19", amountCents: 30_000, description: "Market" },
            ],
          },
        },
      ],
    });
  });

  it("counts only posted expenses", async () => {
    await spend(users.ana, "2026-12-02", 30_000, { status: "planned" });
    await spend(users.ana, "2026-12-02", 30_000, { type: "income" });

    expect((await insights(users.ana)).items).toEqual([]);
  });

  it("never looks at another user's transactions", async () => {
    await spend(users.ana, "2026-12-02", 30_000);

    expect((await insights(users.bia)).items).toEqual([]);
  });

  it.each([
    "",
    "from=2026-12-01",
    "from=2026-12-19&to=2026-12-01",
    "from=2025-01-01&to=2026-12-01",
    "from=2026-02-30&to=2026-03-01",
    "from=1000-01-01&to=1000-01-31",
    `${PERIOD}&userId=1`,
  ])("refuses '%s'", async (query) => {
    expect((await call("GET", `/insights?${query}`, users.ana)).status).toBe(400);
  });
});
