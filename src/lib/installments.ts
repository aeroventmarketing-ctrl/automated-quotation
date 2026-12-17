/**
 * Supplier installment plans — paying a purchase by monthly amortization.
 *
 * The owner, 2026-12-15: *"I pay monthly amortization or monthly installment to
 * supplier for the products I purchase. I issue PDC or pay cash monthly. I would
 * like to monitor those payment including those in Check Monitoring."* Then:
 *  - a plan may stand alone (a machine or vehicle bought outside the purchasing
 *    flow) or point at a PO;
 *  - the Payment Approver and the admin set plans up and record payments;
 *  - the PDCs are handed over at once, 3 to 60 of them — so cheque numbers go in
 *    as a run;
 *  - a month may carry an extra charge (interest, a late fee) "in case needed";
 *  - a cash month is paid through a Cash Request (voucher and approval).
 *
 * Pure: the schedule, each month's state and the plan's totals. Stored per plan
 * in AppSetting `installment-plan:<id>` (lib/installments-data) — no migration.
 */

export const INSTALLMENT_KEY_PREFIX = "installment-plan:";
export const installmentKey = (id: string) => `${INSTALLMENT_KEY_PREFIX}${id}`;
export const MIN_MONTHS = 1;
export const MAX_MONTHS = 60;
export const NOTICE_DAYS = 3; // "due soon" — the same window as the check register

export type PayMode = "pdc" | "cash";

export interface Stamp { byName: string; at: string }

export interface InstallmentMonth {
  n: number; // 1-based
  dueYMD: string; // the cheque's date / the cash due date — moved by a reschedule
  amount: number; // the scheduled instalment
  extra: number; // interest / late fee on top (0 when none)
  extraNote: string;
  mode: PayMode;
  // PDC
  bank: string;
  checkNo: string;
  cleared: (Stamp & { on: string }) | null;
  moves: { from: string; to: string; reason: string; byName: string; at: string }[];
  // Cash — paid through a Cash Request
  cashRequestId: string | null;
  cashRequestNumber: string | null;
  // A photo of the cheque, as the POs' cheques have (`/api/installment-uploads`).
  photo: { path: string; name: string; uploadedAt: string; byName: string } | null;
  /**
   * A cash month recorded paid by hand — the owner's *"add the option to mark past
   * cash months paid"*, for months paid before the plan was entered (so no Cash
   * Request exists for them). Counts as paid like a released Cash Request.
   */
  paidManually: (Stamp & { on: string; note: string }) | null;
}

export interface InstallmentPlan {
  id: string;
  supplier: string;
  description: string;
  po: { prId: string; poNumber: string } | null;
  total: number; // the price being paid off (before any extra charges)
  downPayment: number;
  downPaymentYMD: string | null;
  months: InstallmentMonth[];
  createdBy: Stamp;
  cancelled: (Stamp & { reason: string }) | null;
  history: { at: string; byName: string; text: string }[];
  /**
   * The budget line its payments count on (lib/budget): "loans" — against the
   * loans & installments ceiling (the default, bank loans too) — or "materials"
   * when the purchase is better read as a materials buy.
   */
  budgetLine: "loans" | "materials";
}

const YMD = /^\d{4}-\d{2}-\d{2}$/;
export const isYmd = (d: string): boolean => {
  if (!YMD.test(d)) return false;
  const t = new Date(`${d}T00:00:00Z`);
  return !Number.isNaN(t.getTime()) && t.toISOString().slice(0, 10) === d;
};
export const round2 = (n: number) => Math.round(n * 100) / 100;
const str = (v: unknown) => (typeof v === "string" ? v : "");
const numv = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : Number(v) || 0);

/** `ymd` moved by `k` months, keeping the day — clamped to the month's last day (Jan 31 → Feb 28). */
export function addMonthsYMD(ymd: string, k: number): string {
  const [y, m, d] = ymd.split("-").map(Number);
  const first = new Date(Date.UTC(y, m - 1 + k, 1));
  const last = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  first.setUTCDate(Math.min(d, last));
  return first.toISOString().slice(0, 10);
}

/** The next cheque number in a run, keeping its leading zeros ("0000486718" → "0000486719"). */
export function nextCheckNo(no: string, k = 1): string {
  const m = no.match(/^(.*?)(\d+)$/);
  if (!m) return no;
  const [, prefix, digits] = m;
  const next = (BigInt(digits) + BigInt(k)).toString();
  return prefix + next.padStart(digits.length, "0");
}

/**
 * The monthly schedule: (total − down payment) split over `months`, the last
 * month absorbing the centavo rounding so the schedule adds up exactly.
 */
export function buildSchedule(input: {
  total: number;
  downPayment: number;
  months: number;
  firstDueYMD: string;
  mode: PayMode;
  bank?: string;
  firstCheckNo?: string;
}): InstallmentMonth[] | string {
  const { total, downPayment, months, firstDueYMD, mode } = input;
  if (!(total > 0)) return "Enter the total being paid off.";
  if (downPayment < 0 || downPayment >= total) return "The down payment must be less than the total.";
  if (!Number.isInteger(months) || months < MIN_MONTHS || months > MAX_MONTHS) return `Number of months: ${MIN_MONTHS} to ${MAX_MONTHS}.`;
  if (!isYmd(firstDueYMD)) return "Pick the first due date.";
  const financed = round2(total - downPayment);
  const each = Math.floor((financed / months) * 100) / 100;
  const first = (input.firstCheckNo ?? "").trim();
  return Array.from({ length: months }, (_, i) => ({
    n: i + 1,
    dueYMD: addMonthsYMD(firstDueYMD, i),
    amount: i === months - 1 ? round2(financed - each * (months - 1)) : each,
    extra: 0,
    extraNote: "",
    mode,
    bank: mode === "pdc" ? (input.bank ?? "").trim() : "",
    checkNo: mode === "pdc" && first ? nextCheckNo(first, i) : "",
    cleared: null,
    moves: [],
    cashRequestId: null,
    cashRequestNumber: null,
    photo: null,
    paidManually: null,
  }));
}

// --- Reading a stored plan -----------------------------------------------------------

function coerceStamp(v: unknown): Stamp | null {
  const o = v as Record<string, unknown> | null;
  return o && typeof o === "object" && str(o.byName) ? { byName: str(o.byName), at: str(o.at) } : null;
}

export function coercePlan(v: unknown): InstallmentPlan | null {
  const o = v as Record<string, unknown> | null;
  if (!o || typeof o !== "object" || !str(o.id)) return null;
  const months: InstallmentMonth[] = Array.isArray(o.months)
    ? (o.months as unknown[])
        .filter((m): m is Record<string, unknown> => !!m && typeof m === "object")
        .map((m, i) => {
          const cl = m.cleared as Record<string, unknown> | null;
          return {
            n: numv(m.n) || i + 1,
            dueYMD: str(m.dueYMD),
            amount: numv(m.amount),
            extra: numv(m.extra),
            extraNote: str(m.extraNote),
            mode: m.mode === "cash" ? "cash" : "pdc",
            bank: str(m.bank),
            checkNo: str(m.checkNo),
            cleared: cl && typeof cl === "object" && str(cl.on) ? { on: str(cl.on), byName: str(cl.byName), at: str(cl.at) } : null,
            moves: Array.isArray(m.moves)
              ? (m.moves as Record<string, unknown>[]).filter((x) => x && typeof x === "object").map((x) => ({ from: str(x.from), to: str(x.to), reason: str(x.reason), byName: str(x.byName), at: str(x.at) }))
              : [],
            cashRequestId: str(m.cashRequestId) || null,
            cashRequestNumber: str(m.cashRequestNumber) || null,
            paidManually: (() => {
              const pm = m.paidManually as Record<string, unknown> | null;
              return pm && typeof pm === "object" && str(pm.on) ? { on: str(pm.on), byName: str(pm.byName), at: str(pm.at), note: str(pm.note) } : null;
            })(),
            photo: (() => {
              const ph = m.photo as Record<string, unknown> | null;
              return ph && typeof ph === "object" && str(ph.path) ? { path: str(ph.path), name: str(ph.name), uploadedAt: str(ph.uploadedAt), byName: str(ph.byName) } : null;
            })(),
          } satisfies InstallmentMonth;
        })
    : [];
  const po = o.po as Record<string, unknown> | null;
  const cancelled = o.cancelled as Record<string, unknown> | null;
  return {
    id: str(o.id),
    supplier: str(o.supplier),
    description: str(o.description),
    po: po && typeof po === "object" && str(po.prId) ? { prId: str(po.prId), poNumber: str(po.poNumber) } : null,
    total: numv(o.total),
    downPayment: numv(o.downPayment),
    downPaymentYMD: str(o.downPaymentYMD) || null,
    months,
    createdBy: coerceStamp(o.createdBy) ?? { byName: "", at: "" },
    cancelled: cancelled && typeof cancelled === "object" && str(cancelled.byName) ? { byName: str(cancelled.byName), at: str(cancelled.at), reason: str(cancelled.reason) } : null,
    history: Array.isArray(o.history)
      ? (o.history as Record<string, unknown>[]).filter((h) => h && typeof h === "object" && str(h.text)).map((h) => ({ at: str(h.at), byName: str(h.byName), text: str(h.text) }))
      : [],
    budgetLine: o.budgetLine === "materials" ? "materials" : "loans",
  };
}

// --- Each month's state ----------------------------------------------------------------

/** The status of the Cash Request a cash month was sent through, as far as the plan cares. */
export type CashLink = "requested" | "paid" | "dropped";

/** Where a Cash Request's status leaves the month: paid once the cash is released. */
export function cashLinkOf(status: string | null | undefined): CashLink | null {
  if (!status) return null;
  if (status === "REJECTED" || status === "CANCELLED") return "dropped";
  if (["CASH_RELEASED", "DISBURSED", "RECEIVED", "LIQUIDATED", "SETTLED"].includes(status)) return "paid";
  return "requested";
}

export type MonthState =
  | "paid" // cheque cleared, or the cash released
  | "cash_requested" // a Cash Request is on its way
  | "to_issue" // a PDC month with no cheque number yet
  | "overdue"
  | "due" // today
  | "soon" // within NOTICE_DAYS
  | "scheduled";

export const MONTH_STATE_LABEL: Record<MonthState, string> = {
  paid: "Paid",
  cash_requested: "Cash requested",
  to_issue: "Cheque to issue",
  overdue: "Overdue",
  due: "Due today",
  soon: "Due soon",
  scheduled: "Scheduled",
};

export function daysBetween(fromYMD: string, toYMD: string): number {
  return Math.round((Date.parse(`${toYMD}T00:00:00Z`) - Date.parse(`${fromYMD}T00:00:00Z`)) / 86_400_000);
}

/**
 * A month's state today. A cheque is paid when a person records it cleared
 * (only the bank knows); a cash month when its Cash Request has released the
 * cash. A PDC with no number yet is "to issue" until its date arrives, then
 * overdue like any other.
 */
export function monthState(m: InstallmentMonth, todayYMD: string, cash: CashLink | null): MonthState {
  if (m.mode === "pdc" && m.cleared) return "paid";
  if (m.mode === "cash" && (cash === "paid" || m.paidManually)) return "paid";
  if (m.mode === "cash" && cash === "requested") return "cash_requested";
  const days = daysBetween(todayYMD, m.dueYMD);
  if (days < 0) return "overdue";
  if (m.mode === "pdc" && !m.checkNo.trim()) return "to_issue";
  if (days === 0) return "due";
  return days <= NOTICE_DAYS ? "soon" : "scheduled";
}

export const monthDue = (m: InstallmentMonth) => round2(m.amount + m.extra);

export interface PlanSummary {
  scheduled: number; // down payment + every month incl. extras
  paid: number; // down payment + paid months
  balance: number;
  monthsPaid: number;
  next: { n: number; dueYMD: string; amount: number; mode: PayMode } | null;
  overdue: number; // months overdue
  overdueAmount: number;
  dueIn30: number; // amount due in the next 30 days (incl. overdue)
}

export function planSummary(p: InstallmentPlan, todayYMD: string, cashStatus: (id: string) => string | null): PlanSummary {
  let paid = p.downPayment;
  let monthsPaid = 0;
  let overdue = 0;
  let overdueAmount = 0;
  let dueIn30 = 0;
  let next: PlanSummary["next"] = null;
  for (const m of p.months) {
    const st = monthState(m, todayYMD, m.cashRequestId ? cashLinkOf(cashStatus(m.cashRequestId)) : null);
    if (st === "paid") { paid += monthDue(m); monthsPaid++; continue; }
    if (st === "overdue") { overdue++; overdueAmount += monthDue(m); }
    if (daysBetween(todayYMD, m.dueYMD) <= 30) dueIn30 += monthDue(m);
    if (!next) next = { n: m.n, dueYMD: m.dueYMD, amount: monthDue(m), mode: m.mode };
  }
  const scheduled = round2(p.downPayment + p.months.reduce((s, m) => s + monthDue(m), 0));
  return {
    scheduled,
    paid: round2(paid),
    balance: round2(scheduled - paid),
    monthsPaid,
    next: p.cancelled ? null : next,
    overdue: p.cancelled ? 0 : overdue,
    overdueAmount: p.cancelled ? 0 : round2(overdueAmount),
    dueIn30: p.cancelled ? 0 : round2(dueIn30),
  };
}

/** Set up plans and record payments: the Payment Approver and the admin. */
export const canKeepInstallments = (o: { admin: boolean; paymentApprover: boolean }): boolean => o.admin || o.paymentApprover;
/** See them: those two, and Accounting (who handles the Cash Requests and the check register). */
export const canSeeInstallments = (o: { admin: boolean; paymentApprover: boolean; accounting: boolean }): boolean =>
  o.admin || o.paymentApprover || o.accounting;

// --- On the check register -----------------------------------------------------------

/** One installment PDC as Check Monitoring lists it. */
export interface InstallmentChequeRow {
  planId: string;
  supplier: string;
  description: string;
  poNumber: string | null;
  n: number;
  of: number;
  dueYMD: string;
  amount: number;
  bank: string;
  checkNo: string;
  state: MonthState;
  moved: boolean;
  photoPath: string | null;
}

/** Every PDC month of the live plans that isn't cleared yet, earliest first. */
export function installmentChequeRows(plans: InstallmentPlan[], todayYMD: string): InstallmentChequeRow[] {
  return plans
    .filter((p) => !p.cancelled)
    .flatMap((p) =>
      p.months
        .filter((m) => m.mode === "pdc" && !m.cleared)
        .map((m) => ({
          planId: p.id,
          supplier: p.supplier,
          description: p.description,
          poNumber: p.po?.poNumber ?? null,
          n: m.n,
          of: p.months.length,
          dueYMD: m.dueYMD,
          amount: monthDue(m),
          bank: m.bank,
          checkNo: m.checkNo,
          state: monthState(m, todayYMD, null),
          moved: m.moves.length > 0,
          photoPath: m.photo?.path ?? null,
        })),
    )
    .sort((a, b) => a.dueYMD.localeCompare(b.dueYMD) || a.supplier.localeCompare(b.supplier));
}

/**
 * What the installment cheques add to the cash position under the register:
 * **issued** cheques only (a number written on them) — the owner's *"Total
 * Payables is the total amount of checks issued"*. First Priority is the issued
 * ones due today or overdue, as on the register. Months still "to issue" are not
 * written cheques yet, so they count in neither.
 */
export function installmentChequeTotals(rows: InstallmentChequeRow[]): { issued: number; firstPriority: number; issuedCount: number } {
  const issued = rows.filter((r) => r.checkNo.trim());
  return {
    issued: round2(issued.reduce((s, r) => s + r.amount, 0)),
    firstPriority: round2(issued.filter((r) => r.state === "due" || r.state === "overdue").reduce((s, r) => s + r.amount, 0)),
    issuedCount: issued.length,
  };
}

// --- Reminders ---------------------------------------------------------------------------

/** How far ahead My Dashboard reminds the Payment Approver of a month falling due. */
export const REMIND_DAYS = 7;
/** How far ahead a PDC with no cheque number yet is flagged "write the cheque". */
export const WRITE_AHEAD_DAYS = 30;

export interface InstallmentTask {
  key: string;
  planId: string;
  title: string; // "ACME Machinery · Installment 3 of 12"
  action: string;
  amount: number;
  dueYMD: string;
  createdAt: string; // the plan's set-up time
  kind: "write_cheque" | "cheque_due" | "request_cash" | "overdue";
}

/**
 * My Dashboard tasks for the Payment Approver and the admin — the owner's
 * reminders:
 *  - a PDC with **no cheque number** within WRITE_AHEAD_DAYS (or past due) — write it;
 *  - a month falling due within REMIND_DAYS — a cheque to watch clear, or the
 *    cash to request;
 *  - anything past due and unpaid — overdue.
 * A cash month whose Cash Request is on its way is left out: that request already
 * puts its own task in front of whoever must act on it.
 */
export function installmentTasks(plans: InstallmentPlan[], todayYMD: string, cashStatus: (id: string) => string | null): InstallmentTask[] {
  const out: InstallmentTask[] = [];
  for (const p of plans) {
    if (p.cancelled) continue;
    for (const m of p.months) {
      const st = monthState(m, todayYMD, m.cashRequestId ? cashLinkOf(cashStatus(m.cashRequestId)) : null);
      if (st === "paid" || st === "cash_requested") continue;
      const days = daysBetween(todayYMD, m.dueYMD);
      const base = { planId: p.id, createdAt: p.createdBy.at, title: `${p.supplier} · Installment ${m.n} of ${p.months.length}`, amount: monthDue(m), dueYMD: m.dueYMD };
      const noCheque = m.mode === "pdc" && !m.checkNo.trim();
      if (noCheque && days <= WRITE_AHEAD_DAYS) {
        out.push({ ...base, key: `inst-write:${p.id}:${m.n}`, kind: "write_cheque", action: days < 0 ? "Overdue — no cheque written yet" : `Write the cheque — due ${m.dueYMD}` });
        continue;
      }
      if (days < 0) {
        out.push({ ...base, key: `inst-overdue:${p.id}:${m.n}`, kind: "overdue", action: m.mode === "pdc" ? `Cheque #${m.checkNo} not cleared — record it, or move the date` : "Overdue — request the cash" });
      } else if (days <= REMIND_DAYS) {
        out.push(m.mode === "pdc"
          ? { ...base, key: `inst-due:${p.id}:${m.n}`, kind: "cheque_due", action: `Cheque #${m.checkNo} clears ${days === 0 ? "today" : m.dueYMD} — fund the account` }
          : { ...base, key: `inst-cash:${p.id}:${m.n}`, kind: "request_cash", action: `Request the cash — due ${days === 0 ? "today" : m.dueYMD}` });
      }
    }
  }
  return out.sort((a, b) => a.dueYMD.localeCompare(b.dueYMD));
}

/** The Management Dashboard tile: unpaid this calendar month (overdue included). */
export function installmentsDueThisMonth(plans: InstallmentPlan[], todayYMD: string, cashStatus: (id: string) => string | null): {
  amount: number; count: number; overdue: number; overdueAmount: number; nextYMD: string | null;
} {
  const monthEnd = `${todayYMD.slice(0, 7)}-31`;
  let amount = 0, count = 0, overdue = 0, overdueAmount = 0;
  let nextYMD: string | null = null;
  for (const p of plans) {
    if (p.cancelled) continue;
    for (const m of p.months) {
      const st = monthState(m, todayYMD, m.cashRequestId ? cashLinkOf(cashStatus(m.cashRequestId)) : null);
      if (st === "paid") continue;
      if (st === "overdue") { overdue++; overdueAmount += monthDue(m); }
      if (m.dueYMD <= monthEnd) { amount += monthDue(m); count++; }
      if (m.dueYMD >= todayYMD && (!nextYMD || m.dueYMD < nextYMD)) nextYMD = m.dueYMD;
    }
  }
  return { amount: round2(amount), count, overdue, overdueAmount: round2(overdueAmount), nextYMD };
}

// --- The supplier ledger (export) -------------------------------------------------------

export interface LedgerRow {
  supplier: string;
  description: string;
  poNumber: string;
  line: string; // "Down payment" | "3 of 12"
  dueYMD: string;
  paidBy: string; // "PDC · BDO #0000486718" | "Cash · CR 0000001"
  amount: number;
  extra: number;
  extraNote: string;
  status: string;
  paidOn: string; // cleared / released date when known
  paid: number;
  remarks: string;
}

/** Every line of a plan as the ledger lists it — the down payment first, then each month. */
export function ledgerRows(p: InstallmentPlan, todayYMD: string, cash: (id: string) => { status: string | null; releasedYMD: string | null }): LedgerRow[] {
  const head = { supplier: p.supplier, description: p.description, poNumber: p.po?.poNumber ?? "" };
  const rows: LedgerRow[] = [];
  if (p.downPayment > 0) {
    rows.push({ ...head, line: "Down payment", dueYMD: p.downPaymentYMD ?? "", paidBy: "", amount: p.downPayment, extra: 0, extraNote: "", status: "Paid", paidOn: p.downPaymentYMD ?? "", paid: p.downPayment, remarks: "" });
  }
  for (const m of p.months) {
    const c = m.cashRequestId ? cash(m.cashRequestId) : { status: null, releasedYMD: null };
    const st = monthState(m, todayYMD, m.cashRequestId ? cashLinkOf(c.status) : null);
    const paid = st === "paid";
    rows.push({
      ...head,
      line: `${m.n} of ${p.months.length}`,
      dueYMD: m.dueYMD,
      paidBy: m.mode === "pdc"
        ? `PDC${m.bank ? ` · ${m.bank}` : ""}${m.checkNo ? ` #${m.checkNo}` : ""}`
        : m.paidManually ? "Cash · recorded paid" : `Cash${m.cashRequestNumber ? ` · CR ${m.cashRequestNumber}` : ""}`,
      amount: m.amount,
      extra: m.extra,
      extraNote: m.extraNote,
      status: p.cancelled && !paid ? "Cancelled" : MONTH_STATE_LABEL[st],
      paidOn: m.cleared?.on ?? m.paidManually?.on ?? (paid ? c.releasedYMD ?? "" : ""),
      paid: paid ? monthDue(m) : 0,
      remarks: [
        ...m.moves.map((x) => `Moved ${x.from} to ${x.to}: ${x.reason}`),
        ...(m.paidManually ? [`Recorded paid by ${m.paidManually.byName}${m.paidManually.note ? `: ${m.paidManually.note}` : ""}`] : []),
      ].join("; "),
    });
  }
  return rows;
}

/** Download the ledger: the Payment Approver and the admin (as the check register). */
export const canDownloadInstallments = canKeepInstallments;

export const LEDGER_HEADERS = ["Installment", "Due date", "Paid by", "Amount", "Extra", "Extra for", "Total due", "Status", "Paid on", "Paid", "Remarks"] as const;

/** One ledger row as the export columns read, matching LEDGER_HEADERS. */
export function ledgerCells(r: LedgerRow): (string | number)[] {
  return [r.line, r.dueYMD, r.paidBy, r.amount, r.extra || "", r.extraNote, round2(r.amount + r.extra), r.status, r.paidOn, r.paid, r.remarks];
}

/** The file name for a ledger download. */
export function ledgerFileName(supplier: string | null, todayYMD: string, ext: "xlsx" | "pdf"): string {
  const who = supplier ? supplier.replace(/[^A-Za-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) : "All-suppliers";
  return `Installments-${who}-${todayYMD}.${ext}`;
}

/**
 * The cash months that can be recorded paid by hand: cash, not paid, no Cash
 * Request on its way. `pastOnly` narrows to those already due (the bulk
 * "mark past cash months paid").
 */
export function markableCashMonths(p: InstallmentPlan, todayYMD: string, cashStatus: (id: string) => string | null, pastOnly: boolean): InstallmentMonth[] {
  return p.months.filter((m) => {
    if (m.mode !== "cash") return false;
    const st = monthState(m, todayYMD, m.cashRequestId ? cashLinkOf(cashStatus(m.cashRequestId)) : null);
    if (st === "paid" || st === "cash_requested") return false;
    return !pastOnly || m.dueYMD <= todayYMD;
  });
}
