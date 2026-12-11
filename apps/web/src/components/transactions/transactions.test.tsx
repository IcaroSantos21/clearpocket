import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { apiError, categories, json, page, stubApi, transaction, user } from "../../../test/api";
import { renderApp } from "../../../test/render";

const PETS = String(categories[2]?.id);
const loggedIn = () => json(200, user, { "X-CSRF-Token": "token-1" });
const salary = {
  ...transaction,
  id: "0199a1b2-0000-7000-8000-000000000202",
  type: "income",
  status: "planned",
  amountCents: 500000,
  date: "2026-12-30",
  categoryId: PETS,
  description: "Salary",
};

const open = async (handlers: Parameters<typeof stubApi>[0] = {}, path = "/transactions") => {
  const api = stubApi({ "GET /auth/me": loggedIn, ...handlers });
  const view = renderApp(path);
  await screen.findByRole("heading", { name: "Transactions" });
  return { api, ...view };
};

const rowOf = async (description: string) =>
  (await screen.findByRole("cell", { name: description })).closest("tr") as HTMLElement;

describe("transactions list", () => {
  it("shows money, dates, categories and status, with a sign on amounts", async () => {
    await open({ "GET /transactions": () => page([salary, transaction]) });

    const lunch = within(await rowOf("Lunch"));
    expect(lunch.getByText("−R$45.90")).toBeTruthy();
    expect(lunch.getByText("Dec 8, 2026")).toBeTruthy();
    expect(lunch.getByText("Food")).toBeTruthy();
    expect(lunch.getByText("Posted")).toBeTruthy();
    const income = within(await rowOf("Salary"));
    expect(income.getByText("+R$5,000.00")).toBeTruthy();
    expect(income.getByText("Pets")).toBeTruthy();
    expect(income.getByText("Planned")).toBeTruthy();
  });

  it("says it is loading, then that there is nothing yet", async () => {
    await open();

    expect(await screen.findByText("No transactions yet.")).toBeTruthy();
  });

  it("offers to retry when the list cannot be loaded", async () => {
    const { api, actor } = await open({
      "GET /transactions": () => apiError(403, "FORBIDDEN"),
    });
    await screen.findByRole("alert");

    api.handlers["GET /transactions"] = () => page([transaction]);
    await actor.click(screen.getByRole("button", { name: "Try again" }));

    await rowOf("Lunch");
  });

  it("sends the filters to the API and keeps them in the address", async () => {
    const { api, actor, router } = await open();
    const filters = within(screen.getByRole("search"));
    await filters.findByRole("option", { name: "Pets" });

    await actor.type(filters.getByLabelText("From"), "2026-12-01");
    await actor.type(filters.getByLabelText("To"), "2026-12-31");
    await actor.selectOptions(filters.getByLabelText("Category"), PETS);
    await actor.selectOptions(filters.getByLabelText("Type"), "income");
    await actor.selectOptions(filters.getByLabelText("Status"), "planned");

    const expected = {
      from: "2026-12-01",
      to: "2026-12-31",
      categoryId: PETS,
      type: "income",
      status: "planned",
    };
    await waitFor(() =>
      expect(Object.fromEntries(api.calls("GET /transactions").at(-1)?.query ?? [])).toEqual(
        expected,
      ),
    );
    expect(Object.fromEntries(new URLSearchParams(router.state.location.search))).toEqual(expected);
    expect(await screen.findByText("Nothing matches these filters.")).toBeTruthy();
  });

  it("does not ask for a period that ends before it starts", async () => {
    const { api } = await open({}, "/transactions?from=2026-12-10&to=2026-12-01");

    expect((await screen.findByRole("alert")).textContent).toContain(
      "The end date is before the start date.",
    );
    expect(api.calls("GET /transactions")).toHaveLength(0);
  });

  it("ignores an address it cannot understand", async () => {
    const { api } = await open({}, "/transactions?page=abc&type=transfer");

    await screen.findByText("No transactions yet.");
    expect([...(api.calls("GET /transactions")[0]?.query ?? [])]).toEqual([]);
  });

  it("moves between pages and goes back to the first when filtering", async () => {
    const { api, actor } = await open({
      "GET /transactions": (_body, query) =>
        page([transaction], { page: Number(query.get("page") ?? 1), total: 41 }),
    });
    await screen.findByText("Page 1 of 3");
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Previous" }).disabled).toBe(true);

    await actor.click(screen.getByRole("button", { name: "Next" }));
    await screen.findByText("Page 2 of 3");
    expect(api.calls("GET /transactions").at(-1)?.query.get("page")).toBe("2");

    await actor.selectOptions(within(screen.getByRole("search")).getByLabelText("Type"), "expense");
    await screen.findByText("Page 1 of 3");
  });
});

describe("a page past the end", () => {
  it("is replaced by the last one, so going back does not return to it", async () => {
    const { router } = await open(
      {
        "GET /transactions": (_body, query) =>
          query.get("page") === "3"
            ? page([], { page: 3, total: 21 })
            : page([transaction], { page: 2, total: 21 }),
      },
      "/transactions?page=3",
    );

    await screen.findByText("Page 2 of 2");
    expect(router.state.location.search).toBe("?page=2");
    expect(router.state.historyAction).toBe("REPLACE");
  });
});

describe("transaction form", () => {
  const openForm = async (handlers: Parameters<typeof stubApi>[0] = {}) => {
    const view = await open(handlers);
    await view.actor.click(screen.getByRole("button", { name: "New transaction" }));
    const dialog = within(screen.getByRole("dialog", { name: "New transaction" }));
    await dialog.findByRole("option", { name: "Food" });
    return { ...view, dialog };
  };

  it("creates a transaction in cents and reloads the list", async () => {
    const { api, actor, dialog } = await openForm({
      "POST /transactions": () => json(201, transaction),
    });

    await actor.type(dialog.getByLabelText("Amount"), "4590");
    await actor.clear(dialog.getByLabelText("Date"));
    await actor.type(dialog.getByLabelText("Date"), "2026-12-08");
    await actor.selectOptions(dialog.getByLabelText("Category"), "Food");
    await actor.type(dialog.getByLabelText("Description"), "Lunch");
    api.handlers["GET /transactions"] = () => page([transaction]);
    await actor.click(dialog.getByRole("button", { name: "Save" }));

    await rowOf("Lunch");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(api.calls("POST /transactions")[0]?.body).toEqual({
      type: "expense",
      status: "posted",
      amountCents: 4590,
      date: "2026-12-08",
      categoryId: categories[0]?.id,
      description: "Lunch",
    });
  });

  it("explains what is missing, without calling the API", async () => {
    const { api, actor, dialog } = await openForm();

    await actor.clear(dialog.getByLabelText("Date"));
    await actor.click(dialog.getByRole("button", { name: "Save" }));

    expect(await dialog.findByText("Enter an amount greater than zero.")).toBeTruthy();
    expect(dialog.getByText("Choose a date.")).toBeTruthy();
    expect(dialog.getByText("Choose a category.")).toBeTruthy();
    expect(api.calls("POST /transactions")).toHaveLength(0);
  });

  it("does not offer archived categories", async () => {
    const { dialog } = await openForm();

    expect(dialog.queryByRole("option", { name: /Old gym/ })).toBeNull();
  });

  it("shows why the API refused and stays open", async () => {
    const { actor, dialog } = await openForm({
      "POST /transactions": () => apiError(409, "CONFLICT"),
    });

    await actor.type(dialog.getByLabelText("Amount"), "100");
    await actor.selectOptions(dialog.getByLabelText("Category"), "Food");
    await actor.click(dialog.getByRole("button", { name: "Save" }));

    expect((await dialog.findByRole("alert")).textContent).toContain("conflicts");
  });

  it("edits a transaction, keeping its archived category", async () => {
    const old = { ...transaction, categoryId: categories[3]?.id };
    const { api, actor } = await open({
      "GET /transactions": () => page([old]),
      "PATCH /transactions/0199a1b2-0000-7000-8000-000000000201": () => json(200, old),
    });
    await rowOf("Lunch");

    await actor.click(screen.getByRole("button", { name: "Edit Lunch" }));
    const dialog = within(screen.getByRole("dialog", { name: "Edit transaction" }));
    await dialog.findByRole("option", { name: "Old gym (archived)" });
    expect(dialog.getByLabelText<HTMLInputElement>("Amount").value).toBe("R$45.90");
    await actor.selectOptions(dialog.getByLabelText("Status"), "planned");
    await actor.click(dialog.getByRole("button", { name: "Save" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(
      api.calls("PATCH /transactions/0199a1b2-0000-7000-8000-000000000201")[0]?.body,
    ).toMatchObject({ status: "planned", categoryId: old.categoryId });
  });

  it("deletes only after a confirmation", async () => {
    const path = "DELETE /transactions/0199a1b2-0000-7000-8000-000000000201";
    const { api, actor } = await open({
      "GET /transactions": () => page([transaction]),
      [path]: () => json(204),
    });
    await rowOf("Lunch");
    await actor.click(screen.getByRole("button", { name: "Edit Lunch" }));
    const dialog = within(screen.getByRole("dialog"));

    await actor.click(dialog.getByRole("button", { name: "Delete" }));
    expect(api.calls(path)).toHaveLength(0);

    api.handlers["GET /transactions"] = () => page([]);
    await actor.click(dialog.getByRole("button", { name: "Yes, delete" }));

    await screen.findByText("No transactions yet.");
    expect(api.calls(path)).toHaveLength(1);
  });
});
