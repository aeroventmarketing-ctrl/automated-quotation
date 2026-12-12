"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatCurrency } from "@/lib/utils";
import type { ContractingStep, PayrollEntry } from "@/lib/order-contracting";
import { contractingStep } from "./contracting-actions";

const fmtWhen = (iso: string) =>
  iso ? new Date(iso).toLocaleString("en-PH", { timeZone: "Asia/Manila", month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" }) : "";
const fmtDay = (ymd: string) =>
  ymd ? new Date(`${ymd}T00:00:00+08:00`).toLocaleDateString("en-PH", { timeZone: "Asia/Manila", month: "short", day: "numeric", year: "numeric" }) : "";

async function send(orderId: string, step: ContractingStep): Promise<string | null> {
  const r = await contractingStep(orderId, step).catch((e) => ({ ok: false as const, error: e instanceof Error ? e.message : "Failed" }));
  return r.ok ? null : r.error;
}

/**
 * The "Contracting" tick box in the order's Phase 1 box (lib/order-contracting).
 * Admin, Payment Approver and Accounting tick it; everyone else sees it greyed.
 */
export function ContractingToggle({ orderId, enabled, setByName, setAt, canEdit }: {
  orderId: string;
  enabled: boolean;
  setByName: string;
  setAt: string;
  canEdit: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<boolean | null>(null); // shown while saving
  const [err, setErr] = useState<string | null>(null);
  if (!enabled && !canEdit) return null;

  async function toggle(next: boolean) {
    setBusy(true);
    setPending(next);
    setErr(null);
    const e = await send(orderId, { kind: "set", enabled: next });
    setBusy(false);
    setPending(null);
    if (e) return setErr(e);
    router.refresh();
  }

  return (
    <div className="flex flex-col items-end gap-0.5 text-right">
      <label className={`flex items-center gap-2 text-xs font-semibold uppercase tracking-wide ${canEdit ? "cursor-pointer" : "text-muted-foreground"}`}>
        Contracting
        <input
          type="checkbox"
          className="h-4 w-4 accent-primary"
          checked={pending ?? enabled}
          disabled={!canEdit || busy}
          onChange={(e) => toggle(e.target.checked)}
          aria-label="Contracting"
        />
      </label>
      {setByName && (
        <div className="text-[11px] text-muted-foreground">
          {enabled ? "Ticked" : "Unticked"} by {setByName}{setAt ? ` · ${fmtWhen(setAt)}` : ""}
        </div>
      )}
      {err && <div className="text-[11px] text-destructive">{err}</div>}
    </div>
  );
}

type Draft = { date: string; description: string; amount: string };
const emptyDraft = (today: string): Draft => ({ date: today, description: "", amount: "" });

/**
 * The Manpower Payroll box (above Admin override) on a Contracting order: one line
 * per payroll — date, description, amount — added up into the order's Manpower
 * Payroll. Admin, Payment Approver and Accounting.
 */
export function ManpowerPayroll({ orderId, entries, total, today }: {
  orderId: string;
  entries: PayrollEntry[];
  total: number;
  today: string;
}) {
  const router = useRouter();
  const [draft, setDraft] = useState<Draft>(emptyDraft(today));
  const [editing, setEditing] = useState<string | null>(null);
  const [edit, setEdit] = useState<Draft>(emptyDraft(today));
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  async function run(key: string, step: ContractingStep, after?: () => void) {
    setBusy(key);
    setErr(null);
    const e = await send(orderId, step);
    setBusy(null);
    if (e) return setErr(e);
    after?.();
    router.refresh();
  }

  // By date; entries on the same date keep the order they were added in.
  const sorted = entries.map((e, i) => ({ e, i })).sort((a, b) => a.e.date.localeCompare(b.e.date) || a.i - b.i).map(({ e }) => e);
  const amountOf = (s: string) => Number(s.replace(/,/g, ""));
  const draftOk = !!draft.date && !!draft.description.trim() && amountOf(draft.amount) > 0;

  return (
    <div className="space-y-3 text-sm">
      <p className="text-xs text-muted-foreground">
        The manpower payroll used on this order. The entries add up to the Manpower Payroll shown in Phase 1, under Total Material Purchase.
      </p>
      {sorted.length > 0 ? (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[520px] text-sm">
            <thead>
              <tr className="border-b text-left text-xs text-muted-foreground">
                <th className="py-1.5 pr-2 font-medium">Date</th>
                <th className="py-1.5 pr-2 font-medium">Description</th>
                <th className="py-1.5 pr-2 text-right font-medium">Amount</th>
                <th className="py-1.5 pr-2 font-medium">Entered by</th>
                <th className="py-1.5" />
              </tr>
            </thead>
            <tbody>
              {sorted.map((e) =>
                editing === e.id ? (
                  <tr key={e.id} className="border-b align-top">
                    <td className="py-1.5 pr-2"><Input type="date" className="h-8 w-36" value={edit.date} onChange={(v) => setEdit({ ...edit, date: v.target.value })} /></td>
                    <td className="py-1.5 pr-2"><Input className="h-8" value={edit.description} maxLength={200} onChange={(v) => setEdit({ ...edit, description: v.target.value })} /></td>
                    <td className="py-1.5 pr-2"><Input className="h-8 w-32 text-right" inputMode="decimal" value={edit.amount} onChange={(v) => setEdit({ ...edit, amount: v.target.value })} /></td>
                    <td className="py-1.5 pr-2" />
                    <td className="py-1.5 text-right whitespace-nowrap">
                      <Button size="sm" className="h-8 text-xs" disabled={busy != null}
                        onClick={() => run(`edit:${e.id}`, { kind: "edit", id: e.id, date: edit.date, description: edit.description, amount: amountOf(edit.amount) }, () => setEditing(null))}>
                        {busy === `edit:${e.id}` ? "Saving…" : "Save"}
                      </Button>
                      <Button size="sm" variant="ghost" className="h-8 text-xs" disabled={busy != null} onClick={() => setEditing(null)}>Cancel</Button>
                    </td>
                  </tr>
                ) : (
                  <tr key={e.id} className="border-b">
                    <td className="py-1.5 pr-2 whitespace-nowrap">{fmtDay(e.date)}</td>
                    <td className="py-1.5 pr-2">{e.description}</td>
                    <td className="py-1.5 pr-2 text-right tabular-nums">{formatCurrency(e.amount, "PHP")}</td>
                    <td className="py-1.5 pr-2 text-xs text-muted-foreground">{e.byName}{e.at ? ` · ${fmtWhen(e.at)}` : ""}</td>
                    <td className="py-1.5 text-right whitespace-nowrap">
                      <Button size="icon" variant="ghost" className="h-7 w-7" aria-label="Edit" disabled={busy != null}
                        onClick={() => { setEditing(e.id); setEdit({ date: e.date, description: e.description, amount: String(e.amount) }); }}>
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive" aria-label="Remove" disabled={busy != null}
                        onClick={() => { if (confirm(`Remove "${e.description}" (${formatCurrency(e.amount, "PHP")})?`)) run(`rm:${e.id}`, { kind: "remove", id: e.id }); }}>
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </td>
                  </tr>
                ),
              )}
              <tr>
                <td className="pt-2 pr-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground" colSpan={2}>Manpower Payroll</td>
                <td className="pt-2 pr-2 text-right font-semibold tabular-nums">{formatCurrency(total, "PHP")}</td>
                <td colSpan={2} />
              </tr>
            </tbody>
          </table>
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">No payroll entered yet.</p>
      )}

      <div className="flex flex-wrap items-end gap-2 rounded-md border bg-muted/30 p-2">
        <label className="space-y-1 text-xs">
          <span className="text-muted-foreground">Date</span>
          <Input type="date" className="h-8 w-36" value={draft.date} onChange={(v) => setDraft({ ...draft, date: v.target.value })} />
        </label>
        <label className="min-w-[200px] flex-1 space-y-1 text-xs">
          <span className="text-muted-foreground">Description</span>
          <Input className="h-8" placeholder="e.g. Week 1 — 6 installers" maxLength={200} value={draft.description} onChange={(v) => setDraft({ ...draft, description: v.target.value })} />
        </label>
        <label className="space-y-1 text-xs">
          <span className="text-muted-foreground">Amount (₱)</span>
          <Input className="h-8 w-32 text-right" inputMode="decimal" placeholder="0.00" value={draft.amount} onChange={(v) => setDraft({ ...draft, amount: v.target.value })} />
        </label>
        <Button size="sm" className="h-8" disabled={busy != null || !draftOk}
          onClick={() => run("add", { kind: "add", date: draft.date, description: draft.description, amount: amountOf(draft.amount) }, () => setDraft(emptyDraft(today)))}>
          {busy === "add" ? "Adding…" : "Add payroll"}
        </Button>
      </div>
      {err && <p className="text-xs text-destructive">{err}</p>}
    </div>
  );
}
