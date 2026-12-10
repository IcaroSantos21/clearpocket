import { SESSION_COOKIE } from "../src/modules/auth/session.cookie";

interface RequestOptions {
  body?: unknown;
  token?: string;
  csrfToken?: string;
  headers?: Record<string, string>;
}

export const request = (
  baseUrl: string,
  method: string,
  path: string,
  { body, token, csrfToken, headers = {} }: RequestOptions = {},
) =>
  fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      ...(body === undefined ? {} : { "Content-Type": "application/json" }),
      ...(token === undefined ? {} : { Cookie: `${SESSION_COOKIE}=${token}` }),
      ...(csrfToken === undefined ? {} : { "X-CSRF-Token": csrfToken }),
      ...headers,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

/** What a browser would keep from a register or login response. */
export const sessionFrom = (response: Response) => ({
  token: /__Host-session=([^;]+)/.exec(response.headers.get("set-cookie") ?? "")?.[1] ?? "",
  csrfToken: response.headers.get("x-csrf-token") ?? "",
});
