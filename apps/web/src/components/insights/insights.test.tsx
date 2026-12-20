import { screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { apiError, categories, json, stubApi, user } from "../../../test/api";
import { renderApp } from "../../../test/render";

const FOOD = String(categories[0]?.id);
const HOUSING = String(categories[1]?.id);

const transaction = (id: string, amountCents: number, description: string) => ({
  id,
  date: "2026-12-05",
  amountCents,
  description,
});

const report = {
  period: { from: "2026-12-01", to: "2026-12-19" },
  previousPeriod: { from: "2026-11-01", to: "2026-11-19" },
  items: [
    {
      code: "NEW_SPENDING",
      params: {
        categoryId: HOUSING,
        currentCents: 90_000,
        previousCents: 0,
        increaseCents: 90_000,
        percent: null,
        topTransactions: [transaction("a", 90_000, "Sofa")],
      },
    },
    {
      code: "SPENDING_INCREASED",
      params: {
        categoryId: FOOD,
        currentCents: 30_000,
        previousCents: 20_000,
        increaseCents: 10_000,
        percent: 50,
        topTransactions: [transaction("b", 20_000, "Market"), transaction("c", 10_000, "")],
      },
    },
  ],
};

const open = async (handlers: Parameters<typeof stubApi>[0] = {}, path = "/insights") => {
  const api = stubApi({
    "GET /auth/me": () => json(200, user, { "X-CSRF-Token": "token-1" }),
    "GET /insights": () => json(200, report),
    ...handlers,
  });
  const view = renderApp(path);
  await screen.findByRole("heading", { level: 1 });
  return { api, ...view };
};

const card = (name: string) => within(screen.getByRole("region", { name }));

describe("insights screen", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"], now: new Date(2026, 11, 19) });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("asks for the month so far and says what it is compared with", async () => {
    const { api } = await open();

    expect(await screen.findByText("Compared with Nov 1, 2026 to Nov 19, 2026.")).toBeTruthy();
    expect(api.calls("GET /insights")[0]?.query.toString()).toBe("from=2026-12-01&to=2026-12-19");
    expect(screen.getByText("2 categories grew more than usual.")).toBeTruthy();
  });

  it("explains each change with the transactions behind it", async () => {
    await open();
    const food = await screen.findByRole("region", { name: "Food" });

    await within(food).findByText("R$100.00 more than before (+50%): R$300.00, from R$200.00.");
    expect(card("Food").getByText("The 2 largest transactions")).toBeTruthy();
    expect(
      card("Food")
        .getAllByRole("listitem")
        .map((item) => item.textContent),
    ).toEqual(["MarketDec 5, 2026R$200.00", "FoodDec 5, 2026R$100.00"]);
    expect(card("Housing").getByText("New spending: R$900.00, with nothing before.")).toBeTruthy();
    expect(card("Housing").getByText("The transaction behind it")).toBeTruthy();
    expect(card("Food").getByRole("link", { name: "See all in Food" }).getAttribute("href")).toBe(
      `/transactions?categoryId=${FOOD}&type=expense&status=posted&from=2026-12-01&to=2026-12-19`,
    );
  });

  it("speaks Portuguese, plurals included", async () => {
    // The language of the profile wins once the session loads.
    await open({ "GET /auth/me": () => json(200, { ...user, locale: "pt-BR" }) });

    expect(await screen.findByText("2 categorias cresceram mais que o normal.")).toBeTruthy();
    expect(screen.getByText("As 2 maiores transações")).toBeTruthy();
  });

  it("says when nothing changed enough, and what enough is", async () => {
    await open({ "GET /insights": () => json(200, { ...report, items: [] }) });

    expect(
      await screen.findByText(
        "No category grew by more than 15% and more than R$50.00 in this period.",
      ),
    ).toBeTruthy();
  });

  it("keeps a chosen period in the address", async () => {
    const { api } = await open({}, "/insights?from=2026-10-01&to=2026-10-31");
    await screen.findByRole("region", { name: "Food" });

    expect(api.calls("GET /insights")[0]?.query.get("from")).toBe("2026-10-01");
    expect(screen.getByLabelText("From")).toHaveProperty("value", "2026-10-01");
  });

  it("does not ask for a period that ends before it starts", async () => {
    const { api } = await open({}, "/insights?from=2026-10-31&to=2026-10-01");

    expect((await screen.findByRole("alert")).textContent).toBe(
      "The end date is before the start date.",
    );
    expect(api.calls("GET /insights")).toHaveLength(0);
  });

  it("asks for a date when one is cleared", async () => {
    await open({}, "/insights?from=2026-10-01&to=");

    expect((await screen.findByRole("alert")).textContent).toBe("Choose a date.");
  });

  it("offers to try again when it cannot be loaded", async () => {
    await open({ "GET /insights": () => apiError(400, "VALIDATION_ERROR") });

    expect(await screen.findByRole("button", { name: "Try again" })).toBeTruthy();
  });
});
