import type { Metadata } from "next";
import HistoryClient from "@/components/learn/HistoryClient";

export const metadata: Metadata = { title: "History · HPC Studio" };

export default function HistoryPage() {
  return <HistoryClient />;
}
