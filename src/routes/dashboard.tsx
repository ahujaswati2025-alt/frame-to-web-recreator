import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { RefreshCw, ShieldAlert } from "lucide-react";
import { Chip, ClashBadge, Counter, ErrorBox, Shell, Skeleton, confTone, statusTone } from "@/components/ledger-ui";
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
const short = (s: string) => (s.length > 80 ? s.slice(0, 80) + "…" : s);

function Dashboard() {
  const q = useQuery({ queryKey: ["flags"], queryFn: fetchFlags });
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
      tab === "open" && a.critical !== b.critical ? (a.critical ? -1 : 1) : time(b.created) - time(a.created));
  }, [all, tab, search, type]);

  const open = all?.filter((f) => f.status === "Open");
  const count = (st: string) => (all ? all.filter((f) => f.status === st).length : null);

  return (
    <Shell>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-bold text-navy">Dashboard</h1>
        <div className="flex items-center gap-3">
          {q.dataUpdatedAt > 0 && <span className="text-xs text-muted-foreground">Last refresh: {formatIN(new Date(q.dataUpdatedAt).toISOString())}</span>}
          <button onClick={() => q.refetch()} disabled={q.isFetching}
            className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-60">
            <RefreshCw className={cn("h-4 w-4", q.isFetching && "animate-spin")} aria-hidden /> Refresh
          </button>
        </div>
      </div>

      {q.isError && <div className="mt-4"><ErrorBox code={(q.error as HttpError).code ?? "Error"} onRetry={() => q.refetch()} /></div>}

      <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Counter label="Open" value={open ? open.length : null} />
        <Counter label="Safety-critical open" value={open ? open.filter((f) => f.critical).length : null} tone="text-danger" />
        <Counter label="Approved" value={count("Approved")} tone="text-success" />
        <Counter label="Rejected" value={count("Rejected")} tone="text-danger" />
      </div>

      <div className="mt-8 flex gap-1 border-b border-border" role="tablist">
        {([["open", "Open clashes"], ["history", "Decision history"]] as const).map(([k, l]) => (
          <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
            className={cn("-mb-px border-b-2 px-4 py-2 text-sm font-semibold",
              tab === k ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-navy")}>
            {l}
          </button>
        ))}
      </div>

      <div className="mt-4 flex flex-col gap-3 sm:flex-row">
        <label className="sr-only" htmlFor="search">Search</label>
        <input id="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search quotes and reasons…"
          className="flex-1 rounded-lg border border-input bg-card px-3 py-2.5" />
        <label className="sr-only" htmlFor="type">Clash type</label>
        <select id="type" value={type} onChange={(e) => setType(e.target.value)} className="rounded-lg border border-input bg-card px-3 py-2.5">
          <option value="">All clash types</option>
          {Object.entries(CLASH_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </div>

      <div className="mt-4">
        {q.isPending ? (
          <div className="space-y-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-16" />)}</div>
        ) : !all ? null : rows.length === 0 ? (
          <div className="rounded-2xl bg-card p-10 text-center font-semibold text-navy shadow-soft">
            {tab === "open" ? "No open clashes 🎉" : "No decisions yet."}
          </div>
        ) : (
          <Rows rows={rows} history={tab === "history"} />
        )}
      </div>
    </Shell>
  );
}

function Rows({ rows, history }: { rows: FlagView[]; history: boolean }) {
  const navigate = useNavigate();
  const go = (id: string) => navigate({ to: "/flags/$id", params: { id } });
  return (
    <>
      <div className="hidden overflow-hidden rounded-2xl bg-card shadow-soft md:block">
        <table className="w-full text-left text-sm">
          <thead className="bg-muted text-xs uppercase tracking-wide text-muted-foreground">
            <tr>
              <th className="px-3 py-3">Flag</th><th className="px-3 py-3">Type</th><th className="px-3 py-3">New instruction</th>
              <th className="px-3 py-3"><span className="sr-only">Safety-critical</span></th><th className="px-3 py-3">Confidence</th>
              <th className="px-3 py-3">Status</th><th className="px-3 py-3">Date</th>
              {history && <th className="px-3 py-3">Decision</th>}
            </tr>
          </thead>
          <tbody>
            {rows.map((f) => (
              <tr key={f.id} tabIndex={0} onClick={() => go(f.id)} onKeyDown={(e) => e.key === "Enter" && go(f.id)}
                className="cursor-pointer border-t border-border hover:bg-muted/50 focus:bg-muted/50 focus:outline-none">
                <td className="px-3 py-3 font-semibold text-navy">#{f.flagNo}</td>
                <td className="px-3 py-3"><ClashBadge type={f.clashType} /></td>
                <td className="max-w-xs px-3 py-3 italic">{short(f.newInstruction)}</td>
                <td className="px-3 py-3">{f.critical && <ShieldAlert className="h-5 w-5 text-danger" aria-label="Safety-critical" />}</td>
                <td className="px-3 py-3">{f.confidence && <Chip tone={confTone(f.confidence)}>{f.confidence}</Chip>}</td>
                <td className="px-3 py-3"><Chip tone={statusTone(f.status)}>{f.status}</Chip></td>
                <td className="whitespace-nowrap px-3 py-3 text-muted-foreground">{formatIN(f.created)}</td>
                {history && <td className="px-3 py-3 text-xs">{f.decidedBy}<br />{formatIN(f.decidedOn)}<br /><span className="text-muted-foreground">{f.note}</span></td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="space-y-3 md:hidden">
        {rows.map((f) => (
          <li key={f.id}>
            <button onClick={() => go(f.id)} className="w-full space-y-2 rounded-xl bg-card p-4 text-left shadow-soft">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold text-navy">#{f.flagNo}</span>
                <ClashBadge type={f.clashType} />
                {f.critical && <ShieldAlert className="h-5 w-5 text-danger" aria-label="Safety-critical" />}
                <Chip tone={statusTone(f.status)}>{f.status}</Chip>
                {f.confidence && <Chip tone={confTone(f.confidence)}>{f.confidence}</Chip>}
              </div>
              <p className="text-sm italic">{short(f.newInstruction)}</p>
              <p className="text-xs text-muted-foreground">{formatIN(f.created)}</p>
              {history && <p className="text-xs">{f.decidedBy} · {formatIN(f.decidedOn)}{f.note && <><br />{f.note}</>}</p>}
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}
