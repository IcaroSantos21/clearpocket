import { vi } from "vitest";

export const json = (status: number, body?: unknown, headers: Record<string, string> = {}) =>
  new Response(body === undefined ? null : JSON.stringify(body), { status, headers });

export const apiError = (status: number, code: string) =>
  json(status, { error: { code, message: code } });

export const user = {
  id: "0199a1b2-0000-7000-8000-00000000a001",
  email: "ana@example.com",
  locale: "en",
  currency: "BRL",
  openingBalanceCents: 0,
};

type Handler = (body: unknown) => Response;

/**
 * Replaces the network with one handler per "METHOD /path". Handlers are read on every call, so a
 * test can change them. An unexpected request fails the test with a 599 the UI cannot explain.
 */
export const stubApi = (overrides: Record<string, Handler>) => {
  // The calls every screen makes on its own: a visitor with no session and a healthy API.
  const handlers: Record<string, Handler> = {
    "GET /auth/me": () => apiError(401, "UNAUTHORIZED"),
    "GET /health": () => json(200, { status: "ok" }),
    ...overrides,
  };
  const fetchMock = vi.fn(async (input: string, init: RequestInit = {}) => {
    const route = `${init.method ?? "GET"} ${input.replace("/api/v1", "")}`;
    const handler = handlers[route];
    if (!handler) return apiError(599, `UNEXPECTED ${route}`);
    return handler(init.body ? JSON.parse(String(init.body)) : undefined);
  });
  vi.stubGlobal("fetch", fetchMock);

  const calls = (route: string) =>
    fetchMock.mock.calls
      .filter(([url, init]) => `${init?.method ?? "GET"} ${url.replace("/api/v1", "")}` === route)
      .map(([, init]) => ({
        body: init?.body ? JSON.parse(String(init.body)) : undefined,
        headers: new Headers(init?.headers),
      }));

  return { handlers, calls };
};
