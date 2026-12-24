"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CalendarRange, Pencil, Plus, Printer, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { BUDGET_GROUP_LABEL, BUDGET_LINES, BUDGET_LINE_LABEL, DEFAULT_TARGETS, isYm, targetAmount, targetsForMonth, ymLabel, type BudgetTargets, type TargetSchedule } from "@/lib/budget";
import type { BudgetEntry } from "@/lib/budget-data";
import { addBudgetEntry, removeBudgetEntry, removeBudgetTargetChange, saveBudgetTargets } from "./actions";

const peso = (n: number) => "₱" + n.toLocaleString("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const day = (ymd: string) => new Date(`${ymd}T00:00:00+08:00`).toLocaleDateString("en-PH", { timeZone: "Asia/Manila", month: "short", day: "numeric", year: "numeric" });

type Result = { ok: true } | { ok: false; error: string };
async function run(fn: () => Promise<Result>): Promise<string | null> {
  const r = await fn().catch((e) => ({ ok: false as const, error: e instanceof Error ? e.message : "Something went wrong." }));
  return r.ok ? null : r.error;
}

export function PrintButton() {
  return (
    <Button variant="outline" size="sm" onClick={() => window.print()}>
      <Printer className="mr-1 h-4 w-4" />Print / PDF
    </Button>
  );
}

// --- Edit targets ------------------------------------------------------------------------

/**
 * Edit targets — the admin and the Payment Approver. The owner: *"add an option
 * to edit and set date"*: the targets take effect from a chosen month (earlier
 * months keep theirs), or apply to every month before the first scheduled set.
 */
export function EditTargets({ schedule, viewYm }: { schedule: TargetSchedule; viewYm: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  /** "start", or the month the targets take effect from. */
  const [from, setFrom] = useState<string>(viewYm);
  const targetsAt = (f: string): BudgetTargets => (f === "start" ? schedule.base : targetsForMonth(schedule, f));
  const formOf = (targets: BudgetTargets) => Object.fromEntries(BUDGET_LINES.map((l) => [l.key, { basis: targets[l.key].basis as string, value: String(targets[l.key].value) }]));
  const init = () => formOf(targetsAt(from));
  const [form, setForm] = useState<Record<string, { basis: string; value: string }>>(init);
  const pickFrom = (f: string) => { setFrom(f); setForm(formOf(targetsAt(f))); };
  const later = from === "start" ? schedule.changes : schedule.changes.filter((c) => c.from > from);
  const removeChange = (f: string) =>
    start(async () => {
      if (!window.confirm(`Remove the targets set from ${ymLabel(f)}? Those months go back to the set before it.`)) return;
      const e = await run(() => removeBudgetTargetChange(f));
      setErr(e);
      if (!e) router.refresh();
    });
  const [sample, setSample] = useState("7000000");
  const [err, setErr] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const sales = Number(sample.replace(/,/g, "")) || 0;
  const amountOf = (k: string) => {
    const f = form[k];
    const v = Number(f.value.replace(/,/g, ""));
    return Number.isFinite(v) ? targetAmount({ basis: f.basis === "fixed" ? "fixed" : "pct", value: v }, sales) : 0;
  };
  const allocated = BUDGET_LINES.reduce((s, l) => s + amountOf(l.key), 0);
  const surplus = sales - allocated;

  const save = () =>
    start(async () => {
      const e = await run(() => saveBudgetTargets(form, from));
      setErr(e);
      if (!e) {
        setOpen(false);
        router.refresh();
      }
    });

  if (!open) {
    return (
      <Button variant="outline" size="sm" onClick={() => { setFrom(viewYm); setForm(formOf(targetsAt(viewYm))); setErr(null); setOpen(true); }}>
        <Pencil className="mr-1 h-4 w-4" />Edit targets
      </Button>
    );
  }
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/40 p-4" role="dialog" aria-label="Edit budget targets">
      <Card className="my-6 w-full max-w-2xl">
        <CardContent className="space-y-3 p-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold">Budget targets</h2>
            <Button variant="ghost" size="sm" onClick={() => setOpen(false)} aria-label="Close"><X className="h-4 w-4" /></Button>
          </div>
          <p className="text-sm text-muted-foreground">
            Each line is a % of the month&apos;s sales (net of VAT) or a fixed peso amount. The retained surplus is whatever is left.
            Every change is kept in the change list.
          </p>
          <div className="space-y-1.5 rounded-md border p-2 text-sm">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-medium">Apply from</span>
              <label className="inline-flex items-center gap-1">
                <input type="radio" name="from" checked={from !== "start"} onChange={() => pickFrom(viewYm)} />
                <Input
                  type="month"
                  aria-label="Targets start from month"
                  value={from === "start" ? viewYm : from}
                  onChange={(e) => isYm(e.target.value) && pickFrom(e.target.value)}
                  className="h-8 w-40"
                />
                <span className="text-muted-foreground">onward</span>
              </label>
              <label className="inline-flex items-center gap-1">
                <input type="radio" name="from" checked={from === "start"} onChange={() => pickFrom("start")} aria-label="Every month" />
                {schedule.changes.length ? `every month before ${ymLabel(schedule.changes[0].from)}` : "every month"}
              </label>
            </div>
            <p className="text-xs text-muted-foreground">
              {from === "start"
                ? "Changes the targets of every month that no dated set covers."
                : `${ymLabel(from)} and the months after it use these targets; earlier months keep theirs.`}
              {later.length > 0 && ` A set already starting ${later.map((c) => ymLabel(c.from)).join(", ")} still takes over from its month.`}
            </p>
            {schedule.changes.length > 0 && (
              <ul className="space-y-0.5 text-xs">
                {schedule.changes.map((c) => (
                  <li key={c.from} className="flex items-center gap-2">
                    <span>Targets set from <b>{ymLabel(c.from)}</b></span>
                    <button type="button" className="text-primary hover:underline" onClick={() => pickFrom(c.from)}>Edit</button>
                    <button type="button" className="text-muted-foreground hover:text-destructive" onClick={() => removeChange(c.from)} disabled={pending} aria-label={`Remove the targets from ${ymLabel(c.from)}`}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
          {(["variable", "fixed", "setaside"] as const).map((g) => (
            <div key={g} className="space-y-1">
              <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{BUDGET_GROUP_LABEL[g]}</div>
              {BUDGET_LINES.filter((l) => l.group === g).map((l) => (
                <div key={l.key} className="grid grid-cols-[minmax(0,1fr)_6.5rem_7rem] items-center gap-2 text-sm sm:grid-cols-[minmax(0,1fr)_6.5rem_8rem_7rem]">
                  <label htmlFor={`t-${l.key}`} className="min-w-0 truncate">{l.label}</label>
                  <select
                    aria-label={`${l.label} basis`}
                    value={form[l.key].basis}
                    onChange={(e) => setForm({ ...form, [l.key]: { ...form[l.key], basis: e.target.value } })}
                    className="h-9 rounded-md border bg-background px-2 text-sm"
                  >
                    <option value="pct">% of sales</option>
                    <option value="fixed">₱ fixed</option>
                  </select>
                  <Input
                    id={`t-${l.key}`}
                    inputMode="decimal"
                    value={form[l.key].value}
                    onChange={(e) => setForm({ ...form, [l.key]: { ...form[l.key], value: e.target.value } })}
                    className="text-right tabular-nums"
                  />
                  <div className="hidden text-right text-xs tabular-nums text-muted-foreground sm:block">{peso(amountOf(l.key))}</div>
                </div>
              ))}
            </div>
          ))}
          <div className="flex flex-wrap items-center gap-2 rounded-md bg-muted/60 p-2 text-sm">
            <span>At sales of</span>
            <Input aria-label="Sample sales" inputMode="decimal" value={sample} onChange={(e) => setSample(e.target.value)} className="h-8 w-32 text-right tabular-nums" />
            <span>
              the lines take {peso(allocated)} and the surplus is{" "}
              <b className={surplus < 0 ? "text-red-600" : ""}>{peso(surplus)}{sales > 0 ? ` (${((surplus / sales) * 100).toFixed(2)}%)` : ""}</b>.
            </span>
          </div>
          {err && <div className="text-sm text-red-600">{err}</div>}
          <div className="flex flex-wrap justify-between gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setForm(Object.fromEntries(BUDGET_LINES.map((l) => [l.key, { basis: DEFAULT_TARGETS[l.key].basis, value: String(DEFAULT_TARGETS[l.key].value) }])))}
            >
              Reset to Version B
            </Button>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={() => setOpen(false)}>Cancel</Button>
              <Button size="sm" onClick={save} disabled={pending}>{pending ? "Saving…" : "Save targets"}</Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

// --- Date range --------------------------------------------------------------------------

/**
 * Show the budget for any dates — the owner: *"add an option to … set date"*.
 * Everyone who can see the budget (admin, Payment Approver, Accounting) can use it.
 */
export function BudgetDateRange({ fromYMD, toYMD, isRange }: { fromYMD: string; toYMD: string; isRange: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(isRange);
  const [from, setFrom] = useState(fromYMD);
  const [to, setTo] = useState(toYMD);
  if (!open) {
    return (
      <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
        <CalendarRange className="mr-1 h-4 w-4" />Set dates
      </Button>
    );
  }
  const ok = /^\d{4}-\d{2}-\d{2}$/.test(from) && /^\d{4}-\d{2}-\d{2}$/.test(to);
  return (
    <form
      className="flex flex-wrap items-center gap-1.5 rounded-md border px-2 py-1 text-sm"
      onSubmit={(e) => { e.preventDefault(); if (ok) router.push(`/budget?from=${from}&to=${to}`); }}
    >
      <CalendarRange className="h-4 w-4 text-muted-foreground" />
      <Input type="date" aria-label="From date" value={from} onChange={(e) => setFrom(e.target.value)} className="h-8 w-36" />
      <span className="text-muted-foreground">to</span>
      <Input type="date" aria-label="To date" value={to} onChange={(e) => setTo(e.target.value)} className="h-8 w-36" />
      <Button type="submit" size="sm" className="h-8" disabled={!ok}>Show</Button>
      {isRange
        ? <Button asChild variant="ghost" size="sm" className="h-8"><Link href={`/budget?m=${toYMD.slice(0, 7)}`}>Whole month</Link></Button>
        : <Button type="button" variant="ghost" size="sm" className="h-8" onClick={() => setOpen(false)} aria-label="Close"><X className="h-4 w-4" /></Button>}
    </form>
  );
}

// --- Amounts entered by hand ---------------------------------------------------------------

export function BudgetEntries({ ym, entries, canEdit, todayYMD }: { ym: string; entries: BudgetEntry[]; canEdit: boolean; todayYMD: string }) {
  const router = useRouter();
  const [adding, setAdding] = useState(false);
  const [line, setLine] = useState("payroll");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [dateYMD, setDateYMD] = useState(todayYMD.startsWith(ym) ? todayYMD : `${ym}-01`);
  const [err, setErr] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const add = () =>
    start(async () => {
      const e = await run(() => addBudgetEntry({ ym, line, amount, note, dateYMD }));
      setErr(e);
      if (!e) {
        setAmount("");
        setNote("");
        setAdding(false);
        router.refresh();
      }
    });
  const remove = (id: string) =>
    start(async () => {
      if (!window.confirm("Remove this entry?")) return;
      const e = await run(() => removeBudgetEntry({ ym, id }));
      setErr(e);
      if (!e) router.refresh();
    });

  if (!canEdit && entries.length === 0) return null;
  return (
    <Card>
      <CardContent className="space-y-2 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="font-semibold">Entered by hand this month</div>
            <div className="text-xs text-muted-foreground">
              What the system doesn&apos;t see — payroll paid outside it, the income tax and the reserve set aside, a bill paid by bank transfer. A negative amount corrects a line down.
            </div>
          </div>
          {canEdit && !adding && (
            <Button size="sm" variant="outline" onClick={() => setAdding(true)} className="print:hidden"><Plus className="mr-1 h-4 w-4" />Add an amount</Button>
          )}
        </div>
        {adding && (
          <div className="grid gap-2 rounded-md border p-2 sm:grid-cols-[12rem_8rem_9rem_minmax(0,1fr)_auto]">
            <select aria-label="Budget line" value={line} onChange={(e) => setLine(e.target.value)} className="h-9 rounded-md border bg-background px-2 text-sm">
              {BUDGET_LINES.map((l) => <option key={l.key} value={l.key}>{l.label}</option>)}
            </select>
            <Input aria-label="Amount" placeholder="Amount" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} className="text-right tabular-nums" />
            <Input aria-label="Date" type="date" value={dateYMD} min={`${ym}-01`} max={`${ym}-31`} onChange={(e) => setDateYMD(e.target.value)} />
            <Input aria-label="What it is" placeholder="What it is — e.g. Dec 1–15 payroll, office" value={note} onChange={(e) => setNote(e.target.value)} />
            <div className="flex gap-2">
              <Button size="sm" onClick={add} disabled={pending}>{pending ? "Saving…" : "Add"}</Button>
              <Button size="sm" variant="ghost" onClick={() => { setAdding(false); setErr(null); }}>Cancel</Button>
            </div>
          </div>
        )}
        {err && <div className="text-sm text-red-600">{err}</div>}
        {entries.length === 0 ? (
          <div className="text-sm text-muted-foreground">Nothing entered for this month.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <tbody>
                {entries.map((e) => (
                  <tr key={e.id} className="border-t">
                    <td className="whitespace-nowrap py-1.5 pr-2 text-muted-foreground">{day(e.dateYMD)}</td>
                    <td className="py-1.5 pr-2">{BUDGET_LINE_LABEL[e.line]}</td>
                    <td className="py-1.5 pr-2">{e.note}<span className="text-xs text-muted-foreground"> · {e.byName}</span></td>
                    <td className="whitespace-nowrap py-1.5 pr-2 text-right tabular-nums">{peso(e.amount)}</td>
                    <td className="w-8 py-1.5 text-right print:hidden">
                      {canEdit && (
                        <button type="button" onClick={() => remove(e.id)} disabled={pending} className="text-muted-foreground hover:text-red-600" aria-label={`Remove ${e.note}`}>
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
