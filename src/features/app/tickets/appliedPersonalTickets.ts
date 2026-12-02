import { canCancelMeetingDateApplication, type MeetingDateApplication } from "@/lib/meetingDateApplications";
import { ticketStartAtInKst } from "@/lib/ticketDate";
import type { GatheringTicket, UserTicket } from "@/types/ticket";

// The application response arrives before the next full ticket-inbox refresh.
export function withAppliedPersonalTickets(
  stored: UserTicket[],
  applications: MeetingDateApplication[],
  invitations: GatheringTicket[],
  now = Date.now(),
): UserTicket[] {
  const byEvent = new Map(invitations
    .filter((ticket) => ticket.previewInvitationRequired)
    .map((ticket) => [ticket.id, ticket]));
  const known = new Set(stored.flatMap((item) => [item.ticket.id, item.waitlistId]));
  const pending: UserTicket[] = [];
  for (const application of applications) {
    const id = `application:${application.id}`;
    const ticket = application.eventId ? byEvent.get(application.eventId) : undefined;
    if (
      !ticket || !canCancelMeetingDateApplication(application.status) ||
      known.has(ticket.id) || known.has(id) ||
      (application.assignedTicketInstanceId && known.has(application.assignedTicketInstanceId))
    ) continue;
    const startAt = ticketStartAtInKst(ticket.date, ticket.time);
    if (!startAt || startAt.getTime() <= now) continue;
    known.add(ticket.id);
    pending.push({
      id, waitlistId: id, ticket,
      rawStatus: application.status, status: "waitlisted", statusLabel: "신청 완료",
      progressStep: "applied", progressIndex: 0, meetingStartAt: startAt.toISOString(),
      arrivalOpensAt: null, feedbackOpensAt: null, canSetArrival: false,
      arrivalStatus: null, arrivalStatusUpdatedAt: null, members: [], place: null,
      updatedAt: application.updatedAt ?? application.createdAt,
    });
  }
  return pending.length ? [...stored, ...pending] : stored;
}
