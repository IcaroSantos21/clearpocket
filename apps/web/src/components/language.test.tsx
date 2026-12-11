import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { apiError, json, stubApi, user } from "../../test/api";
import { renderApp } from "../../test/render";
import i18n from "../i18n";

const ptUser = { ...user, locale: "pt-BR" };
const loggedIn = () => json(200, user, { "X-CSRF-Token": "token-1" });
const heading = (name: string) => screen.findByRole("heading", { name });
const select = () => screen.getByRole("combobox");

describe("language switcher", () => {
  it("is in the header and saves the choice in the profile", async () => {
    const api = stubApi({ "GET /auth/me": loggedIn, "PATCH /me": () => json(200, ptUser) });
    const { actor } = renderApp("/");
    await heading("Dashboard");

    const header = screen.getByRole("banner");
    await actor.selectOptions(within(header).getByRole("combobox"), "pt-BR");

    await heading("Painel");
    await waitFor(() => expect(api.calls("PATCH /me")).toHaveLength(1));
    expect(api.calls("PATCH /me")[0]?.body).toEqual({ locale: "pt-BR" });
    expect(api.calls("PATCH /me")[0]?.headers.get("X-CSRF-Token")).toBe("token-1");
  });

  it("ends on the last choice when switched twice", async () => {
    const api = stubApi({ "GET /auth/me": loggedIn, "PATCH /me": () => json(200, user) });
    const { actor } = renderApp("/");
    await heading("Dashboard");

    await actor.selectOptions(select(), "pt-BR");
    await actor.selectOptions(select(), "en");

    await waitFor(() => expect(api.calls("PATCH /me")).toHaveLength(2));
    expect(api.calls("PATCH /me").map((call) => call.body.locale)).toEqual(["pt-BR", "en"]);
    expect(i18n.resolvedLanguage).toBe("en");
  });

  it("keeps the choice and reports it when saving fails", async () => {
    stubApi({ "GET /auth/me": loggedIn, "PATCH /me": () => apiError(500, "INTERNAL_ERROR") });
    const { actor } = renderApp("/");
    await heading("Dashboard");

    await actor.selectOptions(select(), "pt-BR");

    expect((await screen.findByRole("alert")).textContent).toContain("Algo deu errado");
    expect(i18n.resolvedLanguage).toBe("pt-BR");
  });

  it("works before login without calling the profile", async () => {
    const api = stubApi({});
    const { actor } = renderApp("/login");
    await heading("Welcome back!");

    await actor.selectOptions(select(), "pt-BR");

    await heading("Boas-vindas de volta!");
    expect(api.calls("PATCH /me")).toHaveLength(0);
  });
});

describe("profile language", () => {
  it("is applied when the session is loaded", async () => {
    stubApi({ "GET /auth/me": () => json(200, ptUser) });
    renderApp("/");

    await heading("Painel");
  });

  it("is applied on login", async () => {
    stubApi({ "POST /auth/login": () => json(200, ptUser) });
    const { actor } = renderApp("/login");
    await heading("Welcome back!");

    await actor.type(screen.getByLabelText("Email"), "ana@example.com");
    await actor.type(screen.getByLabelText("Password"), "correct-horse-battery{Enter}");

    await heading("Painel");
  });

  it.each([
    ["saved", () => json(200, ptUser)],
    ["failing to save", () => apiError(500, "INTERNAL_ERROR")],
  ])("keeps the language used to sign up, with the profile %s", async (_case, patch) => {
    await i18n.changeLanguage("pt-BR");
    const api = stubApi({ "POST /auth/register": () => json(201, user), "PATCH /me": patch });
    const { actor } = renderApp("/signup");
    await heading("Crie sua conta");

    await actor.type(screen.getByLabelText("E-mail"), "ana@example.com");
    await actor.type(screen.getByLabelText("Senha"), "correct-horse-battery{Enter}");

    await heading("Painel");
    expect(api.calls("PATCH /me")[0]?.body).toEqual({ locale: "pt-BR" });
    expect(i18n.resolvedLanguage).toBe("pt-BR");
  });
});

describe("first visit", () => {
  it.each([
    ["pt-BR", "pt-BR"],
    ["pt-PT", "pt-BR"],
    ["pt", "pt-BR"],
    ["en-GB", "en"],
    ["fr-FR", "en"],
  ])("with a %s browser uses %s", async (browser, expected) => {
    localStorage.clear();
    vi.spyOn(navigator, "languages", "get").mockReturnValue([browser]);
    vi.spyOn(navigator, "language", "get").mockReturnValue(browser);
    vi.resetModules();

    const { default: fresh } = await import("../i18n");

    expect(fresh.resolvedLanguage).toBe(expected);
    vi.restoreAllMocks();
  });
});
