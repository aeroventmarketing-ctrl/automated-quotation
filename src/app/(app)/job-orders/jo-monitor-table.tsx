"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowDownWideNarrow, ArrowUpNarrowWide, Download, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { JO_MONITOR_DEPTS, JO_SORT_OPTIONS, JO_STATUS_LABEL, arrangeJoRows, inYearTab, isJoOverdue, joYears, type JoMonitorRow, type JoMonitorStatus, type JoSortBy, type JoView } from "@/lib/jo-monitoring";
import { saveJoRemark, saveJoView } from "./actions";

const fmt = (ymd: string | null) => {
  if (!ymd) return "";
  const [y, m, d] = ymd.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
};

const STATUS_TONE: Record<JoMonitorStatus, string> = {
  prepared: "bg-slate-100 text-slate-700",
  released: "bg-blue-100 text-blue-800",
  in_production: "bg-amber-100 text-amber-800",
  finished: "bg-violet-100 text-violet-800",
  qc_passed: "bg-teal-100 text-teal-800",
  delivered: "bg-emerald-100 text-emerald-800",
};

export function JoMonitorTable({ rows, todayYMD, initialView }: { rows: JoMonitorRow[]; todayYMD: string; initialView: JoView }) {
  const [q, setQ] = useState("");
  // The arrangement, direction, grouping and filters are this user's own, saved
  // to their account on every change (lib/jo-monitoring JoView).
  const [view, setView] = useState<JoView>(initialView);
  const { dept, status, sortBy, dir, group } = view;
  // Year tabs (the JO's "date made"; lib/jo-monitoring joYear). "" = never chosen → this year.
  const currentYear = Number(todayYMD.slice(0, 4));
  const years = useMemo(() => joYears(rows, currentYear), [rows, currentYear]);
  const tab = view.year || String(currentYear);
  const yearRows = useMemo(() => rows.filter((r) => inYearTab(r, tab, currentYear)), [rows, tab, currentYear]);
  const set = (patch: Partial<JoView>) => setView((v) => ({ ...v, ...patch }));
  const setDept = (d: string) => set({ dept: d });
  const setStatus = (st: string) => set({ status: st });
  const firstRun = useRef(true);
  useEffect(() => {
    if (firstRun.current) { firstRun.current = false; return; }
    saveJoView(view).catch(() => {});
  }, [view]);
  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return arrangeJoRows(yearRows.filter((r) =>
      (!dept || r.dept === dept) &&
      (!status || (status === "overdue" ? isJoOverdue(r, todayYMD) : r.status === status)) &&
      (!needle || [r.company, r.orderNo, r.joNumber, r.details, r.isolator, r.remark?.text ?? ""].some((s) => s.toLowerCase().includes(needle)))), { sortBy, dir });
  }, [yearRows, q, dept, status, todayYMD, sortBy, dir]);
  const overdue = yearRows.filter((r) => isJoOverdue(r, todayYMD)).length;
  const params = new URLSearchParams({ sort: sortBy, dir, group: group ? "1" : "0", dept, status, year: tab, ...(q.trim() ? { q: q.trim() } : {}) });

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-1 border-b" role="tablist" aria-label="Year">
        {[...years.map(String), "all"].map((y) => {
          const n = y === "all" ? rows.length : rows.filter((r) => r.year === Number(y)).length;
          const on = tab === y;
          return (
            <button key={y} type="button" role="tab" aria-selected={on} onClick={() => set({ year: y })}
              className={`-mb-px rounded-t-md border px-4 py-1.5 text-sm font-medium ${on ? "border-b-background bg-background text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"}`}>
              {y === "all" ? "All years" : y} <span className="text-xs text-muted-foreground">({n})</span>
            </button>
          );
        })}
      </div>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <div className="relative">
          <Search className="absolute left-2 top-2 h-4 w-4 text-muted-foreground" />
          <Input className="h-8 w-72 pl-8" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Company, order, JO no., details…" aria-label="Search job orders" />
        </div>
        <select className="h-8 rounded-md border bg-background px-2" value={dept} onChange={(e) => setDept(e.target.value)} aria-label="Department">
          <option value="">All departments</option>
          {JO_MONITOR_DEPTS.map((d) => <option key={d.key} value={d.key}>{d.label}</option>)}
        </select>
        <select className="h-8 rounded-md border bg-background px-2" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status">
          <option value="">All statuses</option>
          <option value="overdue">Overdue ({overdue})</option>
          {(Object.keys(JO_STATUS_LABEL) as JoMonitorStatus[]).map((s) => <option key={s} value={s}>{JO_STATUS_LABEL[s]}</option>)}
        </select>
        <span className="ml-2 text-muted-foreground">Arrange by</span>
        <select className="h-8 rounded-md border bg-background px-2" value={sortBy} onChange={(e) => set({ sortBy: e.target.value as JoSortBy })} aria-label="Arrange by">
          {JO_SORT_OPTIONS.map((o) => <option key={o.key} value={o.key}>{o.label}</option>)}
        </select>
        <Button type="button" size="sm" variant="outline" className="h-8" onClick={() => set({ dir: dir === "asc" ? "desc" : "asc" })} aria-label="Ascending or descending">
          {dir === "asc" ? <ArrowUpNarrowWide className="mr-1 h-4 w-4" /> : <ArrowDownWideNarrow className="mr-1 h-4 w-4" />}
          {dir === "asc" ? "Ascending" : "Descending"}
        </Button>
        <label className="flex items-center gap-1.5">
          <input type="checkbox" checked={group} onChange={(e) => set({ group: e.target.checked })} aria-label="Group by order" />
          Group by order
        </label>
        <span className="text-muted-foreground">{shown.length} of {yearRows.length} job orders{tab === "all" ? "" : ` in ${tab}`}</span>
        <Button asChild size="sm" variant="outline" className="ml-auto h-8">
          <a href={`/job-orders/xlsx${params.size ? `?${params}` : ""}`}><Download className="mr-1 h-4 w-4" /> Download Excel</a>
        </Button>
      </div>

      {/* Wider than the page column on a desktop screen: the sheet has ten
          columns, and in the usual width Details wrapped to a word per line.
          Centred on the page, it spans the screen beside the sidebar (15rem). */}
      <div className="overflow-x-auto rounded-md border bg-background md:relative md:left-1/2 md:w-[max(100%,min(calc(100vw-19rem),1800px))] md:-translate-x-1/2">
        <table className="w-full min-w-[1400px] text-xs" data-testid="jo-monitor">
          <thead className="bg-muted/60 text-left">
            <tr>
              {["Company", "Order Number", "Job Order Number", "Details", "Vibration Isolator", "J.O. Deadline", "Status", "Date Checked", "Delivery Date", "Remarks"].map((h) => (
                <th key={h} className="whitespace-nowrap border-b px-2 py-2 font-semibold">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {shown.length === 0 && (
              <tr><td colSpan={10} className="px-2 py-6 text-center text-muted-foreground">No job orders{rows.length ? " match" : " yet"}.</td></tr>
            )}
            {shown.map((r, i) => {
              // Grouped: each order a block — a gap above it, Company and Order Number once.
              const gap = group && r.blockStart && i > 0;
              const repeat = !group || r.blockStart;
              const late = isJoOverdue(r, todayYMD);
              return (
                <tr key={r.key} className={`align-top ${gap ? "border-t-[6px] border-t-muted" : group && !r.blockStart ? "border-t border-dashed" : "border-t"}`} data-testid="jo-row">
                  <td className="min-w-[140px] px-2 py-1.5">{repeat ? r.company : ""}</td>
                  <td className="whitespace-nowrap px-2 py-1.5">{repeat && <Link className="text-primary hover:underline" href={`/orders/${r.quotationId}`}>{r.orderNo}</Link>}</td>
                  <td className="whitespace-nowrap px-2 py-1.5">
                    <Link className="text-primary hover:underline" href={`/orders/${r.quotationId}#phase-2`}>{r.joNumber || "(no number yet)"}</Link>
                    <div className="text-[10px] text-muted-foreground">{r.deptLabel}</div>
                  </td>
                  <td className="min-w-[260px] max-w-[360px] px-2 py-1.5">{r.details || <span className="text-muted-foreground">—</span>}</td>
                  <td className="min-w-[160px] max-w-[220px] px-2 py-1.5">{r.isolator}</td>
                  <td className={`whitespace-nowrap px-2 py-1.5 ${late ? "font-semibold text-destructive" : ""}`}>{fmt(r.deadline)}{late ? " · overdue" : ""}</td>
                  <td className="whitespace-nowrap px-2 py-1.5"><span className={`rounded px-1.5 py-0.5 font-medium ${STATUS_TONE[r.status]}`}>{JO_STATUS_LABEL[r.status]}</span></td>
                  <td className="whitespace-nowrap px-2 py-1.5">{fmt(r.dateChecked)}</td>
                  <td className="whitespace-nowrap px-2 py-1.5">{fmt(r.deliveryDate)}{r.deliveryNote && <div className="text-[10px] text-muted-foreground">{r.deliveryNote}</div>}</td>
                  <td className="min-w-[220px] px-2 py-1.5"><RemarkCell row={r} /></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function RemarkCell({ row }: { row: JoMonitorRow }) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(row.remark?.text ?? "");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const joKey = row.joNumber || row.key.split(":")[1];
  async function save() {
    setBusy(true);
    setErr(null);
    const r = await saveJoRemark(row.quotationId, joKey, text).catch(() => ({ ok: false as const, error: "Failed" }));
    setBusy(false);
    if (!r.ok) return setErr(r.error);
    setEditing(false);
    router.refresh();
  }
  if (!editing) {
    return (
      <button type="button" className="w-full text-left hover:text-primary" onClick={() => { setText(row.remark?.text ?? ""); setEditing(true); }} aria-label={`Edit remarks for ${joKey}`}>
        {row.remark ? (
          <>
            <span>{row.remark.text}</span>
            <span className="block text-[10px] text-muted-foreground">{row.remark.byName}</span>
          </>
        ) : (
          <span className="text-muted-foreground">+ remark</span>
        )}
      </button>
    );
  }
  return (
    <div className="space-y-1">
      <textarea className="h-16 w-full rounded border bg-background p-1" value={text} onChange={(e) => setText(e.target.value)} autoFocus aria-label={`Remarks for ${joKey}`} />
      <div className="flex gap-1">
        <Button size="sm" className="h-6 px-2 text-[11px]" disabled={busy} onClick={save}>{busy ? "Saving…" : "Save"}</Button>
        <Button size="sm" variant="ghost" className="h-6 px-2 text-[11px]" onClick={() => setEditing(false)}>Cancel</Button>
      </div>
      {err && <p className="text-destructive">{err}</p>}
    </div>
  );
}
