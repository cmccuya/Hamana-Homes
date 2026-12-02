import { Suspense } from "react";
import type { Metadata } from "next";
import { NoticeLetter } from "@/components/notice-letter";

export const metadata: Metadata = {
  title: "Notice · Hamana Homes",
  description: "A notice from the Hamana Homes Residential Management Office.",
};

export default function NoticePage() {
  return (
    <Suspense fallback={<main className="portal waiting">Opening the notice…</main>}>
      <NoticeLetter />
    </Suspense>
  );
}
