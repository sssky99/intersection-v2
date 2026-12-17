"use client";
import { useState, useEffect } from "react";
import {
  BookOpen,
  Sparkles,
  Ticket,
  MessageCircle,
  ChevronRight,
} from "lucide-react";
import { PreferenceProfileTab } from "@/features/app/PreferenceProfileTab";
import { ImpressionCard } from "@/features/feedback/ImpressionProfile";
import { ImpressionForm } from "@/features/feedback/ImpressionForm";
import type { Votes } from "@/lib/impressions";
import styles from "@/features/feedback/Impressions.module.css";
import { previewProfile } from "./sample";
const previous = [7, 9, 0, 4, 5, 0, 6, 0, 0, 0, 0, 0];
const received = [1, 2, 0, 0, 0, 0, 2, 0, 1, 0, 0, 0];
const names = ["민성", "지우", "수현", "준호", "윤서", "도현", "유진", "정우"];
const firstCount = 4;
const tabs = ["공개 전", "공개 후", "1차 인상", "2차 인상"];
const hour = 3600000;

const members = names.map((name, i) => ({
  id: String(i),
  name,
  photoUrl: `/images/meeting-matches/dinner-${i < 6 ? "boardgame" : "cocktail"}/other-members/member-${(i % 6) + 1}.jpg`,
}));
export default function Preview() {
  const [profile, setProfile] =
    useState<import("@/types/profile").ProfileRow>(previewProfile);
  const [tab, setTab] = useState(0);

  const [votes, setVotes] = useState<Votes>({});
  const [done, setDone] = useState(false);
  const [now, setNow] = useState(0);
  useEffect(() => setNow(Date.now()), []);
  const date = new Date(now + 9 * hour).toISOString().slice(0, 10);
  const deadline = Date.parse(date + "T12:00:00+09:00") + 24 * hour;
  const show = (next: number) => {
    setTab(next);
    setNow(Date.now());
  };
  return (
    <main className={styles.preview}>
      <nav aria-label="미리보기 화면">
        {tabs.map((text, i) => (
          <button key={text} aria-pressed={tab === i} onClick={() => show(i)}>
            {text}
          </button>
        ))}
      </nav>
      <div className={tab < 2 ? styles.profile : undefined}>
        {tab < 2 ? (
          <>
            <PreferenceProfileTab
              profile={profile}
              previewMode
              loggingOut={false}
              logoutError={null}
              onProfileUpdated={setProfile}
              onLogout={async () => setProfile(previewProfile)}
            >
              {now > 0 && (
                <ImpressionCard
                  key={tab}
                  data={{
                    serverNow: new Date(now).toISOString(),
                    releaseAt:
                      tab === 1 ? null : new Date(deadline).toISOString(),
                    totals: Object.fromEntries(
                      previous.map((v, i) => [
                        i,
                        v + (tab === 1 ? received[i] : 0),
                      ]),
                    ),
                    recent:
                      tab === 1 ? Object.fromEntries(received.entries()) : {},
                  }}
                />
              )}
              <button className={styles.link} onClick={() => show(2)}>
                {done ? "남긴 인상 다시 보기" : "나도 인상 남기기"}
                <ChevronRight size={16} />
              </button>
            </PreferenceProfileTab>
            <div className={styles.dock} aria-hidden>
              <span>
                <BookOpen />
                후기
              </span>
              <span>
                <Sparkles />
                신청
              </span>
              <span>
                <Ticket />
                티켓
              </span>
              <span>
                <MessageCircle />
                채팅
              </span>
            </div>
          </>
        ) : (
          <ImpressionForm
            key={tab}
            preview
            startSecond={tab === 3}
            members={members}
            firstCount={firstCount}
            votes={votes}
            onChange={setVotes}
            onBack={() => show(0)}
            onSubmit={() => {
              setDone(true);
              show(0);
            }}
          />
        )}
      </div>
    </main>
  );
}
