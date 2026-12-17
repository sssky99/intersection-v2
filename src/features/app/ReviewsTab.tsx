"use client";

import { useEffect, useState } from "react";
import previewStyles from "./PrivateReviews.module.css";
import styles from "./ReviewsTab.module.css";

export type MeetingReview = Readonly<{
  id: string;
  photo?: string;
  title?: string;
  date?: string;
  surname: string;
  body: string;
  attendedAtReview: number;
}>;

export function ReviewsTab({ reviews }: { reviews: readonly MeetingReview[] }) {
  const [preview, setPreview] = useState<readonly MeetingReview[]>([]);
  useEffect(() => {
    let disposed = false;
    void import("@/lib/supabase/client").then(async ({ createClient }) => {
      if (disposed) return;
      const { data, error } = await createClient()
        .from("meeting_review_examples")
        .select("reviews")
        .eq("edition", "current")
        .maybeSingle();
      if (!disposed && !error && Array.isArray(data?.reviews)) {
        setPreview(data.reviews);
      }
    }).catch(() => { /* Keep published reviews if examples are unavailable. */ });
    return () => { disposed = true; };
  }, []);
  if (preview.length) return <PhotoReviews reviews={preview} />;
  return (
    <section aria-label="모임 후기" className={styles.reviews}>
      <h1>모임 후기</h1>
      {reviews.length === 0 ? (
        <p className={styles.empty}>아직 등록된 후기가 없어요.</p>
      ) : (
        <ul>
          {reviews.map(({ id, body, surname, attendedAtReview: count }) => (
            <li key={id} data-returning={count > 1}>
              <p>{body}</p>
              <div className={styles.byline}>
                <span>{surname}**</span>
                {Number.isInteger(count) && count > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <strong>{count === 1 ? "첫 참여" : count + "회 참여"}</strong>
                  </>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}


function PhotoReviews({ reviews }: { reviews: readonly MeetingReview[] }) {
  return (
    <section aria-label="모임 후기" className={previewStyles.reviews}>
      <h1>모임 후기</h1>
      <p style={{margin: "-8px 0 18px 5px", color: "#776f65", fontSize: 13, lineHeight: 1.5}}>
        카카오톡으로 받은 후기를 바탕으로 재구성했어요.
      </p>
      {reviews.length === 0 ? (
        <p className={previewStyles.empty}>아직 등록된 후기가 없어요.</p>
      ) : (
        <ul>
          {reviews.map(({ id, date, body, title, photo, surname, attendedAtReview: count }) => (
            <li key={id} data-returning={count > 1}>
              <header><img alt="" src={photo}/><div><div className={previewStyles.heading}><h2>{title}</h2><time>{date}</time></div><div className={previewStyles.byline}><span>{surname}**</span><span aria-hidden="true">·</span><strong>{count}회차 참여</strong></div></div></header><p>{body}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
