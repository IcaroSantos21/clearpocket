import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { apiError, categories, json, stubApi, user } from "../../../test/api";
import { renderApp } from "../../../test/render";

const FOOD = String(categories[0]?.id);
const HOUSING = String(categories[1]?.id);
const PETS = String(categories[2]?.id);
const loggedIn = () => json(200, user, { "X-CSRF-Token": "token-1" });

const row = (categoryIndex: number, fields: object) => ({
  category: categories[categoryIndex],
  categoryId: categories[categoryIndex]?.id,
  limitCents: null,
  spentCents: 0,
  remainingCents: null,
  percent: null,
  state: "none",
  ...fields,
});

const december = {
  month: "2026-12",
  items: [
    row(0, {
      limitCents: 100_000,
      spentCents: 30_000,
      remainingCents: 70_000,
      percent: 30,
      state: "ok",
    }),
    row(1, {
      limitCents: 100_000,
      spentCents: 85_000,
      remainingCents: 15_000,
      percent: 85,
      state: "nearLimit",
    }),
    row(2, {
      limitCents: 10_000,
      spentCents: 12_000,
      remainingCents: -2_000,
      percent: 120,
      state: "exceeded",
    }),
    row(3, { spentCents: 4_500 }),
  ],
};

const open = async (
  path = "/budgets?month=2026-12",
  handlers: Parameters<typeof stubApi>[0] = {},
) => {
  const api = stubApi({
    "GET /auth/me": loggedIn,
    "GET /budgets": () => json(200, december),
    ...handlers,
  });
  const view = renderApp(path);
  await screen.findByRole("heading", { name: "Budgets" });
  await screen.findByText("Food");
  return { api, ...view };
};

const card = (name: string) =>
  within(screen.getByRole("heading", { name }).closest("li") as HTMLElement);

describe("budgets screen", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"], now: new Date(2026, 11, 15) });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("shows spent against the limit with a progress bar for each category", async () => {
    await open();

    const food = card("Food");
    expect(food.getByText("R$300.00 of R$1,000.00")).toBeTruthy();
    expect(food.getByText("R$700.00 left")).toBeTruthy();
    const bar = food.getByRole("progressbar", { name: "Food" });
    expect(bar.getAttribute("aria-valuenow")).toBe("30");
    expect(bar.getAttribute("aria-valuetext")).toBe("30% used");
    expect(food.queryByText("Near limit")).toBeNull();
  });

  it("warns at 80% and again above 100%, in words and not only in color", async () => {
    await open();

    expect(card("Housing").getByText("Near limit")).toBeTruthy();
    expect(card("Housing").getByRole("progressbar").getAttribute("aria-valuenow")).toBe("85");
    expect(card("Pets").getByText("Exceeded")).toBeTruthy();
    expect(card("Pets").getByText("R$20.00 over")).toBeTruthy();
    // The bar stops at full; the text carries the excess.
    expect(card("Pets").getByRole("progressbar").getAttribute("aria-valuenow")).toBe("100");
    expect(card("Pets").getByRole("progressbar").getAttribute("aria-valuetext")).toBe("120% used");
  });

  it("shows a category without a limit with what was spent and no bar", async () => {
    await open();

    const gym = card("Old gym (archived)");
    expect(gym.getByText("No limit set. Spent R$45.00.")).toBeTruthy();
    expect(gym.queryByRole("progressbar")).toBeNull();
    expect(gym.getByRole("button", { name: "Set limit for Old gym" })).toBeTruthy();
  });

  it("starts at the current month and moves between months, keeping it in the address", async () => {
    const { api, actor, router } = await open("/budgets", {
      "GET /budgets": (_body, query) => json(200, { ...december, month: query.get("month") }),
    });
    expect(api.calls("GET /budgets")[0]?.query.get("month")).toBe("2026-12");
    expect(screen.getByText("December 2026")).toBeTruthy();

    await actor.click(screen.getByRole("button", { name: "Next month" }));
    await screen.findByText("January 2027");
    expect(router.state.location.search).toBe("?month=2027-01");
    await waitFor(() =>
      expect(api.calls("GET /budgets").at(-1)?.query.get("month")).toBe("2027-01"),
    );

    await actor.click(screen.getByRole("button", { name: "Previous month" }));
    await actor.click(screen.getByRole("button", { name: "Previous month" }));
    await screen.findByText("November 2026");
  });

  it("goes across a year boundary backwards", async () => {
    const { actor } = await open("/budgets?month=2027-01");

    await actor.click(screen.getByRole("button", { name: "Previous month" }));

    await screen.findByText("December 2026");
  });

  it("ignores a month typed into the address that is not one", async () => {
    await open("/budgets?month=2026-13");

    expect(screen.getByText("December 2026")).toBeTruthy();
  });

  it("edits the limit in place and reloads the consumption", async () => {
    const path = `PUT /budgets/${FOOD}/2026-12`;
    const { api, actor } = await open(undefined, {
      [path]: () => json(200, { categoryId: FOOD, month: "2026-12", limitCents: 50_000 }),
    });

    await actor.click(screen.getByRole("button", { name: "Edit limit for Food" }));
    const field = screen.getByLabelText<HTMLInputElement>("Monthly limit for Food");
    expect(field.value).toContain("1,000.00");
    await actor.clear(field);
    await actor.type(field, "500");
    api.handlers["GET /budgets"] = () =>
      json(200, {
        ...december,
        items: [
          row(0, {
            limitCents: 50_000,
            spentCents: 30_000,
            remainingCents: 20_000,
            percent: 60,
            state: "ok",
          }),
        ],
      });
    await actor.click(screen.getByRole("button", { name: "Save" }));

    await screen.findByText("R$200.00 left");
    expect(api.calls(path)[0]?.body).toEqual({ limitCents: 500 });
    expect(screen.queryByLabelText("Monthly limit for Food")).toBeNull();
  });

  it("sets the first limit of a category that has none", async () => {
    const path = `PUT /budgets/${HOUSING}/2026-12`;
    expect(PETS).not.toBe(HOUSING);
    const { api, actor } = await open(undefined, {
      [path]: () => json(200, { categoryId: HOUSING, month: "2026-12", limitCents: 100 }),
      "GET /budgets": () =>
        json(200, { ...december, items: [row(1, { spentCents: 0 }), december.items[0]] }),
    });
    await screen.findByText("Housing");

    await actor.click(screen.getByRole("button", { name: "Set limit for Housing" }));
    await actor.type(screen.getByLabelText("Monthly limit for Housing"), "100");
    await actor.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => expect(api.calls(path)).toHaveLength(1));
    expect(api.calls(path)[0]?.body).toEqual({ limitCents: 100 });
  });

  it("refuses a limit of zero without calling the API, and cancel closes the editor", async () => {
    const path = `PUT /budgets/${FOOD}/2026-12`;
    const { api, actor } = await open(undefined, { [path]: () => json(200, {}) });

    await actor.click(screen.getByRole("button", { name: "Edit limit for Food" }));
    await actor.clear(screen.getByLabelText("Monthly limit for Food"));
    await actor.click(screen.getByRole("button", { name: "Save" }));

    expect(await screen.findByText("Enter a limit greater than zero.")).toBeTruthy();
    expect(api.calls(path)).toHaveLength(0);

    await actor.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByLabelText("Monthly limit for Food")).toBeNull();
  });

  it("shows a failure to save and keeps the editor open", async () => {
    const { actor } = await open(undefined, {
      [`PUT /budgets/${FOOD}/2026-12`]: () => apiError(409, "CONFLICT"),
    });

    await actor.click(screen.getByRole("button", { name: "Edit limit for Food" }));
    await actor.click(screen.getByRole("button", { name: "Save" }));

    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(screen.getByLabelText("Monthly limit for Food")).toBeTruthy();
  });

  it("explains a failure to load and tries again", async () => {
    let isDown = true;
    stubApi({
      "GET /auth/me": loggedIn,
      "GET /budgets": () => (isDown ? apiError(403, "FORBIDDEN") : json(200, december)),
    });
    const { actor } = renderApp("/budgets?month=2026-12");

    expect(await screen.findByRole("alert")).toBeTruthy();
    isDown = false;
    await actor.click(screen.getByRole("button", { name: "Try again" }));

    await screen.findByText("Food");
    expect(screen.queryByRole("alert")).toBeNull();
  });
});
