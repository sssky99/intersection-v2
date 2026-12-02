"use client";

import {
  type ReactNode,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { uniqueTicketImageUrls } from "@/lib/ticketImages";
import { meetingInvitationDisplayTitle } from "@/lib/ticketTitle";

type IntersectionTicketCardProps = {
  backgroundClassName?: string;
  title: ReactNode;
  imageUrl?: string | null;
  imageUrls?: ReadonlyArray<string | null | undefined> | null;
  date?: string | null;
  time?: string | null;
  location?: string | null;
  tags?: string[] | null;
  badgeLabel?: string | null;
  badgeClassName?: string;
  remainingSeatCount?: number | null;
  className?: string;
  contentVisible?: boolean;
  imageVisible?: boolean;
  overlayVisible?: boolean;
  priority?: boolean;
  appearance?: "photo" | "minimal";
  minimalTone?: "stone" | "blind-date";
};

function cn(...values: Array<string | false | null | undefined>) {
  return values.filter(Boolean).join(" ");
}

const backgroundRotationMs = 3000;
const backgroundTransitionMs = 720;
const imageKeySeparator = "\u0000";

function weekdayLabel(date: Date) {
  return ["일", "월", "화", "수", "목", "금", "토"][date.getDay()];
}

export function formatTicketDateLabel(value?: string | null) {
  if (!value) return "";
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const date = match
    ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
    : new Date(value);

  if (!Number.isFinite(date.getTime())) return value;

  return `${String(date.getMonth() + 1).padStart(2, "0")}.${String(
    date.getDate(),
  ).padStart(2, "0")} (${weekdayLabel(date)})`;
}

export function formatTicketTimeLabel(value?: string | null) {
  const raw = value?.trim();
  if (!raw) return "";
  if (/^(오전|오후)\s*/.test(raw)) return raw;

  const match = raw.match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);
  if (!match) return raw;

  const hour = Number(match[1]);
  if (!Number.isFinite(hour) || hour < 0 || hour > 23) return raw;

  const period = hour < 12 ? "오전" : "오후";
  const displayHour = hour % 12 || 12;
  return `${period} ${displayHour}:${match[2]}`;
}

function normalizeTags(tags?: string[] | null) {
  return (tags ?? [])
    .flatMap((tag) =>
      tag
        .trim()
        .split("#")
        .map((item) => item.trim()),
    )
    .filter(Boolean)
    .slice(0, 3);
}

function inlineLocation(value?: string | null) {
  return (
    value
      ?.replace(/\s*\n\s*/g, " ")
      .replace(/^(서울)(?:\s+\1)+(?=\s|$)/, "$1")
      .trim() ?? ""
  );
}

function usePrefersReducedMotion() {
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);

  useEffect(() => {
    const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const updatePreference = () =>
      setPrefersReducedMotion(mediaQuery.matches);

    updatePreference();
    mediaQuery.addEventListener("change", updatePreference);
    return () => {
      mediaQuery.removeEventListener("change", updatePreference);
    };
  }, []);

  return prefersReducedMotion;
}

export function RotatingTicketBackground({
  imageUrls,
  visible = true,
  priority = false,
  className,
}: {
  imageUrls: ReadonlyArray<string | null | undefined>;
  visible?: boolean;
  priority?: boolean;
  className?: string;
}) {
  const normalizedImageUrls = uniqueTicketImageUrls(imageUrls);
  const imageKey = normalizedImageUrls.join(imageKeySeparator);
  const stableImageUrls = useMemo(
    () => (imageKey ? imageKey.split(imageKeySeparator) : []),
    [imageKey],
  );
  const [activeIndex, setActiveIndex] = useState(0);
  const [incomingImage, setIncomingImage] = useState<{
    index: number;
    key: number;
  } | null>(null);
  const activeIndexRef = useRef(0);
  const transitionKeyRef = useRef(0);
  const transitionActiveRef = useRef(false);
  const prefersReducedMotion = usePrefersReducedMotion();

  useEffect(() => {
    activeIndexRef.current = 0;
    transitionKeyRef.current = 0;
    transitionActiveRef.current = false;
    setActiveIndex(0);
    setIncomingImage(null);
  }, [imageKey]);

  useEffect(() => {
    if (!visible || prefersReducedMotion || stableImageUrls.length < 2) return;

    let timeoutId: number | undefined;
    const rotate = () => {
      if (transitionActiveRef.current) return;

      const nextIndex =
        (activeIndexRef.current + 1) % stableImageUrls.length;
      transitionKeyRef.current += 1;
      transitionActiveRef.current = true;
      setIncomingImage({
        index: nextIndex,
        key: transitionKeyRef.current,
      });

      timeoutId = window.setTimeout(() => {
        activeIndexRef.current = nextIndex;
        transitionActiveRef.current = false;
        setActiveIndex(nextIndex);
        setIncomingImage(null);
      }, backgroundTransitionMs);
    };

    const intervalId = window.setInterval(rotate, backgroundRotationMs);
    return () => {
      window.clearInterval(intervalId);
      if (timeoutId) window.clearTimeout(timeoutId);
      transitionActiveRef.current = false;
    };
  }, [imageKey, prefersReducedMotion, stableImageUrls.length, visible]);

  if (stableImageUrls.length === 0) return null;

  const activeImageUrl =
    stableImageUrls[Math.min(activeIndex, stableImageUrls.length - 1)];
  const incomingImageUrl =
    incomingImage == null ? null : stableImageUrls[incomingImage.index];

  return (
    <div
      aria-hidden
      className={cn(
        "absolute inset-0 transition-opacity duration-[350ms]",
        visible ? "opacity-100" : "opacity-0",
        className,
      )}
    >
      <img
        src={activeImageUrl}
        alt=""
        draggable={false}
        loading={priority ? "eager" : "lazy"}
        fetchPriority={priority ? "high" : "auto"}
        decoding="async"
        className="absolute inset-0 h-full w-full object-cover"
      />
      {incomingImage && incomingImageUrl && (
        <img
          key={incomingImage.key}
          src={incomingImageUrl}
          alt=""
          draggable={false}
          loading="lazy"
          decoding="async"
          className="ticket-clock-wipe absolute inset-0 h-full w-full object-cover"
        />
      )}
    </div>
  );
}

export function IntersectionTicketCard({
  backgroundClassName,
  title,
  imageUrl,
  imageUrls,
  date,
  time,
  location,
  tags,
  badgeLabel,
  badgeClassName,
  remainingSeatCount,
  className,
  contentVisible = true,
  imageVisible = true,
  overlayVisible = true,
  priority = false,
  appearance = "photo",
  minimalTone = "stone",
}: IntersectionTicketCardProps) {
  const dateLabel = formatTicketDateLabel(date);
  const timeLabel = formatTicketTimeLabel(time);
  const tagItems = normalizeTags(tags);
  const backgroundImageUrls = uniqueTicketImageUrls([
    imageUrl,
    ...(imageUrls ?? []),
  ]);
  const hasImage = backgroundImageUrls.length > 0;
  const imageSurfaceVisible = hasImage ? imageVisible : true;
  const dateTimeLabel = [dateLabel, timeLabel].filter(Boolean).join(" ");
  const locationLabel = inlineLocation(location);
  const metaLabel = [dateTimeLabel, locationLabel].filter(Boolean).join(" · ");

  if (appearance === "minimal") {
    return (
      <article
        data-testid="intersection-ticket-card"
        className={cn(
          "relative aspect-[1/1.62] w-full overflow-hidden rounded-[28px] border text-[#24211d] shadow-[0_14px_30px_rgba(66,57,44,0.11),0_4px_12px_rgba(66,57,44,0.06),inset_0_1px_0_rgba(255,255,255,0.9)]",
          minimalTone === "blind-date"
            ? "border-[#d0cbbc]/75 bg-[radial-gradient(ellipse_at_50%_36%,#fffdf9_0%,#f5f1e9_42%,#ddd8cf_100%)]"
            : "border-[#d0cbbc]/65 bg-[radial-gradient(ellipse_at_50%_42%,#fffdf9_0%,rgba(255,253,249,0.48)_35%,rgba(247,244,238,0)_70%),linear-gradient(180deg,#faf8f3_0%,#f7f4ee_52%,#f2eee6_100%)]",
          className,
        )}
      >
        <div className="absolute inset-x-7 top-1/2 flex -translate-y-1/2 flex-col items-center text-center">
          <h3 className="font-ticket-latin whitespace-pre-line break-keep text-[clamp(23px,6.5vw,31px)] font-medium leading-[1.12] tracking-[-0.025em] text-[#24211d] [overflow-wrap:anywhere]">
            {typeof title === "string" ? meetingInvitationDisplayTitle(title) : title}
          </h3>
          {metaLabel && (
            <p className="font-ticket-latin mt-5 text-[13px] font-medium leading-5 text-[#24211d]/75">
              {metaLabel}
            </p>
          )}
        </div>
        {badgeLabel && (
          <p className="absolute inset-x-6 bottom-7 text-center text-[12px] font-semibold text-[#24211d]/75">
            {badgeLabel}
          </p>
        )}
      </article>
    );
  }

  return (
    <article
      data-testid="intersection-ticket-card"
      className={cn(
        "relative aspect-[1/1.62] w-full overflow-hidden rounded-[28px] bg-white text-white shadow-[0_18px_45px_rgba(0,0,0,0.16)]",
        className,
      )}
    >
      {hasImage ? (
        <RotatingTicketBackground
          imageUrls={backgroundImageUrls}
          visible={imageVisible}
          className={backgroundClassName}
          priority={priority}
        />
      ) : (
        <div className="absolute inset-0 bg-black" />
      )}

      {overlayVisible && (
        <>
          <div
            className={cn(
              "absolute inset-0 bg-black/40 transition-opacity duration-[350ms]",
              imageSurfaceVisible ? "opacity-100" : "opacity-0",
            )}
          />
          <div
            className={cn(
              "absolute inset-0 bg-gradient-to-b from-black/22 via-black/42 to-black/95 transition-opacity duration-[350ms]",
              imageSurfaceVisible ? "opacity-100" : "opacity-0",
            )}
          />
          <div
            className={cn(
              "absolute inset-x-0 bottom-0 h-[58%] bg-gradient-to-t from-black/95 via-black/72 to-transparent transition-opacity duration-[350ms]",
              imageSurfaceVisible ? "opacity-100" : "opacity-0",
            )}
          />
        </>
      )}

      <div
        className={cn(
          "absolute inset-0 transition-[opacity,transform] duration-[460ms] ease-out",
          contentVisible
            ? "translate-y-0 opacity-100"
            : "translate-y-4 opacity-0",
        )}
      >
        {badgeLabel && (
          <span
            className={cn(
              "absolute left-4 top-4 inline-flex items-center rounded-full border px-3 py-1.5 text-[11px] font-black shadow-[0_10px_22px_rgba(0,0,0,0.2)] backdrop-blur",
              badgeClassName ??
                "border-white/25 bg-white/20 text-white shadow-[0_10px_22px_rgba(0,0,0,0.2)]",
            )}
          >
            {badgeLabel}
          </span>
        )}
        <div className="absolute inset-x-5 bottom-7 text-left">
          <h3 className="whitespace-pre-line break-keep text-[clamp(23px,6.5vw,32px)] font-extrabold leading-[1.14] tracking-[-0.025em] text-white [overflow-wrap:anywhere] [text-shadow:0_2px_18px_rgba(0,0,0,0.72)]">
            {typeof title === "string" ? meetingInvitationDisplayTitle(title) : title}
          </h3>
          {metaLabel && (
            <p className="mt-3 text-[13px] font-extrabold leading-5 text-white [text-shadow:0_2px_12px_rgba(0,0,0,0.68)]">
              {metaLabel}
            </p>
          )}
          {tagItems.length > 0 && (
            <div className="scrollbar-none mt-3 flex flex-nowrap gap-1.5 overflow-x-auto overflow-y-hidden pb-0.5">
              {tagItems.map((tag) => (
                <span
                  key={tag}
                  className="shrink-0 whitespace-nowrap rounded-full border border-white/[0.22] bg-white/[0.14] px-3 py-1.5 text-[11px] font-extrabold leading-none text-white backdrop-blur-[2px]"
                >
                  {tag}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
    </article>
  );
}
