"use client";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, LockKeyhole, ChevronRight } from "lucide-react";
import { impressions, type Votes } from "@/lib/impressions";
import styles from "./Impressions.module.css";

type Member = { id: string; name: string; photoUrl?: string | null };

export function ImpressionForm({
  members,
  firstCount,
  votes,
  onChange,
  onBack,
  onSubmit,
  busy,
  error,
  preview = false,
  startSecond = false,
  startLast = false,
}: {
  members: Member[];
  firstCount: number;
  votes: Votes;
  onChange: (next: Votes) => void;
  onBack?: () => void;
  onSubmit: (next: Votes) => void;
  busy?: boolean;
  error?: string | null;
  preview?: boolean;
  startSecond?: boolean;
  startLast?: boolean;
}) {
  const [person, setPerson] = useState(
    startSecond || !firstCount ? -1 : startLast ? firstCount - 1 : 0,
  );
  const sheet = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (sheet.current && sheet.current.getBoundingClientRect().top < 0)
      sheet.current.scrollIntoView({ block: "start" });
  }, [person]);
  const first = person >= 0 && person < firstCount;
  const last = first && person === members.length - 1;
  const choices = votes[members[person]?.id] ?? [];
  function photo(i: number) {
    const url = members[i].photoUrl;
    return url ? { backgroundImage: "url(" + JSON.stringify(url) + ")" } : {};
  }
  function go(i: number) {
    if (busy) return;
    setPerson(i);
  }
  function back() {
    if (busy) return;
    if (person === 0 || (person === -1 && !firstCount)) onBack?.();
    else go(person === -1 ? firstCount - 1 : first ? person - 1 : -1);
  }
  function setChoices(next: number[]) {
    const updated = { ...votes };
    const id = members[person].id;
    if (next.length) updated[id] = next;
    else delete updated[id];
    onChange(updated);
  }
  function finish() {
    if (!busy) onSubmit(votes);
  }
  function save() {
    if (last) finish();
    else go(first && person + 1 < firstCount ? person + 1 : -1);
  }
  return (
    <div
      ref={sheet}
      aria-busy={busy}
      className={styles.sheet + " " + (preview ? "" : styles.live)}
    >
      {person === -1 ? (
        <>
          <header>
            {(firstCount > 0 || onBack) && (
              <button aria-label="1차로 돌아가기" onClick={() => back()}>
                <ArrowLeft size={19} />
              </button>
            )}
            2차 모임
          </header>
          <div className={styles.intro}>
            <h1>더 기억에 남는 분이 있나요?</h1>
            <p>
              두 번째 장소에서 만난 분에게도
              <br />
              좋은 인상을 남길 수 있어요.
            </p>
          </div>
          {members.slice(firstCount).map(({ name, id }, i) => {
            const index = firstCount + i;
            return (
              <button
                key={id}
                className={styles.member}
                onClick={() => go(index)}
              >
                <span style={photo(index)} />
                {name}
                <small>
                  {votes[id]?.map((id) => impressions[id][0]).join(" ")}
                </small>
                <ChevronRight size={16} />
              </button>
            );
          })}
          <button className={styles.primary} onClick={finish} disabled={busy}>
            {Object.keys(votes).some((id) =>
              members.slice(firstCount).some((m) => m.id === id),
            )
              ? "다음"
              : "건너뛰기"}{" "}
            <ArrowRight size={17} />
          </button>
        </>
      ) : (
        <>
          <header>
            {(onBack || person !== 0) && (
              <button aria-label="이전" onClick={back}>
                <ArrowLeft size={19} />
              </button>
            )}
            {first ? "1차 모임" : "2차 모임"}
            {first && (
              <small>
                {person + 1} / {firstCount}
              </small>
            )}
          </header>
          {first && (
            <div className={styles.track}>
              <div style={{ width: ((person + 1) / firstCount) * 100 + "%" }} />
            </div>
          )}
          <div className={styles.intro} key={person}>
            <span style={photo(person)} />
            <h1>{members[person].name}님은 어떤 사람이었나요?</h1>
            <p>기억에 남는 인상을 최대 3개까지 골라주세요.</p>
          </div>
          <div className={styles.grid}>
            {impressions.map(([emoji, text], i) => {
              const selected = choices.includes(i);
              return (
                <button
                  key={text}
                  aria-pressed={selected}
                  disabled={!selected && choices.length === 3}
                  onClick={() =>
                    setChoices(
                      selected
                        ? choices.filter((id) => id !== i)
                        : [...choices, i],
                    )
                  }
                >
                  <span>{emoji}</span>
                  {text}
                </button>
              );
            })}
          </div>
          <p className={styles.note}>
            <LockKeyhole size={13} /> 익명으로 전달돼요{" "}
            <b>{choices.length} / 3</b>
          </p>
          <button className={styles.primary} onClick={save} disabled={busy}>
            {last
              ? "다음"
              : choices.length
                ? first
                  ? "다음"
                  : "인상 남기기"
                : "건너뛰기"}
            <ArrowRight size={17} />
          </button>
        </>
      )}
      {busy && <p role="status">저장 중이에요</p>}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
