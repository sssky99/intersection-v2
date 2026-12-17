import { notFound } from "next/navigation";
import Demo from "./Demo";
export default function Page() {
  if (process.env.NODE_ENV !== "development") notFound();
  return <Demo />;
}
