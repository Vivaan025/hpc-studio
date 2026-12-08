import Link from "next/link";
import { PROBLEMS, getProblem } from "@/data/learn";
import LessonRunner from "@/components/learn/LessonRunner";

export const dynamicParams = false;

export function generateStaticParams() {
  return PROBLEMS.map((p) => ({ slug: p.slug }));
}

export default async function LearnProblemPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const problem = getProblem(slug);
  if (!problem || problem.steps.length === 0) {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-24 text-center">
        <h1 className="font-heading text-2xl font-bold text-[#2a1c0d] mb-2">{problem ? problem.title : "Not found"}</h1>
        <p className="text-sm text-[#5e4a30] mb-4">{problem ? "This problem is still being written." : "No such problem."}</p>
        <Link href="/learn" className="text-sm text-[#967f5e] hover:text-[#5e4a30] font-mono">← Back to Learn</Link>
      </div>
    );
  }
  return <LessonRunner slug={problem.slug} />;
}
