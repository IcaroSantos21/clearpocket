<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/logo-dark.png">
    <img src="docs/assets/logo.png" alt="ClearPocket logo" width="380">
  </picture>
</p>

# ClearPocket

A personal finance app that goes beyond logging income and expenses. It turns your records into a practical plan, with alerts that explain themselves and projections that show their assumptions.

**Status:** planning. There is no code yet. The project documents and the MVP backlog are in place, and development starts with Phase 0.

## The problem

Many people know how much they earn, but can't say how much they can spend until the next payday, which bills are weighing on the coming months, or why they spent more than last month. ClearPocket tries to close the gap between writing expenses down and making better decisions with them.

The first audience is young adults who are starting to manage their own money: students, interns and people early in their careers.

## What it will do

- **Safe-to-spend:** how much is free for variable spending until the horizon date, after planned bills.
- **Insights:** which categories grew compared with the previous period, and which transactions explain it.
- **Balance projection:** a day-by-day forecast that flags when the balance may go below zero and lists the assumptions it used.

Everything works with manually entered data. Bank integrations and AI are out of scope for the MVP.

## Planned stack

React + TypeScript on the front end, Node.js + TypeScript on the back end and PostgreSQL, organized as a modular monolith in a pnpm monorepo. The interface will be available in English and Portuguese (pt-BR).

## Getting started

Setup instructions are not available yet. They will be added when the monorepo is created in Phase 0 (see the [milestones](../../milestones)).

## Documentation

- [Project document (English)](docs/CLEARPOCKET.md)
- [Documento do projeto (Português)](docs/CLEARPOCKET.pt-BR.md)

They cover requirements, business rules, data model, API draft, i18n, architecture and the design system.

## Roadmap

Work is split into eight phases, from foundation to release. Follow the progress in the [milestones](../../milestones) and the [issues](../../issues).

## Contributing

Commits follow the Conventional Commits pattern with an optional emoji, for example `:sparkles: feat(api): add POST /auth/register`. Read the [contributing guide](CONTRIBUTING.md) for the branch, commit and pull request conventions.

## License

Not defined yet.