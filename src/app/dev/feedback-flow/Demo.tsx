"use client";
import { useState } from "react";
import { TicketFeedbackForm } from "@/features/feedback/TicketFeedbackForm";
import styles from "@/features/feedback/Impressions.module.css";
import type { UserTicket } from "@/types/ticket";
const people = [
  "서연",
  "민성",
  "지우",
  "준호",
  "윤서",
  "도현",
  "유진",
  "정우",
  "하늘",
].map((name, i) => ({
  id: String(i),
  name,
  gender: i % 2 === 0 && i !== 8 ? "여성" : "남성",
  isSelf: i === 8,
  photoUrl: `/images/meeting-matches/dinner-${i < 6 ? "boardgame" : "cocktail"}/other-members/member-${(i % 6) + 1}.jpg`,
}));
export default function Demo() {
  const [step, setStep] = useState(0);
  const [run, setRun] = useState(0);
  const ticket = {
    waitlistId: "demo",
    rawStatus: "approved",
    members: [...people.slice(0, 4), people[8]],
    feedbackMembers: people,
    ticket: {
      date: new Date(Date.now() + 32400000).toISOString().slice(0, 10),
      courseSteps: [
        { placeName: "레코드 피자 을지로3가점" },
        { placeName: "을지로 브이" },
      ],
    },
  } as unknown as UserTicket;
  return (
    <main className={styles.preview}>
      <nav aria-label="미리보기 바로가기">
        {["처음부터", "다시 만남", "한마디", "완료"].map((label, i) => (
          <button
            key={i}
            aria-pressed={step === i}
            onClick={() => {
              setStep(i);
              setRun((x) => x + 1);
            }}
          >
            {label}
          </button>
        ))}
      </nav>
      <div className={styles.sheet}>
        <TicketFeedbackForm
          key={run}
          previewMode
          userTicket={ticket}
          previewStep={step}
        />
      </div>
    </main>
  );
}
