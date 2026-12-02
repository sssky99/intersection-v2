import type { Gender } from "@/types/user";
import type { MeetingPlace } from "@/types/place";
import type {
  MeetingAtmosphereAgeBandId,
  MeetingAtmosphereGenderMood,
} from "@/lib/meetingAtmosphere";

export const MEETING_MIN_PARTICIPANT_COUNT = 3;
export const MEETING_DEFAULT_MIN_PARTICIPANT_COUNT = 4;
export const MEETING_MAX_PARTICIPANT_COUNT = 6;

export type TicketStageCopy = {
  paymentPending?: string | null;
  waitlisted?: string | null;
  applied?: string | null;
  approved?: string | null;
  preStart?: string | null;
  inProgress?: string | null;
  feedbackOpen?: string | null;
  feedbackTitle?: string | null;
  feedbackBody?: string | null;
};

export type TicketPlace = {
  name: string | null;
  address: string | null;
  category?: string | null;
  roadAddress?: string | null;
  jibunAddress?: string | null;
  mapx?: number | null;
  mapy?: number | null;
  link?: string | null;
  source?: MeetingPlace["source"] | null;
};

export type TicketCourseStep = {
  id: string;
  order: number;
  reservationName?: string | null;
  title?: string | null;
  activityType?: string | null;
  imageUrl?: string | null;
  placeName?: string | null;
  address?: string | null;
  place?: TicketPlace | null;
  openOffsetMinutes?: number | null;
  isMainActivity: boolean;
};

export type GatheringTicket = {
  id: string;
  templateId: string;
  previewInvitationRequired?: boolean;
  privatePreviewImage?: string;
  coverImageUrl?: string;
  tableSize?: number;
  invitationId?: string | null;
  invitationStatus?: "sent" | "viewed" | "accepted" | null;
  rejected?: boolean;
  applicationClosed?: boolean;
  groupActivity?: boolean;
  extraFee?: { enabled: boolean; description: string; amount: number };
  applicationClosesAt?: string | null;
  reservationName?: string | null;
  reservationNames?: Array<string | null>;
  title: string;
  subtitle: string;
  date: string;
  time: string;
  area: string;
  moodTags: string[];
  activityType?: string | null;
  imageUrl?: string;
  remainingSeatCount?: number;
  minimumParticipantCount?: number;
  maxParticipantCount?: number;
  peopleHint: string;
  reason: string;
  recommendationName?: string;
  recommendationRank?: number;
  recommendationReasons?: string[];
  recommendationProfile?: {
    preferredActivities: string[];
    recentInterests: string[];
  };
  recommendationAudience?: {
    preferredActivities: string[];
    recentInterests: string[];
  };
  detailSummary?: string;
  detailActivities?: string[];
  detailFlow?: string[];
  detailGoodFor?: string[];
  detailNotice?: string;
  courseSteps?: TicketCourseStep[];
  startsFromStageSequence?: number;
  participationStartOffsetMinutes?: number;
  place?: TicketPlace | null;
  stageCopy?: TicketStageCopy | null;
  atmosphere?: {
    ageBandId?: MeetingAtmosphereAgeBandId | null;
    genderMood?: MeetingAtmosphereGenderMood | null;
    defaultAgeBandId?: MeetingAtmosphereAgeBandId | null;
    defaultGenderMood?: MeetingAtmosphereGenderMood | null;
    ageBandOverrideId?: MeetingAtmosphereAgeBandId | null;
    genderMoodOverride?: MeetingAtmosphereGenderMood | null;
  } | null;
};

export type AvailableDate = {
  id: string;
  date: string;
  label: string;
  tickets: GatheringTicket[];
  ticketCount?: number;
};

export type UserTicketStatus =
  | "payment_pending"
  | "waitlisted"
  | "approved"
  | "in_progress"
  | "feedback_open";

export type HiddenUserTicketStatus =
  | "feedback_done"
  | "cancelled"
  | "not_selected"
  | "completed";

export type TicketArrivalStatus =
  | "on_time"
  | "late_10"
  | "late_20"
  | "late_30_plus"
  | "no_show";

export type TicketProgressStep =
  | "applied"
  | "approved"
  | "pre_start"
  | "in_progress"
  | "feedback";

export type TicketMemberIntro = {
  id: string;
  name: string | null;
  nickname: string | null;
  photoUrl: string | null;
  gender: Gender | null;
  publicIntro: string | null;
  arrivalStatus: TicketArrivalStatus | null;
  arrivalStatusUpdatedAt: string | null;
  isSelf: boolean;
  feedbackGroup?: string | null;
};

export type UserTicket = {
  friendInvitation?: { photoUrl: string | null };
  id: string;
  waitlistId: string;
  ticket: GatheringTicket;
  rawStatus: string;
  status: UserTicketStatus;
  statusLabel: string;
  progressStep: TicketProgressStep;
  progressIndex: number;
  meetingStartAt: string | null;
  arrivalOpensAt: string | null;
  feedbackOpensAt: string | null;
  canSetArrival: boolean;
  arrivalStatus: TicketArrivalStatus | null;
  arrivalStatusUpdatedAt: string | null;
  updatedAt?: string | null;
  place: TicketPlace | null;
  members: TicketMemberIntro[];
  feedbackMembers?: TicketMemberIntro[];
};

export type UserTicketsResponse = {
  tickets: UserTicket[];
  participationCount: number;
  totalCount?: number;
  hasMore?: boolean;
  nextOffset?: number | null;
};

export type TicketInteractionStatus =
  | "open"
  | "no"
  | "yes"
  | "payment_pending"
  | "payment_confirmed";

export type TicketInteraction = {
  ticket: GatheringTicket;
  status: TicketInteractionStatus;
  openedAt: string | null;
  respondedAt: string | null;
  paymentStartedAt: string | null;
  paymentConfirmedAt: string | null;
  updatedAt: string;
};

export type WaitlistRegistration = {
  ticket: GatheringTicket;
  status: "waitlisted" | "payment_pending";
};
