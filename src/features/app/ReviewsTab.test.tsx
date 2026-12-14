import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ReviewsTab } from "./ReviewsTab";
import { firstMeetingTab } from "./publishedReviews";

describe("ReviewsTab", () => {
  it("keeps friends until a review is available", () => {
    expect(firstMeetingTab([])).toBe("friends");
    expect(firstMeetingTab([{ id: "one", surname: "김", body: "본문", attendedAtReview: 1 }])).toBe("reviews");
  });

  it("keeps the empty state free of sample content and guide controls", () => {
    const html = renderToStaticMarkup(<ReviewsTab reviews={[]} />);
    expect(html).toContain("아직 등록된 후기가 없어요.");
    expect(html).not.toMatch(/<li |<button|이용 가이드/);
  });

  it("masks authors and distinguishes repeat visits without guessing missing counts", () => {
    const reviews = [1, 3, 0].map((count, i) => ({
      id: String(i), body: "본문 " + i, surname: "김", attendedAtReview: count,
    }));
    const html = renderToStaticMarkup(<ReviewsTab reviews={reviews} />);
    expect(html.match(/김\*\*/g)).toHaveLength(3);
    expect(html.match(/data-returning="true"/g)).toHaveLength(1);
    expect(html).toContain("첫 참여");
    expect(html).toContain("3회 참여");
    expect(html).not.toContain("0회 참여");
    expect(html.indexOf("본문 0")).toBeLessThan(html.indexOf("첫 참여"));
  });
});

