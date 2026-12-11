import { screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { apiError, json, stubApi, user } from "../../../test/api";
import { renderApp } from "../../../test/render";
import { apiFetch } from "../../lib/api-client";

const loggedIn = () => json(200, user, { "X-CSRF-Token": "token-1" });
const heading = (name: string) => screen.findByRole("heading", { name });

describe("protected routes", () => {
  it.each(["/", "/transactions", "/settings"])("redirects %s to login", async (path) => {
    stubApi({});
    const { router } = renderApp(path);

    await heading("Welcome back!");
    expect(router.state.location.pathname).toBe("/login");
  });

  it("loads the session from GET /auth/me on app start", async () => {
    const api = stubApi({ "GET /auth/me": loggedIn });
    const { router } = renderApp("/transactions");

    await heading("Transactions");
    expect(router.state.location.pathname).toBe("/transactions");
    expect(api.calls("GET /auth/me")).toHaveLength(1);
  });

  it.each(["/login", "/signup"])("sends a logged-in user away from %s", async (path) => {
    stubApi({ "GET /auth/me": loggedIn });
    const { router } = renderApp(path);

    await heading("Dashboard");
    expect(router.state.location.pathname).toBe("/");
  });

  it("offers to retry when the session cannot be checked, without redirecting", async () => {
    const api = stubApi({ "GET /auth/me": () => apiError(500, "INTERNAL_ERROR") });
    const { actor, router } = renderApp("/transactions");

    expect((await screen.findByRole("alert")).textContent).toContain("Something went wrong");
    expect(router.state.location.pathname).toBe("/transactions");

    api.handlers["GET /auth/me"] = loggedIn;
    await actor.click(screen.getByRole("button", { name: "Try again" }));

    await heading("Transactions");
  });

  it("goes to login when a later request says the session ended", async () => {
    stubApi({
      "GET /auth/me": loggedIn,
      "GET /transactions": () => apiError(401, "UNAUTHORIZED"),
    });
    const { router, queryClient } = renderApp("/transactions");
    await heading("Transactions");

    await queryClient
      .fetchQuery({ queryKey: ["transactions"], queryFn: () => apiFetch("/transactions") })
      .catch(() => undefined);

    await heading("Welcome back!");
    expect(router.state.location.pathname).toBe("/login");
  });
});

describe("another tab logged in again", () => {
  const otherUser = { ...user, id: "0199a1b2-0000-7000-8000-00000000b001" };

  it.each([
    ["the same account", user, ["cached"]],
    ["another account", otherUser, undefined],
  ])("recovers from the stale CSRF token, with %s", async (_case, nextUser, cached) => {
    const api = stubApi({
      "GET /auth/me": loggedIn,
      "POST /auth/logout": () => apiError(403, "FORBIDDEN"),
    });
    const { actor, queryClient } = renderApp("/");
    await heading("Dashboard");
    queryClient.setQueryData(["transactions"], ["cached"]);
    api.handlers["GET /auth/me"] = () => json(200, nextUser, { "X-CSRF-Token": "token-2" });

    await actor.click(screen.getByRole("button", { name: "Log out" }));
    await waitFor(() => expect(api.calls("GET /auth/me")).toHaveLength(2));
    await waitFor(() => expect(queryClient.getQueryData(["transactions"])).toEqual(cached));

    api.handlers["POST /auth/logout"] = () => json(204);
    await actor.click(screen.getByRole("button", { name: "Log out" }));

    await heading("Welcome back!");
    expect(api.calls("POST /auth/logout")[1]?.headers.get("X-CSRF-Token")).toBe("token-2");
  });
});

describe("login form", () => {
  it("keeps what was typed when the session check runs again", async () => {
    stubApi({ "GET /auth/me": () => apiError(500, "INTERNAL_ERROR") });
    const { actor, queryClient } = renderApp("/login");
    await actor.type(await screen.findByLabelText("Email"), "ana@example.com");

    await queryClient.refetchQueries({ queryKey: ["session"] });

    expect((screen.getByLabelText("Email") as HTMLInputElement).value).toBe("ana@example.com");
  });
});

describe("header", () => {
  it("comes before the menu in the keyboard order", async () => {
    stubApi({ "GET /auth/me": loggedIn });
    renderApp("/");
    await heading("Dashboard");

    const order = screen
      .getByRole("banner")
      .compareDocumentPosition(screen.getByRole("navigation"));

    expect(order & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});

describe("logout", () => {
  it("ends the session on the server and clears the client state", async () => {
    const api = stubApi({
      "GET /auth/me": loggedIn,
      "POST /auth/logout": () => json(204),
    });
    const { actor, router, queryClient } = renderApp("/");
    await heading("Dashboard");
    queryClient.setQueryData(["transactions"], ["private data"]);

    await actor.click(screen.getByRole("button", { name: "Log out" }));

    await heading("Welcome back!");
    expect(api.calls("POST /auth/logout")[0]?.headers.get("X-CSRF-Token")).toBe("token-1");
    expect(queryClient.getQueryData(["transactions"])).toBeUndefined();

    await router.navigate("/transactions");
    await waitFor(() => expect(router.state.location.pathname).toBe("/login"));
  });

  it("keeps the session and says so when the server fails", async () => {
    stubApi({
      "GET /auth/me": loggedIn,
      "POST /auth/logout": () => apiError(500, "INTERNAL_ERROR"),
    });
    const { actor, router } = renderApp("/");
    await heading("Dashboard");

    await actor.click(screen.getByRole("button", { name: "Log out" }));

    expect((await screen.findByRole("alert")).textContent).toContain("Something went wrong");
    expect(router.state.location.pathname).toBe("/");
  });

  it("does not show the data of the previous account after another login", async () => {
    stubApi({ "POST /auth/login": () => json(200, user) });
    const { actor, queryClient } = renderApp("/login");
    await screen.findByLabelText("Email");
    queryClient.setQueryData(["transactions"], ["someone else's data"]);

    await actor.type(screen.getByLabelText("Email"), "ana@example.com");
    await actor.type(screen.getByLabelText("Password"), "correct-horse-battery{Enter}");

    await heading("Dashboard");
    expect(queryClient.getQueryData(["transactions"])).toBeUndefined();
  });
});
