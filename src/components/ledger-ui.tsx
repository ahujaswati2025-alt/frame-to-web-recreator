import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, ArrowRight, Check, CheckCircle2, ClipboardPaste, Home, LayoutDashboard, TriangleAlert } from "lucide-react";
import type { ReactNode } from "react";
import logoAsset from "@/assets/decision-ledger-logo-new.png.asset.json";
import { clashLabel, fetchFlags, hintFor, view, type Result } from "@/lib/ledger";
import { cn } from "@/lib/utils";

export function Shell({ children, userLabel = "Neha · HR and L&D", wide = false }: { children: ReactNode; userLabel?: string; wide?: boolean }) {
  const q = useQuery({ queryKey: ["flags"], queryFn: fetchFlags, staleTime: Infinity, refetchOnWindowFocus: false, retry: 1 });
  const openCount = q.data?.map(view).filter((f) => f.status === "Open").length ?? 0;

  const nav = "rounded-full px-4 py-2 text-sm font-semibold";
  const navInactive = "text-navy-foreground/85 hover:text-navy-foreground";
  const navActive = "bg-navy-foreground text-navy hover:text-navy";
  const tab = "flex flex-col items-center gap-1 py-2.5 text-xs font-semibold text-muted-foreground";
  const badge =
    openCount > 0 ? (
      <span className="ml-1.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-highlight px-1 text-xs font-bold text-navy">
        {openCount}
      </span>
    ) : null;

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="bg-header text-navy-foreground">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3">
          <Link to="/" className="flex items-center">
            <img src={logoAsset.url} alt="Decision Ledger" className="h-[30px] w-auto md:h-9" />
          </Link>
          <nav className="ml-4 hidden items-center gap-1 md:flex" aria-label="Main">
            <Link
              to="/"
              className={nav}
              activeOptions={{ exact: true }}
              activeProps={{ className: navActive }}
              inactiveProps={{ className: navInactive }}
            >
              Home
            </Link>
            <Link
              to="/check"
              className={nav}
              activeProps={{ className: navActive }}
              inactiveProps={{ className: navInactive }}
            >
              Check a message
            </Link>
            <Link
              to="/dashboard"
              className={cn(nav, "inline-flex items-center")}
              activeProps={{ className: navActive }}
              inactiveProps={{ className: navInactive }}
            >
              Dashboard {badge}
            </Link>
          </nav>
          <span className="ml-auto text-sm text-navy-foreground/85">{userLabel}</span>
        </div>
      </header>
      <main className={wide ? "w-full flex-1 pb-20 md:pb-0" : "mx-auto w-full max-w-6xl flex-1 px-4 pb-24 pt-6 md:pb-10 md:pt-8"}>{children}</main>
      <footer className="pb-20 md:pb-0">
        <p className="mx-auto max-w-6xl px-4 py-5 text-center text-xs text-muted-foreground">
          Team Catalyst · The Decision Ledger. Demo with made-up data only. Workers appear as codes (e.g. W-21). The AI flags clashes; it never gives safety advice or makes decisions.
        </p>
      </footer>
      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card md:hidden" aria-label="Main">
        <div className="grid grid-cols-3">
          <Link to="/" activeOptions={{ exact: true }} className={tab} activeProps={{ className: "text-primary" }}>
            <Home className="h-5 w-5" aria-hidden /> Home
          </Link>
          <Link to="/check" className={tab} activeProps={{ className: "text-primary" }}>
            <ClipboardPaste className="h-5 w-5" aria-hidden /> Check a message
          </Link>
          <Link to="/dashboard" className={tab} activeProps={{ className: "text-primary" }}>
            <LayoutDashboard className="h-5 w-5" aria-hidden /> Dashboard
            {openCount > 0 && (
              <span className="absolute ml-16 -mt-1 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-highlight px-1 text-[10px] font-bold text-navy">
                {openCount}
              </span>
            )}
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
                  "flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-bold",
                  active ? "bg-navy text-navy-foreground" : done ? "bg-success text-success-foreground" : "bg-border text-muted-foreground",
                )}
                aria-current={active ? "step" : undefined}
              >
                {done ? <Check className="h-4 w-4" aria-hidden /> : n}
              </span>
              <span className={cn("text-sm font-semibold", active ? "text-navy" : "text-muted-foreground")}>{s}</span>
            </span>
            {n < steps.length && <span className={cn("mx-3 h-px flex-1", done ? "bg-success" : "bg-border")} aria-hidden />}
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
    amber: "bg-highlight/25 text-highlight-ink",
    green: "bg-success/12 text-success",
    red: "bg-danger/10 text-danger",
    grey: "bg-muted text-muted-foreground",
    teal: "bg-secondary text-secondary-foreground",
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

/**
 * The result of checking a message. Which card appears is decided by the result status
 * only: CLASH (red), CLASH_UNVERIFIED (amber), NO_CLASH (green), anything else or missing
 * (amber "could not read"). Green never appears unless the status is exactly NO_CLASH.
 */
export function ResultCard({ result, pastedText, className }: { result: Result; pastedText?: string; className?: string }) {
  if (result.status === "NO_CLASH") {
    return (
      <div
        role="status"
        className={cn(
          "flex items-center gap-3 rounded-xl border border-success/40 bg-success/10 p-5 font-semibold text-success animate-slide-down",
          className,
        )}
      >
        <CheckCircle2 className="h-6 w-6 shrink-0" aria-hidden /> No clash found. The message was saved to the ledger.
      </div>
    );
  }

  if (result.status === "CLASH_UNVERIFIED") {
    return (
      <div
        role="status"
        className={cn("rounded-2xl border-2 border-highlight bg-highlight/12 p-5 shadow-soft animate-slide-down sm:p-6", className)}
      >
        <div className="flex items-start gap-3">
          <TriangleAlert className="mt-0.5 h-7 w-7 shrink-0 text-highlight-ink" aria-hidden />
          <div className="min-w-0 space-y-3">
            <h3 className="font-display text-xl font-bold text-highlight-ink">Possible clash, needs manual review</h3>
            {pastedText && (
              <p className="whitespace-pre-line rounded-xl bg-quote p-4 text-sm italic text-foreground">"{pastedText}"</p>
            )}
            {result.summary && <p className="text-sm font-semibold text-navy">{result.summary}</p>}
            {result.reason && <p className="whitespace-pre-line text-sm text-foreground">{result.reason}</p>}
            <p className="text-sm font-semibold text-highlight-ink">
              This was logged in the ledger but not raised as a flag because its quotes could not be verified.
            </p>
            {result.safetyCritical && (
              <p className="rounded-lg bg-highlight/25 p-3 text-sm font-bold text-highlight-ink">
                This may involve a safety rule. Please check with the Safety Officer.
              </p>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (result.status === "CLASH") {
    const flag = result.flags[0];
    return (
      <div
        role="status"
        className={cn("overflow-hidden rounded-2xl border-2 border-danger bg-card shadow-soft animate-slide-down", className)}
      >
        <div className="flex flex-wrap items-center gap-3 bg-danger p-5 text-danger-foreground">
          <TriangleAlert className="h-8 w-8 shrink-0" aria-hidden />
          <div className="min-w-0">
            <h3 className="font-display text-xl font-bold sm:text-2xl">Clash found</h3>
            {result.clashType && <p className="mt-0.5 text-sm font-semibold">{clashLabel(result.clashType)}</p>}
          </div>
          {result.safetyCritical && (
            <span className="ml-auto shrink-0 rounded-full bg-danger-foreground px-3 py-1 text-xs font-bold text-danger">
              Safety-critical
            </span>
          )}
        </div>
        <div className="space-y-4 p-5 sm:p-6">
          {result.summary && <p className="font-semibold text-navy">{result.summary}</p>}
          {result.reason && (
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wide text-muted-foreground">Why this is a clash</h4>
              <p className="mt-1 whitespace-pre-line text-foreground">{result.reason}</p>
            </div>
          )}
          {result.ruleIds && (
            <p className="text-sm">
              <span className="font-bold text-navy">Rules:</span> {result.ruleIds}
            </p>
          )}
          {result.quotes.length > 0 && (
            <ul className="space-y-2">
              {result.quotes.map((q, i) => (
                <li key={i} className="whitespace-pre-line rounded-xl bg-quote p-4 italic text-foreground">
                  "{q}"
                </li>
              ))}
            </ul>
          )}
          {result.recommendedNextStep && (
            <div className="rounded-xl border border-border bg-muted p-4">
              <h4 className="text-xs font-bold uppercase tracking-wide text-muted-foreground">Recommended next step</h4>
              <p className="mt-1 font-semibold text-navy">{result.recommendedNextStep}</p>
            </div>
          )}
          {flag && (
            <Link
              to="/flags/$id"
              params={{ id: flag.id }}
              className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-primary px-6 py-3 text-base font-bold text-primary-foreground shadow-soft hover:opacity-90"
            >
              Open the clash <ArrowRight className="h-5 w-5" aria-hidden />
            </Link>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      role="alert"
      className={cn("rounded-2xl border-2 border-highlight bg-highlight/12 p-5 shadow-soft animate-slide-down sm:p-6", className)}
    >
      <div className="flex items-start gap-3">
        <TriangleAlert className="mt-0.5 h-7 w-7 shrink-0 text-highlight-ink" aria-hidden />
        <div>
          <h3 className="font-display text-xl font-bold text-highlight-ink">Could not read the result</h3>
          <p className="mt-1 text-sm text-foreground">The reply did not say whether this message clashes. Please try again.</p>
        </div>
      </div>
    </div>
  );
}
