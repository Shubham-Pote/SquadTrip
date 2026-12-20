# SquadTrip frontend UI and UX plan

**Handoff date:** 20 December 2026  
**Working directory:** `Frontend/`  
**Current instruction:** Build frontend pages and interactions only. The user will schedule checks and testing later.  
**Resume at:** [Work package 2: finish the main journey](#work-package-2-finish-the-main-journey).

This file records the current workspace, the intended experience, and the remaining work. Use it as the continuation of the [earlier frontend proposal](./SquadTrip-Frontend-Plan.md). Keep the existing application and illustrations. The status below describes code in the workspace, including uncommitted changes.

## Contents

1. [Handoff and scope](#handoff-and-scope)
2. [Travellers and journeys](#travellers-and-journeys)
3. [Navigation and page inventory](#navigation-and-page-inventory)
4. [Visual design system](#visual-design-system)
5. [Interaction and accessibility rules](#interaction-and-accessibility-rules)
6. [Account, home, and navigation screens](#account-home-and-navigation-screens)
7. [Creation, invitations, and the trip room](#creation-invitations-and-the-trip-room)
8. [Preferences, availability, budget, and wishlist](#preferences-availability-budget-and-wishlist)
9. [Comparison, voting, and Plan Rescue](#comparison-voting-and-plan-rescue)
10. [Public discovery and trust](#public-discovery-and-trust)
11. [Preparation, Travel Mode, and expenses](#preparation-travel-mode-and-expenses)
12. [Profile, travel passport, and memories](#profile-travel-passport-and-memories)
13. [Data boundaries and dependencies](#data-boundaries-and-dependencies)
14. [Delivery order and resume checklist](#delivery-order-and-resume-checklist)
15. [Deferred review and test plan](#deferred-review-and-test-plan)
16. [Research and references](#research-and-references)

## Handoff and scope

### What to do in the next session

1. Read this section, the page inventory, and the next unfinished work package.
2. Read the relevant frontend component and its styles before editing.
3. Preserve existing changes. The workspace had substantial changes and deletions before this redesign.
4. Work in `Frontend/src/`. Reuse the current data and existing API calls. Keep server files, shared contracts, sample data, and infrastructure unchanged.
5. Build pages and their interactions. Keep unfinished server-dependent actions out of the normal journey.
6. Update the handoff table when a page changes. Distinguish code written from behaviour verified.
7. Leave builds, type checks, automated tests, browser walkthroughs, and screenshots for the later review pass requested by the user.

**Implementation resumed on 20 December 2026 at Work package 1.** Checks, tests, browser walkthroughs, and screenshots remain deferred until requested. Avoid resetting the repository, replacing the application, discarding uncommitted work, or deleting `Server/.data/db.json`.

### Current workspace

| Area | What exists now | What remains |
| --- | --- | --- |
| Identity | Illustrated sign-in, local registration, six demo travellers, profile editing | Optional introduction, clearer account recovery limits, consistent form feedback |
| Shell | Desktop header, mobile bottom navigation, notification bell, profile, sign out | Preserve navigation context, improve narrow layouts, unify headers |
| Dashboard | Greeting, next trip, pending actions, shortcuts, trip groups, destination inspiration | Prioritise active trips, improve empty and stale states, connect saved trips |
| Creation | Illustrated preview, optional destination, date range, size, visibility, description, three shortcuts | Make the choices clearer, support flexible planning when data allows it |
| Invitations | Direct access to Squad after creation, copy, WhatsApp draft, local QR generation, invitation postcard, RSVP | Improve link recovery, deadline communication, and reminder states |
| Trip room | Overview, Squad, Preferences, conditional Plans and Itinerary tabs, recent activity, confirmation dialogs, automatic refresh | Consolidate next actions, show updates without losing drafts, improve deep links |
| Planning | Seven questions, editable summary, opt-in persona, plan comparison, proposals, votes, simulations, history | Stronger comparisons, personal cost details, explanations, dedicated recovery experience |
| New trip pages | Availability, My budget, Wishlist, and Travel Mode have frontend drafts | **Unverified.** Connected to room navigation, preference edit shortcuts, and empty/stale/access states; still needs review |
| Discovery | Search, public cards, details, application form, organiser decisions, pending and declined applications | Filters, saved trips, application management, safety information |
| On the trip | Confirmed itinerary, personal legs, packing list, first Travel Mode page | Day-specific travel details, preparation, expense screens, export |
| After the trip | Profile, completed journeys, destination stamps | Recap, journal, repeat trip, privacy-aware sharing |

### Decisions already made

- Prioritise groups of friends. Support solo applicants through a separate public journey.
- Keep the existing dark plum background, peach actions, illustrated landscapes, and travel-journal details. Use warm paper tones in selected illustrations and tickets.
- Keep the trip room as the place to resume work. Put the most useful action above the member list.
- Let an organiser invite friends before answering the preference questions.
- Respect each traveller's private limits. Only display information the current view permits.
- Preserve individual approval of the exact proposal. Material changes reopen the decision.
- Treat all catalogue rates, routes, schedules, and disruptions as fictional examples.
- Prefer existing React components, CSS, Radix, Lucide, Motion, and DayPicker. Avoid a new router, state library, UI framework, or icon set for this work.

### Important handoff details

- Earlier work in this session changed API and shared files for RSVP, squad closure, summary fields, and persona consent. Preserve those changes. The user later restricted further implementation to frontend work.
- The main local development server used `http://localhost:5174` with the API on port `3001`. The API process may still have the older server code loaded. Handle that during the later review pass.
- The earlier browser walkthrough used temporary databases on different ports. Those examples do not establish the contents of the user's main database.
- Earlier checks covered a subset of the app. The four new pages were added after the user deferred testing. They have no verification claim.
- The original implementation lives in `Frontend/`. Do not revive the old `Client/` tree.

## Travellers and journeys

### Organiser

The organiser wants to establish interest, send one useful invitation, and stop chasing answers in a group chat.

1. Create a trip idea with a name, a proposed window, and an expected size.
2. Choose private or public visibility. Keep private as the default.
3. Share an invitation or review applications.
4. See confirmed members, tentative replies, open seats, and missing preferences separately.
5. Confirm a smaller squad when appropriate. Explain who loses access before closing seats.
6. Compare feasible options, propose a plan, and follow the vote.
7. Review disruptions, prepare the group, and reopen the agreed itinerary during travel.

### Invited traveller

The traveller wants to understand the commitment before joining and disclose personal constraints privately.

1. Open the invitation. Preserve the intended trip through sign-in or registration.
2. Read the host, dates, destination, description, and group size.
3. Join, reply **Maybe**, or reply **Can't make it**.
4. After joining, see the trip overview immediately. Complete preferences at a convenient time.
5. See personal cost, travel time, departure, and return details before voting.
6. Understand any change to an earlier approval before agreeing again.
7. Find today's plan and the meeting point without searching previous messages.

### Solo traveller

The traveller wants enough information to decide whether the trip and the group suit them.

1. Browse public trips by destination, date, pace, and availability where supported.
2. Read the organiser's description and known arrangements. Distinguish proposals from confirmed details.
3. See what the organiser can read in the application.
4. Apply, track the decision, and enter the member room only after acceptance.
5. Use the same private preference and voting flow as invited friends.

### Example to keep the screens consistent

Use **Himalayan Escape** as design copy when making static mockups. Rahul organises a proposed 26 to 30 December trip for six travellers. Sneha starts from Mumbai. Two travellers join, one replies **Maybe**, and three seats remain unclaimed by anyone who has replied.

The interface must say **2 of 6 joined**, **4 open seats**, and **1 maybe**. A tentative reply reserves no seat. If both members submit preferences, the group is still gathering. Rahul can invite more people or confirm a squad of two. The planner may suggest another destination. Once everyone agrees, the actual destination and dates take precedence over the original idea.

Use live room values in the app. Keep example names, dates, and amounts out of production components.

## Navigation and page inventory

### Existing routes

All paths below are relative to the frontend origin. `:id` represents the room ID.

| Route | Screen | Main implementation | Entry and exit |
| --- | --- | --- | --- |
| Any signed-out route | Sign in or register | `src/App.tsx` | Return to the requested route after authentication |
| `/` | Home | `src/App.tsx`, `src/Dashboard.tsx` | Resume a trip or choose an entry action |
| `/trips` | My trips | `src/Dashboard.tsx` | Open an active, planning, or past trip |
| `/notifications` | Notifications | `src/Dashboard.tsx` | Open the relevant room section or public application |
| `/create` | Create a trip | `src/CreateTrip.tsx` | Open Squad after creation. Back returns to the source |
| `/join` | Paste invitation | `src/JoinTrip.tsx` | Inspect before responding |
| `/join/:id#invite=…` | Invitation postcard | `src/JoinTrip.tsx` | Keep the fragment secret in memory. Remove it from the address bar |
| `/find` | Explore | `src/FindTrips.tsx` | Search and open public details |
| `/find/:id` | Public trip details | `src/FindTrips.tsx` | Apply, view status, or open an existing membership |
| `/rooms/:id` | Trip room | `src/TripRoom.tsx` | Overview, Squad, Preferences, Plans, Itinerary |
| `/rooms/:id/availability` | Availability | `src/TripPages.tsx` | Return to the room or open personal preferences |
| `/rooms/:id/budget` | My budget | `src/TripPages.tsx` | Return to the room or edit personal preferences |
| `/rooms/:id/wishlist` | My wishlist | `src/TripPages.tsx`, `src/Wishlist.tsx` | Save ideas locally and return to the room |
| `/rooms/:id/travel` | Travel Mode | `src/TripPages.tsx` | Open a day or return to the full itinerary |
| `/profile` | Profile and passport | `src/Profile.tsx` | Edit identity or inspect past travel |

### Proposed routes and ownership

These paths are design targets. The existing router does not yet recognise them. Add each route with its working page and entry point.

| Target | Purpose | Preferred entry |
| --- | --- | --- |
| `/saved` | Saved public trips and destination ideas | Explore and Home |
| `/applications` | All submitted applications | Notifications and Explore |
| `/rooms/:id/compare` | Expanded plan comparison | Plans |
| `/rooms/:id/decision` | Current proposal and vote | Plans and pending actions |
| `/rooms/:id/rescue` | Compare the previous and revised plan | Overview and Plans |
| `/rooms/:id/prepare` | Packing, tasks, and reservation details | Confirmed overview |
| `/rooms/:id/expenses` | Spending, splits, balances, and settlement | Travel Mode and completed trip |
| `/rooms/:id/recap` | Trip summary and memories | Past trips and passport |
| `/profile/passport` | Full stamp collection and timeline | Profile |
| `/profile/preferences` | Reusable travel defaults | Profile |
| `/profile/privacy` | Sharing choices and device data | Profile |

Keep short actions in dialogs. Examples include replacing a link, declining a request, choosing a day, and confirming removal. Give long tasks a page with a URL and a clear return path.

### Desktop and mobile navigation

| Context | Desktop | Mobile |
| --- | --- | --- |
| Main pages | Brand, Home, Explore, My trips, Create, bell, avatar, Sign out | Brand, bell, sign out at the top. Home, Explore, Create, My trips, Profile at the bottom |
| Create, Join, and quiz | Focused page with Back and task title | Single column. Keep the main action reachable above the keyboard |
| Room | Back, room identity, stage-specific tabs, contextual actions | Compact banner and fully visible tabs. Put secondary pages in the overview tools |
| Room subpage | Back to trip room, trip name, illustrated page header | Short header with the same return action |
| Modal | Centred dialog with a readable maximum width | Sheet or full-height dialog for dense forms. Preserve visible close and submit buttons |

Navigation requirements:

- Preserve the previous list's filters, selected group, and scroll position on Back.
- A direct link needs a fallback destination. A room tool returns to its room. A public detail returns to Explore.
- Selecting a destination on Home pre-fills Create. A normal Create action opens a clean form.
- A notification opens its relevant section. If that section is no longer available, explain the change and show Overview.
- Keep browser Back, Forward, and refresh consistent with visible navigation.
- Avoid relying solely on `history.state` for a page that people should bookmark.
- Keep the selected tab and keyboard focus aligned. Return focus to the trigger after closing a dialog.
- Give every page a distinct document title. Provide a useful recovery screen for an unknown or deleted route.

## Visual design system

### Existing palette and proposed uses

| Role | Value | Use |
| --- | --- | --- |
| Canvas | `#17131e` | Page background and dark gaps between panels |
| Paper | `#241f2c` | Forms, dialogs, and dashboard cards |
| Room panel | `#292333` | Room sections |
| Raised panel | `#30283b` | Selected groups and secondary surfaces |
| Ink | `#faf5f2` | Primary text |
| Muted ink | `#c2b6ca` | Supporting copy, secondary metadata |
| Peach | `#ffb38e` | Primary action, current navigation, highlighted figures |
| Dark button text | `#261b2a` | Text over peach |
| Plum | `#d2b4ef` | Preferences, progress, and secondary emphasis |
| Mint | `#a5d8bc` | Available, replied, approved, and successful states |
| Coral | `#ffadab` | Errors, removal, and budget warnings |
| Border | `#44384d` | Separation on the base canvas |

Use existing CSS variables first. Move repeated values to the shared stylesheet when multiple screens need the same role. Every status uses text or an icon as well as colour. Place a dark gradient behind text on illustrations. Keep prices and dense reading on solid surfaces.

### Typography

| Role | Family | Desktop target | Mobile target |
| --- | --- | --- | --- |
| Trip and destination title | Baloo 2, 800 | 44 to 60 px | 32 to 40 px |
| Page title | Baloo 2, 800 | 32 to 44 px | 28 to 34 px |
| Section heading | Baloo 2, 700 to 800 | 22 to 30 px | 20 to 24 px |
| Body and form fields | DM Sans, 500 | 15 to 17 px | 16 px for fields, 14 to 16 px for body |
| Buttons | DM Sans, 650 to 800 | 15 to 16 px | 14 to 16 px |
| Ticket labels and compact navigation | Barlow Condensed, 400 | 18 to 23 px | 14 to 18 px |
| Supporting metadata | DM Sans, 500 to 700 | 13 to 14 px | 12 to 14 px |

Use sentence case for actions. Reserve uppercase for short ticket labels. Allow long names to wrap on details pages. Truncate only where another visible path exposes the full value. Use tabular numerals in cost comparisons.

### Layout and spacing

- Use the existing home width of up to 1,400 px and room width of up to 1,280 px.
- Use a 4 px spacing base. Prefer 8 px within a control, 12 to 16 px between related controls, and 24 to 32 px between sections.
- Give cards 16 to 24 px of internal space. Use 12 to 20 px corner radii and thin borders.
- Keep desktop forms near 480 to 560 px wide. Use the remaining space for the poster or an explanatory preview.
- On wide screens, use two columns for a primary task and supporting information. Align their tops. Avoid stretching short cards to fill a long neighbouring column.
- Between 800 and 1,040 px, reduce gutters and collapse nonessential header text. Let comparison columns stack before values collide.
- At 800 px and below, prefer one content column and the mobile navigation. The trip tools can stack at 860 px.
- At 320 to 420 px, allow long buttons to wrap. Keep date fields, amounts, avatars, and destructive actions within the viewport.
- Reserve space for the fixed navigation and `env(safe-area-inset-bottom)`. Keep dialogs above the navigation.
- Anchor overlays to the viewport. Use internal scrolling for long dialogs and keep the page behind them still.

### Artwork and visual hierarchy

| Asset in `src/` | Intended use |
| --- | --- |
| `valley.png` | Sign-in landscape and fallback travel art |
| `trip-room-banner.png` | Room and invitation banner |
| `destinations.png` | Destination posters, cards, and thumbnails |
| `create-map.png` | Creation shortcut and budget header |
| `night-rail.png` | Join and Explore shortcut scenes |
| `trip-twilight.png` | Setup scenes and availability |
| `trip-planning.png` | Open destination or planning empty state |
| `profile-coast.png` | Profile and wishlist illustration |
| `travellers.png` | Traveller portraits |
| `city-stamps.png` | Destination stamp collection |

Keep the poster sheet ordering consistent with `CreateTrip.tsx`. Provide a fallback for unrecognised destinations. A confirmed destination replaces the suggested one wherever the user sees the agreed journey. Treat decorative scenery as decorative. Give meaningful stamps and information-bearing images an accessible name.

Use one prominent illustrated area per screen. Put smaller artwork on cards only when it distinguishes destinations or actions. Preserve the visual space around the focal point. Avoid stretching art to fit a new aspect ratio.

### Shared components

| Component | Required behaviour |
| --- | --- |
| Page header | Title, back action, optional context, stable height |
| Trip card | Artwork, name, dates, members, stage, one open action |
| Avatar and member row | Portrait fallback, name, role, reply status, opt-in persona |
| Stage badge | Human-readable status, consistent in Home, Explore, Profile, and room |
| Next-action card | Relevant message, progress with denominator, one prominent action |
| Date range | Local calendar dates, visible start and end, clear and cancel controls |
| Amount row | Label, right-aligned amount, currency, estimate context |
| Empty state | Explanation and one useful next action |
| Error state | What failed, which work was preserved, appropriate retry or exit |
| Confirmation dialog | Specific title, consequences, Cancel, explicit action |
| Activity row | What happened, trip name when needed, time, relevant destination |
| Status message | Announced result, no unexpected focus jump, persistent recovery for errors |

Reuse `Portrait`, `TripProgress`, `TripIcons`, `DayPicker`, and existing Radix dialogs. Extract shared elements when the same behaviour appears in multiple places. Keep page-specific layout in the corresponding CSS file.

## Interaction and accessibility rules

### Screen states

| State | Show | Avoid |
| --- | --- | --- |
| Initial load | Stable heading and skeletons shaped like the arriving content | Flashing an empty trip list first |
| Background refresh | Existing content, subtle status only when useful | Replacing the screen with a loader |
| Empty | Why the section is empty and a useful next action | Fake trip data or disabled primary actions without explanation |
| Submitting | Action-specific label such as **Saving preferences…** and duplicate-submit prevention | Blocking unrelated navigation without reason |
| Success | Updated values and a brief confirmation | A success message before the request succeeds |
| Field error | Inline message near the input and focus on the first problem | Clearing unrelated fields |
| Connection loss | Retain the draft, describe stale content, offer retry | Reporting unsaved work as saved |
| Conflicting update | Explain what changed, preserve the draft, provide a review path | Silently replacing the same user's newer data |
| Access lost | Remove restricted information and offer Home or Explore | Keeping private room content visible after removal |
| Expired session | Sign in again and return to the original safe context | Losing an active invitation without recovery guidance |

### Input and feedback

- Use permanent labels. Placeholders show examples.
- Let users paste currency, links, and text. Explain unsupported formats at the relevant field.
- Use a clear button and a no-results message for search. Distinguish an empty catalogue from an empty search result.
- Preserve previously selected answers on Back. Warn before discarding a meaningful unsaved draft.
- Show progress using the correct denominator. Seats, replies, approvals, and packing counts represent different tasks.
- Use an explicit confirmation for irreversible actions. Give the safe action initial focus.
- Use short motion for card entry, state changes, and progress updates. Respect `prefers-reduced-motion`.
- A changed vote count can update in place. A new proposal requires a fresh review before voting.
- Keep essential decisions on the page after transient feedback disappears.

### Accessibility targets for the later review

- Aim for WCAG 2.2 AA. Use contrast targets of 4.5:1 for regular text and 3:1 for large text and essential control boundaries.
- Target 44 by 44 CSS pixels for primary touch actions. Give small icons adequate hit areas.
- Use one page heading and a logical heading order. Include landmarks and a skip link.
- Use links for destinations and buttons for actions where the router supports them.
- Provide names for icon buttons, including the affected traveller or idea for removal actions.
- Keep focus visible. Support Tab, Shift+Tab, Escape, Enter, and Space. Support arrow keys, Home, and End on tab lists.
- Use `aria-current`, `aria-selected`, `aria-pressed`, `aria-expanded`, and labelled progress bars where applicable.
- Describe calendar selection, unavailable dates, and legends with text. Use a non-colour cue for the current day.
- Announce important saves and errors. Keep routine background polling silent.
- Ensure zoom, large fonts, a software keyboard, and long translated strings do not hide the next action.

### Copy, money, and dates

- Use **organiser**, **traveller**, **squad**, **proposal**, **agreed plan**, and **estimated cost** consistently.
- Use **Trip confirmed** for unanimous agreement. Explain that the group has not made bookings through SquadTrip.
- Use **Application accepted** for membership. Avoid claims of identity verification.
- Use `formatPaise` for Indian currency and `parseRupeesToPaise` for editable amounts. Preserve paise. Show `₹12,500` and `₹12,500.50` as appropriate.
- Display a date range such as **26 to 30 Dec 2026**. Keep calendar-only dates on the selected day.
- Count trip days inclusively. Distinguish five days from four nights.
- The sample routes use Indian local time. Label the zone where departure and arrival times appear. Avoid implicit conversion through the device's time zone.
- Mark sample prices and disruptions close to the decision. Use **Estimate unavailable** for missing data.

## Account, home, and navigation screens

### 01. Sign in and registration

**Files:** `src/App.tsx`, `src/index.css`, `src/Portrait.tsx`.

- Keep the illustrated valley and compact brand in the upper corner. Centre a single form card.
- Sign-in order: username, password, error, **Sign in**, **Create an account**, and demo traveller choices.
- Registration adds a display name and explains username and password requirements before submission.
- Preserve the username when switching modes. Clear the password and previous errors.
- Add a password visibility toggle with an accessible name. Keep password manager autocomplete.
- Keep six demo identities visually separate from account credentials.
- For an invitation, explain that sign-in returns the traveller to a preview. Joining still requires an explicit action.
- After registration, offer an optional portrait and short introduction through Profile. Include **Skip for now**.
- Keep recovery and verification actions hidden until those services exist.

### 02. Home

**Files:** `src/Dashboard.tsx`, `src/dashboard.css`, `src/App.tsx`, `src/home.ts`.

```text
	Brand    Home    Explore    My trips    Create       Bell    Profile
	Hey, Rahul!                                                Refresh
	[ Next trip illustration and action ] [ Needs your attention ]
	[ Create a trip ]    [ Join a trip ]    [ Find trips ]
	My trips                                                View all
	[ Trip row: dates, travellers, replies, status ]
	Weekend inspiration
	[ Manali ] [ Goa ] [ Jaipur ] [ Rishikesh ] [ Mussoorie ]
```

- Feature an active confirmed trip first. Then use the nearest agreed departure or next planning window. Break ties with the latest useful update.
- Use actual agreed dates and destination when available. Otherwise identify the proposed window.
- Use **Continue planning**, **View itinerary**, or **Open Travel Mode** according to the stage.
- For a new traveller, show a scenic prompt and **Start planning**. Offer **Join a trip** nearby.
- Show up to three pending actions and a link to the full list. Include the trip name on every action.
- Keep the three illustrated shortcuts in a row where they remain legible. On small screens, place them directly after the main banner.
- Show up to three active trip rows. **View all** opens My trips.
- Destination inspiration pre-fills the destination only. The user still chooses dates, visibility, and name.
- Avoid a large empty notification panel when there is nothing to do. Use the space for recent updates or a compact all-clear state.

### 03. My trips

- Separate **Upcoming**, **Planning**, and **Past trips**. Give an ongoing confirmed trip priority.
- Show an explicit past state for an expired draft. A past window alone does not earn a completed-trip stamp.
- Show dates, role, destination, joined count, and the relevant progress measure.
- During voting, replace reply progress with approval progress when available.
- Keep the whole row selectable. Put destructive actions inside the trip room.
- Add search and stage filters when the list grows. Preserve the last filter after opening a room.
- Empty groups collapse. An entirely empty page offers **Create a trip** and **Join a trip**.

### 04. Notifications

- The bell counts pending actions. It currently does not track unread events.
- Group the page into **Needs your attention**, **My applications**, and **Latest from your trips**.
- Route pending preferences to the personal flow, applications to Squad, and votes to the current proposal.
- Treat a completed action as resolved after the server reflects it. Do not dismiss unresolved decisions on click.
- A membership acceptance makes the room available in My trips. Show a separate acceptance notification only if the data supports it.
- Keep the latest member-visible event for each room. A complete historical feed, delivery preferences, and read receipts need separate support.
- If public application loading fails, retain member actions and show a scoped retry message.

## Creation, invitations, and the trip room

### 05. Create a trip

**Files:** `src/CreateTrip.tsx`, `src/create.css`.

Desktop places the illustrated poster on the left and the form on the right. Mobile uses a short preview above the form. Let the name, destination, dates, size, and privacy state update the poster as the user edits.

| Starting intent | Behaviour |
| --- | --- |
| I know my destination | Focus the destination search and show catalogue suggestions |
| Decide together | Clear the destination and keep the field optional |
| Weekend getaway | Preselect the upcoming Saturday and Sunday. Keep both dates editable |
| Find companions | Select public visibility and show exactly what others can see |

Field order and constraints:

1. **Trip name:** required, trimmed, up to 80 characters.
2. **Destination:** optional, up to 60 characters. Show artwork for known places. Explain the limits of custom places.
3. **Travel dates:** select a start and later end date. The current API requires both dates. Label a broad range as a planning window only when the planner can use it correctly.
4. **Travellers:** 2 to 12, including the organiser. Keep plus, minus, and numeric entry accessible.
5. **Visibility:** private by default. Public trips accept applications. An invite link allows direct membership.
6. **Description:** optional, up to 300 characters. Explain its audience before entry. Discourage personal contact details.
7. **Create trip & invite friends:** preserve the creation request ID during retries and prevent double submission.

The success state opens Squad with a clear invitation action. Include **Add my preferences** and **Go to overview** as secondary choices. The organiser can leave this screen without completing the quiz.

### 06. Share an invitation

**Files:** `src/TripRoom.tsx`, `src/trip-room.css`.

- Show available seats and an explanation of direct access before creating the link.
- Offer **Copy link**, **WhatsApp**, and **Show QR** while the link is available.
- Generate the QR in the browser. Avoid sending the invitation secret to an image service.
- Open WhatsApp only on explicit user action. Prefill a draft with the trip name and link. Sending remains the user's decision.
- Show expiry using the returned timestamp. The current default is 24 hours.
- A reload loses access to the original secret. Explain why the organiser must replace the link to share it again.
- **Replace invitation** opens a dialog explaining that the old link and QR stop working.
- When the squad is full or invitations close, hide active sharing controls. Clear stale QR and copied states.
- On localhost, explain that another phone cannot open the computer's loopback URL.
- Keep invitation expiry separate from any future RSVP deadline. A custom deadline requires support beyond the current link lifetime.

### 07. Join and RSVP

**Files:** `src/JoinTrip.tsx`, `src/join.css`.

- `/join` starts with one labelled link field and guidance. Validate the site, room path, and fragment before preview.
- A valid link shows a postcard with host, trip name, description, destination, dates, and joined count.
- Keep the secret out of the visible postcard, analytics, console output, and screenshots.
- **Join trip** claims a seat after confirmation. **Maybe** and **Can't make it** send organiser-only replies without reserving seats.
- Allow a guest to change a reply through a valid invitation. Joining clears the earlier tentative reply.
- Existing members see **Open trip**. Avoid duplicate membership.
- If the link is invalid, expired, replaced, closed, or full, explain the condition and offer **Use another link** or **Back**.
- If a seat disappears while the postcard is open, keep the user on the page and explain that capacity changed.

### 08. Trip room overview

**Files:** `src/TripRoom.tsx`, `src/components/TripProgress.tsx`, `src/trip-room.css`, `src/useAutoRefresh.ts`.

```text
	Back                                                   Trip room
	[ Destination artwork, name, description, dates, stage, size ]
	[ Overview ] [ Squad ] [ Preferences ] [ Plans ] [ Itinerary ]
	[ Next action with relevant progress ]              [ Main action ]
	[ Availability ] [ My budget ] [ Wishlist ] [ Travel Mode ]
	[ Your squad and open seats ]                   [ Trip progress ]
	[ Recent activity ]
```

The room keeps Overview, Squad, and Preferences available. Plans becomes available after the current squad is settled and all required answers exist. Itinerary and Travel Mode require a current agreement. History remains accessible after a change.

| Situation | Organiser sees | Member sees | Progress |
| --- | --- | --- | --- |
| New room | Invite friends | View the trip | Joined divided by capacity |
| Public applications pending | Review applications | Their own next task | Pending count for organiser only |
| Personal answers missing | Add my preferences | Add my preferences | Joined or replied count, clearly labelled |
| Open seats with all current replies | Invite or confirm current squad | Waiting for organiser | Joined divided by capacity |
| Squad settled, replies missing | View missing replies and remind | Complete preferences or wait | Replies divided by active members |
| Ready | Compare plans | Explore options | Replies complete |
| Voting, no personal vote | Review and vote | Review and vote | Approvals divided by active members |
| Already voted | View decision | View vote | Current approval count |
| Changes requested | Review and revise | See current decision | Explain what remains unresolved |
| Confirmed, before departure | Prepare for trip | View itinerary | Agreement and countdown |
| Active trip | Open Travel Mode | Open Travel Mode | Day number and total days |
| Needs review | Compare revised plans | Review changes | Previous agreement labelled historical |
| Completed | Open recap | Open recap | Outstanding tasks if supported |

Use the same stage language across Home, Profile, Explore, and the room. The room's raw `ready` value can coexist with open seats. Check both capacity and reply state before saying everyone is ready.

### 09. Squad and organiser controls

- Display one row per active member. Include portrait, display name, **You**, organiser designation, reply state, and consented persona.
- Combine unused capacity into one open-seat action. Avoid long grids of identical empty cards.
- Keep invitation replies separate from confirmed members and public applications.
- Show the organiser's invitation controls, reminder draft, review queue, and trip settings in distinct sections.
- **Confirm squad of N** requires at least two current travellers and open seats. Explain permanent closure and pending application outcomes before confirmation.
- For public requests, show applicant name, date, message, and voluntarily supplied details. Keep the queue private to the organiser.
- **Remove traveller** and **Leave trip** explain how capacity, approvals, shared costs, and the old link change.
- The organiser cannot leave during restricted stages. Explain the restriction instead of offering a failing action.
- Place **Delete trip** inside settings. Name the trip and state that deletion affects every member.
- Keep non-organiser actions visible without exposing organiser-only controls.

### 10. Automatic updates

- The current frontend refreshes visible pages about every eight seconds and on visibility return. Describe this as automatic refresh.
- Refresh room and personal views together. Render only matching revisions.
- Pause background replacement while a preference form or confirmation dialog is active.
- If a different traveller changes the room, preserve the open answers. Retry a stale save only if the personal answers and active decision still match.
- If the same person's answers changed elsewhere, keep their draft. Offer **Review latest answers** and a deliberate way to reconcile differences.
- If an existing proposal changes while feedback is open, separate the old draft from the new proposal. Never submit it against a different proposal silently.
- Retain the last good view during a temporary network interruption. On confirmed loss of access, remove the private view and provide an exit.

## Preferences, availability, budget, and wishlist

### 11. Personal preferences

**Files:** `src/TripPreferences.tsx`, `src/trip-room.css`.

Keep the existing illustrated seven-step experience. Show the current question, progress, privacy note, Back, and one primary action.

| Step | UI | Important behaviour |
| --- | --- | --- |
| 1. Departure | City input and Pune, Mumbai, Delhi chips | Allow custom input. Explain which sample routes exist |
| 2. Spending limit | Presets and exact rupee entry | Explain that the amount covers the whole trip. Keep it private |
| 3. Experiences | Multi-select illustrated activity cards | Select one to three. Show count and how to replace a choice |
| 4. Travel style | Budget, balanced, comfort, experience cards | Show the persona preview and optional sharing checkbox |
| 5. Flexibility | Dates, destination, stay, transport, budget, activities | Optional. Explain that flexibility cannot override a hard limit |
| 6. Availability | Calendar constrained to the room window | Show earliest departure, latest return, and full-window shortcut |
| 7. Firm needs | Essential restrictions and **No restrictions** | Keep choices mutually consistent. Review before saving |

The summary shows the persona and editable answers. **Edit** opens the chosen question directly. Preserve other answers. Before saving a material change, warn that a vote or agreed plan can reopen.

Design the future resume flow around a visible **Save for later** choice. Until private drafts have safe storage, keep unfinished answers in component memory and warn before abandoning them. Never put raw budgets or restrictions in shared browser history.

### 12. Availability page

**Current draft:** `src/TripPages.tsx`, `src/trip-pages.css`.

- Left: trip window, monthly calendar, personal date highlighting, and legend.
- Right: private date range, edit shortcut, and member reply list.
- Mobile: date range and primary action first, calendar next, then replies.
- For someone with no answers, show the whole window and **Add preferences**. Do not imply all dates are available.
- Distinguish the current day, saved personal dates, dates outside the window, and any agreed dates.
- Support multi-month ranges, month navigation, and narrow widths. Show the actual range in text for screen readers.
- Make **Edit dates** open question six directly when the traveller has existing answers.

**Future group view:** Request anonymous availability aggregates with a defined privacy policy. Display counts per date, tentative counts, and feasible ranges. Show the best common range, alternatives, duration, and estimated leave days only when supported. Explain conflicts without naming a traveller. A proposed window must pass the planner before the group can approve it.

The current API exposes reply status and the caller's saved window. Do not infer day-level availability from reply count.

### 13. My budget page

**Current draft:** `src/TripPages.tsx`.

- Show the caller's private maximum, proposal or agreement estimate, a reserve preview, and remaining room.
- Use a horizontal bar with a labelled cost segment and a patterned reserve segment. Always repeat the amounts in text.
- The draft starts at a 10% reserve and lets the traveller explore 0% to 30% in 5% steps. This is a local illustration. It does not change the saved budget or the plan.
- Show **Over your target** with the absolute difference if the reserve makes the target smaller than the estimate.
- Use the actual breakdown labels and values. Never invent food, ticket, hotel, or transfer prices.
- Without a saved limit, show **Add preferences**. Without an estimate, explain when a proposal will supply one.
- Distinguish proposed, agreed, and historical estimates. Label historical prices and keep them out of current totals.
- Add **Edit budget** as a direct link to question two. Return to the budget page after editing.
- Future work includes clear inclusions, exclusions, and planned versus actual spending when those fields exist.

### 14. Wishlist

**Current draft:** `src/Wishlist.tsx`, `src/trip-pages.css`.

- Use a notebook-style list with **All ideas** and **Must-do** filters.
- Offer **Add an idea** with a name and optional external link. Allow ordinary HTTP and HTTPS links. Reject unsafe schemes.
- Suggest catalogue activities for the agreed or proposed place. For an undecided trip, show ideas from several destinations.
- Check for duplicate names, trim whitespace, and preserve input after errors.
- Users can save an idea, mark a favourite, open a link, and remove an item. Add undo or confirmation for removal.
- The draft stores ideas per user and room in this browser. Show that limitation. Handle full, unavailable, or unreadable storage.
- Provide an empty-state illustration and one action. A filtered empty state explains how to use the heart.
- On small screens, place **Add an idea** near the top so a long list does not hide it.

**Future shared wishlist:** Add categories, notes, authors, estimated cost, duration, interest votes, and optional itinerary inclusion. Keep a private idea private until its owner shares it. Show any cost or schedule change before proposing it. Shared sync and voting require server support.

## Comparison, voting, and Plan Rescue

### 15. Compare plans

**Files:** `src/TripPlans.tsx`, `src/trip-room.css`. This is the next major planning redesign after the new pages.

Give members the answer to three questions: Can I make it? What will it cost me? What do we give up?

1. Start with the dates, number of active travellers, and **Compare plans**.
2. Put **Best fit** first. Show **Lower cost** only when the alternatives differ.
3. Use destination artwork, destination name, dates, nights, stay, and caller estimate at the top of each card.
4. Follow with activities, travel duration, transport, meeting point where available, and a plain-language trade-off.
5. Add **Why this works** using the planner's actual feasibility results. Explain missing information honestly.
6. Expand **My journey** for the caller's travel legs, cost rows, return deadline, and budget impact.
7. Give the organiser **Propose this plan**. Give other members a clear explanation of who can start a vote.

| Display case | Required response |
| --- | --- |
| One feasible candidate | Show one full card and explain that only one option fits |
| Two candidates | Align comparable facts in the same order. Highlight meaningful differences |
| No feasible candidates | Explain the supported reasons. Offer a safe next change |
| Missing personal estimate | Show unavailable. Keep voting context accurate |
| Changed room revision | Retire outdated results and provide **Compare again** |
| New destination suggestion | Explain that the original destination was a starting preference |

Desktop uses two comparable columns. Mobile uses stacked cards with consistent headings and an optional **Differences only** view. Keep the main amount visible without requiring horizontal scrolling. Avoid a compatibility percentage unless the product can explain exactly what the score measures.

### 16. Proposal and group decision

- Show one current proposal, its destination, dates, stay, activities, and the caller's estimate.
- Explain that approval confirms the group plan and makes no real booking.
- Show **N of M approved**, the caller's vote, and whether another response is needed.
- Offer **Approve plan** and **Request changes**. Keep feedback optional and tied to this proposal.
- Explain the audience of feedback using the supported view. Do not promise a private message or a public discussion without evidence.
- Disable duplicate submissions while the request is in flight. Show the recorded result.
- If changes prevent approval, explain that the organiser can propose a revision.
- On unanimous approval, show the agreed dates, destination, **View itinerary**, and **Prepare for trip**.
- Future deadlines need an actual expiry policy. Avoid a countdown that implies automatic approval.

### 17. What-if simulator

Keep simulations separate from actual changes. Label every result **Preview only**.

| Scenario | Input | Result |
| --- | --- | --- |
| Personal budget | New rupee limit | Personal estimate, difference, and feasible choices |
| Cancellation | Current traveller | Effect on the remaining plan and shared costs |
| Different dates | Start and end | Date feasibility and changed travel details |
| Weather disruption | Sample destination | Alternatives with that destination excluded |

Show **Reset preview** and a clear route back to real plans. Never mutate membership, budget, dates, votes, or agreement history through preview controls. The organiser may propose only a candidate available against the actual current room state.

### 18. Plan Rescue

The recovery page should be the clearest demonstration of SquadTrip's planning capabilities.

```text
	Your plan needs another look
	The squad changed. Here is what it means for your journey.

	Previous personal estimate     Revised estimate     Difference
	[ Historical plan ]            [ Revised option ]
	[ What stays the same ]        [ What changes ]
	[ Other feasible options ]
	[ Propose a revision ]         [ View history ]
```

- Start with the event that triggered review. Use neutral language for a private preference change.
- Clearly mark the previous agreement as historical. Keep it readable, including when there is no replacement.
- Show the caller's earlier estimate, revised estimate, and signed difference. Use **Unavailable** when either number is missing.
- Group the differences into dates, destination, stay, route, shared costs, retained activities, and removed activities.
- Show a positive message for preserved activities without hiding a more expensive journey.
- Let the organiser compare any returned alternatives and request fresh approval.
- For members, show how to review the new proposal and whether they must vote again.
- When no option fits, offer specific adjustments the planner supports. Never identify whose spending limit caused the problem.
- Treat weather as a simulation. Partial activity replacements and real disruption alerts require additional travel data.

## Public discovery and trust

### 19. Explore

**Files:** `src/FindTrips.tsx`, `src/find-trips.css`.

- Keep the illustrated heading and search by name, destination, or organiser.
- Add visible filter chips and a result count. Show **Clear all** when any filter is active.
- Start with filters available in the current response: destination, date range, duration, available seats, group size, and request state.
- Define date matching explicitly. For example, **Entire trip fits my dates** must use both boundaries.
- Support **Soonest departure** and **Most seats available**. Keep stable ordering for equal results.
- Place detailed filters in a mobile sheet with **Show results** and **Reset**.
- Use three desktop columns, two tablet columns, and one mobile column when the cards need more room.
- Preserve search, filters, and position when the user returns from a trip.
- Distinguish **No public trips**, **No matches**, and **Couldn't load trips**.
- Budget, departure city, travel pace, or interest filters require publicly supplied data. Private member preferences cannot power these filters.

### 20. Public trip card and details

| Section | Content |
| --- | --- |
| Card | Destination artwork, status, trip title, dates, host, joined count, seats, and **View trip** |
| Overview | Description, proposed window, destination, duration, capacity, and current stage |
| Organiser | Display name and authorised profile information |
| Expectations | Host-provided pace, activities, room sharing, physical difficulty, access needs, and general meeting city |
| Costs | Public estimate, exclusions, assumptions, and sample price notice when available |
| Commitment | What applying means, expected response, and cancellation expectations |
| Safety | Information available before joining, limits of review, and supported support actions |
| Main action | Apply, view pending status, open trip, or explain why joining is unavailable |

Use **Not provided by the organiser** for important missing expectations where it helps a decision. Keep member identities, exact meeting points, documents, and personal journeys outside public details.

### 21. Applications and organiser review

- The application dialog includes the destination and trip name, the audience, and the approval process.
- Require a trimmed message of 10 to 300 characters. Show a character counter.
- Travel style and departure city are optional. Explain that these answers go to the organiser.
- Keep application answers separate from the private planner questionnaire.
- After submission, show **Application pending** and an entry in Notifications. Prevent duplicate requests.
- On acceptance, show **Open trip**. On decline, show an empathetic message and **Explore other trips**.
- Organisers see each message, submitted date, optional details, seats remaining, and Accept or Decline controls.
- A capacity conflict refreshes the queue, preserves the applicant's context, and explains that the last seat filled.
- Design a dedicated My applications page with Pending, Accepted, and Declined groups. Only display accepted history when the API distinguishes acceptance from ordinary membership.
- Waitlist, withdrawal, reapplication, and application history are future states. Do not display a successful outcome until it is actually recorded.

### 22. Safety and privacy

- Organiser review is a manual decision. It does not establish identity, safety, insurance, or professional qualifications.
- Show a short reminder about meeting in public and withholding personal contact details while applying.
- Design Report and Block flows with reason, optional context, an explanation of the outcome, and a confirmation. Enable them only when reports are delivered and blocks are enforced.
- Public reviews need a completed-trip relationship and moderation. Avoid invented star ratings, badges, and testimonials.
- Keep public discovery a controlled demonstration until authentication, moderation, and safety operations are ready.

## Preparation, Travel Mode, and expenses

### 23. Confirmed itinerary

**Files:** `src/TripPlans.tsx`, `src/TripPages.tsx`.

- Lead with the actual agreed destination, dates, and approvals. Distinguish agreed plans from booking confirmations.
- Show the shared meeting point and day-by-day itinerary before private financial details.
- Use a timeline with day labels, travel legs, activities, rest, and optional time when the data supports them.
- Put **My journey** in a separate private panel. Show outbound and return details, travel mode, dates, times, and estimated costs.
- Link directly to Travel Mode and preparation. Retain access to previous agreements.
- After a material change, exit the active itinerary and offer **Review changes**. Preserve a clearly marked historical copy.

### 24. Preparation

- Keep the existing generated packing list based on season, travel modes, and activity names.
- Add **Personal packing**, **Squad tasks**, and **Reservations** sections.
- Personal packing supports categories, custom items, checked totals, remaining items, and a reset confirmation.
- Scope local packing state to the signed-in traveller, room, and agreement. The earlier packing key uses room and agreement only. Address shared-device isolation before relying on it.
- When the plan changes, explain which generated items changed. Preserve relevant manually added items where practical.
- Shared tasks need a title, owner, due date, status, and authorisation. Examples include arranging transport, confirming accommodation, and bringing first aid.
- Reservation cards can present a provider, booking reference, dates, address, and external link once safely available.
- Keep sensitive documents, identity cards, and ticket uploads outside ordinary local storage. Do not add upload controls until protected storage exists.

### 25. Travel Mode

**Current draft:** `src/TripPages.tsx`, `src/trip-pages.css`.

```text
	Trip room                                      Trip name
	[ Destination illustration ]  Travel Mode
	[ Day 1 ] [ Today ] [ Day 3 ] [ Day 4 ]
	[ Selected day's plan ]       [ Meeting point and directions ]
	[ Coming up ]                 [ My departure and return ]
	[ Full itinerary and packing ]
```

- Default to day one before departure, the local current day during travel, and the last day after return.
- Permit manual day selection and a return to Today. Keep the selected day stable during background updates.
- Make the selected day, date, and total duration easy to see.
- Show the agreed schedule text and the next known entry. A schedule entry may contain several activities.
- The first draft assumes one schedule entry per day. Confirm this assumption during the later review. Avoid fabricated activity times or a false live countdown.
- Use the shared meeting point for **Open directions**. Open Google Maps only after a user chooses it. Label the destination as a sample when relevant.
- Put personal travel legs in a separate card with India time and clear departure and arrival dates.
- Offer **Full itinerary and packing**. Once expense pages exist, add **Record expense**.
- Provide a safe state for an expired, missing, or replaced agreement.
- Future offline access requires deliberate download, last-updated time, an outdated-plan warning, local deletion, and sign-out handling. Keep private API responses out of general browser caches.

### 26. Expenses

**Planned page:** `src/TripExpenses.tsx` with page-specific styles. Keep expense records distinct from private budget limits.

| Screen | Content and interactions |
| --- | --- |
| Overview | Actual trip spend, my share, what I paid, what I owe or should receive |
| Add an expense | Description, amount, date, category, payer, participating members, and split method |
| Split editor | Equal shares or explicit amounts. Show the unallocated amount and who participates |
| Expense detail | Amount, payer, shares, notes, and supported correction actions |
| Balances | Who owes whom, amount, and a plain-language explanation |
| Settlement | Record an external payment only when supported. Confirm payer, recipient, and amount |
| History | Corrections, settlements, actor, and timestamp where available |

Use INR and integer paise. Explain any rounding remainder. Exclude nonparticipants. Require positive amounts and a split that matches the total. Keep departed members in the history of expenses they incurred.

For frontend-only work, a clearly labelled local draft can preview a split. Do not display shared balances or settlements as persisted until the backend supports them. A real payment processor is outside scope.

## Profile, travel passport, and memories

### 27. Profile and travel identity

**Files:** `src/Profile.tsx`, `src/profile.css`, `src/Portrait.tsx`.

- Keep the illustrated portrait, name, biography, active trips, completed trips, and stamp collection.
- The edit form includes portrait selection, display name up to 60 characters, and biography up to 180 characters.
- Preview changes while editing. Save updates the visible identity. Cancel discards only the unsaved draft.
- Replace raw status codes in active-trip cards with the same labels used on Home.
- Add a travel identity section with optional interests, pace, and shareable persona. Explain exactly which audience can see each field.
- Add a preview of the public identity when a public identity view is supported.
- Reusable defaults should be opt-in. Before applying defaults, show the destination, origin, dates, and which values require fresh confirmation.
- Avoid carrying an old private budget or health-related restriction into a new trip without explicit consent.

### 28. Travel passport

- Use the existing stamp artwork for completed destinations.
- Provide a stamp grid, chronological trip timeline, destination count, and completed trip count.
- Distinguish repeated visits from unique places. Keep undated or missing entries comprehensible.
- Open a stamp to show the corresponding trip, dates, and recap link.
- With no completed journeys, show the first empty passport page and **Plan a trip**.
- Use meaningful alt text or adjacent text for stamps. Keep motion optional.

### 29. Recap, memories, and repeat travel

- Create a shareable postcard using the real trip name, destination, dates, day count, and experiences.
- Include a private recap view for spending and personal notes when supported.
- Show a separate share preview. Exclude documents, private costs, invitation links, exact routes, and member identities without consent.
- Offer a personal journal, favourite moments, and optional photo albums only with suitable storage and permissions.
- **Plan another trip** starts a new draft. Reuse the previous destination only by choice. Request new dates and a new invitation.
- Reinvite previous participants individually. Never enrol them automatically or carry forward old approvals.

## Data boundaries and dependencies

### Existing frontend inputs

Use [shared view types](../Shared/types.ts), [validation rules](../Shared/schemas.ts), [catalogue](../Data/packages.ts), and [money helpers](../Shared/money.ts) as read-only references during frontend work.

| Source | Safe use in the UI | Restrictions |
| --- | --- | --- |
| `RoomSummary` | Trip list, role, status, reply and vote indicators, pending application count, latest event | Keep organiser-only counts scoped to the caller |
| `RoomView` | Member list, stage, shared schedule, proposal, agreement, and activity | Do not assume access to other people's answers |
| `RoomMeView` | Personal preference, current estimate, previous estimate, individual journey | Keep these details out of public views and shared exports |
| `PublicTripOverview` | Public trip details, organiser, available seats, caller's application state | No implied cost, identity check, or safety guarantee |
| `InviteDetails` | Verified invitation preview and caller RSVP | Keep the secret out of rendered URLs after reading it |
| `CandidateView` | Returned plans, stay, activities, trade-offs, and caller estimate | Avoid exposing another traveller's cost or attributing constraints |
| `PreviewResponse` | Simulation, comparison, repair changes, and no-solution reasons | A preview is read-only. It expires when its revision becomes stale |
| `UserProfile` | Signed-in traveller's identity and completed trips | Display public fields only through an authorised public view |
| `PACKAGES` | Destination artwork matching, activity suggestions, and sample information | No live availability, price, weather, or booking claims |

### What can ship on the frontend alone

| Can use existing data | Needs an explicit local-only label | Needs later server or service support |
| --- | --- | --- |
| Navigation, page layouts, stage labels, empty states | Personal wishlist, saved discovery cards | Shared wishlists, votes on ideas, synchronised saved items |
| Personal availability and member reply counts | Draft date exploration | Anonymous overlap, tentative availability, date proposals |
| Personal estimate and current agreement | Emergency reserve preview | Live fares, payment collection, refunds |
| Candidate comparison and repair explanation | Static, clearly marked design examples | New planning rules or additional repair scenarios |
| Public filters on available fields | Search preferences on this browser | Verified profiles, reporting, blocking, reviews, moderation |
| In-app pending actions and latest updates | Dismissed hints on this device | Push notifications, delivery receipts, custom RSVP deadlines |
| Day selection, directions links, itinerary formatting | Personal packing and deliberate local export | Shared tasks, booking imports, secure documents |
| Trip history and stamps | Private journal draft or split preview | Shared albums, cross-user expenses, settlement records |

### Frontend implementation boundaries

- `src/App.tsx` owns authentication and the current path. Keep route parsing and title handling consistent.
- `src/home.ts` owns the current HTTP helper, date formatting, countdown, invite parsing, and dashboard action logic.
- `src/useAutoRefresh.ts` handles visible-page refresh. Do not add one independent polling loop per card.
- `src/TripRoom.tsx` owns room data, room mutations, and tab availability. Reuse its existing views in child pages.
- `src/TripPages.tsx` owns the current secondary trip pages. Split pages into individual modules as their behaviour grows.
- `src/TripPlans.tsx` owns the existing comparison, voting, simulation, itinerary, and packing experiences. Separate the page components as the redesign progresses.
- `src/Wishlist.tsx` owns the personal wishlist. Keep its storage per traveller and room.
- `src/index.css` holds shared styles and older lobby rules. `src/dashboard.css` holds the new shell and dashboard. Consolidate overlapping rules when touching these screens.
- Avoid keeping a second copy of server state in local storage. Use local values only for explicitly personal drafts and device preferences.
- Keep network errors and field validation at the input boundary. Do not recreate the planner's scoring, group feasibility, or approval rules in the browser.
- Keep external links user-initiated. Validate URLs. Avoid sending private data to third-party services without an explicit sharing action.
- No cloud provisioning, paid services, production authentication migration, new backend routes, or database changes are part of this frontend pass.

## Delivery order and resume checklist

The order below reflects remaining work. A checked item means the first frontend implementation exists. Verification is tracked separately.

### Already started

- [x] Personalised Home, My trips, and notification navigation.
- [x] Desktop main navigation and mobile bottom navigation.
- [x] Create shortcuts, optional trip description, and destination prefill.
- [x] Invitation-first creation, link sharing, WhatsApp draft, and QR display.
- [x] Invitation postcard, Join, Maybe, and decline states.
- [x] Contextual room action, open-seat handling, smaller squad confirmation, and automatic updates.
- [x] Persona-sharing control and conflict-aware preference saving.
- [x] Initial Availability, My budget, Wishlist, and Travel Mode pages.

### Work package 1: connect the trip pages

**Priority:** P0. **Start here.** Work in `App.tsx`, `TripRoom.tsx`, `TripPages.tsx`, `Wishlist.tsx`, `TripPreferences.tsx`, and their styles.

- [x] Preserve the source tab and scroll position when returning from a tool.
- [x] Give direct room links and invalid routes a clear return path.
- [x] Route **Edit dates** and **Edit budget** to their individual questions. Return to the source page after saving or cancelling.
- [x] Handle empty, loading, access-lost, and stale data states inside room subpages.
- [x] Keep the availability legend and range understandable on narrow screens.
- [x] Make the personal wishlist form easy to reach. Add removal recovery.
- [x] Use Travel Mode for an active confirmed trip on Home and Overview.
- [x] Scope personal packing to the signed-in traveller and agreement.
- [x] Ensure secondary pages retain useful access to the room without adding more primary tabs.

### Work package 2: finish the main journey

**Priority:** P0. Work in `Dashboard.tsx`, `App.tsx`, `CreateTrip.tsx`, `JoinTrip.tsx`, `TripRoom.tsx`, and `Profile.tsx`.

- [ ] Align Home, My trips, Profile, and room status language.
- [ ] Prioritise ongoing travel and upcoming confirmed plans correctly.
- [ ] Preserve search, filters, and Back navigation.
- [ ] Improve invitation expiry, stale link, clipboard failure, and empty notification states.
- [ ] Make the current onboarding, password, and profile flows consistent.
- [ ] Refine the creation shortcuts and the difference between proposed dates and an agreed plan.
- [ ] Add a review step for preferences and a clear discard-draft decision.

### Work package 3: comparison, decision, and recovery

**Priority:** P0. Start with `TripPlans.tsx` and the current preview data.

- [ ] Design the best-fit and lower-cost comparison cards and one-option state.
- [ ] Add personal journey details, cost rows, and decision explanations.
- [ ] Design specific no-solution and outdated-result screens.
- [ ] Give the vote its own focused review layout.
- [ ] Separate simulation results from real proposals.
- [ ] Build the dedicated Plan Rescue comparison with retained experiences and personal cost differences.
- [ ] Keep historical approvals and the next vote clearly distinct.

### Work package 4: public discovery

**Priority:** P1. Start with `FindTrips.tsx`, `find-trips.css`, and the application list in `Dashboard.tsx`.

- [ ] Add filters and sorting based on actual public fields.
- [ ] Add a saved-trips page with clearly scoped browser storage.
- [ ] Redesign public details around the information a prospective traveller needs.
- [ ] Build the My applications page and a clearer organiser queue.
- [ ] Show supported safety information. Document missing enforcement separately.

### Work package 5: travel and preparation

**Priority:** P1. Start with the itinerary, packing list, and Travel Mode.

- [ ] Build a preparation page with personal packing categories and visible progress.
- [ ] Redesign the itinerary as a day-by-day timeline.
- [ ] Improve meeting point, directions, and personal transport cards.
- [ ] Design optional packing, reservation, and travel-summary export views.
- [ ] Add expense overview, split editor, and balance screens as clearly labelled frontend previews until persistence exists.

### Work package 6: profile and retention

**Priority:** P2. Start with `Profile.tsx` and the existing stamp artwork.

- [ ] Build the passport grid and chronological trip history.
- [ ] Add profile visibility and reusable preference screens where supported.
- [ ] Create the recap postcard, personal journal draft, and share preview.
- [ ] Connect **Plan another trip** to a fresh creation form.

### Continuation record

Update this table at each stopping point. Record a specific next edit instead of a general task such as "finish the UI".

| Date | Last change | Next action | Review state |
| --- | --- | --- | --- |
| 20 Dec 2026 | Added four frontend trip pages and linked them through Overview. Added this handoff document. | Work package 1. Connect the dates and budget edit actions to their individual preference questions and preserve the return page. | Latest frontend pages unverified. User deferred checks and testing. |
| 20 Dec 2026 | Completed Work package 1: preserved room tab/scroll on tool return; added unknown-route and room-unavailable recovery screens; connected Edit dates/Edit budget to questions 6 and 2 with return to the source tool; added loading/stale/empty states; improved availability mobile ordering and legend; added wishlist mobile form priority and undo removal; wired active confirmed trips to Travel Mode on Home and Overview; scoped packing storage by traveller, room, and agreement. | Work package 2. Start by aligning Home, My trips, Profile, and room status language and prioritising ongoing travel and upcoming confirmed plans in `Dashboard.tsx` and `Profile.tsx`. | Work package 1 written but unverified. Checks, tests, browser walkthroughs, and screenshots remain deferred. |
| 20 Dec 2026 | Live end-to-end pass in Brave against an isolated database copy (`localhost:5184` → API `3011`). Exercised auth, registration, Home, My trips, notifications, Explore, public details, application form, organiser accept/remove, Create with shortcuts/search/calendar/counter/visibility/description, Join with Maybe/declined/Join, invite copy/QR/replace and confirmation dialogs, the full seven-question quiz, preference summary edits, squad confirmation, plan comparison, proposal, approval and change-request votes, agreement confirmation, Travel Mode day selection, Itinerary packing, Wishlist add/favourite/remove/undo/persistence, Profile save/cancel, and recovery routes. Fixed: password not cleared when switching sign-in/register; empty My trips missing Create action and wrong heading; sub-44px touch targets in empty actions; two React ref typing errors. `bun run typecheck`, `bun test` (85 pass) and `bun run build:frontend` pass afterwards. | Work package 2. Remaining known gaps from this pass: Availability shows duplicate Open squad actions; comparison/what-if results lack a Preview-only label and reset action (Work package 3). | Functionally verified on desktop and at 390px mobile width. Screenshot set and accessibility audit still to do.

Suggested prompt for a fresh session:

> Read `Frontend/SquadTrip-UI-UX-Plan.md`, especially the continuation record. Resume at the first unfinished item in the active work package. Work on frontend pages and interactions only. Preserve the existing illustrated theme, current workspace changes, privacy boundaries, and sample-data labels. Leave checks, tests, browser walkthroughs, and screenshots for the later review pass. Record where you stop in the document.

## Deferred review and test plan

**Do not run this section during the current frontend-only phase.** These are acceptance scenarios for the later review. They are not results.

### End-to-end scenarios

| Scenario | Expected outcome |
| --- | --- |
| New account with no trips | A useful empty Home, accessible Create and Join actions, no invented data |
| Open an invitation while signed out | The intended postcard appears after sign-in. The link secret disappears from the address bar |
| Create with no destination | Squad opens before the quiz. The destination can remain open |
| Select Weekend getaway | Upcoming weekend appears. The user can change the dates |
| Maybe followed by Join | The host sees a tentative reply first. Only joining consumes a seat |
| Last two guests request one seat | One traveller gets the seat. The other receives an accurate explanation |
| One of six members has replied | The room continues gathering. It never claims all six are ready |
| Close a squad at two of six | The organiser sees consequences. The remaining links close and two members control approval |
| Two users edit simultaneously | Unrelated updates retain the draft. A conflicting personal edit cannot silently overwrite newer values |
| Persona sharing off, on, then off | Squad visibility follows consent. Personal limits stay private throughout |
| Direct link to each trip tool | The right screen opens. Back returns to the correct trip |
| No budget estimate or dates | The page explains what is missing and offers the correct edit path |
| Two people use one browser | Personal wishlist and packing selections remain scoped to the intended identity |
| Public application accepted or declined | The applicant sees the relevant outcome. Other applicants' messages stay hidden |
| One feasible plan, two plans, and no plan | Each state has an appropriate next action. No fake alternatives appear |
| New proposal during voting | Earlier approvals and old feedback cannot silently apply to the replacement |
| Unanimous approval | Every member sees the same agreed schedule and only their own private journey |
| Budget change, cancellation, or simulation | The correct comparison appears. A simulation leaves the real agreement unchanged |
| Departure day and return day | The correct local day, schedule, and personal travel times appear |
| Confirmed trip becomes historical | Travel Mode stops presenting the old agreement as current |
| Offline, expired session, or access removed | The traveller receives a safe explanation and a recovery path |

### Layout and accessibility review

- Use Brave on this computer. Follow the workspace browser rules. Keep the earlier request for screenshots directly in chat.
- Review widths of 320, 360, 390, 430, 768, 1,024, 1,280, and 1,440 CSS pixels. Include 200% zoom and a landscape mobile view.
- Inspect the room with three, four, and five visible tabs. Confirm keyboard selection and focus remain visible.
- Include very long names, long descriptions, missing destination art, large rupee amounts, and empty lists.
- Review keyboard-only navigation, screen reader announcements, contrast, reduced motion, form errors, and modal focus return.
- Use isolated sample data for membership, budget, cancellation, and destructive scenarios. Leave the user's existing rooms unchanged.
- During the later review, run `bun run typecheck`, `bun test`, and `bun run build:frontend` from the repository root. Record each result separately.

### Screenshots to provide in chat during the later review

1. Home with an upcoming trip and pending actions, desktop and mobile.
2. Create with a selected destination, plus the invitation-first success screen.
3. Invitation postcard and tentative reply on mobile.
4. Overview with a partially filled squad, then a confirmed smaller squad.
5. Availability, My budget, Wishlist, and Travel Mode.
6. Personal preference summary and opt-in persona sharing.
7. Comparison, voting, and Plan Rescue before and after a change.
8. Explore, public details, application form, and organiser queue.
9. Itinerary, preparation, expense previews, passport, and recap as those pages become available.

Use fictional accounts. Hide real invitation secrets, QR codes, private financial details, and personal contact data from shared captures.

## Research and references

These sources informed the design. Treat product examples as patterns to study. Survey findings depend on the respondents and market.

| Source | Design implication |
| --- | --- |
| [Airbnb and YouGov, India, June 2026](https://news.airbnb.com/en-in/new-report-never-the-same-reveals-how-indias-gen-z-travels) | The survey covered 2,012 people aged 18 to 29 in 11 cities. Make companions, shorter trips, and free time prominent |
| [Airbnb and YouGov, Malaysia, December 2026](https://news.airbnb.com/ms/nearly-3-in-4-malaysians-have-trips-stuck-in-the-group-chat-but-still-want-to-travel-together-this-year-end-airbnb-survey-finds/) | Respondents described scheduling, cost, and commitment problems. Prioritise clear replies and practical next actions |
| [Talker Research and Road Scholar, March 2026](https://talkerresearch.com/82-of-americans-have-traveled-solo-or-want-to-but-many-are-hesitant/) | Budget and coordination concerns support private planning. The survey does not establish Indian demand for travelling with strangers |
| [Let's Jetty](https://letsjetty.com/) | RSVP, deadlines, and early preference collection |
| [Airbnb shared wishlists](https://news.airbnb.com/airbnb-2024-summer-release) | Collaborative ideas, notes, and voting |
| [Wanderlog](https://wanderlog.com/) | Itinerary organisation and group collaboration |
| [Wanderlog expenses](https://wanderlog.com/travel-budget-expense-splitting-app) | Spending breakdowns, participant selection, and balances |
| [JustWravel trip details](https://justwravel.com/backpacking-trips/india/meghalaya/road-trip-to-meghalaya) | Clear inclusions, exclusions, accommodation, pickup, and cancellation expectations |
| [TripIt](https://www.tripit.com/web) | Travel-day access to practical itinerary information |
| [Fermat](https://fermatlabs.org/) | Private budgets and multi-origin feasibility already exist in the market. Emphasise recovery and understandable changes |

Project references: [project guide](../Docs/SquadTrip_Detailed_Project_Guide.pdf), [repository overview](../README.md), [frontend source](./src/), [shared types](../Shared/types.ts), and [existing API routes](../Server/src/routes/).
