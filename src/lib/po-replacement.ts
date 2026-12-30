/**
 * Item not available — the replacement PO.
 *
 * The owner: *"there is an instance wherein the supplier finds out that the item
 * is not available. Our option is to buy to other supplier or buy other item …
 * Is there a way how we can deal with this scenario without cancelling the
 * original or first budgeted purchase order?"* Then: *"build the replacement PO"*.
 *
 * Settled with the owner:
 *  - The original PO is never cancelled. The lines that can't be supplied come
 *    off it (it keeps the rest), and its remarks say what happened.
 *  - **Another supplier** → a new, linked **Replacement PO** with its own PO
 *    number (and so its own 2307) in that supplier's name.
 *  - **Same supplier, another item** → a **revision** of the same PO
 *    (Revision 1, 2, …): the lines swapped on the PO, its number unchanged.
 *  - The **Payment Approver or an admin** approves it before anything is bought,
 *    with the money shown: what the unavailable lines freed, what the
 *    replacement costs, the difference ("re-budget first").
 *  - What happens to the money depends on where the payment already is:
 *      not released  → the voucher simply follows the smaller PO; a
 *                      replacement PO goes through its own voucher / check;
 *      cash released → the Purchaser's cash pays for the replacement; a top-up
 *                      is released, or the excess returned, before buying;
 *      check issued  → the check to the original supplier is voided / replaced
 *                      (or covered by a credit memo); a replacement PO gets its
 *                      own check through the normal chain.
 *
 * One AppSetting row per case (`po-replace:<id>`) — no migration. Pure here;
 * the database side is lib/po-replacement-data and purchasing/po-replacement-actions.
 */
import { poTotals, type EwtMode, type POLine, type POSupplier } from "@/lib/purchase-order";
import { prMainIndex, type PRStatus } from "@/lib/purchasing";
import { round2 } from "@/lib/quote";

export const PO_REPLACE_PREFIX = "po-replace:";

export type ReplaceMode = "same_supplier" | "other_supplier";
export type PaidState = "not_released" | "cash_released" | "check_issued";
export type ReplaceStatus = "proposed" | "approved" | "rejected" | "withdrawn";

export const MODE_LABEL: Record<ReplaceMode, string> = {
  same_supplier: "Same supplier — another item (PO revision)",
  other_supplier: "Another supplier (Replacement PO)",
};
export const PAID_LABEL: Record<PaidState, string> = {
  not_released: "Not yet released — no cash or check has gone out",
  cash_released: "Cash released — the Purchaser holds the cash",
  check_issued: "Check issued — a check is written to the original supplier",
};

export interface ReplaceStamp {
  byName: string;
  byId?: string;
  role?: string;
  at: string;
  note?: string;
}

export type MoneyKind = "top_up" | "excess" | "check_void";
export interface MoneyTask {
  kind: MoneyKind;
  amount: number;
  /** check_void: the original supplier's new check amount (0 = no new check). */
  reissue?: number;
  done?: ReplaceStamp;
}

export interface PoReplacement {
  id: string;
  /** The original PO's request (the anchor, for a combined PO) and every request carrying it. */
  prId: string;
  memberIds: string[];
  poNumber: string;
  originalSupplier: string;
  mode: ReplaceMode;
  paid: PaidState;
  reason: string;
  /** The original PO's lines that can't be supplied — by position, with the line as it was. */
  removed: { index: number; line: POLine }[];
  /** The replacement: lines, and (another supplier) its supplier, EWT and terms. */
  lines: POLine[];
  supplier?: POSupplier;
  ewtPct: number;
  ewtMode: EwtMode;
  ewtAmount: number;
  remarks: string;
  /** Net figures when raised (refreshed on approval). */
  oldNet: number;
  freed: number;
  newNet: number;
  status: ReplaceStatus;
  raised: ReplaceStamp;
  decision?: ReplaceStamp;
  /** Same supplier: the revision number written on the PO. */
  revision?: number;
  /** Another supplier: the Replacement PO's request and number. */
  newPrId?: string;
  newPoNumber?: string;
  money?: MoneyTask[];
}

// --- When it may be raised -----------------------------------------------------------

/**
 * In the Budgeted tab and not yet bought: from the voucher's signing up to
 * Logistics confirming the cash. Before that the PO can simply be edited; once
 * bought, it's a return to the supplier, not a replacement.
 */
export function canRaiseAt(status: PRStatus): boolean {
  const i = prMainIndex(status);
  return i >= prMainIndex("VOUCHER_SIGNED") && i < prMainIndex("PURCHASED");
}

/** The payment situation to suggest: signed but not released → not released; a check photo → check; else cash. */
export function suggestPaid(status: PRStatus, hasCheck: boolean): PaidState {
  if (prMainIndex(status) < prMainIndex("CASH_RELEASED")) return hasCheck ? "check_issued" : "not_released";
  return hasCheck ? "check_issued" : "cash_released";
}

// --- The figures ---------------------------------------------------------------------

interface PoMoney {
  lines: POLine[];
  ewtPct: number;
  ewtMode: EwtMode;
  ewtAmount: number;
}

const net = (po: PoMoney) => poTotals(po).net;

/** The original's lines once the unavailable ones come off (and, same supplier, the substitutes go on). */
export function revisedLines(original: POLine[], removedIdx: number[], mode: ReplaceMode, replacement: POLine[]): POLine[] {
  const drop = new Set(removedIdx);
  const kept = original.filter((_, i) => !drop.has(i));
  return mode === "same_supplier" ? [...kept, ...replacement] : kept;
}

export interface ReplaceFigures {
  /** The original PO's net before. */
  oldNet: number;
  /** The original PO's net after the change. */
  originalAfter: number;
  /** What the unavailable lines were worth (net). */
  freed: number;
  /** What the replacement costs (net): the substitutes (same supplier) or the Replacement PO. */
  newNet: number;
  /** newNet − freed: more (+) or less (−) than budgeted. */
  difference: number;
}

export function replaceFigures(original: PoMoney, removedIdx: number[], mode: ReplaceMode, replacement: PoMoney): ReplaceFigures {
  const oldNet = net(original);
  const without = net({ ...original, lines: revisedLines(original.lines, removedIdx, "other_supplier", []) });
  const freed = round2(oldNet - without);
  if (mode === "same_supplier") {
    const after = net({ ...original, lines: revisedLines(original.lines, removedIdx, mode, replacement.lines) });
    const newNet = round2(after - without);
    return { oldNet, originalAfter: after, freed, newNet, difference: round2(newNet - freed) };
  }
  const newNet = net(replacement);
  return { oldNet, originalAfter: without, freed, newNet, difference: round2(newNet - freed) };
}

/**
 * What the money needs once approved:
 *  - cash released: a top-up to release (more), or the excess to return (less);
 *  - check issued: the original supplier's check voided / replaced — with the
 *    amount of the new check it now needs (0 when nothing is left on the PO);
 *  - not released: nothing — the voucher follows the PO.
 * A Replacement PO paid by check / not released gets its own voucher in the
 * normal chain, so nothing is owed here for it.
 */
export function moneyTasks(paid: PaidState, f: ReplaceFigures): MoneyTask[] {
  if (paid === "cash_released") {
    if (f.difference > 0.005) return [{ kind: "top_up", amount: f.difference }];
    if (f.difference < -0.005) return [{ kind: "excess", amount: round2(-f.difference) }];
    return [];
  }
  if (paid === "check_issued") return [{ kind: "check_void", amount: f.oldNet, reissue: f.originalAfter }];
  return [];
}

export const MONEY_LABEL: Record<MoneyKind, { todo: string; done: string }> = {
  top_up: { todo: "Top-up to release to the Purchaser before buying", done: "Top-up released" },
  excess: { todo: "Excess cash to return to Accounting", done: "Excess returned" },
  check_void: { todo: "Original check to void / replace", done: "Original check voided / replaced" },
};

/** The line the original PO's remarks gain, so the printed PO says what changed. */
export function remarkFor(c: Pick<PoReplacement, "mode" | "removed" | "lines" | "revision" | "newPoNumber" | "reason">, approverName: string, ymd: string): string {
  const gone = c.removed.map((r) => `${r.line.description} x ${r.line.qty}`).join("; ");
  if (c.mode === "same_supplier") {
    const subs = c.lines.map((l) => `${l.description} x ${l.qty}`).join("; ");
    return `Revision ${c.revision ?? 1} (${ymd}): ${gone} not available${subs ? ` — replaced with ${subs}` : " — removed"}. Approved by ${approverName}.`;
  }
  return `${ymd}: ${gone} not supplied — replaced by ${c.newPoNumber ?? "a Replacement PO"}. Approved by ${approverName}.`;
}

// --- Reading it back -------------------------------------------------------------------

const str = (v: unknown) => (typeof v === "string" ? v : "");
const n = (v: unknown) => (Number.isFinite(Number(v)) ? Number(v) : 0);

function coerceStamp(v: unknown): ReplaceStamp | undefined {
  if (!v || typeof v !== "object") return undefined;
  const o = v as Record<string, unknown>;
  if (!str(o.byName) || !str(o.at)) return undefined;
  return { byName: str(o.byName), at: str(o.at), ...(str(o.byId) ? { byId: str(o.byId) } : {}), ...(str(o.role) ? { role: str(o.role) } : {}), ...(str(o.note) ? { note: str(o.note) } : {}) };
}

function coerceLine(v: unknown): POLine | null {
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  if (!str(o.description).trim()) return null;
  return { description: str(o.description), qty: str(o.qty), unit: str(o.unit), unitPrice: str(o.unitPrice) };
}

export function coerceReplacement(v: unknown): PoReplacement | null {
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  const raised = coerceStamp(o.raised);
  if (!str(o.id) || !str(o.prId) || !raised) return null;
  const mode: ReplaceMode = o.mode === "same_supplier" ? "same_supplier" : "other_supplier";
  const paid: PaidState = o.paid === "cash_released" || o.paid === "check_issued" ? o.paid : "not_released";
  const status: ReplaceStatus = (["proposed", "approved", "rejected", "withdrawn"] as const).find((s) => s === o.status) ?? "proposed";
  const removed = Array.isArray(o.removed)
    ? o.removed.flatMap((r) => {
        const rr = r as Record<string, unknown>;
        const line = coerceLine(rr?.line);
        return line ? [{ index: n(rr.index), line }] : [];
      })
    : [];
  const sup = o.supplier as Record<string, unknown> | undefined;
  const money = Array.isArray(o.money)
    ? o.money.flatMap((m) => {
        const mm = m as Record<string, unknown>;
        const kind = (["top_up", "excess", "check_void"] as const).find((k) => k === mm?.kind);
        if (!kind) return [];
        const done = coerceStamp(mm.done);
        return [{ kind, amount: n(mm.amount), ...(mm.reissue != null ? { reissue: n(mm.reissue) } : {}), ...(done ? { done } : {}) }];
      })
    : undefined;
  const decision = coerceStamp(o.decision);
  return {
    id: str(o.id),
    prId: str(o.prId),
    memberIds: Array.isArray(o.memberIds) ? o.memberIds.filter((x): x is string => typeof x === "string") : [str(o.prId)],
    poNumber: str(o.poNumber),
    originalSupplier: str(o.originalSupplier),
    mode,
    paid,
    reason: str(o.reason),
    removed,
    lines: Array.isArray(o.lines) ? o.lines.map(coerceLine).filter((l): l is POLine => !!l) : [],
    ...(sup && str(sup.company) ? { supplier: { company: str(sup.company), attention: str(sup.attention), address: str(sup.address) } } : {}),
    ewtPct: n(o.ewtPct),
    ewtMode: o.ewtMode === "amount" ? "amount" : "percent",
    ewtAmount: n(o.ewtAmount),
    remarks: str(o.remarks),
    oldNet: n(o.oldNet),
    freed: n(o.freed),
    newNet: n(o.newNet),
    status,
    raised,
    ...(decision ? { decision } : {}),
    ...(o.revision != null ? { revision: n(o.revision) } : {}),
    ...(str(o.newPrId) ? { newPrId: str(o.newPrId) } : {}),
    ...(str(o.newPoNumber) ? { newPoNumber: str(o.newPoNumber) } : {}),
    ...(money ? { money } : {}),
  };
}

// --- Who ------------------------------------------------------------------------------

export interface ReplaceActor {
  admin: boolean;
  purchaser: boolean;
  paymentApprover: boolean;
  accounting: boolean;
}
/** The Purchaser finds out from the supplier; the Payment Approver and an admin may also raise it. */
export const canRaiseReplacement = (a: ReplaceActor) => a.admin || a.purchaser || a.paymentApprover;
/** The owner: the Payment Approver and the admin approve. */
export const canDecideReplacement = (a: ReplaceActor) => a.admin || a.paymentApprover;
/** Releasing a top-up, taking back the excess, voiding a check: Accounting, the Payment Approver, an admin. */
export const canSettleReplacementMoney = (a: ReplaceActor) => a.admin || a.paymentApprover || a.accounting;
