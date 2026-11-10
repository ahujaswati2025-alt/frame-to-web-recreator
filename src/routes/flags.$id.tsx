import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, ShieldAlert, TriangleAlert } from "lucide-react";
import { Chip, ClashBadge, ConfidenceMeter, ErrorBox, Shell, Skeleton, StepProgress, statusTone } from "@/components/ledger-ui";
import { fetchFlags, formatIN, HttpError, replyCache, view } from "@/lib/ledger";

export const Route = createFileRoute("/flags/$id")({
  head: () => ({
    meta: [
      { title: "Clash result — The Decision Ledger" },
      { name: "description", content: "Review a flagged clash with exact quotes and record a decision." },
      { property: "og:title", content: "Clash result — The Decision Ledger" },
      { property: "og:description", content: "Review a flagged clash and record a decision." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ClashResult,
});

function QuoteText({ q, large }: { q: string; large?: boolean }) {
  return <p className={`whitespace-pre-line italic text-foreground ${large ? "text-lg" : ""}`}>“{q}”</p>;
}

function ClashResult() {
  const { id } = Route.useParams();
  const q = useQuery({ queryKey: ["flags"], queryFn: fetchFlags, staleTime: Infinity, refetchOnWindowFocus: false });
  const flag = q.data?.find((f) => f.id === id) ?? replyCache.get(id);
  const f = flag ? view(flag) : null;

  return (
    <Shell>
      <StepProgress current={2} />
      <Link to="/dashboard" className="text-sm font-medium text-primary hover:underline">
        ← Back to dashboard
      </Link>

      <div className="mt-4">
        {f ? (
          <article className="space-y-5">
            <div className="flex items-center gap-3 rounded-2xl bg-danger p-5 text-danger-foreground shadow-soft animate-slide-down">
              <TriangleAlert className="h-8 w-8 shrink-0" aria-hidden />
              <h1 className="text-2xl font-extrabold sm:text-3xl">Clash found</h1>
            </div>

            {f.critical && (
              <div className="flex items-center gap-2 rounded-xl border-2 border-danger bg-danger/10 px-4 py-3 font-bold tracking-wide text-danger">
                <ShieldAlert className="h-5 w-5 shrink-0" aria-hidden /> SAFETY-CRITICAL – only the safety officer can decide
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2 rounded-2xl bg-card p-4 shadow-soft">
              <ClashBadge type={f.clashType} />
              {f.flagNo && <Chip tone="grey">Flag #{f.flagNo}</Chip>}
              <Chip tone={statusTone(f.status)}>{f.status}</Chip>
              <ConfidenceMeter level={f.confidence} />
              {f.created && <span className="text-sm text-muted-foreground sm:ml-auto">{formatIN(f.created)}</span>}
            </div>

            <div className="relative grid gap-8 md:grid-cols-2 md:gap-12">
              <div className="rounded-2xl border-2 border-highlight bg-card p-5 shadow-soft animate-fade-up sm:p-6">
                <h2 className="mb-3 text-sm font-bold uppercase tracking-wide text-highlight-ink">What was said</h2>
                {f.newInstruction ? <QuoteText q={f.newInstruction} large /> : <p className="text-sm text-muted-foreground">—</p>}
              </div>
              <span
                className="absolute left-1/2 top-1/2 z-10 -translate-x-1/2 -translate-y-1/2 rounded-full bg-navy px-3.5 py-2.5 text-sm font-extrabold text-navy-foreground shadow-lift"
                aria-hidden
              >
                VS
              </span>
              <div className="rounded-2xl border-2 border-navy bg-card p-5 shadow-soft animate-fade-up sm:p-6">
                <h2 className="mb-3 text-sm font-bold uppercase tracking-wide text-navy">What the rule / earlier statement says</h2>
                <div className="space-y-2">
                  {f.others.length ? f.others.map((qt, i) => <QuoteText key={i} q={qt} large />) : <p className="text-sm text-muted-foreground">—</p>}
                </div>
                {f.ruleIds && <p className="mt-3 text-xs text-muted-foreground">Rule IDs: {f.ruleIds}</p>}
              </div>
            </div>

            {f.reason && (
              <div className="rounded-2xl bg-card p-5 shadow-soft sm:p-6">
                <h2 className="mb-1 font-bold text-navy">Why this is a clash</h2>
                <p className="whitespace-pre-line text-foreground">{f.reason}</p>
              </div>
            )}

            {f.status === "Open" ? (
              <Link
                to="/flags/$id_/decide"
                params={{ id: f.id }}
                className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-6 py-3.5 text-lg font-bold text-primary-foreground shadow-soft hover:opacity-90 sm:w-auto"
              >
                Make a decision <ArrowRight className="h-5 w-5" aria-hidden />
              </Link>
            ) : (
              <div className="rounded-2xl border border-border bg-card p-5 shadow-soft sm:p-6">
                <h2 className="mb-3 font-bold text-navy">Decision</h2>
                <dl className="grid gap-1.5 text-sm sm:grid-cols-[auto_1fr] sm:gap-x-4">
                  <dt className="text-muted-foreground">Decision</dt>
                  <dd>
                    <Chip tone={statusTone(f.status)}>{f.status}</Chip>
                  </dd>
                  {f.decidedBy && (
                    <>
                      <dt className="text-muted-foreground">Decided by</dt>
                      <dd>{f.decidedBy}</dd>
                    </>
                  )}
                  {f.decidedOn && (
                    <>
                      <dt className="text-muted-foreground">Decided on</dt>
                      <dd>{formatIN(f.decidedOn)}</dd>
                    </>
                  )}
                  {f.note && (
                    <>
                      <dt className="text-muted-foreground">Note</dt>
                      <dd className="whitespace-pre-line">{f.note}</dd>
                    </>
                  )}
                </dl>
              </div>
            )}
          </article>
        ) : q.isPending ? (
          <div className="space-y-4 rounded-2xl bg-card p-8 shadow-soft">
            <Skeleton className="h-7 w-1/3" />
            <Skeleton className="h-24" />
            <Skeleton className="h-16" />
          </div>
        ) : q.isError ? (
          <ErrorBox code={(q.error as HttpError).code ?? "Error"} onRetry={() => q.refetch()} />
        ) : (
          <div className="rounded-2xl bg-card p-8 text-center shadow-soft">
            <p className="font-semibold text-navy">This flag was not found in the ledger.</p>
          </div>
        )}
      </div>
    </Shell>
  );
}
