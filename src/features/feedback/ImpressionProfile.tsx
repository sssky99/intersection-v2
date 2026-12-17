"use client";
import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { LockKeyhole, MailOpen } from "lucide-react";
import { impressions } from "@/lib/impressions";
import styles from "./Impressions.module.css";

export function Clock({ seconds }: { seconds: number }) {
  const reduced = useReducedMotion();
  const values = [
    Math.floor(seconds / 3600),
    Math.floor(seconds / 60) % 60,
    seconds % 60,
  ];
  const units = ["시간", "분", "초"];
  return (
    <div
      className={styles.clock}
      role="timer"
      aria-label={values.map((v, i) => v + units[i]).join(" ")}
    >
      {values.map((value, i) => (
        <div key={units[i]} aria-hidden>
          <span className={styles.digits}>
            {String(value)
              .padStart(2, "0")
              .split("")
              .map((digit, place) => (
                <span className={styles.wheel} key={place}>
                  <AnimatePresence initial={false}>
                    <motion.span
                      key={digit}
                      initial={{ y: "-100%", rotateX: 65, opacity: 0 }}
                      animate={{ y: "0%", rotateX: 0, opacity: 1 }}
                      exit={{ y: "100%", rotateX: -65, opacity: 0 }}
                      transition={{
                        duration: reduced ? 0 : 0.46,
                        ease: [0.22, 0.75, 0.26, 1],
                      }}
                    >
                      {digit}
                    </motion.span>
                  </AnimatePresence>
                </span>
              ))}
          </span>
          <small>{units[i]}</small>
        </div>
      ))}
    </div>
  );
}

type Summary = {
  serverNow: string;
  releaseAt: string | null;
  totals: Record<string, number>;
  recent: Record<string, number>;
};

export function LiveImpressions() {
  const [data, setData] = useState<Summary | null>(null);
  const [retry, setRetry] = useState(0);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    const refresh = () => setRetry((i) => i + 1);
    fetch("/api/profile/impressions", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw Error();
        const result: Summary = await response.json();
        if (!active) return;
        setData(result);
        setFailed(false);
        const delay =
          Date.parse(result.releaseAt ?? "") - Date.parse(result.serverNow);
        if (delay > 0) timer = setTimeout(refresh, delay + 150);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    window.addEventListener("focus", refresh);
    return () => {
      active = false;
      clearTimeout(timer);
      window.removeEventListener("focus", refresh);
    };
  }, [retry]);
  if (failed)
    return (
      <button className={styles.empty} onClick={() => setRetry((i) => i + 1)}>
        인상을 불러오지 못했어요. 다시 시도하기
      </button>
    );
  return data ? <ImpressionCard key={data.serverNow} data={data} /> : null;
}

export function ImpressionCard({ data }: { data: Summary }) {
  const deadline = Date.parse(data.releaseAt ?? "");
  const initial = Date.parse(data.serverNow);
  const open = !(deadline > initial);
  const [now, setNow] = useState(initial);
  useEffect(() => {
    if (open) return;
    const start = Date.now();
    const interval = setInterval(
      () => setNow(initial + Date.now() - start),
      1000,
    );
    return () => clearInterval(interval);
  }, [initial, open]);
  const seconds = Math.max(0, Math.ceil((deadline - now) / 1000));
  const label = deadline
    ? new Intl.DateTimeFormat("ko-KR", {
        month: "long",
        day: "numeric",
        timeZone: "Asia/Seoul",
      }).format(deadline)
    : "";
  const received = impressions.map((_, i) => data.recent[i] ?? 0);
  const totals = impressions
    .map((_, id) => ({ id, count: data.totals[id] ?? 0 }))
    .filter((item) => item.count)
    .sort((a, b) => b.count - a.count);
  return (
    <>
      <h2 className={styles.title}>함께한 사람들이 기억하는 나</h2>
      {(!open || received.some(Boolean)) && (
        <section className={styles.hero} key={String(open)}>
          {open ? (
            <>
              <h3>
                <MailOpen size={17} strokeWidth={1.5} />
                새로운 인상이 도착했어요
              </h3>
              <div className={styles.gifts}>
                {received.map(
                  (count, id) =>
                    count > 0 && (
                      <span
                        key={id}
                        role="img"
                        aria-label={`${impressions[id][1]} +${count}`}
                      >
                        {impressions[id][0]}
                        <b>+{count}</b>
                      </span>
                    ),
                )}
              </div>
              <p>이번 모임에서 받은 인상을 아래에 더했어요.</p>
            </>
          ) : (
            <>
              <h3>
                <LockKeyhole size={16} strokeWidth={1.6} />
                이번 모임의 인상 공개까지
              </h3>
              {deadline > 0 && <Clock seconds={seconds} />}
              <p>{label} 낮 12시에 열려요.</p>
            </>
          )}
        </section>
      )}
      <div className={styles.caption}>
        지금까지 받은 인상 <small>나만 볼 수 있어요</small>
      </div>
      {totals.map(({ id, count }) => (
        <div key={id} className={styles.row}>
          <span>{impressions[id][0]}</span>
          {impressions[id][1]}
          {open && received[id] > 0 && <em>+{received[id]}</em>}
          <b>{count}</b>
        </div>
      ))}

      {!totals.length && (
        <p className={styles.empty}>모임에서 받은 인상이 여기에 쌓여요.</p>
      )}
    </>
  );
}
