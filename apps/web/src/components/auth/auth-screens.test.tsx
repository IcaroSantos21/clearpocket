import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { apiError, json, stubApi, user } from "../../../test/api";
import { renderApp } from "../../../test/render";
import i18n from "../../i18n";

const password = "correct-horse-battery";

// The form appears once the session check says nobody is logged in.
const renderScreen = async (path: "/login" | "/signup") => {
  const app = renderApp(path);
  await screen.findByLabelText("Email");
  return app;
};

const fill = async (actor: ReturnType<typeof renderApp>["actor"], email: string, pass: string) => {
  if (email) await actor.type(screen.getByLabelText("Email"), email);
  if (pass) await actor.type(screen.getByLabelText("Password"), pass);
};

describe("login screen", () => {
  it("validates the fields, focuses the first invalid one and sends nothing", async () => {
    const api = stubApi({});
    const { actor } = await renderScreen("/login");

    await actor.click(screen.getByRole("button", { name: "Log in" }));

    const email = screen.getByLabelText("Email");
    expect(await screen.findByText("Enter a valid email address.")).toBeTruthy();
    expect(screen.getByText("Enter your password.")).toBeTruthy();
    expect(email.getAttribute("aria-invalid")).toBe("true");
    expect(document.activeElement).toBe(email);
    expect(api.calls("POST /auth/login")).toHaveLength(0);
  });

  it("logs in with the keyboard alone and goes to the dashboard", async () => {
    const api = stubApi({ "POST /auth/login": () => json(200, user) });
    const { actor, router } = await renderScreen("/login");

    await actor.type(screen.getByLabelText("Email"), " Ana@Example.com ");
    await actor.type(screen.getByLabelText("Password"), `${password}{Enter}`);

    await screen.findByRole("heading", { name: "Dashboard" });
    expect(router.state.location.pathname).toBe("/");
    expect(api.calls("POST /auth/login")[0]?.body).toEqual({ email: "ana@example.com", password });
  });

  it.each([
    [apiError(401, "INVALID_CREDENTIALS"), "Wrong email or password."],
    [apiError(429, "RATE_LIMITED"), "Too many attempts. Wait a few minutes and try again."],
    [new Response("<html>", { status: 502 }), "Something went wrong. Try again."],
  ])("translates the API error", async (response, message) => {
    stubApi({ "POST /auth/login": () => response.clone() });
    const { actor, router } = await renderScreen("/login");

    await fill(actor, "ana@example.com", password);
    await actor.click(screen.getByRole("button", { name: "Log in" }));

    expect((await screen.findByRole("alert")).textContent).toBe(message);
    expect(router.state.location.pathname).toBe("/login");
  });

  it("speaks Portuguese, including errors already on screen", async () => {
    stubApi({});
    const { actor } = await renderScreen("/login");
    await actor.click(screen.getByRole("button", { name: "Log in" }));
    await screen.findByText("Enter your password.");

    await i18n.changeLanguage("pt-BR");

    expect(await screen.findByText("Digite sua senha.")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Entrar" })).toBeTruthy();
  });

  it("shows and hides the password without submitting", async () => {
    const api = stubApi({});
    const { actor } = await renderScreen("/login");
    const field = screen.getByLabelText("Password");
    const toggle = screen.getByRole("button", { name: "Show password" });
    expect(field.getAttribute("type")).toBe("password");

    await actor.click(toggle);
    expect(field.getAttribute("type")).toBe("text");
    expect(toggle.getAttribute("aria-pressed")).toBe("true");

    await actor.click(toggle);
    expect(field.getAttribute("type")).toBe("password");
    expect(api.calls("POST /auth/login")).toHaveLength(0);
  });

  it("links to the sign up screen", async () => {
    stubApi({});
    const { actor, router } = await renderScreen("/login");

    await actor.click(screen.getByRole("link", { name: "Create an account" }));

    expect(router.state.location.pathname).toBe("/signup");
  });
});

describe("sign up screen", () => {
  it.each([
    ["short", "Use at least 8 characters."],
    ["x".repeat(129), "Use at most 128 characters."],
  ])("validates the password length", async (invalid, message) => {
    const api = stubApi({});
    const { actor } = await renderScreen("/signup");

    await fill(actor, "ana@example.com", invalid);
    await actor.click(screen.getByRole("button", { name: "Create account" }));

    expect(await screen.findByText(message)).toBeTruthy();
    expect(api.calls("POST /auth/register")).toHaveLength(0);
  });

  it("registers and goes to the dashboard", async () => {
    const api = stubApi({ "POST /auth/register": () => json(201, user) });
    const { actor, router } = await renderScreen("/signup");

    await fill(actor, "ana@example.com", password);
    await actor.click(screen.getByRole("button", { name: "Create account" }));

    await screen.findByRole("heading", { name: "Dashboard" });
    expect(router.state.location.pathname).toBe("/");
    expect(api.calls("POST /auth/register")[0]?.body).toEqual({
      email: "ana@example.com",
      password,
    });
  });

  it("explains that the email is already used", async () => {
    stubApi({ "POST /auth/register": () => apiError(409, "EMAIL_ALREADY_USED") });
    const { actor } = await renderScreen("/signup");

    await fill(actor, "ana@example.com", password);
    await actor.click(screen.getByRole("button", { name: "Create account" }));

    expect((await screen.findByRole("alert")).textContent).toBe(
      "This email already has an account.",
    );
  });
});
