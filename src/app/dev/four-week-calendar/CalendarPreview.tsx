"use client";

import { useState } from "react";
import { TicketDetailContent } from "@/features/meetings/TicketDetailContent";
import { ProgramCalendar } from "@/features/meetings/MeetingRecommendation";
import type { GatheringTicket } from "@/types/ticket";

const tickets: GatheringTicket[] = ["2026-12-12", "2026-12-19", "2026-12-26", "2027-01-02"].map(date => ({
  id: date, templateId: date, date, time: "18:00", area: "을지로", title: "디너 & 대화가 편한 바",
  subtitle: "", reason: "", peopleHint: "", moodTags: [],
}));

export function CalendarPreview() {
  const [selected, setSelected] = useState<GatheringTicket | null>(null);
  if (selected) return <main className="mx-auto min-h-dvh max-w-[430px] bg-[#f5f1e9] px-5 py-6">
    <button type="button" onClick={() => setSelected(null)} className="mb-8 min-h-11 text-sm">← 달력으로</button>
    <h1 className="text-2xl font-bold">{selected.title}</h1>
    <p className="mt-2 text-sm">{Number(selected.date.slice(5, 7))}월 {Number(selected.date.slice(8))}일 토요일 · 오후 6시 · {selected.area}</p>
    <TicketDetailContent ticket={selected} sections={["summary", "course"]} />
  </main>;
  return <main className="mx-auto flex min-h-dvh max-w-[430px] items-center bg-[#f5f1e9] px-4">
    <section className="w-full overflow-hidden rounded-[25px] border border-[#d0cbbc]/70 bg-[linear-gradient(145deg,#fbf9f4_0%,#f5f1e9_100%)] shadow-[0_14px_32px_rgba(66,57,44,0.08)]">
      <h1 className="flex h-[72px] items-center border-b border-black/10 px-5 text-[18px] font-black">참여할 날짜를 선택해 주세요.</h1>
      <ProgramCalendar today="2026-12-06" tickets={tickets} onOpen={setSelected} renderTicket={ticket =>
        <button type="button" onClick={() => setSelected(ticket)} key={ticket.id} className="px-5 py-[18px]">
          <p className="text-xs font-bold">{Number(ticket.date.slice(5,7))}월 {Number(ticket.date.slice(8))}일 토요일 · 오후 6시 · {ticket.area}</p>
          <p className="mt-1.5 font-black">{ticket.title}</p>
        </button>
      } />
    </section>
  </main>;
}
