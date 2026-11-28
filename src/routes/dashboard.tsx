import { actionBadge } from "@/lib/message-input";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { AlertTriangle, ArrowRight, CheckCircle2, PartyPopper, RefreshCw, ShieldAlert, XCircle } from "lucide-react";
import { Chip, ErrorBox, Shell, Skeleton, statusTone } from "@/components/ledger-ui";
import { CLASH_LABELS, clashLabel, fetchFlags, fetchLedger, formatIN, HttpError, view, type LedgerMessage, type FlagView } from "@/lib/ledger";
import { cn } from "@/lib/utils";
import { AllMessages } from "@/components/all-messages";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { MessageDetail } from "@/components/message-detail";
import { flagLabel, messageForFlag } from "@/lib/message-details";
import { FlagMessageLinks } from "@/components/flag-message-links";
import { LEDGER_URL } from "@/config";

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
const short = (s: string, n = 60) => (s.length > n ? s.slice(0, n) + "…" : s);

function Dashboard() {
  const ledger = useQuery({ queryKey: ["ledger-messages"], queryFn: fetchLedger, enabled: Boolean(LEDGER_URL), retry: false, staleTime: Infinity, refetchOnWindowFocus: false });
  const [selectedMessage, setSelectedMessage] = useState<LedgerMessage | null>(null);
  const selectFlagMessage = (flag: FlagView) => {
    const message = messageForFlag(ledger.data?.rows ?? [], flag);
    if (message) setSelectedMessage(message);
  };
  const q = useQuery({
    queryKey: ["flags"],
    queryFn: fetchFlags,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  const [search, setSearch] = useState("");
  const [type, setType] = useState("");
  const [kpiFilter, setKpiFilter] = useState<"open" | "critical" | "approved" | "rejected" | null>(null);
  const all = useMemo(() => q.data?.map(view) ?? null, [q.data]);

  const openRows = useMemo(() => {
    if (!all) return [];
    const s = search.trim().toLowerCase();
    let r = all.filter((f) => f.status === "Open");
    if (kpiFilter === "critical") r = r.filter((f) => f.critical);
    if (type) r = r.filter((f) => f.clashType === type);
    if (s) r = r.filter((f) => (f.rawQuotes + " " + f.statement + " " + f.reason).toLowerCase().includes(s));
    return r.sort((a, b) => (a.critical !== b.critical ? (a.critical ? -1 : 1) : time(b.created) - time(a.created)));
  }, [all, search, type, kpiFilter]);

  const history = useMemo(() => {
    let r = (all ?? []).filter((f) => f.status === "Approved" || f.status === "Rejected");
    if (kpiFilter === "approved") r = r.filter((f) => f.status === "Approved");
    if (kpiFilter === "rejected") r = r.filter((f) => f.status === "Rejected");
    return r.sort((a, b) => time(b.decidedOn || b.created) - time(a.decidedOn || a.created));
  }, [all, kpiFilter]);

  const open = all?.filter((f) => f.status === "Open");
  const count = (st: string) => (all ? all.filter((f) => f.status === st).length : null);

  const tiles = [
    {
      key: "open" as const,
      label: "Open clashes",
      value: open ? open.length : null,
      icon: AlertTriangle,
      num: "text-danger",
      tint: "bg-danger/10 text-danger",
      accent: "bg-danger",
      ring: "ring-2 ring-danger/60",
    },
    {
      key: "critical" as const,
      label: "Safety-critical",
      value: open ? open.filter((f) => f.critical).length : null,
      icon: ShieldAlert,
      num: "text-danger",
      tint: "bg-danger/10 text-danger",
      accent: "bg-danger",
      ring: "ring-2 ring-danger/60",
    },
    {
      key: "approved" as const,
      label: "Approved",
      value: count("Approved"),
      icon: CheckCircle2,
      num: "text-success",
      tint: "bg-success/12 text-success",
      accent: "bg-success",
      ring: "ring-2 ring-success/60",
    },
    {
      key: "rejected" as const,
      label: "Rejected",
      value: count("Rejected"),
      icon: XCircle,
      num: "text-danger/70",
      tint: "bg-danger/6 text-danger/70",
      accent: "bg-danger/50",
      ring: "ring-2 ring-danger/50",
    },
  ];

  const FILTER_LABELS: Record<string, string> = {
    open: "Open clashes only",
    critical: "Safety-critical open clashes only",
    approved: "Approved decisions only",
    rejected: "Rejected decisions only",
  };

  return (
    <Shell>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-navy sm:text-4xl">Dashboard</h1>
          <p className="mt-1 text-sm text-muted-foreground">Every clash and every decision, with who decided and when. Never a score of people.</p>
        </div>
        <div className="flex items-center gap-3">
          {q.dataUpdatedAt > 0 && (
            <p className="text-xs text-muted-foreground">
              Last refreshed{" "}
              {new Date(q.dataUpdatedAt).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", hour12: true, timeZone: "Asia/Kolkata" })}
            </p>
          )}
          <button
            onClick={() => q.refetch()}
            disabled={q.isFetching}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-bold text-primary-foreground shadow-soft hover:opacity-90 disabled:opacity-60"
          >
            <RefreshCw className={cn("h-4 w-4", q.isFetching && "animate-spin")} aria-hidden /> Refresh
          </button>
        </div>
      </div>

      {q.isError && (
        <div className="mt-4">
          <ErrorBox code={(q.error as HttpError).code ?? "Error"} onRetry={() => q.refetch()} />
        </div>
      )}

      <div className="mt-6 grid grid-cols-2 items-stretch gap-3 sm:gap-4 lg:grid-cols-4" role="group" aria-label="Filter by status">
        {tiles.map((t) => {
          const selected = kpiFilter === t.key;
          return (
            <button
              key={t.label}
              type="button"
              onClick={() => setKpiFilter(selected ? null : t.key)}
              aria-pressed={selected}
              className={cn(
                "group relative flex h-full cursor-pointer flex-col overflow-hidden rounded-2xl border bg-card p-4 text-left shadow-soft animate-fade-up transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lift sm:p-5",
                selected ? cn("border-transparent", t.ring) : "border-border",
              )}
            >
              <span className={cn("absolute inset-y-0 left-0 w-1", t.accent)} aria-hidden />
              <div className="flex items-center justify-between gap-2">
                <span className={cn("inline-flex h-9 w-9 items-center justify-center rounded-xl transition-transform duration-200 group-hover:scale-105", t.tint)}>
                  <t.icon className="h-5 w-5" aria-hidden />
                </span>
                {selected && <CheckCircle2 className="h-4 w-4 text-muted-foreground" aria-hidden />}
              </div>
              {t.value === null ? (
                <Skeleton className="mt-3 h-9 w-12" />
              ) : (
                <p className={cn("mt-3 font-display text-3xl font-bold leading-none tracking-tight sm:text-4xl", t.num)}>{t.value}</p>
              )}
              <p className="mt-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground sm:text-sm sm:normal-case sm:tracking-normal">
                {t.label}
              </p>
            </button>
          );
        })}
      </div>

      {kpiFilter && (
        <div className="mt-4 flex flex-wrap items-center gap-3 rounded-xl border border-border bg-card px-4 py-3 shadow-soft animate-fade-up" role="status">
          <p className="text-sm font-semibold text-navy">
            Showing: <span className="text-muted-foreground">{FILTER_LABELS[kpiFilter]}</span>
          </p>
          <button
            type="button"
            onClick={() => setKpiFilter(null)}
            className="ml-auto inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-border bg-muted px-3 py-1.5 text-sm font-semibold text-navy hover:bg-accent"
          >
            <XCircle className="h-4 w-4" aria-hidden /> Clear filter
          </button>
        </div>
      )}

      <Tabs defaultValue="clashes" className="mt-6">
        <TabsList className="h-auto min-h-11 flex-wrap">
          <TabsTrigger value="clashes">Clashes &amp; decisions</TabsTrigger>
          <TabsTrigger value="messages">All messages</TabsTrigger>
        </TabsList>
        <TabsContent value="clashes">
      <div className="mt-6 grid items-start gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-border bg-card p-5 shadow-soft sm:p-6">
          <h2 className="font-display text-xl font-bold text-navy">Open clashes</h2>

          {q.isPending ? (
            <div className="mt-4 space-y-3">
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} className="h-20" />
              ))}
            </div>
          ) : openRows.length === 0 ? (
            <div className="mt-4 flex flex-col items-center gap-2 rounded-xl bg-muted p-8 text-center">
              <PartyPopper className="h-8 w-8 text-success" aria-hidden />
              <p className="font-semibold text-navy">No open clashes. All caught up.</p>
            </div>
          ) : (
            <ul className="mt-4 space-y-3">
              {openRows.map((f) => (
                <li
                  key={f.id}
                  tabIndex={0}
                  aria-label={`View message for flag ${f.flagNo || f.id}`}
                  onClick={() => selectFlagMessage(f)}
                  onKeyDown={(event) => { if (event.target === event.currentTarget && (event.key === "Enter" || event.key === " ")) { event.preventDefault(); selectFlagMessage(f); } }}
                  className={cn(
                    "flex cursor-pointer flex-wrap items-center gap-3 rounded-xl border border-border bg-card p-4 animate-fade-up transition-colors hover:bg-muted/60 focus-visible:outline focus-visible:outline-ring",
                    f.critical && "border-l-4 border-l-danger",
                  )}
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-navy">
                      {flagLabel(f.flagNo)} · "{short(f.newInstruction)}"
                    </p>
                    <FlagMessageLinks flag={f} rows={ledger.data?.rows ?? []} onSelect={setSelectedMessage} />
                    <p className="mt-1 text-xs font-semibold text-danger">
                      {[
                        f.critical ? "Safety-critical" : "",
                        f.clashType ? clashLabel(f.clashType) : "",
                        f.confidence || "",
                        f.created ? formatIN(f.created) : "",
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  </div>
                  <Link
                    onClick={(event) => event.stopPropagation()}
                    to="/flags/$id"
                    params={{ id: f.id }}
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-sm font-bold text-primary-foreground shadow-soft hover:opacity-90"
                  >
                    Review <ArrowRight className="h-4 w-4" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          )}

          <div className="mt-4 flex flex-col gap-3 sm:flex-row">
            <label className="sr-only" htmlFor="search">
              Search
            </label>
            <input
              id="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search quotes and reasons…"
              className="min-h-11 flex-1 rounded-xl border border-input bg-card px-4 py-2 text-sm"
            />
            <label className="sr-only" htmlFor="type">
              Clash type
            </label>
            <select
              id="type"
              value={type}
              onChange={(e) => setType(e.target.value)}
              className="min-h-11 rounded-xl border border-input bg-card px-3 py-2 text-sm"
            >
              <option value="">All clash types</option>
              {Object.entries(CLASH_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </div>
        </section>

        <section className="rounded-2xl border border-border bg-card p-5 shadow-soft sm:p-6">
          <h2 className="font-display text-xl font-bold text-navy">Decision history</h2>
          {q.isPending ? (
            <div className="mt-4 space-y-3">
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} className="h-16" />
              ))}
            </div>
          ) : history.length === 0 ? (
            <div className="mt-4 rounded-xl bg-muted p-8 text-center">
              <p className="font-semibold text-navy">No decisions yet.</p>
            </div>
          ) : (
            <ul className="mt-4 divide-y divide-border">
              {history.map((f) => (
                <li key={f.id} tabIndex={0} aria-label={`View message for flag ${f.flagNo || f.id}`} onClick={() => selectFlagMessage(f)} onKeyDown={(event) => { if (event.target === event.currentTarget && (event.key === "Enter" || event.key === " ")) { event.preventDefault(); selectFlagMessage(f); } }} className="cursor-pointer py-3 transition-colors first:pt-0 last:pb-0 hover:bg-muted/60 focus-visible:outline focus-visible:outline-ring">
                  <p className="text-sm font-bold text-navy">
                    {flagLabel(f.flagNo)} · {" "}
                    {short(f.newInstruction, 50)}
                  </p>
                  <FlagMessageLinks flag={f} rows={ledger.data?.rows ?? []} onSelect={setSelectedMessage} />
                  <p className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    <Chip tone={statusTone(f.status)}>{f.status}</Chip>
                    <Chip tone="teal">Action: {actionBadge(f.status, f.note ?? "")}</Chip>
                    <span>
                      {f.decidedBy ? `by ${f.decidedBy}` : ""}
                      {f.decidedOn ? ` · ${formatIN(f.decidedOn)}` : ""}
                    </span>
                  </p>
                  {f.note && <p className="mt-1 whitespace-pre-line text-xs text-muted-foreground">Reason: "{f.note}"</p>}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
        </TabsContent>
        <TabsContent value="messages"><AllMessages onSelect={setSelectedMessage} /></TabsContent>
      </Tabs>
      <MessageDetail message={selectedMessage} flags={all ?? []} onClose={() => setSelectedMessage(null)} />
    </Shell>
  );
}
