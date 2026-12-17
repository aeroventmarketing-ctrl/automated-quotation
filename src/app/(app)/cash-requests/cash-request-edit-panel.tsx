"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { History, Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CASH_CATEGORIES, CASH_TYPE_KEYS } from "@/lib/cash-request";
import { BudgetCategorySelect, type BudgetUsage } from "./budget-usage";
import { REQUISITION_DEPTS } from "@/lib/order-workflow";
import type { CashRequestRow } from "@/lib/cash-request-row";
import { editCashRequest } from "./actions";

const peso = (n: number) => "₱" + new Intl.NumberFormat("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);
const num = (s: string) => { const n = Number(s.replace(/,/g, "").trim()); return Number.isFinite(n) ? n : 0; };

type Line = { description: string; amount: string };

/**
 * Edit a cash request's details (lib/cash-request-edit) — purpose, type,
 * department, amount, breakdown and note. The status doesn't move; every save is
 * written to the request's edit history.
 */
export function CashRequestEditor({ r, onDone, usage }: { r: CashRequestRow; onDone: () => void; usage?: BudgetUsage | null }) {
  const router = useRouter();
  const [purpose, setPurpose] = useState(r.purpose);
  const [category, setCategory] = useState(r.categoryKey);
  const [budgetLine, setBudgetLine] = useState(r.budgetKey ?? "");
  const [dept, setDept] = useState(r.deptKey ?? "");
  const [lines, setLines] = useState<Line[]>(r.lines.map((l) => ({ description: l.description, amount: String(l.amount) })));
  // With a breakdown the amount follows its total unless typed over.
  const [amount, setAmount] = useState(r.lines.length ? "" : String(r.amount));
  const [note, setNote] = useState(r.note ?? "");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const linesTotal = lines.reduce((a, l) => a + num(l.amount), 0);
  const effective = amount.trim() !== "" ? num(amount) : linesTotal;
  const setLine = (i: number, k: keyof Line, v: string) => setLines((ls) => ls.map((l, j) => (j === i ? { ...l, [k]: v } : l)));

  async function save() {
    setBusy(true);
    setErr(null);
    const res = await editCashRequest(r.id, { purpose, category, budgetLine: budgetLine || undefined, dept: dept || null, amount, lines, note }).catch((e) => ({ ok: false as const, error: e instanceof Error ? e.message : "Couldn't save." }));
    setBusy(false);
    if (!res.ok) return setErr(res.error);
    onDone();
    router.refresh();
  }

  return (
    <div className="mt-2 space-y-2 rounded-md border border-amber-300 bg-amber-50/60 p-3 dark:border-amber-800 dark:bg-amber-950/30">
      <div className="text-xs font-semibold text-amber-800 dark:text-amber-300">Edit cash request {r.number}</div>
      <div className="grid gap-2 sm:grid-cols-2">
        <label className="space-y-1 text-xs sm:col-span-2">
          <span className="text-muted-foreground">What is the cash for?</span>
          <Input className="h-8" value={purpose} onChange={(e) => setPurpose(e.target.value)} />
        </label>
        <label className="space-y-1 text-xs">
          <span className="text-muted-foreground">Type</span>
          <select value={category} onChange={(e) => setCategory(e.target.value)} className="h-8 w-full rounded-md border bg-background px-2 text-sm">
            {CASH_CATEGORIES.filter((c) => CASH_TYPE_KEYS.includes(c.key) || c.key === r.categoryKey).map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
          </select>
        </label>
        <label className="space-y-1 text-xs">
          <span className="text-muted-foreground">Budget category</span>
          <BudgetCategorySelect value={budgetLine} onChange={setBudgetLine} usage={usage} amount={effective} alreadyCounted={r.status === "PENDING_APPROVAL" || r.status === "SUBMITTED" || r.status === "VOUCHER_READY" ? 0 : r.budgetKey === budgetLine ? effective : 0} className="h-8" required={false} />
        </label>
        <label className="space-y-1 text-xs">
          <span className="text-muted-foreground">Department</span>
          <select value={dept} onChange={(e) => setDept(e.target.value)} className="h-8 w-full rounded-md border bg-background px-2 text-sm">
            {!r.deptKey && <option value="">—</option>}
            {REQUISITION_DEPTS.map((d) => <option key={d.key} value={d.key}>{d.label}</option>)}
          </select>
        </label>
      </div>

      <div className="space-y-1">
        <div className="text-xs text-muted-foreground">Breakdown</div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[380px] text-sm">
            <tbody>
              {lines.map((l, i) => (
                <tr key={i}>
                  <td className="py-0.5 pr-2"><input value={l.description} onChange={(e) => setLine(i, "description", e.target.value)} className="h-8 w-full rounded border bg-background px-2" placeholder="What this part is for" /></td>
                  <td className="w-32 py-0.5 pr-1"><input value={l.amount} onChange={(e) => setLine(i, "amount", e.target.value)} inputMode="decimal" className="h-8 w-full rounded border bg-background px-1 text-right" placeholder="0.00" /></td>
                  <td className="w-8 py-0.5"><button type="button" aria-label="Remove line" onClick={() => setLines((ls) => ls.filter((_, j) => j !== i))} className="px-1 text-muted-foreground hover:text-destructive">×</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <button type="button" onClick={() => setLines((ls) => [...ls, { description: "", amount: "" }])} className="text-xs font-medium text-primary hover:underline">+ Add line</button>
      </div>

      <div className="flex flex-wrap items-end gap-2">
        <label className="space-y-1 text-xs">
          <span className="text-muted-foreground">Amount (₱){lines.length > 0 ? " — blank = breakdown total" : ""}</span>
          <Input className="h-8 w-40 text-right" inputMode="decimal" value={amount} placeholder={lines.length ? linesTotal.toFixed(2) : "0.00"} onChange={(e) => setAmount(e.target.value)} />
        </label>
        <label className="min-w-[12rem] flex-1 space-y-1 text-xs">
          <span className="text-muted-foreground">Note</span>
          <Input className="h-8" value={note} onChange={(e) => setNote(e.target.value)} />
        </label>
      </div>
      <p className="text-[11px] text-amber-700 dark:text-amber-400">
        Saving keeps the request at its current stage and adds an entry to its edit history. Before liquidation the
        amount ({peso(effective)}) is what the P&amp;L books; once liquidated it uses the actual spend.
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" className="h-7 text-xs" disabled={busy || !purpose.trim() || !(effective > 0)} onClick={save}>{busy ? "Saving…" : "Save changes"}</Button>
        <Button size="sm" variant="outline" className="h-7 text-xs" disabled={busy} onClick={onDone}>Cancel</Button>
        {err && <span className="text-xs text-destructive">{err}</span>}
      </div>
    </div>
  );
}

/** The edit history — open to everyone who sees the request. Newest first. */
export function CashEditHistory({ history }: { history: CashRequestRow["editHistory"] }) {
  const [open, setOpen] = useState(false);
  if (history.length === 0) return null;
  return (
    <div className="text-xs">
      <button type="button" onClick={() => setOpen((o) => !o)} className="inline-flex items-center gap-1 font-medium text-primary hover:underline">
        <History className="h-3.5 w-3.5" /> Edit history ({history.length})
      </button>
      {open && (
        <ul className="mt-1 space-y-1.5 rounded-md border bg-muted/30 p-2">
          {history.map((e, i) => (
            <li key={i}>
              <div className="text-muted-foreground">{e.byName}{e.byRole ? ` (${e.byRole})` : ""} · {e.at}</div>
              <ul className="ml-3 list-disc">
                {e.changes.map((c, j) => (
                  <li key={j}><span className="font-medium">{c.label}:</span> <span className="text-muted-foreground line-through">{c.from}</span> → {c.to}</li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function EditButton({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="inline-flex items-center gap-1 rounded border px-2 py-0.5 text-xs font-medium hover:bg-accent">
      <Pencil className="h-3 w-3" /> Edit details
    </button>
  );
}
