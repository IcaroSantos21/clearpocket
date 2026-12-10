# ADR-003: Server-side sessions with a CSRF token header

- **Status:** accepted
- **Date:** 2026-12-09

## Context

The API authenticates a browser app through cookies, so it needs a session strategy and protection against cross-site request forgery (CSRF). The data is personal financial data, and users can log out and delete their account.

| Option | In favor | Against |
|---|---|---|
| JWT in a cookie | No database read to authenticate | A copied token stays valid until it expires unless a revocation list is kept |
| Server-side session | Revocation is immediate | One database read per authenticated request |

## Decision

Use **server-side sessions** stored in PostgreSQL.

- The cookie is `httpOnly`, `Secure` and `SameSite`, and holds only an opaque random session id.
- Logout and account deletion remove the sessions on the server.
- State-changing requests must also send a **CSRF token in a request header**, which the API validates against the session.

## Consequences

- The data model needs a session table, deleted in cascade with its user.
- The authentication middleware reads the session on every protected request and derives `userId` from it.
- The web app must obtain the CSRF token and send it on every `POST`, `PUT`, `PATCH` and `DELETE`.
- The session id and the CSRF token must never be logged. The logger already redacts the `cookie` request header; the `set-cookie` response header and the CSRF header must be added.

## Decided in the auth slice

- **Lifetime:** 30 days from login, with no renewal. An expired session is deleted when it is used or when its user logs in again.
- **Cookie:** `__Host-session`, `httpOnly`, `Secure`, `SameSite=Lax`, `Path=/`.
- **Stored id:** only the SHA-256 of the token in the cookie, so a leaked table cannot be replayed.
- **CSRF token:** one per session, sent to the client in the `X-CSRF-Token` response header of register, login and `GET /auth/me`, and returned by the client in the same header.
- **Register and login:** no session exists yet, so they accept only JSON bodies and reject requests from another origin (`Sec-Fetch-Site`, or `Origin` for browsers that do not send it).
- **Rate limits:** per client IP and in memory; 10 failed logins every 15 minutes and 5 registrations an hour. Behind a reverse proxy, Express needs `trust proxy` configured at deploy time, or every client counts as the proxy.
