"use client";

import { useRef, useMemo } from "react";

/*
  Minimal code editor: a transparent <textarea> over a highlighted <pre>.
  No dependencies, keeps the bundle small, and lets us paint "this line is
  executing" and "this line errored" directly behind the learner's text.
*/

const KEYWORDS = new Set(["if", "else", "for", "while", "return", "break", "continue", "do", "switch", "case"]);
const TYPES = new Set(["int", "float", "double", "unsigned", "long", "short", "char", "bool", "void", "const", "__shared__", "__global__", "__device__"]);
const BUILTINS = new Set(["threadIdx", "blockIdx", "blockDim", "gridDim", "__syncthreads", "__shfl_down_sync", "__shfl_up_sync", "__shfl_xor_sync", "__shfl_sync", "atomicAdd", "min", "max", "sqrtf", "fabsf"]);

function escapeHtml(s: string) { return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }

function highlightLine(line: string): string {
  // comments
  const ci = line.indexOf("//");
  const codePart = ci >= 0 ? line.slice(0, ci) : line;
  const comment = ci >= 0 ? line.slice(ci) : "";
  const tokens = codePart.split(/(\b[A-Za-z_][A-Za-z0-9_]*\b|\b\d+(?:\.\d+)?f?\b)/g);
  const out = tokens.map((t) => {
    if (!t) return "";
    if (KEYWORDS.has(t)) return `<span style="font-weight:700;color:#2a1c0d">${t}</span>`;
    if (TYPES.has(t)) return `<span style="color:#5e4a30;font-weight:600">${t}</span>`;
    if (BUILTINS.has(t)) return `<span style="color:#41301c;font-weight:600">${t}</span>`;
    if (/^\d/.test(t)) return `<span style="color:#765f41">${t}</span>`;
    return escapeHtml(t);
  }).join("");
  return out + (comment ? `<span style="color:#967f5e;font-style:italic">${escapeHtml(comment)}</span>` : "");
}

interface Props {
  value: string;
  onChange: (v: string) => void;
  activeLines?: Set<number>;   // 1-based lines executing at the current tick
  errorLine?: number | null;
  readOnly?: boolean;
  minRows?: number;
}

export default function CodeEditor({ value, onChange, activeLines, errorLine, readOnly, minRows = 8 }: Props) {
  const preRef = useRef<HTMLPreElement>(null);
  const lines = useMemo(() => value.split("\n"), [value]);
  const rows = Math.max(minRows, lines.length + 1);

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Tab") {
      e.preventDefault();
      const ta = e.currentTarget;
      const s = ta.selectionStart, en = ta.selectionEnd;
      const next = value.slice(0, s) + "    " + value.slice(en);
      onChange(next);
      requestAnimationFrame(() => { ta.selectionStart = ta.selectionEnd = s + 4; });
    }
    if (e.key === "Enter") {
      // keep indentation
      const ta = e.currentTarget;
      const s = ta.selectionStart;
      const lineStart = value.lastIndexOf("\n", s - 1) + 1;
      const indent = (value.slice(lineStart, s).match(/^\s*/) ?? [""])[0];
      const extra = value.slice(lineStart, s).trimEnd().endsWith("{") ? "    " : "";
      if (indent || extra) {
        e.preventDefault();
        const ins = "\n" + indent + extra;
        onChange(value.slice(0, s) + ins + value.slice(ta.selectionEnd));
        requestAnimationFrame(() => { ta.selectionStart = ta.selectionEnd = s + ins.length; });
      }
    }
  };

  return (
    <div className="relative border border-[#dccfb2] bg-[#f7f0e1] font-mono text-[12.5px] leading-[1.7]">
      <pre
        ref={preRef}
        aria-hidden
        className="absolute inset-0 m-0 overflow-hidden whitespace-pre pointer-events-none"
      >
        {lines.map((ln, i) => {
          const n = i + 1;
          const active = activeLines?.has(n);
          const error = errorLine === n;
          return (
            <div
              key={i}
              className={`flex ${error ? "bg-[#f3d9cf]" : active ? "bg-[#ebe0ca]" : ""}`}
              style={{ borderLeft: `3px solid ${error ? "#b9452b" : active ? "#2a1c0d" : "transparent"}` }}
            >
              <span className={`w-9 shrink-0 text-right pr-3 select-none text-[10px] ${active || error ? "text-[#2a1c0d] font-semibold" : "text-[#bfad88]"}`} style={{ lineHeight: "inherit" }}>{n}</span>
              <span className="pr-3" dangerouslySetInnerHTML={{ __html: highlightLine(ln) || "&nbsp;" }} />
            </div>
          );
        })}
      </pre>
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={onKeyDown}
        onScroll={(e) => { if (preRef.current) { preRef.current.scrollTop = e.currentTarget.scrollTop; preRef.current.scrollLeft = e.currentTarget.scrollLeft; } }}
        spellCheck={false}
        autoCapitalize="off"
        autoCorrect="off"
        readOnly={readOnly}
        rows={rows}
        className="relative block w-full bg-transparent text-transparent caret-[#2a1c0d] outline-none resize-none whitespace-pre overflow-auto selection:bg-[#cbbb98]/60"
        style={{ paddingLeft: "calc(2.25rem + 3px)", paddingRight: "0.75rem", lineHeight: "inherit", font: "inherit" }}
        aria-label="Kernel body"
      />
    </div>
  );
}
