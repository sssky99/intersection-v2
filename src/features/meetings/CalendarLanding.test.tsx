import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { MeetingRecommendation, ProgramCalendar } from "./MeetingRecommendation";
import { BeforeQuestionsCalendar } from "./BeforeQuestionsCalendar";

vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams() }));

describe("calendar landing", () => {
  it("renders a calendar on the first frame for both signup paths", () => {
    for (const node of [
      <MeetingRecommendation userId="unit" membershipStatus={null} />,
      <BeforeQuestionsCalendar />,
    ]) {
      const html = renderToStaticMarkup(node);
      expect(html).toContain("4주 모임 달력");
      expect(html).not.toMatch(/친구와 교집합|참여 방식 다시 선택|새로운 사람들 만나기|어울리는 사람들을 찾는 중/);
    }
  });
  it("keeps the calendar when no dates are published", () => {
    const html = renderToStaticMarkup(<ProgramCalendar today="2026-12-15" tickets={[]} onOpen={vi.fn()} renderTicket={() => null}/>);
    expect(html.match(/<button/g)).toHaveLength(28);
    expect(html).toContain("새로운 모임을 준비 중이에요.");
    expect(html.match(/<button[^>]*disabled/g)).toHaveLength(28);
  });
  it("highlights dates once even when multiple events share the same day", () => {
    const event = { id:"a",templateId:"b",title:"저녁",subtitle:"",date:"2026-12-19",time:"18:00",area:"서울",peopleHint:"",moodTags:[],reason:"" };
    const html = renderToStaticMarkup(<ProgramCalendar today="2026-12-15" tickets={[event,{...event,id:"c"}]} onOpen={vi.fn()} renderTicket={() => null}/>);
    expect(html.match(/<button[^>]*aria-label="12월 19일 토요일"/g)).toHaveLength(1);
    expect(html.match(/<button[^>]*disabled/g)).toHaveLength(27);
  });
});
