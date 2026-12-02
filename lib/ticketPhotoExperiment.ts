import type { GatheringTicket } from "@/types/ticket";

export type TicketPhotoEvent = { event_id: string; cover_url: string };
export type TicketPhotoSurface = "list" | "card" | "detail";

export function ticketPhotoVariant(userId: string) {
  // Supabase Auth UUIDs have a random last byte, independent of registration order.
  return parseInt(userId.slice(-1), 16) % 2 === 0 ? "text" : "photo";
}

export function ticketPhotoEventId(ticket: GatheringTicket | null, events: TicketPhotoEvent[]) {
  if (!ticket) return undefined;
  // Assigned tickets can have an instance ID while retaining the public event's cover.
  return (events.find(event => event.event_id === ticket.id) ??
    events.find(event => event.cover_url === (ticket.coverImageUrl ?? ticket.privatePreviewImage)))?.event_id;
}
