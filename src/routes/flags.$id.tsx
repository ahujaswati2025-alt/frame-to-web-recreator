import { actionBadge } from "@/lib/message-input";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, TriangleAlert } from "lucide-react";
import { Chip, ClashBadge, ErrorBox, ResultCard, Shell, Skeleton, StepProgress, statusTone } from "@/components/ledger-ui";
import { clashLabel, fetchFlags, formatIN, HttpError, replyCache, resultCache, resultForFlag, view } from "@/lib/ledger";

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
  const r = flag ? resultForFlag(flag, resultCache.get(id)) : null;
  const ledger = flag ? view(flag) : null;
  const instruction = r ? r.statement || r.quotes[0] || "" : "";
  const ruleQuotes = r ? r.quotes.filter((qt) => qt !== instruction) : [];

  // Anything that is not a confirmed clash gets the same card the paste-in page uses.
  if (r && r.status !== "CLASH") {
    return (
      <Shell>
        <StepProgress current={2} />
        <ResultCard result={r} pastedText={r.statement} />
        <div className="mt-5">
          <Link
            to="/dashboard"
            className="inline-flex min-h-12 items-center justify-center rounded-xl border border-border bg-card px-6 py-3 text-base font-bold text-navy hover:border-navy/50"
          >
            Back to dashboard
          </Link>
        </div>
      </Shell>
    );
  }

  return (
    <Shell>
      <StepProgress current={2} />

      <div className="mt-2">
        {r && ledger ? (
          <article className="space-y-5">
            <div className="flex items-center gap-3 rounded-2xl bg-danger p-5 text-danger-foreground shadow-soft animate-slide-down">
              <TriangleAlert className="h-8 w-8 shrink-0" aria-hidden />
              <div>
                <h1 className="font-display text-xl font-bold sm:text-2xl">Clash found</h1>
                {r.safetyCritical && <p className="mt-0.5 text-sm">Safety-critical – only the safety officer can decide</p>}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <h2 className="font-display text-2xl font-bold tracking-tight text-navy sm:text-3xl">{clashLabel(r.clashType)}</h2>
              {r.safetyCritical && <Chip tone="red">Safety-critical</Chip>}
              <ClashBadge type={r.clashType} />
              {ledger.confidence && <Chip tone="green">Confidence: {ledger.confidence}</Chip>}
              <span className="text-sm text-muted-foreground">
                {[
                  ledger.flagNo ? `Flag #${ledger.flagNo}` : "",
                  ledger.created ? formatIN(ledger.created) : "",
                  ledger.status,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </span>
            </div>

            {r.summary && (
              <div className="rounded-2xl border border-border bg-card p-5 shadow-soft animate-fade-up sm:p-6">
                <h3 className="mb-1 text-xs font-bold uppercase tracking-wide text-muted-foreground">Summary</h3>
                <p className="whitespace-pre-line text-foreground">{r.summary}</p>
              </div>
            )}

            <div className="grid gap-5 md:grid-cols-2">
              <div className="rounded-2xl border-2 border-danger bg-card p-5 shadow-soft animate-fade-up sm:p-6">
                <h3 className="mb-1 text-xs font-bold uppercase tracking-wide text-danger">What was said · New instruction</h3>
                <div className="mt-3 space-y-2">
                  {instruction ? <QuoteBox q={instruction} /> : <p className="text-sm text-muted-foreground">—</p>}
                </div>
              </div>
              <div className="rounded-2xl border border-border bg-card p-5 shadow-soft animate-fade-up sm:p-6">
                <h3 className="mb-1 text-xs font-bold uppercase tracking-wide text-muted-foreground">
                  What the rule says{r.ruleIds ? ` · ${r.ruleIds}` : ""}
                </h3>
                <div className="mt-3 space-y-2">
                  {ruleQuotes.length ? (
                    ruleQuotes.map((qt, i) => <QuoteBox key={i} q={qt} />)
                  ) : (
                    <p className="text-sm text-muted-foreground">—</p>
                  )}
                </div>
              </div>
            </div>

            {r.reason && (
              <div className="rounded-2xl border border-border bg-card p-5 shadow-soft sm:p-6">
                <h3 className="mb-1 font-display text-lg font-bold text-navy">Why this is a clash</h3>
                <p className="whitespace-pre-line text-foreground">{r.reason}</p>
              </div>
            )}

            {r.recommendedNextStep && (
              <div className="rounded-2xl border border-border bg-muted p-5 shadow-soft sm:p-6">
                <h3 className="mb-1 text-xs font-bold uppercase tracking-wide text-muted-foreground">Recommended next step</h3>
                <p className="font-semibold text-navy">{r.recommendedNextStep}</p>
              </div>
            )}

            <div className="flex flex-wrap gap-3">
              {ledger.status === "Open" && (
                <Link
                  to="/flags/$id/decide"
                  params={{ id: ledger.id }}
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

            {ledger.status !== "Open" && (
              <div className="rounded-2xl border border-border bg-card p-5 shadow-soft sm:p-6">
                <h3 className="mb-3 font-display text-lg font-bold text-navy">Decision</h3>
                <dl className="grid gap-1.5 text-sm sm:grid-cols-[auto_1fr] sm:gap-x-4">
                  <dt className="text-muted-foreground">Decision</dt>
                  <dd>
                    <Chip tone={statusTone(ledger.status)}>{ledger.status}</Chip>
                  </dd>
                  <dt className="text-muted-foreground">Action</dt>
                  <dd>
                    <Chip tone="teal">{actionBadge(ledger.status, ledger.note ?? "")}</Chip>
                  </dd>
                  {ledger.decidedBy && (
                    <>
                      <dt className="text-muted-foreground">Decided by</dt>
                      <dd>{ledger.decidedBy}</dd>
                    </>
                  )}
                  {ledger.decidedOn && (
                    <>
                      <dt className="text-muted-foreground">Decided on</dt>
                      <dd>{formatIN(ledger.decidedOn)}</dd>
                    </>
                  )}
                  {ledger.note && (
                    <>
                      <dt className="text-muted-foreground">Note</dt>
                      <dd className="whitespace-pre-line">{ledger.note}</dd>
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
