import type { Metadata } from "next";
import { VillageHome } from "@/components/village-home";

export const metadata: Metadata = {
  title: "Hamana Homes",
  description: "Hamana Homes in Sto. Rosario, Magalang. Notices, your household, and the club house.",
};

export default function Home() {
  return <VillageHome />;
}
