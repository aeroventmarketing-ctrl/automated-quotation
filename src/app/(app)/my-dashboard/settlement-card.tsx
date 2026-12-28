"use client";

/**
 * "Change to return" and "Overspend" tiles on My Dashboard, beside "Reconciled
 * by hand" (lib/manual-reconciliations `getPendingSettlements`). Each counts the
 * POs and cash vouchers whose discrepancy is approved but not yet settled, with
 * the total; clicking it lists them full-width below the row. Each row links to
 * the PO / voucher and — for those already allowed to settle (Accounting, an
 * admin) — has the same "Mark change returned" / "Mark overspend settled" the
 * record itself has, calling the same actions.
 */
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronDown, ChevronRight, HandCoins, Undo2 } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatCurrency } from "@/lib/utils";
import type { SettlementRow } from "@/lib/manual-reconciliations";
import { settleReconciliation } from "../orders/actions";
import { settleCashLiquidation } from "../cash-requests/actions";

const KIND_VARIANT = { PO: "default", Requisition: "secondary", Cash: "warning" } as const;
const peso = (n: number) => formatCurrency(n, "PHP");

export function SettlementCard({ rows, kind, canSettle }: { rows: SettlementRow[]; kind: "change" | "over"; canSettle: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const total = rows.reduce((s, r) => s + r.amount, 0);
  const change = kind === "change";
  const Icon = change ? Undo2 : HandCoins;

  async function mark(r: SettlementRow) {
    const what = change ? "change returned" : r.kind === "Cash" ? "overspend reimbursed" : "overspend settled";
    const note = window.prompt(`${r.ref}: mark ${peso(r.amount)} ${what}. Note (optional):`, "");
    if (note === null) return;
    setBusy(r.id); setErr(null);
    try {
      if (r.kind === "Cash") await settleCashLiquidation(r.targetId, note);
      else await settleReconciliation(r.targetId, note);
      router.refresh();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Couldn't mark it.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="rounded-lg text-left outline-none ring-offset-background focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Card className="h-full transition-colors hover:border-primary/40 hover:bg-accent">
          <CardContent className="flex items-center gap-3 py-4">
            <Icon className={`h-6 w-6 shrink-0 ${change ? "text-amber-600" : "text-red-600"}`} />
            <div className="min-w-0 flex-1">
              <div className="text-2xl font-bold tabular-nums leading-none">{rows.length}</div>
              <div className="text-[11px] uppercase tracking-wide text-muted-foreground">{change ? "Change to return" : "Overspend"}</div>
              {rows.length > 0 && <div className="text-[10px] tabular-nums leading-tight text-muted-foreground">{peso(total)}</div>}
            </div>
            {open ? <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" /> : <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />}
          </CardContent>
        </Card>
      </button>

      {open && (
        <div className="col-span-full overflow-hidden rounded-md border" data-testid={`settle-${kind}`}>
          <div className="border-b bg-muted/40 px-3 py-1.5 text-[11px] uppercase tracking-wide text-muted-foreground">
            {change
              ? "Approved — change still to be returned (spent less than the PO / voucher)"
              : "Approved — overspend still to be refunded (spent more than the PO / voucher)"}
            {rows.length > 0 && <span className="ml-2 normal-case">· {rows.length} · {peso(total)}</span>}
          </div>
          {rows.length === 0 ? (
            <p className="px-3 py-4 text-center text-sm text-muted-foreground">{change ? "No change waiting to be returned." : "No overspend waiting to be refunded."}</p>
          ) : (
            rows.map((r) => (
              <div key={r.id} className="flex flex-wrap items-center gap-x-3 gap-y-0.5 border-b px-3 py-2 text-sm last:border-0 hover:bg-muted/40">
                <Badge variant={KIND_VARIANT[r.kind]} className="w-20 shrink-0 justify-center">{r.kind}</Badge>
                <Link href={r.href} className="w-40 shrink-0 font-medium tabular-nums text-red-600 hover:underline">{r.ref}</Link>
                <Link href={r.href} className="min-w-0 flex-1 truncate hover:underline">{r.title || <span className="text-muted-foreground">—</span>}</Link>
                <span className={`shrink-0 font-semibold tabular-nums ${change ? "text-amber-700 dark:text-amber-400" : "text-red-700 dark:text-red-400"}`}>{peso(r.amount)}</span>
                {canSettle && (
                  <button
                    type="button"
                    onClick={() => mark(r)}
                    disabled={busy !== null}
                    className="shrink-0 rounded border border-emerald-600/50 px-2 py-0.5 text-xs font-medium text-emerald-700 hover:bg-emerald-600/10 disabled:opacity-50"
                  >
                    {busy === r.id ? "…" : change ? "Mark change returned" : r.kind === "Cash" ? "Mark overspend reimbursed" : "Mark overspend settled"}
                  </button>
                )}
                <span className="w-full shrink-0 text-xs text-muted-foreground sm:basis-full">
                  {r.kind === "Cash" ? "Released" : "PO / voucher"} {peso(r.voucher)} · spent {peso(r.actual)} · approved by {r.approvedLabel}
                </span>
              </div>
            ))
          )}
          {err && <p className="border-t px-3 py-2 text-sm text-destructive">{err}</p>}
        </div>
      )}
    </>
  );
}
