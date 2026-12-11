import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { apiError, categories, json, stubApi, user } from "../../../test/api";
import { renderApp } from "../../../test/render";

const PETS = { ...categories[2], id: String(categories[2]?.id) };
const GYM = { ...categories[3], id: String(categories[3]?.id) };
const loggedIn = () => json(200, user, { "X-CSRF-Token": "token-1" });

const open = async (handlers: Parameters<typeof stubApi>[0] = {}) => {
  const api = stubApi({ "GET /auth/me": loggedIn, ...handlers });
  const view = renderApp("/categories");
  await screen.findByRole("heading", { name: "Categories" });
  await screen.findByText("Pets");
  return { api, ...view };
};

const region = (name: string) => within(screen.getByRole("region", { name }));

describe("categories screen", () => {
  it("translates system categories, shows custom ones as typed and separates archived", async () => {
    await open();

    expect(region("Default categories").getByText("Food")).toBeTruthy();
    expect(region("Default categories").queryByRole("button")).toBeNull();
    expect(region("Your categories").getByText("Pets")).toBeTruthy();
    expect(region("Your categories").queryByText("Old gym")).toBeNull();
    expect(region("Archived").getByText("Old gym")).toBeTruthy();
  });

  it("creates a category", async () => {
    const created = { ...PETS, id: "0199a1b2-0000-7000-8000-000000000103", name: "Books" };
    const { api, actor } = await open({ "POST /categories": () => json(201, created) });

    await actor.type(screen.getByLabelText("New category"), "  Books ");
    api.handlers["GET /categories"] = () => json(200, { items: [...categories, created] });
    await actor.click(screen.getByRole("button", { name: "Add" }));

    await screen.findByText("Books");
    expect(api.calls("POST /categories")[0]?.body).toEqual({ name: "Books" });
    expect(screen.getByLabelText<HTMLInputElement>("New category").value).toBe("");
  });

  it("refuses an empty name and explains a repeated one", async () => {
    const { api, actor } = await open({ "POST /categories": () => apiError(409, "CONFLICT") });

    await actor.click(screen.getByRole("button", { name: "Add" }));
    expect(await screen.findByText("Enter a name.")).toBeTruthy();
    expect(api.calls("POST /categories")).toHaveLength(0);

    await actor.type(screen.getByLabelText("New category"), "Pets{Enter}");
    expect((await screen.findByRole("alert")).textContent).toContain(
      "You already have a category with this name.",
    );
  });

  it("renames a category", async () => {
    const path = `PATCH /categories/${PETS.id}`;
    const { api, actor } = await open({ [path]: () => json(200, PETS) });

    await actor.click(screen.getByRole("button", { name: "Rename Pets" }));
    const input = screen.getByLabelText("Name of Pets");
    await actor.clear(input);
    await actor.type(input, "Pet care{Enter}");

    await waitFor(() => expect(api.calls(path)[0]?.body).toEqual({ name: "Pet care" }));
    await waitFor(() => expect(screen.queryByLabelText("Name of Pets")).toBeNull());
  });

  it.each([
    ["Archive Pets", PETS, true],
    ["Restore Old gym", GYM, false],
  ])("%s", async (button, category, archived) => {
    const path = `PATCH /categories/${category.id}`;
    const { api, actor } = await open({ [path]: () => json(200, category) });

    await actor.click(screen.getByRole("button", { name: button }));

    await waitFor(() => expect(api.calls(path)[0]?.body).toEqual({ archived }));
  });
});
