"use client";

import { useEffect, useState } from "react";
import { todayInKst } from "@/lib/ticketDate";
import type { GatheringTicket } from "@/types/ticket";
import { fetchAvailableTickets, ProgramCalendar } from "./MeetingRecommendation";

// Phone-first visitors may browse dates before answering. Keep the application
// and payment controls unavailable until their profile has been completed.
export function BeforeQuestionsCalendar() {
  const [tickets, setTickets] = useState<GatheringTicket[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState<GatheringTicket | null>(null);

  useEffect(() => {
    let live = true;
    fetchAvailableTickets()
      .then(items => { if (live) setTickets(items.filter(t => !t.previewInvitationRequired)); })
      .catch(() => { if (live) setError("일정을 불러오지 못했어요. 잠시 후 다시 확인해 주세요."); })
      .finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, []);

  return (
    <section className="application-stone-theme flex min-h-dvh flex-col justify-center gap-5 bg-cover bg-center px-6 py-12 text-[#24211d] md:min-h-[calc(100dvh-32px)]"
      style={{ backgroundImage: "linear-gradient(#faf8f32e,#faf8f32e), url('/images/seoul-map-application-background.png')" }}>
      <div className="overflow-hidden rounded-[25px] border border-[#d0cbbc]/70 bg-[linear-gradient(145deg,#fbf9f4_0%,#f5f1e9_100%)] shadow-[0_14px_32px_rgba(66,57,44,0.08)]">
        <h1 className="flex h-[72px] items-center border-b border-black/[0.075] px-5 text-[18px] font-black tracking-[-0.045em]">참여할 날짜를 선택해 주세요.</h1>
        <ProgramCalendar today={todayInKst()} tickets={tickets} loading={loading} error={error} onOpen={setSelected}
          renderTicket={ticket => <button type="button" key={ticket.id} onClick={() => setSelected(ticket)}
            className="block w-full border-t border-black/10 px-5 py-4 text-left">{ticket.title} · {ticket.time}</button>} />
      </div>
      <div className="rounded-[22px] bg-[#faf8f3] p-5 text-sm leading-6">
        {selected && <p className="mb-2 font-black" role="status">{selected.title} · {selected.date} · {selected.time}</p>}
        <p className="break-keep">신청 전에 취향을 알려주세요. 답변을 마치면 달력에서 모임을 신청하실 수 있어요.</p>
        <a className="mt-4 block rounded-full bg-black p-3 text-center text-white" href="/onboarding/start">질문 답하기</a>
      </div>
    </section>
  );
}
