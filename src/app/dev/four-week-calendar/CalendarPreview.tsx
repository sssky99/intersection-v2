"use client";

import { ProgramCalendar } from "@/features/meetings/MeetingRecommendation";
import type { GatheringTicket } from "@/types/ticket";

const tickets: GatheringTicket[] = ["2026-12-12", "2026-12-19", "2026-12-26", "2027-01-02"].map(date => ({
  id: date, templateId: date, date, time: "18:00", area: "을지로", title: "디너 & 대화가 편한 바",
  subtitle: "", reason: "", peopleHint: "", moodTags: [],
}));

export function CalendarPreview() {
  return <main className="mx-auto flex min-h-dvh max-w-[430px] items-center bg-[#f5f1e9] px-4">
    <section className="w-full overflow-hidden rounded-[25px] border border-[#d0cbbc]/70 bg-[linear-gradient(145deg,#fbf9f4_0%,#f5f1e9_100%)] shadow-[0_14px_32px_rgba(66,57,44,0.08)]">
      <h1 className="flex h-[72px] items-center border-b border-black/10 px-5 text-[18px] font-black">참여할 날짜를 선택해 주세요.</h1>
      <ProgramCalendar today="2026-12-06" tickets={tickets} renderTicket={ticket =>
        <div key={ticket.id} className="px-5 py-[18px]">
          <p className="text-xs font-bold">{Number(ticket.date.slice(5,7))}월 {Number(ticket.date.slice(8))}일 토요일 · 오후 6시 · {ticket.area}</p>
          <p className="mt-1.5 font-black">{ticket.title}</p>
        </div>
      } />
    </section>
  </main>;
}
