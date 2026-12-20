import { z } from 'zod';
import { DECISIONS, FLEXIBLE_ASPECTS, ORIGINS, PREVIEW_KINDS, PROFILE_AVATARS, ROOM_STATUSES, TRAVEL_STYLES, TRIP_TERRAINS } from './types';
import { isValidIsoDate } from './dates';
import { MAX_BUDGET_PAISE } from './money';

export const IsoDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD')
  .refine(isValidIsoDate, 'Not a real calendar date');

const PaiseSchema = z.number().int('Use whole paise').positive('Must be positive').max(MAX_BUDGET_PAISE, 'Amount is too large');

export const OriginSchema = z.enum(ORIGINS);
export const RoomStatusSchema = z.enum(ROOM_STATUSES);
export const DecisionSchema = z.enum(DECISIONS);
export const PreviewKindSchema = z.enum(PREVIEW_KINDS);

const uniqueStrings = (min: number, max: number) =>
  z
    .array(z.string().trim().min(1).max(60))
    .min(min)
    .max(max)
    .refine((items) => new Set(items).size === items.length, 'Choose each option once');

const PlaceIdSchema = z.string().trim().min(1).max(200);

const preferenceFields = {
  origin: z.string().trim().min(1, 'Enter your departure city').max(100),
  originPlaceId: PlaceIdSchema.optional(),
  earliestDeparture: IsoDateSchema,
  latestReturn: IsoDateSchema,
  budgetPaise: PaiseSchema,
  interests: uniqueStrings(1, 20),
  firmNeeds: uniqueStrings(0, 10),
  travelStyle: z.enum(TRAVEL_STYLES).optional(),
  sharePersona: z.boolean().optional(),
  flexibleAspects: z.array(z.enum(FLEXIBLE_ASPECTS)).max(FLEXIBLE_ASPECTS.length)
    .refine(items => new Set(items).size === items.length, 'Choose each option once').optional(),
};

type WindowLike = { earliestDeparture: string; latestReturn: string };

function checkPreferenceWindow(value: WindowLike, ctx: z.RefinementCtx) {
  if (value.earliestDeparture > value.latestReturn) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['latestReturn'], message: 'Latest return must be on or after earliest departure' });
  }
}

export const PreferenceSchema = z.object(preferenceFields).superRefine(checkPreferenceWindow);

export const SavePreferenceSchema = z
  .object({ expectedRevision: z.number().int().positive(), ...preferenceFields, originPlaceId: PlaceIdSchema.nullish() })
  .superRefine(checkPreferenceWindow);

export const CreateRoomSchema = z
  .object({
    name: z.string().trim().min(1, 'Give the trip a name').max(80, 'Keep the name under 80 characters'),
    startDate: IsoDateSchema,
    endDate: IsoDateSchema,
    size: z.number().int('Use a whole number').min(2, 'A trip needs at least 2 travellers').max(12, 'Up to 12 travellers'),
    destination: z.string().trim().min(1).max(60).optional(),
    destinationPlaceId: PlaceIdSchema.optional(),
    terrain: z.enum(TRIP_TERRAINS).optional(),
    description: z.string().trim().min(1).max(300).optional(),
    visibility: z.enum(['public', 'private']).default('private'),
    creationRequestId: z.string().trim().min(1).max(100),
  })
  .superRefine((value, ctx) => {
    if (value.destinationPlaceId && !value.destination) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['destination'], message: 'Enter the selected destination' });
    }
    if (value.endDate <= value.startDate) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['endDate'], message: 'End date must be after start date' });
    }
  });

export const InviteSecretSchema = z.object({ secret: z.string().trim().min(16).max(200) });
export const InviteReplySchema = InviteSecretSchema.extend({ response: z.enum(['maybe', 'declined']) });
export const JoinApplicationSchema = z.object({
  message: z.string().trim().min(10, 'Tell the organiser a little about why you want to join').max(300, 'Keep it under 300 characters'),
  travelStyle: z.enum(TRAVEL_STYLES).optional(),
  origin: z.string().trim().min(1).max(60).optional(),
  originPlaceId: PlaceIdSchema.optional(),
}).refine(value => !value.originPlaceId || value.origin, { path: ['origin'], message: 'Enter the selected departure city' });
export const JoinRequestSchema = z.object({ application: JoinApplicationSchema });
export const JoinRequestDecisionSchema = z.object({ decision: z.enum(['approve', 'decline']) });
export const RoomRevisionSchema = z.object({ expectedRevision: z.number().int().positive() });
export const InvitePreviewSchema = InviteSecretSchema.extend({ details: z.boolean().optional() });

const UsernameSchema = z.string().trim().toLowerCase().regex(/^[a-z0-9_]{3,20}$/, 'Use 3–20 lowercase letters, numbers or underscores');
export const RegisterAccountSchema = z.object({
  name: z.string().trim().min(1, 'Enter your name').max(60, 'Keep the name under 60 characters'),
  username: UsernameSchema,
  password: z.string().min(8, 'Use at least 8 characters').max(100),
});
export const SignInAccountSchema = z.object({
  username: UsernameSchema,
  password: z.string().min(1, 'Enter your password').max(100),
});

export const PreviewRequestSchema = z.object({
  expectedRevision: z.number().int().positive(),
  kind: PreviewKindSchema,
  overrides: z
    .object({
      budgetPaise: PaiseSchema.optional(),
      dateWindow: z
        .object({ start: IsoDateSchema, end: IsoDateSchema })
        .superRefine((value, ctx) => {
          if (value.end <= value.start) {
            ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['end'], message: 'End date must be after start date' });
          }
        })
        .optional(),
      memberId: z.string().trim().min(1).max(100).optional(),
      weather: z.object({ destinationId: z.string().trim().min(1).max(100), severity: z.literal('disruption') }).strict().optional(),
    })
    .strict()
    .optional(),
});

export const ProposeSchema = z.object({
  candidateId: z.string().trim().min(1).max(200),
  catalogueVersion: z.string().trim().min(1).max(100),
  expectedRevision: z.number().int().positive(),
});

export const VoteSchema = z.object({
  proposalId: z.string().trim().min(1).max(150),
  decision: DecisionSchema,
  comment: z.string().trim().max(500, 'Keep comments under 500 characters').optional(),
  expectedRevision: z.number().int().positive(),
});

export const ProfilePatchSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(60, 'Keep the name under 60 characters').optional(),
  avatarId: z.enum(PROFILE_AVATARS).optional(),
  bio: z.string().trim().max(180, 'Keep your bio under 180 characters').optional(),
  completeTripId: z.string().trim().min(1).max(200).optional(),
}).strict().refine((body) => Object.values(body).some(value => value !== undefined), 'Choose a profile field to update');

export const DevSignInSchema = z.object({ userId: z.string().trim().min(1).max(100) });
