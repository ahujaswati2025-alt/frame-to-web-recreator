import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, CheckCircle2, TriangleAlert } from "lucide-react";
import { Chip, ClashBadge, ErrorBox, Shell, Skeleton, StepProgress, statusTone } from "@/components/ledger-ui";
import { clashLabel, fetchFlags, formatIN, HttpError, replyCache, view } from "@/lib/ledger";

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

function QuoteBox({ q }: { q: string }) {
  return <p className="whitespace-pre-line rounded-xl bg-quote p-4 italic text-foreground">"{q}"</p>;
}

function ClashResult() {
  const { id } = Route.useParams();
  const q = useQuery({ queryKey: ["flags"], queryFn: fetchFlags, staleTime: Infinity, refetchOnWindowFocus: false });
  const flag = q.data?.find((f) => f.id === id) ?? replyCache.get(id);
  const f = flag ? view(flag) : null;
  const hasClash = f ? !!f.clashType : false;

  return (
    <Shell>
      <StepProgress current={2} />

      <div className="mt-2">
        {f ? (
          <article className="space-y-5">
            {hasClash ? (
              <div className="flex items-center gap-3 rounded-2xl bg-danger p-5 text-danger-foreground shadow-soft animate-slide-down">
                <TriangleAlert className="h-8 w-8 shrink-0" aria-hidden />
                <div>
                  <h1 className="font-display text-xl font-bold sm:text-2xl">Clash found</h1>
                  {f.critical && <p className="mt-0.5 text-sm">Safety-critical – only the safety officer can decide</p>}
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-3 rounded-2xl bg-success p-5 text-success-foreground shadow-soft animate-slide-down">
                <CheckCircle2 className="h-8 w-8 shrink-0" aria-hidden />
                <h1 className="font-display text-xl font-bold sm:text-2xl">No clash found</h1>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <h2 className="font-display text-2xl font-bold tracking-tight text-navy sm:text-3xl">
                {hasClash ? clashLabel(f.clashType) : "Message saved to the ledger"}
              </h2>
              {f.critical && <Chip tone="red">Safety-critical</Chip>}
              <ClashBadge type={f.clashType} />
              {f.confidence && <Chip tone="green">Confidence: {f.confidence}</Chip>}
              <span className="text-sm text-muted-foreground">
                {[
                  f.flagNo ? `Flag #${f.flagNo}` : "",
                  f.created ? formatIN(f.created) : "",
                  f.status,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </span>
            </div>

            <div className="grid gap-5 md:grid-cols-2">
              <div className="rounded-2xl border-2 border-danger bg-card p-5 shadow-soft animate-fade-up sm:p-6">
                <h3 className="mb-1 text-xs font-bold uppercase tracking-wide text-danger">What was said · New instruction</h3>
                <div className="mt-3 space-y-2">
                  {f.newInstruction ? <QuoteBox q={f.newInstruction} /> : <p className="text-sm text-muted-foreground">—</p>}
                </div>
              </div>
              <div className="rounded-2xl border border-border bg-card p-5 shadow-soft animate-fade-up sm:p-6">
                <h3 className="mb-1 text-xs font-bold uppercase tracking-wide text-muted-foreground">
                  What the rule says{f.ruleIds ? ` · ${f.ruleIds}` : ""}
                </h3>
                <div className="mt-3 space-y-2">
                  {f.others.length ? (
                    f.others.map((qt, i) => <QuoteBox key={i} q={qt} />)
                  ) : f.statement && f.statement !== f.newInstruction ? (
                    <QuoteBox q={f.statement} />
                  ) : (
                    <p className="text-sm text-muted-foreground">—</p>
                  )}
                </div>
              </div>
            </div>

            {f.reason && (
              <div className="rounded-2xl border border-border bg-card p-5 shadow-soft sm:p-6">
                <h3 className="mb-1 font-display text-lg font-bold text-navy">Why this is a clash</h3>
                <p className="whitespace-pre-line text-foreground">{f.reason}</p>
              </div>
            )}

            <div className="flex flex-wrap gap-3">
              {f.status === "Open" && hasClash && (
                <Link
                  to="/flags/$id/decide"
                  params={{ id: f.id }}
                  className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-primary px-6 py-3 text-base font-bold text-primary-foreground shadow-soft hover:opacity-90"
                >
                  Make a decision <ArrowRight className="h-5 w-5" aria-hidden />
                </Link>
              )}
              <Link
                to="/dashboard"
                className="inline-flex min-h-12 items-center justify-center rounded-xl border border-border bg-card px-6 py-3 text-base font-bold text-navy hover:border-navy/50"
              >
                Back to dashboard
              </Link>
            </div>

            {f.status !== "Open" && (
              <div className="rounded-2xl border border-border bg-card p-5 shadow-soft sm:p-6">
                <h3 className="mb-3 font-display text-lg font-bold text-navy">Decision</h3>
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
          <div className="space-y-4 rounded-2xl border border-border bg-card p-8 shadow-soft">
            <Skeleton className="h-7 w-1/3" />
            <Skeleton className="h-24" />
            <Skeleton className="h-16" />
          </div>
        ) : q.isError ? (
          <ErrorBox code={(q.error as HttpError).code ?? "Error"} onRetry={() => q.refetch()} />
        ) : (
          <div className="rounded-2xl border border-border bg-card p-8 text-center shadow-soft">
            <p className="font-semibold text-navy">This flag was not found in the ledger.</p>
          </div>
        )}
      </div>
    </Shell>
  );
}
