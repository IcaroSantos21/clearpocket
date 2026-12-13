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

export const categories = [
  { id: "0199a1b2-0000-7000-8000-000000000001", key: "FOOD", name: null, archivedAt: null },
  { id: "0199a1b2-0000-7000-8000-000000000003", key: "HOUSING", name: null, archivedAt: null },
  { id: "0199a1b2-0000-7000-8000-000000000101", key: null, name: "Pets", archivedAt: null },
  {
    id: "0199a1b2-0000-7000-8000-000000000102",
    key: null,
    name: "Old gym",
    archivedAt: "2026-12-01T12:00:00.000Z",
  },
];

export const transaction = {
  id: "0199a1b2-0000-7000-8000-000000000201",
  categoryId: "0199a1b2-0000-7000-8000-000000000001",
  type: "expense",
  status: "posted",
  amountCents: 4590,
  date: "2026-12-08",
  description: "Lunch",
  recurringRuleId: null,
};

export const page = (items: unknown[], rest: object = {}) =>
  json(200, { items, page: 1, pageSize: 20, total: items.length, ...rest });

export const summary = {
  today: "2026-12-10",
  month: "2026-12",
  balanceCents: 0,
  incomeCents: 0,
  expensesCents: 0,
  upcomingBills: [],
  months: [],
  categories: [],
};

export const safeToSpend = {
  safeToSpendCents: 0,
  horizonDate: "2027-01-31",
  horizonRule: "endOfNextMonth",
  balanceCents: 0,
  incomeCents: 0,
  expensesCents: 0,
};

type Handler = (body: unknown, query: URLSearchParams) => Response;

/**
 * Replaces the network with one handler per "METHOD /path", without the query string, which the
 * handler receives as an argument. Handlers are read on every call, so a
 * test can change them. An unexpected request fails the test with a 599 the UI cannot explain.
 */
export const stubApi = (overrides: Record<string, Handler>) => {
  // The calls every screen makes on its own: a visitor with no session and a healthy API.
  const handlers: Record<string, Handler> = {
    "GET /auth/me": () => apiError(401, "UNAUTHORIZED"),
    "GET /health": () => json(200, { status: "ok" }),
    "GET /categories": () => json(200, { items: categories }),
    "GET /transactions": () => page([]),
    "GET /dashboard/summary": () => json(200, summary),
    "GET /dashboard/safe-to-spend": () => json(200, safeToSpend),
    "GET /alerts": () => json(200, { items: [] }),
    ...overrides,
  };
  const parse = (input: string, init: RequestInit = {}) => {
    const [path, query] = input.replace("/api/v1", "").split("?");
    return { route: `${init.method ?? "GET"} ${path}`, query: new URLSearchParams(query) };
  };

  const fetchMock = vi.fn(async (input: string, init: RequestInit = {}) => {
    const { route, query } = parse(input, init);
    const handler = handlers[route];
    if (!handler) return apiError(599, `UNEXPECTED ${route}`);
    return handler(init.body ? JSON.parse(String(init.body)) : undefined, query);
  });
  vi.stubGlobal("fetch", fetchMock);

  const calls = (route: string) =>
    fetchMock.mock.calls
      .filter(([url, init]) => parse(url, init).route === route)
      .map(([url, init]) => ({
        body: init?.body ? JSON.parse(String(init.body)) : undefined,
        headers: new Headers(init?.headers),
        query: parse(url, init).query,
      }));

  return { handlers, calls };
};
