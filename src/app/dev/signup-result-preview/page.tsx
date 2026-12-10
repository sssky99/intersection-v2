import { notFound } from "next/navigation";
import { ResultPreview } from "./ResultPreview";

export default function Page() {
  if (process.env.NODE_ENV !== "development") notFound();
  return <ResultPreview />;
}
