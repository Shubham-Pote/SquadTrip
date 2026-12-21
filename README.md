<div align="center">

# SquadTrip

**Good trips start with a plan everyone can agree on.**

[![CI](https://github.com/Shubham-Pote/SquadTrip/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/Shubham-Pote/SquadTrip/actions/workflows/ci.yml)

An illustrated group travel planner for friends with different budgets, schedules and ideas about the perfect getaway.

[Live demo](https://main.d3tcrmqkv3uouo.amplifyapp.com/) · [Quick start](#run-it-locally) · [Project guide](Docs/SquadTrip_Detailed_Project_Guide.pdf) · [Contributing](CONTRIBUTING.md)

</div>

![SquadTrip's dashboard with a confirmed Mussoorie trip and shortcuts to create, join or find trips](.github/assets/squadtrip-hero.webp)

## One trip, everyone's priorities

Group trips often get stuck in endless chats about money, dates and where to go. SquadTrip gives each traveller a private space to share what works for them, compares feasible options for the whole group, and keeps the final itinerary in one place. If a budget, schedule or guest list changes, the planner helps the squad find its next best option.

### How it works

| Step | Experience |
| --- | --- |
| **01 · Gather your squad** | Create a private or public trip, invite friends with a link, or discover an existing trip and apply to join. |
| **02 · Share your preferences** | Add departure city, available dates, budget, travel interests and firm constraints privately. |
| **03 · Find a plan** | Explore a best-fit trip and a cheaper alternative generated from the sample travel catalogue. |
| **04 · Agree together** | The organiser proposes a plan. Everyone approves it or requests a change, then the shared itinerary is ready. |
| **05 · Adapt as you go** | Preview a budget change, different dates, member cancellation or simulated weather disruption and vote on a revised plan. |

![The Create a Trip screen and side-by-side Mussoorie and Rishikesh plan recommendations](.github/assets/squadtrip-journey.webp)

## Built for the whole journey

- **Trip rooms.** Illustrated invitation postcards, a shared squad roster, reply progress, availability and itinerary tools guide the group from idea to agreement.
- **Public discovery.** Explore public trips and submit an application that the organiser can review. Private rooms are membership-protected, with previews available through valid invitations.
- **Individual budgets.** Every traveller controls their own spending limit, with personal cost estimates visible to that traveller alone.
- **Smart planning.** A deterministic planner checks dates, stay capacity, travel constraints and everyone’s budget before recommending options.
- **Plan repairs.** Explore what-if scenarios, compare a revised itinerary with an earlier agreement, and preserve agreement history.
- **Travel journal.** Personal profiles include illustrated avatars, trip history and destination stamps. Wishlists and packing progress are saved in your browser.
- **Explore India.** Local search covers 7,801 Indian locations, with terrain-aware destination artwork and departure-city suggestions.

## Run it locally

SquadTrip was built for Winter Hacks and uses [Bun](https://bun.sh) 1.4 or newer. The repository contains both the frontend and API.

```bash
git clone https://github.com/Shubham-Pote/SquadTrip.git
cd SquadTrip
bun install --frozen-lockfile
bun run dev
```

Open [localhost:5174](http://localhost:5174) in your browser. Create an account or select one of six demo travellers. Open a second tab and use another demo traveller to try invitations, preferences and voting as a group.

The local API runs on port `3001`. Accounts, profiles and trip data are persisted to `Server/.data/db.json`. Copy [`.env.example`](.env.example) to `.env` to customise local settings.

| Command | What it does |
| --- | --- |
| `bun test` | Run automated tests |
| `bun run typecheck` | Check frontend and server TypeScript |
| `bun run build:frontend` | Build the production frontend |
| `bun run build:lambda` | Bundle the API for AWS Lambda |
| `bun run dev:frontend` | Start the frontend only |
| `bun run dev:server` | Start the API only |

The [CI workflow](.github/workflows/ci.yml) runs type checks, automated tests and production builds on pushes and pull requests to `main`.

See the [technical reference](Docs/Technical_Reference.md) for environment settings, API requests, sample scenarios and data storage.

## Built with

**Frontend** · React 19 · TypeScript · Tailwind CSS 4 · Radix UI · Motion · GSAP<br>
**Backend** · Hono · Zod · Bun · Node/Web APIs<br>
**Data** · JSON-file store · DynamoDB · integer-paise arithmetic · GeoNames location index<br>
**Cloud** · AWS Amplify · API Gateway · Lambda · Cognito · AWS SAM · CloudWatch

```mermaid
flowchart LR
    UI["React travel planner"] -->|"/api"| API["Hono API"]
    API -->|"Validate requests"| Shared["Shared types and Zod schemas"]
    API --> Planner["Feasibility, scoring and repair engine"]
    Planner --> Catalogue["Seeded travel catalogue"]
    API --> Store["Store interface"]
    Store --> Local[("Local JSON store")]
    Store --> Cloud[("Amazon DynamoDB")]
    API --> Locations["India location index"]
```

| Directory | What's inside |
| --- | --- |
| [`Frontend/`](Frontend) | Illustrated React experience, trip screens and API client |
| [`Server/`](Server) | Hono API, authentication, planner, response projections and persistence |
| [`Shared/`](Shared) | Typed domain models, validation, dates, money and terrain utilities |
| [`Data/`](Data) | Sample routes, stays, activities, demo travellers and Indian location data |
| [`Docs/`](Docs) | Original project guide and engineering reference |
| [`template.yaml`](template.yaml) · [`amplify.yml`](amplify.yml) | AWS serverless infrastructure and frontend build specification |

## Cloud deployment

SquadTrip's hosted demo uses Amplify Hosting, API Gateway, Lambda, Cognito and DynamoDB in AWS Mumbai (`ap-south-1`). Sign-in happens within the application, and cloud trip state uses DynamoDB conditional writes. Local development uses the same API with local authentication and a JSON-file store.

See the [AWS deployment guide](Docs/Technical_Reference.md#aws-deployment) for the SAM template, Amplify rewrites and cloud authentication setup.

## About the prototype

The planning engine uses **fictional seeded fares, schedules, stays and weather scenarios**. These figures are for demonstration and are independent of the [real-world location index](Data/india-locations.README.md). The catalogue covers five destinations with routes from Pune, Mumbai and Delhi. Live fares, bookings, payments and weather integrations are future work.

The local JSON-file store supports a single server process. The cloud demo uses Cognito-backed authentication and DynamoDB, with demo sign-in accounts and a one-hour access-token session. A production release would need a separate security review.

## Contributing and community

Explore the [project guide](Docs/SquadTrip_Detailed_Project_Guide.pdf) and [technical reference](Docs/Technical_Reference.md) to understand the trip lifecycle and planning rules.

- Read the [contribution guide](CONTRIBUTING.md) before opening a pull request.
- Share feedback and ideas through [GitHub Issues](https://github.com/Shubham-Pote/SquadTrip/issues).
- Follow the [code of conduct](CODE_OF_CONDUCT.md).
- Report vulnerabilities privately using the [security policy](SECURITY.md).

The project uses AI-assisted development. The [technical reference](Docs/Technical_Reference.md#credits-and-implementation-notes) documents the original build and data attribution.

<div align="center">

Made for the friends who finally want that group trip to happen.

</div>
