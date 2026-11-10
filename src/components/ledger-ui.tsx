import { Link } from "@tanstack/react-router";
import { AlertTriangle, BookCheck, Check, ClipboardPaste, LayoutDashboard } from "lucide-react";
import type { ReactNode } from "react";
import { clashLabel, hintFor } from "@/lib/ledger";
import { cn } from "@/lib/utils";

export function Shell({ children }: { children: ReactNode }) {
  const nav = "rounded-lg px-3 py-2 text-sm font-semibold text-navy-foreground/80 hover:text-navy-foreground";
  const tab = "flex flex-col items-center gap-1 py-2.5 text-xs font-semibold text-muted-foreground";
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="bg-header text-navy-foreground shadow-soft">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-2 px-4 py-3.5">
          <Link to="/" className="flex items-center gap-2 text-lg font-extrabold tracking-tight">
            <BookCheck className="h-6 w-6 text-highlight" aria-hidden /> Decision Ledger
          </Link>
          <nav className="hidden gap-1 md:flex" aria-label="Main">
            <Link to="/" className={nav} activeOptions={{ exact: true }} activeProps={{ className: "bg-navy-foreground/10 text-highlight" }}>
              Check a message
            </Link>
            <Link to="/dashboard" className={nav} activeProps={{ className: "bg-navy-foreground/10 text-highlight" }}>
              Dashboard
            </Link>
          </nav>
        </div>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 pb-24 pt-6 md:pb-10 md:pt-8">{children}</main>
      <footer className="border-t border-border bg-card pb-20 md:pb-0">
        <p className="mx-auto max-w-5xl px-4 py-4 text-center text-xs text-muted-foreground">
          Demo with made-up data. Workers appear as codes (e.g. W-21). AI proposes. People decide.
        </p>
      </footer>
      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card md:hidden" aria-label="Main">
        <div className="grid grid-cols-2">
          <Link to="/" activeOptions={{ exact: true }} className={tab} activeProps={{ className: "text-primary" }}>
            <ClipboardPaste className="h-5 w-5" aria-hidden /> Check a message
          </Link>
          <Link to="/dashboard" className={tab} activeProps={{ className: "text-primary" }}>
            <LayoutDashboard className="h-5 w-5" aria-hidden /> Dashboard
          </Link>
        </div>
      </nav>
    </div>
  );
}

export function StepProgress({ current }: { current: 1 | 2 | 3 }) {
  const steps = ["Paste", "Clash", "Decide"];
  return (
    <ol className="mb-6 flex items-center" aria-label="Progress">
      {steps.map((s, i) => {
        const n = i + 1;
        const done = n < current;
        const active = n === current;
        return (
          <li key={s} className={cn("flex items-center", n < steps.length && "flex-1")}>
            <span className="flex items-center gap-2">
              <span
                className={cn(
                  "flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold",
                  active ? "bg-primary text-primary-foreground" : done ? "bg-success text-success-foreground" : "bg-muted text-muted-foreground",
                )}
                aria-current={active ? "step" : undefined}
              >
                {done ? <Check className="h-4 w-4" aria-hidden /> : n}
              </span>
              <span className={cn("text-sm font-semibold", active ? "text-navy" : "text-muted-foreground")}>{s}</span>
            </span>
            {n < steps.length && <span className={cn("mx-2 h-0.5 flex-1 rounded", done ? "bg-success" : "bg-border")} aria-hidden />}
          </li>
        );
      })}
    </ol>
  );
}

export function Chip({
  tone,
  children,
  className,
  title,
}: {
  tone: "amber" | "green" | "red" | "grey" | "teal";
  children: ReactNode;
  className?: string;
  title?: string | undefined;
}) {
  const tones = {
    amber: "bg-highlight/20 text-highlight-ink",
    green: "bg-success/15 text-success",
    red: "bg-danger/12 text-danger",
    grey: "bg-muted text-muted-foreground",
    teal: "bg-primary/12 text-primary",
  };
  return (
    <span title={title} className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold", tones[tone], className)}>
      {children}
    </span>
  );
}

export const statusTone = (s: string) => (s === "Approved" ? "green" : s === "Rejected" ? "red" : "amber");

const CLASH_EXPLAIN: Record<string, string> = {
  DIRECT_CONFLICT: "says the opposite of a rule or earlier instruction",
  SILENT_REVERSAL: "quietly changes an earlier decision",
  HIDDEN_DEPENDENCY: "depends on something not done yet",
};

export function ClashBadge({ type }: { type: string }) {
  if (!type) return null;
  const explain = CLASH_EXPLAIN[type];
  return (
    <Chip tone="teal" title={explain ? `${clashLabel(type)}: ${explain}` : undefined}>
      {clashLabel(type)}
    </Chip>
  );
}

export function ConfidenceMeter({ level }: { level: string }) {
  const n = level === "high" ? 3 : level === "medium" ? 2 : level === "low" ? 1 : 0;
  if (!n) return null;
  return (
    <span className="inline-flex items-center gap-1.5" title={`Confidence: ${level}`}>
      <span className="flex gap-0.5" aria-hidden>
        {[1, 2, 3].map((i) => (
          <span
            key={i}
            className={cn(
              "h-2 w-4 rounded-full",
              i <= n ? (n === 3 ? "bg-success" : n === 2 ? "bg-highlight" : "bg-muted-foreground/50") : "bg-border",
            )}
          />
        ))}
      </span>
      <span className="text-xs font-semibold capitalize text-muted-foreground">{level}</span>
    </span>
  );
}

export function ErrorBox({ code, onRetry }: { code: number | string; onRetry?: () => void }) {
  return (
    <div role="alert" className="rounded-2xl border border-danger/40 bg-danger/8 p-5 text-danger shadow-soft">
      <p className="flex items-center gap-2 font-semibold">
        <AlertTriangle className="h-5 w-5" aria-hidden /> Error {code}
      </p>
      <p className="mt-1 text-sm">{hintFor(code)}</p>
      {onRetry && (
        <button onClick={onRetry} className="mt-3 min-h-12 rounded-xl bg-danger px-5 py-2.5 text-sm font-semibold text-danger-foreground hover:opacity-90">
          Try again
        </button>
      )}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-lg bg-muted", className)} />;
}
