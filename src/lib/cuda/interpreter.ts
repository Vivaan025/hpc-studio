/*
  A tiny CUDA-subset interpreter that runs in the browser.

  It does not try to be CUDA. It executes the slice of CUDA that teaching
  kernels use (index math, if/for/while, global and __shared__ arrays,
  __syncthreads, warp shuffles, atomicAdd) for every thread of a tiny grid,
  in lockstep, and records a trace: which line each thread was on at every
  tick, and every memory read and write. The trace is what the Learn
  visualizer animates, and what the checkers inspect.

  Design notes
  - Each thread is a JS generator. It yields once per statement ("tick") and
    at barriers. A scheduler advances all threads of a block round-robin, so
    divergence is visible: threads can sit on different lines in one tick.
  - __syncthreads blocks a thread until every live thread of its block has
    arrived. __shfl_*_sync blocks until every lane of the warp has arrived.
  - Memory is Float64Array. Ints are floats that happen to be integral; the
    integer division operator is handled by checking declared types.
*/

// ───────────────────────────── Lexer ─────────────────────────────

export type TokType = "num" | "id" | "op" | "str" | "eof";
export interface Token { t: TokType; v: string; line: number; col: number; isFloat?: boolean }

const OPS = [
  "<<=", ">>=", "...", "->", "++", "--", "+=", "-=", "*=", "/=", "%=", "&=", "|=", "^=", "<<", ">>", "<=", ">=", "==", "!=", "&&", "||",
  "+", "-", "*", "/", "%", "=", "<", ">", "!", "~", "&", "|", "^", "?", ":", ",", ";", "(", ")", "[", "]", "{", "}", ".",
];

export class CudaError extends Error {
  line: number;
  constructor(msg: string, line: number) { super(msg); this.line = line; }
}

export function lex(src: string): Token[] {
  const toks: Token[] = [];
  let i = 0, line = 1, col = 1;
  const push = (t: TokType, v: string, extra?: Partial<Token>) => toks.push({ t, v, line, col, ...extra });
  while (i < src.length) {
    const ch = src[i];
    if (ch === "\n") { line++; col = 1; i++; continue; }
    if (/\s/.test(ch)) { i++; col++; continue; }
    if (ch === "/" && src[i + 1] === "/") { while (i < src.length && src[i] !== "\n") i++; continue; }
    if (ch === "/" && src[i + 1] === "*") {
      i += 2;
      while (i < src.length && !(src[i] === "*" && src[i + 1] === "/")) { if (src[i] === "\n") { line++; col = 1; } i++; }
      i += 2; continue;
    }
    if (/[0-9]/.test(ch) || (ch === "." && /[0-9]/.test(src[i + 1] ?? ""))) {
      let j = i;
      if (ch === "0" && (src[i + 1] === "x" || src[i + 1] === "X")) {
        j = i + 2; while (/[0-9a-fA-F]/.test(src[j] ?? "")) j++;
        push("num", String(parseInt(src.slice(i + 2, j), 16)));
        while (/[uUlL]/.test(src[j] ?? "")) j++;
        col += j - i; i = j; continue;
      }
      while (/[0-9.]/.test(src[j] ?? "")) j++;
      let isFloat = src.slice(i, j).includes(".");
      if (/[eE]/.test(src[j] ?? "")) { j++; if (/[+-]/.test(src[j] ?? "")) j++; while (/[0-9]/.test(src[j] ?? "")) j++; isFloat = true; }
      const text = src.slice(i, j);
      if (/[fF]/.test(src[j] ?? "")) { isFloat = true; j++; }
      while (/[uUlL]/.test(src[j] ?? "")) j++;
      push("num", text, { isFloat });
      col += j - i; i = j; continue;
    }
    if (/[A-Za-z_]/.test(ch)) {
      let j = i; while (/[A-Za-z0-9_]/.test(src[j] ?? "")) j++;
      push("id", src.slice(i, j)); col += j - i; i = j; continue;
    }
    if (ch === '"') {
      let j = i + 1; while (j < src.length && src[j] !== '"') { if (src[j] === "\\") j++; j++; }
      push("str", src.slice(i + 1, j)); col += j + 1 - i; i = j + 1; continue;
    }
    if (ch === "'") {
      let j = i + 1; while (j < src.length && src[j] !== "'") { if (src[j] === "\\") j++; j++; }
      push("num", String(src.slice(i + 1, j).charCodeAt(0))); col += j + 1 - i; i = j + 1; continue;
    }
    const op = OPS.find((o) => src.startsWith(o, i));
    if (!op) throw new CudaError(`Unexpected character '${ch}'`, line);
    push("op", op); i += op.length; col += op.length;
  }
  push("eof", "");
  return toks;
}

// ───────────────────────────── AST ─────────────────────────────

export type Expr =
  | { k: "num"; v: number; isFloat: boolean; line: number }
  | { k: "id"; name: string; line: number }
  | { k: "member"; obj: Expr; prop: string; line: number }
  | { k: "index"; arr: Expr; idx: Expr; line: number }
  | { k: "call"; callee: string; args: Expr[]; line: number }
  | { k: "unary"; op: string; e: Expr; line: number }
  | { k: "postfix"; op: string; e: Expr; line: number }
  | { k: "binary"; op: string; l: Expr; r: Expr; line: number }
  | { k: "assign"; op: string; target: Expr; value: Expr; line: number }
  | { k: "cond"; c: Expr; a: Expr; b: Expr; line: number }
  | { k: "cast"; type: string; e: Expr; line: number }
  | { k: "addr"; e: Expr; line: number };

export type Stmt =
  | { k: "decl"; type: string; shared: boolean; name: string; dims: Expr[]; init: Expr | null; line: number }
  | { k: "expr"; e: Expr; line: number }
  | { k: "if"; c: Expr; a: Stmt; b: Stmt | null; line: number }
  | { k: "for"; init: Stmt | null; c: Expr | null; step: Expr | null; body: Stmt; line: number }
  | { k: "while"; c: Expr; body: Stmt; line: number }
  | { k: "block"; body: Stmt[]; line: number }
  | { k: "return"; line: number }
  | { k: "break"; line: number }
  | { k: "continue"; line: number }
  | { k: "empty"; line: number };

const TYPES = new Set(["int", "float", "double", "unsigned", "long", "short", "char", "bool", "size_t", "void"]);
const QUALS = new Set(["const", "volatile", "__shared__", "__restrict__", "register", "static"]);

class Parser {
  toks: Token[]; p = 0;
  constructor(toks: Token[]) { this.toks = toks; }
  peek(o = 0) { return this.toks[this.p + o]; }
  next() { return this.toks[this.p++]; }
  at(v: string, t?: TokType) { const k = this.peek(); return k.v === v && (!t || k.t === t); }
  eat(v: string) { if (!this.at(v)) throw new CudaError(`Expected '${v}' but found '${this.peek().v || "end of code"}'`, this.peek().line); return this.next(); }
  isTypeStart() { const k = this.peek(); return k.t === "id" && (TYPES.has(k.v) || QUALS.has(k.v)); }

  program(): Stmt[] {
    const out: Stmt[] = [];
    while (this.peek().t !== "eof") out.push(this.stmt());
    return out;
  }

  parseType(): { type: string; shared: boolean } {
    let shared = false; const parts: string[] = [];
    while (this.peek().t === "id" && (TYPES.has(this.peek().v) || QUALS.has(this.peek().v))) {
      const v = this.next().v;
      if (v === "__shared__") shared = true; else if (!QUALS.has(v)) parts.push(v);
    }
    while (this.at("*")) this.next();
    return { type: parts.join(" ") || "int", shared };
  }

  stmt(): Stmt {
    const k = this.peek();
    if (k.t === "op" && k.v === "{") {
      this.next(); const body: Stmt[] = [];
      while (!this.at("}")) { if (this.peek().t === "eof") throw new CudaError("Missing closing '}'", k.line); body.push(this.stmt()); }
      this.next(); return { k: "block", body, line: k.line };
    }
    if (k.t === "op" && k.v === ";") { this.next(); return { k: "empty", line: k.line }; }
    if (k.t === "id") {
      if (k.v === "if") {
        this.next(); this.eat("("); const c = this.expr(); this.eat(")");
        const a = this.stmt(); let b: Stmt | null = null;
        if (this.at("else")) { this.next(); b = this.stmt(); }
        return { k: "if", c, a, b, line: k.line };
      }
      if (k.v === "for") {
        this.next(); this.eat("(");
        let init: Stmt | null = null;
        if (!this.at(";")) init = this.isTypeStart() ? this.declNoSemi() : { k: "expr", e: this.expr(), line: k.line };
        this.eat(";");
        const c = this.at(";") ? null : this.expr(); this.eat(";");
        const step = this.at(")") ? null : this.expr(); this.eat(")");
        const body = this.stmt();
        return { k: "for", init, c, step, body, line: k.line };
      }
      if (k.v === "while") {
        this.next(); this.eat("("); const c = this.expr(); this.eat(")");
        return { k: "while", c, body: this.stmt(), line: k.line };
      }
      if (k.v === "return") { this.next(); if (!this.at(";")) this.expr(); this.eat(";"); return { k: "return", line: k.line }; }
      if (k.v === "break") { this.next(); this.eat(";"); return { k: "break", line: k.line }; }
      if (k.v === "continue") { this.next(); this.eat(";"); return { k: "continue", line: k.line }; }
      if (this.isTypeStart()) { const d = this.declNoSemi(); this.eat(";"); return d; }
    }
    const e = this.expr(); this.eat(";");
    return { k: "expr", e, line: k.line };
  }

  declNoSemi(): Stmt {
    const line = this.peek().line;
    const { type, shared } = this.parseType();
    const nameTok = this.next();
    if (nameTok.t !== "id") throw new CudaError(`Expected a variable name after '${type}'`, line);
    const dims: Expr[] = [];
    while (this.at("[")) { this.next(); dims.push(this.expr()); this.eat("]"); }
    let init: Expr | null = null;
    if (this.at("=")) { this.next(); init = this.assignExpr(); }
    if (this.at(",")) throw new CudaError("Declare one variable per statement (no commas) so every value can be traced", line);
    return { k: "decl", type, shared, name: nameTok.v, dims, init, line };
  }

  expr(): Expr { return this.assignExpr(); }

  assignExpr(): Expr {
    const l = this.condExpr();
    const k = this.peek();
    if (k.t === "op" && ["=", "+=", "-=", "*=", "/=", "%=", "&=", "|=", "^=", "<<=", ">>="].includes(k.v)) {
      this.next(); const r = this.assignExpr();
      if (l.k !== "id" && l.k !== "index") throw new CudaError("Can only assign to a variable or array element", k.line);
      return { k: "assign", op: k.v, target: l, value: r, line: k.line };
    }
    return l;
  }

  condExpr(): Expr {
    const c = this.binExpr(0);
    if (this.at("?")) { const line = this.next().line; const a = this.assignExpr(); this.eat(":"); const b = this.condExpr(); return { k: "cond", c, a, b, line }; }
    return c;
  }

  static PREC: Record<string, number> = { "||": 1, "&&": 2, "|": 3, "^": 4, "&": 5, "==": 6, "!=": 6, "<": 7, ">": 7, "<=": 7, ">=": 7, "<<": 8, ">>": 8, "+": 9, "-": 9, "*": 10, "/": 10, "%": 10 };

  binExpr(minPrec: number): Expr {
    let l = this.unary();
    for (;;) {
      const k = this.peek();
      const prec = k.t === "op" ? Parser.PREC[k.v] : undefined;
      if (prec === undefined || prec < minPrec) return l;
      this.next();
      const r = this.binExpr(prec + 1);
      l = { k: "binary", op: k.v, l, r, line: k.line };
    }
  }

  unary(): Expr {
    const k = this.peek();
    if (k.t === "op" && ["-", "!", "~", "+", "++", "--"].includes(k.v)) { this.next(); return { k: "unary", op: k.v, e: this.unary(), line: k.line }; }
    if (k.t === "op" && k.v === "&") { this.next(); return { k: "addr", e: this.unary(), line: k.line }; }
    if (k.t === "op" && k.v === "(" && this.peek(1).t === "id" && TYPES.has(this.peek(1).v)) {
      this.next(); const { type } = this.parseType(); this.eat(")");
      return { k: "cast", type, e: this.unary(), line: k.line };
    }
    return this.postfix();
  }

  postfix(): Expr {
    let e = this.primary();
    for (;;) {
      const k = this.peek();
      if (k.t !== "op") return e;
      if (k.v === "[") { this.next(); const idx = this.expr(); this.eat("]"); e = { k: "index", arr: e, idx, line: k.line }; continue; }
      if (k.v === ".") { this.next(); const prop = this.next(); e = { k: "member", obj: e, prop: prop.v, line: k.line }; continue; }
      if (k.v === "++" || k.v === "--") { this.next(); e = { k: "postfix", op: k.v, e, line: k.line }; continue; }
      return e;
    }
  }

  primary(): Expr {
    const k = this.next();
    if (k.t === "num") return { k: "num", v: Number(k.v), isFloat: !!k.isFloat, line: k.line };
    if (k.t === "str") return { k: "num", v: 0, isFloat: false, line: k.line };
    if (k.t === "id") {
      if (k.v === "true") return { k: "num", v: 1, isFloat: false, line: k.line };
      if (k.v === "false") return { k: "num", v: 0, isFloat: false, line: k.line };
      if (this.at("(")) {
        this.next(); const args: Expr[] = [];
        while (!this.at(")")) { args.push(this.assignExpr()); if (this.at(",")) this.next(); else if (!this.at(")")) throw new CudaError("Expected ',' or ')' in call", k.line); }
        this.next();
        return { k: "call", callee: k.v, args, line: k.line };
      }
      return { k: "id", name: k.v, line: k.line };
    }
    if (k.t === "op" && k.v === "(") { const e = this.expr(); this.eat(")"); return e; }
    if (k.t === "eof") throw new CudaError("Unexpected end of code", k.line);
    throw new CudaError(`Unexpected '${k.v}'`, k.line);
  }
}

export function parse(src: string): Stmt[] { return new Parser(lex(src)).program(); }

// ───────────────────────────── Runtime ─────────────────────────────

export interface Dim3 { x: number; y: number; z?: number }

export interface KernelConfig {
  gridDim: Dim3;
  blockDim: Dim3;
  /** name → initial contents (copied). Scalars are plain numbers. */
  params: Record<string, number[] | number>;
  /** optional: how many lanes make up a "warp" in this toy (default 32) */
  warpSize?: number;
  maxTicks?: number;
}

export interface MemAccess { space: "global" | "shared"; name: string; idx: number; value: number; block: number }
export interface ThreadEvent {
  tid: number;            // global linear thread id
  block: number;          // linear block id
  lane: number;           // linear thread id within block
  line: number | null;    // line being executed this tick (null = done/waiting)
  status: "run" | "sync" | "shfl" | "done";
  reads: MemAccess[];
  writes: MemAccess[];
  locals: Record<string, number>;
  hazard?: string;
}
export interface Tick {
  i: number;
  events: ThreadEvent[];
  /** memory snapshot after this tick */
  global: Record<string, number[]>;
  shared: Record<string, number[]>[]; // per block
  barrier: boolean; // a __syncthreads completed in this tick
}
export interface RunResult {
  ok: boolean;
  error?: { message: string; line: number | null };
  ticks: Tick[];
  global: Record<string, number[]>;
  shared: Record<string, number[]>[];
  totalThreads: number;
  threadsPerBlock: number;
  numBlocks: number;
  blockDimX: number;
  usedShared: boolean;
  usedShuffle: boolean;
  usedSync: boolean;
  usedAtomic: boolean;
}

type Yield = { y: "tick"; line: number } | { y: "sync"; line: number } | { y: "shfl"; line: number; kind: string; value: number; arg: number; width: number; resolve: (v: number) => void };

interface Scope { vars: Map<string, { v: number; type: string; arr?: Float64Array; shared?: string }>; parent: Scope | null }

class ThreadCtx {
  tid: number; block: number; lane: number;
  tx: number; ty: number; bx: number; by: number;
  scope: Scope;
  cur!: ThreadEvent;
  steps = 0;
  constructor(tid: number, block: number, lane: number, tx: number, ty: number, bx: number, by: number, root: Scope) {
    this.tid = tid; this.block = block; this.lane = lane; this.tx = tx; this.ty = ty; this.bx = bx; this.by = by; this.scope = root;
  }
}

class BreakSig { } class ContinueSig { } class ReturnSig { }

export function runKernel(src: string, cfg: KernelConfig): RunResult {
  const base = {
    ticks: [] as Tick[], global: {} as Record<string, number[]>, shared: [] as Record<string, number[]>[],
    totalThreads: 0, threadsPerBlock: 0, numBlocks: 0, blockDimX: 1, usedShared: false, usedShuffle: false, usedSync: false, usedAtomic: false,
  };
  let prog: Stmt[];
  try { prog = parse(src); } catch (e) { const err = e as CudaError; return { ok: false, error: { message: err.message, line: err.line ?? null }, ...base }; }

  const bdx = cfg.blockDim.x, bdy = cfg.blockDim.y ?? 1, gdx = cfg.gridDim.x, gdy = cfg.gridDim.y ?? 1;
  const tpb = bdx * bdy, nb = gdx * gdy, total = tpb * nb;
  const warp = cfg.warpSize ?? 32;
  const maxTicks = cfg.maxTicks ?? 600;

  // memory
  const global = new Map<string, Float64Array>();
  const scalars = new Map<string, number>();
  for (const [k, v] of Object.entries(cfg.params)) {
    if (Array.isArray(v)) global.set(k, Float64Array.from(v)); else scalars.set(k, v);
  }
  const sharedMem: Map<string, Float64Array>[] = Array.from({ length: nb }, () => new Map());
  const sharedWriter: Map<string, Int32Array>[] = Array.from({ length: nb }, () => new Map());   // last writer lane per cell
  const sharedPhase: Map<string, Int32Array>[] = Array.from({ length: nb }, () => new Map());    // barrier phase of last write
  const blockPhase = new Int32Array(nb);
  const flags = { shared: false, shfl: false, sync: false, atomic: false };

  const snapshot = () => ({
    global: Object.fromEntries([...global].map(([k, v]) => [k, Array.from(v)])),
    shared: sharedMem.map((m) => Object.fromEntries([...m].map(([k, v]) => [k, Array.from(v)]))),
  });

  const err = (msg: string, line: number): never => { throw new CudaError(msg, line); };

  // ── evaluation ──
  function lookup(sc: Scope, name: string) { for (let s: Scope | null = sc; s; s = s.parent) { const v = s.vars.get(name); if (v) return v; } return null; }

  const isIntType = (t: string) => /int|long|short|char|unsigned|size_t|bool/.test(t);

  function* evalExpr(e: Expr, th: ThreadCtx): Generator<Yield, number, void> {
    switch (e.k) {
      case "num": return e.v;
      case "id": {
        const v = lookup(th.scope, e.name);
        if (v) { if (v.arr) err(`'${e.name}' is an array, index it with []`, e.line); return v.v; }
        if (scalars.has(e.name)) return scalars.get(e.name)!;
        if (global.has(e.name)) err(`'${e.name}' is an array, index it with []`, e.line);
        return err(`'${e.name}' is not defined`, e.line);
      }
      case "member": {
        if (e.obj.k !== "id") err("Unsupported member access", e.line);
        const o = (e.obj as { name: string }).name, p = e.prop;
        const tbl: Record<string, Record<string, number>> = {
          threadIdx: { x: th.tx, y: th.ty, z: 0 }, blockIdx: { x: th.bx, y: th.by, z: 0 },
          blockDim: { x: bdx, y: bdy, z: 1 }, gridDim: { x: gdx, y: gdy, z: 1 },
        };
        if (!tbl[o] || tbl[o][p] === undefined) err(`Unknown '${o}.${p}'`, e.line);
        return tbl[o][p];
      }
      case "index": {
        const { arr, idx, space, name } = yield* resolveIndex(e, th);
        if (idx < 0 || idx >= arr.length || !Number.isInteger(idx)) err(`Out of bounds: ${name}[${idx}] (size ${arr.length})`, e.line);
        const value = arr[idx];
        th.cur.reads.push({ space, name, idx, value, block: th.block });
        if (space === "shared") {
          const w = sharedWriter[th.block].get(name)!, ph = sharedPhase[th.block].get(name)!;
          if (w[idx] >= 0 && w[idx] !== th.lane && ph[idx] === blockPhase[th.block]) {
            th.cur.hazard = `${name}[${idx}] was written by thread ${w[idx]} and read by thread ${th.lane} with no __syncthreads() in between`;
          }
        }
        return value;
      }
      case "call": return yield* evalCall(e, th);
      case "unary": {
        if (e.op === "++" || e.op === "--") { const v = (yield* evalExpr(e.e, th)) + (e.op === "++" ? 1 : -1); yield* store(e.e, v, th, e.line); return v; }
        const v = yield* evalExpr(e.e, th);
        if (e.op === "-") return -v; if (e.op === "!") return v ? 0 : 1; if (e.op === "~") return ~v; return v;
      }
      case "postfix": { const v = yield* evalExpr(e.e, th); yield* store(e.e, v + (e.op === "++" ? 1 : -1), th, e.line); return v; }
      case "binary": {
        if (e.op === "&&") { const l = yield* evalExpr(e.l, th); if (!l) return 0; return (yield* evalExpr(e.r, th)) ? 1 : 0; }
        if (e.op === "||") { const l = yield* evalExpr(e.l, th); if (l) return 1; return (yield* evalExpr(e.r, th)) ? 1 : 0; }
        const l = yield* evalExpr(e.l, th), r = yield* evalExpr(e.r, th);
        return binop(e.op, l, r, isIntExpr(e.l, th) && isIntExpr(e.r, th), e.line);
      }
      case "assign": {
        let v = yield* evalExpr(e.value, th);
        if (e.op !== "=") {
          const old = yield* evalExpr(e.target, th);
          v = binop(e.op.slice(0, -1), old, v, isIntExpr(e.target, th) && isIntExpr(e.value, th), e.line);
        }
        yield* store(e.target, v, th, e.line);
        return v;
      }
      case "cond": { const c = yield* evalExpr(e.c, th); return c ? yield* evalExpr(e.a, th) : yield* evalExpr(e.b, th); }
      case "cast": { const v = yield* evalExpr(e.e, th); return isIntType(e.type) ? Math.trunc(v) : v; }
      case "addr": err("Pointers are not supported here (atomicAdd(&x, v) is)", e.line);
    }
    return 0;
  }

  function isIntExpr(e: Expr, th: ThreadCtx): boolean {
    switch (e.k) {
      case "num": return !e.isFloat;
      case "id": { const v = lookup(th.scope, e.name); if (v) return isIntType(v.type); if (scalars.has(e.name)) return Number.isInteger(scalars.get(e.name)!); return true; }
      case "member": return true;
      case "index": { const n = baseName(e.arr); const v = n ? lookup(th.scope, n) : null; return v ? isIntType(v.type) : false; }
      case "binary": return isIntExpr(e.l, th) && isIntExpr(e.r, th);
      case "unary": case "postfix": return isIntExpr(e.e, th);
      case "cast": return isIntType(e.type);
      case "cond": return isIntExpr(e.a, th) && isIntExpr(e.b, th);
      case "assign": return isIntExpr(e.target, th);
      case "call": return ["min", "max", "abs", "__shfl_down_sync", "__shfl_up_sync", "__shfl_xor_sync", "__shfl_sync"].includes(e.callee) ? e.args.some((a) => isIntExpr(a, th)) : false;
      default: return false;
    }
  }

  function baseName(e: Expr): string | null { return e.k === "id" ? e.name : null; }

  function binop(op: string, l: number, r: number, int: boolean, line: number): number {
    switch (op) {
      case "+": return l + r; case "-": return l - r; case "*": return l * r;
      case "/": if (r === 0) err("Division by zero", line); return int ? Math.trunc(l / r) : l / r;
      case "%": if (r === 0) err("Modulo by zero", line); return l % r;
      case "<": return l < r ? 1 : 0; case ">": return l > r ? 1 : 0; case "<=": return l <= r ? 1 : 0; case ">=": return l >= r ? 1 : 0;
      case "==": return l === r ? 1 : 0; case "!=": return l !== r ? 1 : 0;
      case "&": return l & r; case "|": return l | r; case "^": return l ^ r; case "<<": return l << r; case ">>": return l >> r;
    }
    err(`Unsupported operator '${op}'`, line);
    return 0;
  }

  function* resolveIndex(e: Extract<Expr, { k: "index" }>, th: ThreadCtx): Generator<Yield, { arr: Float64Array; idx: number; space: "global" | "shared"; name: string }, void> {
    const name = baseName(e.arr);
    if (!name) err("Only one-dimensional indexing like A[i] is supported", e.line);
    const idx = yield* evalExpr(e.idx, th);
    const local = lookup(th.scope, name!);
    if (local?.arr) return { arr: local.arr, idx, space: "shared", name: name! };
    const g = global.get(name!);
    if (!g) err(`'${name}' is not an array`, e.line);
    return { arr: g!, idx, space: "global", name: name! };
  }

  function* store(target: Expr, v: number, th: ThreadCtx, line: number): Generator<Yield, void, void> {
    if (target.k === "id") {
      const slot = lookup(th.scope, target.name);
      if (!slot) err(`'${target.name}' is not defined`, line);
      if (slot!.arr) err(`Cannot assign to array '${target.name}' directly`, line);
      slot!.v = isIntType(slot!.type) ? Math.trunc(v) : v;
      return;
    }
    if (target.k === "index") {
      const { arr, idx, space, name } = yield* resolveIndex(target, th);
      if (idx < 0 || idx >= arr.length || !Number.isInteger(idx)) err(`Out of bounds: ${name}[${idx}] (size ${arr.length})`, line);
      arr[idx] = v;
      th.cur.writes.push({ space, name, idx, value: v, block: th.block });
      if (space === "shared") { sharedWriter[th.block].get(name)![idx] = th.lane; sharedPhase[th.block].get(name)![idx] = blockPhase[th.block]; }
      return;
    }
    err("Invalid assignment target", line);
  }

  function* evalCall(e: Extract<Expr, { k: "call" }>, th: ThreadCtx): Generator<Yield, number, void> {
    const name = e.callee;
    if (name === "__syncthreads") { flags.sync = true; yield { y: "sync", line: e.line }; return 0; }
    if (name === "printf") return 0;
    if (name.startsWith("__shfl")) {
      flags.shfl = true;
      const kind = name.replace("__shfl_", "").replace("_sync", "") || "idx";
      const [, vE, aE, wE] = e.args;
      if (!vE || !aE) err(`${name} needs (mask, value, lane_or_offset)`, e.line);
      const value = yield* evalExpr(vE, th), arg = yield* evalExpr(aE, th);
      const width = wE ? yield* evalExpr(wE, th) : warp;
      let result = value;
      yield { y: "shfl", line: e.line, kind, value, arg, width, resolve: (v) => { result = v; } };
      return result;
    }
    if (name === "atomicAdd") {
      flags.atomic = true;
      const t = e.args[0];
      if (!t || t.k !== "addr") err("atomicAdd needs &target as the first argument", e.line);
      const target = (t as { e: Expr }).e;
      const old = yield* evalExpr(target, th);
      const add = yield* evalExpr(e.args[1], th);
      yield* store(target, old + add, th, e.line);
      return old;
    }
    const args: number[] = []; for (const a of e.args) args.push(yield* evalExpr(a, th));
    switch (name) {
      case "min": case "fminf": case "fmin": return Math.min(args[0], args[1]);
      case "max": case "fmaxf": case "fmax": return Math.max(args[0], args[1]);
      case "abs": case "fabsf": case "fabs": return Math.abs(args[0]);
      case "sqrtf": case "sqrt": return Math.sqrt(args[0]);
      case "expf": case "exp": return Math.exp(args[0]);
      case "logf": case "log": return Math.log(args[0]);
      case "powf": case "pow": return Math.pow(args[0], args[1]);
      case "floorf": case "floor": return Math.floor(args[0]);
      case "ceilf": case "ceil": return Math.ceil(args[0]);
      case "rsqrtf": return 1 / Math.sqrt(args[0]);
    }
    err(`Unknown function '${name}'`, e.line);
    return 0;
  }

  // ── statements ──
  function* execStmt(s: Stmt, th: ThreadCtx): Generator<Yield, void, void> {
    if (s.k !== "block" && s.k !== "empty") yield { y: "tick", line: s.line };
    switch (s.k) {
      case "empty": return;
      case "block": {
        th.scope = { vars: new Map(), parent: th.scope };
        try { for (const st of s.body) yield* execStmt(st, th); } finally { th.scope = th.scope.parent!; }
        return;
      }
      case "decl": {
        if (s.dims.length) {
          let size = 1; for (const d of s.dims) size *= yield* evalExpr(d, th);
          if (!s.shared) err(`Local arrays are not supported; did you mean __shared__ ${s.type} ${s.name}[...]?`, s.line);
          flags.shared = true;
          const sm = sharedMem[th.block];
          if (!sm.has(s.name)) { sm.set(s.name, new Float64Array(size)); sharedWriter[th.block].set(s.name, new Int32Array(size).fill(-1)); sharedPhase[th.block].set(s.name, new Int32Array(size)); }
          th.scope.vars.set(s.name, { v: 0, type: s.type, arr: sm.get(s.name)!, shared: s.name });
          return;
        }
        if (s.shared) err("Shared scalars are not supported; use a 1-element array", s.line);
        const v = s.init ? yield* evalExpr(s.init, th) : 0;
        th.scope.vars.set(s.name, { v: isIntType(s.type) ? Math.trunc(v) : v, type: s.type });
        return;
      }
      case "expr": yield* evalExpr(s.e, th); return;
      case "if": {
        const c = yield* evalExpr(s.c, th);
        if (c) yield* execStmt(s.a, th); else if (s.b) yield* execStmt(s.b, th);
        return;
      }
      case "for": {
        th.scope = { vars: new Map(), parent: th.scope };
        try {
          if (s.init) yield* execStmt(s.init, th);
          let guard = 0;
          for (;;) {
            if (s.c) { const c = yield* evalExpr(s.c, th); if (!c) break; }
            try { yield* execStmt(s.body, th); } catch (sig) { if (sig instanceof BreakSig) break; if (!(sig instanceof ContinueSig)) throw sig; }
            if (s.step) { yield { y: "tick", line: s.line }; yield* evalExpr(s.step, th); }
            if (++guard > 10000) err("Loop ran more than 10000 times; is the condition right?", s.line);
          }
        } finally { th.scope = th.scope.parent!; }
        return;
      }
      case "while": {
        let guard = 0;
        for (;;) {
          const c = yield* evalExpr(s.c, th); if (!c) break;
          try { yield* execStmt(s.body, th); } catch (sig) { if (sig instanceof BreakSig) break; if (!(sig instanceof ContinueSig)) throw sig; }
          if (++guard > 10000) err("Loop ran more than 10000 times; is the condition right?", s.line);
          yield { y: "tick", line: s.line };
        }
        return;
      }
      case "return": throw new ReturnSig();
      case "break": throw new BreakSig();
      case "continue": throw new ContinueSig();
    }
  }

  function* threadMain(th: ThreadCtx): Generator<Yield, void, void> {
    try { for (const st of prog) yield* execStmt(st, th); } catch (sig) { if (!(sig instanceof ReturnSig)) throw sig; }
  }

  // ── scheduler ──
  const threads: ThreadCtx[] = [];
  const gens: Generator<Yield, void, void>[] = [];
  let tid = 0;
  for (let by = 0; by < gdy; by++) for (let bx = 0; bx < gdx; bx++) {
    const block = by * gdx + bx;
    for (let ty = 0; ty < bdy; ty++) for (let tx = 0; tx < bdx; tx++) {
      const lane = ty * bdx + tx;
      const th = new ThreadCtx(tid++, block, lane, tx, ty, bx, by, { vars: new Map(), parent: null });
      threads.push(th); gens.push(threadMain(th));
    }
  }
  type State = { done: boolean; waiting: Yield | null; line: number | null };
  const st: State[] = threads.map(() => ({ done: false, waiting: null, line: null }));
  const ticks: Tick[] = [];
  const result = (ok: boolean, error?: { message: string; line: number | null }): RunResult => {
    const snap = snapshot();
    return { ok, error, ticks, global: snap.global, shared: snap.shared, totalThreads: total, threadsPerBlock: tpb, numBlocks: nb, blockDimX: bdx, usedShared: flags.shared, usedShuffle: flags.shfl, usedSync: flags.sync, usedAtomic: flags.atomic };
  };

  const localsOf = (th: ThreadCtx) => {
    const out: Record<string, number> = {};
    for (let s: Scope | null = th.scope; s; s = s.parent) for (const [k, v] of s.vars) if (!(k in out) && !v.arr) out[k] = v.v;
    return out;
  };

  try {
    for (let t = 0; t < maxTicks; t++) {
      if (st.every((s) => s.done)) break;
      const events: ThreadEvent[] = [];
      let barrier = false;
      for (let i = 0; i < threads.length; i++) {
        const th = threads[i], s = st[i];
        th.cur = { tid: th.tid, block: th.block, lane: th.lane, line: s.line, status: "run", reads: [], writes: [], locals: {} };
        if (s.done) { th.cur.status = "done"; th.cur.line = null; events.push(th.cur); continue; }
        if (s.waiting) { th.cur.status = s.waiting.y === "sync" ? "sync" : "shfl"; th.cur.line = s.waiting.line; th.cur.locals = localsOf(th); events.push(th.cur); continue; }
        const r = gens[i].next();
        if (r.done) { s.done = true; th.cur.status = "done"; th.cur.line = null; }
        else if (r.value.y === "tick") { s.line = r.value.line; th.cur.line = r.value.line; }
        else { s.waiting = r.value; th.cur.status = r.value.y === "sync" ? "sync" : "shfl"; th.cur.line = r.value.line; }
        th.cur.locals = localsOf(th);
        events.push(th.cur);
      }
      // resolve barriers per block
      for (let b = 0; b < nb; b++) {
        const idx = threads.map((_, i) => i).filter((i) => threads[i].block === b);
        const live = idx.filter((i) => !st[i].done);
        if (live.length && live.every((i) => st[i].waiting?.y === "sync")) {
          for (const i of live) st[i].waiting = null;
          blockPhase[b]++; barrier = true;
          // a barrier also flushes the lockstep: next tick everyone continues
        }
        // warp shuffles: group live threads by warp
        const warps = new Map<number, number[]>();
        for (const i of idx) { const w = Math.floor(threads[i].lane / warp); if (!warps.has(w)) warps.set(w, []); warps.get(w)!.push(i); }
        for (const lanes of warps.values()) {
          const liveLanes = lanes.filter((i) => !st[i].done);
          if (!liveLanes.length) continue;
          const atShfl = liveLanes.filter((i) => st[i].waiting?.y === "shfl");
          if (atShfl.length !== liveLanes.length) {
            if (atShfl.length && liveLanes.some((i) => st[i].waiting?.y === "sync")) {
              const i = atShfl[0];
              throw new CudaError("Deadlock: some lanes are at a shuffle while others are at __syncthreads()", (st[i].waiting as Yield).line);
            }
            continue;
          }
          const byLane = new Map<number, number>(); // lane within warp → value
          for (const i of atShfl) byLane.set(threads[i].lane % warp, (st[i].waiting as Extract<Yield, { y: "shfl" }>).value);
          for (const i of atShfl) {
            const w = st[i].waiting as Extract<Yield, { y: "shfl" }>;
            const me = threads[i].lane % warp;
            const width = w.width;
            const seg = Math.floor(me / width) * width;
            let src = me;
            if (w.kind === "down") src = me + w.arg; else if (w.kind === "up") src = me - w.arg; else if (w.kind === "xor") src = (me ^ w.arg); else src = seg + (w.arg % width);
            const inSeg = src >= seg && src < seg + width;
            const v = inSeg && byLane.has(src) ? byLane.get(src)! : w.value;
            w.resolve(v);
            st[i].waiting = null;
          }
        }
      }
      const snap = snapshot();
      ticks.push({ i: t, events, global: snap.global, shared: snap.shared, barrier });
      if (st.every((s) => s.done)) break;
      if (t === maxTicks - 1) throw new CudaError(`Kernel did not finish within ${maxTicks} ticks; is there an infinite loop or a __syncthreads() inside a branch?`, 0);
    }
    // deadlock check: everyone waiting, nobody done
    if (!st.every((s) => s.done)) {
      const w = st.find((s) => s.waiting);
      throw new CudaError("Deadlock: threads are waiting at __syncthreads() that not every thread reaches. Make sure __syncthreads() is outside any if that differs per thread.", w?.waiting?.line ?? 0);
    }
  } catch (e) {
    if (e instanceof CudaError) return result(false, { message: e.message, line: e.line || null });
    return result(false, { message: (e as Error).message, line: null });
  }
  return result(true);
}
