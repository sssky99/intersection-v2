"use client";

import { motion, useReducedMotion } from "framer-motion";
import { archetypeLetters } from "@/data/archetypeLetters";
import { ArchetypeShade } from "./ArchetypeShade";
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

function IntroHeading({ text }: { text: string }) {
  return (
    <p className="pointer-events-none relative z-30 min-h-9 text-center leading-[1.2] tracking-[-0.025em] font-serif text-[25px] italic text-white drop-shadow-[0_2px_8px_rgba(0,0,0,0.8)]">
      {text}
    </p>
  );
}

// Milliseconds per painting in each lap after the original opening lap.
const fastLapDurations = [135, 118, 102.23] as const;

export function ProfileArchetypeResult({ cycle = false, ...props }: ResultProps & { cycle?: boolean }) {
  const [index, setIndex] = useState(-1);
  const reduceMotion = useReducedMotion();
  const candidates = profileArchetypeIds.filter(id => id !== props.archetypeId);
  const lapSize = candidates.length;
  const frameCount = lapSize * (1 + fastLapDurations.length);
  const fading = index === frameCount;
  const introText = useTypedText("YOU ARE ...", 50, 60, cycle && !reduceMotion);
  useEffect(() => {
    if (!cycle || reduceMotion || index > frameCount) return;
    let duration = 1000;
    if (fading) duration = 330;
    else if (index >= 0) {
      const lap = Math.floor(index / lapSize);
      if (lap === 0) {
        // Preserve the first nine timings from the original three-lap sequence.
        const remaining = 1 - index / (lapSize * 3 - 1);
        duration = 105 + 495 * remaining ** 2;
      } else {
        duration = fastLapDurations[lap - 1];
      }
    }
    const timer = window.setTimeout(() => setIndex(index + 1), duration);
    return () => window.clearTimeout(timer);
  }, [cycle, reduceMotion, index, lapSize, frameCount, fading]);

  if (cycle && !reduceMotion && index <= frameCount) {
    const activeIndex = Math.min(index, frameCount - 1) % candidates.length;
    const current = index >= 0 ? profileArchetypes[candidates[activeIndex]] : null;
    return (
      <section aria-label="나의 유형을 확인하고 있어요" className="relative flex min-h-dvh flex-col overflow-hidden bg-black text-white md:min-h-[calc(100dvh-32px)]">
        {candidates.map((id, step) => (
          <Image key={id} src={profileArchetypeBackgrounds[id]} alt="" fill loading="eager"
            sizes="(max-width: 430px) 100vw, 430px"
            className={step === activeIndex ? "object-cover opacity-100" : "object-cover opacity-0"} />
        ))}
        <div className="absolute inset-0 bg-black/45" />
        <div aria-hidden="true" className="relative flex flex-1 flex-col px-7 pb-[calc(26px+env(safe-area-inset-bottom))] pt-[calc(26px+env(safe-area-inset-top))] text-center">
          <div className="flex flex-1 flex-col items-center justify-center pb-8">
            <IntroHeading text={introText} />
            <div className="mt-7 min-h-[58px] font-serif text-[42px] italic leading-[1.08] tracking-[-0.045em]">{current?.englishName.toUpperCase()}</div>
            <div className="mt-3 min-h-9 text-[25px] font-black tracking-[-0.055em]">{current?.koreanName}</div>
          </div>
          <div className="h-11" />
        </div>
        <motion.div aria-hidden="true" initial={false} animate={{ opacity: fading ? 1 : 0 }}
          transition={{ duration: 0.32 }} className="pointer-events-none absolute inset-0 bg-black" />
      </section>
    );
  }
  return <RevealedResult {...props} showLetter={cycle} />;
}

function ResultLetter({ archetypeId, onContinue }: ResultProps) {
  const { letter, subtitle } = archetypeLetters[archetypeId];
  const reduceMotion = useReducedMotion();
  const typed = useTypedText(letter, 250, 28, !reduceMotion);
  const complete = reduceMotion || typed.length === letter.length;
  return (
    <section className="relative z-10 flex flex-1 flex-col justify-center px-7 py-10 text-white sm:px-8">
      <motion.article initial={reduceMotion ? false : { opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.8, ease: "easeOut" }}>
        <h1 className="mb-7 break-keep font-serif text-[26px] leading-snug">{subtitle}</h1>
        <div className="grid whitespace-pre-line break-keep text-[16px] leading-[1.85] tracking-[-0.02em]">
          <p aria-hidden="true" className="invisible col-start-1 row-start-1">{letter}</p>
          <p className="col-start-1 row-start-1"><span className="sr-only">{letter}</span>
            <span aria-hidden="true">{reduceMotion ? letter : typed}</span></p>
        </div>
      </motion.article>
      {onContinue && <button type="button" disabled={!complete} onClick={onContinue}
        className="mt-10 min-h-11 self-center rounded-full border border-white/40 px-6 text-sm transition-opacity disabled:opacity-0">나와 잘 맞는 사람 찾기</button>}
    </section>
  );
}

function RevealedResult({
  archetypeId,
  onContinue,
  onReveal,
  showLetter,
  continueLabel = "tap to continue...",
}: ResultProps & { showLetter: boolean }) {
  const [letterOpen, setLetterOpen] = useState(false);
  const result = profileArchetypes[archetypeId];
  const heading = useTypedText("YOU ARE ...", 240, 92, !showLetter);
  const englishName = useTypedText(result.englishName.toUpperCase(), showLetter ? 120 : 1650, 105);
  const koreanName = useTypedText(result.koreanName, showLetter ? 850 : 2550, 130);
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
    if (showLetter) setLetterOpen(true);
    else onContinue?.();
  };

  return (
    <section
      className={`relative flex min-h-dvh flex-col overflow-hidden bg-black text-white outline-none md:min-h-[calc(100dvh-32px)] ${canContinue && !onReveal ? "cursor-pointer" : "cursor-default"}`}
    >
      {onContinue && !onReveal && !letterOpen && (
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
        transition={{ delay: showLetter ? 0 : 1.05, duration: 1.15, ease: "easeOut" }}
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

      <ArchetypeShade dark={letterOpen} />

      {letterOpen ? <ResultLetter archetypeId={archetypeId} onContinue={onContinue} /> : (
      <div className="relative z-10 flex flex-1 flex-col px-7 pb-[calc(26px+env(safe-area-inset-bottom))] pt-[calc(26px+env(safe-area-inset-top))] text-center">
        <div className="flex flex-1 flex-col items-center justify-center pb-8">
          {showLetter ? <IntroHeading text="YOU ARE ..." /> : <p className="min-h-9 font-serif text-[25px] italic leading-[1.2] tracking-[-0.025em] text-white drop-shadow-[0_3px_16px_rgba(0,0,0,0.45)]">
            {heading}
            {heading.length < "YOU ARE ...".length && (
              <span className="ml-1 animate-pulse">|</span>
            )}
          </p>}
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
      )}
    </section>
  );
}
