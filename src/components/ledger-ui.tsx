import { Link } from "@tanstack/react-router";
import { AlertTriangle, BookCheck } from "lucide-react";
import type { ReactNode } from "react";
import { clashLabel, hintFor } from "@/lib/ledger";
import { cn } from "@/lib/utils";

export function Shell({ children }: { children: ReactNode }) {
  const nav = "rounded-md px-3 py-2 text-sm font-medium text-navy-foreground/80 hover:text-navy-foreground";
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="bg-navy text-navy-foreground">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-3">
          <Link to="/" className="flex items-center gap-2 text-lg font-bold">
            <BookCheck className="h-6 w-6 text-highlight" aria-hidden /> Decision Ledger
          </Link>
          <nav className="flex gap-1" aria-label="Main">
            <Link to="/" className={nav} activeOptions={{ exact: true }} activeProps={{ className: "!text-highlight" }}>Home</Link>
            <Link to="/new" className={nav} activeProps={{ className: "!text-highlight" }}>New message</Link>
            <Link to="/dashboard" className={nav} activeProps={{ className: "!text-highlight" }}>Dashboard</Link>
          </nav>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">{children}</main>
      <footer className="border-t border-border bg-card">
        <p className="mx-auto max-w-6xl px-4 py-5 text-center text-xs text-muted-foreground">
          Demo with made-up data only. Workers appear as codes (e.g. W-21). The AI flags clashes; it never gives safety advice or decides.
        </p>
      </footer>
    </div>
  );
}

export function Chip({ tone, children, className }: { tone: "amber" | "green" | "red" | "grey" | "teal"; children: ReactNode; className?: string }) {
  const tones = {
    amber: "bg-highlight/20 text-highlight-ink",
    green: "bg-success/15 text-success",
    red: "bg-danger/12 text-danger",
    grey: "bg-muted text-muted-foreground",
    teal: "bg-primary/12 text-primary",
  };
  return <span className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold", tones[tone], className)}>{children}</span>;
}

export const statusTone = (s: string) => (s === "Approved" ? "green" : s === "Rejected" ? "red" : "amber");
export const confTone = (c: string) => (c === "high" ? "green" : c === "medium" ? "amber" : "grey");

export function ClashBadge({ type }: { type: string }) {
  if (!type) return null;
  return <Chip tone="teal">{clashLabel(type)}</Chip>;
}

export function ErrorBox({ code, onRetry }: { code: number | string; onRetry?: () => void }) {
  return (
    <div role="alert" className="rounded-xl border border-danger/40 bg-danger/8 p-4 text-danger">
      <p className="flex items-center gap-2 font-semibold"><AlertTriangle className="h-5 w-5" aria-hidden /> Error {code}</p>
      <p className="mt-1 text-sm">{hintFor(code)}</p>
      {onRetry && (
        <button onClick={onRetry} className="mt-3 rounded-lg bg-danger px-4 py-2 text-sm font-semibold text-danger-foreground hover:opacity-90">
          Try again
        </button>
      )}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-lg bg-muted", className)} />;
}

export function Counter({ label, value, tone }: { label: string; value: number | null; tone?: string }) {
  return (
    <div className="rounded-xl bg-card p-4 shadow-soft">
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
      {value === null ? <Skeleton className="mt-2 h-8 w-12" /> : <p className={cn("mt-1 text-3xl font-bold text-navy", tone)}>{value}</p>}
    </div>
  );
}
