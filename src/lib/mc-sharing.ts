/**
 * MC Sharing — the owner's "Motor Controller Sharing.xlsx", live: the Motor
 * Controller head's profit share, one row per Motor Controller job order.
 *
 *   Order Amount   as on the quotation: its Motor Controller lines (fabricated
 *                  starters — the lines that make the MC job order; a VFD is
 *                  bought-in and not counted), less the quotation's discount.
 *                  Each job order shows its own lines' amount.
 *   Materials      what the Motor Controller department's MRFs on the order cost:
 *                  the purchase orders raised from them (this request's lines of a
 *                  combined PO), plus what was issued to them from stock at the
 *                  item's inventory unit cost. An admin can override it per row.
 *   Labor          ₱1,500 a piece for DOL, ₱2,500 a piece for Y/Δ or Y/YY.
 *   Revenue        Order Amount − (Materials + Labor)
 *   30% Share      30% of Revenue
 *   Total Share    the 30% shares of the FINISHED job orders in the year tab —
 *                  the Motor Controller department marked production Finished
 *                  (and everything after: Plant QC passed, delivered); one not
 *                  yet finished is listed with a note and left out.
 *
 * An order with several MC job orders lists each job order (its order amount
 * and labor) and then an order total row that carries the order's materials
 * (used across its job orders), revenue and share. Year tabs go by the JO's date made (lib/jo-monitoring
 * `joYear`). Paid / remarks / a materials override are kept per order under
 * `mc-share:<quotationId>` (AppSetting, no migration).
 *
 * Read-only over the order workflow and purchasing: nothing here changes a step.
 */
import type { MotorControllerJobOrder } from "@/lib/motor-controller-job-order";
import { JO_STATUS_LABEL, type JoMonitorStatus } from "@/lib/jo-monitoring";

export const MC_SHARE_PREFIX = "mc-share:";
export const MC_SHARE_RATE = 0.3;
export const MC_LABOR_DOL = 1500;
export const MC_LABOR_STAR_DELTA = 2500;

const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
const num = (v: unknown) => {
  const n = Number(String(v ?? "").replace(/,/g, ""));
  return Number.isFinite(n) ? n : 0;
};

/** ₱ per piece for a starter type: DOL 1,500; Y/Δ or Y/YY 2,500; anything else null (unknown). */
export function laborRate(starterType: string): number | null {
  const t = starterType.trim().toUpperCase().replace(/\s+/g, "");
  if (!t) return null;
  if (t === "DOL" || /DIRECT[-]?ON[-]?LINE/.test(t)) return MC_LABOR_DOL;
  if (/^Y\/(Δ|D|DELTA|YY)$/.test(t) || /STAR[-/]?DELTA/.test(t) || t.includes("Y/Δ") || t.includes("Y/YY")) return MC_LABOR_STAR_DELTA;
  return null;
}

/** A job order's labor and pieces; `unknown` lists lines whose starter type has no rate. */
export function joLabor(jo: Pick<MotorControllerJobOrder, "lines">): { labor: number; pieces: number; unknown: string[] } {
  let labor = 0;
  let pieces = 0;
  const unknown: string[] = [];
  for (const l of jo.lines) {
    const q = num(l.quantity) || 1;
    pieces += q;
    const r = laborRate(l.starterType);
    if (r == null) unknown.push(l.starterType || "blank");
    else labor += r * q;
  }
  return { labor: round2(labor), pieces, unknown };
}

/** The money columns an admin can set by hand (the row shows the computed figure beside it). */
export const MC_EDITABLE = ["orderAmount", "materials", "labor", "revenue"] as const;
export type McEditable = (typeof MC_EDITABLE)[number];
export const MC_EDITABLE_LABEL: Record<McEditable, string> = { orderAmount: "Order Amount", materials: "Materials Amount", labor: "Labor", revenue: "Revenue" };
export type McOverride = { amount: number; byName: string; at: string };

export interface McShareEntry {
  paid?: { byName: string; at: string; note: string };
  remark?: { text: string; byName: string; at: string };
  /** Admin overrides of the computed amounts. */
  orderAmount?: McOverride;
  materials?: McOverride;
  labor?: McOverride;
  revenue?: McOverride;
  /** Admin override of the status — decides whether the share counts (Finished or later). */
  status?: { value: JoMonitorStatus; byName: string; at: string };
}

/** Finished or later: the share counts toward the Total Share. */
export const countsAsFinished = (st: JoMonitorStatus) => st === "finished" || st === "qc_passed" || st === "delivered";

export function coerceMcShare(v: unknown): Record<string, McShareEntry> {
  if (!v || typeof v !== "object") return {};
  const out: Record<string, McShareEntry> = {};
  const s = (x: unknown) => (x == null ? "" : String(x)).trim();
  for (const [k, raw] of Object.entries(v as Record<string, unknown>)) {
    if (!raw || typeof raw !== "object") continue;
    const o = raw as Record<string, Record<string, unknown> | undefined>;
    const e: McShareEntry = {};
    if (o.paid && typeof o.paid === "object") e.paid = { byName: s(o.paid.byName), at: s(o.paid.at), note: s(o.paid.note).slice(0, 200) };
    if (o.remark && typeof o.remark === "object" && s(o.remark.text)) e.remark = { text: s(o.remark.text).slice(0, 500), byName: s(o.remark.byName), at: s(o.remark.at) };
    for (const f of MC_EDITABLE) {
      const x = o[f];
      // Revenue may be negative (a loss); the amounts may not.
      if (x && typeof x === "object" && x.amount !== "" && x.amount != null && Number.isFinite(Number(x.amount)) && (f === "revenue" || Number(x.amount) >= 0))
        e[f] = { amount: round2(Number(x.amount)), byName: s(x.byName), at: s(x.at) };
    }
    if (o.status && typeof o.status === "object" && Object.prototype.hasOwnProperty.call(JO_STATUS_LABEL, s(o.status.value)))
      e.status = { value: s(o.status.value) as JoMonitorStatus, byName: s(o.status.byName), at: s(o.status.at) };
    if (Object.keys(e).length) out[k] = e;
  }
  return out;
}

/** One quotation Motor Controller line, as quoted: price a piece after the quotation's discount. */
export interface McQuoteLine {
  starterType: string;
  hp: string;
  voltage: string;
  qty: number;
  unitAmount: number; // unit price × (1 − discount %), VAT as on the quotation
}

const key = (starter: string, hp: string) => `${starter.trim().toUpperCase().replace(/\s+/g, "")}|${String(hp).trim().replace(/\s*hp$/i, "")}`;

/**
 * Each job order's Order Amount, as on the quotation: every JO line is priced at
 * the quotation line with the same starter type and HP (voltage breaks a tie),
 * piece for piece. Whatever of the quotation's MC amount no JO line matched is
 * spread over the unmatched pieces, so the JOs add up to the quotation.
 */
export function joOrderAmounts(quote: McQuoteLine[], jos: Pick<MotorControllerJobOrder, "lines">[]): number[] {
  const left = quote.map((q) => ({ ...q, k: key(q.starterType, q.hp), remaining: q.qty }));
  const out = jos.map(() => 0);
  const unmatched: { jo: number; pieces: number }[] = [];
  jos.forEach((jo, i) => {
    for (const l of jo.lines) {
      let need = num(l.quantity) || 1;
      const k = key(l.starterType, l.hp);
      const pool = left.filter((q) => q.k === k && q.remaining > 0).sort((a, b) => Number(b.voltage === l.voltage) - Number(a.voltage === l.voltage));
      for (const q of pool) {
        if (need <= 0) break;
        const take = Math.min(need, q.remaining);
        q.remaining -= take;
        need -= take;
        out[i] += take * q.unitAmount;
      }
      if (need > 0) unmatched.push({ jo: i, pieces: need });
    }
  });
  const rest = left.reduce((a, q) => a + q.remaining * q.unitAmount, 0);
  const pieces = unmatched.reduce((a, u) => a + u.pieces, 0);
  if (rest > 0 && pieces > 0) for (const u of unmatched) out[u.jo] += (rest * u.pieces) / pieces;
  else if (rest > 0 && jos.length) out[0] += rest;
  return out.map(round2);
}

/**
 * A row of the list. `single`: an order with one MC job order — everything on
 * one row. An order with several: a `jo` row per job order (its own Order
 * Amount and Labor) and then the order's `order` subtotal row, which carries the
 * order's materials, revenue and 30% share — the materials are the order's, used
 * across its job orders.
 */
export interface McShareRow {
  kind: "single" | "jo" | "order";
  key: string;
  quotationId: string;
  /** Where paid / remark / overrides are kept: the JO number, or "order" on a subtotal row. */
  entryKey: string;
  company: string;
  orderNo: string;
  joNumber: string;
  details: string;
  year: number | null;
  orderAmount: number;
  /** null on a `jo` row of a several-JO order (the order row carries them). */
  materials: number | null;
  labor: number;
  laborUnknown: string[];
  revenue: number | null;
  share: number | null;
  /** What the app worked out, for the fields an admin has overridden. */
  computed: Partial<Record<McEditable, number>>;
  overrides: Partial<Record<McEditable, McOverride>>;
  /** Which fields an admin may set on this row. */
  editable: McEditable[];
  /** Counts toward the Total Share once finished. */
  finished: boolean;
  status: JoMonitorStatus;
  statusLabel: string;
  statusOverride: McShareEntry["status"] | null;
  /** The status from the order's workflow (shown beside an override). */
  statusComputed: JoMonitorStatus;
  paid: McShareEntry["paid"] | null;
  remark: McShareEntry["remark"] | null;
  sortKey: string;
}

export interface McOrderInput {
  quotationId: string;
  company: string;
  orderNo: string;
  sortKey: string;
  /** The quotation's Motor Controller lines (fabricated starters), as quoted. */
  quoteLines: McQuoteLine[];
  /** The order's MC-department materials, computed. */
  materials: number;
  jos: { joNumber: string; index: number; jo: MotorControllerJobOrder; details: string; year: number | null; status: JoMonitorStatus }[];
  entries: Record<string, McShareEntry>;
}

/** The order's MC job orders as sharing rows (see McShareRow); admin overrides applied. */
export function mcShareRows(o: McOrderInput): McShareRow[] {
  if (!o.jos.length) return [];
  const amounts = joOrderAmounts(o.quoteLines, o.jos.map((j) => j.jo));
  const labors = o.jos.map((j) => joLabor(j.jo));
  const joKeyOf = (j: McOrderInput["jos"][number]) => j.joNumber || `motor${j.index}`;
  const base = { quotationId: o.quotationId, company: o.company, orderNo: o.orderNo, sortKey: o.sortKey };
  const pick = (entry: McShareEntry, f: McEditable, computed: number, into: Pick<McShareRow, "computed" | "overrides">) => {
    into.computed[f] = computed;
    const ov = entry[f];
    if (!ov) return computed;
    into.overrides[f] = ov;
    return ov.amount;
  };
  const statusOf = (entry: McShareEntry, computed: JoMonitorStatus) => {
    const st = entry.status?.value ?? computed;
    return { status: st, statusLabel: JO_STATUS_LABEL[st], statusOverride: entry.status ?? null, statusComputed: computed, finished: countsAsFinished(st) };
  };
  // A row that carries the share: order amount, materials, labor, revenue, share.
  const shareRow = (entry: McShareEntry, orderAmount0: number, labor0: number) => {
    const t: Pick<McShareRow, "computed" | "overrides"> = { computed: {}, overrides: {} };
    const orderAmount = pick(entry, "orderAmount", round2(orderAmount0), t);
    const materials = pick(entry, "materials", round2(o.materials), t);
    const labor = pick(entry, "labor", round2(labor0), t);
    const revenue = pick(entry, "revenue", round2(orderAmount - (materials + labor)), t);
    return { ...t, orderAmount, materials, labor, revenue, share: round2(revenue * MC_SHARE_RATE), editable: [...MC_EDITABLE], paid: entry.paid ?? null, remark: entry.remark ?? null };
  };
  if (o.jos.length === 1) {
    const j = o.jos[0];
    const entryKey = joKeyOf(j);
    const entry = o.entries[entryKey] ?? {};
    return [{
      ...base, kind: "single", key: `${o.quotationId}:${entryKey}`, entryKey, joNumber: j.joNumber, details: j.details, year: j.year,
      laborUnknown: labors[0].unknown, ...statusOf(entry, j.status),
      ...shareRow(entry, amounts[0], labors[0].labor),
    }];
  }
  // Keep an order's rows together in one year tab: the year of its first job order.
  const years = o.jos.map((j) => j.year).filter((y): y is number => y != null);
  const year = years.length ? Math.min(...years) : null;
  // The status is the order's (set on the order total row); its job orders show the same.
  const orderEntry = o.entries.order ?? {};
  const orderStatus = statusOf(orderEntry, o.jos[0].status);
  const rows: McShareRow[] = o.jos.map((j, i) => {
    const entryKey = joKeyOf(j);
    const entry = o.entries[entryKey] ?? {};
    const t: Pick<McShareRow, "computed" | "overrides"> = { computed: {}, overrides: {} };
    const orderAmount = pick(entry, "orderAmount", amounts[i], t);
    const labor = pick(entry, "labor", labors[i].labor, t);
    return {
      ...base, kind: "jo", key: `${o.quotationId}:${entryKey}`, entryKey, joNumber: j.joNumber, details: j.details, year,
      ...t, orderAmount, materials: null, labor, laborUnknown: labors[i].unknown, revenue: null, share: null,
      editable: ["orderAmount", "labor"], ...orderStatus, statusOverride: null, paid: null, remark: entry.remark ?? null,
    };
  });
  const orderAmount = round2(rows.reduce((a, r) => a + r.orderAmount, 0));
  const labor = round2(rows.reduce((a, r) => a + r.labor, 0));
  const joNos = o.jos.map((j) => j.joNumber).filter(Boolean);
  rows.push({
    ...base, kind: "order", key: `${o.quotationId}:order`, entryKey: "order",
    joNumber: joNos.length ? `${joNos.length} job orders` : "",
    details: `Order total — materials for the whole order`, year, laborUnknown: [], ...orderStatus,
    ...shareRow(orderEntry, orderAmount, labor),
  });
  return rows;
}

export interface McTotals {
  total: number; // finished rows' shares
  paid: number;
  unpaid: number;
  pendingFinish: number; // unfinished rows' shares (not in the total)
  finished: number; // count of shares counted
}

/** Totals over the rows that carry a share (`single` and `order` rows). */
export function mcTotals(rows: McShareRow[]): McTotals {
  let total = 0, paid = 0, pending = 0, finished = 0;
  for (const r of rows) {
    if (r.share == null) continue;
    if (!r.finished) { pending += r.share; continue; }
    finished++;
    total += r.share;
    if (r.paid) paid += r.share;
  }
  return { total: round2(total), paid: round2(paid), unpaid: round2(total - paid), pendingFinish: round2(pending), finished };
}

/** Who sees MC Sharing: admins, the Payment Approver, Accounting and the Motor Controller head. */
export function canViewMcSharing(who: { admin: boolean; paymentApprover: boolean; accounting: boolean; motorHead: boolean }): boolean {
  return who.admin || who.paymentApprover || who.accounting || who.motorHead;
}
/** Who marks a share paid: admins and the Payment Approver. */
export function canPayMcShare(who: { admin: boolean; paymentApprover: boolean }): boolean {
  return who.admin || who.paymentApprover;
}
