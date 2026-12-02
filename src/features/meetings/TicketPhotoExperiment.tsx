"use client";

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { ticketCoverImageUrl } from "@/lib/ticketImages";
import { ticketPhotoEventId, ticketPhotoVariant, type TicketPhotoEvent, type TicketPhotoSurface } from "@/lib/ticketPhotoExperiment";
import type { GatheringTicket } from "@/types/ticket";

type View = { event_id: string; step: TicketPhotoSurface };
type Experiment = {
  events: TicketPhotoEvent[];
  hideFoodPhotos: boolean;
  record?: (view: View) => void;
};
const Context = createContext<Experiment>({ events: [], hideFoodPhotos: false });

function viewRecorder(member: string) {
  const sent = new Set<string>();
  const pending = new Map<string, View>();
  let timer: ReturnType<typeof setTimeout> | undefined;
  let sending = false;
  let failures = 0;

  function schedule(delay: number) {
    if (!timer && !sending) timer = setTimeout(flush, delay);
  }
  async function flush() {
    timer = undefined;
    if (sending || !pending.size) return;
    const batch = Array.from(pending.entries()).slice(0, 32);
    sending = true;
    try {
      const response = await fetch("/api/meetings/ticket-photo-views", {
        method: "POST", headers: { "Content-Type": "application/json" }, keepalive: true,
        body: JSON.stringify({ member, views: batch.map(([, view]) => view) }),
      });
      if (!response.ok) throw new Error(String(response.status));
      for (const [key] of batch) { sent.add(key); pending.delete(key); }
      failures = 0;
    } catch {
      failures++;
    } finally {
      sending = false;
      if (pending.size && failures < 3) schedule(failures ? failures * 1000 : 0);
    }
  }
  return {
    record(view: View) {
      const key = view.event_id + "/" + view.step;
      if (sent.has(key)) return;
      pending.set(key, view);
      schedule(0);
    },
    flush,
  };
}

export function TicketPhotoExperiment({ member, events, track, children }: {
  member: string; events: TicketPhotoEvent[]; track: boolean; children: ReactNode;
}) {
  const recorder = useMemo(() => viewRecorder(member), [member]);
  useEffect(() => {
    const flush = () => { if (document.hidden) void recorder.flush(); };
    document.addEventListener("visibilitychange", flush);
    return () => document.removeEventListener("visibilitychange", flush);
  }, [recorder]);
  const value = useMemo(() => ({
    events, hideFoodPhotos: ticketPhotoVariant(member) === "text",
    record: track ? recorder.record : undefined,
  }), [events, member, track, recorder]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useTicketPhoto(ticket: GatheringTicket | null, surface?: TicketPhotoSurface) {
  const { events, hideFoodPhotos, record } = useContext(Context);
  const eventId = ticketPhotoEventId(ticket, events);
  const hidden = Boolean(eventId && hideFoodPhotos);
  const [node, ref] = useState<HTMLElement | null>(null);

  useEffect(() => {
    if (!node || !eventId || !surface || !record) return;
    let inView = false;
    function measure() {
      if (inView && !document.hidden && !node!.closest('[aria-hidden="true"], [inert]')) {
        record!({ event_id: eventId!, step: surface! });
      }
    }
    const observer = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting && entry.intersectionRatio >= 0.45;
      measure();
    }, { threshold: [0, 0.45] });
    observer.observe(node);
    const tabs = new MutationObserver(measure);
    for (let parent: HTMLElement | null = node; parent; parent = parent.parentElement) {
      if (parent.hasAttribute("aria-hidden") || parent.hasAttribute("inert")) {
        tabs.observe(parent, { attributes: true, attributeFilter: ["aria-hidden", "inert"] });
      }
    }
    document.addEventListener("visibilitychange", measure);
    return () => {
      observer.disconnect();
      tabs.disconnect();
      document.removeEventListener("visibilitychange", measure);
    };
  }, [node, eventId, surface, record]);

  return { imageUrl: ticket && !hidden ? ticketCoverImageUrl(ticket) : undefined, hidden, ref };
}
