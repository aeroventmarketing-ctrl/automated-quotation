"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatCurrency } from "@/lib/utils";
import { inYearTab, joYears } from "@/lib/jo-monitoring";
import { mcTotals, type McShareRow } from "@/lib/mc-sharing";
import { markMcSharePaid, overrideMcMaterials, saveMcRemark } from "./actions";

const peso = (n: number) => formatCurrency(n, "PHP");

function useRun() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  async function run(p: Promise<{ ok: boolean; error?: string }>, after?: () => void) {
    setBusy(true);
    setErr(null);
    const r = await p.catch(() => ({ ok: false, error: "Failed" }));
    setBusy(false);
    if (!r.ok) return setErr(r.error ?? "Failed");
    after?.();
    router.refresh();
  }
  return { busy, err, run };
}

export function McSharingTable({ rows, todayYMD, initialYear, canPay, canOverride }: {
  rows: McShareRow[];
  todayYMD: string;
  initialYear: string;
  canPay: boolean;
  canOverride: boolean;
}) {
  const currentYear = Number(todayYMD.slice(0, 4));
  const [tab, setTab] = useState(initialYear || String(currentYear));
  const years = useMemo(() => joYears(rows, currentYear), [rows, currentYear]);
  const shown = useMemo(() => rows.filter((r) => inYearTab(r, tab, currentYear)), [rows, tab, currentYear]);
  const t = mcTotals(shown);
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-1 border-b" role="tablist" aria-label="Year">
        {[...years.map(String), "all"].map((y) => {
          const n = y === "all" ? rows.length : rows.filter((r) => r.year === Number(y)).length;
          const on = tab === y;
          return (
            <button key={y} type="button" role="tab" aria-selected={on} onClick={() => setTab(y)}
              className={`-mb-px rounded-t-md border px-4 py-1.5 text-sm font-medium ${on ? "border-b-background bg-background text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"}`}>
              {y === "all" ? "All years" : y} <span className="text-xs text-muted-foreground">({n})</span>
            </button>
          );
        })}
      </div>
      <div className="flex flex-wrap items-center gap-2 text-sm" data-testid="mc-totals">
        <span className="rounded-full border px-3 py-1">Total Share <b>{peso(t.total)}</b> <span className="text-muted-foreground">({t.delivered} delivered)</span></span>
        <span className="rounded-full border px-3 py-1">Paid <b>{peso(t.paid)}</b></span>
        <span className="rounded-full border border-amber-300 bg-amber-50 px-3 py-1">Unpaid <b>{peso(t.unpaid)}</b></span>
        {t.pendingDelivery !== 0 && <span className="rounded-full border px-3 py-1 text-muted-foreground">Not yet delivered (not counted) {peso(t.pendingDelivery)}</span>}
        <Button asChild size="sm" variant="outline" className="ml-auto h-8">
          <a href={`/mc-sharing/xlsx?year=${tab}`}><Download className="mr-1 h-4 w-4" /> Download Excel</a>
        </Button>
      </div>
      <div className="overflow-x-auto rounded-md border bg-background md:relative md:left-1/2 md:w-[max(100%,min(calc(100vw-19rem),1800px))] md:-translate-x-1/2">
        <table className="w-full min-w-[1400px] text-xs" data-testid="mc-sharing">
          <thead className="bg-muted/60 text-left">
            <tr>
              {["Company", "Order Number", "Job Order Number", "Details", "Order Amount", "Materials Amount", "Labor", "Revenue", "30% Share", "Status", "Paid", "Remarks"].map((h, i) => (
                <th key={h} className={`whitespace-nowrap border-b px-2 py-2 font-semibold ${i >= 4 && i <= 8 ? "text-right" : ""}`}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {shown.length === 0 && <tr><td colSpan={12} className="px-2 py-6 text-center text-muted-foreground">No Motor Controller job orders{tab === "all" ? "" : ` made in ${tab}`}.</td></tr>}
            {shown.map((r) => <Row key={r.key} r={r} canPay={canPay} canOverride={canOverride} />)}
          </tbody>
          {shown.length > 0 && (
            <tfoot>
              <tr className="border-t-2 bg-muted/40 font-semibold">
                <td colSpan={8} className="px-2 py-2">Total Share{t.pendingDelivery !== 0 ? " (delivered job orders only)" : ""}</td>
                <td className="px-2 py-2 text-right tabular-nums" data-testid="mc-total-share">{peso(t.total)}</td>
                <td colSpan={3} />
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </div>
  );
}

function Row({ r, canPay, canOverride }: { r: McShareRow; canPay: boolean; canOverride: boolean }) {
  const { busy, err, run } = useRun();
  const [editMat, setEditMat] = useState(false);
  const [mat, setMat] = useState(String(r.materials));
  const [editRemark, setEditRemark] = useState(false);
  const [remark, setRemark] = useState(r.remark?.text ?? "");
  const money = "px-2 py-1.5 text-right tabular-nums whitespace-nowrap";
  const isJo = r.kind === "jo";
  const isOrder = r.kind === "order";
  const tone = isOrder ? "border-t-0 bg-sky-50/70 font-medium" : "border-t";
  const dim = r.delivered ? "" : " text-muted-foreground" + (isOrder ? "" : " bg-muted/30");
  const blank = <td className={money}><span className="text-muted-foreground">—</span></td>;
  return (
    <tr className={`align-top ${tone}${dim}`} data-testid={isJo ? "mc-jo-row" : "mc-row"} data-kind={r.kind}>
      <td className="min-w-[140px] px-2 py-1.5">{isOrder ? "" : r.company}</td>
      <td className="whitespace-nowrap px-2 py-1.5">{isOrder ? <span className="text-xs">Order total</span> : <Link className="text-primary hover:underline" href={`/orders/${r.quotationId}`}>{r.orderNo}</Link>}</td>
      <td className="whitespace-nowrap px-2 py-1.5">{isOrder ? <span className="text-muted-foreground">{r.joNumber}</span> : <Link className="text-primary hover:underline" href={`/orders/${r.quotationId}#phase-2`}>{r.joNumber || "(no number yet)"}</Link>}</td>
      <td className="min-w-[220px] max-w-[320px] px-2 py-1.5">{r.details}</td>
      <td className={money}>{peso(r.orderAmount)}</td>
      {r.materials == null ? blank : <td className={money}>
        {editMat ? (
          <span className="flex items-center justify-end gap-1">
            <Input className="h-7 w-24 text-right" value={mat} onChange={(e) => setMat(e.target.value)} inputMode="decimal" aria-label={`Materials for ${r.entryKey}`} />
            <Button size="sm" className="h-7 px-2" disabled={busy} onClick={() => run(overrideMcMaterials(r.quotationId, r.entryKey, Number(mat.replace(/,/g, ""))), () => setEditMat(false))}>Save</Button>
            <Button size="sm" variant="ghost" className="h-7 px-1" onClick={() => setEditMat(false)}>×</Button>
          </span>
        ) : (
          <>
            {peso(r.materials)}
            {r.materialsOverride && <div className="text-[10px] text-muted-foreground">set by {r.materialsOverride.byName} (computed {peso(r.materialsComputed ?? 0)})</div>}
            {canOverride && (
              <div className="text-[10px]">
                <button type="button" className="text-primary hover:underline" onClick={() => { setMat(String(r.materials)); setEditMat(true); }}>edit</button>
                {r.materialsOverride && <> · <button type="button" className="text-primary hover:underline" disabled={busy} onClick={() => run(overrideMcMaterials(r.quotationId, r.entryKey, null))}>use computed</button></>}
              </div>
            )}
          </>
        )}
      </td>}
      <td className={money}>
        {peso(r.labor)}
        {r.laborUnknown.length > 0 && <div className="text-[10px] text-amber-700">no rate for {r.laborUnknown.join(", ")}</div>}
      </td>
      {r.revenue == null ? blank : <td className={`${money} ${r.revenue < 0 ? "text-destructive" : ""}`}>{peso(r.revenue)}</td>}
      {r.share == null ? blank : <td className={`${money} font-semibold ${r.share < 0 ? "text-destructive" : ""}`}>{peso(r.share)}</td>}
      <td className="whitespace-nowrap px-2 py-1.5">
        {isOrder ? "" : r.statusLabel}
        {!r.delivered && !isJo && <div className="text-[10px] font-medium text-amber-700">Not yet delivered — not in the Total Share</div>}
      </td>
      <td className="whitespace-nowrap px-2 py-1.5">
        {isJo ? null : r.paid ? (
          <span>
            <span className="rounded bg-emerald-100 px-1.5 py-0.5 font-medium text-emerald-800">Paid</span>
            <div className="text-[10px] text-muted-foreground">{r.paid.byName}, {r.paid.at.slice(0, 10)}{r.paid.note ? ` — ${r.paid.note}` : ""}</div>
            {canPay && <button type="button" className="text-[10px] text-muted-foreground hover:text-destructive" disabled={busy} onClick={() => run(markMcSharePaid(r.quotationId, r.entryKey, false, ""))}>undo</button>}
          </span>
        ) : canPay && r.delivered ? (
          <Button size="sm" variant="outline" className="h-7" disabled={busy} onClick={() => {
            const note = window.prompt(`Mark the ${peso(r.share ?? 0)} share for ${isOrder ? r.orderNo : r.joNumber || r.entryKey} paid? Note (e.g. CV no.), optional:`);
            if (note !== null) run(markMcSharePaid(r.quotationId, r.entryKey, true, note));
          }}>Mark paid</Button>
        ) : (
          <span className="text-muted-foreground">{r.delivered ? "Unpaid" : "—"}</span>
        )}
      </td>
      <td className="min-w-[180px] px-2 py-1.5">
        {editRemark ? (
          <div className="space-y-1">
            <textarea className="h-14 w-full rounded border bg-background p-1" value={remark} onChange={(e) => setRemark(e.target.value)} autoFocus aria-label={`Remarks for ${r.entryKey}`} />
            <Button size="sm" className="h-6 px-2 text-[11px]" disabled={busy} onClick={() => run(saveMcRemark(r.quotationId, r.entryKey, remark), () => setEditRemark(false))}>Save</Button>
          </div>
        ) : (
          <button type="button" className="w-full text-left hover:text-primary" onClick={() => setEditRemark(true)} aria-label={`Edit remarks for ${r.entryKey}`}>
            {r.remark ? <>{r.remark.text}<span className="block text-[10px] text-muted-foreground">{r.remark.byName}</span></> : <span className="text-muted-foreground">+ remark</span>}
          </button>
        )}
        {err && <p className="text-destructive">{err}</p>}
      </td>
    </tr>
  );
}
