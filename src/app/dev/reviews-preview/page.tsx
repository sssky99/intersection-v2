import { notFound } from "next/navigation";
import { MobileFrame } from "@/components/MobileFrame";
import { ReviewsTab } from "@/features/app/ReviewsTab";

export default async function ReviewsPreviewPage() {
  if (process.env.NODE_ENV !== "development") notFound();
  const { previewReviews } = await import("@/features/app/reviews.preview");
  return (
    <MobileFrame>
      <ReviewsTab reviews={previewReviews} />
    </MobileFrame>
  );
}

