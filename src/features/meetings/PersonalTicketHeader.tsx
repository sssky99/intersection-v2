import { formatTicketDateLabel, formatTicketTimeLabel } from "@/components/IntersectionTicketCard";
import type { GatheringTicket } from "@/types/ticket";

export function PersonalTicketHeader({ ticket, image }: { ticket: GatheringTicket; image: string }) {
  const [dinnerTitle, activityTitle] = ticket.title.split(" & ");
  return (
    <header className="-mx-5 text-center">
      <div className="private-ticket-hero">
        <div className="private-ticket-photo">
          <img src={image} alt="저녁 식탁에 차려진 음식" />
        </div>
        <h1 className="font-ticket-display relative text-balance break-keep px-5 text-[clamp(23px,6.6vw,29px)] font-semibold leading-[1.15] tracking-[-0.035em] text-white [text-shadow:0_1px_7px_rgb(0_0_0/0.75)]">
          {dinnerTitle}
          {activityTitle && <span className="block">&amp; {activityTitle}</span>}
        </h1>
      </div>
      <p className="font-ticket-latin mt-1 text-[13px] font-medium text-[#24211d]/58">
        {formatTicketDateLabel(ticket.date)} · {formatTicketTimeLabel(ticket.time)} · 서울 {ticket.area}
      </p>
    </header>
  );
}
