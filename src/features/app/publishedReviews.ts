import type { MeetingReview } from "./ReviewsTab";

// Only reviewed, public display fields belong here. Never import development fixtures.
export const publishedReviews: readonly MeetingReview[] = [];

export function firstMeetingTab(reviews: readonly MeetingReview[]): "friends" | "reviews" {
  return reviews.length > 0 ? "reviews" : "friends";
}
