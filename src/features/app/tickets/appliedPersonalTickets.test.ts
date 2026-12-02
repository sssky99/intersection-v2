import { describe, expect, it } from "vitest";
import type { MeetingDateApplication } from "@/lib/meetingDateApplications";
import type { GatheringTicket } from "@/types/ticket";
import { withAppliedPersonalTickets } from "./appliedPersonalTickets";

const ticket: GatheringTicket = {
  id: "dinner", templateId: "template", title: "식사", subtitle: "", date: "2026-12-05",
  time: "18:00", area: "잠실", moodTags: [], peopleHint: "", reason: "",
  previewInvitationRequired: true, privatePreviewImage: "/meal.jpg",
};
const application: MeetingDateApplication = {
  id: 42, eventId: ticket.id, status: "waitlisted", meetingDate: ticket.date,
  meetingTime: ticket.time, region: ticket.area, depositAmount: 0, depositStatus: null,
  assignedTicketInstanceId: null, createdAt: "2026-12-02T02:00:00Z",
};
const now = Date.parse(application.createdAt!);

describe("personal tickets immediately after applying", () => {
  it("shows the application for its own event and keeps the server ticket after refresh", () => {
    const invitations = [ticket, { ...ticket, id: "same-day-alternative" }];
    const first = withAppliedPersonalTickets([], [application], invitations, now);
    expect(first).toHaveLength(1);
    expect(first[0]).toMatchObject({ waitlistId: "application:42", ticket, statusLabel: "신청 완료", progressStep: "applied" });
    const server = [{ ...first[0], feedbackOpensAt: "2026-12-05T12:00:00Z" }];
    expect(withAppliedPersonalTickets(server, [application], invitations, now)).toBe(server);
  });

  it("requires a matching personal invitation and a completed application", () => {
    expect(withAppliedPersonalTickets([], [application], [], now)).toEqual([]);
    expect(withAppliedPersonalTickets([], [{ ...application, status: "payment_pending" }], [ticket], now)).toEqual([]);
    expect(withAppliedPersonalTickets([], [{ ...application, status: "cancelled" }], [ticket], now)).toEqual([]);
    expect(withAppliedPersonalTickets([], [application], [ticket], Date.parse("2026-12-05T09:00:00Z"))).toEqual([]);
  });
});
