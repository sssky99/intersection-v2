"use client";

import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, Camera, Check, ChevronLeft, ChevronRight } from "lucide-react";
import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import {
  FormEvent,
  PointerEvent as ReactPointerEvent,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { MbtiSelect } from "@/components/MbtiSelect";
import design from "./SignupQuestions.module.css";
import mbtiStyles from "./SignupMbti.module.css";
import { SearchableSignupChoices } from "./SearchableSignupChoices";
import {
  conversationResultImageSrc,
  conversationResultOverview,
  conversationResults,
  type ConversationResultCode,
} from "@/data/conversationResults";
import { isPreferenceQuestionSet, preferenceQuestions, preferenceProfileVersion } from "@/data/preferenceQuestions";
import { validQuestionAnswer } from "@/lib/questionAnswerValidation";
import {
  classifyProfileArchetype,
  type ProfileArchetypeId,
} from "@/data/profileArchetypes";
import { profileQuestions } from "@/data/profileQuestions";
import { ProfileArchetypeResult } from "@/features/onboarding/ProfileArchetypeResult";
import {
  analyticsSessionId,
  identifyAnalyticsUser,
  trackEvent,
  trackLoginSuccessFromUrl,
} from "@/lib/analytics";
import {
  initialResumeQuestionIndex,
  shouldResumeAtPhotoStep,
} from "@/lib/onboardingResume";
import { createClient } from "@/lib/supabase/client";
import { validateProfilePhoto } from "@/lib/profilePhotoValidation";
import { uploadProfilePhoto } from "@/lib/profilePhoto";
import { fetchJsonWithTimeout } from "@/lib/fetchJsonWithTimeout";
import type {
  ProfileQuestion,
  QuestionAnswer,
  QuestionOption,
  StoredAnswerRow,
} from "@/types/question";
import type { Gender } from "@/types/user";
import { countryAnswerText } from "@/lib/signupQuestionValues";

type AnswerMap = Record<number, QuestionAnswer>;
type QuestionFlowMode = "guest" | "onboarding" | "preview" | "regeneration";

function conversationResultCode(answers: AnswerMap): ConversationResultCode {
  const axes = [
    { ids: [1, 2, 3, 4], left: "O", right: "I", tieBreaker: 2 },
    { ids: [5, 6, 7, 8], left: "L", right: "Q", tieBreaker: 5 },
    { ids: [9, 10, 11, 12], left: "H", right: "W", tieBreaker: 9 },
    { ids: [13, 14, 15, 16], left: "C", right: "E", tieBreaker: 13 },
  ] as const;

  if (axes.some(({ ids }) => ids.some((id) => !answers[id]))) return "OQHC";

  return axes
    .map(({ ids, left, right, tieBreaker }) => {
      const leftCount = ids.filter((id) => answers[id]?.value === left).length;
      const rightCount = ids.length - leftCount;
      if (leftCount === rightCount) {
        return answers[tieBreaker]?.value === left ? left : right;
      }
      return leftCount > rightCount ? left : right;
    })
    .join("") as ConversationResultCode;
}

function resultExplanation(body: string) {
  return (
    body.match(/## 결과 해설\s*([\s\S]*?)(?=\n## |$)/)?.[1]?.trim() ??
    body
  );
}

function FixedResultExplanation({ body }: { body: string }) {
  return (
    <div className="space-y-3">
      {body.split(/\n\s*\n/).map((block, index) => {
        const text = block.trim();
        if (!text) return null;
        if (text.startsWith("## ")) {
          return (
            <h2
              key={`${index}-${text}`}
              className="pb-1 pt-5 text-[19px] font-black tracking-[-0.04em] text-black/82 first:pt-0"
            >
              {text.slice(3)}
            </h2>
          );
        }
        if (text.startsWith("> ")) {
          return (
            <div
              key={`${index}-${text}`}
              className="rounded-[20px] border border-black/[0.07] bg-[#f7f7f5] px-4 py-4 text-[14px] font-semibold leading-6 tracking-[-0.02em] text-black/62"
            >
              {text.split("\n").map((line) => (
                <p key={line}>{line.replace(/^>\s?/, "")}</p>
              ))}
            </div>
          );
        }
        return (
          <p
            key={`${index}-${text}`}
            className="break-keep text-[14px] font-medium leading-6 tracking-[-0.02em] text-black/58"
          >
            {text}
          </p>
        );
      })}
    </div>
  );
}

const AGE_RANGE_DEFAULT_YEARS = 4;
const AGE_RANGE_MIN_YEARS = 4;
const AGE_RANGE_MAX_YEARS = 10;
const AGE_RANGE_TRACK_MAX = AGE_RANGE_MAX_YEARS * 2;
const PRIVATE_TEXT_ANSWER = "밝히고 싶지 않아요.";
const NAME_PROMPT = "당신의 이름을 알려주세요.";
const GENDER_PROMPT = "성별을 알려주세요.";
const BIRTH_YEAR_MIN = 1980;
const BIRTH_YEAR_MAX = new Date().getFullYear() - 19;
const WHEEL_ITEM_HEIGHT = 48;

type AgeRangeYears = {
  down: number;
  up: number;
};

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function isAgeRangeQuestion(question: ProfileQuestion) {
  return Boolean(
    question.options?.some((option) => {
      const value = typeof option === "string" ? option : option.value;
      return value.startsWith("age_range");
    }),
  );
}

function ageRangeAnswerValue({ down, up }: AgeRangeYears) {
  return `age_range_down_${down}_up_${up}`;
}

function ageRangeYearsFromAnswer(value: QuestionAnswer["value"] | undefined) {
  if (typeof value !== "string") {
    return {
      down: AGE_RANGE_DEFAULT_YEARS,
      up: AGE_RANGE_DEFAULT_YEARS,
    };
  }

  const splitMatch = /^age_range_down_(\d+)_up_(\d+)$/.exec(value);
  if (splitMatch) {
    return {
      down: clamp(
        Number(splitMatch[1]),
        AGE_RANGE_MIN_YEARS,
        AGE_RANGE_MAX_YEARS,
      ),
      up: clamp(
        Number(splitMatch[2]),
        AGE_RANGE_MIN_YEARS,
        AGE_RANGE_MAX_YEARS,
      ),
    };
  }

  const match = /^age_range_(\d+)$/.exec(value);
  const years = match ? Number(match[1]) : AGE_RANGE_DEFAULT_YEARS;
  const legacyYears = Number.isFinite(years)
    ? clamp(years, AGE_RANGE_MIN_YEARS, AGE_RANGE_MAX_YEARS)
    : AGE_RANGE_DEFAULT_YEARS;

  return {
    down: legacyYears,
    up: legacyYears,
  };
}

function defaultAgeRangeAnswer(question: ProfileQuestion): QuestionAnswer {
  return {
    questionId: question.id,
    value: ageRangeAnswerValue({
      down: AGE_RANGE_DEFAULT_YEARS,
      up: AGE_RANGE_DEFAULT_YEARS,
    }),
  };
}

function cn(...values: Array<string | false | null | undefined>) {
  return values.filter(Boolean).join(" ");
}

function useTypedText(text: string, active: boolean, interval = 55) {
  const [value, setValue] = useState(active ? "" : text);

  useEffect(() => {
    if (!active) {
      setValue(text);
      return;
    }

    setValue("");
    let length = 0;
    const timer = window.setInterval(() => {
      length += 1;
      setValue(text.slice(0, length));
      if (length >= text.length) window.clearInterval(timer);
    }, interval);

    return () => window.clearInterval(timer);
  }, [active, interval, text]);

  return value;
}

function isBirthDateQuestion(question: ProfileQuestion) {
  return question.inputKind === "birthday" || (question.id === 17 && question.question === "생년월일을 입력해주세요.");
}

function isMbtiQuestion(question: ProfileQuestion) {
  return question.inputKind === "mbti" || (question.id === 31 && question.question === "MBTI를 알려주세요.");
}

function birthDateParts(value: unknown) {
  const match =
    typeof value === "string"
      ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
      : null;
  return match
    ? { year: match[1], month: match[2], day: match[3] }
    : { year: "1995", month: "01", day: "01" };
}

function validBirthDate(value: unknown) {
  if (typeof value !== "string") return false;
  const parts = birthDateParts(value);
  if (`${parts.year}-${parts.month}-${parts.day}` !== value) return false;
  const year = Number(parts.year);
  const month = Number(parts.month);
  const day = Number(parts.day);
  if (year < BIRTH_YEAR_MIN || year > BIRTH_YEAR_MAX) return false;
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

function WheelColumn({
  values,
  selected,
  suffix,
  onChange,
}: {
  values: string[];
  selected: string;
  suffix: string;
  onChange: (value: string) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const scrollTimerRef = useRef<number | null>(null);
  const dragRef = useRef({
    pointerId: -1,
    startY: 0,
    startScrollTop: 0,
    moved: false,
  });
  const [dragging, setDragging] = useState(false);

  const finishMouseDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (dragRef.current.pointerId !== event.pointerId) return;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    dragRef.current.pointerId = -1;
    setDragging(false);
  };

  useEffect(() => {
    const index = Math.max(0, values.indexOf(selected));
    containerRef.current?.scrollTo({
      top: index * WHEEL_ITEM_HEIGHT,
      behavior: "auto",
    });
  }, [selected, values]);

  useEffect(
    () => () => {
      if (scrollTimerRef.current) window.clearTimeout(scrollTimerRef.current);
    },
    [],
  );

  return (
    <div className="relative min-w-0 flex-1">
      <div className={cn(design.wheelSelection, "pointer-events-none absolute inset-x-1 top-1/2 h-12 -translate-y-1/2 rounded-[16px] border border-black/10 bg-white/60")} />
      <div
        ref={containerRef}
        onPointerDown={(event) => {
          if (event.pointerType !== "mouse" || event.button !== 0) return;
          dragRef.current = {
            pointerId: event.pointerId,
            startY: event.clientY,
            startScrollTop: event.currentTarget.scrollTop,
            moved: false,
          };
          event.currentTarget.setPointerCapture(event.pointerId);
          setDragging(true);
        }}
        onPointerMove={(event) => {
          if (dragRef.current.pointerId !== event.pointerId) return;
          const distance = event.clientY - dragRef.current.startY;
          if (Math.abs(distance) > 3) dragRef.current.moved = true;
          event.currentTarget.scrollTop =
            dragRef.current.startScrollTop - distance;
          event.preventDefault();
        }}
        onPointerUp={finishMouseDrag}
        onPointerCancel={finishMouseDrag}
        onClickCapture={(event) => {
          if (!dragRef.current.moved) return;
          event.preventDefault();
          event.stopPropagation();
          dragRef.current.moved = false;
        }}
        onDragStart={(event) => event.preventDefault()}
        onScroll={(event) => {
          if (scrollTimerRef.current) window.clearTimeout(scrollTimerRef.current);
          const scrollTop = event.currentTarget.scrollTop;
          scrollTimerRef.current = window.setTimeout(() => {
            const index = clamp(
              Math.round(scrollTop / WHEEL_ITEM_HEIGHT),
              0,
              values.length - 1,
            );
            onChange(values[index]);
          }, 90);
        }}
        className={`relative z-10 h-36 overflow-y-auto overscroll-contain select-none [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${
          dragging
            ? "cursor-grabbing snap-none"
            : "cursor-grab snap-y snap-mandatory"
        }`}
      >
        <div className="h-12" aria-hidden />
        {values.map((value) => (
          <button
            key={value}
            type="button"
            onClick={() =>
              containerRef.current?.scrollTo({
                top: values.indexOf(value) * WHEEL_ITEM_HEIGHT,
                behavior: "smooth",
              })
            }
            className={`flex h-12 w-full snap-center items-center justify-center text-[18px] tabular-nums transition ${
              value === selected
                ? "font-extrabold text-black"
                : "font-medium text-black/28"
            }`}
          >
            {Number(value)}{suffix}
          </button>
        ))}
        <div className="h-12" aria-hidden />
      </div>
    </div>
  );
}

function BirthDateWheel({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const parts = birthDateParts(value);
  const years = useMemo(
    () =>
      Array.from(
        { length: BIRTH_YEAR_MAX - BIRTH_YEAR_MIN + 1 },
        (_, index) => String(BIRTH_YEAR_MAX - index),
      ),
    [],
  );
  const months = useMemo(
    () => Array.from({ length: 12 }, (_, index) => String(index + 1).padStart(2, "0")),
    [],
  );
  const daysInMonth = new Date(
    Number(parts.year),
    Number(parts.month),
    0,
  ).getDate();
  const days = useMemo(
    () =>
      Array.from({ length: daysInMonth }, (_, index) =>
        String(index + 1).padStart(2, "0"),
      ),
    [daysInMonth],
  );

  const update = (part: "year" | "month" | "day", nextValue: string) => {
    const next = { ...parts, [part]: nextValue };
    const maximumDay = new Date(
      Number(next.year),
      Number(next.month),
      0,
    ).getDate();
    next.day = String(Math.min(Number(next.day), maximumDay)).padStart(2, "0");
    onChange(`${next.year}-${next.month}-${next.day}`);
  };

  return (
    <div className={cn(design.birthday, "relative mx-auto mt-10 flex w-full max-w-[350px] gap-2 rounded-[24px] border border-black/[0.07] bg-white/45 p-3 shadow-[0_18px_50px_rgba(18,18,18,0.045)]")}>
      <WheelColumn
        values={years}
        selected={parts.year}
        suffix="년"
        onChange={(year) => update("year", year)}
      />
      <WheelColumn
        values={months}
        selected={parts.month}
        suffix="월"
        onChange={(month) => update("month", month)}
      />
      <WheelColumn
        values={days}
        selected={parts.day}
        suffix="일"
        onChange={(day) => update("day", day)}
      />
    </div>
  );
}

function optionValue(option: string | QuestionOption) {
  return typeof option === "string" ? option : option.value;
}

function optionLabel(option: string | QuestionOption) {
  return typeof option === "string" ? option : option.label;
}

function optionMeta(question: ProfileQuestion, value: string) {
  return question.options
    ?.map((option) =>
      typeof option === "string" ? { value: option, label: option } : option,
    )
    .find((option) => option.value === value);
}

function optionValues(question: ProfileQuestion) {
  return new Set((question.options ?? []).map((option) => optionValue(option)));
}

function rowToAnswer(
  row: StoredAnswerRow,
  questions: ProfileQuestion[],
): QuestionAnswer {
  const question = questions.find(
    (item) => (item.order ?? item.id) === row.question_order,
  );
  const storedValue = question
    ? row.answer_values ??
      (question.type === "text"
        ? row.answer_text ?? row.answer_value ?? ""
        : row.answer_value ?? "")
    : "";
  const value =
    question && isAgeRangeQuestion(question) && typeof storedValue === "string"
      ? storedValue
      : question?.type === "single_choice"
      ? typeof storedValue === "string" &&
        optionValues(question).has(storedValue)
        ? storedValue
        : ""
      : question?.type === "multi_choice"
        ? (Array.isArray(storedValue) ? storedValue : [storedValue])
            .filter((item): item is string => typeof item === "string")
            .filter((item) => question.inputKind === "searchable_choices" || optionValues(question).has(item))
        : storedValue;

  return {
    questionId: question?.id ?? row.question_order,
    value: question?.id === 36 && typeof value === "string" ? countryAnswerText(value) : value,
    otherText: row.other_text ?? undefined,
  };
}

function isComplete(question: ProfileQuestion, answer?: QuestionAnswer) {
  if (question.inputKind === "name") return typeof answer?.value === "string" && answer.value.trim().length >= 2;
  if (question.inputKind === "email") return typeof answer?.value === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(answer.value.trim());
  if (question.inputKind === "searchable_choices") {
    const count = Array.isArray(answer?.value) ? answer.value.length : 0;
    return (count > 0 || !!question.optional) && count <= (question.maxSelections ?? Infinity);
  }
  if (question.optional) {
    return validQuestionAnswer(question, answer ? {
      question_order: question.order ?? question.id,
      ...toAnswerPayload(question, answer),
      other_text: answer.otherText ?? null,
    } : undefined);
  }
  if (!answer) return false;

  const value = answer.value;
  if (isBirthDateQuestion(question)) return validBirthDate(value);
  const hasValue = Array.isArray(value)
    ? value.length > 0
    : Boolean(String(value).trim());

  if (!hasValue) return false;

  if (question.type === "text") {
    return typeof value === "string" && value.trim().length > 0;
  }

  const needsOther = Array.isArray(value)
    ? value.some((item) => optionMeta(question, item)?.hasTextInput)
    : typeof value === "string" && Boolean(optionMeta(question, value)?.hasTextInput);

  return !needsOther || Boolean(answer.otherText?.trim());
}

function toAnswerPayload(question: ProfileQuestion, answer: QuestionAnswer) {
  if (Array.isArray(answer.value)) {
    return {
      answer_value: null,
      answer_values: answer.value,
      answer_text: null,
    };
  }

  if (question.type === "text") {
    return {
      answer_value: null,
      answer_values: null,
      answer_text: question.id === 36 ? countryAnswerText(String(answer.value)) : String(answer.value),
    };
  }

  return {
    answer_value: String(answer.value),
    answer_values: null,
    answer_text: null,
  };
}

function answersToStoredRows(
  answers: AnswerMap,
  questions: ProfileQuestion[],
): StoredAnswerRow[] {
  return questions.flatMap((question) => {
    const answer = answers[question.id];
    if (!answer || !isComplete(question, answer)) return [];
    return [
      {
        question_order: question.order ?? question.id,
        ...toAnswerPayload(question, answer),
        other_text: answer.otherText?.trim() || null,
      },
    ];
  });
}

function initialIndexFromSearch(value: string | null, questionCount: number) {
  const parsed = Number(value);
  if (!Number.isInteger(parsed)) return null;
  if (parsed < 1 || parsed > questionCount) return null;
  return parsed - 1;
}

const progressAnchors = [
  { completed: 0, percent: 0 },
  { completed: 4, percent: 35 },
  { completed: 8, percent: 60 },
  { completed: 12, percent: 78 },
  { completed: 16, percent: 90 },
  { completed: 20, percent: 100 },
] as const;

function perceivedProgress(completedQuestionCount: number, questionCount: number) {
  const completed =
    (clamp(completedQuestionCount, 0, questionCount) /
      Math.max(questionCount, 1)) *
    20;
  const nextAnchorIndex = progressAnchors.findIndex(
    (anchor) => anchor.completed >= completed,
  );
  if (nextAnchorIndex <= 0) return progressAnchors[0].percent;

  const previous = progressAnchors[nextAnchorIndex - 1];
  const next = progressAnchors[nextAnchorIndex];
  const segmentProgress =
    (completed - previous.completed) / (next.completed - previous.completed);

  return (
    previous.percent + segmentProgress * (next.percent - previous.percent)
  );
}

export function QuestionFlow({
  userId,
  initialName = "",
  initialGender = "",
  initialPhotoUrl = "",
  namePreview = false,
  initialRows,
  mode = "onboarding",
  questionSet = profileQuestions,
  hideProgressHeader = false,
  completionRequestMode,
  skipConversationResult = false,
  showProfileArchetypeResult = false,
  conversationQuestionCount = 16,
  initialQuestionIndex,
  initialPhotoStep = false,
  onPhotoChanged,
  onPreviewComplete,
  classifyPreviewAnswers = classifyProfileArchetype,
  onGuestDraftChange,
  onGuestComplete,
  onGuestIdentityChange,
  onGuestPhotoChange,
}: {
  userId?: string;
  initialName?: string;
  initialGender?: Gender;
  initialPhotoUrl?: string;
  namePreview?: boolean;
  initialRows: StoredAnswerRow[];
  mode?: QuestionFlowMode;
  questionSet?: ProfileQuestion[];
  hideProgressHeader?: boolean;
  completionRequestMode?:
    | "onboarding"
    | "regeneration"
    | "preferences-v2"
    | "preferences-v2-regeneration"
    | "preferences-v2-upgrade";
  skipConversationResult?: boolean;
  showProfileArchetypeResult?: boolean;
  conversationQuestionCount?: number;
  initialQuestionIndex?: number;
  initialPhotoStep?: boolean;
  onPhotoChanged?: (photoUrl: string) => void;
  onPreviewComplete?: () => void | Promise<void>;
  classifyPreviewAnswers?: (rows: StoredAnswerRow[]) => ProfileArchetypeId;
  onGuestDraftChange?: (rows: StoredAnswerRow[]) => void;
  onGuestComplete?: (rows: StoredAnswerRow[]) => void;
  onGuestIdentityChange?: (identity: { name?: string; gender?: Gender }) => void;
  onGuestPhotoChange?: (file: File) => Promise<void>;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const isPreview = mode === "preview";
  const isGuest = mode === "guest";
  const isRegeneration = mode === "regeneration";
  const deferIdentity = !namePreview && questionSet === preferenceQuestions;
  const shouldCollectName =
    namePreview || (mode === "onboarding" && !initialName.trim());
  const shouldCollectGender =
    namePreview || (mode === "onboarding" && !initialGender);
  const questions = questionSet;
  const initialAnswers = useMemo(
    () =>
      Object.fromEntries(
        initialRows
          .filter((row) =>
            questions.some(
              (question) =>
                (question.order ?? question.id) === row.question_order,
            ),
          )
          .map((row) => {
            const answer = rowToAnswer(row, questions);
            return [answer.questionId, answer];
          }),
      ) as AnswerMap,
    [initialRows, questions],
  );
  const firstIncomplete = questions.findIndex(
    (question) => !isComplete(question, initialAnswers[question.id]),
  );
  const requestedStartIndex = initialIndexFromSearch(
    searchParams.get("start"),
    questions.length,
  );
  const requestedResultCode = searchParams.get("result")?.toUpperCase();
  const previewResultCode =
    isPreview &&
    requestedResultCode &&
    requestedResultCode in conversationResults
      ? (requestedResultCode as ConversationResultCode)
      : null;
  const previewResultAnswers = previewResultCode
    ? (Object.fromEntries(
        Array.from({ length: 16 }, (_, index) => {
          const questionId = index + 1;
          const axisIndex = Math.floor(index / 4);
          return [
            questionId,
            { questionId, value: previewResultCode[axisIndex] },
          ];
        }),
      ) as AnswerMap)
    : null;
  const resumeAtIdentityStep = deferIdentity && mode === "onboarding" && firstIncomplete === -1 && (shouldCollectName || shouldCollectGender);
  const resumeAtPhotoStep = shouldResumeAtPhotoStep({
    mode,
    initialPhotoStep: initialPhotoStep || (isGuest && firstIncomplete === -1),
    explicitQuestionIndex: initialQuestionIndex,
    firstIncompleteIndex: firstIncomplete,
    identityPending: resumeAtIdentityStep,
  });
  const [questionIndex, setQuestionIndex] = useState(() =>
    isPreview && initialQuestionIndex === undefined
      ? 0
      : initialResumeQuestionIndex({
          explicitQuestionIndex: initialQuestionIndex,
          requestedStartIndex,
          firstIncompleteIndex: firstIncomplete,
          questionCount: questions.length,
          storedAnswerCount: Object.keys(initialAnswers).length,
        }),
  );
  const [answers, setAnswers] = useState<AnswerMap>(initialAnswers);
  const [collectingName, setCollectingName] = useState((!deferIdentity || resumeAtIdentityStep) && shouldCollectName);
  const [name, setName] = useState(namePreview ? "" : initialName);
  const [collectingGender, setCollectingGender] =
    useState((!deferIdentity || resumeAtIdentityStep) && shouldCollectGender);
  const [collectingPhoto, setCollectingPhoto] = useState(resumeAtPhotoStep);
  const [photoUrl, setPhotoUrl] = useState(initialPhotoUrl);
  const [photoUploading, setPhotoUploading] = useState(false);
  useEffect(() => {
    if (photoUrl.startsWith("blob:")) return () => URL.revokeObjectURL(photoUrl);
  }, [photoUrl]);
  const [pendingFinalAnswers, setPendingFinalAnswers] =
    useState<AnswerMap | null>(resumeAtPhotoStep || resumeAtIdentityStep ? initialAnswers : null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resultAnswers, setResultAnswers] = useState<AnswerMap | null>(
    previewResultAnswers,
  );
  const [profileArchetypeResultId, setProfileArchetypeResultId] =
    useState<ProfileArchetypeId | null>(null);
  const [completedProfileRows, setCompletedProfileRows] =
    useState<StoredAnswerRow[] | null>(null);
  const [showResultDetails, setShowResultDetails] = useState(false);
  const autoAdvanceTimerRef = useRef<number | null>(null);
  const nameInputRef = useRef<HTMLInputElement>(null);
  const savingRef = useRef(false);
  const completionSubmittedRef = useRef(false);
  const trackedMilestonesRef = useRef<Set<string>>(new Set());
  const trackedQuestionViewsRef = useRef<Set<string>>(new Set());
  const questionStartTrackedRef = useRef(false);
  const question = questions[questionIndex];
  const isBirthDate = isBirthDateQuestion(question);
  const typedNamePrompt = useTypedText(NAME_PROMPT, collectingName, 55);
  const isNamePromptComplete = typedNamePrompt.length === NAME_PROMPT.length;
  const typedGenderPrompt = useTypedText(
    GENDER_PROMPT,
    collectingGender && !collectingName,
    55,
  );
  const isGenderPromptComplete =
    typedGenderPrompt.length === GENDER_PROMPT.length;
  const normalizedName = name.trim();
  const canSubmitName =
    isNamePromptComplete &&
    normalizedName.length >= 2 &&
    normalizedName.length <= 30;
  const isPreferenceFlow = isPreferenceQuestionSet(questions);
  const identityStepCount = isPreferenceFlow ? 2 : 0;
  const photoStepCount = isPreferenceFlow || isGuest || (isPreview && showProfileArchetypeResult) ? 1 : 0;
  const totalFlowSteps =
    questions.length + identityStepCount + photoStepCount;
  const identityAfterQuestions = isGuest || deferIdentity;
  const questionFlowOffset = identityAfterQuestions ? 0 : identityStepCount;
  const nameFlowOrder = identityAfterQuestions ? questions.length + 1 : 1;
  const genderFlowOrder = identityAfterQuestions ? questions.length + 2 : 2;
  const nameProgressPercent = isPreferenceFlow
    ? ((nameFlowOrder - 1 + Math.min(normalizedName.length / 2, 1)) / totalFlowSteps) * 100
    : 0;
  const genderProgressPercent = isPreferenceFlow
    ? ((genderFlowOrder - 1) / totalFlowSteps) * 100
    : 0;
  const signupProgress = isGuest || (isPreview && showProfileArchetypeResult && !isPreferenceFlow);
  const photoProgressPercent = signupProgress
    ? perceivedProgress(questions.length + Number(Boolean(photoUrl)), totalFlowSteps)
    : photoStepCount
    ? ((identityStepCount + questions.length + (photoUrl ? 1 : 0)) /
        totalFlowSteps) *
      100
    : 100;
  const answer = answers[question.id];
  const selectedValues = Array.isArray(answer?.value) ? answer.value : [];
  const isInterestPicker = question.id === 2101 || question.id === 2103;
  const progressPercent = isPreferenceFlow
    ? ((questionFlowOffset + questionIndex) / totalFlowSteps) *
      100
    : perceivedProgress(questionIndex, signupProgress ? totalFlowSteps : questions.length);
  const textAnswer = typeof answer?.value === "string" ? (question.id === 36 ? countryAnswerText(answer.value) : answer.value) : "";
  const isAgeRange = isAgeRangeQuestion(question);
  const ageRangeYears = ageRangeYearsFromAnswer(answer?.value);
  const ageRangeDownTrackValue = AGE_RANGE_MAX_YEARS - ageRangeYears.down;
  const ageRangeUpTrackValue = AGE_RANGE_MAX_YEARS + ageRangeYears.up;
  const ageRangeDownPercent =
    (ageRangeDownTrackValue / AGE_RANGE_TRACK_MAX) * 100;
  const ageRangeUpPercent =
    (ageRangeUpTrackValue / AGE_RANGE_TRACK_MAX) * 100;
  const ageRangeTickMarks = [
    { value: 0, label: "10" },
    { value: 2, label: "8" },
    { value: 4, label: "6" },
    { value: 6, label: "4" },
    { value: 14, label: "4" },
    { value: 16, label: "6" },
    { value: 18, label: "8" },
    { value: 20, label: "10" },
  ];
  const [choiceSearch, setChoiceSearch] = useState("");
  const typedChoice = choiceSearch.trim();
  const matchingChoice = [...selectedValues, ...(question.options ?? []).map(optionValue)]
    .find(value => value.toLowerCase() === typedChoice.toLowerCase()) ?? typedChoice;
  const pendingChoices = question.inputKind === "searchable_choices" && typedChoice
    ? { questionId: question.id, value: selectedValues.includes(matchingChoice) ? selectedValues : [...selectedValues, matchingChoice] }
    : undefined;
  const canContinue = isAgeRange || isComplete(question, pendingChoices ?? answer);
  const scaleOptions =
    question.type === "single_choice"
      ? (question.options ?? []).filter((option) =>
          /^\d+$/.test(optionValue(option)),
        )
      : [];
  const usesNumericScale =
    (scaleOptions.length >= 5 || (scaleOptions.length === 4 && !!question.scaleMinLabel)) &&
    scaleOptions.length === (question.options?.length ?? 0);

  useEffect(() => {
    if (!collectingName || !isNamePromptComplete) return;
    const timer = window.setTimeout(() => nameInputRef.current?.focus(), 180);
    return () => window.clearTimeout(timer);
  }, [collectingName, isNamePromptComplete]);

  useEffect(() => {
    if (isPreview || isGuest || isRegeneration) return;
    trackLoginSuccessFromUrl("new");
  }, [isGuest, isPreview, isRegeneration]);

  useEffect(() => {
    if (isPreview || isGuest || !userId) return;
    identifyAnalyticsUser(userId);
  }, [isGuest, isPreview, userId]);

  useEffect(() => {
    if (isPreview || isRegeneration || questionStartTrackedRef.current) return;

    questionStartTrackedRef.current = true;
    trackEvent("question_start", {
      question_count: totalFlowSteps,
      ...(questions === preferenceQuestions ? { questionnaire_version: preferenceProfileVersion } : {}),
    });
  }, [
    isPreview,
    isRegeneration,
    totalFlowSteps,
  ]);

  useEffect(() => {
    if (isPreview || isRegeneration) return;

    const trackView = (
      key: string,
      metadata: Record<string, string | number | boolean>,
    ) => {
      if (trackedQuestionViewsRef.current.has(key)) return;
      trackedQuestionViewsRef.current.add(key);
      trackEvent("question_view", metadata);
    };

    if (collectingName) {
      trackView("name", {
        question_key: "name",
        flow_order: nameFlowOrder,
        total_flow_steps: totalFlowSteps,
      });
      return;
    }

    if (collectingGender) {
      trackView("gender", {
        question_key: "gender",
        flow_order: genderFlowOrder,
        total_flow_steps: totalFlowSteps,
      });
      return;
    }

    if (collectingPhoto) {
      if (trackedQuestionViewsRef.current.has("photo")) return;
      trackedQuestionViewsRef.current.add("photo");
      const photoMetadata = {
        question_key: "photo",
        flow_order: totalFlowSteps,
        total_flow_steps: totalFlowSteps,
      };
      trackEvent("question_view", photoMetadata);
      trackEvent("profile_photo_view", photoMetadata);
      return;
    }

    trackView(`question:${question.order ?? question.id}`, {
      question_order: question.order ?? question.id,
      question_type: question.type,
      category: question.category,
      flow_order: questionFlowOffset + questionIndex + 1,
      total_flow_steps: totalFlowSteps,
    });
  }, [
    collectingGender,
    collectingName,
    collectingPhoto,
    identityStepCount,
    isPreview,
    isRegeneration,
    question,
    questionIndex,
    totalFlowSteps,
  ]);

  const trackQuestionAnswered = (targetQuestion: ProfileQuestion) => {
    if (isPreview || isRegeneration) return;

    trackEvent("question_answered", {
      question_order: targetQuestion.order ?? targetQuestion.id,
      question_type: targetQuestion.type,
      category: targetQuestion.category,
      flow_order: questionFlowOffset + questionIndex + 1,
      total_flow_steps: totalFlowSteps,
    });
  };

  const trackQuestionMilestone = (
    key: string,
    eventName: string,
    targetQuestions: ProfileQuestion[],
    nextAnswers: AnswerMap,
  ) => {
    if (
      targetQuestions.length === 0 ||
      trackedMilestonesRef.current.has(key) ||
      !targetQuestions.every((item) => isComplete(item, nextAnswers[item.id]))
    ) {
      return;
    }

    trackedMilestonesRef.current.add(key);
    trackEvent(eventName, {
      question_count: targetQuestions.length,
    });
  };

  const trackQuestionMilestones = (nextAnswers: AnswerMap) => {
    if (isPreview || isRegeneration) return;

    trackQuestionMilestone(
      "choice_questions_complete",
      "choice_questions_complete",
      questions.filter((item) => item.type !== "text"),
      nextAnswers,
    );
    trackQuestionMilestone(
      "text_questions_complete",
      "text_questions_complete",
      questions.filter((item) => item.type === "text"),
      nextAnswers,
    );
  };

  const saveAnswer = async (
    targetQuestion: ProfileQuestion,
    nextAnswer: QuestionAnswer,
  ) => {
    if (isPreview && !userId) return;
    if (!userId) throw new Error("QuestionFlow requires userId in onboarding mode.");

    const { error: saveError } = await createClient()
      .from(isRegeneration ? "profile_regeneration_answers" : "user_answers")
      .upsert(
        {
          user_id: userId,
          question_order: targetQuestion.order ?? targetQuestion.id,
          category: targetQuestion.category,
          question_type: targetQuestion.type,
          ...toAnswerPayload(targetQuestion, nextAnswer),
          other_text: nextAnswer.otherText?.trim() || null,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "user_id,question_order" },
      );

    if (saveError) throw new Error(saveError.message);

    if (isBirthDateQuestion(targetQuestion)) {
      const birthDateResponse = await fetch("/api/profile/birth-date", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ birthDate: nextAnswer.value }),
      });
      if (!birthDateResponse.ok) {
        throw new Error("Profile birth date save failed.");
      }
    }

    if (isMbtiQuestion(targetQuestion)) {
      const mbtiResponse = await fetch("/api/profile/mbti", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mbti: nextAnswer.value }),
      });
      if (!mbtiResponse.ok) {
        throw new Error("Profile MBTI save failed.");
      }
    }
  };

  const answerMapWith = (nextAnswer: QuestionAnswer) => ({
    ...answers,
    [nextAnswer.questionId]: nextAnswer,
  });

  const beginSaving = () => {
    if (savingRef.current) return false;

    savingRef.current = true;
    setSaving(true);
    return true;
  };

  const endSaving = () => {
    savingRef.current = false;
    setSaving(false);
  };

  const completeOrMoveNext = async (
    nextAnswers: AnswerMap,
  ) => {
    const missingIndex = questions.findIndex(
      (item) => !isComplete(item, nextAnswers[item.id]),
    );

    if (missingIndex !== -1) {
      setQuestionIndex(missingIndex);
      return;
    }

    if (completionSubmittedRef.current) return;
    completionSubmittedRef.current = true;

    const completedRows = answersToStoredRows(nextAnswers, questions);

    if (isGuest) {
      if (showProfileArchetypeResult) {
        setCompletedProfileRows(completedRows);
        setProfileArchetypeResultId(classifyProfileArchetype(completedRows));
        return;
      }
      onGuestComplete?.(completedRows);
      return;
    }

    if (!userId) {
      completionSubmittedRef.current = false;
      throw new Error("QuestionFlow requires userId in onboarding mode.");
    }

    const result = await fetchJsonWithTimeout<{ profileArchetypeId?: ProfileArchetypeId }>("/api/profile/questions/complete", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mode:
          completionRequestMode ??
          (isRegeneration ? "regeneration" : "onboarding"),
        analyticsSessionId: analyticsSessionId(),
      }),
    }).catch(() => null);

    if (!result?.response.ok) {
      completionSubmittedRef.current = false;
      throw new Error("Profile question completion failed.");
    }

    const responseBody = result.body;

    if (!isRegeneration) {
      trackEvent("questions_complete", {
        question_count: questions.length + photoStepCount,
      });
      if (completionRequestMode === "preferences-v2") {
        trackEvent("basic_info_complete", { source: "questions" });
        trackEvent("profile_complete", {
          source: "questions",
          profile_archetype_id: responseBody?.profileArchetypeId ?? "unknown",
          photo_submitted: Boolean(photoUrl),
        });
      }
    }

    if (showProfileArchetypeResult) {
      router.prefetch(
        isRegeneration
          ? "/meetings?tab=profile"
          : "/meetings?tab=recommend",
      );
      setCompletedProfileRows(completedRows);
      setProfileArchetypeResultId(
        responseBody?.profileArchetypeId ??
          classifyProfileArchetype(completedRows),
      );
      return;
    }

    router.replace(
      isRegeneration
        ? "/onboarding/profile?regenerate=1"
        : "/meetings?tab=recommend",
    );
    router.refresh();
  };

  const moveToNext = async (nextAnswers: AnswerMap) => {
    if (questionIndex >= questions.length - 1) {
      if (isPreview) {
        if (isPreferenceFlow || showProfileArchetypeResult) {
          setPendingFinalAnswers(nextAnswers);
          setCollectingPhoto(true);
          return;
        }
        await onPreviewComplete?.();
        return;
      }

      if (isGuest && isPreferenceFlow) {
        setPendingFinalAnswers(nextAnswers);
        setCollectingName(true);
        return;
      }

      if (!isGuest) {
        setPendingFinalAnswers(nextAnswers);
        if (deferIdentity && (shouldCollectName || shouldCollectGender)) {
          setCollectingName(shouldCollectName);
          setCollectingGender(shouldCollectGender);
          return;
        }
        setCollectingPhoto(true);
        return;
      }

      if (skipConversationResult) {
        setPendingFinalAnswers(nextAnswers);
        setCollectingPhoto(true);
        return;
      }

      setResultAnswers(nextAnswers);
      return;
    }

    setQuestionIndex((current) => Math.min(questions.length - 1, current + 1));
  };

  const showMilestoneOrMoveNext = async (nextAnswers: AnswerMap) => {
    await moveToNext(nextAnswers);
  };

  const updateLocalAnswer = (nextAnswer: QuestionAnswer) => {
    const nextAnswers = answerMapWith(nextAnswer);
    setAnswers(nextAnswers);
    if (isGuest) {
      onGuestDraftChange?.(answersToStoredRows(nextAnswers, questions));
    }
    return nextAnswers;
  };

  const scheduleAutoAdvance = (nextAnswers: AnswerMap, delayMs: number) => {
    if (autoAdvanceTimerRef.current) {
      window.clearTimeout(autoAdvanceTimerRef.current);
    }

    autoAdvanceTimerRef.current = window.setTimeout(() => {
      autoAdvanceTimerRef.current = null;
      void showMilestoneOrMoveNext(nextAnswers).finally(() => {
        if (!completionSubmittedRef.current) endSaving();
      });
    }, delayMs);
  };

  useEffect(() => {
    return () => {
      if (autoAdvanceTimerRef.current) {
        window.clearTimeout(autoAdvanceTimerRef.current);
      }
    };
  }, []);

  const selectSingle = async (value: string) => {
    if (!beginSaving()) return;

    const nextAnswer = { questionId: question.id, value, otherText: answer?.value === value ? answer.otherText : undefined };
    const nextAnswers = answerMapWith(nextAnswer);
    const nextDelay = 420;

    updateLocalAnswer(nextAnswer);
    setError(null);

    if (optionMeta(question, value)?.hasTextInput) {
      endSaving();
      return;
    }

    if (isGuest) {
      trackQuestionAnswered(question);
      trackQuestionMilestones(nextAnswers);
      scheduleAutoAdvance(nextAnswers, nextDelay);
      return;
    }

    try {
      await saveAnswer(question, nextAnswer);
      trackQuestionAnswered(question);
      trackQuestionMilestones(nextAnswers);
      scheduleAutoAdvance(nextAnswers, nextDelay);
    } catch (saveError) {
      console.error("Failed to save onboarding answer:", saveError);
      setError("답변 저장에 실패했어요. 잠시 후 다시 시도해주세요.");
      endSaving();
    }
  };

  const selectAgeRange = (direction: keyof AgeRangeYears, years: number) => {
    const nextYears = {
      ...ageRangeYears,
      [direction]: clamp(years, AGE_RANGE_MIN_YEARS, AGE_RANGE_MAX_YEARS),
    };

    setError(null);
    updateLocalAnswer({
      questionId: question.id,
      value: ageRangeAnswerValue(nextYears),
    });
  };

  const toggleMultiple = (value: string) => {
    const selectedOption = optionMeta(question, value);
    const exclusiveValues =
      question.options
        ?.filter(
          (option) => typeof option !== "string" && Boolean(option.exclusive),
        )
        .map(optionValue) ?? [];

    const pairedQuestionId = question.id === 4 ? 5 : question.id === 5 ? 4 : null;
    const pairedValues = pairedQuestionId
      ? answers[pairedQuestionId]?.value
      : undefined;
    if (
      !selectedOption?.exclusive &&
      Array.isArray(pairedValues) &&
      pairedValues.includes(value) &&
      !selectedValues.includes(value)
    ) {
      setError(
        question.id === 4
          ? "피하고 싶은 활동으로도 선택한 항목이에요. 한쪽 선택을 먼저 해제해주세요."
          : "하고 싶은 활동으로도 선택한 항목이에요. 한쪽 선택을 먼저 해제해주세요.",
      );
      return;
    }

    let nextValues: string[];
    if (selectedOption?.exclusive) {
      nextValues = [value];
    } else {
      const withoutExclusive = selectedValues.filter(
        (item) => !exclusiveValues.includes(item),
      );
      const alreadySelected = withoutExclusive.includes(value);

      if (
        !alreadySelected &&
        question.maxSelections &&
        withoutExclusive.length >= question.maxSelections
      ) {
        setError(`최대 ${question.maxSelections}개까지 선택할 수 있어요.`);
        return;
      }

      nextValues = alreadySelected
        ? withoutExclusive.filter((item) => item !== value)
        : [...withoutExclusive, value];
    }

    setError(null);
    updateLocalAnswer({
      questionId: question.id,
      value: nextValues,
      otherText: (question.detailPrompt || nextValues.some(
        (item) => optionMeta(question, item)?.hasTextInput,
      ))
        ? answer?.otherText
        : undefined,
    });
  };

  const continueQuestion = async () => {
    const answerToContinue =
      pendingChoices ?? answer ?? (isAgeRange ? defaultAgeRangeAnswer(question) : question.optional ? { questionId: question.id, value: "" } : undefined);

    if (!answerToContinue || !canContinue || !beginSaving()) return;

    const nextAnswers = {
      ...answers,
      [answerToContinue.questionId]: answerToContinue,
    };
    setChoiceSearch("");
    updateLocalAnswer(answerToContinue);
    setError(null);

    if (isGuest) {
      trackQuestionAnswered(question);
      trackQuestionMilestones(nextAnswers);
      await showMilestoneOrMoveNext(nextAnswers);
      endSaving();
      return;
    }

    try {
      await saveAnswer(question, answerToContinue);
      trackQuestionAnswered(question);
      trackQuestionMilestones(nextAnswers);
      await showMilestoneOrMoveNext(nextAnswers);
    } catch (saveError) {
      console.error("Failed to save onboarding answer:", saveError);
      setError("답변 저장에 실패했어요. 잠시 후 다시 시도해주세요.");
    } finally {
      if (!completionSubmittedRef.current) endSaving();
    }
  };

  const submitName = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!canSubmitName) return;
    if (namePreview) {
      setName(normalizedName);
      setCollectingName(false);
      return;
    }
    if (isGuest) {
      trackEvent("question_answered", {
        question_key: "name",
        flow_order: nameFlowOrder,
        total_flow_steps: totalFlowSteps,
      });
      setName(normalizedName);
      onGuestIdentityChange?.({ name: normalizedName });
      setCollectingName(false);
      setCollectingGender(true);
      return;
    }
    if (!beginSaving()) return;

    setError(null);
    try {
      const response = await fetch("/api/profile/name", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: normalizedName }),
      });
      if (!response.ok) throw new Error("Profile name save failed.");
      trackEvent("question_answered", {
        question_key: "name",
        flow_order: nameFlowOrder,
        total_flow_steps: totalFlowSteps,
      });
      setName(normalizedName);
      setCollectingName(false);
      if (deferIdentity) {
        if (shouldCollectGender) setCollectingGender(true);
        else setCollectingPhoto(true);
      }
    } catch (nameError) {
      console.error("Failed to save profile name:", nameError);
      setError("이름을 저장하지 못했어요. 잠시 후 다시 시도해주세요.");
    } finally {
      endSaving();
    }
  };

  const submitGender = async (gender: "여성" | "남성") => {
    if (!isGenderPromptComplete || !beginSaving()) return;

    setError(null);
    if (namePreview) {
      setCollectingGender(false);
      endSaving();
      return;
    }
    if (isGuest) {
      trackEvent("question_answered", {
        question_key: "gender",
        flow_order: genderFlowOrder,
        total_flow_steps: totalFlowSteps,
      });
      onGuestIdentityChange?.({ gender });
      setCollectingGender(false);
      if (pendingFinalAnswers) {
        onGuestComplete?.(answersToStoredRows(pendingFinalAnswers, questions));
      }
      endSaving();
      return;
    }

    try {
      const response = await fetch("/api/profile/gender", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ gender }),
      });
      if (!response.ok) throw new Error("Profile gender save failed.");
      trackEvent("question_answered", {
        question_key: "gender",
        flow_order: genderFlowOrder,
        total_flow_steps: totalFlowSteps,
      });
      setCollectingGender(false);
      if (deferIdentity) setCollectingPhoto(true);
    } catch (genderError) {
      console.error("Failed to save profile gender:", genderError);
      setError("성별을 저장하지 못했어요. 잠시 후 다시 시도해주세요.");
    } finally {
      endSaving();
    }
  };

  const uploadFinalPhoto = async (file: File | null) => {
    if (!file || photoUploading || (!isGuest && !isPreview && !userId)) return;

    setPhotoUploading(true);
    setError(null);
    try {
      if (isGuest || isPreview) {
        const validationError = validateProfilePhoto(file);
        if (validationError) throw new Error(validationError);
        if (isGuest) {
          if (!onGuestPhotoChange) throw new Error("사진을 임시 저장하지 못했어요.");
          await onGuestPhotoChange(file);
        }
        const nextPhotoUrl = URL.createObjectURL(file);
        setPhotoUrl(nextPhotoUrl);
        trackEvent("profile_photo_submitted", {
          flow_order: totalFlowSteps,
          total_flow_steps: totalFlowSteps,
        });
        trackEvent("question_answered", {
          question_key: "photo",
          flow_order: totalFlowSteps,
          total_flow_steps: totalFlowSteps,
        });
        return;
      }
      const nextPhotoUrl = await uploadProfilePhoto(userId!, file);
      setPhotoUrl(nextPhotoUrl);
      onPhotoChanged?.(nextPhotoUrl);
      trackEvent("profile_photo_submitted", {
        flow_order: totalFlowSteps,
        total_flow_steps: totalFlowSteps,
      });
      trackEvent("question_answered", {
        question_key: "photo",
        flow_order: totalFlowSteps,
        total_flow_steps: totalFlowSteps,
      });
    } catch (photoError) {
      console.error("Failed to upload final profile photo:", photoError);
      setError(
        photoError instanceof Error
          ? photoError.message
          : "사진을 올리지 못했어요. 다른 사진으로 다시 시도해주세요.",
      );
    } finally {
      setPhotoUploading(false);
    }
  };

  const continueFromPhoto = async () => {
    if (
      !photoUrl ||
      (!isPreview && !pendingFinalAnswers) ||
      !beginSaving()
    ) return;

    setError(null);
    try {
      if (isPreview && pendingFinalAnswers && showProfileArchetypeResult) {
        const rows = answersToStoredRows(pendingFinalAnswers, questions);
        setCompletedProfileRows(rows);
        setProfileArchetypeResultId(classifyPreviewAnswers(rows));
      } else if (isPreview) {
        await onPreviewComplete?.();
      } else if (pendingFinalAnswers) {
        await completeOrMoveNext(pendingFinalAnswers);
      }
      setCollectingPhoto(false);
    } catch (completionError) {
      console.error("Failed to complete questions after photo:", completionError);
      setError("답변 완료 처리에 실패했어요. 잠시 후 다시 시도해주세요.");
    } finally {
      endSaving();
    }
  };

  const isConversationQuestion =
    (question.order ?? question.id) <= conversationQuestionCount;
  if (collectingName) {
    return (
      <section className="relative flex min-h-dvh flex-col overflow-hidden bg-[#F5F1E8] px-8 pb-5 pt-[calc(14px+env(safe-area-inset-top))] text-[#121212] md:min-h-[calc(100dvh-32px)]">
        <div className="pointer-events-none absolute -right-24 top-24 h-64 w-64 rounded-full bg-accent/15 blur-[80px]" />
        <div className="pointer-events-none absolute -left-20 bottom-28 h-52 w-52 rounded-full bg-[#e8d9c6]/45 blur-[70px]" />

        <header className="relative z-10 shrink-0 pt-10">
          <div
            className="h-[5px] overflow-hidden rounded-full bg-black/[0.07]"
            role="progressbar"
            aria-label="전체 진행률"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(nameProgressPercent)}
          >
            <motion.div
              className="h-full rounded-full bg-black/70"
              initial={false}
              animate={{ width: `${nameProgressPercent}%` }}
              transition={{ duration: 0.32, ease: "easeOut" }}
            />
          </div>
        </header>

        <motion.form
          onSubmit={submitName}
          initial={{ opacity: 0, x: 12 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.3, ease: "easeOut" }}
          className="relative z-10 mx-auto flex w-full max-w-[340px] flex-1 flex-col justify-center"
        >
          <div className="mb-14 min-h-[74px]">
            <h1 className="break-keep text-[22px] font-semibold leading-[1.42] tracking-[-0.045em] text-[#171714]">
              {typedNamePrompt}
              {!isNamePromptComplete && (
                <span className="ml-1 inline-block h-[0.9em] w-px animate-pulse bg-black/55 align-[-0.05em]" />
              )}
            </h1>
          </div>

          <div className="w-full">
            <input
              ref={nameInputRef}
              value={name}
              maxLength={30}
              autoComplete="name"
              aria-label="이름"
              placeholder="김서연"
              onChange={(event) => setName(event.target.value)}
              className="h-16 w-full border-b border-black/25 bg-transparent px-1 text-[24px] font-medium tracking-[-0.025em] text-black outline-none placeholder:text-black/18 focus:border-black"
            />

            <div className="mt-10 flex min-h-12 justify-end">
              <AnimatePresence initial={false}>
                {canSubmitName && (
                  <motion.button
                    type="submit"
                    disabled={saving}
                    aria-label="이름 저장하고 질문 시작하기"
                    initial={{ opacity: 0, x: -8 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -8 }}
                    transition={{ duration: 0.22, ease: "easeOut" }}
                    className="flex h-12 w-12 items-center justify-center text-black transition active:translate-x-0.5 disabled:text-black/20"
                  >
                    <ArrowRight size={28} strokeWidth={1.8} />
                  </motion.button>
                )}
              </AnimatePresence>
            </div>
          </div>
        </motion.form>

        {error && (
          <p className="absolute inset-x-6 bottom-8 z-20 rounded-2xl bg-black px-4 py-3 text-center text-xs font-semibold leading-5 text-white shadow-lg">
            {error}
          </p>
        )}
      </section>
    );
  }

  if (collectingGender) {
    return (
      <section className="relative flex min-h-dvh flex-col overflow-hidden bg-[#F5F1E8] px-8 pb-5 pt-[calc(14px+env(safe-area-inset-top))] text-[#121212] md:min-h-[calc(100dvh-32px)]">
        <div className="pointer-events-none absolute -right-24 top-24 h-64 w-64 rounded-full bg-accent/15 blur-[80px]" />
        <div className="pointer-events-none absolute -left-20 bottom-28 h-52 w-52 rounded-full bg-[#e8d9c6]/45 blur-[70px]" />

        <header className="relative z-10 shrink-0 pt-10">
          <div
            className="h-[5px] overflow-hidden rounded-full bg-black/[0.07]"
            role="progressbar"
            aria-label="전체 진행률"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(genderProgressPercent)}
          >
            <motion.div
              className="h-full rounded-full bg-black/70"
              initial={{ width: 0 }}
              animate={{ width: `${genderProgressPercent}%` }}
              transition={{ duration: 0.42, ease: "easeOut" }}
            />
          </div>
        </header>

        <motion.div
          initial={{ opacity: 0, x: 12 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.3, ease: "easeOut" }}
          className="relative z-10 mx-auto flex w-full max-w-[340px] flex-1 flex-col justify-center"
        >
          <div className="mb-14 min-h-[74px]">
            <h1 className="break-keep text-[22px] font-semibold leading-[1.42] tracking-[-0.045em] text-[#171714]">
              {typedGenderPrompt}
              {!isGenderPromptComplete && (
                <span className="ml-1 inline-block h-[0.9em] w-px animate-pulse bg-black/55 align-[-0.05em]" />
              )}
            </h1>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {([
              { value: "여성", label: "여성" },
              { value: "남성", label: "남성" },
            ] as const).map((option) => (
              <motion.button
                key={option.value}
                type="button"
                disabled={!isGenderPromptComplete || saving}
                whileTap={{ scale: 0.97 }}
                onClick={() => void submitGender(option.value)}
                className="flex h-16 items-center justify-center rounded-[22px] border border-black/[0.08] bg-white/68 text-[16px] font-bold text-black/72 shadow-[0_12px_35px_rgba(18,18,18,0.045)] backdrop-blur transition hover:border-black/18 disabled:text-black/24"
              >
                {option.label}
              </motion.button>
            ))}
          </div>
        </motion.div>

        {error && (
          <p className="absolute inset-x-6 bottom-8 z-20 rounded-2xl bg-black px-4 py-3 text-center text-xs font-semibold leading-5 text-white shadow-lg">
            {error}
          </p>
        )}
      </section>
    );
  }

  const previousQuestionButton = (
    <button
      type="button"
      aria-label="이전 질문"
      disabled={saving || photoUploading || (!collectingPhoto && questionIndex === 0)}
      onClick={() => {
        setError(null);
        setChoiceSearch("");
        if (collectingPhoto) {
          setQuestionIndex(questions.length - 1);
          setPendingFinalAnswers(null);
          setCollectingPhoto(false);
        } else {
          setQuestionIndex(current => Math.max(0, current - 1));
        }
      }}
      className="inline-flex h-11 w-fit items-center gap-1 rounded-md px-1 text-sm text-black/65 hover:text-black focus-visible:outline-2 disabled:invisible"
    >
      <ChevronLeft size={17} aria-hidden />
      {signupProgress && "이전 질문"}
    </button>
  );

  if (collectingPhoto) {
    return (
      <section data-signup={signupProgress || undefined} className={cn(design.page, "relative flex min-h-dvh flex-col overflow-hidden bg-[#F5F1E8] px-6 pb-5 pt-[calc(14px+env(safe-area-inset-top))] text-[#121212] md:min-h-[calc(100dvh-32px)]")}>
        <div className="pointer-events-none absolute -right-24 top-24 h-64 w-64 rounded-full bg-accent/15 blur-[80px]" />
        <div className="pointer-events-none absolute -left-20 bottom-28 h-52 w-52 rounded-full bg-[#e8d9c6]/45 blur-[70px]" />

        <header className={cn("relative z-10 shrink-0", !signupProgress && "pt-10")}>
          {signupProgress && previousQuestionButton}
          <div
            className={cn("h-[5px] overflow-hidden rounded-full bg-black/[0.07]", signupProgress && "mt-2")}
            role="progressbar"
            aria-label="전체 진행률"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(photoProgressPercent)}
          >
            <motion.div
              className="h-full rounded-full bg-black/70"
              initial={{ width: 0 }}
              animate={{ width: `${photoProgressPercent}%` }}
              transition={{ duration: 0.55, ease: "easeOut" }}
            />
          </div>
        </header>

        <motion.div
          initial={{ opacity: 0, x: 12 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.3, ease: "easeOut" }}
          className="relative z-10 flex flex-1 flex-col"
        >
          <div className="mt-[11vh] text-center">
            {signupProgress && (
              <p className="mb-2 text-[13px] font-semibold leading-5 text-black/55">마지막 질문이에요.</p>
            )}
            <h1 className="mx-auto max-w-[350px] break-keep text-[25px] font-black leading-[1.34] tracking-[-0.035em] text-black/78">
              {signupProgress ? "내 분위기를 알 수 있는 사진을 올려주세요." : "당신의 사진을 등록해주세요."}
            </h1>
            <p className="mx-auto mt-3 max-w-[330px] break-keep text-[13px] font-semibold leading-5 text-black/42">
              {signupProgress ? <>함께하는 사람들이 알아볼 수 있는 사진을 올려주세요.<br />(나중에 바꿀 수 있어요.)</> : "나를 알아보기 쉬운 사진이면 충분해요."}
            </p>
          </div>

          <div className="mx-auto mt-10 w-full max-w-[340px]">
            <input
              id="question-flow-profile-photo"
              type="file"
              accept="image/*"
              className="sr-only"
              disabled={photoUploading || saving}
              onChange={(event) => {
                const file = event.target.files?.[0] ?? null;
                event.target.value = "";
                void uploadFinalPhoto(file);
              }}
            />
            <label
              htmlFor="question-flow-profile-photo"
              className={`flex min-h-[168px] cursor-pointer items-center justify-center overflow-hidden rounded-[28px] border border-dashed border-black/15 bg-white/60 shadow-[0_18px_50px_rgba(18,18,18,0.05)] transition ${
                photoUploading || saving ? "cursor-wait opacity-65" : ""
              }`}
            >
              {photoUrl ? (
                <img
                  src={photoUrl}
                  alt="등록한 프로필 사진"
                  className="h-[220px] w-full object-cover"
                />
              ) : (
                <span className="flex flex-col items-center gap-3 text-black/42">
                  <span className="flex h-14 w-14 items-center justify-center rounded-full border border-black/10 bg-white/70">
                    <Camera size={22} aria-hidden />
                  </span>
                  <span className="text-[13px] font-bold">
                    {photoUploading ? "사진을 올리고 있어요..." : "사진 선택하기"}
                  </span>
                </span>
              )}
            </label>

            <div className="mt-8 flex min-h-12 justify-end">
              <AnimatePresence initial={false}>
                {photoUrl && !photoUploading && (
                  <motion.button
                    type="button"
                    onClick={() => void continueFromPhoto()}
                    disabled={saving}
                    aria-label="등록한 사진으로 계속하기"
                    initial={{ opacity: 0, x: -8 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -8 }}
                    transition={{ duration: 0.22, ease: "easeOut" }}
                    className="flex h-12 w-12 items-center justify-center text-black transition active:translate-x-0.5 disabled:text-black/20"
                  >
                    <ArrowRight size={28} strokeWidth={1.8} />
                  </motion.button>
                )}
              </AnimatePresence>
            </div>
          </div>
        </motion.div>

        {error && (
          <p className="absolute inset-x-6 bottom-8 z-20 rounded-2xl bg-black px-4 py-3 text-center text-xs font-semibold leading-5 text-white shadow-lg">
            {error}
          </p>
        )}
      </section>
    );
  }

  if (profileArchetypeResultId) {
    return (
      <ProfileArchetypeResult
        cycle={signupProgress}
        archetypeId={profileArchetypeResultId}
        onContinue={() => {
          if (isPreview) {
            void onPreviewComplete?.();
            return;
          }
          if (isGuest) {
            if (completedProfileRows) onGuestComplete?.(completedProfileRows);
            return;
          }
          router.replace(
            isRegeneration ? "/meetings?tab=profile" : "/meetings?tab=recommend",
          );
        }}
      />
    );
  }

  if (resultAnswers) {
    const resultCode = conversationResultCode(resultAnswers);
    const result = conversationResults[resultCode];
    return (
      <section className="relative flex min-h-dvh flex-col overflow-y-auto bg-[#F5F1E8] px-6 pb-[calc(120px+env(safe-area-inset-bottom))] pt-[calc(54px+env(safe-area-inset-top))] text-[#121212] md:min-h-[calc(100dvh-32px)]">
        <div className="pointer-events-none absolute -right-24 top-24 h-64 w-64 rounded-full bg-accent/15 blur-[80px]" />
        <div className="pointer-events-none absolute -left-20 bottom-28 h-52 w-52 rounded-full bg-[#e8d9c6]/45 blur-[70px]" />
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: "easeOut" }}
          className="relative z-10 flex flex-1 flex-col"
        >
          <div className="rounded-[26px] border border-black/[0.08] bg-white/70 p-5 shadow-[0_18px_50px_rgba(18,18,18,0.06)] backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.12, duration: 0.45, ease: "easeOut" }}
              className="grid grid-cols-[168px_minmax(0,1fr)] items-center gap-2"
            >
              <div className="flex h-[298px] items-center justify-center overflow-hidden">
                <Image
                  src={conversationResultImageSrc[resultCode]}
                  alt={`${result.title} 일러스트`}
                  width={941}
                  height={1671}
                  priority
                  className="h-full w-auto object-contain mix-blend-multiply"
                />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-bold tracking-[-0.01em] text-black/38">
                  나의 대화 결과 · {resultCode}
                </p>
                <h1 className="mt-3 break-keep text-[26px] font-black leading-[1.15] tracking-[-0.035em] text-black/80">
                  {result.title}
                </h1>
                <p className="mt-3 break-keep text-[14px] font-semibold leading-[1.65] tracking-[-0.025em] text-black/48">
                  {result.subtitle}
                </p>
              </div>
            </motion.div>
            <p className="mt-4 border-t border-black/[0.07] pt-5 break-keep text-[14px] font-medium leading-6 tracking-[-0.02em] text-black/62">
              {conversationResultOverview(result.body)}
            </p>
          </div>

          <button
            type="button"
            aria-expanded={showResultDetails}
            onClick={() => setShowResultDetails((current) => !current)}
            className="mt-4 flex h-13 w-full items-center justify-center gap-1.5 rounded-full border border-black/10 bg-white/55 px-5 py-4 text-[14px] font-extrabold text-black/64 transition hover:border-black/20"
          >
            {showResultDetails ? "결과 해설 접기" : "내 결과 자세히 보기"}
            <ChevronRight
              size={16}
              aria-hidden
              className={`transition-transform ${showResultDetails ? "rotate-90" : ""}`}
            />
          </button>

          <AnimatePresence initial={false}>
            {showResultDetails && (
              <motion.article
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.38, ease: "easeOut" }}
                className="overflow-hidden"
              >
                <div className="mt-4 rounded-[26px] border border-black/[0.08] bg-white/72 p-5 shadow-[0_18px_50px_rgba(18,18,18,0.05)] backdrop-blur-sm">
                  <h2 className="mb-4 text-[19px] font-black tracking-[-0.04em] text-black/82">
                    결과 해설
                  </h2>
                  <FixedResultExplanation
                    body={resultExplanation(result.body)}
                  />
                </div>
              </motion.article>
            )}
          </AnimatePresence>

        </motion.div>
        <div className="fixed inset-x-0 bottom-0 z-30 mx-auto w-full max-w-[430px] bg-gradient-to-t from-[#F5F1E8] via-[#F5F1E8]/98 to-transparent px-6 pb-[max(18px,env(safe-area-inset-bottom))] pt-5 md:bottom-4">
          {error && (
            <p className="mb-2 text-center text-[12px] font-semibold text-red-600">
              {error}
            </p>
          )}
          <button
            type="button"
            disabled={saving}
            onClick={() => {
              if (isPreview) {
                router.push("/onboarding/profile");
                return;
              }
              if (!beginSaving()) return;
              setError(null);
              void completeOrMoveNext(resultAnswers)
                .catch((completionError) => {
                  console.error(
                    "Failed to complete profile questions:",
                    completionError,
                  );
                  setError(
                    "답변 완료 처리에 실패했어요. 잠시 후 다시 시도해주세요.",
                  );
                })
                .finally(() => {
                  if (!completionSubmittedRef.current) endSaving();
                });
            }}
            className="flex h-14 w-full items-center justify-center rounded-full bg-black text-[16px] font-extrabold text-white shadow-[0_16px_42px_rgba(18,18,18,0.16)] transition active:scale-[0.98] disabled:opacity-45"
          >
            {saving ? "모임으로 이동하는 중..." : "모임 둘러보기"}
          </button>
        </div>
      </section>
    );
  }

  return (
    <section data-signup={signupProgress || undefined} className={cn(design.page, "relative flex min-h-dvh flex-col overflow-y-auto bg-[#F5F1E8] px-6 pb-5 pt-[calc(14px+env(safe-area-inset-top))] text-[#121212] md:min-h-[calc(100dvh-32px)]")}>
      <div className="pointer-events-none absolute -right-24 top-24 h-64 w-64 rounded-full bg-accent/15 blur-[80px]" />
      <div className="pointer-events-none absolute -left-20 bottom-28 h-52 w-52 rounded-full bg-[#e8d9c6]/45 blur-[70px]" />
      {!hideProgressHeader && (
      <header className="relative z-10 shrink-0">
        {previousQuestionButton}
        <div
          className="mt-2 h-[5px] overflow-hidden rounded-full bg-black/[0.07]"
          role="progressbar"
          aria-label="전체 진행률"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(progressPercent)}
        >
          <motion.div
            className="h-full rounded-full bg-black/70"
            initial={false}
            animate={{ width: `${progressPercent}%` }}
            transition={{ duration: 0.35, ease: "easeOut" }}
          />
        </div>
      </header>
      )}

      <AnimatePresence mode="wait">
        <motion.div
          key={question.id}
          initial={{ opacity: 0, x: 12 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -10 }}
          transition={{ duration: 0.24, ease: "easeOut" }}
          className="relative z-10 flex flex-1 flex-col"
        >
          <div
            className={cn(
              "text-center",
              hideProgressHeader
                ? "mt-[14vh]"
                : isConversationQuestion
                  ? "mt-[12vh]"
                  : "mt-10",
            )}
          >
            <h1 className="mx-auto max-w-[350px] whitespace-pre-line break-keep text-[25px] font-black leading-[1.34] tracking-[-0.035em] text-black/78">
              {question.question}
            </h1>
            {question.description && (
              <p className="mx-auto mt-3 max-w-[340px] whitespace-pre-line break-keep text-[13px] font-semibold leading-6 text-black/45">
                {question.description}
                {isInterestPicker && <span aria-live="polite" className="ml-2 border-l border-black/20 pl-2 tabular-nums text-[#514e48]">{selectedValues.length} / {question.maxSelections}</span>}
              </p>
            )}
            {question.prompt && question.prompt !== question.description && (deferIdentity || question.id === 37) && (
              <p className="mx-auto mt-2 max-w-[340px] text-[12px] leading-5 text-black/45">{question.prompt}</p>
            )}
          </div>

          {isBirthDate && (
            <BirthDateWheel
              value={typeof answer?.value === "string" ? answer.value : ""}
              onChange={(birthDate) => {
                setError(null);
                updateLocalAnswer({
                  questionId: question.id,
                  value: birthDate,
                });
              }}
            />
          )}


          {isMbtiQuestion(question) && (
            <div className={`${mbtiStyles.picker} mx-auto my-auto w-full max-w-[340px] pb-16 pt-10`}>
              <MbtiSelect numbered={signupProgress}
                value={typeof answer?.value === "string" ? answer.value : ""}
                onChange={(mbti) => {
                  setError(null);
                  void selectSingle(mbti);
                }}
              />
            </div>
          )}

          {!isBirthDate && !isMbtiQuestion(question) && question.type === "single_choice" && (
            usesNumericScale ? (
              <div className="my-auto pb-14 pt-10">
                <div
                  className={cn(design.scale, "grid border-t border-black/20 pt-5")}
                  style={{
                    gridTemplateColumns: `repeat(${scaleOptions.length}, minmax(0, 1fr))`,
                  }}
                >
                  {scaleOptions.map((option, index) => {
                    const value = optionValue(option);
                    const selected = answer?.value === value;
                    return (
                      <motion.button
                        key={value}
                        type="button"
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.06 + index * 0.035 }}
                        whileTap={!saving ? { scale: 0.94 } : undefined}
                        aria-pressed={selected}
                        disabled={saving}
                        onClick={() => void selectSingle(value)}
                        className={cn(
                          "flex h-14 min-w-0 items-center justify-center bg-transparent text-[24px] font-medium tabular-nums transition disabled:cursor-wait",
                          selected
                            ? "scale-110 font-black text-black"
                            : "text-black/38 hover:text-black/70",
                        )}
                      >
                        {optionLabel(option)}{signupProgress && "."}
                      </motion.button>
                    );
                  })}
                </div>
                <div className="mt-2 flex items-start justify-between gap-6 px-1 text-[12px] font-semibold leading-5 text-black/48">
                  <span className="max-w-[42%] text-left">
                    {question.scaleMinLabel ?? "전혀 그렇지 않다"}
                  </span>
                  <span className="max-w-[42%] text-right">
                    {question.scaleMaxLabel ?? "매우 그렇다"}
                  </span>
                </div>
              </div>
            ) : (
              <div
                className={cn(
                  design.choices,
                  (question.id === 2030 || question.id === 2109) && design.compact,
                  "my-auto pb-8 pt-8",
                  question.optionColumns === 2
                    ? "grid grid-cols-2 gap-3"
                    : "space-y-3",
                )}
              >
                {(question.options ?? []).map((option, index) => {
                const value = optionValue(option);
                const selected = answer?.value === value;
                return (
                  <motion.button
                    key={value}
                    type="button"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.08 + index * 0.07 }}
                    whileTap={!saving ? { scale: 0.985 } : undefined}
                    aria-pressed={selected}
                    disabled={saving}
                    onClick={() => void selectSingle(value)}
                    className={cn(
                      "flex min-h-[72px] w-full items-center justify-center rounded-[22px] border py-3 text-center backdrop-blur transition disabled:cursor-wait",
                      question.optionColumns === 2 ? "px-3" : "px-5",
                      typeof option !== "string" &&
                        option.fullWidth &&
                        "col-span-2",
                      selected
                        ? "border-black bg-[#FCFAF6] font-extrabold text-black shadow-[0_14px_36px_rgba(39,34,24,0.10)]"
                        : "border-black/[0.07] bg-[#FCFAF6] text-black/68 shadow-[0_12px_35px_rgba(39,34,24,0.04)] hover:border-black/15",
                    )}
                  >
                    {signupProgress && <span className={design.number}>{index + 1}.</span>}
                    <span className="font-question-option max-w-[310px] text-[15px] font-normal leading-[1.6] tracking-normal">
                      {optionLabel(option)}
                    </span>
                  </motion.button>
                );
                })}
              </div>
            )
          )}

          {question.inputKind === "searchable_choices" && (
            <SearchableSignupChoices key={question.id} question={question} selected={selectedValues} search={choiceSearch} setSearch={setChoiceSearch} onToggle={toggleMultiple} />
          )}
          {!isBirthDate && question.type === "multi_choice" && question.inputKind !== "searchable_choices" && (
            <div className="mt-8 pb-24">
              <div className={isInterestPicker ? design.interests : cn("grid gap-3", question.optionColumns === 1 ? "grid-cols-1" : "grid-cols-2")}>
                {(question.options ?? []).map((option, index) => {
                  const value = optionValue(option);
                  const priorityIndex = selectedValues.indexOf(value);
                  const selected = priorityIndex !== -1;
                  const exclusive = optionMeta(question, value)?.exclusive;
                  return (
                    <motion.button
                      key={value}
                      type="button"
                      whileTap={{ scale: 0.97 }}
                      onClick={() => toggleMultiple(value)}
                      aria-pressed={selected}
                      className={isInterestPicker ? design.interestOption : cn(
                        "relative flex items-center justify-center rounded-[22px] border px-3 py-4 text-center backdrop-blur transition",
                        question.optionColumns === 1 ? "min-h-[58px]" : "min-h-[76px]",
                        exclusive && question.optionColumns === undefined && "col-span-2 min-h-[58px]",
                        selected
                          ? "border-black bg-[#FCFAF6] font-extrabold text-black shadow-[0_14px_32px_rgba(39,34,24,0.09)]"
                          : "border-black/[0.07] bg-[#FCFAF6] text-black/65 shadow-[0_10px_28px_rgba(39,34,24,0.04)]",
                      )}
                    >
                      {isInterestPicker && <span className={design.number}>{index + 1}.</span>}
                      <span className="font-question-option text-[15px] font-normal leading-[1.6] tracking-normal">
                        {optionLabel(option)}
                      </span>
                      {selected && !exclusive && !isInterestPicker && (
                        <span className="absolute right-2 top-2 flex h-5 min-w-5 items-center justify-center rounded-full bg-black px-1 text-[9px] font-black text-[#FCFAF6]">
                          {priorityIndex + 1}
                        </span>
                      )}
                      {selected && exclusive && !isInterestPicker && <Check className="ml-2" size={15} />}
                    </motion.button>
                  );
                })}
              </div>

              {(question.detailPrompt || selectedValues.some(
                (value) => optionMeta(question, value)?.hasTextInput,
              )) && (
                <label className="mt-4 block text-[13px] text-black/60">
                  {question.detailPrompt}
                <input
                  value={answer?.otherText ?? ""}
                  maxLength={80}
                  placeholder={question.placeholder ?? "직접 입력해주세요"}
                  onChange={(event) =>
                    updateLocalAnswer({
                      questionId: question.id,
                      value: selectedValues,
                      otherText: event.target.value,
                    })
                  }
                  aria-label={question.detailPrompt || "직접 입력"}
                  className={isInterestPicker ? "mx-auto block h-12 w-full max-w-[350px] border-b border-[#77746e] bg-transparent px-2 text-[15px] text-[#34322f] placeholder:text-black/45 focus:border-black" : "mt-3 h-14 w-full rounded-[20px] border border-black/[0.09] bg-[#FCFAF6] px-5 text-[13px] font-semibold text-black/72 outline-none placeholder:text-black/28 focus:border-black/25"}
                />
                </label>
              )}
            </div>
          )}

          {question.type === "single_choice" && typeof answer?.value === "string" && optionMeta(question, answer.value)?.hasTextInput && (
            <input
              aria-label="직접 입력"
              value={answer.otherText ?? ""}
              maxLength={80}
              placeholder="직접 입력해주세요"
              onChange={(event) => updateLocalAnswer({ ...answer, otherText: event.target.value })}
              className="mb-28 w-full rounded-2xl border border-black/15 bg-[#FCFAF6] px-4 py-3 text-base text-black/80"
            />
          )}

          {(question.inputKind === "email" || question.inputKind === "name") && (
            <input key={question.id} type={question.inputKind === "email" ? "email" : "text"}
              autoComplete={question.inputKind} aria-label={question.question}
              value={textAnswer} placeholder={question.placeholder}
              onChange={event => updateLocalAnswer({ questionId: question.id, value: event.target.value })}
              className="mt-8 h-14 w-full rounded-[20px] border border-black/10 bg-[#FCFAF6] px-5 text-base" />
          )}
          {!isBirthDate && question.type === "text" && !question.inputKind && (
            <div className="mt-8 pb-24">
              <textarea
                value={
                  answer?.value === PRIVATE_TEXT_ANSWER
                    ? ""
                    : textAnswer
                }
                placeholder={question.placeholder ?? "편하게 적어주세요."}
                maxLength={300}
                disabled={answer?.value === PRIVATE_TEXT_ANSWER}
                onChange={(event) =>
                  updateLocalAnswer({
                    questionId: question.id,
                    value: event.target.value,
                  })
                }
                className="min-h-[210px] w-full resize-none rounded-[28px] border border-black/[0.07] bg-[#FCFAF6] px-5 py-5 text-[14px] font-medium leading-6 text-black/75 shadow-[0_18px_50px_rgba(39,34,24,0.05)] backdrop-blur outline-none placeholder:text-black/28 focus:border-black/20 disabled:bg-black/[0.025] disabled:text-black/30"
              />
              <div className="mt-2 flex items-center justify-between gap-4 px-1">
                {question.allowPrivate ? (
                  <button
                    type="button"
                    aria-pressed={answer?.value === PRIVATE_TEXT_ANSWER}
                    onClick={() =>
                      updateLocalAnswer({
                        questionId: question.id,
                        value:
                          answer?.value === PRIVATE_TEXT_ANSWER
                            ? ""
                            : PRIVATE_TEXT_ANSWER,
                      })
                    }
                    className={cn(
                      "flex items-center gap-1.5 text-[11px] font-semibold transition",
                      answer?.value === PRIVATE_TEXT_ANSWER
                        ? "text-black/70"
                        : "text-black/38 hover:text-black/60",
                    )}
                  >
                    <span
                      className={cn(
                        "flex h-4 w-4 items-center justify-center rounded-full border transition",
                        answer?.value === PRIVATE_TEXT_ANSWER
                          ? "border-black bg-black text-white"
                          : "border-black/20 bg-transparent",
                      )}
                    >
                      {answer?.value === PRIVATE_TEXT_ANSWER && (
                        <Check size={10} strokeWidth={3} aria-hidden />
                      )}
                    </span>
                    밝히고 싶지 않아요.
                  </button>
                ) : (
                  <span />
                )}
                <p className="shrink-0 text-[10px] font-semibold text-black/30">
                  {typeof answer?.value === "string" &&
                  answer.value !== PRIVATE_TEXT_ANSWER
                    ? textAnswer.length
                    : 0}
                  /300
                </p>
              </div>
            </div>
          )}
        </motion.div>
      </AnimatePresence>

      {error && (
        <p className="fixed bottom-24 left-1/2 z-20 w-[calc(100%-48px)] max-w-[382px] -translate-x-1/2 rounded-2xl bg-black px-4 py-3 text-center text-xs font-semibold leading-5 text-white shadow-lg">
          {error}
        </p>
      )}

      {(question.type !== "single_choice" || (typeof answer?.value === "string" && optionMeta(question, answer.value)?.hasTextInput)) && (
        <div className="fixed inset-x-0 bottom-0 z-10 mx-auto w-full max-w-[430px] bg-gradient-to-t from-[#F5F1E8] via-[#F5F1E8]/96 to-transparent px-6 pb-[calc(16px+env(safe-area-inset-bottom))] pt-7">
          <button
            type="button"
            disabled={!canContinue || saving}
            onClick={() => void continueQuestion()}
            className="flex h-14 w-full items-center justify-center gap-2 rounded-full bg-black text-[16px] font-extrabold text-white shadow-[0_16px_42px_rgba(18,18,18,0.16)] transition active:scale-[0.98] disabled:bg-black/10 disabled:text-black/30 disabled:shadow-none"
          >
            {questionIndex === questions.length - 1
              ? isPreview
                ? "답변 저장하기"
                : "결과 확인하기"
              : question.optional && !pendingChoices && !String(answer?.value ?? "").trim() ? "건너뛰기" : "다음"}
            <ChevronRight size={17} aria-hidden />
          </button>
        </div>
      )}
    </section>
  );
}
