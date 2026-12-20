# SquadTrip frontend plan

**Status** — Proposed page structure and design direction. Visual decisions are open for review.

Build a fresh experience in `Frontend/` using Bun, React 19, TypeScript and Tailwind CSS 4. Leave the previous `Client/` implementation, assets, layouts and styling behind. Use the server routes and shared contracts to determine what each page can offer.

## Product promise

*The trip that finally leaves the group chat.*

Friends share dates, travel needs and spending limits privately. SquadTrip finds trips that work for everyone, explains the trade-offs and helps the group agree. When circumstances change, travellers can see what it would take to keep the parts of the trip they care about.

Design for excitement when starting a trip, connection while planning together and confidence when making decisions. The strongest demonstration is a group keeping its favourite destination after a budget cut, then recovering again when a friend cancels.

## Research and inspiration

| Reference | Pattern worth adapting |
| --- | --- |
| [Airbnb collaborative wishlists](https://www.airbnb.com/help/article/1236) | Let friends compare visual options and participate in a shared decision. |
| [Wanderlog](https://wanderlog.com/) | Keep the itinerary and geographical context close together. |
| [Doodle hidden polls](https://help.doodle.com/en/articles/9457278-why-can-i-not-see-the-votes-in-a-hidden-group-poll) | Explain who can see each response. SquadTrip keeps raw budgets private even from the organiser. |
| [TripIt](https://www.tripit.com/web/free/trip-planner) | Bring the details a traveller needs into one readable itinerary. |

Project references include the [detailed guide](../Docs/SquadTrip_Detailed_Project_Guide.pdf), [server routes](../Server/src/routes/), [shared views](../Shared/types.ts) and [validation rules](../Shared/schemas.ts). The guide describes the product vision. Check the current API before promising a feature.

## Navigation

The plan covers ten core experiences and two supporting pages. Some can share a route or open within the Trip Room.

- **Organiser** — Sign in → Home → Create Trip → Trip Room → Invite friends.
- **Invited traveller** — Open link → Sign in if needed → Join Trip → My Preferences → Trip Room.
- **Group** — Trip Room → Explore Plans → Group Decision → Trip Itinerary.
- **When circumstances change** — Preview a change in What If → Compare options → Update actual choices if needed → Propose a feasible plan → Vote again.

Keep the Trip Room accessible throughout. Returning travellers should be able to resume their trip directly from Home.

## Core pages

### 01 · Landing & Sign In

Introduce the product with immersive travel imagery, expressive typography, a brief promise and one clear entry action. Preserve an invitation through sign-in so a guest lands on the right trip. Keep this first screen focused. The current server provides development sign-in.

### 02 · Home

For new travellers, make Create a Trip and Join a Trip easy to find. For returning travellers, prioritise decisions awaiting their response, ongoing plans and upcoming adventures. Provide access to past trips and profile settings.

### 03 · Create Trip

Ask for a name, date range, group size, optional destination and visibility. Default to private. The current contract allows 2–12 travellers and up to 14 nights. After creation, offer a shareable invitation link and a way into the room.

### 04 · Join Trip

Preview the trip name, let the guest accept and take existing members straight back to the room. Explain how to recover from an invalid, expired or closed invitation. Distinguish a full room from a trip that has stopped accepting members.

### 05 · Trip Room

Give the group one place to see the trip, organiser, members, response progress and next action. Keep invitation and member management controls available to the organiser when allowed. Show who has replied while keeping their answers private.

| Server state | Main experience |
| --- | --- |
| collecting | Invite friends and complete private preferences. |
| ready | Compare plans once all current members have replied. |
| voting | Review the active proposal and vote. |
| confirmed | Open the agreed itinerary. |
| review | Explain what changed and help the group reconsider its options. |

### 06 · My Preferences

1. Choose a starting city and available dates within the trip window. Current origins are Pune, Mumbai and Delhi.
2. Enter an exact personal spending limit in rupees. Explain what the estimate includes and who can see it.
3. Select interests from the supported catalogue.
4. Identify firm requirements, review the answers and save.

Keep the privacy promise visible. Warn travellers when saving changed preferences could reopen an active decision.

### 07 · Explore Plans

Lead with the best shared fit and lowest-cost feasible option when available. Compare dates, routes, stays, activities, personal estimates and group affordability side by side. Explain why each plan fits and what the group gives up. If nothing works, explain the constraint and suggest what to reconsider without identifying the affected traveller.

### 08 · What If

Let travellers preview a lower personal budget, different dates, a cancellation or simulated weather disruption. Show what stays the same alongside what changes. Keep the user's private savings separate from the group summary.

| Detail | Current plan | Revised plan |
| --- | --- | --- |
| Destination | Mussoorie | Mussoorie |
| Duration | 4 nights | 3 nights |
| Your estimated total | ₹9,000 | ₹6,500 |
| Stay | Original stay | Lower-cost stay |
| Transport | Original route | Lower-cost route |
| Mountain walk | Included | Retained |

These figures are fictional examples from the guide. In the follow-up cancellation scenario, splitting ₹13,800 across five people instead of six raises each share by ₹460. Show why the revised plan needs another check.

Previewing a scenario leaves the agreed trip unchanged. The organiser can propose a plan only when the server verifies it against the saved room details.

### 09 · Group Decision

Show the proposed destination, dates, activities, the viewer's estimated costs and approval progress. Let each member approve or request changes with optional feedback. Confirmation requires unanimous approval. If someone updates the proposal while another person is reviewing it, refresh the terms before asking them to vote.

### 10 · Trip Itinerary

Celebrate the agreement with the destination, countdown and confirmed group. Make the meeting point, schedule and shared activities easy to scan. Separate personal travel instructions and estimated costs from any shareable summary.

## Supporting pages

### 11 · Travel History

Show completed trips and destinations. Let travellers record an adventure after the confirmed trip ends. Include past details only where the stored record supports them.

### 12 · Profile & Settings

Support name, avatar and bio edits, completed trips and sign-out. Keep trip-specific budgets inside the relevant trip.

## Visual direction

| Direction | Character | Techniques | Relative effort |
| --- | --- | --- | --- |
| Cinematic Travel | Aspirational | Full-bleed photography, bold type, cinematic transitions | Medium |
| Illustrated Adventure | Friendly and distinctive | Original environments, expressive lettering, ambient animation | High |
| Modern Travel Editorial | Calm and refined | Curated photography, strong typography, generous spacing | Medium |

**Recommendation** — Combine cinematic imagery on entry and confirmation screens with editorial layouts for planning and comparison. Explore original illustration where it adds character. Draw colour from Indian destinations. Keep dates, prices and actions readable without animation.

Avoid generic dashboard layouts, excessive floating panels, decorative motion that slows decisions, fabricated statistics and unnecessary chat interfaces.

## Tools to consider

| Work | Skills and MCPs |
| --- | --- |
| Art direction and typography | Frontend Art Director, Design Taste Frontend |
| Design critique and refinement | Impeccable, Hallmark |
| Interaction research and future mockups | 21st.dev, Google Stitch |
| Original destination artwork | ImageGen |
| Accessible component foundations | shadcn |
| Purposeful motion and performance | GSAP skills |
| Dependencies and API relationships | Graphify |

Choose tools per page. This list does not imply a dependency or installation requirement.

## Delivery order

| Phase | Work |
| --- | --- |
| 1. Visual identity | Landing & Sign In |
| 2. Entry and navigation | Home, Create Trip, Join Trip |
| 3. Collaboration | Trip Room, My Preferences |
| 4. Recommendations and recovery | Explore Plans, What If |
| 5. Agreement | Group Decision, Trip Itinerary |
| 6. Personalisation | Travel History, Profile & Settings |
| 7. End-to-end review | Integration, accessibility, transitions and failure states |

For each page, agree on its purpose and data needs, research relevant references, discuss directions, review mockups, then implement and verify the chosen design. Start with Landing & Sign In to establish the visual language.

## Integration notes

- Public trips can be listed, but joining currently requires an invitation secret. Resolve that flow before offering direct public joining.
- Label sample prices and simulated weather clearly. Keep bookings and live fares outside the initial scope.
- Check server support before adding live collaboration, AI extraction, maps or automatic alerts.
- Handle stale room revisions and unavailable plans with a clear refresh and review path.
- Integration with the root Bun workspace and development scripts is complete: `Frontend/` is the only frontend and the old `Client/` was removed.
