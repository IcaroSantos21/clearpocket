import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { apiError, categories, json, stubApi, user } from "../../../test/api";
import { renderApp } from "../../../test/render";

const FOOD = String(categories[0]?.id);
const HOUSING = String(categories[1]?.id);
const loggedIn = () => json(200, user, { "X-CSRF-Token": "token-1" });

const rent = {
  id: "0199a1b2-0000-7000-8000-000000000301",
  categoryId: HOUSING,
  type: "expense",
  amountCents: 150_000,
  description: "Rent",
  frequency: "monthly",
  dueDay: 5,
  startDate: "2026-01-01",
  endDate: null,
};
const salary = {
  ...rent,
  id: "0199a1b2-0000-7000-8000-000000000302",
  type: "income",
  amountCents: 500_000,
  description: "Salary",
  dueDay: 30,
};
const gym = {
  ...rent,
  id: "0199a1b2-0000-7000-8000-000000000303",
  categoryId: FOOD,
  amountCents: 9_000,
  description: "Gym",
  frequency: "weekly",
  dueDay: 3,
  endDate: "2026-11-30",
};

const occurrence = (r: typeof rent, originalDate: string, changes: object = {}) => ({
  ruleId: r.id,
  originalDate,
  date: originalDate,
  categoryId: r.categoryId,
  type: r.type,
  amountCents: r.amountCents,
  description: r.description,
  edited: false,
  skipped: false,
  ...changes,
});

const upcoming = [
  occurrence(rent, "2027-01-05"),
  occurrence(salary, "2026-12-30", { edited: true, amountCents: 520_000 }),
];

const open = async (handlers: Parameters<typeof stubApi>[0] = {}) => {
  const api = stubApi({
    "GET /auth/me": loggedIn,
    "GET /recurring-rules": () => json(200, { items: [rent, salary, gym] }),
    "GET /recurring-rules/occurrences": () => json(200, { items: upcoming }),
    ...handlers,
  });
  const view = renderApp("/recurring");
  await screen.findByRole("heading", { name: "Recurring items" });
  await screen.findByText("Your rules");
  await screen.findByText("Gym");
  return { api, ...view };
};

const region = (name: string) => within(screen.getByRole("region", { name }));

describe("recurring items screen", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"], now: new Date(2026, 11, 15) });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("asks for the next 90 days from today", async () => {
    const { api } = await open();

    await waitFor(() => expect(api.calls("GET /recurring-rules/occurrences")).toHaveLength(1));
    const query = api.calls("GET /recurring-rules/occurrences")[0]?.query;
    expect([query?.get("from"), query?.get("to")]).toEqual(["2026-12-15", "2027-03-15"]);
  });

  it("tells income from expense by sign and word, not by color alone", async () => {
    await open();
    const next = region("Next 90 days");

    await next.findByText("−R$1,500.00");
    expect(next.getByText("+R$5,200.00")).toBeTruthy();
    expect(next.getByText("Expense")).toBeTruthy();
    expect(next.getByText("Income")).toBeTruthy();
    expect(next.getByText("Edited")).toBeTruthy();
  });

  it("lists the rules with how often they fall and whether they ended", async () => {
    await open();
    const rules = region("Your rules");

    expect(rules.getByText("Monthly, day 5")).toBeTruthy();
    expect(rules.getByText("Weekly, on Wednesday")).toBeTruthy();
    expect(rules.getByText("Ended")).toBeTruthy();
  });

  it("shows empty states and explains a failure to load", async () => {
    stubApi({
      "GET /auth/me": loggedIn,
      "GET /recurring-rules": () => json(200, { items: [] }),
      "GET /recurring-rules/occurrences": () => json(200, { items: [] }),
    });
    renderApp("/recurring");

    expect(await screen.findByText("You have no recurring items yet.")).toBeTruthy();
    expect(screen.getByText("Nothing is due in this period.")).toBeTruthy();
  });

  it("offers to try again when it cannot load", async () => {
    let isDown = true;
    stubApi({
      "GET /auth/me": loggedIn,
      "GET /recurring-rules": () =>
        isDown ? apiError(403, "FORBIDDEN") : json(200, { items: [rent] }),
      "GET /recurring-rules/occurrences": () => json(200, { items: [] }),
    });
    const { actor } = renderApp("/recurring");

    expect(await screen.findByRole("alert")).toBeTruthy();
    isDown = false;
    await actor.click(screen.getByRole("button", { name: "Try again" }));

    await region("Your rules").findByText("Rent");
  });

  it("creates a monthly rule", async () => {
    const { api, actor } = await open({
      "POST /recurring-rules": () => json(201, rent),
    });

    await actor.click(screen.getByRole("button", { name: "New recurring item" }));
    const dialog = within(screen.getByRole("dialog", { name: "New recurring item" }));
    await actor.type(dialog.getByLabelText("Amount"), "150000");
    await actor.clear(dialog.getByLabelText("Day of the month"));
    await actor.type(dialog.getByLabelText("Day of the month"), "5");
    await actor.clear(dialog.getByLabelText("Starts on"));
    await actor.type(dialog.getByLabelText("Starts on"), "2027-01-01");
    await actor.selectOptions(dialog.getByLabelText("Category"), "Housing");
    await actor.type(dialog.getByLabelText("Description"), "Rent");
    await actor.click(dialog.getByRole("button", { name: "Save" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(api.calls("POST /recurring-rules")[0]?.body).toEqual({
      type: "expense",
      amountCents: 150_000,
      categoryId: HOUSING,
      description: "Rent",
      frequency: "monthly",
      dueDay: 5,
      startDate: "2027-01-01",
      endDate: null,
    });
  });

  it("asks for a weekday, not a day of the month, in a weekly rule", async () => {
    const { api, actor } = await open({ "POST /recurring-rules": () => json(201, gym) });

    await actor.click(screen.getByRole("button", { name: "New recurring item" }));
    const dialog = within(screen.getByRole("dialog"));
    await actor.type(dialog.getByLabelText("Day of the month"), "15");
    await actor.selectOptions(dialog.getByLabelText("Frequency"), "Weekly");

    expect(dialog.queryByLabelText("Day of the month")).toBeNull();
    await actor.selectOptions(dialog.getByLabelText("Weekday"), "Friday");
    await actor.type(dialog.getByLabelText("Amount"), "9000");
    await actor.selectOptions(dialog.getByLabelText("Category"), "Food");
    await actor.click(dialog.getByRole("button", { name: "Save" }));

    await waitFor(() => expect(api.calls("POST /recurring-rules")).toHaveLength(1));
    expect(api.calls("POST /recurring-rules")[0]?.body).toMatchObject({
      frequency: "weekly",
      dueDay: 5,
    });
  });

  it("explains what is missing or wrong, without calling the API", async () => {
    const { api, actor } = await open();

    await actor.click(screen.getByRole("button", { name: "New recurring item" }));
    const dialog = within(screen.getByRole("dialog"));
    await actor.type(dialog.getByLabelText("Ends on"), "2020-01-01");
    await actor.click(dialog.getByRole("button", { name: "Save" }));

    expect(await dialog.findByText("Enter an amount greater than zero.")).toBeTruthy();
    expect(dialog.getByText("Choose a category.")).toBeTruthy();
    expect(dialog.getByText("The end cannot be before the start.")).toBeTruthy();
    expect(api.calls("POST /recurring-rules")).toHaveLength(0);
  });

  it("ends a rule by giving it an end date", async () => {
    const path = `PATCH /recurring-rules/${rent.id}`;
    const { api, actor } = await open({ [path]: () => json(200, rent) });

    await actor.click(screen.getByRole("button", { name: "Edit rule Rent" }));
    const dialog = within(screen.getByRole("dialog", { name: "Edit recurring item" }));
    await dialog.findByRole("option", { name: "Housing" });
    await actor.type(dialog.getByLabelText("Ends on"), "2026-12-31");
    await actor.click(dialog.getByRole("button", { name: "Save" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(api.calls(path)[0]?.body).toMatchObject({ endDate: "2026-12-31", dueDay: 5 });
  });

  it("deletes a rule only after a confirmation", async () => {
    const path = `DELETE /recurring-rules/${rent.id}`;
    const { api, actor } = await open({ [path]: () => json(204) });
    await actor.click(screen.getByRole("button", { name: "Edit rule Rent" }));
    const dialog = within(screen.getByRole("dialog"));

    await actor.click(dialog.getByRole("button", { name: "Delete" }));
    expect(api.calls(path)).toHaveLength(0);
    await actor.click(dialog.getByRole("button", { name: "Yes, delete" }));

    await waitFor(() => expect(api.calls(path)).toHaveLength(1));
  });

  it("skips one occurrence without touching the rule", async () => {
    const path = `PATCH /recurring-rules/${rent.id}/occurrences/2027-01-05`;
    const { api, actor } = await open({
      [path]: () => json(200, occurrence(rent, "2027-01-05", { skipped: true })),
    });
    const next = region("Next 90 days");
    await next.findByText("−R$1,500.00");

    api.handlers["GET /recurring-rules/occurrences"] = () => json(200, { items: [upcoming[1]] });
    await actor.click(next.getByRole("button", { name: "Skip Rent (this occurrence only)" }));

    await waitFor(() => expect(next.queryByText("−R$1,500.00")).toBeNull());
    expect(api.calls(path)[0]?.body).toEqual({ skipped: true });
    expect(api.calls(`PATCH /recurring-rules/${rent.id}`)).toHaveLength(0);
  });

  it("edits one occurrence and sends only what changed", async () => {
    const path = `PATCH /recurring-rules/${rent.id}/occurrences/2027-01-05`;
    const { api, actor } = await open({
      [path]: () => json(200, occurrence(rent, "2027-01-05", { amountCents: 99_900 })),
    });
    const next = region("Next 90 days");
    await next.findByText("−R$1,500.00");

    await actor.click(next.getByRole("button", { name: "Edit Rent (this occurrence only)" }));
    const dialog = within(screen.getByRole("dialog", { name: "Edit this occurrence" }));
    expect(dialog.getByLabelText<HTMLInputElement>("Amount").value).toBe("R$1,500.00");
    await actor.clear(dialog.getByLabelText("Amount"));
    await actor.type(dialog.getByLabelText("Amount"), "99900");
    await actor.click(dialog.getByRole("button", { name: "Save" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(api.calls(path)[0]?.body).toEqual({ amountCents: 99_900 });
  });

  it("closes without calling the API when nothing changed in an occurrence", async () => {
    const path = `PATCH /recurring-rules/${rent.id}/occurrences/2027-01-05`;
    const { api, actor } = await open({ [path]: () => json(200, {}) });
    const next = region("Next 90 days");
    await next.findByText("−R$1,500.00");

    await actor.click(next.getByRole("button", { name: "Edit Rent (this occurrence only)" }));
    await actor.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Save" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(api.calls(path)).toHaveLength(0);
  });

  it("shows why an occurrence could not be changed", async () => {
    const path = `PATCH /recurring-rules/${rent.id}/occurrences/2027-01-05`;
    const { actor } = await open({ [path]: () => apiError(404, "NOT_FOUND") });
    const next = region("Next 90 days");
    await next.findByText("−R$1,500.00");

    await actor.click(next.getByRole("button", { name: "Skip Rent (this occurrence only)" }));

    expect((await screen.findByRole("alert")).textContent).toContain("could not find");
  });
});

describe("marking an occurrence as posted", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"], now: new Date(2026, 11, 15) });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  const route = `POST /recurring-rules/${rent.id}/occurrences/2027-01-05/post`;

  it("confirms the amount and date, paying today when it is early", async () => {
    const { api, actor } = await open({ [route]: () => json(201, {}) });

    await actor.click(screen.getByRole("button", { name: "Mark as posted: Rent" }));
    const dialog = within(screen.getByRole("dialog"));
    expect(dialog.getByLabelText("Date")).toHaveProperty("value", "2026-12-15");
    await actor.click(dialog.getByRole("button", { name: "Mark as posted" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(api.calls(route)[0]?.body).toEqual({ amountCents: 150_000, date: "2026-12-15" });
  });

  it("says why it could not be posted and stays open", async () => {
    const { actor } = await open({ [route]: () => apiError(409, "CONFLICT") });

    await actor.click(screen.getByRole("button", { name: "Mark as posted: Rent" }));
    const dialog = within(screen.getByRole("dialog"));
    await actor.click(dialog.getByRole("button", { name: "Mark as posted" }));

    const alert = await dialog.findByRole("alert");
    expect(alert.textContent).toBe("This conflicts with existing data.");
  });
});
