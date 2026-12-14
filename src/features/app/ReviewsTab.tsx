import styles from "./ReviewsTab.module.css";

export type MeetingReview = Readonly<{
  id: string;
  surname: string;
  body: string;
  attendedAtReview: number;
}>;

export function ReviewsTab({ reviews }: { reviews: readonly MeetingReview[] }) {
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

