import type { Hono } from 'hono';
import { PreviewRequestSchema } from '../../../Shared/schemas';
import type {
  BaselineSummaryView,
  PlanChoice,
  Preference,
  PreviewResponse,
  TripperEstimateView,
} from '../../../Shared/types';
import {
  describeNoSolution,
  pickCompareRecommendations,
  planTrips,
  rankRepairCandidates,
  rebuildCandidate,
} from '../algorithms/planner';
import type { AppDeps, AppEnv } from '../context';
import { AppError } from '../lib/errors';
import {
  bestFitTradeOff,
  buildRepairDiff,
  cheaperTradeOff,
  describeBaselineFromAgreement,
  describeBaselineFromCandidate,
  describeBaselineFromPlan,
  estimateFromAgreement,
  projectCandidate,
  toEstimate,
} from '../lib/projection';
import { parseBody, requireMemberRoom, setRevision } from './helpers';

const REPAIR_KINDS = new Set(['budget', 'cancellation', 'dates', 'weather']);

export function registerPreviewRoutes(api: Hono<AppEnv>, deps: AppDeps): void {
  api.post('/rooms/:id/preview', async (c) => {
    c.set('operation', 'preview');
    const userId = c.get('userId');
    const roomId = c.req.param('id');
    const room = await requireMemberRoom(deps.store, roomId, userId);
    const body = await parseBody(c, PreviewRequestSchema);
    const overrides = body.overrides ?? {};
    const kind = body.kind;

    if (body.expectedRevision !== room.revision) {
      throw new AppError(409, 'stale_revision', 'This room changed. Refresh and try again.', {
        currentRevision: room.revision,
      });
    }
    if (room.catalogueVersion !== deps.catalogue.version) {
      throw new AppError(409, 'catalogue_mismatch', 'Trip prices changed. Refresh the room.');
    }

    const callerBudget = overrides.budgetPaise ?? room.answers[userId]?.budgetPaise;
    if (callerBudget === undefined) {
      throw new AppError(409, 'replies_incomplete', 'Save your preferences before checking trips.');
    }

    // Effective members and answers: cancellation simulation excludes one member; hypothetical
    // budget applies to the caller only. Nothing here touches the store.
    let members = [...room.members];
    const answers: Record<string, Preference> = { ...room.answers };
    if (kind === 'cancellation' && overrides.memberId) {
      if (!members.includes(overrides.memberId)) {
        throw new AppError(400, 'validation_error', 'Check the submitted fields.', {
          issues: ['overrides.memberId: Not an active member'],
        });
      }
      members = members.filter((memberId) => memberId !== overrides.memberId);
      delete answers[overrides.memberId];
    }
    if (members.length === 0) {
      throw new AppError(400, 'validation_error', 'Check the submitted fields.', {
        issues: ['overrides.memberId: The room would be empty'],
      });
    }
    if (overrides.budgetPaise !== undefined && answers[userId]) {
      answers[userId] = { ...answers[userId], budgetPaise: overrides.budgetPaise };
    }
    if (members.some((memberId) => !answers[memberId])) {
      throw new AppError(409, 'replies_incomplete', 'Waiting for all members to reply before checking trips.');
    }

    let weather = kind === 'weather' || kind === 'what-if' ? overrides.weather : undefined;
    if (kind === 'weather' && !weather) {
      throw new AppError(400, 'validation_error', 'Check the submitted fields.', {
        issues: ['overrides.weather: Choose a destination to simulate a disruption'],
      });
    }
    if (weather) {
      const target = deps.catalogue.packages.find((pkg) => pkg.id === weather?.destinationId);
      if (!target) {
        throw new AppError(400, 'validation_error', 'Check the submitted fields.', {
          issues: ['overrides.weather.destinationId: Unknown destination'],
        });
      }
    }
    if (kind === 'compare') weather = undefined;

    let dateMode: 'fixed' | 'flexible' = 'fixed';
    let window = { start: room.startDate, end: room.endDate };
    if (kind === 'what-if' || kind === 'dates') {
      dateMode = 'fixed';
      if (overrides.dateWindow) window = { ...overrides.dateWindow };
    } else if (kind === 'budget' || kind === 'cancellation' || kind === 'weather') {
      dateMode = 'flexible';
      if (kind === 'budget' && overrides.dateWindow) window = { ...overrides.dateWindow };
    }

    // Baseline for repairs: current agreement, or the most recent historical agreement, or the
    // active proposal. Everything is read-only here; archiveAgreement only runs on writes.
    const isRepairKind = REPAIR_KINDS.has(kind);
    let baselinePlan: PlanChoice | undefined;
    let baselineSummary: BaselineSummaryView | undefined;
    let previousEstimate: TripperEstimateView | undefined;

    if (isRepairKind) {
      const agreementBaseline = room.agreement ?? room.history[room.history.length - 1];
      if (agreementBaseline) {
        baselinePlan = agreementBaseline.plan;
        baselineSummary = describeBaselineFromAgreement(agreementBaseline, deps.catalogue);
        if (room.answers[userId]) {
          previousEstimate = estimateFromAgreement(agreementBaseline, userId, callerBudget) ?? undefined;
        }
      } else if (room.proposal) {
        baselinePlan = room.proposal.plan;
        const rebuilt = rebuildCandidate(room.proposal.plan, {
          members: room.members,
          answers: room.answers,
          catalogue: deps.catalogue,
          revision: room.revision,
          requireBudget: false,
        });
        if (rebuilt) {
          baselineSummary = describeBaselineFromCandidate(rebuilt, 'proposal');
          const quote = rebuilt.quotes[userId];
          if (quote) previousEstimate = toEstimate(quote, callerBudget);
        } else {
          baselineSummary = describeBaselineFromPlan(room.proposal.plan, deps.catalogue);
        }
      }
    }

    let repricedPrevious: TripperEstimateView | undefined;
    if (kind === 'cancellation' && baselinePlan && members.includes(userId)) {
      const repriced = rebuildCandidate(baselinePlan, {
        members,
        answers,
        catalogue: deps.catalogue,
        revision: room.revision,
        requireBudget: false,
      });
      const quote = repriced?.quotes[userId];
      if (quote) repricedPrevious = toEstimate(quote, callerBudget);
    }

    const result = planTrips({
      members,
      startDate: room.startDate,
      endDate: room.endDate,
      revision: room.revision,
      answers,
      catalogue: deps.catalogue,
      dateMode,
      baseline: baselinePlan,
      window,
      weather,
    });

    const response: PreviewResponse = {
      kind,
      revision: room.revision,
      catalogueVersion: deps.catalogue.version,
      candidates: [],
      caller: { budgetPaise: callerBudget },
    };
    if (previousEstimate) response.caller.previous = previousEstimate;
    if (repricedPrevious) response.caller.repricedPrevious = repricedPrevious;
    if (weather) {
      const target = deps.catalogue.packages.find((pkg) => pkg.id === weather?.destinationId);
      response.note = `Simulated weather disruption: ${target?.name ?? weather.destinationId} is removed from consideration.`;
    }

    if (result.candidates.length === 0) {
      response.noSolution = { reasons: describeNoSolution(result.diagnostics) };
    } else if (isRepairKind && baselinePlan && baselineSummary) {
      const ranked = rankRepairCandidates(result.candidates, {
        plan: baselinePlan,
        activityNames: baselineSummary.activities,
      });
      const top = ranked[0];
      const view = projectCandidate(top, userId, callerBudget, 'Repaired option that fits everyone');
      const diff = buildRepairDiff(baselineSummary, baselinePlan, top, deps.catalogue);
      response.candidates = [view];
      response.repair = {
        baseline: baselineSummary,
        proposed: view,
        changes: diff.changes,
        retainedActivities: diff.retainedActivities,
        removedActivities: diff.removedActivities,
        addedActivities: diff.addedActivities,
      };
    } else {
      const recs = pickCompareRecommendations(result.candidates);
      const best = recs[0];
      response.candidates = recs.map((candidate, index) =>
        projectCandidate(
          candidate,
          userId,
          callerBudget,
          index === 0 ? bestFitTradeOff(candidate) : cheaperTradeOff(candidate, best),
        ),
      );
    }

    setRevision(c, room.revision);
    c.header('Cache-Control', 'no-store');
    return c.json(response);
  });
}
