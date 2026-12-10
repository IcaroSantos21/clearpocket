# ADR-002: Use Express for the API

- **Status:** accepted
- **Date:** 2026-12-09 (records the choice already made when the API was bootstrapped)

## Context

The API is a modular monolith in TypeScript. The specification suggested NestJS and listed Express as the alternative. NestJS provides modules and dependency injection out of the box; Express is lighter and leaves the structure to the project.

## Decision

Use **Express 5**, with zod for validation and pino for logging.

## Consequences

- The module structure is a project convention: one folder per feature in `apps/api/src/modules`, with routers mounted under `/api/v1`.
- Validation, error handling, authentication guards, rate limiting and security headers are wired explicitly as middleware.
- Business rules stay in `apps/api/src/domain` as pure functions, independent of the framework.
