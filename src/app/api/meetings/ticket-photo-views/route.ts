import { requestUserId } from "@/lib/adminUserView";
import { createAdminClient } from "@/lib/supabase/admin";

const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const surfaces = new Set(["list", "card", "detail"]);

export async function POST(request: Request) {
  const account = await requestUserId({ allowAdminView: true });
  if (!account || account.readOnly) return new Response(null, { status: 403 });
  const body = await request.json().catch(() => null);
  if (!body || body.member !== account.userId || !Array.isArray(body.views) ||
      body.views.length > 32 || !body.views.every((view: {event_id?: unknown; step?: unknown} | null) =>
        view && typeof view.event_id === "string" && uuid.test(view.event_id) &&
        typeof view.step === "string" && surfaces.has(view.step))) {
    return new Response(null, { status: 400 });
  }
  const { error } = await createAdminClient().rpc("record_ticket_photo_views", {
    member_id: account.userId, views: body.views,
  });
  if (error) console.error("Ticket photo measurement failed", error.code);
  return new Response(null, { status: error ? 503 : 204 });
}
