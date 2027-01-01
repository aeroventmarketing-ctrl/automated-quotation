"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatCurrency } from "@/lib/utils";
import { inYearTab, joYears, JO_STATUS_LABEL, type JoMonitorStatus } from "@/lib/jo-monitoring";
import { mcTotals, MC_EDITABLE_LABEL, type McEditable, type McShareRow } from "@/lib/mc-sharing";
import { markMcSharePaid, overrideMcAmount, overrideMcStatus, saveMcRemark } from "./actions";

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
        <span className="rounded-full border px-3 py-1">Total Share <b>{peso(t.total)}</b> <span className="text-muted-foreground">({t.finished} finished)</span></span>
        <span className="rounded-full border px-3 py-1">Paid <b>{peso(t.paid)}</b></span>
        <span className="rounded-full border border-amber-300 bg-amber-50 px-3 py-1">Unpaid <b>{peso(t.unpaid)}</b></span>
        {t.pendingFinish !== 0 && <span className="rounded-full border px-3 py-1 text-muted-foreground">Not yet finished (not counted) {peso(t.pendingFinish)}</span>}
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
                <td colSpan={8} className="px-2 py-2">Total Share{t.pendingFinish !== 0 ? " (finished job orders only)" : ""}</td>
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

/** A money cell; an admin can set it by hand (the computed figure stays visible) and put it back. */
function AmountCell({ r, field, value, canOverride, strong }: { r: McShareRow; field: McEditable; value: number | null; canOverride: boolean; strong?: boolean }) {
  const { busy, err, run } = useRun();
  const [editing, setEditing] = useState(false);
  const [v, setV] = useState("");
  const cls = "px-2 py-1.5 text-right tabular-nums whitespace-nowrap";
  if (value == null) return <td className={cls}><span className="text-muted-foreground">—</span></td>;
  const ov = r.overrides[field];
  const can = canOverride && r.editable.includes(field);
  const label = `${MC_EDITABLE_LABEL[field]} for ${r.kind === "order" ? `${r.orderNo} (order total)` : r.joNumber || r.entryKey}`;
  return (
    <td className={`${cls} ${value < 0 ? "text-destructive" : ""} ${strong ? "font-semibold" : ""}`} data-field={field}>
      {editing ? (
        <span className="flex items-center justify-end gap-1">
          <Input className="h-7 w-24 text-right" value={v} onChange={(e) => setV(e.target.value)} inputMode="decimal" aria-label={label} autoFocus />
          <Button size="sm" className="h-7 px-2" disabled={busy || !v.trim() || !Number.isFinite(Number(v.replace(/,/g, "")))} onClick={() => run(overrideMcAmount(r.quotationId, r.entryKey, field, Number(v.replace(/,/g, ""))), () => setEditing(false))}>Save</Button>
          <Button size="sm" variant="ghost" className="h-7 px-1" onClick={() => setEditing(false)} aria-label="Cancel">×</Button>
        </span>
      ) : (
        <>
          {peso(value)}
          {ov && <div className="text-[10px] font-normal leading-tight text-muted-foreground">set by {ov.byName}<br />computed {peso(r.computed[field] ?? 0)}</div>}
          {field === "labor" && r.laborUnknown.length > 0 && !ov && <div className="text-[10px] text-amber-700">no rate for {r.laborUnknown.join(", ")}</div>}
          {can && (
            <div className="text-[10px] font-normal">
              <button type="button" className="text-primary hover:underline" onClick={() => { setV(String(value)); setEditing(true); }} aria-label={`Edit ${label}`}>edit</button>
              {ov && <> · <button type="button" className="text-primary hover:underline" disabled={busy} onClick={() => run(overrideMcAmount(r.quotationId, r.entryKey, field, null))}>use computed</button></>}
            </div>
          )}
        </>
      )}
      {err && <p className="whitespace-normal text-[10px] text-destructive">{err}</p>}
    </td>
  );
}

/** Status; an admin can set it (Finished or later counts toward the Total Share). */
function StatusCell({ r, canOverride }: { r: McShareRow; canOverride: boolean }) {
  const { busy, err, run } = useRun();
  const isJo = r.kind === "jo";
  const can = canOverride && !isJo;
  return (
    <td className="whitespace-nowrap px-2 py-1.5" data-field="status">
      {can ? (
        <select className="h-7 rounded border bg-background px-1 text-xs" value={r.status} disabled={busy} aria-label={`Status for ${r.kind === "order" ? `${r.orderNo} (order total)` : r.joNumber || r.entryKey}`}
          onChange={(e) => run(overrideMcStatus(r.quotationId, r.entryKey, e.target.value === r.statusComputed ? null : e.target.value))}>
          {(Object.keys(JO_STATUS_LABEL) as JoMonitorStatus[]).map((k) => <option key={k} value={k}>{JO_STATUS_LABEL[k]}{k === r.statusComputed ? " (workflow)" : ""}</option>)}
        </select>
      ) : (
        r.kind === "order" ? "" : r.statusLabel
      )}
      {r.statusOverride && !isJo && <div className="text-[10px] leading-tight text-muted-foreground">set by {r.statusOverride.byName}<br />workflow: {JO_STATUS_LABEL[r.statusComputed]}</div>}
      {!r.finished && !isJo && <div className="text-[10px] font-medium text-amber-700">Not yet finished — not in the Total Share</div>}
      {err && <p className="text-[10px] text-destructive">{err}</p>}
    </td>
  );
}

function Row({ r, canPay, canOverride }: { r: McShareRow; canPay: boolean; canOverride: boolean }) {
  const { busy, err, run } = useRun();
  const [editRemark, setEditRemark] = useState(false);
  const [remark, setRemark] = useState(r.remark?.text ?? "");
  const isJo = r.kind === "jo";
  const isOrder = r.kind === "order";
  const tone = isOrder ? "border-t-0 bg-sky-50/70 font-medium" : "border-t";
  const dim = r.finished ? "" : " text-muted-foreground" + (isOrder ? "" : " bg-muted/30");
  return (
    <tr className={`align-top ${tone}${dim}`} data-testid={isJo ? "mc-jo-row" : "mc-row"} data-kind={r.kind}>
      <td className="min-w-[140px] px-2 py-1.5">{isOrder ? "" : r.company}</td>
      <td className="whitespace-nowrap px-2 py-1.5">{isOrder ? <span className="text-xs">Order total</span> : <Link className="text-primary hover:underline" href={`/orders/${r.quotationId}`}>{r.orderNo}</Link>}</td>
      <td className="whitespace-nowrap px-2 py-1.5">{isOrder ? <span className="text-muted-foreground">{r.joNumber}</span> : <Link className="text-primary hover:underline" href={`/orders/${r.quotationId}#phase-2`}>{r.joNumber || "(no number yet)"}</Link>}</td>
      <td className="min-w-[220px] max-w-[320px] px-2 py-1.5">{r.details}</td>
      <AmountCell r={r} field="orderAmount" value={r.orderAmount} canOverride={canOverride} />
      <AmountCell r={r} field="materials" value={r.materials} canOverride={canOverride} />
      <AmountCell r={r} field="labor" value={r.labor} canOverride={canOverride} />
      <AmountCell r={r} field="revenue" value={r.revenue} canOverride={canOverride} />
      {r.share == null ? <td className="px-2 py-1.5 text-right"><span className="text-muted-foreground">—</span></td> : <td className={`whitespace-nowrap px-2 py-1.5 text-right font-semibold tabular-nums ${r.share < 0 ? "text-destructive" : ""}`}>{peso(r.share)}</td>}
      <StatusCell r={r} canOverride={canOverride} />
      <td className="whitespace-nowrap px-2 py-1.5">
        {isJo ? null : r.paid ? (
          <span>
            <span className="rounded bg-emerald-100 px-1.5 py-0.5 font-medium text-emerald-800">Paid</span>
            <div className="text-[10px] text-muted-foreground">{r.paid.byName}, {r.paid.at.slice(0, 10)}{r.paid.note ? ` — ${r.paid.note}` : ""}</div>
            {canPay && <button type="button" className="text-[10px] text-muted-foreground hover:text-destructive" disabled={busy} onClick={() => run(markMcSharePaid(r.quotationId, r.entryKey, false, ""))}>undo</button>}
          </span>
        ) : canPay && r.finished ? (
          <Button size="sm" variant="outline" className="h-7" disabled={busy} onClick={() => {
            const note = window.prompt(`Mark the ${peso(r.share ?? 0)} share for ${isOrder ? r.orderNo : r.joNumber || r.entryKey} paid? Note (e.g. CV no.), optional:`);
            if (note !== null) run(markMcSharePaid(r.quotationId, r.entryKey, true, note));
          }}>Mark paid</Button>
        ) : (
          <span className="text-muted-foreground">{r.finished ? "Unpaid" : "—"}</span>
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
