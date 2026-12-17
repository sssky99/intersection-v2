"use client";
import { ImpressionForm } from "./ImpressionForm";
import type { Votes } from "@/lib/impressions";
import { SafeImage } from "@/components/SafeImage";
import { Clock } from "./ImpressionProfile";
import styles from "./Impressions.module.css";
import ui from "./Feedback.module.css";
import type { UserTicket } from "@/types/ticket";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, ArrowLeft, MailOpen, Check, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { isDateCandidate } from "@/lib/dateSelection";
function memberRealName(member: UserTicket["members"][number]) {
  return member.name?.trim() || member.nickname?.trim() || "멤버";
}

export function TicketFeedbackForm({
  userTicket,
  previewMode = false,
  previewStep = 0,
}: {
  userTicket: UserTicket;
  previewMode?: boolean;
  previewStep?: number;
}) {
  const selfMember = useMemo(
    () => userTicket.members.find((member) => member.isSelf),
    [userTicket.members],
  );
  const otherMembers = useMemo(
    () => userTicket.members.filter((member) => !member.isSelf),
    [userTicket.members],
  );
  const selfGender =
    selfMember?.gender ??
    userTicket.feedbackMembers?.find((m) => m.isSelf)?.gender;
  const overallMembers = useMemo(
    () =>
      (userTicket.feedbackMembers ?? userTicket.members).filter(
        (member) => !member.isSelf,
      ),
    [userTicket.feedbackMembers, userTicket.members],
  );
  const eligible = new Map(
    [...otherMembers, ...overallMembers].map((m) => [m.id, m]),
  );
  const dateCandidateMembers = [...eligible.values()].filter((m) =>
    isDateCandidate(selfGender, m.gender),
  );
  const joinsAtSecondActivity =
    (userTicket.ticket.startsFromStageSequence ?? 1) > 1;
  const [selected, setSelected] = useState<string[]>([]);
  const dateMemberIds = selected.filter((id) =>
    dateCandidateMembers.some((m) => m.id === id),
  );
  const toggle = (id: string) =>
    setSelected((current) =>
      current.includes(id)
        ? current.filter((x) => x !== id)
        : current.length < 3
          ? [...current, id]
          : current,
    );
  const [meetingNote, setMeetingNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [phase, setPhase] = useState<"start" | "return" | "questions">("start");
  const [votes, setVotes] = useState<Votes>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [feedbackStepIndex, setFeedbackStepIndex] = useState(0);
  const [feedbackPhotoPreview, setFeedbackPhotoPreview] = useState<{
    url: string;
    name: string;
  } | null>(null);

  useEffect(() => {
    setSelected([]);
    setMeetingNote("");
    setSubmitting(false);
    setSubmitted(previewMode && previewStep === 3);
    setPhase(previewMode && previewStep > 0 ? "questions" : "start");
    setVotes({});
    setSubmitError(null);
    setFeedbackStepIndex(previewMode && previewStep === 2 ? 1 : 0);
    setFeedbackPhotoPreview(null);
  }, [joinsAtSecondActivity, userTicket.waitlistId, previewMode, previewStep]);

  useEffect(() => {
    if (!feedbackPhotoPreview) return;
    const previousOverflow = document.body.style.overflow;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setFeedbackPhotoPreview(null);
    };
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [feedbackPhotoPreview]);

  const isDate = feedbackStepIndex === 0 && dateCandidateMembers.length > 0;
  const payloadMemberFeedback = () =>
    Object.fromEntries(
      dateMemberIds.map((id) => [
        id,
        { status: "done", connection_intent: "interested" },
      ]),
    );
  const payloadMeetingFeedback = () => ({
    feedback_version: "reunion_v1",
    place_ratings: { first: null, second: null },
    recommendation_rating: null,
    dinner_member_ids: [],
    overall_member_ids: dateMemberIds,
    dinner_member_unsure: false,
    overall_member_unsure: false,
    negative_member_feedback: {},
    meeting_note: meetingNote.trim() || null,
  });

  const first = joinsAtSecondActivity
    ? []
    : otherMembers.filter((m) => eligible.has(m.id));
  const second = [...eligible.values()].filter(
    (m) => !first.some((f) => f.id === m.id),
  );
  const submitFeedback = async (impressions: Votes = {}) => {
    if (submitting) return;
    if (previewMode) {
      setSubmitted(true);
      return;
    }

    setSubmitting(true);
    setSubmitError(null);

    try {
      const response = await fetch("/api/meetings/my-tickets/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          waitlistId: userTicket.waitlistId,
          selectedMemberIds: dateMemberIds,
          memberFeedback: payloadMemberFeedback(),
          placeFeedback: payloadMeetingFeedback(),
          impressions: Object.fromEntries(
            Object.entries(impressions).filter(([id]) => eligible.has(id)),
          ),
        }),
      });

      if (!response.ok) throw new Error("feedback-submit-failed");

      setSubmitted(true);
      window.setTimeout(() => window.location.reload(), 700);
    } catch {
      setSubmitError("피드백을 저장하지 못했어요. 잠시 후 다시 시도해주세요.");
      setSubmitting(false);
    }
  };

  if (
    submitted ||
    userTicket.rawStatus === "feedback_done" ||
    userTicket.rawStatus === "completed"
  ) {
    return <Thanks date={userTicket.ticket.date} />;
  }
  if (phase !== "questions" && eligible.size) {
    return (
      <ImpressionForm
        key={[...first, ...second].map((m) => m.id).join(",")}
        members={[...first, ...second].map((m) => ({
          ...m,
          name: memberRealName(m),
        }))}
        firstCount={first.length}
        votes={votes}
        onChange={setVotes}
        startSecond={phase === "return" && second.length > 0}
        startLast={phase === "return"}
        onSubmit={() => setPhase("questions")}
      />
    );
  }

  function back() {
    if (feedbackStepIndex && dateCandidateMembers.length)
      setFeedbackStepIndex(0);
    else setPhase("return");
  }
  const photoButton = (m: UserTicket["members"][number]) => (
    <button
      type="button"
      className={ui.photo}
      disabled={!m.photoUrl}
      aria-label={memberRealName(m) + " 사진 크게 보기"}
      onClick={() =>
        setFeedbackPhotoPreview({ url: m.photoUrl!, name: memberRealName(m) })
      }
    >
      {m.photoUrl ? (
        <SafeImage
          src={m.photoUrl}
          alt={memberRealName(m)}
          className="h-full w-full object-cover"
        />
      ) : (
        memberRealName(m).slice(-2)
      )}
    </button>
  );
  return (
    <div className={styles.sheet + " " + styles.live}>
      <header>
        <button
          aria-label="이전"
          disabled={submitting || (!eligible.size && feedbackStepIndex === 0)}
          onClick={back}
        >
          <ArrowLeft size={19} />
        </button>
        {isDate ? "다시 만나보고 싶은 사람" : "오늘의 모임"}
        {isDate && <small aria-live="polite">{dateMemberIds.length} / 3</small>}
      </header>
      <div key={String(isDate)} className={ui.panel}>
        {isDate ? (
          <>
            <div className={styles.intro}>
              <h1>조금 더 알아가보고 싶은 사람이 있나요?</h1>
              <p>서로 고른 경우 1:1 블라인드 데이트를 준비해드려요</p>
            </div>
            <p className={ui.limit}>최대 3명까지 선택할 수 있어요.</p>
            {dateCandidateMembers.map((m) => {
              const picked = dateMemberIds.includes(m.id);
              return (
                <div className={ui.person} key={m.id}>
                  {photoButton(m)}
                  <button
                    className={ui.pick}
                    aria-pressed={picked}
                    disabled={!picked && dateMemberIds.length >= 3}
                    onClick={() => toggle(m.id)}
                  >
                    {memberRealName(m)}
                    <span>{picked && <Check size={15} />}</span>
                  </button>
                </div>
              );
            })}
          </>
        ) : (
          <div className={styles.intro}>
            <h1>좋았던 점 or 아쉬웠던 점</h1>
            <p>선택 · 편하게 남겨주세요. 비워두셔도 괜찮아요.</p>
            <textarea
              maxLength={500}
              aria-label="좋았던 점 or 아쉬웠던 점 (선택)"
              className={ui.note}
              placeholder="나와 결이 맞는 사람이 있어서 즐거웠어요"
              value={meetingNote}
              onChange={(e) => setMeetingNote(e.target.value)}
            />
          </div>
        )}
      </div>
      {submitError && <p role="alert">{submitError}</p>}
      <button
        className={styles.primary + " " + ui.cta}
        disabled={submitting}
        onClick={() =>
          isDate ? setFeedbackStepIndex(1) : void submitFeedback(votes)
        }
      >
        {isDate
          ? dateMemberIds.length
            ? "다음"
            : "건너뛰기"
          : submitting
            ? "저장 중이에요"
            : "피드백 제출하기"}
        <ArrowRight size={17} />
      </button>
      {typeof document !== "undefined" &&
        createPortal(
          <AnimatePresence>
            {feedbackPhotoPreview && (
              <motion.div
                key="feedback-photo-preview"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setFeedbackPhotoPreview(null)}
                className="fixed inset-0 z-[150] flex items-center justify-center bg-black/58 px-6 backdrop-blur-[3px]"
              >
                <motion.div
                  role="dialog"
                  aria-modal="true"
                  aria-label={`${feedbackPhotoPreview.name} 프로필 사진`}
                  initial={{ opacity: 0, scale: 0.92, y: 12 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.94, y: 8 }}
                  transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                  onClick={(event) => event.stopPropagation()}
                  className="relative w-[min(66vw,272px)] overflow-hidden rounded-[22px] border border-white/18 bg-[#eee9df] p-2.5 shadow-[0_28px_80px_rgba(0,0,0,0.34)]"
                >
                  <button
                    type="button"
                    aria-label="사진 닫기"
                    onClick={() => setFeedbackPhotoPreview(null)}
                    className="absolute right-4 top-4 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-black/72 text-white shadow-sm backdrop-blur transition hover:bg-black"
                  >
                    <X size={17} aria-hidden />
                  </button>
                  <SafeImage
                    src={feedbackPhotoPreview.url}
                    alt={`${feedbackPhotoPreview.name} 프로필`}
                    className="max-h-[58vh] w-full rounded-[16px] object-contain"
                    onLoadError={() => setFeedbackPhotoPreview(null)}
                  />
                  <p className="px-1 pb-1 pt-3 text-center text-sm font-black text-[#24211d]">
                    {feedbackPhotoPreview.name}
                  </p>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body,
        )}
    </div>
  );
}

function Thanks({ date }: { date: string }) {
  const [now, setNow] = useState(0);
  const deadline = Date.parse(date.slice(0, 10) + "T12:00:00+09:00") + 86400000;
  useEffect(() => {
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const waiting = now > 0 && deadline > now;
  return (
    <div className={styles.sheet + " " + styles.live}>
      <div className={styles.intro}>
        <div className={ui.symbol}>
          <MailOpen size={32} strokeWidth={1.3} />
        </div>
        <h1>함께해 주셔서 감사해요.</h1>
        <p>
          오늘 함께한 사람들이 기억하는 나를
          <br />
          프로필에서 확인해 보세요.
        </p>
      </div>
      {waiting && (
        <section className={styles.hero}>
          <h3>이번 모임의 인상 공개까지</h3>
          <Clock seconds={Math.ceil((deadline - now) / 1000)} />
          <p>
            {new Date(deadline).toLocaleDateString("ko-KR", {
              month: "long",
              day: "numeric",
              timeZone: "Asia/Seoul",
            })}{" "}
            낮 12시에 열려요.
          </p>
        </section>
      )}
    </div>
  );
}
