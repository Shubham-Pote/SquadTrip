# SquadTrip v1

A local-first group trip planner where friends join a room, add private limits, compare feasible trips, approve one plan, and repair it after a budget change, date change, weather disruption or cancellation.

Built for the Winter Hacks two-person playbook (steps 01–11) with the architecture board extras folded in. Runtime is **local-first, playbook-shaped**: same API, data shapes, revision/409 rules, integer-paise money and planner as the AWS build, with a dev token shim and a local store by default. The AWS deploy pass is wired in code (`DynamoStore`, SAM template, Cognito auth mode, Amplify build spec) and **deployed live in `ap-south-1`** — see [Deploy pass (AWS)](#deploy-pass-aws).

All prices, schedules, routes and disruptions are **fictional seeded samples**. No bookings, payments, live travel/weather APIs or refunds exist.

## Quick start

Requirements: [Bun](https://bun.sh) 1.4+ (tested on Bun 1.4.5 / Windows).

```bash
bun install
bun run dev        # API on port 3001, Frontend on 5174
```

Open http://localhost:5174. Choose one of six dev accounts (Rahul, Sneha, Rohan, Aditi, Karan, Meera). Two tabs or two browsers = two accounts, because the token lives in per-tab `sessionStorage`.

The frontend proxies `/api/*` to the API on the same `PORT` (default 3001). Override it once for both processes with `PORT=3002 bun run dev` (bash) or `$env:PORT=3002; bun run dev` (PowerShell).

Other scripts:

```bash
bun test                # 97 domain, API, privacy, log, auth, DynamoStore and concurrency tests
bun run typecheck       # tsc for Server and Frontend
bun run build:frontend  # production bundle to Frontend/dist
bun run build:lambda    # Lambda bundle to Server/dist/lambda.mjs
bun run dev:server      # API only
bun run dev:frontend    # frontend only
```

The API persists to `Server/.data/db.json` (gitignored). Delete that file to reset all rooms and profiles. Override with `SQUADTRIP_DATA_FILE`.

## How the journey works

1. **Sign in or create an account** — `POST /api/auth/register` creates a local account (`name`, unique `username`, password hashed with scrypt + salt, never returned) and signs the traveller in. `POST /api/auth/sign-in` checks the username and password. Six demo accounts remain available via `GET /api/dev/users` then `POST /api/dev/sign-in` on the same sign-in screen. Tokens are HS256 JWTs with API Gateway-shaped claims (`sub`, `name`, `scope: squadtrip/api`, `token_use: access`, `exp`, `iat`) signed with a local dev secret (`SQUADTRIP_DEV_JWT_SECRET`). `userId` always comes from the verified token, never the body.
2. **Create a room** — `CreateTrip.tsx` keeps one `creationRequestId` per form for retries. The server derives an opaque `roomId` from organiser + request ID and creates only if absent; repeat same-owner same-input requests return the existing room, conflicting reuse returns `409 creation_conflict`. Double-tap Create yields one room.
3. **Invite friends** — Organiser only. Server stores only `SHA-256(invite:secret)` plus expiry (24 h) and never returns/logs the secret again. Links are `/join/:roomId#invite=<secret>`; the browser reads the fragment and strips it from the address bar immediately. Replacing the link revokes the old one. The active link is kept in memory only; after a reload the organiser sees **Replace invitation** with a warning.
4. **Join** — Invite preview verifies hash, expiry, closure and capacity and returns only the room name. Join is idempotent for existing members, retries on a revision conflict, and fills the last seat atomically: two accounts racing for the last seat produce exactly one member and one `409 room_full`. The invite closes when full.
5. **Save private preferences** — `TripPreferences.tsx` loads only the caller's saved answer via `GET /rooms/:id/me`, parses the budget from a validated rupee decimal string into integer paise, and sends `expectedRevision`. Saving bumps revision and advances status `collecting -> ready`. Shared `GET /rooms/:id` never contains answers, invite hashes or costs. At 5 of 6 replies the room shows **Waiting for one friend**; at 6 of 6 Compare trips unlocks.
6. **Compare feasible trips** — `POST /rooms/:id/preview` (`kind: compare`) is a pure read. The planner checks every active member's answer, dates, firm needs, return buffers, stay capacity, shared split with deterministic remainder and individual budgets. It returns the best fit plus a cheaper alternative (one card when identical), each with the caller's own estimate only. `TripPlans.tsx` shows the candidate cards, fictional-rate labelling, details over catalogue metadata, and the What-if simulator.
7. **Vote and agree** — Organiser proposes a `candidateId`; the server recalculates it from current state, saves a fresh `proposalId`, clears old votes and sets `voting`. Votes bind to `proposalId` + `expectedRevision`; one decision per member (repeating the same decision is an idempotent no-op). `changes_requested` blocks acceptance. All active members approving creates an immutable agreement snapshot in the same conditional write. A new proposal archives the previous agreement to history.
8. **Repair a budget change** — Changing a saved answer while voting or after agreement saves the answer, clears active votes, archives the agreement and marks `review` in one conditional write. `TripPlans.tsx` shows the old agreement as historical, the repaired option beside it, highlighted changes, retained activities and the caller-only shortfall. Previews never write. The organiser proposes the repaired candidate for a fresh vote.
9. **Handle a cancellation** — Leaving removes the member and their answers, invalidates active votes, archives the current agreement to history, marks `review`, shrinks `size` by one so the seat never reopens, and closes the invite. Remaining members' approvals suffice (5 of 5). `TripRoom.tsx` confirms before leaving, then refreshes the room. No fit leaves the room in **Needs review** with the old agreement in history.
10. **Show the final itinerary** — `TripPlans.tsx` (`TripItinerary`) loads shared and personal views together and refetches when their revisions differ. Shared schedule, meeting point, activities and approvals are identical for every member; **My journey** shows only the caller's travel legs, return deadline and cost. Signing out clears the stored token and reloads a clean sign-in page.
11. **Local release pass** — Automated tests cover access, dates, costs, missing data, repeated votes, stale revisions and store-level conditional writes; logs carry only `requestId`, `operation`, `outcome`, `durationMs` and `revision`; this README covers setup, API, sample data, credits and AI disclosures.

Board extras implemented: different-dates repair (`kind: dates` preview plus date changes through `PUT /rooms/:id/me`), weather disruption preview (`kind: weather`, deterministic exclusion of the affected destination), What-if simulator (`kind: what-if` with budget/date/weather overrides), destination details in candidate cards, safe summary, trip history page with old agreements, dashboard with My trips + join-by-link, Manage members dialog for organiser removals, and profile name editing (`PATCH /profile`).

Product extras: local account creation and username/password sign-in alongside the demo travellers; travel personas derived from the saved travel style (shown on the preferences summary and next to squad members once they have replied, without exposing private answers); a required application form when asking to join a public trip (short message, optional travel style and departure city) that the organiser reviews before accepting or declining; a "Before you go" packing checklist on the itinerary generated from the agreed activities, season and travel modes; trip countdown and friendly status labels.

## UI and design

The single frontend lives in `Frontend/` and runs on Bun (`Frontend/src/index.ts`). It serves `index.html` on port 5174 and proxies `/api/*` to the API server (`PORT`, default 3001). It uses React 19, TypeScript, Tailwind CSS 4 (`bun-plugin-tailwind`), Radix UI primitives, Motion, React Day Picker, Number Flow, self-hosted Fontsource fonts (Baloo 2, DM Sans, Barlow Condensed) and `lucide-react` icons. Pages cover sign-in, the lobby with My Trips, Create Trip, Join Trip, Find Trips, Profile and the Trip Room tabs (overview, squad, preferences, plans, itinerary), with illustrated artwork bundled from `Frontend/src`.

## Architecture

```
Data/        packages.ts (5 destination packages + catalogueVersion), users.ts (6 dev accounts), sample.ts (sample scenario)
Shared/      types.ts (domain + API views), schemas.ts (Zod), dates.ts, money.ts
Server/src/  app.ts (Hono app factory + logging/error/CORS middleware)
             lambda.ts (handle(app) on Node.js 24 Lambda with DynamoStore + authMode from env)
             dev.ts (Bun local server)
             auth/tokens.ts (dev JWT issuer/verifier)
             store/Store.ts, MemoryStore.ts, JsonFileStore.ts, DynamoStore.ts
             algorithms/planner.ts (pure feasibility, split, scoring, repair ranking, schedule)
             lib/projection.ts (shared vs private views, candidate projection, repair diff)
             domain/room.ts (status, archive, member departure mutation)
             routes/ (me, rooms, invites, preferences, preview, proposals, votes, leave, dev)
Server/test/ auth, rooms, invites, preferences, preview, proposals/votes, repair, concurrency,
             money, itinerary/logs, public trips, accounts, dynamo, cognito-auth, helpers
Frontend/    Bun dev server + React 19 + TypeScript + Tailwind CSS 4 + Radix primitives
             src/index.ts (serves the app on 5174 and proxies /api/* to the API)
             src/App.tsx (sign-in, lobby, client routing), CreateTrip, JoinTrip, FindTrips,
                     Profile, TripRoom, TripPreferences, TripPlans, home.ts (API helper)
             src/auth.ts (PKCE hosted Cognito login for the deployed build; dev keeps the shim)
             src/home.test.ts, src/auth.test.ts, per-page CSS and bundled illustrated artwork
template.yaml (SAM: HTTP API + JWT authorizer + Cognito + Lambda + DynamoDB + log retention)
amplify.yml   (Amplify build spec: installs Bun, builds Frontend/dist)
```

Rules kept from the plan:

- Guards live at the API boundary (Zod parsing, membership, organiser check, supported catalogue options, room-window dates). `planner.ts` is pure and takes plain inputs.
- One `Store` interface; `updateRoom(roomId, expectedRevision, mutator)` is the single conditional write. `MemoryStore` checks, mutates and commits synchronously; `JsonFileStore` serializes writes through one queue and persists via temp-file + rename; a throwing mutator leaves stored state untouched. Store-level tests prove exactly one of two same-revision writes succeeds on both stores.
- `GET /rooms/:id` is a shared projection only. Personal data never passes through it. `GET /rooms/:id/me` and preview responses include only the caller's own estimate and are sent with `Cache-Control: no-store` (all `/api` responses are `no-store`).
- Server code uses only standard Node/Web APIs (`node:crypto`, `node:fs`) plus Hono/Zod; no Bun-only APIs in `Server/src`.
- `Server/src` is bundled for Lambda via `bun run build:lambda`; `lambda.ts` uses `DynamoStore` and sets `authMode: 'cognito'` from `AUTH_MODE`, refusing to start on Lambda without Cognito mode so dev routes never deploy.

### Design choices worth knowing

- **`Proposal.plan` / `Agreement.plan` snapshot.** The locked data shapes had `terms` and shared fields, which cannot rebuild a personal estimate or repair diff after votes advance the room revision. Each proposal/agreement stores the chosen `PlanChoice` internally so quotes and diffs are deterministic. Projections explicitly strip it; it never reaches shared responses.
- **Error codes.** Non-members receive `404 room_not_found` on member-only routes so strangers cannot learn a room exists by guessing IDs; members lacking the organiser role receive `403 forbidden`. Validation is `400 validation_error` with field issues; stale revision/proposal and seat races are `409`; invite invalid/expired/closed are `403`; full room / room not open are `409`.
- **Money.** Integer paise everywhere in the backend. Shared fixed costs split with deterministic remainder allocation: first `members` in room order get the extra paise. `splitSharedPaise` is tested.
- **Scoring.** `score = 0.50 * average interest match + 0.30 * lowest interest match + 0.20 * average budget left`. Interest match is matched selected interests / selected interests per member. Feasible means every active member has an answer, travel fits dates/origins/firm needs/return buffers, stay capacity covers active members, and each member's total is `<= budgetPaise` (equal passes). Missing return legs or non-positive rates exclude the route; nothing is guessed.
- **Repairs.** Search is flexible over sub-windows of the room window for budget/cancellation/weather, fixed for compare/what-if/dates. Ranking: same destination, more retained activities, fewer date/route changes, lower group cost, higher score. Baseline is the current agreement, else the latest historical agreement, else the active proposal. Preview always reads only.
- **Weather disruption.** Deterministic: a `disruption` override removes the affected destination from consideration; the same repair ranking picks the alternative. (The planner also has an `outdoor` flag on activities for future partial weakening, not used by v1 disruption.)
- **Dates.** `kind: dates` previews a different window without writing. Saving changed member date limits goes through `PUT /rooms/:id/me`, which clears votes and marks review like a budget change. Editing the room's own window after creation is not implemented in v1 (out of scope for the local pass).
- **Invites after leave.** Leaving decrements `size` by one (`size = max(members.length, size - 1)`) and closes the invite. A full room that loses a member becomes `size = members.length`, so the seat cannot reopen and a new invite returns `409 room_full`.
- **Leave rules.** The organiser cannot leave once a plan is being voted on, agreed or reviewed (`409 organiser_cannot_leave`), and cannot remove themselves. Manage members reuses the cancellation path.
- **Previews and proposing.** A proposal must name a candidate the server can regenerate from the room's real state and window. What-if-only or out-of-window candidates are rejected with `409 candidate_unavailable`.

## API examples

Base URL `http://localhost:3001/api`. All routes except dev sign-in/users require `Authorization: Bearer <token>`.

```bash
# 1. Sign in as a dev account
curl -s -X POST http://localhost:3001/api/dev/sign-in \
  -H "Content-Type: application/json" -d '{"userId":"rahul"}'

# 2. Create a room (idempotent on organiser + creationRequestId)
curl -s -X POST http://localhost:3001/api/rooms \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"name":"Winter Escape","startDate":"2026-12-24","endDate":"2026-12-28","size":6,"destination":"Mussoorie","creationRequestId":"demo-001"}'

# 3. Issue an invite (organiser only; secret is returned once)
curl -s -X POST http://localhost:3001/api/rooms/$ROOM/invites -H "Authorization: Bearer $TOKEN"

# 4. Preview then join with the returned secret
curl -s -X POST http://localhost:3001/api/rooms/$ROOM/invite-preview \
  -H "Authorization: Bearer $SNEHA_TOKEN" -H "Content-Type: application/json" -d '{"secret":"..."}'
curl -s -X POST http://localhost:3001/api/rooms/$ROOM/join \
  -H "Authorization: Bearer $SNEHA_TOKEN" -H "Content-Type: application/json" -d '{"secret":"..."}'

# 5. Save private preferences (expectedRevision is required)
curl -s -X PUT http://localhost:3001/api/rooms/$ROOM/me \
  -H "Authorization: Bearer $SNEHA_TOKEN" -H "Content-Type: application/json" \
  -d '{"expectedRevision":4,"origin":"Mumbai","earliestDeparture":"2026-12-24","latestReturn":"2026-12-28","budgetPaise":900000,"interests":["mountain-walk","cafe-hopping","local-food"],"firmNeeds":[]}'

# 6. Compare feasible trips (pure read)
curl -s -X POST http://localhost:3001/api/rooms/$ROOM/preview \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"expectedRevision":15,"kind":"compare"}'

# 7. Propose the best-fit candidate, then vote
curl -s -X POST http://localhost:3001/api/rooms/$ROOM/proposals \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"candidateId":"cand_...","catalogueVersion":"cat-2026-12-18.1","expectedRevision":15}'
curl -s -X PUT http://localhost:3001/api/rooms/$ROOM/vote \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"proposalId":"prop_...","decision":"approve","expectedRevision":16}'

# 8. Budget repair preview after saving a lower budget, and cancellation preview/leave
curl -s -X POST http://localhost:3001/api/rooms/$ROOM/preview \
  -H "Authorization: Bearer $SNEHA_TOKEN" -H "Content-Type: application/json" \
  -d '{"expectedRevision":23,"kind":"budget"}'
curl -s -X POST http://localhost:3001/api/rooms/$ROOM/preview \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"expectedRevision":34,"kind":"cancellation","overrides":{"memberId":"rohan"}}'
curl -s -X POST http://localhost:3001/api/rooms/$ROOM/leave -H "Authorization: Bearer $ROHAN_TOKEN"

# 9. Private view, weather simulation, what-if and safe shared view
curl -s http://localhost:3001/api/rooms/$ROOM/me -H "Authorization: Bearer $TOKEN"
curl -s -X POST http://localhost:3001/api/rooms/$ROOM/preview \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"expectedRevision":15,"kind":"weather","overrides":{"weather":{"destinationId":"mussoorie","severity":"disruption"}}}'
curl -s -X POST http://localhost:3001/api/rooms/$ROOM/preview \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"expectedRevision":15,"kind":"what-if","overrides":{"budgetPaise":400000,"dateWindow":{"start":"2026-12-24","end":"2026-12-27"}}}'
```

Error bodies are `{ "error": "<code>", "message": "...", "issues"?: [...] }` plus `currentRevision` on stale-revision conflicts.

## Sample data and expected numbers

`Data/users.ts` has six dev accounts. `Data/sample.ts` has their sample answers for 24–28 Dec 2026:

| Account | Origin | Budget | Sample interests / firm needs |
|---|---|---|---|
| Rahul (organiser) | Pune | ₹10,000 | mountain-walk, bonfire, cafe-hopping; no-overnight-bus |
| Sneha | Mumbai | ₹9,000 | mountain-walk, cafe-hopping, local-food |
| Rohan | Delhi | ₹10,000 | mountain-walk, sunrise-point, stargazing; no-overnight-bus |
| Aditi | Pune | ₹8,000 | mountain-walk, bonfire, stargazing |
| Karan | Mumbai | ₹9,500 | mountain-walk, cafe-hopping, local-food; no-late-arrival |
| Meera | Delhi | ₹9,500 | mountain-walk, sunrise-point, local-food |

`Data/packages.ts` has five seeded destination packages: Mussoorie, Rishikesh, Jaipur, Manali, Goa. These are constructed so the playbook sample numbers derive from the data and are pinned in tests (`Server/test/money.test.ts`, `Server/test/repair.test.ts`), never hardcoded in the planner:

- Compare (full 24–28 Dec window): **Mussoorie ₹49,600** (best fit, Oakwood Ridge Resort) and **Rishikesh ₹41,000** (cheaper alternative). Jaipur is feasible at ₹45,200; Manali and Goa fail sample budgets/firm needs.
- Per person on Mussoorie: Pune ₹7,200, Mumbai/Delhi ₹8,800. Rishikesh: Pune ₹6,000, Mumbai ₹7,200, Delhi ₹7,300.
- Budget repair: Sneha lowers ₹9,000 to **₹6,500**. Repaired plan returns 27 Dec, switches to Pinewood Lodge (shared stay + local travel **₹13,800 ÷ 6 = ₹2,300**), uses the Mumbai saver bus (**₹3,000**) plus extras (**₹1,200**) = **₹6,500**; the mountain walk and all four activities are retained. Removing the cheaper route makes the planner return no solution.
- Cancellation: Rohan leaves 6 → 5. Old plan repriced for five would be ₹13,800 ÷ 5 = **₹2,760**, Sneha **₹6,960** (₹460 over). Repaired plan uses the five-person Deodar Cottage stay **₹11,500 ÷ 5 = ₹2,300**, bringing Sneha back to **₹6,500**. Five fresh approvals confirm it.
- No-fit path: removing the five-person stays from the catalogue turns a cancellation into **Needs review** with no solution reasons that name no one, old agreement kept in history.

You can also demo through the UI: `bun run dev`, create a room as Rahul, invite via the link, join in another tab as Sneha, save preferences in My Preferences (or call the API for the rest with `Data/sample.ts` values), then follow Explore Plans → propose → vote → Itinerary → preferences budget change → revised plans → propose → approve all → Rohan leaves → revised plans → propose → approve all five → Itinerary.

## Privacy, security and logs

- `userId` comes only from verified token claims. Body fields like `userId`/`organiserId` are ignored/stripped by boundary parsing.
- Shared `GET /rooms/:id` excludes `answers`, invite hash, `perPersonPaise`, `personal`, `plan` and other members' votes/comments. It includes the member roster names and shared events/log, which both serve the room and manage-members UI.
- `GET /rooms/:id/me` returns only the caller's preference, their own current/previous/proposal estimates and their own vote summary; `Cache-Control: no-store` on every API response.
- Invite secrets are high-entropy random, sent in request bodies only, stored as hash + expiry, and kept in the URL fragment rather than the query string.
- Logs are structured JSON lines with `requestId`, `operation`, `outcome`, `durationMs` and optional `revision` only. No tokens, invite secrets, bodies, room names, person names, budgets or costs. A test serialises the captures from a full flow and asserts none of those appear. `X-Request-Id` response header matches the log entry.
- Every read checks token expiry (verifying JWT `exp` on each request) and membership. Removed/leaver accounts get `404` on room, personal, preview and vote routes.
- Frontend sessions live in per-tab `sessionStorage`; sign-out clears the stored token and reloads the sign-in page. Trip Room loaders refetch when shared and personal revisions differ.

## Tests

`bun test` currently runs **97 tests / 2503 assertions across 16 files**:

| File | Covers |
|---|---|
| `auth.test.ts` | dev accounts, distinct IDs, 401 for missing/malformed/tampered/wrong-scope/expired tokens, profile update, no-store |
| `rooms.test.ts` | idempotent create, conflicting reuse, concurrent double-tap, opaque IDs, stranger blocked on all member routes, validation, shared projection |
| `invites-join.test.ts` | organiser-only issue, hashed storage, replace revokes old, preview returns name only, expiry, idempotent join, full room, last-seat race exactly one winner |
| `concurrency.test.ts` | store-level same-revision race on MemoryStore and JsonFileStore, throwing mutator leaves state unchanged, atomic create |
| `preferences.test.ts` | private answers absent from shared view, reply states 1..6, 5/6 waiting, 6/6 ready, edit keeps count, stale 409, validation 400, own-data retrieval |
| `money.test.ts` | rupee decimal string <-> paise, sample totals derived, candidate ID versioning, equal-to-limit passes, remainder split, missing return/rate exclusion, overnight bus/late arrival exclusion, date windows, capacity, budget repair, cancellation sample, weather, single-card dedup |
| `preview.test.ts` | compare cards, caller-only estimates, pure read proof, stale revision, single-card, generic no-solution, what-if no writes |
| `proposals-votes.test.ts` | organiser-only propose, server recalculation, vote binding, idempotent repeat, changes request blocks, all-approve snapshot, immutable agreement, new proposal clears votes + archives history, stale proposal 409 |
| `repair.test.ts` | full budget repair flow with exact sample diffs/shortfalls, no-saver refusal, full cancellation flow with ₹460→₹6,500 repricing, no-fit needs review, dates preview, weather preview, manage members/leave restrictions |
| `itinerary-logs.test.ts` | two-account shared/personal views, no cross-budget leakage, token expiry on read, log field whitelist and sanitisation, request-id header match |
| `accounts.test.ts` | register/sign-in, unique and reserved usernames, wrong credentials, hashed passwords and JSON-file persistence, travel personas in shared views |
| `public-trips.test.ts` | public trip listing and details, safe public projection, join applications (required message, organiser-only visibility, decline, capacity race) |
| `dynamo.test.ts` | DynamoStore conditional writes and same-revision race, mutator throw, delete tombstone, profile/account isolation, paginated room listing |
| `cognito-auth.test.ts` | Cognito mode hides dev/account routes, reads verified API Gateway authorizer claims, rejects missing sub/scope, persists profile patches |
| `Frontend/src/home.test.ts` | local date formatting and invitation link parsing |
| `Frontend/src/auth.test.ts` | Cognito PKCE authorize URL, state check, code exchange, token storage and sign-out URL |

## Credits and AI disclosures

- Source spec: **SquadTrip — Winter Hacks Team Playbook** (11 steps), architecture board and handoff plan. The [SquadTrip Detailed Project Guide](Docs/SquadTrip_Detailed_Project_Guide.pdf) is tracked in the repository. Other working documents are kept locally under `Docs/`.
- Stack: React 19, Tailwind CSS 4, Radix UI, Motion, React Day Picker, Number Flow, Zod, Hono 4, `@hono/aws-lambda`, Bun 1.4 runtime/test runner, TypeScript, Fontsource fonts (Baloo 2, DM Sans, Barlow Condensed) and `lucide-react` icons.
- UI direction: illustrated travel journal in `Frontend/` with bundled artwork; the earlier `Client/` (Editorial Trail / Vite) was removed when `Frontend/` became the only frontend.
- **AI disclosure:** the code, tests, seeded catalogue numbers and this README were generated by an AI coding agent (OpenCode with DeepSeek V4.1 Flash Fast) in a single build session from the playbook and plan, with automated tests and live browser verification in Brave. No human wrote or reviewed the implementation line by line in this session. All prices/data are fictional and need human review before any public demo or deploy. Do not present the AI-generated code as hand-written.
- No paid APIs, external datasets, maps, Bedrock, live fares, payments or booking integrations are used.

## Deploy pass (AWS)

Deployed live on **20 Dec 2026** in account `976223243025` (`ap-south-1`), created through AWS API calls (boto3), not as a CloudFormation stack:

- **Frontend (Amplify Hosting, manual deploy):** https://main.d3tcrmqkv3uouo.amplifyapp.com — SPA and `/api/<*>` → API Gateway rewrites; `SQUADTRIP_COGNITO_DOMAIN` and `SQUADTRIP_COGNITO_CLIENT_ID` inlined at build time.
- **API:** https://w1gat3f1hl.execute-api.ap-south-1.amazonaws.com — HTTP API `squadtrip-api`, Cognito JWT authorizer requiring `squadtrip/api`, route `ANY /api/{proxy+}`.
- **Lambda:** `squadtrip-api` (Node.js 24, arm64, 256 MB); **DynamoDB:** `squadtrip`; **Logs:** `/aws/lambda/squadtrip-api`, 7-day retention.
- **Cognito:** pool `ap-south-1_UluTD8zEn`, public SPA client `46uro8c5digif7ucvm43jqltbt` (auth code + PKCE), hosted domain `https://squadtrip-976223243025.auth.ap-south-1.amazoncognito.com`.
- **Budget alert:** `squadtrip-monthly`, $5/month with email alerts.
- **Demo users** (admin-confirmed): `jayeshpatil9028+demo1@gmail.com` and `jayeshpatil9028+demo2@gmail.com`.
- **Artifact bucket:** `squadtrip-artifacts-976223243025` (Lambda zip).

Live smoke test in Brave (hosted login via Cognito for both demo users): profile init/edit persisted in DynamoDB → create trip (`AWS Explorer`, 2 travellers) → invitation link → second account invitation preview and join → 7-question preferences quiz for both members → plan comparison (Mussoorie) → organiser proposal → both approvals → confirmed itinerary, personal journey/cost, packing checklist → budget edit reopening review → weather what-if preview (read-only) → second member leave → organiser delete trip → sign-out. Unauthenticated API calls returned `401`; no `internal_error` log events. `template.yaml` and `amplify.yml` remain the repeatable infrastructure-as-code path but are not the source of record for the live resources; the live Amplify app is manual-deploy (no Git auto-build). The table below describes both the code and the setup:

| Piece | In repo | Account-side setup still needed |
|---|---|---|
| **DynamoDB** | `Server/src/store/DynamoStore.ts`: single table `pk`/`sk` (rooms `ROOM`/roomId, profiles `PROFILE`/userId, accounts `ACCOUNT`/username, deleted-room tombstones), one conditional `PutItem` per room write, strongly consistent reads | Table created by `template.yaml` (on-demand billing) |
| **Lambda** | `Server/src/lambda.ts` + `bun run build:lambda` → `Server/dist/lambda.mjs` (Node ESM bundle, AWS SDK bundled). `AUTH_MODE=cognito` keeps the dev shim out; Lambda refuses to boot in dev mode | Role/function created by `template.yaml` (Node.js 24, arm64, 256 MB, 15 s) |
| **Cognito** | Frontend `src/auth.ts` does hosted UI authorization code + PKCE (no client secret), stores the access token in per-tab `sessionStorage`, initialises the profile name from the ID token once, and signs out through Cognito `/logout`. Server `requireAuth` reads API Gateway's verified JWT claims (`sub`, `scope`) and requires `squadtrip/api` | User pool (email sign-in, required `name`, email verification), resource server scope `squadtrip.api` → `squadtrip/api`, public app client with auth-code flow, hosted domain prefix `squadtrip-<accountId>` created by `template.yaml` |
| **API Gateway (HTTP API)** | Default-deny Cognito JWT authorizer (issuer from pool + client audience + `squadtrip/api` scope) on `ANY /api/{proxy+}`; CORS enabled for same-origin proxy use | Created by `template.yaml` |
| **Amplify Hosting** | `amplify.yml` installs Bun, runs `bun install --frozen-lockfile` and `bun run build:frontend`, publishes `Frontend/dist` | Connect GitHub repo/branch; set build env vars `SQUADTRIP_COGNITO_DOMAIN` (stack output) and `SQUADTRIP_COGNITO_CLIENT_ID`; add rewrite rules below |
| **CloudWatch Logs** | Existing sanitised JSON logger goes to stdout | `/aws/lambda/squadtrip-api` log group with 7-day retention from `template.yaml` |

Deploy order:
1. Create an **AWS Budgets** cost budget with an email alert (billing console) **before** deploying anything.
2. Build the Lambda bundle: `bun run build:lambda`. Install AWS CLI v2 + SAM CLI if needed.
3. Deploy the stack (temporary localhost callbacks until Amplify exists):
   `sam build --template-file template.yaml && sam deploy --guided --stack-name squadtrip --region ap-south-1`
4. Create the Amplify app for this repo/branch using `amplify.yml`; set `SQUADTRIP_COGNITO_DOMAIN` = `CognitoDomain` output and `SQUADTRIP_COGNITO_CLIENT_ID` = `UserPoolClientId` output. Add rewrite rules:
   - `/api/<*>` → `<ApiUrl>/api/<*>` — **Rewrite (200)** reverse proxy to the HTTP API.
   - SPA fallback: `</^[^.]+$|\.(?!(css|gif|ico|jpg|js|png|txt|svg|woff|woff2|ttf|map|json)$)([^.]+$)/>` → `/index.html` — **Rewrite (200)**.
5. Update the stack with the Amplify URLs:
   `sam deploy --stack-name squadtrip --parameter-overrides CognitoCallbackUrl=https://main.<amplify-id>.amplifyapp.com/auth/callback CognitoLogoutUrl=https://main.<amplify-id>.amplifyapp.com/`
6. Open the Amplify URL in two browsers/tabs; sign up with real email addresses (Cognito's default sender verifies email and is limited to 50 emails/day). Each tab keeps its own token in `sessionStorage`, so two accounts can run the full journey.

Notes:
- Local `bun run dev` is unchanged (dev shim, local JSON store). In Cognito mode, `/api/dev/*` and `/api/auth/*` are not registered at all.
- `SQUADTRIP_ALLOWED_ORIGINS` (comma-separated) is optional; Amplify's `/api` rewrite keeps browser calls same-origin, and API Gateway CORS handles preflights. Set it only if the browser calls the execute-api URL directly.
- No SES, SQS, Secrets Manager, Route 53, WAF, Bedrock or custom domain are used. Cognito's pricing tier must include managed login/OAuth; check current tier rules in the console before creating the pool.

## Known limits (v1 local release pass)

- The live AWS deployment exists (see [Deploy pass (AWS)](#deploy-pass-aws)), but it was created via AWS API calls rather than `sam deploy`. `template.yaml` is not yet the stack of record for those resources, and the live Amplify app is manual-deploy: frontend changes need a rebuild + manual deployment (or connect the repo to `amplify.yml`).
- Live verification covered the two-account journey through confirmed agreement, itinerary, packing list, budget review, weather what-if, leave and delete. Not yet exercised live: a successful repaired re-agreement after budget/cancellation (lowered budgets on this 2-traveller window returned no fit), dates repair, public trip applications, and the original 6-person sample walkthrough.
- Local `bun run dev` still uses `JsonFileStore`/MemoryStore and the dev token shim; `JsonFileStore` serializes concurrent writes within one process only. Deployed Lambda uses `DynamoStore` conditional writes instead.
- In Cognito mode there is no refresh-token flow: access tokens last 1 hour, then the next 401 clears the tab token and shows the sign-in button again.
- No websockets/push. Other browsers update on refresh, window focus or navigating back to the room.
- Room date window itself cannot be edited after creation; dates repair is previewed via `kind: dates` and persisted through each member's private date limits via `PUT /rooms/:id/me`.
- No ownership transfer; organiser cannot leave while a vote/agreement/review is active and cannot remove themselves. A room left without members would have no organiser.
- Weather disruption is deterministic destination exclusion; the `outdoor` activity flag is present for future partial weakening but not used in v1.
- `Proposal.plan` / `Agreement.plan` are additive internal fields beyond the handoff's locked shapes, needed for deterministic estimates/diffs; projections exclude them.
- Local accounts live in the same JSON-file store as rooms (`accounts` map with scrypt `salt:hash` passwords). There is no email verification, password reset or session revocation yet; Cognito replaces these at deploy.
