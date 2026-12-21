# Contributing to SquadTrip

Thank you for helping improve SquadTrip. Bug fixes, accessibility improvements, better documentation and ideas for collaborative travel planning are welcome.

Please read the [Code of Conduct](CODE_OF_CONDUCT.md) and use the [security reporting process](SECURITY.md) for vulnerabilities.

## Get started

Install [Bun](https://bun.sh/) 1.4 or later (the CI workflow uses 1.4.5). Fork the repository, clone your fork, then run these commands from its root.

```bash
bun install --frozen-lockfile
bun run dev
```

Open <http://localhost:5174>. The frontend proxies API requests to port `3001` by default. For optional local settings, copy [.env.example](.env.example) to `.env`.

Use the built-in demo accounts to exercise a group trip. Open separate tabs for different travellers and use sample costs and travel details.

## Where to make changes

| Directory | Responsibility |
| --- | --- |
| `Frontend/` | React screens, styles, interaction and API client |
| `Server/src/` | Hono routes, authentication, trip planner and storage |
| `Server/test/` | Domain, API and persistence tests |
| `Shared/` | Shared types, validation, money, dates and locations |
| `Data/` | Seeded trip catalogue and demo data |

The [technical reference](Docs/Technical_Reference.md) explains the planner and API contracts in more detail.

## Submit a change

1. Search the [existing issues](https://github.com/Shubham-Pote/SquadTrip/issues) before opening a report or proposing a feature.
2. Create a focused branch from `main`.
3. Follow existing TypeScript and React conventions and add focused regression coverage when behaviour changes.
4. Run the checks from the repository root before opening a pull request.

```bash
bun run typecheck
bun test
bun run build:frontend
bun run build:lambda
```

5. Explain the change, link relevant issues and share before-and-after screenshots for visual changes.

## Project conventions

- Keep individual preferences, budgets and travel estimates private to the traveller who owns them. Public trip discovery and shared room responses must preserve that boundary.
- Keep calculations in integer paise and use the existing planner and validation helpers.
- Preserve conditional revision writes and idempotency in room-changing flows.
- Label seeded fare and schedule data as fictional and keep personal details, tokens, invite links, local environment files and database contents out of commits and screenshots.
