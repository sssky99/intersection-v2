import { notFound } from "next/navigation";
import { CalendarPreview } from "./CalendarPreview";

export default function Page() {
  if (process.env.NODE_ENV !== "development") notFound();
  return <CalendarPreview />;
}
