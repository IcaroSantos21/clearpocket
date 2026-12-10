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

## Open points

To decide in the auth slice:

- Session lifetime, renewal and cleanup of expired sessions.
- How the client receives the CSRF token, and the header name.
- CSRF protection for login and registration, which happen before a session exists.
- Whether the stored session id is hashed.
