import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  AlertOctagon, ArrowRight, BadgeCheck, CalendarDays, ClipboardList, ClipboardPaste, CloudLightning, FileCheck2, GraduationCap,
  HardHat, History, IdCard, LayoutDashboard, MessageCircle, Quote, ScanSearch, ShieldAlert, ShieldCheck, UserCheck, XCircle, Zap,
  type LucideIcon,
} from "lucide-react";
import { Shell } from "@/components/ledger-ui";
import { fetchFlags, view } from "@/lib/ledger";
import { cn } from "@/lib/utils";
import hero from "@/assets/construction-site-hero.jpg";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "The Decision Ledger — Catch unsafe site instructions" },
      { name: "description", content: "Flags site instructions that break a safety or training rule, with exact quotes as proof, so the safety officer can decide." },
      { property: "og:title", content: "The Decision Ledger — Catch unsafe site instructions" },
      { property: "og:description", content: "AI proposes. People decide. Catch unsafe instructions before work starts." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Home,
});

function Reveal({ children, className }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => e?.isIntersecting && (setShown(true), io.disconnect()), { threshold: 0.12 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <div ref={ref} className={cn("transition-all duration-700 ease-out", shown ? "translate-y-0 opacity-100" : "translate-y-6 opacity-0", className)}>
      {children}
    </div>
  );
}

function Section({ title, children, className }: { title: string; children: ReactNode; className?: string }) {
  return (
    <section className={cn("px-4 py-14 sm:py-20", className)}>
      <div className="mx-auto max-w-6xl">
        <Reveal>
          <h2 className="font-display text-2xl font-bold tracking-tight text-navy sm:text-4xl">{title}</h2>
        </Reveal>
        <div className="mt-8">{children}</div>
      </div>
    </section>
  );
}

function IconBox({ icon: Icon, tone = "navy" }: { icon: LucideIcon; tone?: "navy" | "danger" | "success" | "amber" }) {
  const tones = { navy: "bg-navy text-navy-foreground", danger: "bg-danger/10 text-danger", success: "bg-success/10 text-success", amber: "bg-highlight/25 text-highlight-ink" };
  return (
    <span className={cn("inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl", tones[tone])}>
      <Icon className="h-5 w-5" aria-hidden />
    </span>
  );
}

const card = "h-full rounded-2xl border border-border bg-card p-6 shadow-soft";

function Glance() {
  const q = useQuery({ queryKey: ["flags"], queryFn: fetchFlags, staleTime: Infinity, refetchOnWindowFocus: false, refetchOnReconnect: false, retry: 1 });
  const all = q.data?.map(view);
  const open = all?.filter((f) => f.status === "Open");
  const n = (v: number | undefined) => (q.isError ? "–" : v === undefined ? "…" : String(v));
  const tiles: { label: string; desc: string; value: string; icon: LucideIcon; tone: "amber" | "danger" | "success" | "navy" }[] = [
    { label: "Open clashes", desc: "Flagged instructions waiting for a decision.", value: n(open?.length), icon: AlertOctagon, tone: "amber" },
    { label: "Safety-critical waiting for R. Mehta", desc: "Only the safety officer can decide these.", value: n(open?.filter((f) => f.critical).length), icon: ShieldAlert, tone: "danger" },
    { label: "Approved", desc: "Allowed as a recorded exception.", value: n(all?.filter((f) => f.status === "Approved").length), icon: BadgeCheck, tone: "success" },
    { label: "Rejected", desc: "Blocked – the rule stands.", value: n(all?.filter((f) => f.status === "Rejected").length), icon: XCircle, tone: "navy" },
  ];
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {tiles.map((t, i) => (
          <Reveal key={t.label} >
            <div className={card}>
              <IconBox icon={t.icon} tone={t.tone} />
              <p className="mt-4 font-display text-4xl font-bold text-navy">{t.value}</p>
              <p className="mt-1 font-bold text-navy">{t.label}</p>
              <p className="mt-1 text-sm text-muted-foreground">{t.desc}</p>
            </div>
          </Reveal>
        ))}
      </div>
      {q.isError && (
        <p className="mt-4 text-sm text-muted-foreground">
          Couldn't load the numbers.{" "}
          <button type="button" onClick={() => q.refetch()} className="font-semibold text-navy underline">
            Try again
          </button>
        </p>
      )}
    </>
  );
}

const STORY = [
  { day: "Monday", src: "Safety meeting", icon: ClipboardList, text: "Nobody works at height without a valid certificate." },
  { day: "Tuesday", src: "Training record", icon: GraduationCap, text: "Crew B's certificates expired on 18 Oct." },
  { day: "Thursday", src: "WhatsApp", icon: MessageCircle, text: "Crew B Saturday se scaffolding start karega, renewal process mein hai.", reply: "ok" },
];

const STEPS = [
  { n: "01", icon: ClipboardPaste, title: "Paste a site message", text: "From WhatsApp, email, a safety meeting or a training record." },
  { n: "02", icon: ScanSearch, title: "AI finds the clash", text: "Checked against earlier instructions and the site's safety rules, with exact quotes." },
  { n: "03", icon: UserCheck, title: "The safety officer decides", text: "Block or Allow, with a reason. Name and time are recorded; nothing is overwritten." },
];

const CHECKS = [
  { icon: HardHat, title: "Work at height certificates", text: "No one goes up without a valid certificate." },
  { icon: IdCard, title: "Site induction before work", text: "New workers are inducted before they start." },
  { icon: Zap, title: "LOTO training for live panels", text: "Lockout/tagout training before any electrical work." },
  { icon: ShieldCheck, title: "Harness inspection and toolbox talks", text: "Daily checks and briefings actually happen." },
  { icon: CloudLightning, title: "Weather stops", text: "High wind or lightning means work stops." },
  { icon: FileCheck2, title: "Training cards", text: "Cards are current for the task being given." },
];

const TRUST = [
  { icon: Quote, title: "Exact quotes, not guesswork", text: "Every flag shows the exact words that clash, side by side, so anyone can check it." },
  { icon: UserCheck, title: "People stay in control", text: "The AI only points out clashes. A named person always makes the decision." },
  { icon: History, title: "A record of every decision (ready for audits)", text: "Who decided, when and why – saved, never overwritten." },
];

const bigBtn = "inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl px-6 py-3 text-base font-bold shadow-soft transition-opacity hover:opacity-90 sm:w-auto";

function Home() {
  return (
    <Shell wide>
      <section className="relative isolate overflow-hidden">
        <img src={hero} alt="" width={1920} height={1088} className="absolute inset-0 -z-20 h-full w-full object-cover" />
        <div className="absolute inset-0 -z-10 bg-navy/80" aria-hidden />
        <div className="mx-auto max-w-6xl px-4 py-20 sm:py-28 lg:py-36">
          <div className="max-w-3xl animate-fade-up">
            <p className="inline-block rounded-full bg-highlight px-3 py-1 text-xs font-bold text-navy sm:text-sm">For construction sites · HR, training and safety teams</p>
            <h1 className="mt-5 font-display text-4xl font-bold leading-tight tracking-tight text-navy-foreground sm:text-5xl lg:text-6xl">
              Catch unsafe instructions before work starts
            </h1>
            <p className="mt-5 text-lg text-navy-foreground/90 sm:text-xl">
              The Decision Ledger reads site instructions from WhatsApp, emails, meetings and training records, flags any that break a safety or
              training rule – with the exact words as proof – and lets the safety officer decide.
            </p>
            <p className="mt-4 font-display text-xl font-bold text-highlight">AI proposes. People decide.</p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link to="/check" className={cn(bigBtn, "bg-highlight text-navy")}>
                Check a site message <ArrowRight className="h-5 w-5" aria-hidden />
              </Link>
              <Link to="/dashboard" className={cn(bigBtn, "border border-navy-foreground/60 bg-navy-foreground/10 text-navy-foreground")}>
                <LayoutDashboard className="h-5 w-5" aria-hidden /> Open dashboard
              </Link>
            </div>
          </div>
        </div>
      </section>

      <Section title="Your site at a glance">
        <Glance />
      </Section>

      <Section title="The problem on every site" className="bg-muted/50">
        <div className="grid gap-4 md:grid-cols-3">
          {STORY.map((s) => (
            <Reveal key={s.day}>
              <div className={card}>
                <div className="flex items-center gap-3">
                  <IconBox icon={s.icon} />
                  <div>
                    <p className="flex items-center gap-1.5 text-sm font-bold text-navy">
                      <CalendarDays className="h-4 w-4" aria-hidden /> {s.day}
                    </p>
                    <p className="text-sm text-muted-foreground">{s.src}</p>
                  </div>
                </div>
                <p className="mt-4 rounded-xl bg-quote p-4 text-base italic text-foreground">“{s.text}”</p>
                {s.reply && <p className="mt-2 text-right text-sm text-muted-foreground">Reply: “{s.reply}”</p>}
              </div>
            </Reveal>
          ))}
        </div>
        <Reveal>
          <p className="mt-8 border-l-4 border-danger pl-4 text-lg font-bold text-danger">
            Nobody puts the three together – until someone is on the scaffolding.
          </p>
        </Reveal>
      </Section>

      <Section title="Three steps. One accountable decision.">
        <div className="grid gap-4 md:grid-cols-3">
          {STEPS.map((s) => (
            <Reveal key={s.n}>
              <div className={card}>
                <div className="flex items-center justify-between">
                  <span className="font-display text-4xl font-bold text-highlight">{s.n}</span>
                  <IconBox icon={s.icon} />
                </div>
                <h3 className="mt-4 text-lg font-bold text-navy">{s.title}</h3>
                <p className="mt-1 text-muted-foreground">{s.text}</p>
              </div>
            </Reveal>
          ))}
        </div>
        <Reveal className="mt-8">
          <Link to="/check" className={cn(bigBtn, "bg-primary text-primary-foreground")}>
            Try it now <ArrowRight className="h-5 w-5" aria-hidden />
          </Link>
        </Reveal>
      </Section>

      <Section title="What it checks on site" className="bg-muted/50">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {CHECKS.map((c) => (
            <Reveal key={c.title}>
              <div className={cn(card, "flex gap-4 p-5")}>
                <IconBox icon={c.icon} tone="amber" />
                <div>
                  <h3 className="font-bold text-navy">{c.title}</h3>
                  <p className="mt-0.5 text-sm text-muted-foreground">{c.text}</p>
                </div>
              </div>
            </Reveal>
          ))}
        </div>
      </Section>

      <Section title="Why teams trust it">
        <div className="grid gap-4 md:grid-cols-3">
          {TRUST.map((t) => (
            <Reveal key={t.title}>
              <div className={card}>
                <IconBox icon={t.icon} tone="success" />
                <h3 className="mt-4 text-lg font-bold text-navy">{t.title}</h3>
                <p className="mt-1 text-muted-foreground">{t.text}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </Section>
    </Shell>
  );
}
