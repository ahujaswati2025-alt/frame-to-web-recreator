import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { ArrowRight, CheckCircle2, CircleAlert, OctagonX, PartyPopper, RefreshCw, ShieldAlert } from "lucide-react";
import { Chip, ClashBadge, ConfidenceMeter, ErrorBox, Shell, Skeleton, statusTone } from "@/components/ledger-ui";
import { CLASH_LABELS, fetchFlags, formatIN, HttpError, view, type FlagView } from "@/lib/ledger";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/dashboard")({
  head: () => ({
    meta: [
      { title: "Dashboard — The Decision Ledger" },
      { name: "description", content: "Open clashes and decision history from the ledger." },
      { property: "og:title", content: "Dashboard — The Decision Ledger" },
      { property: "og:description", content: "Open clashes and decision history from the ledger." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Dashboard,
});

const time = (s: string) => new Date(s).getTime() || 0;
const short = (s: string) => (s.length > 90 ? s.slice(0, 90) + "…" : s);

function Dashboard() {
  const q = useQuery({
    queryKey: ["flags"],
    queryFn: fetchFlags,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  const [tab, setTab] = useState<"open" | "history">("open");
  const [search, setSearch] = useState("");
  const [type, setType] = useState("");
  const all = useMemo(() => q.data?.map(view) ?? null, [q.data]);

  const rows = useMemo(() => {
    if (!all) return [];
    const s = search.trim().toLowerCase();
    let r = all.filter((f) => (tab === "open" ? f.status === "Open" : f.status === "Approved" || f.status === "Rejected"));
    if (type) r = r.filter((f) => f.clashType === type);
    if (s) r = r.filter((f) => (f.rawQuotes + " " + f.statement + " " + f.reason).toLowerCase().includes(s));
    return r.sort((a, b) =>
      tab === "open" && a.critical !== b.critical ? (a.critical ? -1 : 1) : time(b.created) - time(a.created),
    );
  }, [all, tab, search, type]);

  const open = all?.filter((f) => f.status === "Open");
  const count = (st: string) => (all ? all.filter((f) => f.status === st).length : null);

  const tiles = [
    { label: "Open clashes", value: open ? open.length : null, icon: CircleAlert, cls: "bg-highlight/15 text-highlight-ink" },
    { label: "Safety-critical open", value: open ? open.filter((f) => f.critical).length : null, icon: ShieldAlert, cls: "bg-danger/12 text-danger" },
    { label: "Approved", value: count("Approved"), icon: CheckCircle2, cls: "bg-success/12 text-success" },
    { label: "Rejected", value: count("Rejected"), icon: OctagonX, cls: "bg-navy/10 text-navy" },
  ];

  return (
    <Shell>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-navy sm:text-4xl">Dashboard</h1>
          {q.dataUpdatedAt > 0 && (
            <p className="mt-1 text-xs text-muted-foreground">Last refreshed: {formatIN(new Date(q.dataUpdatedAt).toISOString())}</p>
          )}
        </div>
        <button
          onClick={() => q.refetch()}
          disabled={q.isFetching}
          className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-bold text-primary-foreground shadow-soft hover:opacity-90 disabled:opacity-60"
        >
          <RefreshCw className={cn("h-4 w-4", q.isFetching && "animate-spin")} aria-hidden /> Refresh
        </button>
      </div>

      {q.isError && (
        <div className="mt-4">
          <ErrorBox code={(q.error as HttpError).code ?? "Error"} onRetry={() => q.refetch()} />
        </div>
      )}

      <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {tiles.map((t) => (
          <div key={t.label} className={cn("rounded-2xl p-4 shadow-soft animate-fade-up", t.cls)}>
            <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide">
              <t.icon className="h-4 w-4" aria-hidden /> {t.label}
            </p>
            {t.value === null ? <Skeleton className="mt-2 h-8 w-12" /> : <p className="mt-1 text-3xl font-extrabold">{t.value}</p>}
          </div>
        ))}
      </div>

      <div className="mt-8 flex gap-1 border-b border-border" role="tablist">
        {(
          [
            ["open", "Open clashes"],
            ["history", "Decision history"],
          ] as const
        ).map(([k, l]) => (
          <button
            key={k}
            role="tab"
            aria-selected={tab === k}
            onClick={() => setTab(k)}
            className={cn(
              "-mb-px min-h-12 border-b-2 px-4 py-2 text-sm font-bold",
              tab === k ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-navy",
            )}
          >
            {l}
          </button>
        ))}
      </div>

      <div className="mt-4 flex flex-col gap-3 sm:flex-row">
        <label className="sr-only" htmlFor="search">
          Search
        </label>
        <input
          id="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search quotes and reasons…"
          className="min-h-12 flex-1 rounded-xl border border-input bg-card px-4 py-2.5"
        />
        <label className="sr-only" htmlFor="type">
          Clash type
        </label>
        <select
          id="type"
          value={type}
          onChange={(e) => setType(e.target.value)}
          className="min-h-12 rounded-xl border border-input bg-card px-3 py-2.5"
        >
          <option value="">All clash types</option>
          {Object.entries(CLASH_LABELS).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
      </div>

      <div className="mt-4">
        {q.isPending ? (
          <div className="space-y-3">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-24" />
            ))}
          </div>
        ) : !all ? null : rows.length === 0 ? (
          <div className="flex flex-col items-center gap-2 rounded-3xl bg-card p-10 text-center shadow-soft">
            <PartyPopper className="h-10 w-10 text-success" aria-hidden />
            <p className="font-semibold text-navy">{tab === "open" ? "No open clashes 🎉 All caught up." : "No decisions yet."}</p>
          </div>
        ) : (
          <ul className="space-y-3">
            {rows.map((f) => (
              <li
                key={f.id}
                className={cn(
                  "rounded-2xl border-l-4 bg-card p-4 shadow-soft animate-fade-up sm:p-5",
                  f.critical ? "border-danger" : "border-highlight",
                )}
              >
                <div className="flex flex-wrap items-center gap-2">
                  <ClashBadge type={f.clashType} />
                  {f.flagNo && <Chip tone="grey">Flag #{f.flagNo}</Chip>}
                  {f.critical && <Chip tone="red">Safety-critical</Chip>}
                  <Chip tone={statusTone(f.status)}>{f.status}</Chip>
                  <ConfidenceMeter level={f.confidence} />
                  {f.created && <span className="text-xs text-muted-foreground sm:ml-auto">{formatIN(f.created)}</span>}
                </div>
                <p className="mt-2 text-sm italic text-foreground">“{short(f.newInstruction)}”</p>
                {tab === "open" ? (
                  <Link
                    to="/flags/$id"
                    params={{ id: f.id }}
                    className="mt-3 inline-flex min-h-12 items-center gap-1.5 rounded-xl bg-primary px-5 py-2.5 text-sm font-bold text-primary-foreground shadow-soft hover:opacity-90"
                  >
                    Review <ArrowRight className="h-4 w-4" aria-hidden />
                  </Link>
                ) : (
                  <dl className="mt-3 grid gap-1 border-t border-border pt-3 text-xs sm:grid-cols-[auto_1fr] sm:gap-x-4">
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
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </Shell>
  );
}
