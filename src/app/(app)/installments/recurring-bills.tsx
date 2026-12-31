"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarClock, ChevronDown, ChevronRight, ClipboardPaste, Pencil, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { formatCurrency } from "@/lib/utils";
import { BUDGET_LINE_LABEL, type BudgetLineKey } from "@/lib/budget";
import { BILL_CATEGORIES, billMonths, monthName, monthlyByCategory, nextUnpaid, parseBillRows, type RecurringBill } from "@/lib/recurring-bills";
import { addBills, updateBill, markBillPaid, stopBill, deleteBill, type BillInput } from "./bill-actions";

/**
 * Recurring bills (lib/recurring-bills): rent, internet and phone plans,
 * subscriptions — each with its due day, the months marked paid, and My
 * Dashboard reminders 7 days ahead and once overdue.
 */

const peso = (n: number) => formatCurrency(n, "PHP");
const fmtDay = (ymd: string) => {
  const [y, m, d] = ymd.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-PH", { month: "short", day: "numeric", year: "numeric" });
};
const ordinal = (n: number) => `${n}${n % 10 === 1 && n !== 11 ? "st" : n % 10 === 2 && n !== 12 ? "nd" : n % 10 === 3 && n !== 13 ? "rd" : "th"}`;

export function RecurringBills({ bills, canKeep, admin, todayYMD, targets, focusId }: {
  bills: RecurringBill[];
  canKeep: boolean;
  admin: boolean;
  todayYMD: string;
  /** The Budget's fixed monthly target per category this month (null = a % target / none). */
  targets: Partial<Record<BudgetLineKey, number | null>>;
  focusId: string | null;
}) {
  const [adding, setAdding] = useState<"one" | "paste" | null>(null);
  const [showStopped, setShowStopped] = useState(false);
  const live = bills.filter((b) => !b.stopped);
  const stopped = bills.filter((b) => b.stopped);
  const totals = monthlyByCategory(bills);
  const overdue = live.filter((b) => nextUnpaid(b, todayYMD)?.state === "overdue").length;
  const soon = live.filter((b) => nextUnpaid(b, todayYMD)?.state === "due_soon").length;
  const cats = BILL_CATEGORIES.filter((c) => live.some((b) => b.category === c));

  return (
    <section id="bills" className="space-y-3 rounded-lg border p-4" data-testid="recurring-bills">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-semibold"><CalendarClock className="h-5 w-5" /> Recurring bills</h2>
          <p className="text-xs text-muted-foreground">
            Fixed monthly payments with no end — rent, internet and phone plans, subscriptions. My Dashboard reminds
            Accounting, the Payment Approver and the admin 7 days before each is due, and keeps reminding once it&apos;s
            overdue, until it&apos;s marked paid. Pay them through a Cash Request tagged with the same category, so the
            Budget counts the spending.
          </p>
        </div>
        {canKeep && (
          <div className="flex gap-2">
            <Button size="sm" variant="outline" onClick={() => setAdding(adding === "paste" ? null : "paste")}><ClipboardPaste className="mr-1 h-4 w-4" /> Paste from Excel</Button>
            <Button size="sm" onClick={() => setAdding(adding === "one" ? null : "one")}><Plus className="mr-1 h-4 w-4" /> Add bill</Button>
          </div>
        )}
      </div>

      {adding === "one" && <BillForm todayYMD={todayYMD} onClose={() => setAdding(null)} />}
      {adding === "paste" && <PasteForm todayYMD={todayYMD} onClose={() => setAdding(null)} />}

      {live.length > 0 && (
        <div className="flex flex-wrap gap-2 text-xs">
          {overdue > 0 && <Badge variant="destructive">{overdue} overdue</Badge>}
          {soon > 0 && <Badge variant="warning">{soon} due within 7 days</Badge>}
          {cats.map((c) => {
            const t = targets[c];
            const total = totals[c] ?? 0;
            return (
              <span key={c} className="rounded-full border px-2.5 py-0.5" data-testid={`bill-total-${c}`}>
                {BUDGET_LINE_LABEL[c]} <b>{peso(total)}</b>/month
                {t != null && (
                  <span className={t < total - 0.005 ? "text-destructive" : "text-muted-foreground"}> · Budget target {peso(t)}{t < total - 0.005 ? " — below the bills" : ""}</span>
                )}
              </span>
            );
          })}
        </div>
      )}

      {live.length === 0 && !adding && (
        <p className="py-4 text-center text-sm text-muted-foreground">No recurring bills yet.{canKeep ? " Add them one by one, or paste the rows from your sheet." : ""}</p>
      )}

      {cats.map((c) => (
        <div key={c} className="space-y-1">
          <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{BUDGET_LINE_LABEL[c]}</div>
          <div className="divide-y rounded-md border">
            {live
              .filter((b) => b.category === c)
              .sort((a, b) => (nextUnpaid(a, todayYMD)?.dueYMD ?? "9").localeCompare(nextUnpaid(b, todayYMD)?.dueYMD ?? "9"))
              .map((b) => <BillRow key={b.id} b={b} todayYMD={todayYMD} canKeep={canKeep} admin={admin} focus={b.id === focusId} />)}
          </div>
        </div>
      ))}

      {stopped.length > 0 && (
        <div>
          <button type="button" className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground" onClick={() => setShowStopped((v) => !v)}>
            {showStopped ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />} Stopped ({stopped.length})
          </button>
          {showStopped && (
            <div className="mt-1 divide-y rounded-md border">
              {stopped.map((b) => <BillRow key={b.id} b={b} todayYMD={todayYMD} canKeep={canKeep} admin={admin} focus={false} />)}
            </div>
          )}
        </div>
      )}
    </section>
  );
}

function useRun() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  async function run(p: Promise<{ ok: boolean; error?: string }>, after?: () => void) {
    setBusy(true);
    setErr(null);
    const r = await p.catch((e) => ({ ok: false, error: e instanceof Error ? e.message : "Failed" }));
    setBusy(false);
    if (!r.ok) return setErr(r.error ?? "Failed");
    after?.();
    router.refresh();
  }
  return { busy, err, run };
}

function BillRow({ b, todayYMD, canKeep, admin, focus }: { b: RecurringBill; todayYMD: string; canKeep: boolean; admin: boolean; focus: boolean }) {
  const { busy, err, run } = useRun();
  const [note, setNote] = useState("");
  const [open, setOpen] = useState(focus);
  const [editing, setEditing] = useState(false);
  const next = nextUnpaid(b, todayYMD);
  const months = useMemo(() => billMonths(b, todayYMD).reverse(), [b, todayYMD]);
  const lastPaid = months.find((m) => m.state === "paid");

  if (editing) return <div className="p-2"><BillForm todayYMD={todayYMD} bill={b} onClose={() => setEditing(false)} /></div>;

  const state = b.stopped ? <Badge variant="secondary">Stopped</Badge>
    : !b.dueDay ? <Badge variant="warning">Due day not set — no reminders yet</Badge>
    : !next ? <Badge variant="success">Paid up</Badge>
    : next.state === "overdue" ? <Badge variant="destructive">Overdue · {fmtDay(next.dueYMD)}</Badge>
    : next.state === "due_soon" ? <Badge variant="warning">{next.days === 0 ? "Due today" : `Due ${fmtDay(next.dueYMD)}`}</Badge>
    : <span className="text-muted-foreground">Next {fmtDay(next.dueYMD)}</span>;

  return (
    <div className={`px-3 py-2 text-xs ${focus ? "bg-amber-50" : ""}`} data-testid="bill-row">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <button type="button" onClick={() => setOpen((v) => !v)} className="inline-flex items-center gap-1 font-semibold" aria-expanded={open}>
          {open ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}{b.name}
        </button>
        <span className="tabular-nums font-semibold">{peso(b.amount)}</span>
        <span className="text-muted-foreground">{b.dueDay ? `every ${ordinal(b.dueDay)}` : "no due day"}{b.untilYM ? ` · until ${monthName(b.untilYM)}` : ""}</span>
        {canKeep && !b.dueDay && !b.stopped && (
          <Button size="sm" variant="outline" className="h-7" onClick={() => setEditing(true)}>Set due day</Button>
        )}
        {state}
        {lastPaid && <span className="text-muted-foreground">Last paid {monthName(lastPaid.ym)}</span>}
        {b.remarks && <span className="text-muted-foreground">· {b.remarks}</span>}
        {canKeep && next && !b.stopped && (
          <span className="ml-auto flex items-center gap-1.5">
            <Input className="h-7 w-48" value={note} onChange={(e) => setNote(e.target.value)} placeholder="OR / check no. / CR (optional)" aria-label={`Payment note for ${b.name}`} />
            <Button size="sm" className="h-7" disabled={busy} onClick={() => run(markBillPaid(b.id, next.ym, true, note), () => setNote(""))}>Mark {monthName(next.ym)} paid</Button>
          </span>
        )}
      </div>
      {open && (
        <div className="mt-2 space-y-1 pl-5">
          {b.stopped && <div className="text-muted-foreground">Stopped by {b.stopped.byName}, {fmtDay(b.stopped.at.slice(0, 10))} — {b.stopped.reason}</div>}
          <div className="flex flex-wrap gap-1.5">
            {months.map((m) => (
              <span key={m.ym} className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 ${m.state === "paid" ? "border-emerald-300 bg-emerald-50" : m.state === "overdue" ? "border-destructive/40 bg-destructive/5" : ""}`}
                title={m.payment ? `Paid — ${m.payment.byName}, ${fmtDay(m.payment.at.slice(0, 10))}${m.payment.note ? ` — ${m.payment.note}` : ""}` : `Due ${fmtDay(m.dueYMD)}`}>
                {monthName(m.ym)} · {m.state === "paid" ? `paid${m.payment?.note ? ` (${m.payment.note})` : ""}` : m.state === "overdue" ? "overdue" : m.state === "due_soon" ? "due soon" : "upcoming"}
                {canKeep && m.state === "paid" && (
                  <button type="button" className="text-muted-foreground hover:text-destructive" disabled={busy} onClick={() => run(markBillPaid(b.id, m.ym, false, ""))} title="Undo — mark unpaid">×</button>
                )}
                {canKeep && m.state !== "paid" && m.ym !== next?.ym && !b.stopped && (
                  <button type="button" className="font-semibold text-primary hover:underline" disabled={busy} onClick={() => run(markBillPaid(b.id, m.ym, true, note))}>mark paid</button>
                )}
              </span>
            ))}
          </div>
          {canKeep && (
            <div className="flex flex-wrap gap-2 pt-1">
              <Button size="sm" variant="outline" className="h-7" onClick={() => setEditing(true)}><Pencil className="mr-1 h-3.5 w-3.5" /> Edit</Button>
              {b.stopped ? (
                <Button size="sm" variant="outline" className="h-7" disabled={busy} onClick={() => run(stopBill(b.id, false, ""))}>Start again</Button>
              ) : (
                <Button size="sm" variant="outline" className="h-7" disabled={busy} onClick={() => {
                  const why = window.prompt(`Stop "${b.name}"? No more reminders. Why (e.g. moved out, plan cancelled)?`);
                  if (why && why.trim()) run(stopBill(b.id, true, why));
                }}>Stop</Button>
              )}
              {admin && (
                <Button size="sm" variant="outline" className="h-7 text-destructive" disabled={busy} onClick={() => { if (window.confirm(`Delete "${b.name}" and its payment history?`)) run(deleteBill(b.id)); }}>Delete</Button>
              )}
            </div>
          )}
        </div>
      )}
      {err && <p className="mt-1 text-destructive">{err}</p>}
    </div>
  );
}

function CategorySelect({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <select className="h-8 rounded-md border bg-background px-2 text-sm" value={value} onChange={(e) => onChange(e.target.value)} aria-label="Category">
      {BILL_CATEGORIES.map((c) => <option key={c} value={c}>{BUDGET_LINE_LABEL[c]}</option>)}
    </select>
  );
}

function BillForm({ todayYMD, bill, onClose }: { todayYMD: string; bill?: RecurringBill; onClose: () => void }) {
  const { busy, err, run } = useRun();
  const [v, setV] = useState<BillInput>({
    name: bill?.name ?? "",
    category: bill?.category ?? "rent",
    amount: bill?.amount ?? 0,
    dueDay: bill?.dueDay ?? 1,
    fromYM: bill?.fromYM ?? todayYMD.slice(0, 7),
    untilYM: bill?.untilYM ?? "",
    remarks: bill?.remarks ?? "",
  });
  const [amount, setAmount] = useState(bill ? String(bill.amount) : "");
  const save = () => {
    const input = { ...v, amount: Number(amount.replace(/,/g, "")) };
    run(bill ? updateBill(bill.id, input) : addBills([input]), onClose);
  };
  return (
    <div className="space-y-2 rounded-md border border-primary/30 bg-primary/5 p-3 text-xs" data-testid="bill-form">
      <div className="grid gap-2 sm:grid-cols-[2fr_1.4fr_1fr_80px_1fr_1fr]">
        <label className="space-y-0.5"><span className="text-muted-foreground">Name</span><Input className="h-8" value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} placeholder="e.g. Binangonan Plant" aria-label="Bill name" /></label>
        <label className="space-y-0.5"><span className="block text-muted-foreground">Category</span><CategorySelect value={v.category} onChange={(category) => setV({ ...v, category })} /></label>
        <label className="space-y-0.5"><span className="text-muted-foreground">Monthly amount (₱)</span><Input className="h-8 text-right" value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" aria-label="Monthly amount" /></label>
        <label className="space-y-0.5"><span className="text-muted-foreground">Due day</span><Input className="h-8" type="number" min={1} max={31} value={v.dueDay || ""} onChange={(e) => setV({ ...v, dueDay: Number(e.target.value) || 0 })} placeholder="later" aria-label="Due day" /></label>
        <label className="space-y-0.5"><span className="text-muted-foreground">From month</span><Input className="h-8" type="month" value={v.fromYM} onChange={(e) => setV({ ...v, fromYM: e.target.value })} aria-label="From month" /></label>
        <label className="space-y-0.5"><span className="text-muted-foreground">Until (optional)</span><Input className="h-8" type="month" value={v.untilYM} onChange={(e) => setV({ ...v, untilYM: e.target.value })} aria-label="Until month" /></label>
      </div>
      <Input className="h-8" value={v.remarks} onChange={(e) => setV({ ...v, remarks: e.target.value })} placeholder="Remarks (optional) — account no., landlord, plan" aria-label="Remarks" />
      <p className="text-[11px] text-muted-foreground">Reminders start from the “From” month — set it to the first month still to be paid.</p>
      <div className="flex items-center gap-2">
        <Button size="sm" className="h-8" disabled={busy || !v.name.trim() || !(Number(amount.replace(/,/g, "")) > 0)} onClick={save}>{busy ? "Saving…" : bill ? "Save" : "Add bill"}</Button>
        <Button size="sm" variant="ghost" className="h-8" onClick={onClose}>Cancel</Button>
        {err && <span className="text-destructive">{err}</span>}
      </div>
    </div>
  );
}

function PasteForm({ todayYMD, onClose }: { todayYMD: string; onClose: () => void }) {
  const { busy, err, run } = useRun();
  const [text, setText] = useState("");
  const [category, setCategory] = useState("rent");
  const [fromYM, setFromYM] = useState(todayYMD.slice(0, 7));
  const parsed = useMemo(() => parseBillRows(text), [text]);
  return (
    <div className="space-y-2 rounded-md border border-primary/30 bg-primary/5 p-3 text-xs" data-testid="bill-paste">
      <p>
        Copy your sheet — one section or all of it, titles included (Date · Name · Amount · Due · Remarks) — and paste it
        here. Each section title (Business Loan, Truck Loan, Rent, Subscription…) sets the category of the rows under it;
        the category below is for rows with no title above them. The due day comes from the Due column (“6th day”); two
        days (“12th &amp; 27th day”) make two bills with the amount split; a blank Due is left for you to set later (no
        reminders until then). An end in the remarks (“until 03/27/2027”, “… to May 7, 2030”) becomes the last month.
        Headers and total rows are skipped.
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-muted-foreground">Category (rows with no section title)</span><CategorySelect value={category} onChange={setCategory} />
        <span className="text-muted-foreground">First month to pay</span>
        <Input className="h-8 w-40" type="month" value={fromYM} onChange={(e) => setFromYM(e.target.value)} aria-label="First month to pay" />
      </div>
      <textarea className="h-32 w-full rounded-md border bg-background p-2 font-mono text-xs" value={text} onChange={(e) => setText(e.target.value)} placeholder="Paste rows here" aria-label="Pasted rows" />
      {parsed.bills.length > 0 && (
        <div className="rounded border bg-background p-2" data-testid="bill-paste-preview">
          <div className="mb-1 font-medium">{parsed.bills.length} bill(s) — {peso(parsed.bills.reduce((s, b) => s + b.amount, 0))} a month</div>
          {parsed.bills.map((b, i) => (
            <div key={i}>
              <span className="text-muted-foreground">{BUDGET_LINE_LABEL[(b.category ?? category) as BudgetLineKey]} · </span>
              <b>{b.name}</b> · {peso(b.amount)} · {b.dueDay ? `every ${ordinal(b.dueDay)}` : <span className="text-amber-700">due day later</span>}
              {b.untilYM ? ` · until ${monthName(b.untilYM)}` : ""}
            </div>
          ))}
        </div>
      )}
      {parsed.skipped.length > 0 && <p className="text-amber-700">Couldn&apos;t read: {parsed.skipped.join(" | ")}</p>}
      <div className="flex items-center gap-2">
        <Button size="sm" className="h-8" disabled={busy || parsed.bills.length === 0}
          onClick={() => run(addBills(parsed.bills.map((b) => ({ name: b.name, amount: b.amount, dueDay: b.dueDay, category: b.category ?? category, fromYM, untilYM: b.untilYM ?? "", remarks: b.remarks ?? "" }))), onClose)}>
          {busy ? "Adding…" : `Add ${parsed.bills.length || ""} bill${parsed.bills.length === 1 ? "" : "s"}`}
        </Button>
        <Button size="sm" variant="ghost" className="h-8" onClick={onClose}>Cancel</Button>
        {err && <span className="text-destructive">{err}</span>}
      </div>
    </div>
  );
}
