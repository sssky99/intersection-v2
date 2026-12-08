"use client";

import { motion } from "framer-motion";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import {
  profileArchetypeBackgrounds,
  profileArchetypes,
  profileArchetypeIds,
  type ProfileArchetypeId,
} from "@/data/profileArchetypes";

function useTypedText(
  text: string,
  startDelay: number,
  interval: number,
  enabled = true,
) {
  const [visibleText, setVisibleText] = useState("");

  useEffect(() => {
    setVisibleText("");
    if (!enabled) return;

    let index = 0;
    let typingTimer: number | null = null;
    const startTimer = window.setTimeout(() => {
      typingTimer = window.setInterval(() => {
        index += 1;
        setVisibleText(text.slice(0, index));
        if (index >= text.length && typingTimer !== null) {
          window.clearInterval(typingTimer);
        }
      }, interval);
    }, startDelay);

    return () => {
      window.clearTimeout(startTimer);
      if (typingTimer !== null) window.clearInterval(typingTimer);
    };
  }, [enabled, interval, startDelay, text]);

  return visibleText;
}

type ResultProps = {
  archetypeId: ProfileArchetypeId;
  continueLabel?: string;
  onReveal?: () => void;
  onContinue?: () => void;
};

export function ProfileArchetypeResult({ cycle = false, ...props }: ResultProps & { cycle?: boolean }) {
  const [index, setIndex] = useState(0);
  useEffect(() => {
    if (!cycle || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setIndex(profileArchetypeIds.length);
      return;
    }
    let step = 0;
    const timer = window.setInterval(() => {
      setIndex(++step);
      if (step >= profileArchetypeIds.length) window.clearInterval(timer);
    }, 110);
    return () => window.clearInterval(timer);
  }, [cycle]);

  if (cycle && index < profileArchetypeIds.length) {
    return <section className="grid min-h-dvh place-items-center bg-black text-white" aria-label="나의 유형을 확인하고 있어요">
      <span aria-hidden="true" className="font-serif text-4xl italic">{profileArchetypes[profileArchetypeIds[index]].koreanName}</span>
    </section>;
  }
  return <RevealedResult {...props} />;
}

function RevealedResult({
  archetypeId,
  onContinue,
  onReveal,
  continueLabel = "tap to continue...",
}: ResultProps) {
  const result = profileArchetypes[archetypeId];
  const heading = useTypedText("YOU ARE ...", 240, 92);
  const englishName = useTypedText(result.englishName.toUpperCase(), 1650, 105);
  const koreanName = useTypedText(result.koreanName, 2550, 130);
  const resultComplete = koreanName.length === result.koreanName.length;
  const continueText = useTypedText(continueLabel, 360, 72, resultComplete);
  const reported = useRef(false);
  useEffect(() => {
    if (resultComplete && !reported.current) {
      reported.current = true;
      onReveal?.();
    }
  }, [resultComplete, onReveal]);
  const canContinue = Boolean(onContinue) && resultComplete;

  const continueResult = () => {
    if (!canContinue) return;
    onContinue?.();
  };

  return (
    <section
      className={`relative flex min-h-dvh flex-col overflow-hidden bg-black text-white outline-none md:min-h-[calc(100dvh-32px)] ${canContinue && !onReveal ? "cursor-pointer" : "cursor-default"}`}
    >
      {onContinue && !onReveal && (
        <button
          type="button"
          aria-label={continueLabel}
          disabled={!canContinue}
          onClick={continueResult}
          className="absolute inset-0 z-20 touch-manipulation border-0 bg-transparent p-0 disabled:cursor-default"
        />
      )}

      <motion.div
        key={archetypeId}
        initial={{ opacity: 0, scale: 1.04 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ delay: 1.05, duration: 1.15, ease: "easeOut" }}
        className="absolute inset-0"
      >
        <Image
          src={profileArchetypeBackgrounds[archetypeId]}
          alt=""
          fill
          priority
          sizes="(max-width: 430px) 100vw, 430px"
          className="object-cover"
        />
      </motion.div>

      <div className="absolute inset-0 bg-black/25" />
      <div className="absolute inset-0 bg-gradient-to-b from-black/65 via-black/10 to-black/80" />

      <div className="relative z-10 flex flex-1 flex-col px-7 pb-[calc(26px+env(safe-area-inset-bottom))] pt-[calc(26px+env(safe-area-inset-top))] text-center">
        <div className="flex flex-1 flex-col items-center justify-center pb-8">
          <p className="min-h-9 font-serif text-[25px] italic leading-[1.2] tracking-[-0.025em] text-white drop-shadow-[0_3px_16px_rgba(0,0,0,0.45)]">
            {heading}
            {heading.length < "YOU ARE ...".length && (
              <span className="ml-1 animate-pulse">|</span>
            )}
          </p>
          <p className="mt-7 min-h-[58px] font-serif text-[42px] italic leading-[1.08] tracking-[-0.045em] text-white drop-shadow-[0_3px_18px_rgba(0,0,0,0.45)]">
            {englishName}
            {englishName.length > 0 &&
              englishName.length < result.englishName.length && (
                <span className="ml-1 animate-pulse not-italic">|</span>
              )}
          </p>
          <p className="mt-3 min-h-9 text-[25px] font-black tracking-[-0.055em] text-white drop-shadow-[0_3px_16px_rgba(0,0,0,0.45)]">
            {koreanName}
            {koreanName.length > 0 && !resultComplete && (
              <span className="ml-1 animate-pulse">|</span>
            )}
          </p>
        </div>

        <p className="min-h-6 font-serif text-[15px] italic tracking-[0.035em] text-white/82 drop-shadow-[0_2px_12px_rgba(0,0,0,0.5)]">
          {onReveal ? <button type="button" disabled={!canContinue} aria-label={continueLabel} onClick={continueResult} className="min-h-11 rounded-full border border-white/40 px-6 font-sans text-sm not-italic">{continueText || continueLabel}</button> : continueText}
          {!onReveal && continueText.length > 0 &&
            continueText.length < continueLabel.length && (
              <span className="ml-1 animate-pulse not-italic">|</span>
            )}
        </p>
      </div>
    </section>
  );
}
