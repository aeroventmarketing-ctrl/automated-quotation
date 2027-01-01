/**
 * Job Order Monitoring — the owner's "Job Order Monitoring.xlsx", live.
 *
 * One row per job order, every department (Fans & Blowers, Duct, Accessories,
 * Motor Controller), with the sheet's columns:
 *   Company · Order Number · Job Order Number · Details · Vibration Isolator ·
 *   J.O. Deadline · Status · Date Checked · Delivery Date · Remarks
 *
 * Everything but Remarks is rebuilt from the order on every load (nothing is
 * copied): Details from the job order's own fields, Vibration Isolator from the
 * quotation's spring isolators, the deadline from the JO's target / due date,
 * Status from the department job order and the order's Phase 5 stamps, Date
 * Checked = Plant QC passed, Delivery Date = delivered. Remarks are typed on the
 * list and kept per order under `jo-monitor:<quotationId>` (AppSetting, no
 * migration).
 *
 * Read-only over the order workflow: it changes no step, gate or stage.
 */
import type { OrderWorkflow, ProductionDeptKey } from "@/lib/order-workflow";
import { formatJoNumber, type FansJobOrder } from "@/lib/job-order";
import { formatDuctJoNumber, type DuctJobOrder } from "@/lib/duct-job-order";
import { formatAccessoriesJoNumber, type AccessoriesJobOrder } from "@/lib/accessories-job-order";
import { formatMotorControllerJoNumber, type MotorControllerJobOrder } from "@/lib/motor-controller-job-order";

export const JO_MONITOR_PREFIX = "jo-monitor:";

export const JO_MONITOR_DEPTS: { key: ProductionDeptKey; label: string }[] = [
  { key: "fans", label: "Fans & Blower" },
  { key: "duct", label: "Duct" },
  { key: "accessories", label: "Accessories" },
  { key: "motor", label: "Motor Controller" },
];

/** The sheet's Status column, in the order a job order moves through them. */
export type JoMonitorStatus = "prepared" | "released" | "in_production" | "finished" | "qc_passed" | "delivered";
export const JO_STATUS_LABEL: Record<JoMonitorStatus, string> = {
  prepared: "J.O. Prepared",
  released: "J.O. Released",
  in_production: "In Production",
  finished: "Finished",
  qc_passed: "QC Passed",
  delivered: "Delivered",
};

export interface JoRemark {
  text: string;
  byName: string;
  at: string;
}

export interface JoMonitorRow {
  key: string; // `${quotationId}:${joNumber || dept+index}`
  quotationId: string;
  company: string;
  orderNo: string;
  dept: ProductionDeptKey;
  deptLabel: string;
  joNumber: string;
  details: string;
  isolator: string;
  deadline: string | null; // YYYY-MM-DD
  status: JoMonitorStatus;
  dateChecked: string | null; // YYYY-MM-DD — Plant QC passed
  deliveryDate: string | null; // YYYY-MM-DD — delivered
  /** Multiple-batch delivery: "2 of 3 batches" when not every batch is done. */
  deliveryNote: string;
  remark: JoRemark | null;
  /** Newest first: the order's sale date, for sorting. */
  sortKey: string;
  /**
   * The year tab the JO sits under: the year of its "date made", else the year
   * in its number (AFBM-JO26… → 2026). Each JO by itself — an order whose JOs
   * were made in two years shows in both tabs.
   */
  year: number | null;
}

const t = (v: unknown) => (v == null ? "" : String(v)).trim();
const join = (parts: string[], sep = ", ") => parts.map(t).filter(Boolean).join(sep);
const qty = (q: string, uom: string) => join([q, uom], " ");
const ymd = (iso: string | undefined | null): string | null => {
  const s = t(iso);
  if (!s) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return null;
  // Manila day (UTC+8, no DST).
  return new Date(d.getTime() + 8 * 3600_000).toISOString().slice(0, 10);
};

/** `1 pcs. 27" CEB, 7.5HP, 3PH, 400V, TECO TEFC` — the sheet's Details for a fan. */
export function fanDetails(j: FansJobOrder): string {
  const hp = /([\d.]+)\s*HP/i.exec(j.motorHp)?.[1];
  const ph = /(\d)\s*PH/i.exec(j.motorHp)?.[1];
  const size = t(j.bladeDiameter) ? `${t(j.bladeDiameter)}"` : "";
  return join([
    join([qty(t(j.quantity) || "1", j.uom), size, j.project], " "),
    hp ? `${hp}HP` : "",
    ph ? `${ph}PH` : "",
    t(j.voltage) ? `${t(j.voltage).replace(/v$/i, "")}V` : "",
    join([j.motorBrand, j.enclosure], " "),
  ]);
}

export function ductDetails(j: DuctJobOrder): string {
  const segs = j.segments.map((s) => {
    const u = s.unit === "inches" ? '"' : ` ${t(s.unit)}`;
    const dims = [s.horizontal, s.vertical, s.length].map(t).filter(Boolean);
    const to = [s.toHorizontal, s.toVertical].map(t).filter(Boolean);
    return join([
      join([qty(s.quantity, s.uom), s.type], " "),
      dims.length ? dims.map((d) => `${d}${u}`).join(" x ") + (to.length ? ` to ${to.map((d) => `${d}${u}`).join(" x ")}` : "") : "",
      join([s.material, s.gauge], " "),
    ]);
  });
  return segs.filter(Boolean).join("; ") || join([qty(j.quantity, j.uom), j.project], " ");
}

export function accessoryDetails(j: AccessoriesJobOrder): string {
  return j.lines
    .map((l) => join([
      join([qty(l.quantity, l.uom), l.type], " "),
      l.dimensions.map((d) => join([d.value, d.label ? `(${d.label})` : ""], " ")).filter(Boolean).join(" x "),
      l.material,
    ]))
    .filter(Boolean)
    .join("; ");
}

export function motorDetails(j: MotorControllerJobOrder): string {
  return j.lines
    .map((l) => join([
      join([qty(l.quantity, l.uom), l.starterType, "Motor Controller"], " "),
      t(l.hp) ? `${t(l.hp).replace(/\s*hp$/i, "")}HP` : "",
      t(l.phase) ? `${t(l.phase)}PH` : "",
      t(l.voltage) ? `${t(l.voltage).replace(/v$/i, "")}V` : "",
    ]))
    .filter(Boolean)
    .join("; ");
}

/** The quotation's spring vibration isolators, e.g. "4 pcs. Spring Vibration Isolator 25mm". */
export function isolatorText(items: { qty: number; descriptionSnapshot: string; specsSnapshot: unknown }[]): string {
  return items
    .filter((it) => {
      const s = (it.specsSnapshot && typeof it.specsSnapshot === "object" ? it.specsSnapshot : {}) as Record<string, unknown>;
      return s.type === "Spring Vibration Isolator";
    })
    .map((it) => `${it.qty} pc${it.qty === 1 ? "" : "s"}. ${t(it.descriptionSnapshot).split("\n")[0]}`)
    .join("; ");
}

/** Phase 5 dates for the order — single delivery, or across its batches. */
export function orderQcAndDelivery(wf: Pick<OrderWorkflow, "approvals" | "deliveryMode" | "deliveryBatches">): {
  checked: string | null;
  delivered: string | null;
  note: string;
} {
  const batches = (wf.deliveryBatches ?? []).filter((b) => !b.cancelled);
  if (wf.deliveryMode === "multi" && batches.length) {
    const latest = (key: string) => batches.map((b) => ymd(b.steps?.[key]?.at)).filter((d): d is string => !!d).sort().pop() ?? null;
    const done = batches.filter((b) => b.steps?.delivered).length;
    return {
      checked: latest("qa_plant_checked"),
      delivered: latest("delivered"),
      note: done > 0 && done < batches.length ? `${done} of ${batches.length} batches` : batches.length > 1 && done === batches.length ? `${done} batches` : "",
    };
  }
  return { checked: ymd(wf.approvals?.qa_plant_checked?.at), delivered: ymd(wf.approvals?.delivered?.at), note: "" };
}

/** One department's job-order progress, then the order's Phase 5 on top. */
export function joStatus(
  wf: Pick<OrderWorkflow, "jobOrders">,
  dept: ProductionDeptKey,
  phase5: { checked: string | null; delivered: string | null; note: string },
): JoMonitorStatus {
  // A multiple-batch order with batches still to go stays at QC / Finished.
  if (phase5.delivered && !/ of /.test(phase5.note)) return "delivered";
  if (phase5.checked) return "qc_passed";
  const jo = wf.jobOrders?.[dept];
  if (!jo) return "prepared";
  return jo.status === "finished" ? "finished" : jo.status === "in_production" ? "in_production" : "released";
}

/** The JO's year: its "date made", else the two digits after "JO" in its number. */
export function joYear(made: string | undefined | null, joNumber: string): number | null {
  const d = ymd(made);
  if (d) return Number(d.slice(0, 4));
  const m = /-JO(\d{2})\d/.exec(joNumber);
  return m ? 2000 + Number(m[1]) : null;
}

/** The year tabs: every year a JO sits in, plus the current one; newest first. */
export function joYears(rows: Pick<JoMonitorRow, "year">[], currentYear: number): number[] {
  return [...new Set([currentYear, ...rows.map((r) => r.year).filter((y): y is number => y != null)])].sort((a, b) => b - a);
}

/** "" (never chosen) → the current year; "all" → every year; "2026" → that year. */
export function inYearTab(r: Pick<JoMonitorRow, "year">, tab: string, currentYear: number): boolean {
  if (tab === "all") return true;
  const want = tab ? Number(tab) : currentYear;
  return r.year === want;
}

export interface JoOrderInput {
  quotationId: string;
  company: string;
  orderNo: string;
  sortKey: string;
  items: { qty: number; descriptionSnapshot: string; specsSnapshot: unknown }[];
  wf: OrderWorkflow;
  remarks: Record<string, JoRemark>;
}

/** Every job order on one order, as monitoring rows. */
export function jobOrderRows(o: JoOrderInput): JoMonitorRow[] {
  const { wf } = o;
  const year = new Date().getFullYear();
  const phase5 = orderQcAndDelivery(wf);
  const isolator = isolatorText(o.items);
  const rows: JoMonitorRow[] = [];
  const push = (dept: ProductionDeptKey, index: number, joNumber: string, details: string, deadline: string | null, made: string) => {
    const key = `${o.quotationId}:${joNumber || `${dept}${index}`}`;
    rows.push({
      key,
      quotationId: o.quotationId,
      company: o.company,
      orderNo: o.orderNo,
      dept,
      deptLabel: JO_MONITOR_DEPTS.find((d) => d.key === dept)?.label ?? dept,
      joNumber,
      details,
      isolator: "",
      deadline: deadline ?? ymd(wf.jobOrders?.[dept]?.dueAt),
      status: joStatus(wf, dept, phase5),
      dateChecked: phase5.checked,
      deliveryDate: phase5.delivered,
      deliveryNote: phase5.note,
      year: joYear(made, joNumber),
      remark: o.remarks[joNumber || `${dept}${index}`] ?? null,
      sortKey: o.sortKey,
    });
  };
  wf.fansJobOrders.forEach((j, i) =>
    push("fans", i, wf.joBaseNo != null ? formatJoNumber(wf.joBaseNo, wf.joBaseYear ?? year, i, wf.fansJobOrders.length) : "", fanDetails(j), ymd(j.targetDate), j.date));
  wf.ductJobOrders.forEach((j, i) =>
    push("duct", i, wf.ductJoBaseNo != null ? formatDuctJoNumber(wf.ductJoBaseNo, wf.ductJoBaseYear ?? year, i, wf.ductJobOrders.length) : "", ductDetails(j), ymd(j.dueDate), j.date));
  wf.accessoriesJobOrders.forEach((j, i) =>
    push("accessories", i, wf.accJoBaseNo != null ? formatAccessoriesJoNumber(wf.accJoBaseNo, wf.accJoBaseYear ?? year, i, wf.accessoriesJobOrders.length) : "", accessoryDetails(j), ymd(j.dueDate), j.date));
  wf.motorJobOrders.forEach((j, i) =>
    push("motor", i, wf.mcJoBaseNo != null ? formatMotorControllerJoNumber(wf.mcJoBaseNo, wf.mcJoBaseYear ?? year, i, wf.motorJobOrders.length) : "", motorDetails(j), ymd(j.dueDate), j.date));
  // The isolators are quoted with the fans: they sit on the order's first fan
  // row (the sheet's layout), or its first row when it has no fan JO.
  if (isolator && rows.length) (rows.find((r) => r.dept === "fans") ?? rows[0]).isolator = isolator;
  return rows;
}

// --- Arrangement (the owner: "default arrangement should be by Fans and Blowers
// JO number … option to arrange by Order Number, Fans and Blowers JO, Motor
// Controller JO, Duct JO, Accessories JO … Motor Controller JO must come with Fans
// and Blowers JO … ascending and descending … saved depending on the user").
//
// An order's job orders always stay together: arranged by a department's JO, an
// order takes its place by that department's (first) JO number and brings the
// rest along — that department's JOs first, then Fans & Blower, Motor
// Controller, Duct, Accessories. Orders without one come after, by order
// number. "Group by order" only decides whether the order is shown as a
// block (a gap between orders, Company / Order Number once) or as plain rows.

export type JoSortBy = "order" | ProductionDeptKey;
export const JO_SORT_OPTIONS: { key: JoSortBy; label: string }[] = [
  { key: "fans", label: "Fans & Blowers JO" },
  { key: "order", label: "Order Number" },
  { key: "motor", label: "Motor Controller JO" },
  { key: "duct", label: "Duct JO" },
  { key: "accessories", label: "Accessories JO" },
];

export interface JoView {
  sortBy: JoSortBy;
  dir: "asc" | "desc";
  group: boolean;
  dept: string; // "" = all
  status: string; // "" = all, "overdue", or a JoMonitorStatus
  year: string; // "" = the current year (first visit), "all", or "2026"
}
export const DEFAULT_JO_VIEW: JoView = { sortBy: "fans", dir: "asc", group: true, dept: "", status: "", year: "" };
export const JO_VIEW_PREFIX = "jo-monitor-view:";

export function coerceJoView(v: unknown): JoView {
  const o = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  const sortBy = JO_SORT_OPTIONS.some((x) => x.key === o.sortBy) ? (o.sortBy as JoSortBy) : DEFAULT_JO_VIEW.sortBy;
  const dept = JO_MONITOR_DEPTS.some((d) => d.key === o.dept) ? String(o.dept) : "";
  const status = o.status === "overdue" || Object.prototype.hasOwnProperty.call(JO_STATUS_LABEL, String(o.status)) ? String(o.status) : "";
  const year = o.year === "all" || /^\d{4}$/.test(String(o.year ?? "")) ? String(o.year) : "";
  return { sortBy, dir: o.dir === "desc" ? "desc" : "asc", group: o.group !== false, dept, status, year };
}

/** The department order inside an order block: the arranged-by department first. */
const BLOCK_DEPTS: ProductionDeptKey[] = ["fans", "motor", "duct", "accessories"];
const cmp = (a: string, b: string) => a.localeCompare(b, "en", { numeric: true });
/** "2026 - AFBM00004546M rev2" → "2026-00004546" so orders compare by year then number. */
const orderKey = (no: string) => {
  const m = /(\d{4})\D*?[A-Z]*0*(\d+)/i.exec(no);
  return m ? `${m[1]}-${m[2].padStart(10, "0")}` : no;
};

export interface ArrangedRow extends JoMonitorRow {
  /** First row of its order's block (group on: the gap and Company / Order go here). */
  blockStart: boolean;
}

export function arrangeJoRows(rows: JoMonitorRow[], view: Pick<JoView, "sortBy" | "dir">): ArrangedRow[] {
  const sign = view.dir === "desc" ? -1 : 1;
  const blocks = new Map<string, JoMonitorRow[]>();
  for (const r of rows) {
    const arr = blocks.get(r.quotationId) ?? [];
    arr.push(r);
    blocks.set(r.quotationId, arr);
  }
  const first = (rs: JoMonitorRow[], dept?: ProductionDeptKey) =>
    rs.filter((r) => (!dept || r.dept === dept) && r.joNumber).map((r) => r.joNumber).sort(cmp)[0] ?? "";
  const list = [...blocks.values()].map((rs) => {
    const d = view.sortBy === "order" ? null : view.sortBy;
    const inner = d ? [d, ...BLOCK_DEPTS.filter((x) => x !== d)] : BLOCK_DEPTS;
    const sorted = [...rs].sort((a, b) => inner.indexOf(a.dept) - inner.indexOf(b.dept) || cmp(a.joNumber || "~", b.joNumber || "~"));
    // Has the arranged-by department → its JO number; else it goes after, by order number.
    const key = d ? first(rs, d) : orderKey(rs[0].orderNo);
    return { rows: sorted, has: !!key, key, fallback: orderKey(rs[0].orderNo), orderNo: rs[0].orderNo };
  });
  list.sort((a, b) => {
    if (a.has !== b.has) return a.has ? -1 : 1; // without one: always at the end
    const k = a.has ? cmp(a.key, b.key) : cmp(a.fallback, b.fallback);
    return sign * (k || cmp(a.orderNo, b.orderNo));
  });
  return list.flatMap((b) => b.rows.map((r, i) => ({ ...r, blockStart: i === 0 })));
}

/** Newest order first; within an order, the JOs in department and letter order. */
export function sortJoRows(rows: JoMonitorRow[]): JoMonitorRow[] {
  const deptIdx = (d: string) => JO_MONITOR_DEPTS.findIndex((x) => x.key === d);
  return [...rows].sort((a, b) =>
    b.sortKey.localeCompare(a.sortKey) || a.orderNo.localeCompare(b.orderNo) || deptIdx(a.dept) - deptIdx(b.dept) || a.joNumber.localeCompare(b.joNumber));
}

/** Past the deadline and not yet finished. */
export function isJoOverdue(r: Pick<JoMonitorRow, "deadline" | "status">, todayYMD: string): boolean {
  return !!r.deadline && r.deadline < todayYMD && (r.status === "prepared" || r.status === "released" || r.status === "in_production");
}

export function coerceJoRemarks(v: unknown): Record<string, JoRemark> {
  if (!v || typeof v !== "object") return {};
  const out: Record<string, JoRemark> = {};
  for (const [k, r] of Object.entries(v as Record<string, unknown>)) {
    if (!r || typeof r !== "object") continue;
    const o = r as Record<string, unknown>;
    if (!t(o.text)) continue;
    out[k] = { text: t(o.text).slice(0, 500), byName: t(o.byName), at: t(o.at) };
  }
  return out;
}

/**
 * Who sees the tile and the list, and types Remarks: admins, the Plant Manager
 * and Engineers (the owner: *"show Job Order Monitoring to Plant Manager role and
 * Engineer role"*).
 */
export function canViewJoMonitoring(who: { admin: boolean; plantManager: boolean; engineer: boolean }): boolean {
  return who.admin || who.plantManager || who.engineer;
}
