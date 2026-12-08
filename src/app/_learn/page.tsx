import type { Metadata } from "next";
import LearnMap from "@/components/learn/LearnMap";

export const metadata: Metadata = { title: "Learn · HPC Studio", description: "Write CUDA kernels line by line and watch every thread react as you type." };

export default function LearnPage() {
  return <LearnMap />;
}
