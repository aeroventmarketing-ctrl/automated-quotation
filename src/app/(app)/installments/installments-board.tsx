"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronDown, ChevronRight, Download, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { buildSchedule, MAX_MONTHS, MIN_MONTHS, MONTH_STATE_LABEL, type InstallmentMonth, type InstallmentPlan, type MonthState, type PayMode, type PlanSummary } from "@/lib/installments";
import { uploadDocument } from "@/lib/client-upload";
import { commitmentsByMonth, monthsOverCeiling, ymLabel, type CommitmentMonth, type PlanCommitment } from "@/lib/budget";
import {
  attachInstallmentPhotos, removeInstallmentPhoto, markCashMonthsPaid, unmarkCashMonthPaid, cancelInstallmentPlan, clearInstallmentCheque, createInstallmentPlan, deleteInstallmentPlan, moveInstallmentCheque,
  requestInstallmentCash, setChequeRun, setInstallmentBudgetLine, unclearInstallmentCheque, updateInstallmentMonth,
} from "./actions";

export interface MonthView extends InstallmentMonth { due: number; state: MonthState; cashStatus: string | null }
export interface PlanView extends Omit<InstallmentPlan, "months"> { summary: PlanSummary; months: MonthView[] }

const peso = (n: number) => "₱" + new Intl.NumberFormat("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);
const day = (ymd: string | null) =>
  ymd ? new Date(`${ymd}T00:00:00+08:00`).toLocaleDateString("en-PH", { timeZone: "Asia/Manila", month: "short", day: "numeric", year: "numeric" }) : "—";
const when = (iso: string) =>
  iso ? new Date(iso).toLocaleString("en-PH", { timeZone: "Asia/Manila", month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" }) : "";

const STATE_TONE: Record<MonthState, string> = {
  paid: "border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300",
  cash_requested: "border-sky-300 bg-sky-50 text-sky-800 dark:border-sky-900 dark:bg-sky-950/40 dark:text-sky-300",
  to_issue: "border-violet-300 bg-violet-50 text-violet-800 dark:border-violet-900 dark:bg-violet-950/40 dark:text-violet-300",
  overdue: "border-red-300 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300",
  due: "border-amber-400 bg-amber-50 text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300",
  soon: "border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300",
  scheduled: "border-border bg-muted text-muted-foreground",
};

type Result = { ok: true } | { ok: false; error: string };
async function run(fn: () => Promise<Result>): Promise<string | null> {
  const r = await fn().catch((e) => ({ ok: false as const, error: e instanceof Error ? e.message : "Something went wrong." }));
  return r.ok ? null : r.error;
}

type Tab = "active" | "completed" | "cancelled";

export function InstallmentsBoard({ plans, canKeep, admin, todayYMD, suppliers, pos, focusId, ceiling }: {
  plans: PlanView[];
  /** The monthly ceiling for loans & installments — the budget's Loans target (lib/budget). */
  ceiling: number;
  canKeep: boolean;
  admin: boolean;
  todayYMD: string;
  suppliers: string[];
  pos: { id: string; poNumber: string; supplier: string }[];
  focusId: string | null;
}) {
  const [tab, setTab] = useState<Tab>("active");
  const [creating, setCreating] = useState(false);
  const bucket = (p: PlanView): Tab => (p.cancelled ? "cancelled" : p.summary.balance <= 0.005 ? "completed" : "active");
  const active = plans.filter((p) => bucket(p) === "active");
  const totals = {
    balance: active.reduce((s, p) => s + p.summary.balance, 0),
    dueIn30: active.reduce((s, p) => s + p.summary.dueIn30, 0),
    overdue: active.reduce((s, p) => s + p.summary.overdue, 0),
    overdueAmount: active.reduce((s, p) => s + p.summary.overdueAmount, 0),
  };
  const shown = plans.filter((p) => bucket(p) === tab);
  const commitments = useMemo(() => plans.map(toCommitment), [plans]);
  const thisYm = todayYMD.slice(0, 7);
  const year = useMemo(() => commitmentsByMonth(commitments, thisYm, 12), [commitments, thisYm]);
  const now = year[0];
  const [showChart, setShowChart] = useState(false);

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <Tile label="Active plans" value={String(active.length)} />
        <Tile label="Balance to pay" value={peso(totals.balance)} />
        <Tile label="Due in 30 days" value={peso(totals.dueIn30)} hint="incl. anything overdue" />
        <Tile label="Overdue" value={totals.overdue ? `${totals.overdue} · ${peso(totals.overdueAmount)}` : "None"} tone={totals.overdue ? "red" : undefined} />
        <Tile
          label="This month vs ceiling"
          value={peso(now.total)}
          hint={`of the ${peso(ceiling)} ceiling${ceiling > 0 ? ` · ${Math.round((now.total / ceiling) * 100)}%` : ""} · Loans-line plans`}
          tone={now.total > ceiling + 0.005 ? "red" : undefined}
        />
      </div>

      <Card>
        <CardContent className="space-y-2 pt-4 text-sm">
          <button type="button" onClick={() => setShowChart((o) => !o)} className="flex w-full items-center justify-between gap-2 text-left">
            <span className="flex items-center gap-1 font-semibold">
              {showChart ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
              Next 12 months — commitments vs the {peso(ceiling)} ceiling
            </span>
            <span className={`text-xs ${monthsOverCeiling(year, ceiling).length ? "font-semibold text-red-600" : "text-muted-foreground"}`}>
              {monthsOverCeiling(year, ceiling).length ? `Over in ${monthsOverCeiling(year, ceiling).length} month${monthsOverCeiling(year, ceiling).length === 1 ? "" : "s"}` : "Within the ceiling every month"}
            </span>
          </button>
          {showChart && (
            <>
              <CommitmentChart months={year} ceiling={ceiling} />
              <p className="text-[11px] text-muted-foreground">
                What the plans counted on the Loans line are due to pay each month (cheques and cash alike, paid or not). Plans counted on
                Materials, and cancelled plans, are left out. The ceiling is the Loans target on the{" "}
                <Link href="/budget" className="text-primary hover:underline">Budget</Link> page.
              </p>
            </>
          )}
        </CardContent>
      </Card>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2">
          {(["active", "completed", "cancelled"] as Tab[]).map((t) => (
            <button key={t} type="button" onClick={() => setTab(t)}
              className={`rounded-full border px-3 py-1 text-sm ${tab === t ? "border-primary bg-primary text-primary-foreground" : "hover:bg-accent"}`}>
              {t === "active" ? "Active" : t === "completed" ? "Fully paid" : "Cancelled"}{" "}
              <span className="opacity-70">{plans.filter((p) => bucket(p) === t).length}</span>
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {canKeep && plans.length > 0 && <LedgerLinks label="All suppliers' ledger" />}
          {canKeep && !creating && (
            <Button size="sm" onClick={() => setCreating(true)}><Plus className="mr-1 h-4 w-4" /> New installment plan</Button>
          )}
        </div>
      </div>

      {creating && <NewPlanForm suppliers={suppliers} pos={pos} commitments={commitments} ceiling={ceiling} todayYMD={todayYMD} onDone={() => setCreating(false)} />}

      {shown.length === 0 ? (
        <Card><CardContent className="py-8 text-center text-sm text-muted-foreground">
          {tab === "active" ? "No installment plans yet." : tab === "completed" ? "No plan is fully paid yet." : "No cancelled plans."}
        </CardContent></Card>
      ) : (
        shown.map((p) => <PlanCard key={p.id} p={p} canKeep={canKeep} admin={admin} todayYMD={todayYMD} startOpen={p.id === focusId || shown.length === 1} />)
      )}
    </div>
  );
}

/** Download the payments ledger — one supplier's, or every plan. Payment Approver / admin. */
function LedgerLinks({ supplier, label }: { supplier?: string; label: string }) {
  const q = supplier ? `?supplier=${encodeURIComponent(supplier)}` : "";
  return (
    <span className="inline-flex items-center gap-1 text-xs">
      <Download className="h-3.5 w-3.5 text-muted-foreground" />
      <span className="text-muted-foreground">{label}:</span>
      <a href={`/installments/xlsx${q}`} className="font-medium text-primary hover:underline">Excel</a>
      <span className="text-muted-foreground">·</span>
      <a href={`/installments/pdf${q}`} className="font-medium text-primary hover:underline">PDF</a>
    </span>
  );
}

function Tile({ label, value, hint, tone }: { label: string; value: string; hint?: string; tone?: "red" }) {
  return (
    <div className={`rounded-lg border p-3 ${tone === "red" ? "border-red-300 bg-red-50/60 dark:border-red-900 dark:bg-red-950/30" : ""}`}>
      <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{label}</div>
      <div className="text-lg font-semibold tabular-nums">{value}</div>
      {hint && <div className="text-[11px] text-muted-foreground">{hint}</div>}
    </div>
  );
}

const toCommitment = (p: PlanView): PlanCommitment => ({
  id: p.id,
  label: p.supplier || p.description || "Plan",
  budgetLine: p.budgetLine,
  cancelled: !!p.cancelled,
  months: p.months.map((m) => ({ dueYMD: m.dueYMD, amount: m.due })),
});

const short = (n: number) => (n >= 1_000_000 ? `₱${(n / 1_000_000).toFixed(n >= 10_000_000 ? 0 : 1)}M` : n >= 1000 ? `₱${Math.round(n / 1000)}k` : `₱${Math.round(n)}`);

/** Month by month, what the Loans-line plans are due to pay, against the ceiling (dashed). A proposed plan shows hatched. */
function CommitmentChart({ months, ceiling }: { months: CommitmentMonth[]; ceiling: number }) {
  const top = Math.max(ceiling, ...months.map((m) => m.total), 1) * 1.1;
  const line = ceiling > 0 ? (ceiling / top) * 100 : null;
  return (
    <div className="space-y-1" role="img" aria-label={`Monthly commitments against the ${peso(ceiling)} ceiling`}>
      <div className="relative flex h-40 items-end gap-1 border-b pt-4">
        {line !== null && (
          <div className="pointer-events-none absolute inset-x-0 border-t-2 border-dashed border-foreground/60" style={{ bottom: `${line}%` }}>
            <span className="absolute -top-4 right-0 bg-background px-1 text-[10px] text-muted-foreground">{short(ceiling)} ceiling</span>
          </div>
        )}
        {months.map((m) => {
          const over = m.total > ceiling + 0.005;
          const base = m.total - m.proposed;
          return (
            <div key={m.ym} className="flex h-full min-w-0 flex-1 flex-col justify-end" title={`${ymLabel(m.ym)}: ${peso(m.total)}${m.proposed ? ` (incl. ${peso(m.proposed)} proposed)` : ""}${m.byPlan.length ? ` — ${m.byPlan.map((x) => `${x.label} ${peso(x.amount)}`).join(", ")}` : ""}`}>
              <div className={`text-center text-[9px] tabular-nums ${over ? "font-semibold text-red-600" : "text-muted-foreground"}`}>{m.total > 0 ? short(m.total) : ""}</div>
              {m.proposed > 0 && (
                <div
                  className="w-full rounded-t-sm border border-b-0 border-violet-500"
                  style={{ height: `${(m.proposed / top) * 100}%`, backgroundImage: "repeating-linear-gradient(45deg, rgb(139 92 246 / .55) 0 3px, transparent 3px 6px)" }}
                />
              )}
              {base > 0 && <div className={`w-full ${m.proposed > 0 ? "" : "rounded-t-sm"} ${over && m.proposed === 0 ? "bg-red-500" : "bg-sky-600"}`} style={{ height: `${(base / top) * 100}%` }} />}
            </div>
          );
        })}
      </div>
      <div className="flex gap-1">
        {months.map((m) => <div key={m.ym} className="min-w-0 flex-1 truncate text-center text-[10px] text-muted-foreground">{ymLabel(m.ym, true).split(" ")[0]}</div>)}
      </div>
    </div>
  );
}

// --- Set up a plan ---------------------------------------------------------------------

function NewPlanForm({ suppliers, pos, commitments, ceiling, todayYMD, onDone }: {
  suppliers: string[];
  pos: { id: string; poNumber: string; supplier: string }[];
  commitments: PlanCommitment[];
  ceiling: number;
  todayYMD: string;
  onDone: () => void;
}) {
  const router = useRouter();
  const [supplier, setSupplier] = useState("");
  const [description, setDescription] = useState("");
  const [prId, setPrId] = useState("");
  const [total, setTotal] = useState("");
  const [down, setDown] = useState("");
  const [downYMD, setDownYMD] = useState("");
  const [months, setMonths] = useState("12");
  const [firstDue, setFirstDue] = useState("");
  const [mode, setMode] = useState<PayMode>("pdc");
  const [bank, setBank] = useState("");
  const [firstCheck, setFirstCheck] = useState("");
  const [budgetLine, setBudgetLine] = useState<"loans" | "materials">("loans");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const n = (s: string) => Number(s.replace(/,/g, "")) || 0;

  const preview = useMemo(() => {
    const r = buildSchedule({ total: n(total), downPayment: n(down), months: Number(months), firstDueYMD: firstDue, mode, bank, firstCheckNo: firstCheck });
    return typeof r === "string" ? null : r;
  }, [total, down, months, firstDue, mode, bank, firstCheck]);

  // Affordability (lib/budget): the plan on top of what the Loans-line plans already
  // owe, month by month, against the ceiling. A warning only — Save still works.
  const fit = useMemo(() => {
    if (!preview || budgetLine !== "loans") return null;
    const proposed = preview.map((m) => ({ dueYMD: m.dueYMD, amount: m.amount }));
    const from = preview[0].dueYMD.slice(0, 7) < todayYMD.slice(0, 7) ? preview[0].dueYMD.slice(0, 7) : todayYMD.slice(0, 7);
    const span = commitmentsByMonth(commitments, preview[0].dueYMD.slice(0, 7), preview.length, proposed);
    return { chart: commitmentsByMonth(commitments, from, 12, proposed), over: monthsOverCeiling(span, ceiling) };
  }, [preview, budgetLine, commitments, ceiling, todayYMD]);

  function pickPo(id: string) {
    setPrId(id);
    const po = pos.find((x) => x.id === id);
    if (po && !supplier.trim()) setSupplier(po.supplier);
  }

  async function save() {
    setBusy(true);
    setErr(null);
    const e = await run(() => createInstallmentPlan({
      supplier, description, prId: prId || null, total, downPayment: down, downPaymentYMD: downYMD, months: Number(months), firstDueYMD: firstDue, mode, bank, firstCheckNo: firstCheck, budgetLine,
    }));
    setBusy(false);
    if (e) return setErr(e);
    onDone();
    router.refresh();
  }

  return (
    <Card>
      <CardContent className="space-y-3 pt-6 text-sm">
        <div className="font-semibold">New installment plan</div>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="space-y-1">
            <span className="text-xs text-muted-foreground">Supplier / lender</span>
            <Input list="installment-suppliers" value={supplier} onChange={(e) => setSupplier(e.target.value)} placeholder="Supplier, or the bank for a loan" />
            <datalist id="installment-suppliers">{suppliers.map((s) => <option key={s} value={s} />)}</datalist>
          </label>
          <label className="space-y-1">
            <span className="text-xs text-muted-foreground">What was bought / what the loan is for</span>
            <Input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="e.g. CNC plasma cutter, delivery truck, working-capital loan" />
          </label>
          <label className="space-y-1 sm:col-span-2">
            <span className="text-xs text-muted-foreground">Budget line — where its payments count</span>
            <select value={budgetLine} onChange={(e) => setBudgetLine(e.target.value === "materials" ? "materials" : "loans")} aria-label="Budget line" className="h-9 w-full rounded-md border bg-background px-2 text-sm">
              <option value="loans">Loans &amp; supplier installments — against the {peso(ceiling)} monthly ceiling</option>
              <option value="materials">Materials &amp; direct production — a materials buy paid in parts</option>
            </select>
          </label>
          <label className="space-y-1 sm:col-span-2">
            <span className="text-xs text-muted-foreground">Purchase order (optional — leave blank for a purchase made outside the system)</span>
            <select value={prId} onChange={(e) => pickPo(e.target.value)} className="h-9 w-full rounded-md border bg-background px-2 text-sm">
              <option value="">— No PO —</option>
              {pos.map((p) => <option key={p.id} value={p.id}>{p.poNumber} · {p.supplier}</option>)}
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-xs text-muted-foreground">Total price (₱)</span>
            <Input inputMode="decimal" className="text-right" value={total} onChange={(e) => setTotal(e.target.value)} placeholder="0.00" />
          </label>
          <div className="grid grid-cols-2 gap-2">
            <label className="space-y-1">
              <span className="text-xs text-muted-foreground">Down payment (₱)</span>
              <Input inputMode="decimal" className="text-right" value={down} onChange={(e) => setDown(e.target.value)} placeholder="0.00" />
            </label>
            <label className="space-y-1">
              <span className="text-xs text-muted-foreground">Paid on</span>
              <Input type="date" value={downYMD} onChange={(e) => setDownYMD(e.target.value)} disabled={!n(down)} />
            </label>
          </div>
          <label className="space-y-1">
            <span className="text-xs text-muted-foreground">Number of months ({MIN_MONTHS}–{MAX_MONTHS})</span>
            <Input type="number" min={MIN_MONTHS} max={MAX_MONTHS} value={months} onChange={(e) => setMonths(e.target.value)} />
          </label>
          <label className="space-y-1">
            <span className="text-xs text-muted-foreground">First due date (the rest fall on the same day each month)</span>
            <Input type="date" value={firstDue} onChange={(e) => setFirstDue(e.target.value)} />
          </label>
          <label className="space-y-1">
            <span className="text-xs text-muted-foreground">Paid by</span>
            <select value={mode} onChange={(e) => setMode(e.target.value as PayMode)} className="h-9 w-full rounded-md border bg-background px-2 text-sm">
              <option value="pdc">Post-dated cheques (PDC)</option>
              <option value="cash">Cash — through a Cash Request each month</option>
            </select>
          </label>
          {mode === "pdc" && (
            <div className="grid grid-cols-2 gap-2">
              <label className="space-y-1">
                <span className="text-xs text-muted-foreground">Bank</span>
                <Input value={bank} onChange={(e) => setBank(e.target.value)} placeholder="e.g. BDO" />
              </label>
              <label className="space-y-1">
                <span className="text-xs text-muted-foreground">First cheque no. (the rest follow)</span>
                <Input value={firstCheck} onChange={(e) => setFirstCheck(e.target.value)} placeholder="optional" />
              </label>
            </div>
          )}
        </div>

        {preview && (
          <div className="rounded-md border bg-muted/30 p-2 text-xs">
            <span className="font-medium">{preview.length} months of {peso(preview[0].amount)}</span>
            {preview[preview.length - 1].amount !== preview[0].amount && <> (last month {peso(preview[preview.length - 1].amount)})</>}
            {" · "}{day(preview[0].dueYMD)} → {day(preview[preview.length - 1].dueYMD)}
            {mode === "pdc" && preview[0].checkNo && <> · cheques {preview[0].checkNo} – {preview[preview.length - 1].checkNo}</>}
          </div>
        )}
        {fit && (
          <div className={`space-y-2 rounded-md border p-2 text-xs ${fit.over.length ? "border-amber-400 bg-amber-50/60 dark:border-amber-800 dark:bg-amber-950/30" : "border-emerald-300 bg-emerald-50/50 dark:border-emerald-900 dark:bg-emerald-950/30"}`} data-testid="affordability">
            <div className={`font-semibold ${fit.over.length ? "text-amber-800 dark:text-amber-300" : "text-emerald-800 dark:text-emerald-300"}`}>
              {fit.over.length
                ? `Over the ${peso(ceiling)} ceiling in ${fit.over.length} month${fit.over.length === 1 ? "" : "s"} — ${fit.over.slice(0, 4).map((m) => `${ymLabel(m.ym, true)} ${peso(m.total)}`).join(", ")}${fit.over.length > 4 ? ", …" : ""}`
                : `Fits within the ${peso(ceiling)} ceiling every month of the plan`}
            </div>
            {fit.over.length > 0 && (
              <div className="text-muted-foreground">A warning only — Save plan still works. Starting later, more months or a smaller instalment keeps it within the ceiling.</div>
            )}
            <CommitmentChart months={fit.chart} ceiling={ceiling} />
          </div>
        )}
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" disabled={busy || !preview || !supplier.trim()} onClick={save}>{busy ? "Saving…" : "Save plan"}</Button>
          <Button size="sm" variant="outline" disabled={busy} onClick={onDone}>Cancel</Button>
          {err && <span className="text-xs text-destructive">{err}</span>}
        </div>
      </CardContent>
    </Card>
  );
}

// --- One plan ------------------------------------------------------------------------------

function PlanCard({ p, canKeep, admin, todayYMD, startOpen }: { p: PlanView; canKeep: boolean; admin: boolean; todayYMD: string; startOpen: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(startOpen);
  const [showHistory, setShowHistory] = useState(false);
  const [runOpen, setRunOpen] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const s = p.summary;
  const live = !p.cancelled && canKeep;

  async function act(fn: () => Promise<Result>) {
    setBusy(true);
    setErr(null);
    const e = await run(fn);
    setBusy(false);
    if (e) return setErr(e);
    router.refresh();
  }

  return (
    <Card id={`plan-${p.id}`} className={`scroll-mt-20 ${s.overdue ? "border-red-300 dark:border-red-900" : ""}`}>
      <CardContent className="space-y-3 pt-4 text-sm">
        <button type="button" onClick={() => setOpen((o) => !o)} className="flex w-full flex-wrap items-start justify-between gap-2 text-left">
          <div className="min-w-0">
            <div className="flex items-center gap-1 font-semibold">
              {open ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
              {p.supplier}
              {p.cancelled && <span className="ml-2 rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">Cancelled</span>}
            </div>
            <div className="text-xs text-muted-foreground">
              {p.description || "—"}
              {p.po && <> · <Link href={`/purchasing/po/${p.po.prId}`} className="text-primary hover:underline" onClick={(e) => e.stopPropagation()}>{p.po.poNumber}</Link></>}
              {" · "}{s.monthsPaid} of {p.months.length} months paid
              {" · "}<span className={p.budgetLine === "materials" ? "" : "text-sky-700 dark:text-sky-400"}>{p.budgetLine === "materials" ? "Materials" : "Loans ceiling"}</span>
            </div>
          </div>
          <div className="text-right">
            <div className="text-xs text-muted-foreground">Balance</div>
            <div className="text-lg font-semibold tabular-nums">{peso(s.balance)}</div>
            <div className="text-[11px] text-muted-foreground">
              {s.next ? <>Next: {day(s.next.dueYMD)} · {peso(s.next.amount)} {s.next.mode === "pdc" ? "PDC" : "cash"}</> : p.cancelled ? "" : "Fully paid"}
              {s.overdue > 0 && <span className="ml-1 font-semibold text-red-600">· {s.overdue} overdue</span>}
            </div>
          </div>
        </button>

        {open && (
          <>
            <div className="grid gap-2 text-xs sm:grid-cols-4">
              <div><span className="text-muted-foreground">Total price</span><div className="font-medium tabular-nums">{peso(p.total)}</div></div>
              <div><span className="text-muted-foreground">Down payment</span><div className="font-medium tabular-nums">{p.downPayment ? `${peso(p.downPayment)} · ${day(p.downPaymentYMD)}` : "—"}</div></div>
              <div><span className="text-muted-foreground">Scheduled (incl. extras)</span><div className="font-medium tabular-nums">{peso(s.scheduled)}</div></div>
              <div><span className="text-muted-foreground">Paid so far</span><div className="font-medium tabular-nums">{peso(s.paid)}</div></div>
            </div>
            {p.cancelled && <p className="text-xs text-muted-foreground">Cancelled by {p.cancelled.byName} · {when(p.cancelled.at)} — {p.cancelled.reason}</p>}

            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-sm">
                <thead>
                  <tr className="border-b text-left text-xs text-muted-foreground">
                    <th className="py-1.5 pr-2 font-medium">#</th>
                    <th className="py-1.5 pr-2 font-medium">Due</th>
                    <th className="py-1.5 pr-2 text-right font-medium">Amount</th>
                    <th className="py-1.5 pr-2 font-medium">Paid by</th>
                    <th className="py-1.5 pr-2 font-medium">Status</th>
                    <th className="py-1.5 font-medium" />
                  </tr>
                </thead>
                <tbody>
                  {p.months.map((m) => <MonthRow key={m.n} planId={p.id} m={m} total={p.months.length} live={live} todayYMD={todayYMD} />)}
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap items-center gap-2 border-t pt-2 text-xs">
              {live && p.months.some((m) => m.mode === "pdc" && !m.cleared) && (
                <button type="button" onClick={() => setRunOpen((o) => !o)} className="rounded border px-2 py-0.5 font-medium hover:bg-accent">Number cheques</button>
              )}
              {(() => {
                // Past cash months still open (no Cash Request on its way) — paid before the plan was entered.
                const past = p.months.filter((m) => m.mode === "cash" && m.dueYMD <= todayYMD && m.state !== "paid" && m.state !== "cash_requested");
                if (!live || past.length === 0) return null;
                return (
                  <button type="button" disabled={busy} className="rounded border px-2 py-0.5 font-medium hover:bg-accent"
                    onClick={() => {
                      if (!window.confirm(`Record months ${past.map((m) => m.n).join(", ")} as paid in cash, each on its due date (${past.map((m) => day(m.dueYMD)).join(", ")})?`)) return;
                      const note = window.prompt("Note (optional) — e.g. Paid before the plan was entered", "Paid before the plan was entered");
                      if (note === null) return;
                      act(() => markCashMonthsPaid(p.id, past.map((m) => ({ n: m.n, onYMD: m.dueYMD })), note));
                    }}>
                    Mark past cash months paid ({past.length})
                  </button>
                );
              })()}
              {live && p.months.some((m) => m.mode === "pdc" && !m.cleared && !m.photo) && (
                <label className={`cursor-pointer rounded border px-2 py-0.5 font-medium hover:bg-accent ${busy ? "pointer-events-none opacity-50" : ""}`}>
                  {busy ? "Uploading…" : "Upload cheque photos"}
                  <input type="file" accept="image/*,application/pdf" multiple className="hidden" disabled={busy}
                    onChange={async (e) => {
                      const files = [...(e.target.files ?? [])].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
                      e.target.value = "";
                      const targets = p.months.filter((m) => m.mode === "pdc" && !m.cleared && !m.photo);
                      if (files.length === 0) return;
                      const use = files.slice(0, targets.length);
                      if (!window.confirm(`Attach ${use.length} photo${use.length === 1 ? "" : "s"} to months ${targets.slice(0, use.length).map((m) => m.n).join(", ")}, in file-name order?${files.length > targets.length ? ` (${files.length - targets.length} extra file${files.length - targets.length === 1 ? "" : "s"} will be skipped.)` : ""}`)) return;
                      await act(async () => {
                        const items = [];
                        for (let i = 0; i < use.length; i++) {
                          const doc = await uploadDocument("/api/installment-uploads", use[i], { planId: p.id });
                          items.push({ n: targets[i].n, path: doc.path, name: doc.name, uploadedAt: doc.uploadedAt });
                        }
                        return attachInstallmentPhotos(p.id, items);
                      });
                    }} />
                </label>
              )}
              {live && (
                <label className="inline-flex items-center gap-1">
                  <span className="text-muted-foreground">Counts on</span>
                  <select aria-label="Budget line" value={p.budgetLine} disabled={busy}
                    onChange={(e) => act(() => setInstallmentBudgetLine(p.id, e.target.value))}
                    className="h-6 rounded border bg-background px-1 text-xs">
                    <option value="loans">Loans ceiling</option>
                    <option value="materials">Materials</option>
                  </select>
                </label>
              )}
              <button type="button" onClick={() => setShowHistory((o) => !o)} className="font-medium text-primary hover:underline">History ({p.history.length})</button>
              {canKeep && <LedgerLinks supplier={p.supplier} label={`${p.supplier} ledger`} />}
              {live && (
                <button type="button" disabled={busy} className="text-muted-foreground hover:text-destructive"
                  onClick={() => { const why = window.prompt("Why is this plan being cancelled?", ""); if (why) act(() => cancelInstallmentPlan(p.id, why)); }}>
                  Cancel plan
                </button>
              )}
              {admin && (
                <button type="button" disabled={busy} className="text-destructive hover:underline"
                  onClick={() => { if (window.confirm("Delete this plan permanently? Use this only for a plan entered by mistake.")) act(() => deleteInstallmentPlan(p.id)); }}>
                  Delete (admin)
                </button>
              )}
              <span className="text-muted-foreground">Set up by {p.createdBy.byName} · {when(p.createdBy.at)}</span>
              {err && <span className="text-destructive">{err}</span>}
            </div>
            {runOpen && <ChequeRun planId={p.id} months={p.months} onDone={() => setRunOpen(false)} />}
            {showHistory && (
              <ul className="space-y-1 rounded-md border bg-muted/30 p-2 text-xs">
                {p.history.map((h, i) => <li key={i}><span className="text-muted-foreground">{when(h.at)} · {h.byName}:</span> {h.text}</li>)}
              </ul>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}

function ChequeRun({ planId, months, onDone }: { planId: string; months: MonthView[]; onDone: () => void }) {
  const router = useRouter();
  const open = months.filter((m) => m.mode === "pdc" && !m.cleared);
  const [fromN, setFromN] = useState(String(open[0]?.n ?? 1));
  const [bank, setBank] = useState(open[0]?.bank ?? "");
  const [first, setFirst] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  return (
    <div className="flex flex-wrap items-end gap-2 rounded-md border bg-muted/30 p-2 text-xs">
      <label className="space-y-1"><span className="text-muted-foreground">From month</span>
        <select value={fromN} onChange={(e) => setFromN(e.target.value)} className="h-8 rounded-md border bg-background px-2">
          {open.map((m) => <option key={m.n} value={m.n}>{m.n} · {day(m.dueYMD)}</option>)}
        </select>
      </label>
      <label className="space-y-1"><span className="text-muted-foreground">Bank</span><Input className="h-8 w-32" value={bank} onChange={(e) => setBank(e.target.value)} /></label>
      <label className="space-y-1"><span className="text-muted-foreground">First cheque no.</span><Input className="h-8 w-40" value={first} onChange={(e) => setFirst(e.target.value)} /></label>
      <Button size="sm" className="h-8" disabled={busy || !first.trim()} onClick={async () => {
        setBusy(true); setErr(null);
        const e = await run(() => setChequeRun(planId, Number(fromN), bank, first));
        setBusy(false);
        if (e) return setErr(e);
        onDone(); router.refresh();
      }}>{busy ? "Saving…" : "Number them"}</Button>
      <span className="text-muted-foreground">Numbers every PDC month from there on, one after another.</span>
      {err && <span className="text-destructive">{err}</span>}
    </div>
  );
}

function MonthRow({ planId, m, total, live, todayYMD }: { planId: string; m: MonthView; total: number; live: boolean; todayYMD: string }) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [f, setF] = useState({ dueYMD: m.dueYMD, amount: String(m.amount), extra: m.extra ? String(m.extra) : "", extraNote: m.extraNote, mode: m.mode, bank: m.bank, checkNo: m.checkNo });

  async function act(fn: () => Promise<Result>, after?: () => void) {
    setBusy(true);
    setErr(null);
    const e = await run(fn);
    setBusy(false);
    if (e) return setErr(e);
    after?.();
    router.refresh();
  }

  const locked = m.state === "paid" || m.state === "cash_requested";

  if (editing) {
    return (
      <tr className="border-b bg-amber-50/50 align-top dark:bg-amber-950/20">
        <td className="py-1.5 pr-2">{m.n}</td>
        <td className="py-1.5 pr-2"><Input type="date" className="h-8 w-36" value={f.dueYMD} onChange={(e) => setF({ ...f, dueYMD: e.target.value })} /></td>
        <td className="py-1.5 pr-2">
          <Input className="h-8 w-28 text-right" inputMode="decimal" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} />
          <div className="mt-1 flex gap-1">
            <Input className="h-8 w-28 text-right" inputMode="decimal" placeholder="+ extra" value={f.extra} onChange={(e) => setF({ ...f, extra: e.target.value })} />
          </div>
          <Input className="mt-1 h-8 w-44" placeholder="Extra is for… (interest, late fee)" value={f.extraNote} onChange={(e) => setF({ ...f, extraNote: e.target.value })} />
        </td>
        <td className="py-1.5 pr-2">
          <select value={f.mode} onChange={(e) => setF({ ...f, mode: e.target.value as PayMode })} className="h-8 rounded-md border bg-background px-2 text-sm">
            <option value="pdc">PDC</option>
            <option value="cash">Cash</option>
          </select>
          {f.mode === "pdc" && (
            <div className="mt-1 space-y-1">
              <Input className="h-8 w-32" placeholder="Bank" value={f.bank} onChange={(e) => setF({ ...f, bank: e.target.value })} />
              <Input className="h-8 w-32" placeholder="Cheque no." value={f.checkNo} onChange={(e) => setF({ ...f, checkNo: e.target.value })} />
            </div>
          )}
        </td>
        <td className="py-1.5 pr-2" colSpan={2}>
          <div className="flex flex-wrap gap-1">
            <Button size="sm" className="h-7 text-xs" disabled={busy} onClick={() => act(() => updateInstallmentMonth(planId, m.n, f), () => setEditing(false))}>{busy ? "Saving…" : "Save"}</Button>
            <Button size="sm" variant="outline" className="h-7 text-xs" disabled={busy} onClick={() => setEditing(false)}>Cancel</Button>
          </div>
          {err && <div className="mt-1 text-xs text-destructive">{err}</div>}
        </td>
      </tr>
    );
  }

  return (
    <tr className="border-b align-top">
      <td className="py-1.5 pr-2 text-muted-foreground">{m.n}/{total}</td>
      <td className="py-1.5 pr-2 whitespace-nowrap">
        {day(m.dueYMD)}
        {m.moves.length > 0 && <div className="text-[11px] text-muted-foreground">moved from {day(m.moves[0].from)} · {m.moves[m.moves.length - 1].reason}</div>}
      </td>
      <td className="py-1.5 pr-2 text-right tabular-nums">
        {peso(m.due)}
        {m.extra > 0 && <div className="text-[11px] text-muted-foreground">{peso(m.amount)} + {peso(m.extra)} {m.extraNote}</div>}
      </td>
      <td className="py-1.5 pr-2 text-xs">
        {m.mode === "pdc" ? (
          <>
            PDC{m.bank ? ` · ${m.bank}` : ""}{m.checkNo ? <span className="font-mono"> #{m.checkNo}</span> : <span className="text-muted-foreground"> · no cheque no.</span>}
            <div className="mt-0.5 flex flex-wrap items-center gap-2">
              {m.photo && (
                <a href={`/api/installment-uploads?path=${encodeURIComponent(m.photo.path)}`} target="_blank" rel="noreferrer" className="font-medium text-primary hover:underline">View cheque</a>
              )}
              {live && !m.cleared && (
                <label className={`cursor-pointer text-muted-foreground hover:text-foreground hover:underline ${busy ? "pointer-events-none opacity-50" : ""}`}>
                  {m.photo ? "Replace photo" : "Attach photo"}
                  <input type="file" accept="image/*,application/pdf" className="hidden" disabled={busy}
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      e.target.value = "";
                      if (!f) return;
                      await act(async () => {
                        const doc = await uploadDocument("/api/installment-uploads", f, { planId });
                        return attachInstallmentPhotos(planId, [{ n: m.n, path: doc.path, name: doc.name, uploadedAt: doc.uploadedAt }]);
                      });
                    }} />
                </label>
              )}
              {live && m.photo && !m.cleared && (
                <button type="button" disabled={busy} className="text-muted-foreground hover:text-destructive"
                  onClick={() => { if (window.confirm("Remove this cheque photo?")) act(() => removeInstallmentPhoto(planId, m.n)); }}>
                  Remove
                </button>
              )}
            </div>
          </>
        ) : (
          <>Cash{m.cashRequestId && <> · <Link href={`/cash-requests?id=${m.cashRequestId}`} className="text-primary hover:underline">CR {m.cashRequestNumber}</Link></>}</>
        )}
      </td>
      <td className="py-1.5 pr-2">
        <span className={`inline-block rounded-full border px-2 py-0.5 text-[11px] font-semibold ${STATE_TONE[m.state]}`}>{MONTH_STATE_LABEL[m.state]}</span>
        {m.cleared && <div className="text-[11px] text-muted-foreground">cleared {day(m.cleared.on)} · {m.cleared.byName}</div>}
        {m.paidManually && <div className="text-[11px] text-muted-foreground">paid {day(m.paidManually.on)} · recorded by {m.paidManually.byName}{m.paidManually.note ? ` — ${m.paidManually.note}` : ""}</div>}
        {m.mode === "cash" && m.cashStatus && m.state !== "paid" && m.state !== "cash_requested" && (
          <div className="text-[11px] text-muted-foreground">CR {m.cashRequestNumber} {m.cashStatus === "REJECTED" ? "rejected" : "cancelled"} — request again</div>
        )}
      </td>
      <td className="py-1.5 text-right">
        {live && (
          <div className="flex flex-wrap justify-end gap-1">
            {m.mode === "pdc" && !m.cleared && m.checkNo && (
              <Button size="sm" variant="outline" className="h-7 text-xs" disabled={busy}
                onClick={() => { const on = window.prompt("Date the cheque cleared (YYYY-MM-DD):", todayYMD); if (on) act(() => clearInstallmentCheque(planId, m.n, on.trim())); }}>
                Cleared
              </Button>
            )}
            {m.mode === "pdc" && !m.cleared && (
              <Button size="sm" variant="outline" className="h-7 text-xs" disabled={busy}
                onClick={() => {
                  const to = window.prompt("Move the cheque to which date? (YYYY-MM-DD)", m.dueYMD);
                  if (!to) return;
                  const why = window.prompt("Why? (e.g. insufficient funds, bounced, supplier agreed)", "");
                  if (why) act(() => moveInstallmentCheque(planId, m.n, to.trim(), why));
                }}>
                Move date
              </Button>
            )}
            {m.mode === "pdc" && m.cleared && (
              <Button size="sm" variant="ghost" className="h-7 text-xs" disabled={busy}
                onClick={() => { if (window.confirm(`Undo the clearing of cheque ${m.checkNo}?`)) act(() => unclearInstallmentCheque(planId, m.n)); }}>
                Undo cleared
              </Button>
            )}
            {m.mode === "cash" && m.state !== "paid" && m.state !== "cash_requested" && (
              <Button size="sm" className="h-7 text-xs" disabled={busy}
                onClick={() => { if (window.confirm(`Raise a Cash Request for ${peso(m.due)} (installment ${m.n} of ${total})?`)) act(() => requestInstallmentCash(planId, m.n)); }}>
                Request cash
              </Button>
            )}
            {m.mode === "cash" && m.state !== "paid" && m.state !== "cash_requested" && (
              <Button size="sm" variant="outline" className="h-7 text-xs" disabled={busy}
                onClick={() => {
                  const on = window.prompt("Paid on (YYYY-MM-DD) — for a payment made without a Cash Request:", m.dueYMD <= todayYMD ? m.dueYMD : todayYMD);
                  if (!on) return;
                  const note = window.prompt("Note (optional)", "");
                  if (note === null) return;
                  act(() => markCashMonthsPaid(planId, [{ n: m.n, onYMD: on.trim() }], note));
                }}>
                Mark paid
              </Button>
            )}
            {m.paidManually && (
              <Button size="sm" variant="ghost" className="h-7 text-xs" disabled={busy}
                onClick={() => { if (window.confirm(`Undo the cash payment recorded for month ${m.n}?`)) act(() => unmarkCashMonthPaid(planId, m.n)); }}>
                Undo paid
              </Button>
            )}
            {!locked && !m.cleared && (
              <Button size="sm" variant="ghost" className="h-7 text-xs" disabled={busy} onClick={() => setEditing(true)}>Edit</Button>
            )}
          </div>
        )}
        {err && <div className="mt-1 text-xs text-destructive">{err}</div>}
      </td>
    </tr>
  );
}
