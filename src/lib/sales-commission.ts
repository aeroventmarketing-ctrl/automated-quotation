/**
 * Sales commissions — entitlement, not bookkeeping.
 *
 * The owner's rules, in their words (2026-09-02):
 *
 *   1. Sales should have a sale of more than 1 million pesos within the said date
 *   2. Clients must have a down payment from <month> for non-terms clients and
 *      submit PO within the said date if terms clients
 *   3. Clients should have fully paid the order amount regardless of date
 *   4. Once client fully paid, commission can be released every 15th and 30th of
 *      the month (full payment 1 Sept → payout 15 Sept)
 *   5. Automatically approve sales commission if the conditions above are met
 *   6. Sales commission is computed at 1.5% of gross sales less VAT
 *
 * And two more, added 2026-10-13 — *"Add [step 19: Accounting will file all
 * delivery documents and press the button 'File Documents-Close Order'] in the
 * criteria for release of commission"* and *"There must be an uploaded 2303 in
 * the client details to be able to receive commission"*:
 *
 *   7. The order's documents are filed — the order is closed. (Orders only: a
 *      counter sale has no such step and keeps rules 1–6.)
 *   8. The client's BIR 2303 is uploaded — for VAT Inclusive, VAT Exclusive +12%
 *      and Zero Rated orders. A VAT Exclusive (÷1.12) order, and every counter
 *      sale, does not need one.
 *
 * Rules 7–8 HOLD a commission; they don't change the month's ₱1M target (the sale
 * still counts toward it) and they never touch a commission already paid. The
 * release date becomes the next 15th/30th on or after the LAST of: full payment,
 * filing, 2303 upload — still never before rule 4's floor. See `commissionHolds`.
 *
 * Two of those are per-MONTH and four are per-DEAL, which is why this module
 * groups by salesperson × month rather than listing orders flat:
 *
 *   · Rule 2 dates a deal — `saleRecognitionDate` already encodes exactly the
 *     owner's split (terms → the PO date, everyone else → the first payment),
 *     so the sales month is that date's Manila month. No new date logic.
 *   · Rule 1 is a QUOTA on the month: the salesperson's confirmed sales
 *     recognised in that month must exceed ₱1,000,000 GROSS. Owner's call:
 *     the quota is the month's total (not per order) and is measured on the
 *     VAT-inclusive amount invoiced, even though the 1.5% is paid on the net.
 *     Below quota, NOTHING in that month is earned.
 *   · Rules 3 & 4 then release each deal individually, on its own full-payment
 *     date — so one month's commissions can pay out on several dates. They never
 *     pay out INSIDE the sales month, though: the owner's follow-up on Desiree's
 *     August — *"commission release start should be September 15, 2026 onwards
 *     until every client who purchased in August 2026 has paid"* — makes the
 *     15th of the following month a floor, because rule 1's target is a fact
 *     about a finished month. See `firstReleaseForMonth`.
 *
 * Nothing here writes. The figures are recomputed from the confirmed sales
 * themselves (the same source as the WON report and the P&L), so a deal that is
 * revised, part-paid or paid late is always current. The `Commission` table
 * stays what it has always been — the record of what was actually PAID OUT —
 * and is joined in for that one field.
 */
import { cache } from "react";
import { Prisma } from "@prisma/client";
import { config } from "@/lib/config";
import { prisma } from "@/lib/db";
import { payableTotal, round2, readVatExemptTotal, vatModeChargesOutputVat } from "@/lib/quote";
import { saleFromClassification, isSaleConfirmed, collectedTotal, type SaleRecord } from "@/lib/sale";
import { saleRecognitionDate, manilaYMD } from "@/lib/department-pnl";
import { getWorkflowRoles, usersWithWorkflowRole } from "@/lib/workflow-roles";
import { slimClassificationByOrder, withSlimClassification } from "@/lib/slim-classification";
import { coerceProofDocs, type CommissionProofDoc } from "@/lib/commission-proof";
import { readOrderWorkflow } from "@/lib/order-workflow";
import { bir2303OnFile, transferredAccountHistories } from "@/lib/account";
import { commissionPayee } from "@/lib/commission-payee";
import { commissionHolds, commissionReadyYMD, orderNeeds2303 } from "@/lib/commission-holds";

/** Rule 6 — the rate. */
export const COMMISSION_RATE_PCT = 1.5;
/** Rule 1 — the monthly quota, on GROSS (VAT-inclusive) sales. Strictly "more than". */
export const MONTHLY_QUOTA_GROSS = 1_000_000;
/**
 * The Sales Head's override. Owner (2026-09-02): *"For JayR Basal, add 0.25% from
 * each sales who were able to meet the target. Commission Amount will be net of
 * VAT."*
 *
 * Two rulings that go with it, confirmed the same day:
 *  · it is **on top of** the rep's 1.5%, not carved out of it — the rep's payout
 *    is untouched and the company pays 1.75% on an overridden sale;
 *  · it is earned on **other** salespeople's sales only. The Sales Head still
 *    earns their own 1.5% on anything they sell themselves, with no override
 *    stacked on it.
 *
 * The seat is a workflow role (`sales_head`), never a name in the code, so the
 * override follows whoever holds it.
 *
 * WHOSE sales it is earned on is a second role, `override_source` — an
 * ALLOW-LIST, not "everyone who qualifies". Owner: *"JayR Basal can have a 0.25%
 * cut from Desiree Enigo, Kurt Calucin, May-Ann Asong sales. We will add more
 * sales if needed"* and *"JayR Basal do not have 0.25% cut from Flor Gil sales"*.
 * A salesperson nobody has ticked earns the Sales Head nothing, so a rep added to
 * the team never starts paying an override by accident — someone has to say so.
 */
export const OVERRIDE_RATE_PCT = 0.25;

/**
 * The commission books open here. Owner (2026-09-02): *"Show Sales order from
 * August 1, 2026 onwards only and get and show the sales commission from that
 * date onwards. Hide but do not delete all sales transactions and sales
 * commissions before August 1, 2026."*
 *
 * A sale recognised (rule 2) before this Manila day is dropped **before**
 * grouping, so it neither earns a commission nor counts toward any month's
 * ₱1,000,000 target — a July sale must not help meet a target in books that
 * do not start until August.
 *
 * NOTHING IS DELETED. Pre-August sales, and any `Commission` payout rows already
 * recorded against them, stay exactly where they are; move this date back and
 * they reappear. The cutoff is deliberately scoped to commissions — the Orders
 * and Quotations lists, the WON report and the P&L still show everything, so a
 * July order still in production stays visible and workable.
 */
export const SALES_START_YMD = "2026-08-01";

/** Money is equal to the cent; never compare Decimals-turned-floats exactly. */
const PESO_EPS = 0.005;

// --- Rule 6: the commission base ------------------------------------------

/**
 * Strip output VAT from a deal's gross — but only where the client was actually
 * charged VAT. The owner's ruling (2026-09-02): *"if order is VAT inclusive,
 * deduct vat amount to sales commission. If order is VAT Exclusive or Zero Rated
 * do not deduct VAT amount to sales commission."*
 *
 * The quotation has four VAT presentations, and the deciding question is whether
 * the payable amount CONTAINS VAT, not what the option is called:
 *
 *   VAT inclusive          → the price already contains VAT      → ÷ 1.12
 *   VAT exclusive (+12%)   → 12% is added on top, so it contains → ÷ 1.12
 *   VAT exclusive (÷1.12)  → the client pays the net, no VAT     → no deduction
 *   VAT exclusive zero rated → no output VAT at all              → no deduction
 *
 * The "+12%" mode is labelled *exclusive* but is confirmed by the owner to
 * deduct: the 12% on top is money the company remits to BIR, so paying 1.5% of
 * it would pay commission on the government's share. That is `vatModeChargesOutputVat`,
 * the same predicate the P&L and the Sales Summary use — do not swap it for a
 * name check on "EXCLUSIVE".
 *
 * Every line's VAT comes out, the flat-price ones too (KDK, Aerovent Jet Fan /
 * Inline Duct Fan). The owner, 2026-10-15, on order 3289S: *"Gross Amount for
 * 3289S is 71766.80 base should be 64,077.50 and commission should be 961.16"* —
 * 71,766.80 ÷ 1.12. A flat line's price is VAT-INCLUSIVE: "flat" only means the
 * quote never scales it by the VAT presentation (no ÷1.12 in exclusive mode, no
 * 12% added on top), not that it carries no VAT. The BIR receipts, the P&L and
 * the counter-sale net already take VAT out of the whole amount.
 */
export function netOfVat(
  q: { total: number | { toString(): string }; vatMode: string; classification?: unknown },
  gross: number,
  vatRate = config.vatRate,
): number {
  if (!vatModeChargesOutputVat(q.vatMode)) return round2(gross);
  return round2(gross / (1 + vatRate));
}

/**
 * The base before 2026-10-15, which kept flat-price lines at face value. A
 * commission already marked PAID was paid on this, and keeps showing it — the
 * owner chose "unpaid only" for the change.
 */
export function legacyNetOfVat(
  q: { total: number | { toString(): string }; vatMode: string; classification?: unknown },
  gross: number,
  vatRate = config.vatRate,
): number {
  if (!vatModeChargesOutputVat(q.vatMode)) return round2(gross);
  const listed = Number(q.total);
  const flat = Math.min(readVatExemptTotal(q.classification), listed);
  const exemptShare = listed > 0 ? flat / listed : 0;
  const exemptPart = gross * exemptShare;
  return round2(exemptPart + (gross - exemptPart) / (1 + vatRate));
}

/** Rule 6 — 1.5% of the net. */
export const commissionOn = (net: number): number => round2((net * COMMISSION_RATE_PCT) / 100);

/** The Sales Head's 0.25%, on the same net-of-VAT base as the rep's 1.5%. */
export const overrideOn = (net: number): number => round2((net * OVERRIDE_RATE_PCT) / 100);

// --- Rule 4: the payout calendar ------------------------------------------

const daysInMonth = (year: number, month1: number) => new Date(year, month1, 0).getDate();

/**
 * Rule 4 — the release days. Owner (2026-09-02): *"commission release is 15th
 * and 30th of the month. If there is 31st in the month, pay on 30th. If there is
 * no 30th, let us say 29th or 28th, pay on 29th or 28th whichever is
 * applicable."*
 *
 * So every month has exactly two release days — the 15th, and `min(30, last day
 * of the month)`:
 *
 *   31-day month (Jan, Aug…) → 15th and **30th** (never the 31st)
 *   30-day month (Apr, Sep…) → 15th and 30th
 *   February                 → 15th and **28th**, or the **29th** in a leap year
 *
 * Given the day the client's money fully landed, this returns the first release
 * day ON OR AFTER it. Money that arrives on the **31st** has missed both of that
 * month's releases, so it catches the next cycle (31 Oct → 15 Nov): the 30th
 * cannot pay out cash that had not arrived by the 30th.
 *
 * NOTE this is only half of rule 4 — `releaseDateFor` also applies the sales
 * month's floor. Call that, not this, for a deal.
 *
 * @param fullyPaidYMD Manila calendar day (YYYY-MM-DD) the order was fully paid.
 */
export function payoutDateFor(fullyPaidYMD: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(fullyPaidYMD);
  if (!m) return fullyPaidYMD;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const pad = (n: number) => String(n).padStart(2, "0");
  if (d <= 15) return `${y}-${pad(mo)}-15`;
  const second = Math.min(30, daysInMonth(y, mo));
  if (d <= second) return `${y}-${pad(mo)}-${pad(second)}`;
  // Past the last release of a 31-day month → the 15th of the next one.
  return mo === 12 ? `${y + 1}-01-15` : `${y}-${pad(mo + 1)}-15`;
}

/**
 * Rule 4's FLOOR: nothing from a sales month can be released before the **15th of
 * the month after it**.
 *
 * Owner (2026-09-02), on Desiree's August: *"Desiree meet the target on August
 * 2026, commission release start should be September 15, 2026 onwards until every
 * client who purchased in August 2026 has paid."*
 *
 * The reason is rule 1: the ₱1,000,000 target is a fact about a whole month, and
 * a month in progress hasn't got one yet. Releasing on a date inside August would
 * be paying out against a total still being added to. So August's commissions
 * start on 15 September and trickle on from there as each client settles — a
 * client who pays in October releases on October's own 15th or 30th.
 *
 * @param salesMonth Manila YYYY-MM the deal was recognised in (rule 2).
 */
export function firstReleaseForMonth(salesMonth: string): string {
  const m = /^(\d{4})-(\d{2})$/.exec(salesMonth);
  if (!m) return salesMonth;
  const [y, mo] = [Number(m[1]), Number(m[2])];
  return mo === 12 ? `${y + 1}-01-15` : `${y}-${String(mo + 1).padStart(2, "0")}-15`;
}

/**
 * The release date for one deal: the later of its own next 15th/30th and its
 * sales month's floor. Both are already valid release days, so the later of the
 * two is too — YYYY-MM-DD compares correctly as text.
 */
export const releaseDateFor = (fullyPaidYMD: string, salesMonth: string): string => {
  const own = payoutDateFor(fullyPaidYMD);
  const floor = firstReleaseForMonth(salesMonth);
  return own > floor ? own : floor;
};

// --- Rule 3: when the money was all in ------------------------------------

/**
 * The Manila day a confirmed sale became fully paid, or null if it is not. EWT
 * counts as collected (the client withheld it and remits it to BIR), exactly as
 * `collectedTotal` has always treated it — the deal value is settled either way.
 *
 * The date is the LAST payment that took the balance to zero, not the first.
 */
export function fullyPaidOn(sale: SaleRecord | null, gross: number): string | null {
  if (!sale || gross <= 0) return null;
  if (collectedTotal(sale) < gross - PESO_EPS) return null;
  const dates = (sale.payments ?? []).map((p) => p.date).filter(Boolean).sort();
  const last = dates[dates.length - 1];
  return last ? manilaYMD(last) : null;
}

// Rules 7 & 8 live in `commission-holds.ts` — pure, so the browser can name a
// hold without importing the database.
export { commissionHolds, commissionReadyYMD, orderNeeds2303 } from "@/lib/commission-holds";

// --- The view -------------------------------------------------------------

export type CommissionDealKind = "order" | "counter";

/** How rule 2 dated this deal — shown so the month is never a mystery. */
export type CommissionBasis = "po" | "payment" | "counter";

/**
 * Who is being paid on this row. "base" is the rep who closed the sale (1.5%);
 * "override" is the Sales Head's 0.25% on the same sale. Both can exist for one
 * order — hence `(quotationId, kind)` on the `Commission` payout table.
 */
export type CommissionPayeeKind = "base" | "override";

export interface CommissionDeal {
  kind: CommissionDealKind;
  /** base = the rep's 1.5%; override = the Sales Head's 0.25% on someone else's sale. */
  payeeKind: CommissionPayeeKind;
  refId: string;
  refLabel: string;
  href: string;
  company: string;
  /** Who earns this row. On an override row this is the Sales Head, not the rep. */
  salespersonId: string;
  salespersonName: string;
  /** On an override row, the rep whose sale it is. Null on a base row. */
  sourceSalespersonName: string | null;
  /** Rule 2 — Manila YYYY-MM of the recognition date. */
  salesMonth: string;
  recognisedYMD: string;
  basis: CommissionBasis;
  /** VAT-inclusive deal value — what rule 1's quota counts. */
  gross: number;
  /** Rule 6's base: gross less VAT (= gross when the deal charged no output VAT). */
  net: number;
  /**
   * An order's base under today's rule and under the pre-2026-10-15 one. `net`
   * is `legacy` once the row is PAID (what it was paid on), `current` otherwise.
   */
  nets?: { current: number; legacy: number };
  /** Whether VAT was actually deducted — false for a VAT-exclusive / zero-rated deal. */
  vatDeducted: boolean;
  collected: number;
  /** Rule 3. */
  fullyPaid: boolean;
  fullyPaidYMD: string | null;
  /** The rate this row pays — 1.5% on a base row, 0.25% on an override. */
  ratePct: number;
  /** Rate × net. Earned only when the month qualifies AND the client has fully paid. */
  amount: number;
  /** Rule 4 — null until fully paid. */
  payoutYMD: string | null;
  /** Rule 5 — the month cleared the quota and the client has fully paid. */
  approved: boolean;
  /**
   * Rule 7 — the order's documents are filed (stage "closed"). `null` = the rule
   * doesn't apply (a counter sale).
   */
  filed: boolean | null;
  /** Manila day of "File Documents-Close Order", when it was stamped. */
  filedYMD: string | null;
  /**
   * Rule 8 — the client's BIR 2303 is uploaded. `null` = not required (a counter
   * sale, or a VAT Exclusive ÷1.12 order).
   */
  has2303: boolean | null;
  /** Manila day the client's 2303 was first uploaded. */
  bir2303YMD: string | null;
  /** Already paid out (from the Commission table). */
  paid: boolean;
  paidAt: string | null;
  paidByName: string | null;
  /**
   * The PAYEE's own acknowledgement that the money reached them — written only
   * by the person the row pays. See `lib/commission-receipt`.
   */
  receivedAt: string | null;
  receivedByName: string | null;
  /** The deposit slip(s) behind the payout — see `lib/commission-proof`. */
  paymentProof: CommissionProofDoc[];
  commissionId: string | null;
}

export interface CommissionMonth {
  salespersonId: string;
  salespersonName: string;
  /**
   * "own" is the person's own sales and their 1.5%. "override" is the Sales
   * Head's 0.25% on other reps' sales — a separate card, because rule 1's quota
   * is about a person's OWN selling and an override row is not their sale.
   */
  kind: CommissionPayeeKind;
  /** YYYY-MM. */
  salesMonth: string;
  /** Rule 1 — every confirmed sale recognised in this month, gross. Always 0 on an override card. */
  monthGross: number;
  /** Rule 1 — monthGross > ₱1,000,000. Meaningless (false) on an override card. */
  qualifies: boolean;
  /** How far short of the quota (0 once it qualifies). */
  shortfall: number;
  deals: CommissionDeal[];
  /** 1.5% of net across the deals that are approved (rule 5) — earned, paid or not. */
  earned: number;
  paid: number;
  unpaid: number;
  /** Approved but not yet paid, and the earliest payout date among them. */
  nextPayoutYMD: string | null;
}

export interface CommissionsView {
  months: CommissionMonth[];
  totals: { earned: number; paid: number; unpaid: number; dealCount: number; approvedCount: number };
  currency: string;
}

/** Today in Manila (YYYY-MM-DD). AeroVent runs on fixed UTC+8, no DST. */
export function commissionToday(): string {
  const d = new Date(Date.now() + 8 * 3600 * 1000);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;
}

/**
 * A deal that has cleared every rule **and whose release day has arrived**.
 *
 * The owner: *"August sales commission should be released on September,
 * September sales should be released on October."*
 *
 * That is rule 4, and `releaseDateFor` has always computed it correctly — a
 * September sale floors to 15 October. What this function did was ignore it:
 * `approved && !paid` put every unpaid commission into "Ready for payout" the
 * moment it was earned, so on 11 September Desiree's voucher totalled August's
 * commissions AND September's, and the page said *"from Sep 15"* over a list
 * containing rows it had itself dated *"Release Oct 15"*.
 *
 * `todayYMD` is REQUIRED rather than defaulted. A default would let a caller
 * forget to pass it and go on paying early with nothing to notice — the exact
 * failure being fixed. Both are Manila days, and YYYY-MM-DD compares as text.
 */
export const isPayable = (d: CommissionDeal, todayYMD: string): boolean =>
  d.approved && !d.paid && !!d.payoutYMD && d.payoutYMD <= todayYMD;

/**
 * Earned and unpaid, but not yet due — what *will* be released, later.
 *
 * Kept apart from `isPayable` so a screen can show both without implying the
 * second is spendable now. Together the two partition every approved, unpaid
 * deal.
 */
export const isPending = (d: CommissionDeal, todayYMD: string): boolean =>
  d.approved && !d.paid && (!d.payoutYMD || d.payoutYMD > todayYMD);

/** Shift a Manila YYYY-MM-DD by whole days. Pure; month and year roll over. */
export function shiftYMD(ymd: string, days: number): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd);
  if (!m) return ymd;
  const t = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) + days * 86_400_000;
  const d = new Date(t);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;
}

/**
 * How far ahead of its release day a commission may be **recorded as paid**.
 *
 * The owner, asked whether "Mark paid" should wait for the release date like the
 * voucher does: *"Enable Mark Paid at least 5 days before the release date."*
 * Accounting needs a working window to cut and sign the cheque — payment lands
 * on the day, it does not begin on it — but five days is a window, not the open
 * season that let August and September be paid together in #517.
 */
export const MARK_PAID_LEAD_DAYS = 5;

/** The first Manila day "Mark paid" opens for this deal, or null if it has no release date. */
export const markPaidOpensYMD = (payoutYMD: string | null): string | null =>
  payoutYMD ? shiftYMD(payoutYMD, -MARK_PAID_LEAD_DAYS) : null;

/**
 * May this commission be recorded as paid today?
 *
 * Deliberately WIDER than `isPayable` (which is the release day itself) and
 * NARROWER than `isVoucherable` (which is the moment it is earned). The three
 * are the owner's three separate moments: prepare the voucher when it is
 * approved, hand over the money in the five days around its release, and count
 * it as released on the day.
 */
export const canMarkPaid = (d: CommissionDeal, todayYMD: string): boolean => {
  if (!d.approved || d.paid) return false;
  const opens = markPaidOpensYMD(d.payoutYMD);
  return !opens || todayYMD >= opens;
};

/**
 * May this commission go on a cash voucher?
 *
 * The owner, choosing between tying the tick boxes to the release date and
 * opening them on approval: *"Ticks open as soon as a commission is approved —
 * proceed with this."* So a voucher can be **prepared** for money that is not
 * due yet, which is a document, not a payment; `canMarkPaid` is what governs the
 * payment, and it still waits.
 *
 * This is the voucher's whole universe, so widening it here widens what a ticked
 * selection can reach — which is the point. Without it the ticks would offer
 * rows the voucher then silently dropped, and a tick that does nothing is worse
 * than a tick that is not there.
 */
export const isVoucherable = (d: CommissionDeal): boolean => d.approved && !d.paid;

/**
 * A commission row's stable identity: the sale AND who is being paid on it, since
 * one order can owe both the rep (base) and the Sales Head (override). Used as the
 * page anchor, and as what a printed cash voucher records itself as covering.
 */
export const dealKey = (d: Pick<CommissionDeal, "kind" | "refId" | "payeeKind">): string =>
  `${d.kind}-${d.refId}-${d.payeeKind}`;

/**
 * Which commissions a cash voucher covers: everything currently payable,
 * narrowed by the tick boxes if any were ticked.
 *
 * **This can only ever REMOVE.** `keys` arrives from a browser, so it is treated
 * as a filter over what the server has already computed as payable — never as a
 * list of lines. A key naming a commission that is unapproved, already paid, not
 * yet released, or owed to somebody else matches nothing, and no key can carry
 * an amount. Selecting nothing means the whole payable set, which is what the
 * voucher did before tick boxes existed.
 *
 * The guarantee is worth stating as code because the alternative — reading the
 * keys and building lines from them — is the obvious implementation, and it
 * would let anyone who can edit a URL pay themselves an arbitrary sum.
 */
export function voucherDeals(payable: CommissionDeal[], keys?: string | null): CommissionDeal[] {
  const wanted = new Set(
    (keys ?? "")
      .split(",")
      .map((k) => k.trim())
      .filter(Boolean),
  );
  if (wanted.size === 0) return payable;
  return payable.filter((d) => wanted.has(dealKey(d)));
}

/**
 * Group the deals salesperson × month and apply the rules: rule 1 to the group,
 * rules 3–6 to each deal inside it. Mutates the deals it is given (they are
 * built for this) and returns the months, newest first.
 *
 * Split out of `buildCommissions` so the entitlement rules — the part that
 * decides who gets paid — are testable without a database.
 */
export function groupByPersonMonth(deals: CommissionDeal[]): CommissionMonth[] {
  const groups = new Map<string, CommissionMonth>();
  for (const d of deals) {
    d.fullyPaid = d.fullyPaidYMD != null;
    // An override card is keyed separately from the person's own selling: rule
    // 1's quota is about what THEY sold, and someone else's order is not that.
    const key = `${d.salespersonId}::${d.salesMonth}::${d.payeeKind}`;
    let g = groups.get(key);
    if (!g) {
      g = {
        salespersonId: d.salespersonId, salespersonName: d.salespersonName, kind: d.payeeKind,
        salesMonth: d.salesMonth,
        monthGross: 0, qualifies: false, shortfall: 0, deals: [],
        earned: 0, paid: 0, unpaid: 0, nextPayoutYMD: null,
      };
      groups.set(key, g);
    }
    g.deals.push(d);
    // Only the person's OWN sales count toward their quota.
    if (d.payeeKind === "base") g.monthGross = round2(g.monthGross + d.gross);
  }

  for (const g of groups.values()) {
    // Rule 1 — strictly MORE than ₱1M, on the month's GROSS. A month that misses
    // the quota earns nothing at all, however much of it the clients have paid.
    // An override card has no quota of its own: each of its rows was created
    // only because the SOURCE rep's month already qualified.
    g.qualifies = g.kind === "base" ? g.monthGross > MONTHLY_QUOTA_GROSS : false;
    g.shortfall = g.kind === "base" && !g.qualifies ? round2(MONTHLY_QUOTA_GROSS - g.monthGross) : 0;
    for (const d of g.deals) {
      if (d.payeeKind === "base") {
        // Rule 5 — no one approves this; clearing rules 1–3 IS the approval.
        d.approved = g.qualifies && d.fullyPaid;
        d.amount = d.approved ? commissionOn(d.net) : 0;
      }
      // Override rows arrive already approved and priced (see `withOverrides`).
      // Rules 7–8 hold anything not yet PAID — base or override alike. A paid
      // commission is history: the owner's ruling was to hold every unpaid one,
      // and to leave what was already paid exactly as it is.
      const held = !d.paid && commissionHolds(d).length > 0;
      if (held) {
        d.approved = false;
        d.amount = 0;
      }
      // Rule 4 — a release date exists as soon as every condition is met (full
      // payment, and — rules 7–8 — filing and the 2303), even while the month is
      // short of quota, so Sales can see what it would be. It is never inside the
      // sales month itself: the month's ₱1M target isn't a fact until the month
      // ends, so the floor is the 15th of the month after. A paid row keeps the
      // date it was paid against.
      const ready = commissionReadyYMD(d) ?? (d.paid ? d.fullyPaidYMD : null);
      d.payoutYMD = ready ? releaseDateFor(ready, g.salesMonth) : null;
    }
    g.deals.sort((a, b) => a.recognisedYMD.localeCompare(b.recognisedYMD) || a.refLabel.localeCompare(b.refLabel));
    g.earned = round2(g.deals.reduce((a, d) => a + d.amount, 0));
    g.paid = round2(g.deals.filter((d) => d.paid).reduce((a, d) => a + d.amount, 0));
    g.unpaid = round2(g.earned - g.paid);
    // Approved and unpaid, WITHOUT the release-date gate — deliberately not
    // `isPayable`. This field answers "when is the next release", so a month
    // whose money is not due until 15 October must still report that date; gating
    // it on today would blank the field exactly when it has something to say.
    const due = g.deals.filter((d) => d.approved && !d.paid).map((d) => d.payoutYMD!).filter(Boolean).sort();
    g.nextPayoutYMD = due[0] ?? null;
  }

  return [...groups.values()].sort(
    (a, b) =>
      b.salesMonth.localeCompare(a.salesMonth) ||
      a.salespersonName.localeCompare(b.salespersonName) ||
      a.kind.localeCompare(b.kind),
  );
}

/**
 * Add the Sales Head's 0.25% override rows to a set of BASE deals, and return
 * every deal (base + override) for grouping.
 *
 * One override row per approved base deal, so the override releases exactly when
 * the rep's own commission does — as each client settles, on that deal's own
 * release date. A row is created only for a deal that is already approved, which
 * is what enforces both halves of the owner's rule: the source month cleared
 * ₱1,000,000, and the client has paid in full.
 *
 * The head's OWN sales are skipped: they earn 1.5% on those like anyone else,
 * with no override stacked on top.
 *
 * @param heads   userId → display name for everyone holding the Sales Head role.
 * @param sources userIds whose sales the override is earned on (allow-list).
 */
export function withOverrides(
  baseDeals: CommissionDeal[],
  heads: Map<string, string>,
  sources: Set<string>,
): CommissionDeal[] {
  if (heads.size === 0 || sources.size === 0) return baseDeals;
  const months = groupByPersonMonth(baseDeals); // prices + approves the base rows first
  const out = [...baseDeals];
  for (const [headId, headName] of heads) {
    for (const g of months) {
      // The condition is on the SOURCE rep's month only. Owner: *"If incase JayR
      // Basal was not able to meet the 1 million pesos target, Basal will still
      // get the 0.25% cut from every sales role who meet the target."* Nothing
      // here reads the head's own month, which is what makes that true.
      // `sources` is the allow-list — a rep nobody ticked earns the head nothing,
      // however well their month went.
      if (g.kind !== "base" || !g.qualifies || g.salespersonId === headId) continue;
      if (!sources.has(g.salespersonId)) continue;
      for (const d of g.deals) {
        if (!d.approved) continue;
        out.push({
          ...d,
          payeeKind: "override",
          salespersonId: headId,
          salespersonName: headName,
          sourceSalespersonName: d.salespersonName,
          ratePct: OVERRIDE_RATE_PCT,
          // Today's base — the rep's row may show the paid (older) one, but this
          // row's own paid state is only known once its record is attached.
          net: d.nets?.current ?? d.net,
          amount: overrideOn(d.nets?.current ?? d.net),
          // The payout record is this row's own — never the rep's.
          paid: false, paidAt: null, paidByName: null, receivedAt: null, receivedByName: null, paymentProof: [], commissionId: null,
        });
      }
    }
  }
  return out;
}

// --- The build ------------------------------------------------------------

type BuildOptions = {
  /** Only this person's earnings (Sales viewing their own). */
  salespersonId?: string;
};

/**
 * Who holds the Sales Head seat, and whose sales their override is earned on.
 * Read together so one registry lookup answers both.
 *
 * `sources` is an allow-list: empty means the Sales Head earns no override at
 * all. That is the safe direction — a salesperson nobody has ticked costs
 * nothing, whereas defaulting to "everyone" would quietly pay an override on a
 * rep the owner had excluded.
 */
async function overrideRoles(): Promise<{ heads: Map<string, string>; sources: Set<string> }> {
  try {
    const assignments = await getWorkflowRoles();
    const headIds = usersWithWorkflowRole(assignments, "sales_head");
    const sources = new Set(usersWithWorkflowRole(assignments, "override_source"));
    if (headIds.length === 0) return { heads: new Map(), sources };
    const users = await prisma.user.findMany({ where: { id: { in: headIds } }, select: { id: true, name: true } });
    return { heads: new Map(users.map((u) => [u.id, u.name] as const)), sources };
  } catch {
    return { heads: new Map(), sources: new Set() }; // no registry yet — no override, everything else works
  }
}

// Deliberately NOT gated by the alert go-live floor. That gate exists to silence
// a pre-launch backlog of *alerts*; a commission is money someone earned, and
// hiding it because the deal predates the launch date would quietly under-pay
// them. The WON report and the P&L read the whole history for the same reason.

/**
 * Build the commissions view: every confirmed sale, grouped salesperson × month,
 * with rules 1–6 applied. Reads only.
 */
export async function buildCommissions(opts: BuildOptions = {}): Promise<CommissionsView> {
  // Keyed on the id, never on `opts`. `cache()` compares arguments by identity,
  // so four callers passing four separate `{}` literals would miss the cache
  // every time — which is precisely the case being fixed here.
  return buildCommissionsFor(opts.salespersonId);
}

/**
 * The same build with the per-request memo deliberately bypassed — **for server
 * actions that write.**
 *
 * A server action and the re-render it triggers with `revalidatePath` are ONE
 * request, so they share one `cache()` scope. An action that read the view,
 * marked a commission paid, and then re-rendered `/commissions` would be handed
 * its own pre-write answer, and the row would still say unpaid until the person
 * refreshed by hand — the button would look broken.
 *
 * So the write paths never populate the memo. The render that follows them finds
 * it empty and reads fresh, which is exactly today's behaviour; only the render
 * path, where nothing has changed mid-request, gets the saving.
 */
export async function buildCommissionsFresh(opts: BuildOptions = {}): Promise<CommissionsView> {
  return buildCommissionsUncached(opts.salespersonId);
}

/**
 * The build itself, memoised for the length of one request by the wrapper above.
 *
 * One render of My Dashboard reached this four times — the approvals feed, the
 * payout tile, the finance-monitor cards and the page itself — and each call read
 * every quotation in the database, `classification` and all. Four identical
 * whole-table scans to draw one page, measured in the Postgres log.
 */
async function buildCommissionsUncached(salespersonId?: string): Promise<CommissionsView> {
  const opts: BuildOptions = { salespersonId };
  const { heads, sources } = await overrideRoles();
  // Narrowing the query to one rep is what keeps a salesperson from ever having
  // another's deals in their response. It CANNOT be done for a Sales Head: their
  // 0.25% is computed from other people's qualifying months, so they need those
  // deals loaded — which is the point of the role, not a leak. Everyone else
  // still gets the narrow query.
  const scopeToRep = opts.salespersonId && !heads.has(opts.salespersonId) ? opts.salespersonId : undefined;
  // Transferred client accounts (lib/commission-payee): an order fully paid after
  // the transfer pays the new holder, so a rep's narrow read must also take the
  // orders of clients transferred to them.
  const transfers = await transferredAccountHistories();
  const transferredToRep = scopeToRep
    ? [...transfers].filter(([, h]) => h.slice(1).some((a) => a.userId === scopeToRep)).map(([cid]) => cid)
    : [];
  const [quotations, slim, counterSales, paidRows, on2303] = await Promise.all([
    prisma.quotation.findMany({
      // Rule 1 needs the salesperson's WHOLE month, so this can be narrowed to
      // one salesperson but never to one order.
      //
      // The `sale.po` clause is a NECESSARY CONDITION for the `isSaleConfirmed`
      // gate in the loop below, not a second opinion on it: that gate returns
      // false immediately unless the sale carries a PO, so a row without one can
      // never reach `deals`. Asking Postgres for it cannot drop a commission
      // anyone has earned — and the real gate still runs on everything returned.
      where: {
        classification: { path: ["sale", "po"], not: Prisma.DbNull },
        ...(scopeToRep
          ? transferredToRep.length
            ? { OR: [{ preparedById: scopeToRep }, { inquiry: { customerId: { in: transferredToRep } } }] }
            : { preparedById: scopeToRep }
          : {}),
      },
      //
      // `classification` is fetched separately, by `slimClassificationByOrder`,
      // with the revision snapshots this loop never opens subtracted in Postgres.
      // It is NOT scoped to one rep — it is keyed by id and looked up, so a rep's
      // response still contains only the deals built from the rows above, which
      // are scoped. Extra map entries are never read, and holding one unscoped
      // copy is what lets My Dashboard draw the commissions tile, the finance
      // cards and the tasks feed from a single read of the column.
      select: {
        id: true,
        quoteNumber: true,
        total: true,
        discountPct: true,
        vatMode: true,
        currency: true,
        preparedById: true,
        preparedBy: { select: { name: true } },
        inquiry: { select: { customer: { select: { id: true, company: true } } } },
      },
    }),
    slimClassificationByOrder(),
    prisma.counterSale
      .findMany({
        where: { status: "COMPLETED" },
        select: {
          id: true, saleNumber: true, total: true, subtotal: true, amountPaid: true,
          paymentCleared: true, clearedAt: true, completedAt: true, createdAt: true,
          salespersonId: true, salespersonName: true, soldById: true, soldByName: true,
          customer: { select: { company: true } },
        },
      })
      .catch(() => [] as never[]),
    // The payout record. Missing table (pre-migration) must not blank the page.
    prisma.commission
      .findMany({ select: { id: true, quotationId: true, counterSaleId: true, kind: true, salespersonId: true, paid: true, paidAt: true, paidByName: true, receivedAt: true, receivedByName: true, paymentProof: true } })
      .catch(() => [] as { id: string; quotationId: string | null; counterSaleId: string | null; kind: string; salespersonId: string; paid: boolean; paidAt: Date | null; paidByName: string | null; receivedAt: Date | null; receivedByName: string | null; paymentProof: unknown }[]),
    // Rule 8 — which clients have a 2303 on file, and since when. Picked out of
    // the account registry by Postgres, so the 296 KB blob never leaves it.
    bir2303OnFile(),
  ]);

  // Keyed by (sale, payee kind): one order can carry both the rep's 1.5% payout
  // and the Sales Head's 0.25% one.
  const payout = new Map(
    paidRows.map((c) => [`${c.quotationId ? `q:${c.quotationId}` : `c:${c.counterSaleId}`}:${c.kind}`, c] as const),
  );
  const currency = quotations.find((q) => q.currency)?.currency ?? "PHP";
  const deals: CommissionDeal[] = [];

  for (const row of quotations) {
    const q = withSlimClassification(row, slim);
    const sale = saleFromClassification(q.classification);
    if (!sale || !isSaleConfirmed(sale)) continue;
    // Rule 2 — the PO date on terms, the first payment otherwise.
    const recognised = saleRecognitionDate(sale);
    if (!recognised) continue;
    const recognisedYMD = manilaYMD(recognised);
    if (recognisedYMD < SALES_START_YMD) continue; // hidden, not deleted

    const gross = round2(payableTotal(q));
    const record = payout.get(`q:${q.id}:base`);
    const nets = { current: netOfVat(q, gross), legacy: legacyNetOfVat(q, gross) };
    const net = record?.paid ? nets.legacy : nets.current;
    // Rule 7 — "File Documents-Close Order" is what closes the order, on both the
    // single and the multiple-batch path; its stamp dates it.
    const wf = readOrderWorkflow(q.classification);
    const filed = wf.stage === "closed";
    const filedAt = wf.approvals.documents_filed?.at;
    // Rule 8 — only the VAT presentations the owner named need the 2303.
    const customerId = q.inquiry?.customer?.id ?? null;
    const needs = orderNeeds2303(q.vatMode);
    const fullyPaidYMD = fullyPaidOn(sale, gross);
    // The preparer — or, on a client transferred since, whoever held the account
    // when it was fully paid (lib/commission-payee).
    const payee = commissionPayee({ id: q.preparedById, name: q.preparedBy?.name ?? "—" }, customerId ? transfers.get(customerId) : undefined, fullyPaidYMD);
    if (scopeToRep && payee.id !== scopeToRep) continue;
    deals.push({
      kind: "order",
      payeeKind: "base",
      sourceSalespersonName: null,
      ratePct: COMMISSION_RATE_PCT,
      refId: q.id,
      refLabel: q.quoteNumber,
      href: `/orders/${q.id}`,
      company: q.inquiry?.customer?.company ?? "—",
      salespersonId: payee.id,
      salespersonName: payee.name,
      salesMonth: recognisedYMD.slice(0, 7),
      recognisedYMD,
      basis: sale.arrangement === "terms" ? "po" : "payment",
      gross,
      net,
      nets,
      vatDeducted: net < gross - PESO_EPS,
      collected: round2(collectedTotal(sale)),
      fullyPaid: false, // filled below (needs fullyPaidOn)
      fullyPaidYMD,
      amount: 0,
      payoutYMD: null,
      approved: false,
      filed,
      filedYMD: filed && filedAt ? manilaYMD(filedAt) : null,
      has2303: needs ? !!customerId && on2303.has(customerId) : null,
      bir2303YMD: needs && customerId ? on2303.get(customerId) ?? null : null,
      paid: record?.paid ?? false,
      paidAt: record?.paidAt ? record.paidAt.toISOString() : null,
      paidByName: record?.paidByName ?? null,
      receivedAt: record?.receivedAt ? record.receivedAt.toISOString() : null,
      receivedByName: record?.receivedByName ?? null,
      paymentProof: coerceProofDocs(record?.paymentProof),
      commissionId: record?.id ?? null,
    });
  }

  for (const cs of counterSales) {
    // A walk-in is credited to the named salesperson, else whoever recorded it.
    const salespersonId = cs.salespersonId ?? cs.soldById;
    if (scopeToRep && salespersonId !== scopeToRep) continue;
    const dated = cs.completedAt ?? cs.createdAt;
    const recognisedYMD = manilaYMD(dated.toISOString());
    if (recognisedYMD < SALES_START_YMD) continue; // hidden, not deleted
    const gross = round2(Number(cs.total));
    // A counter sale carries its own net (`subtotal`), which `counterTotals`
    // already computes by the same rule: total ÷ 1.12 when VAT-inclusive, and
    // total unchanged when VAT-exclusive or zero-rated.
    const net = round2(Number(cs.subtotal) || gross);
    // Rule 3 for a walk-in: the money has cleared (cash clears on the spot; a
    // post-dated cheque does not until Accounting says so).
    const cleared = cs.paymentCleared && Number(cs.amountPaid) >= gross - PESO_EPS;
    const record = payout.get(`c:${cs.id}:base`);
    deals.push({
      kind: "counter",
      payeeKind: "base",
      sourceSalespersonName: null,
      ratePct: COMMISSION_RATE_PCT,
      refId: cs.id,
      refLabel: cs.saleNumber ?? "Counter sale",
      href: `/counter-sales/${cs.id}`,
      company: cs.customer?.company ?? "—",
      salespersonId,
      salespersonName: cs.salespersonName || cs.soldByName || "—",
      salesMonth: recognisedYMD.slice(0, 7),
      recognisedYMD,
      basis: "counter",
      gross,
      net,
      vatDeducted: net < gross - PESO_EPS,
      collected: round2(Number(cs.amountPaid)),
      fullyPaid: false,
      fullyPaidYMD: cleared ? manilaYMD((cs.clearedAt ?? dated).toISOString()) : null,
      amount: 0,
      payoutYMD: null,
      approved: false,
      // Rules 7–8 don't apply to a walk-in: no filing step, no 2303 required.
      filed: null,
      filedYMD: null,
      has2303: null,
      bir2303YMD: null,
      paid: record?.paid ?? false,
      paidAt: record?.paidAt ? record.paidAt.toISOString() : null,
      paidByName: record?.paidByName ?? null,
      receivedAt: record?.receivedAt ? record.receivedAt.toISOString() : null,
      receivedByName: record?.receivedByName ?? null,
      paymentProof: coerceProofDocs(record?.paymentProof),
      commissionId: record?.id ?? null,
    });
  }

  // Add the Sales Head's 0.25% rows, then group everything. Overrides come from
  // OTHER reps' qualifying months, so they can only be computed once every base
  // deal is present — which is why a Sales Head's view is never query-narrowed.
  const withOverride = withOverrides(deals, heads, sources);
  // Attach each override's own payout record (kind "override" — a different row
  // from the rep's on the same sale).
  for (const d of withOverride) {
    if (d.payeeKind !== "override") continue;
    const rec = payout.get(`${d.kind === "order" ? "q" : "c"}:${d.refId}:override`);
    // The record must belong to THIS payee. An override row names the Sales Head
    // it was paid to, and the seat can change hands — without this check a new
    // head inherits the previous head's "paid" marks and is shown ₱0.00 for money
    // they are genuinely owed. (Caught in the harness by swapping the head.)
    const mine = rec && rec.salespersonId === d.salespersonId ? rec : undefined;
    d.paid = mine?.paid ?? false;
    d.paidAt = mine?.paidAt ? mine.paidAt.toISOString() : null;
    d.paidByName = mine?.paidByName ?? null;
    d.receivedAt = mine?.receivedAt ? mine.receivedAt.toISOString() : null;
    d.receivedByName = mine?.receivedByName ?? null;
    d.paymentProof = coerceProofDocs(mine?.paymentProof);
    d.commissionId = mine?.id ?? null;
    // A paid override keeps the base it was paid on.
    if (d.paid && d.nets) {
      d.net = d.nets.legacy;
      d.amount = overrideOn(d.net);
    }
  }

  let months = groupByPersonMonth(withOverride);
  // A rep asked for their own page gets exactly their own cards. A Sales Head
  // had to have everyone's deals loaded to price their override — this is where
  // the rest drops out again, so what leaves the function is only theirs.
  if (opts.salespersonId) months = months.filter((m) => m.salespersonId === opts.salespersonId);
  const shown = months.flatMap((m) => m.deals);

  return {
    months,
    totals: {
      earned: round2(months.reduce((a, g) => a + g.earned, 0)),
      paid: round2(months.reduce((a, g) => a + g.paid, 0)),
      unpaid: round2(months.reduce((a, g) => a + g.unpaid, 0)),
      dealCount: shown.length,
      approvedCount: shown.filter((d) => d.approved).length,
    },
    currency,
  };
}

const buildCommissionsFor = cache(buildCommissionsUncached);

/** Every deal across the view, flattened — for totals and lookups. */
export const allDeals = (view: CommissionsView): CommissionDeal[] => view.months.flatMap((m) => m.deals);
