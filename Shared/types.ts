// Domain and API view types. Server-only internals (quotes for other members) never live here.

export type Paise = number; // integer paise

export const ORIGINS = ['Pune', 'Mumbai', 'Delhi'] as const;
export type Origin = (typeof ORIGINS)[number];

export const ROOM_STATUSES = ['collecting', 'ready', 'voting', 'confirmed', 'review'] as const;
export type RoomStatus = (typeof ROOM_STATUSES)[number];

export const PREVIEW_KINDS = ['compare', 'budget', 'cancellation', 'dates', 'weather', 'what-if'] as const;
export type PreviewKind = (typeof PREVIEW_KINDS)[number];

export const DECISIONS = ['approve', 'changes_requested'] as const;
export type Decision = (typeof DECISIONS)[number];

export const TRAVEL_MODES = ['flight', 'train', 'bus', 'cab'] as const;
export type TravelMode = (typeof TRAVEL_MODES)[number];

export const TRAVEL_STYLES = ['budget', 'balanced', 'comfort', 'experience'] as const;
export type TravelStyle = (typeof TRAVEL_STYLES)[number];
export const TRAVEL_STYLE_LABELS: Record<TravelStyle, string> = {
  budget: 'Budget explorer',
  balanced: 'Balanced traveller',
  comfort: 'Comfort seeker',
  experience: 'Experience first',
};
export const FLEXIBLE_ASPECTS = ['dates', 'destination', 'stay', 'transport', 'budget', 'activities'] as const;

export type Preference = {
  origin: string;
  originPlaceId?: string;
  earliestDeparture: string; // YYYY-MM-DD
  latestReturn: string; // YYYY-MM-DD
  budgetPaise: Paise; // > 0
  interests: string[]; // supported tags from the catalogue
  firmNeeds: string[]; // supported firm-need ids from the catalogue
  travelStyle?: TravelStyle;
  sharePersona?: boolean;
  flexibleAspects?: (typeof FLEXIBLE_ASPECTS)[number][];
};

export type Invite = { hash: string; expiresAt: string; closed: boolean };
export type InviteReply = { userId: string; response: "maybe" | "declined" };

// The plan a candidate stands for. Stored with proposals/agreements so quotes and diffs can be
// rebuilt after votes advance the room revision. Never returned whole in shared projections.
export type PlanChoice = {
  destinationId: string;
  stayId: string;
  startDate: string;
  endDate: string;
  routeByOrigin: Partial<Record<Origin, string>>;
  activityIds: string[];
};

export type Proposal = {
  proposalId: string;
  candidateId: string;
  catalogueVersion: string;
  roomRevision: number;
  terms: { destinationId: string; startDate: string; endDate: string; activities: string[] };
  plan: PlanChoice;
};

export type Vote = {
  proposalId: string;
  decision: Decision;
  comment?: string;
  updatedAt: string;
};

export type TravelLeg = {
  from: string;
  to: string;
  depart: string;
  arrive: string;
  mode: TravelMode;
};

export type BreakdownItem = { label: string; paise: Paise };

export type PersonalJourney = {
  userId: string;
  travelLegs: TravelLeg[];
  returnDeadline: string; // YYYY-MM-DD
  breakdown: BreakdownItem[];
  totalPaise: Paise;
};

export type Agreement = {
  agreementId: string;
  proposalId: string;
  candidateId: string;
  catalogueVersion: string;
  destinationId: string;
  startDate: string;
  endDate: string;
  shared: { schedule: string[]; meetingPoint: string; activities: string[]; approvals: number };
  perPersonPaise: Record<string, Paise>;
  personal: Record<string, PersonalJourney>;
  acceptedAt: string;
  acceptedRevision: number;
  plan: PlanChoice;
};

export type TripEvent = { at: string; type: string; actorId?: string; summary: string };

export type TripVisibility = 'public' | 'private';
export type JoinApplication = { message: string; travelStyle?: TravelStyle; origin?: string; originPlaceId?: string };
export type JoinRequest = { userId: string; status: 'pending' | 'declined'; requestedAt: string; application?: JoinApplication };
export type JoinRequestView = DevUserView & { requestedAt: string; application?: JoinApplication };

export const TRIP_TERRAINS = ['snow', 'dune', 'backwater', 'cloud', 'open'] as const;
type TripDestination = {
  destination?: string; // organiser's optional hint, shown in the UI
  destinationPlaceId?: string;
  terrain?: (typeof TRIP_TERRAINS)[number];
};

export type Room = TripDestination & {
  roomId: string; // opaque, derived from organiserId + creationRequestId
  name: string;
  organiserId: string;
  startDate: string;
  endDate: string;
  size: number; // traveller slots; shrinks by one when a member leaves so a seat never reopens
  description?: string;
  visibility?: TripVisibility; // older stored rooms default to private
  members: string[]; // active member IDs, organiser first
  answers: Record<string, Preference>; // private, never sent whole
  invite?: Invite;
  inviteReplies?: InviteReply[];
  joinRequests?: JoinRequest[];
  revision: number; // starts at 1
  status: RoomStatus;
  proposal?: Proposal;
  votes: Record<string, Vote>;
  agreement?: Agreement; // current accepted snapshot
  history: Agreement[]; // old agreements kept as history
  events: TripEvent[]; // audit / trip history log
  catalogueVersion: string;
  createdAt: string;
  updatedAt: string;
};

export const TRAVELLER_PORTRAITS = ['rahul', 'sneha', 'rohan', 'aditi', 'karan', 'meera'] as const;
export const PROFILE_AVATARS = [...TRAVELLER_PORTRAITS, 'explorer', 'navigator', 'fox', 'elephant', 'sketcher', 'storyteller', 'peacock', 'tiger'] as const;
export type ProfileAvatar = (typeof PROFILE_AVATARS)[number];
export type CompletedTrip = { roomId: string; name: string; destinationId: string; destinationName: string; startDate: string; endDate: string };
export type UserProfile = {
  userId: string;
  name: string;
  avatarId?: ProfileAvatar;
  bio?: string;
  completedTrips?: CompletedTrip[];
};

export type PreviewOverrides = {
  budgetPaise?: Paise; // what-if / budget (applies to the caller unless saved)
  dateWindow?: { start: string; end: string };
  memberId?: string; // cancellation simulation
  weather?: { destinationId: string; severity: 'disruption' };
};

export type PreviewRequest = {
  expectedRevision: number;
  kind: PreviewKind;
  overrides?: PreviewOverrides;
};

// ---- API response views ----

export type TripperEstimateView = {
  totalPaise: Paise;
  budgetPaise: Paise;
  budgetLeftPaise: Paise; // budget - total (may be negative for a historical plan)
  shortfallPaise: Paise; // max(0, total - budget)
  breakdown: BreakdownItem[];
  personal: PersonalJourney;
};

export type CandidateView = {
  candidateId: string;
  destinationId: string;
  destinationName: string;
  stayId: string;
  stayName: string;
  startDate: string;
  endDate: string;
  nights: number;
  sharedPaise: Paise;
  sharedPerPersonPaise: Paise;
  totalGroupPaise: Paise;
  activities: { id: string; name: string; tags: string[] }[];
  travelByOrigin: { origin: Origin; routeId: string; label: string; mode: TravelMode }[];
  score: number;
  interestMatchAvg: number;
  interestMatchMin: number;
  budgetLeftAvg: number;
  tradeOff: string;
  callerEstimate: TripperEstimateView | null;
};

export type ChangeView = { label: string; before: string; after: string };

export type BaselineSummaryView = {
  source: 'agreement' | 'proposal';
  destinationId: string;
  destinationName: string;
  startDate: string;
  endDate: string;
  stayName: string;
  travellers: number;
  sharedPaise: Paise;
  sharedPerPersonPaise: Paise;
  totalGroupPaise: Paise;
  activities: string[];
  travelByOrigin: { origin: Origin; label: string }[];
};

export type RepairView = {
  baseline: BaselineSummaryView;
  proposed: CandidateView;
  changes: ChangeView[];
  retainedActivities: string[];
  removedActivities: string[];
  addedActivities: string[];
};

export type PreviewCallerView = {
  budgetPaise: Paise;
  previous?: TripperEstimateView; // recorded/old plan cost to this caller vs current budget
  repricedPrevious?: TripperEstimateView; // cancellation: old plan repriced for remaining members
};

export type PreviewResponse = {
  kind: PreviewKind;
  revision: number;
  catalogueVersion: string;
  candidates: CandidateView[];
  repair?: RepairView;
  noSolution?: { reasons: string[] };
  caller: PreviewCallerView;
  note?: string;
};

export type MemberView = { userId: string; name: string; avatarId?: ProfileAvatar; isOrganiser: boolean; replied: boolean; persona?: string };

export type ProposalView = {
  proposalId: string;
  candidateId: string;
  catalogueVersion: string;
  roomRevision: number;
  terms: { destinationId: string; startDate: string; endDate: string; activities: string[] };
  destinationName: string;
};

export type AgreementSharedView = {
  agreementId: string;
  proposalId: string;
  candidateId: string;
  catalogueVersion: string;
  destinationId: string;
  destinationName: string;
  startDate: string;
  endDate: string;
  shared: { schedule: string[]; meetingPoint: string; activities: string[]; approvals: number };
  acceptedAt: string;
  acceptedRevision: number;
};

export type RoomView = TripDestination & {
  description?: string;
  inviteReplies?: (InviteReply & { name: string })[];
  visibility: TripVisibility;
  roomId: string;
  name: string;
  organiserId: string;
  startDate: string;
  endDate: string;
  size: number;
  memberCount: number;
  replyCount: number;
  status: RoomStatus;
  revision: number;
  catalogueVersion: string;
  members: MemberView[];
  inviteActive: boolean;
  inviteExpiresAt?: string;
  joinRequests?: JoinRequestView[];
  proposal?: ProposalView;
  approvalCount: number;
  myVote?: Vote;
  agreement?: AgreementSharedView;
  history: AgreementSharedView[];
  events: TripEvent[];
  isOrganiser: boolean;
  createdAt: string;
  updatedAt: string;
};

export type RoomSummary = TripDestination & {
  latestEvent?: Pick<TripEvent, 'at' | 'summary'>;
  hasReplied: boolean;
  hasVoted: boolean;
  pendingApplications: number;
  visibility: TripVisibility;
  roomId: string;
  name: string;
  startDate: string;
  endDate: string;
  size: number;
  memberCount: number;
  replyCount: number;
  status: RoomStatus;
  revision: number;
  confirmedTrip?: Omit<CompletedTrip, 'roomId' | 'name' | 'destinationName'>;
  role: 'organiser' | 'member';
  updatedAt: string;
};

export type PublicTrip = TripDestination & Pick<RoomSummary, 'roomId' | 'name' | 'startDate' | 'endDate' | 'size' | 'memberCount'>;
export type PublicTripOverview = PublicTrip & {
  description?: string;
  organiser: DevUserView;
  status: RoomStatus;
  replyCount: number;
  approvalCount: number;
  joined: boolean;
  requestStatus: 'none' | 'pending' | 'declined';
  acceptingRequests: boolean;
};

export type RoomMeView = {
  roomId: string;
  revision: number;
  preference: Preference | null;
  agreement: (TripperEstimateView & { agreementId: string; destinationId: string; destinationName: string; startDate: string; endDate: string }) | null;
  proposal: (TripperEstimateView & { proposalId: string; candidateId: string; destinationId: string; destinationName: string; startDate: string; endDate: string }) | null;
  previous: (TripperEstimateView & { agreementId: string; destinationId: string; destinationName: string; startDate: string; endDate: string }) | null;
};

export type MeView = UserProfile & { scope: string };
export type DevUserView = Pick<UserProfile, 'userId' | 'name' | 'avatarId'>;
export type SignInResponse = { token: string; user: DevUserView; expiresAt: string };
export type CreateRoomResponse = { roomId: string; revision: number };
export type InviteResponse = { secret: string; expiresAt: string };
export type InvitePreviewResponse = { name: string };
export type InviteDetails = Omit<PublicTrip, 'roomId'> & {
  host: string; alreadyMember: boolean; description?: string; response?: InviteReply["response"];
};
export type JoinResponse = { roomId: string; revision: number; joined: boolean };
export type ApiErrorBody = { error: string; message: string; issues?: string[] };
