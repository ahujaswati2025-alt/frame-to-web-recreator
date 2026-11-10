import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, CheckCircle2, Loader2 } from "lucide-react";
import { ClashBadge, Chip, ErrorBox, Shell, StepProgress } from "@/components/ledger-ui";
import { fetchFlags, HttpError, isNoClash, replyCache, submitMessage, toFlags, view, type Flag } from "@/lib/ledger";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Check a message — The Decision Ledger" },
      { name: "description", content: "Paste a site instruction and check it against earlier instructions and the safety rules." },
      { property: "og:title", content: "Check a message — The Decision Ledger" },
      { property: "og:description", content: "Paste a site instruction and check it for clashes." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: PasteIn,
});

const SOURCES = ["WhatsApp", "Email", "Safety meeting", "Training record"];

const EXAMPLE = `Text: Crew C ko live panel ka kaam aaj se start karne do. LOTO training baad mein complete kar lenge.
Speaker: Neha, Role: HR/L&D, Date: 24 Oct 2026`;

const short = (s: string) => (s.length > 40 ? s.slice(0, 40) + "…" : s);

function RecentClashes() {
  const q = useQuery({ queryKey: ["flags"], queryFn: fetchFlags, staleTime: Infinity, refetchOnWindowFocus: false, retry: 1 });
  const latest = (q.data ?? []).map(view).slice(0, 3);

  return (
    <div className="rounded-2xl border border-border bg-card p-5 shadow-soft">
      <h2 className="font-display text-lg font-bold text-navy">Recent clashes</h2>
      {latest.length === 0 ? (
        <p className="mt-3 text-sm text-muted-foreground">{q.isPending ? "Loading…" : "No flags in the ledger yet."}</p>
      ) : (
        <ul className="mt-3 space-y-2.5">
          {latest.map((f) => (
            <li key={f.id}>
              <Link to="/flags/$id" params={{ id: f.id }} className="flex items-baseline justify-between gap-3 text-sm hover:underline">
                <span className="font-semibold text-navy">
                  {f.flagNo ? `#${f.flagNo} · ` : ""}
                  {short(f.newInstruction)}
                </span>
                <span className={cn("shrink-0 text-xs font-bold", f.status === "Open" ? "text-danger" : "text-success")}>{f.status}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <Link to="/dashboard" className="mt-4 inline-block text-sm font-semibold text-navy underline">
        Open the dashboard
      </Link>
    </div>
  );
}

function PasteIn() {
  const navigate = useNavigate();
  const [source, setSource] = useState<string>("WhatsApp");
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<number | string | null>(null);
  const [noClash, setNoClash] = useState(false);
  const [many, setMany] = useState<Flag[] | null>(null);

  async function submit() {
    setLoading(true);
    setErr(null);
    setNoClash(false);
    setMany(null);
    try {
      const data = await submitMessage(source, text);
      const flags = toFlags(data);
      if (flags.length === 0 || isNoClash(data)) {
        setNoClash(true);
      } else if (flags.length === 1 && flags[0]) {
        replyCache.set(flags[0].id, flags[0]);
        navigate({ to: "/flags/$id", params: { id: flags[0].id } });
      } else {
        flags.forEach((f) => replyCache.set(f.id, f));
        setMany(flags);
      }
    } catch (e) {
      setErr(e instanceof HttpError ? e.code : "Error");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Shell>
      <StepProgress current={1} />

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="rounded-2xl border border-border bg-card p-5 shadow-soft animate-fade-up sm:p-8">
          <h1 className="font-display text-3xl font-bold tracking-tight text-navy sm:text-4xl">Paste a site message</h1>
          <p className="mt-2 text-muted-foreground">We'll check it against earlier instructions and the safety rules.</p>

          <fieldset className="mt-6">
            <legend className="mb-2 text-sm font-bold text-navy">Where did this message come from?</legend>
            <div className="flex flex-wrap gap-2.5">
              {SOURCES.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setSource(s)}
                  aria-pressed={source === s}
                  className={cn(
                    "min-h-11 rounded-xl border px-4 py-2.5 text-sm font-semibold transition-colors",
                    source === s ? "border-navy bg-navy text-navy-foreground" : "border-border bg-card text-navy hover:border-navy/50",
                  )}
                >
                  {s}
                </button>
              ))}
            </div>
          </fieldset>

          <div className="mt-5">
            <label htmlFor="paste" className="mb-1 block text-sm font-bold text-navy">
              Message
            </label>
            <textarea
              id="paste"
              rows={5}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Text: ... Speaker: ..., Role: ..., Date: ..."
              className="w-full rounded-xl border border-input bg-card px-4 py-3 text-base focus:outline-none focus:ring-2 focus:ring-ring"
            />
          </div>

          <div className="mt-4 rounded-xl bg-muted p-4 text-sm">
            <p className="text-muted-foreground">
              <span className="font-bold text-navy">How to paste</span>{" "}
              <span className="font-mono text-xs">Text: &lt;message&gt; · Speaker: &lt;name&gt;, Role: &lt;role&gt;, Date: &lt;DD Mon YYYY&gt;</span>
            </p>
            <button
              type="button"
              onClick={() => {
                setText(EXAMPLE);
                setSource("WhatsApp");
              }}
              className="mt-3 min-h-11 rounded-lg border border-border bg-card px-4 py-2 text-sm font-semibold text-navy hover:border-navy/50"
            >
              Use example
            </button>
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-4">
            <button
              onClick={submit}
              disabled={!text.trim() || loading}
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-primary px-6 py-3 text-base font-bold text-primary-foreground shadow-soft hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Check for clashes <ArrowRight className="h-5 w-5" aria-hidden />
            </button>
            <p className="text-sm text-muted-foreground">Takes under a minute. Nothing is ever overwritten.</p>
          </div>

          {loading && (
            <div role="status" className="mt-5 flex flex-col items-center gap-3 rounded-xl border border-border bg-muted/50 p-8 text-center">
              <Loader2 className="h-10 w-10 animate-spin text-primary" aria-hidden />
              <p className="font-medium text-navy">Checking against the ledger and safety rules… this can take up to a minute.</p>
            </div>
          )}

          {err !== null && (
            <div className="mt-5">
              <ErrorBox code={err} onRetry={submit} />
            </div>
          )}

          {noClash && (
            <div role="status" className="mt-5 flex items-center gap-3 rounded-xl border border-success/40 bg-success/10 p-5 font-semibold text-success animate-slide-down">
              <CheckCircle2 className="h-6 w-6 shrink-0" aria-hidden /> No clash found. The message was saved to the ledger.
            </div>
          )}
        </div>

        <aside className="space-y-5">
          <RecentClashes />
          <div className="rounded-2xl bg-quote p-5">
            <h2 className="font-bold text-highlight-ink">How this works</h2>
            <p className="mt-2 text-sm text-foreground">The AI only points out clashes and quotes the exact lines. A person always decides.</p>
          </div>
        </aside>
      </div>

      {many && (
        <div className="mt-8 space-y-4">
          <h2 className="font-display text-xl font-bold text-navy">Several clashes were found</h2>
          <ul className="space-y-3">
            {many.map((flag) => {
              const f = view(flag);
              return (
                <li key={f.id} className="animate-fade-up">
                  <Link
                    to="/flags/$id"
                    params={{ id: f.id }}
                    className="flex flex-wrap items-center gap-2 rounded-2xl border border-border border-l-4 border-l-danger bg-card p-4 shadow-soft hover:shadow-lift"
                  >
                    <ClashBadge type={f.clashType} />
                    {f.flagNo && <Chip tone="grey">Flag #{f.flagNo}</Chip>}
                    <span className="w-full text-sm italic text-foreground sm:w-auto sm:flex-1">“{short(f.newInstruction)}”</span>
                    <span className="ml-auto inline-flex items-center gap-1 text-sm font-semibold text-primary">
                      Open <ArrowRight className="h-4 w-4" aria-hidden />
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </Shell>
  );
}
