import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { ArrowRight, CheckCircle2, GraduationCap, Loader2, Mail, MessageCircle, Users } from "lucide-react";
import { ClashBadge, Chip, ErrorBox, Shell, StepProgress } from "@/components/ledger-ui";
import { HttpError, isNoClash, replyCache, submitMessage, toFlags, view, type Flag } from "@/lib/ledger";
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

const SOURCES = [
  { value: "WhatsApp", icon: MessageCircle },
  { value: "Email", icon: Mail },
  { value: "Safety meeting", icon: Users },
  { value: "Training record", icon: GraduationCap },
];

const EXAMPLE = `Text: Crew C ko live panel ka kaam aaj se start karne do. LOTO training baad mein complete kar lenge.
Speaker: Neha, Role: HR/L&D, Date: 24 Oct 2026`;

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
      <h1 className="text-3xl font-extrabold tracking-tight text-navy sm:text-4xl">Paste a site message</h1>
      <p className="mt-2 text-lg text-muted-foreground">We'll check it against earlier instructions and the safety rules.</p>

      <div className="mt-6 space-y-6 rounded-3xl bg-card p-5 shadow-soft animate-fade-up sm:p-8">
        <fieldset>
          <legend className="mb-2 text-base font-semibold text-navy">Where did this message come from?</legend>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {SOURCES.map((s) => (
              <button
                key={s.value}
                type="button"
                onClick={() => setSource(s.value)}
                aria-pressed={source === s.value}
                className={cn(
                  "flex min-h-12 items-center justify-center gap-2 rounded-xl border-2 px-3 py-3 text-sm font-semibold transition-colors",
                  source === s.value
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-border bg-card text-muted-foreground hover:border-primary/50 hover:text-navy",
                )}
              >
                <s.icon className="h-5 w-5" aria-hidden /> {s.value}
              </button>
            ))}
          </div>
        </fieldset>

        <div>
          <label htmlFor="paste" className="mb-1 block text-base font-semibold text-navy">
            Paste the message
          </label>
          <textarea
            id="paste"
            rows={8}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Text: ... Speaker: ..., Role: ..., Date: ..."
            className="w-full rounded-xl border border-input bg-card px-4 py-3 text-base focus:outline-none focus:ring-2 focus:ring-ring"
          />
          <p className="mt-1 text-right text-xs text-muted-foreground">{text.length} characters</p>
        </div>

        <div className="rounded-2xl bg-muted p-4 text-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-semibold text-navy">How to paste</h2>
            <button
              type="button"
              onClick={() => {
                setText(EXAMPLE);
                setSource("WhatsApp");
              }}
              className="min-h-12 rounded-lg border border-primary px-4 py-2 text-sm font-semibold text-primary hover:bg-primary/5"
            >
              Use example
            </button>
          </div>
          <p className="mt-2 font-medium">Format:</p>
          <pre className="whitespace-pre-wrap font-mono text-xs text-muted-foreground">{"Text: <the message>\nSpeaker: <name>, Role: <role>, Date: <DD Mon YYYY>"}</pre>
          <p className="mt-2 font-medium">Example:</p>
          <pre className="whitespace-pre-wrap font-mono text-xs text-muted-foreground">{EXAMPLE}</pre>
        </div>

        <button
          onClick={submit}
          disabled={!text.trim() || loading}
          className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-6 py-3.5 text-lg font-bold text-primary-foreground shadow-soft hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
        >
          Check for clashes <ArrowRight className="h-5 w-5" aria-hidden />
        </button>

        {loading && (
          <div role="status" className="flex flex-col items-center gap-3 rounded-2xl border border-border bg-muted/50 p-8 text-center">
            <Loader2 className="h-10 w-10 animate-spin text-primary" aria-hidden />
            <p className="font-medium text-navy">Checking against the ledger and safety rules… this can take up to a minute.</p>
          </div>
        )}

        {err !== null && <ErrorBox code={err} onRetry={submit} />}

        {noClash && (
          <div role="status" className="flex items-center gap-3 rounded-2xl border border-success/40 bg-success/10 p-5 font-semibold text-success animate-slide-down">
            <CheckCircle2 className="h-6 w-6 shrink-0" aria-hidden /> No clash found. The message was saved to the ledger.
          </div>
        )}
      </div>

      {many && (
        <div className="mt-8 space-y-4">
          <h2 className="text-xl font-bold text-navy">Several clashes were found</h2>
          <ul className="space-y-3">
            {many.map((flag) => {
              const f = view(flag);
              return (
                <li key={f.id} className="animate-fade-up">
                  <Link
                    to="/flags/$id"
                    params={{ id: f.id }}
                    className="flex flex-wrap items-center gap-2 rounded-2xl border-l-4 border-highlight bg-card p-4 shadow-soft hover:shadow-lift"
                  >
                    <ClashBadge type={f.clashType} />
                    {f.flagNo && <Chip tone="grey">Flag #{f.flagNo}</Chip>}
                    <span className="w-full text-sm italic text-foreground sm:w-auto sm:flex-1">
                      “{f.newInstruction.length > 90 ? f.newInstruction.slice(0, 90) + "…" : f.newInstruction}”
                    </span>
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
