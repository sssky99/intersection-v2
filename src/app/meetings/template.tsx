import { cookies } from "next/headers";
import type { ReactNode } from "react";
import { requestUserId } from "@/lib/adminUserView";
import { OPERATOR_RETURN_SESSION_COOKIE } from "@/lib/operatorSessionSwitch";
import { createAdminClient } from "@/lib/supabase/admin";
import type { TicketPhotoEvent } from "@/lib/ticketPhotoExperiment";
import { TicketPhotoExperiment } from "@/features/meetings/TicketPhotoExperiment";

export default async function MeetingsTemplate({ children }: { children: ReactNode }) {
  const account = await requestUserId({ allowAdminView: true });
  if (!account) return children;
  const { data, error } = await createAdminClient({ timeoutMs: 3000 })
    .from("ticket_photo_experiment_events")
    .select("event_id,cover_url")
    .returns<TicketPhotoEvent[]>();
  if (error) console.error("Ticket photo experiment configuration unavailable", error.code);
  if (!data?.length) return children;
  const track = !account.readOnly && !(await cookies()).has(OPERATOR_RETURN_SESSION_COOKIE);
  return (
    <TicketPhotoExperiment key={account.userId} member={account.userId} events={data} track={track}>
      {children}
    </TicketPhotoExperiment>
  );
}
