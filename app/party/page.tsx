import type { Metadata } from "next";
import { Invitation } from "@/components/invitation";

export const metadata: Metadata = {
  title: "Thanksgiving & Year-End Party · Hamana Homes",
  description:
    "Hamana Homes invites every household to the Thanksgiving and year-end party at the Club House on December 19 at 6:00 PM.",
};

export default function PartyPage() {
  return <Invitation />;
}
