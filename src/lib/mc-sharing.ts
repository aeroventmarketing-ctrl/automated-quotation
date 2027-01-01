/**
 * MC Sharing — the owner's "Motor Controller Sharing.xlsx", live: the Motor
 * Controller head's profit share, one row per Motor Controller job order.
 *
 *   Order Amount   the quotation's Motor Controller lines (fabricated starters —
 *                  the lines that make the MC job order; a VFD is bought-in and
 *                  not counted), after discount, net of VAT (`lineNetOf`, the
 *                  departmental P&L's own rule).
 *   Materials      what the Motor Controller department's MRFs on the order cost:
 *                  the purchase orders raised from them (this request's lines of a
 *                  combined PO), plus what was issued to them from stock at the
 *                  item's inventory unit cost. An admin can override it per row.
 *   Labor          ₱1,500 a piece for DOL, ₱2,500 a piece for Y/Δ or Y/YY.
 *   Revenue        Order Amount − (Materials + Labor)
 *   30% Share      30% of Revenue
 *   Total Share    the 30% shares of the DELIVERED job orders in the year tab;
 *                  an undelivered one is listed with a note and left out.
 *
 * An order with several MC job orders splits its order amount and materials
 * between them by pieces. Year tabs go by the JO's date made (lib/jo-monitoring
 * `joYear`). Paid / remarks / a materials override are kept per order under
 * `mc-share:<quotationId>` (AppSetting, no migration).
 *
 * Read-only over the order workflow and purchasing: nothing here changes a step.
 */
import type { MotorControllerJobOrder } from "@/lib/motor-controller-job-order";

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

export interface McShareEntry {
  paid?: { byName: string; at: string; note: string };
  remark?: { text: string; byName: string; at: string };
  /** Admin override of the computed materials amount. */
  materials?: { amount: number; byName: string; at: string };
}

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
    if (o.materials && typeof o.materials === "object" && Number.isFinite(Number(o.materials.amount)) && Number(o.materials.amount) >= 0)
      e.materials = { amount: round2(Number(o.materials.amount)), byName: s(o.materials.byName), at: s(o.materials.at) };
    if (e.paid || e.remark || e.materials) out[k] = e;
  }
  return out;
}

export interface McShareRow {
  key: string; // `${quotationId}:${joKey}`
  quotationId: string;
  joKey: string; // the JO number (or "motor<index>" before it has one)
  company: string;
  orderNo: string;
  joNumber: string;
  details: string;
  year: number | null;
  orderAmount: number;
  materials: number;
  materialsComputed: number;
  materialsOverride: McShareEntry["materials"] | null;
  labor: number;
  laborUnknown: string[];
  revenue: number;
  share: number;
  /** Counts toward the Total Share only once delivered. */
  delivered: boolean;
  statusLabel: string;
  paid: McShareEntry["paid"] | null;
  remark: McShareEntry["remark"] | null;
  sortKey: string;
}

export interface McOrderInput {
  quotationId: string;
  company: string;
  orderNo: string;
  sortKey: string;
  /** The quotation's Motor Controller (fabricated starter) lines, net of VAT, summed. */
  mcLinesNet: number;
  /** The order's MC-department materials, computed. */
  materials: number;
  jos: { joNumber: string; index: number; jo: MotorControllerJobOrder; details: string; year: number | null; delivered: boolean; statusLabel: string }[];
  entries: Record<string, McShareEntry>;
}

/** The order's MC job orders as sharing rows — order amount and materials split by pieces. */
export function mcShareRows(o: McOrderInput): McShareRow[] {
  const labors = o.jos.map((j) => joLabor(j.jo));
  const totalPieces = labors.reduce((a, l) => a + l.pieces, 0) || o.jos.length || 1;
  return o.jos.map((j, i) => {
    const part = (labors[i].pieces || (totalPieces === o.jos.length ? 1 : 0)) / totalPieces;
    const joKey = j.joNumber || `motor${j.index}`;
    const entry = o.entries[joKey] ?? {};
    const orderAmount = round2(o.mcLinesNet * part);
    const materialsComputed = round2(o.materials * part);
    const materials = entry.materials ? entry.materials.amount : materialsComputed;
    const labor = labors[i].labor;
    const revenue = round2(orderAmount - (materials + labor));
    return {
      key: `${o.quotationId}:${joKey}`,
      quotationId: o.quotationId,
      joKey,
      company: o.company,
      orderNo: o.orderNo,
      joNumber: j.joNumber,
      details: j.details,
      year: j.year,
      orderAmount,
      materials,
      materialsComputed,
      materialsOverride: entry.materials ?? null,
      labor,
      laborUnknown: labors[i].unknown,
      revenue,
      share: round2(revenue * MC_SHARE_RATE),
      delivered: j.delivered,
      statusLabel: j.statusLabel,
      paid: entry.paid ?? null,
      remark: entry.remark ?? null,
      sortKey: o.sortKey,
    };
  });
}

export interface McTotals {
  total: number; // delivered rows' shares
  paid: number;
  unpaid: number;
  pendingDelivery: number; // undelivered rows' shares (not in the total)
  delivered: number; // count
}

export function mcTotals(rows: McShareRow[]): McTotals {
  let total = 0, paid = 0, pending = 0, delivered = 0;
  for (const r of rows) {
    if (!r.delivered) { pending += r.share; continue; }
    delivered++;
    total += r.share;
    if (r.paid) paid += r.share;
  }
  return { total: round2(total), paid: round2(paid), unpaid: round2(total - paid), pendingDelivery: round2(pending), delivered };
}

/** Who sees MC Sharing: admins, the Payment Approver, Accounting and the Motor Controller head. */
export function canViewMcSharing(who: { admin: boolean; paymentApprover: boolean; accounting: boolean; motorHead: boolean }): boolean {
  return who.admin || who.paymentApprover || who.accounting || who.motorHead;
}
/** Who marks a share paid: admins and the Payment Approver. */
export function canPayMcShare(who: { admin: boolean; paymentApprover: boolean }): boolean {
  return who.admin || who.paymentApprover;
}
