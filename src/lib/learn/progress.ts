/*
  Learner progress, stored in localStorage (the site is static, no accounts).
  Every read/write is wrapped so the page still works with storage blocked.
*/

export interface ProblemProgress {
  startedAt: string;
  completedAt?: string;
  completed: string[];              // step ids done, in order
  code: Record<string, string>;     // step id → last code
}
export interface Progress { v: 1; problems: Record<string, ProblemProgress> }

const KEY = "hpc-learn-progress-v1";
const EVT = "hpc-learn-progress";

export function loadProgress(): Progress {
  try {
    const raw = typeof window !== "undefined" ? window.localStorage.getItem(KEY) : null;
    if (raw) { const p = JSON.parse(raw) as Progress; if (p && p.v === 1 && p.problems) return p; }
  } catch { /* storage blocked */ }
  return { v: 1, problems: {} };
}

export function saveProgress(p: Progress) {
  try { window.localStorage.setItem(KEY, JSON.stringify(p)); window.dispatchEvent(new Event(EVT)); } catch { /* ignore */ }
}

export function onProgressChange(cb: () => void) {
  if (typeof window === "undefined") return () => {};
  window.addEventListener(EVT, cb); window.addEventListener("storage", cb);
  return () => { window.removeEventListener(EVT, cb); window.removeEventListener("storage", cb); };
}

export function getProblemProgress(slug: string): ProblemProgress | undefined { return loadProgress().problems[slug]; }

export function saveStepCode(slug: string, stepId: string, code: string) {
  const p = loadProgress();
  const pp = p.problems[slug] ?? { startedAt: new Date().toISOString(), completed: [], code: {} };
  pp.code[stepId] = code;
  p.problems[slug] = pp;
  saveProgress(p);
}

export function markStepComplete(slug: string, stepId: string, code: string, totalSteps: number) {
  const p = loadProgress();
  const pp = p.problems[slug] ?? { startedAt: new Date().toISOString(), completed: [], code: {} };
  pp.code[stepId] = code;
  if (!pp.completed.includes(stepId)) pp.completed.push(stepId);
  if (pp.completed.length >= totalSteps && !pp.completedAt) pp.completedAt = new Date().toISOString();
  p.problems[slug] = pp;
  saveProgress(p);
}

export function resetProblem(slug: string) {
  const p = loadProgress(); delete p.problems[slug]; saveProgress(p);
}

export function exportProgress(): string { return JSON.stringify(loadProgress(), null, 2); }

export function importProgress(json: string): boolean {
  try {
    const p = JSON.parse(json) as Progress;
    if (!p || p.v !== 1 || typeof p.problems !== "object") return false;
    saveProgress(p); return true;
  } catch { return false; }
}

export function isProblemDone(p: Progress, slug: string, totalSteps: number) {
  const pp = p.problems[slug]; return !!pp && totalSteps > 0 && pp.completed.length >= totalSteps;
}
