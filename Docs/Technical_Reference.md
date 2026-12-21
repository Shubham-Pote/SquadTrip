# SquadTrip technical reference

This guide describes the application and API in this repository. For the product overview and quick start, return to the [README](../README.md).

## Local environment

The Bun workspace contains a React frontend and Hono API. Run these commands from the root with Bun 1.4 or newer.

```bash
bun install
bun run dev
```

The frontend is served on `http://localhost:5174` and proxies `/api/*` to `http://localhost:3001`. The API uses `Server/.data/db.json` for local accounts, profiles and rooms. The file is ignored by Git. Back it up before resetting local data.

| Variable | Default or purpose |
| --- | --- |
| `PORT` | `3001` (API port, also used by the frontend proxy) |
| `FRONTEND_PORT` | `5174` |
| `SQUADTRIP_DATA_FILE` | Overrides the local JSON-file store path |
| `SQUADTRIP_DEV_JWT_SECRET` | Signing key for the development JWT issuer. Set a unique secret for any shared environment. |
| `SQUADTRIP_ALLOWED_ORIGINS` | Optional comma-separated additional browser origins allowed by the API |

To override the API port, run `PORT=3002 bun run dev` in Bash or `$env:PORT=3002; bun run dev` in PowerShell. Both processes inherit it. Session tokens are stored per tab in `sessionStorage`, so two tabs can simulate two travellers.

Other available scripts:

| Command | Purpose |
| --- | --- |
| `bun test` | Full Bun test suite |
| `bun run typecheck` | TypeScript validation of the server and frontend |
| `bun run build:frontend` | Build the production frontend to `Frontend/dist` |
| `bun run build:lambda` | Build the Node ESM Lambda bundle to `Server/dist/lambda.mjs` |
| `bun run dev:server` | Run only the API |
| `bun run dev:frontend` | Run only the frontend |

## Project layout

| Path | Responsibility |
| --- | --- |
| [`Frontend/src`](../Frontend/src) | React routes, trip room, preference flow, discovery, travel journal and API client |
| [`Server/src/app.ts`](../Server/src/app.ts) | Hono app factory, CORS, logging and error handling |
| [`Server/src/routes`](../Server/src/routes) | Authentication, rooms, invites, applications, profiles, planning and voting |
| [`Server/src/algorithms/planner.ts`](../Server/src/algorithms/planner.ts) | Pure candidate generation, cost splitting, scoring and repair ranking |
| [`Server/src/lib/projection.ts`](../Server/src/lib/projection.ts) | Shared, personal and public response projections |
| [`Server/src/domain/room.ts`](../Server/src/domain/room.ts) | Room lifecycle, membership and agreement history |
| [`Server/src/store`](../Server/src/store) | Store interface with memory, JSON-file and DynamoDB implementations |
| [`Shared`](../Shared) | Domain and API types, validation schemas, dates, money, personas and terrain classification |
| [`Data`](../Data) | Seeded travel catalogue, demo travellers, sample answers and location index |
| [`Server/test`](../Server/test) | API, domain, privacy and concurrent-write tests |

The [`lambda.ts`](../Server/src/lambda.ts) entry point wraps Hono for AWS Lambda with DynamoDB and Cognito authentication. The local application runs independently of AWS services.

## Lifecycle and invariants

1. **Accounts.** In local development, register or sign in with a username and password, or select a demo traveller. Local passwords are hashed with scrypt and a salt, and sign-in issues HS256 JWTs with `sub`, `name`, `scope`, `token_use`, `iat` and `exp` claims. The cloud demo uses email/password registration and Cognito access tokens through the same in-app forms.
2. **Room creation.** The organiser creates a private or public trip for 2–12 travellers. The `creationRequestId` is scoped to the organiser and derives an opaque room ID. Repeating the same creation request returns the existing room. Conflicting reuse returns a `409 creation_conflict`.
3. **Membership.** The organiser can issue or rotate an expiring invitation. Non-members can preview an invitation with a valid secret, RSVP or join. Public trips support a separate application with a message and optional travel style/departure city, accepted or declined by the organiser. Last-seat races are resolved by conditional writes.
4. **Preferences.** Each member records their departure city, available dates, budget, interests and firm constraints, with optional travel style, persona sharing and flexibility. Preferences must fit the room's date window. A member can enter any departure city; supported route calculations are limited to catalogue origins.
5. **Comparison.** Once every active member replies, the server evaluates available travel legs, stays, dates, interests, firm needs and budgets. The comparison returns a best fit and a cheaper alternative, deduplicated if both are identical. Preview requests are read-only.
6. **Agreement.** The organiser proposes a candidate, recalculated from the current room. Votes bind to a `proposalId` and revision. Repeating the same vote is idempotent. A change request blocks agreement. All active members approving produces an immutable agreement snapshot in the same conditional write.
7. **Review and repair.** Changed preferences can invalidate votes and archive an agreement. Departures and organiser removals close seats, revoke invitations and can trigger review. Budget, cancellation, weather and date previews explore options, with the organiser proposing a currently valid alternative for a fresh vote. Previous agreements remain in history.
8. **Itinerary.** The shared schedule, meeting point and activities are available to members. Each member sees their own travel legs, estimate and return deadline. A packing checklist and wishlist are stored locally in the traveller's browser. The profile service stores avatar, bio and completed-trip stamps.

`Store.updateRoom(roomId, expectedRevision, mutator)` is the central conditional update boundary. The memory store checks and commits synchronously. The JSON-file store serializes writes through a single queue and writes to a temporary file before renaming. DynamoDB uses conditional `PutItem` writes and strongly consistent reads. A throwing mutator leaves persisted state untouched. Multiple server processes sharing the same JSON database are unsupported.

## Planning logic

The planner takes plain inputs with no storage or network dependency. Costs are expressed as integer paise. Shared fixed costs split deterministically, allocating remainder paise in the room's member order. A candidate is feasible when every member has replied, travel legs respect dates, firm needs and return buffers, stay capacity is sufficient, and each member's estimate fits their budget exactly or below it.

The weighted score combines:

| Signal | Weight |
| --- | ---: |
| Average interest match | 50% |
| Lowest individual interest match | 30% |
| Average budget remaining | 20% |

Interest match is the proportion of the member's chosen interests matched by the candidate activity tags. Missing or invalid route/rate data excludes an option. Unavailable departure-city coverage produces a generic explanation without identifying a specific traveller.

Repairs search sub-windows of the trip window for budget, cancellation and weather scenarios. Compare, what-if and dates previews use the requested fixed window. Repair ranking prioritizes the same destination, retained activities, fewer date and route changes, lower group cost and a higher score. The baseline is the current agreement, latest historical agreement or active proposal, in that order. A simulated weather disruption excludes the affected catalogue destination.

The selected `PlanChoice` is saved inside proposal and agreement snapshots to make personal estimates and repairs deterministic. Projections strip the internal plan from shared views. A new proposal must identify a candidate that can be regenerated against the real room's current state and catalogue version. Hypothetical-only candidates cannot be agreed until the underlying preferences support them.

## API surface

The local base URL is `http://localhost:3001/api`. Account registration/sign-in and the two development account endpoints are unauthenticated. Other requests require `Authorization: Bearer <token>`.

| Method and path | Purpose |
| --- | --- |
| `GET /dev/users` · `POST /dev/sign-in` | List demo travellers and issue a session token |
| `POST /auth/register` · `POST /auth/sign-in` | Register and sign in with credentials |
| `GET /me` · `PATCH /profile` | Read and update the caller's travel journal |
| `GET /destinations` · `GET /locations?q=...` | Planning catalogue and offline location search |
| `GET /rooms` · `POST /rooms` | List a caller's trips and create a trip |
| `GET /rooms/public` · `GET /rooms/public/:id` | Public trip discovery (`?details=true` on listing for extended views) |
| `GET /rooms/:id` · `DELETE /rooms/:id` | Shared room view and organiser deletion |
| `POST /rooms/:id/invites` | Issue or rotate an invitation |
| `POST /rooms/:id/invite-preview` · `POST /rooms/:id/rsvp` · `POST /rooms/:id/join` | Preview, respond to or accept an invitation |
| `POST /rooms/:id/join-requests` · `POST /rooms/:id/join-requests/:userId` | Public trip application and organiser decision |
| `POST /rooms/:id/close-seats` | Confirm the current squad and close remaining invitations |
| `GET /rooms/:id/me` · `PUT /rooms/:id/me` | Read and save caller-only trip preferences and estimates |
| `POST /rooms/:id/preview` | Compare, budget, cancellation, dates, weather and what-if preview |
| `POST /rooms/:id/proposals` · `PUT /rooms/:id/vote` | Propose a plan and submit an approval or change request |
| `POST /rooms/:id/leave` · `POST /rooms/:id/members/:userId/remove` | Leave a trip or remove a member as organiser |

### Example requests

Sign in locally with a demo account, then copy the returned token into `$TOKEN`. Replace the dates with a suitable future trip window if needed.

```bash
curl -s -X POST http://localhost:3001/api/dev/sign-in \
  -H 'Content-Type: application/json' \
  -d '{"userId":"rahul"}'

curl -s -X POST http://localhost:3001/api/rooms \
  -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"name":"Winter Escape","startDate":"2026-12-24","endDate":"2026-12-28","size":6,"destination":"Mussoorie","creationRequestId":"demo-001"}'

curl -s -X POST http://localhost:3001/api/rooms/$ROOM/invites \
  -H "Authorization: Bearer $TOKEN"
```

Use the returned room ID for `$ROOM`. Issue another demo token for Sneha and join using the invite secret. Replace the sample `expectedRevision` values with the current revision returned by the previous room reads or mutations.

```bash
curl -s -X POST http://localhost:3001/api/rooms/$ROOM/join \
  -H "Authorization: Bearer $SNEHA_TOKEN" -H 'Content-Type: application/json' \
  -d '{"secret":"<invite-secret>"}'

curl -s -X PUT http://localhost:3001/api/rooms/$ROOM/me \
  -H "Authorization: Bearer $SNEHA_TOKEN" -H 'Content-Type: application/json' \
  -d '{"expectedRevision":4,"origin":"Mumbai","earliestDeparture":"2026-12-24","latestReturn":"2026-12-28","budgetPaise":900000,"interests":["mountain-walk","cafe-hopping","local-food"],"firmNeeds":[]}'

curl -s -X POST http://localhost:3001/api/rooms/$ROOM/preview \
  -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"expectedRevision":15,"kind":"compare"}'
```

Save a preference for each member before comparing. Copy the candidate ID, catalogue version and current revision from the appropriate responses. Use the returned proposal ID when voting.

```bash
curl -s -X POST http://localhost:3001/api/rooms/$ROOM/proposals \
  -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"candidateId":"<candidate-id>","catalogueVersion":"cat-2026-12-18.1","expectedRevision":15}'

curl -s -X PUT http://localhost:3001/api/rooms/$ROOM/vote \
  -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"proposalId":"<proposal-id>","decision":"approve","expectedRevision":16}'
```

The schemas in [`Shared/schemas.ts`](../Shared/schemas.ts) define all request payloads. Errors use `{ "error": "<code>", "message": "...", "issues"?: [...] }`, with `currentRevision` on stale revision conflicts. Validation returns `400`, missing/expired authentication `401`, insufficient organiser privileges `403`, unavailable private room `404`, and conflicts such as stale revisions or full rooms `409`.

## Sample data and expected figures

All planner prices, schedules, stays, routes and disruption scenarios are fictional. The [location index](../Data/india-locations.README.md) is sourced separately from GeoNames under CC BY 4.0 and supplies location suggestions and coordinates independently of planner coverage.

The planning catalogue contains Mussoorie, Rishikesh, Jaipur, Manali and Goa, with routes from Pune, Mumbai and Delhi. The six demo travellers' preferences live in [`Data/sample.ts`](../Data/sample.ts).

| Traveller | Origin | Budget |
| --- | --- | ---: |
| Rahul (organiser) | Pune | ₹10,000 |
| Sneha | Mumbai | ₹9,000 |
| Rohan | Delhi | ₹10,000 |
| Aditi | Pune | ₹8,000 |
| Karan | Mumbai | ₹9,500 |
| Meera | Delhi | ₹9,500 |

For the sample trip from 24–28 December 2026, the following figures are pinned by the planner and repair tests.

- Best fit is Mussoorie at ₹49,600 for the group, with Rishikesh at ₹41,000 as a cheaper alternative. Jaipur also fits, at ₹45,200.
- When Sneha lowers her budget to ₹6,500, the repaired plan returns one day earlier, uses a lower-priced lodge and Mumbai bus option, and retains all four activities.
- If Rohan subsequently leaves, repricing the old plan for five people puts Sneha ₹460 over budget. The planner selects a five-person cottage, bringing her cost back to ₹6,500.
- If the catalogue lacks any feasible five-person stay, the room remains in review with its previous agreement preserved.

For a full demo, create a trip as Rahul, join as the other travellers in separate tabs, save the sample preferences, compare, propose, approve unanimously, lower Sneha's budget, propose a repair and approve again. Then have Rohan leave and repeat the repair cycle with the remaining members.

## Privacy and security model

- The API derives the caller's user ID from a verified session token. Zod parsing and membership/organiser checks guard mutations at the API boundary.
- Shared room views exclude private answers, per-person costs, invite hashes, internal plans and other members' vote comments. Members may choose to share a travel persona. Organisers see pending public applications and RSVP responses.
- Public views contain selected trip and organiser details. Private rooms are excluded. Public applications are visible to the organiser and the applicant's own status is visible to the applicant.
- Personal room views contain the caller's preference, proposal/agreement estimates and vote. The API sends `Cache-Control: no-store`, and the frontend refetches when the personal and shared revisions differ.
- Invitation links use `/join/:roomId#invite=<secret>`. Only a hash and expiry are persisted on the server. The client strips the fragment after reading it, and rotation invalidates the previous secret. Invitation previews can return trip details when requested and the caller has a valid secret or membership.
- Logs contain a request ID, operation, outcome, duration and optional revision. Tests check that logs omit session tokens, invites, room/person names, budgets and request bodies. Responses include `X-Request-Id` for troubleshooting.
- Local authentication includes intentionally available demo accounts. Lambda refuses to run in development authentication mode and instead uses Cognito claims verified by API Gateway. The hosted demo offers Cognito-backed demo accounts and auto-confirmed registration. The local account service has no password reset, email verification or session revocation, and the current cloud client has no refresh-token flow.

## AWS deployment

The live [Amplify demo](https://main.d3tcrmqkv3uouo.amplifyapp.com/) is hosted in `ap-south-1`. The deployed resources were created via AWS APIs and the Amplify app uses manual deployment. The repository's infrastructure-as-code files provide a repeatable deployment path for a separate environment.

| Service | Implementation |
| --- | --- |
| Amplify Hosting | [`amplify.yml`](../amplify.yml) installs Bun, builds the frontend and publishes `Frontend/dist`. |
| API Gateway | HTTP API with a Cognito JWT authorizer on protected API routes and public registration, sign-in and demo routes. |
| Lambda | [`Server/src/lambda.ts`](../Server/src/lambda.ts) uses Hono with Node.js 24 on arm64. |
| Cognito | In-app email/password sign-in with `USER_PASSWORD_AUTH`, registration with demo auto-confirmation, and six configured demo accounts. |
| DynamoDB | [`DynamoStore.ts`](../Server/src/store/DynamoStore.ts) stores rooms, profiles and account data in a single table with `pk`/`sk` keys and conditional room updates. |
| CloudWatch | Sanitised JSON request logs with seven-day retention configured in the SAM template. |

To deploy a new environment, configure an AWS Budgets alert and install AWS CLI v2 and SAM CLI. From the repository root:

```bash
bun install --frozen-lockfile
bun run build:lambda
sam build --template-file template.yaml
sam deploy --guided --stack-name squadtrip --region ap-south-1
```

Use the [`template.yaml`](../template.yaml) parameters to configure permitted origins and a demo-account password. Seed the six demo Cognito users (`<userId>@squadtrip.example`) with that password, or use in-app registration. The template configures `AUTH_MODE=cognito`, `TABLE_NAME`, `COGNITO_REGION`, `COGNITO_USER_POOL_ID`, `COGNITO_CLIENT_ID` and `COGNITO_DEMO_PASSWORD` on Lambda. Keep credentials private.

Configure an Amplify Hosting app to build the repository with `amplify.yml` and the following ordered rewrites:

1. `/api/<*>` to `<ApiUrl>/api/<*>` (200 rewrite), using the SAM API URL output.
2. SPA route fallback to `/index.html` (200 rewrite), excluding static assets.

No frontend build-time authentication variables are required. The Amplify rewrite keeps API requests same-origin. `SQUADTRIP_ALLOWED_ORIGINS` can enable additional direct browser origins if needed.

In Cognito mode, protected requests use access tokens verified by API Gateway and the backend accepts the verified user subject and scope. Access-token expiry requires signing in again. Use separate test accounts and verify the trip lifecycle before launching a new environment.

## Test coverage

Run `bun test` to exercise the current suite. Its scope includes:

| Test area | Coverage |
| --- | --- |
| Authentication | Accounts, hashed passwords, token validity, profile updates and persistence |
| Rooms, invitations and applications | Idempotent creation, expiry, membership access, public projections, organiser decisions and capacity races |
| Preferences and planning | Private projections, date and budget validation, deterministic paise splits, missing routes, candidate ranking and read-only previews |
| Votes and repair | Proposal binding, stale revisions, approvals, budget/date/weather changes and member departures |
| Store and logging | Concurrent conditional writes, atomic persistence, personal itinerary isolation and log redaction |
| AWS adapters | Cognito account routes, verified claims and DynamoDB conditional writes |
| Geography and frontend helpers | Location search, terrain classification, trip artwork, date handling and invitation parsing |

## Credits and implementation notes

The initial local application, tests and fictional travel catalogue were produced with AI-assisted development using OpenCode and DeepSeek V4.1 Flash Fast from the Winter Hacks team playbook. Later development includes additional frontend and API iterations. See the [detailed project guide](SquadTrip_Detailed_Project_Guide.pdf) for the original project plan and [location data attribution](../Data/india-locations.README.md) for the geography source.

Current known limits include constrained catalogue coverage, a fixed room date window after creation, browser-local wishlists and packing progress, polling-based updates while pages are visible, and no ownership transfer. Weather previews are simulations. Route and stay figures do not represent live availability, reservations or payments.
