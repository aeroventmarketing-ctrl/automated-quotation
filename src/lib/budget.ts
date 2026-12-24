/**
 * The monthly budget — the owner's "Version B" financial distribution, tracked.
 *
 * The owner, 2026-12-17, after settling the distribution (₱7M sales net of VAT:
 * materials 37%, payroll ₱1,399,800, rent ₱240,000, subscriptions ₱60,000, loans &
 * supplier installments ₱420,000 ceiling, marketing / utilities / logistics /
 * commissions / other as % of sales, income tax 5%, reserve 5%, the rest the
 * retained surplus): *"Build budget feature"* — a Budget page of target vs actual
 * per line, a Budget category on Cash Requests, the installments counted against
 * their ceiling, and a Management tile.
 *
 * Pure: the lines, their targets, the month's figures and bands, and the
 * installment ceiling check. Loading lives in lib/budget-data.
 */

import { monthDue, type InstallmentPlan } from "@/lib/installments";

export type BudgetLineKey =
  | "materials" | "marketing" | "logistics" | "utilities" | "commissions" | "other"
  | "payroll" | "loans" | "rent" | "subscriptions"
  | "income_tax" | "reserve";

export type BudgetGroup = "variable" | "fixed" | "setaside";
export type TargetBasis = "pct" | "fixed";

export interface BudgetLineDef {
  key: BudgetLineKey;
  label: string;
  group: BudgetGroup;
  /** Where the actual comes from, as the page says it. */
  source: string;
}

export const BUDGET_LINES: BudgetLineDef[] = [
  { key: "materials", label: "Materials & direct production", group: "variable", source: "POs + direct cash requests" },
  { key: "marketing", label: "Marketing & advertising", group: "variable", source: "cash requests" },
  { key: "logistics", label: "Logistics & transportation", group: "variable", source: "cash requests" },
  { key: "utilities", label: "Utilities", group: "variable", source: "cash requests" },
  { key: "commissions", label: "Sales commissions", group: "variable", source: "commissions paid" },
  { key: "other", label: "Other expenses", group: "variable", source: "cash requests" },
  { key: "payroll", label: "Manpower & payroll", group: "fixed", source: "payroll entries + contracting payroll" },
  { key: "loans", label: "Loans & supplier installments", group: "fixed", source: "Installments" },
  { key: "rent", label: "Rent", group: "fixed", source: "cash requests" },
  { key: "subscriptions", label: "Subscriptions", group: "fixed", source: "cash requests" },
  { key: "income_tax", label: "Income tax provision", group: "setaside", source: "amounts set aside (incl. EWT credits)" },
  { key: "reserve", label: "Emergency cash reserve", group: "setaside", source: "amounts set aside" },
];
export const BUDGET_LINE_LABEL = Object.fromEntries(BUDGET_LINES.map((l) => [l.key, l.label])) as Record<BudgetLineKey, string>;
export const isBudgetLineKey = (v: unknown): v is BudgetLineKey => typeof v === "string" && v in BUDGET_LINE_LABEL;

export const BUDGET_GROUP_LABEL: Record<BudgetGroup, string> = {
  variable: "Goes up with sales",
  fixed: "Fixed each month",
  setaside: "Set aside (not spent)",
};

/**
 * The lines a Cash Request can be tagged with. Commissions are paid on the
 * Commissions page, income tax to the BIR, and the reserve / surplus are set
 * aside, not spent — none of those is a cash request.
 */
/**
 * What goes in each Cash Request budget category — shown under the picker. The
 * owner: *"add a hint under each budget category explaining what goes there"*,
 * after asking where a manpower meal allowance for an installation belongs.
 */
export const BUDGET_LINE_HINT: Partial<Record<BudgetLineKey, string>> = {
  materials: "Costs of a specific job — materials and supplies bought for production or installation, and the installation crew's meal, travel-to-site and lodging allowances.",
  payroll: "Regular salaries, wages, overtime, 13th month, SSS / PhilHealth / Pag-IBIG and staff benefits — not allowances tied to one job.",
  rent: "Rent for the office, plant, warehouse or equipment.",
  subscriptions: "Software, internet plans, phone plans and other monthly or yearly subscriptions.",
  loans: "Bank loan amortization and supplier installment payments.",
  marketing: "Ads, promotions, printed materials, exhibits, samples and client entertainment.",
  utilities: "Electricity, water and the office's telephone bills.",
  logistics: "Lalamove and couriers, fuel, tolls, parking and vehicle repair — moving goods, documents and staff.",
  other: "Office supplies, permits and fees, repairs, and anything that doesn't fit the categories above.",
};

export const CASH_BUDGET_LINES: BudgetLineKey[] = ["materials", "payroll", "rent", "subscriptions", "loans", "marketing", "utilities", "logistics", "other"];

export interface BudgetTarget { basis: TargetBasis; value: number }
export type BudgetTargets = Record<BudgetLineKey, BudgetTarget>;

/** Version B, as the owner settled it. */
export const DEFAULT_TARGETS: BudgetTargets = {
  materials: { basis: "pct", value: 37 },
  marketing: { basis: "pct", value: 2 },
  logistics: { basis: "pct", value: 3 },
  utilities: { basis: "pct", value: 3 },
  commissions: { basis: "pct", value: 2 },
  other: { basis: "pct", value: 2 },
  payroll: { basis: "fixed", value: 1_399_800 },
  loans: { basis: "fixed", value: 420_000 },
  rent: { basis: "fixed", value: 240_000 },
  subscriptions: { basis: "fixed", value: 60_000 },
  income_tax: { basis: "pct", value: 5 },
  reserve: { basis: "pct", value: 5 },
};

export const round2 = (n: number) => Math.round(n * 100) / 100;

/** Stored targets over the defaults; anything malformed falls back to Version B. */
export function coerceTargets(v: unknown): BudgetTargets {
  const raw = ((v as { lines?: unknown } | null)?.lines ?? {}) as Record<string, unknown>;
  const out = { ...DEFAULT_TARGETS };
  for (const l of BUDGET_LINES) {
    const t = raw[l.key] as Record<string, unknown> | undefined;
    if (!t || typeof t !== "object") continue;
    const basis: TargetBasis = t.basis === "fixed" ? "fixed" : t.basis === "pct" ? "pct" : out[l.key].basis;
    const value = Number(t.value);
    if (!Number.isFinite(value) || value < 0 || (basis === "pct" && value > 100)) continue;
    out[l.key] = { basis, value };
  }
  return out;
}

/** A line's target in pesos for a month's sales. */
export const targetAmount = (t: BudgetTarget, sales: number): number =>
  round2(t.basis === "pct" ? (sales * t.value) / 100 : t.value);

// --- The month ---------------------------------------------------------------------------

export type Band = "ok" | "amber" | "red" | "none";

/** Spending: green under 90% of target, amber 90–100%, red over. */
export function spendBand(actual: number, target: number): Band {
  if (target <= 0) return actual > 0 ? "red" : "ok";
  const r = actual / target;
  return r > 1 + 1e-9 ? "red" : r >= 0.9 ? "amber" : "ok";
}
/** The surplus the other way round: at or over target green, 90–100% amber, under red. */
export function surplusBand(actual: number, target: number): Band {
  if (target <= 0) return actual >= 0 ? "ok" : "red";
  const r = actual / target;
  return r >= 1 - 1e-9 ? "ok" : r >= 0.9 ? "amber" : "red";
}

export interface BudgetRow {
  key: BudgetLineKey | "surplus";
  label: string;
  group: BudgetGroup | "surplus";
  source: string;
  basisNote: string; // "37%" or "₱420,000"
  target: number;
  actual: number;
  pct: number | null; // actual ÷ target, %
  band: Band;
}

export interface BudgetMonth {
  ym: string;
  sales: number;
  rows: BudgetRow[];
  spendTarget: number;
  spendActual: number;
  overLines: BudgetLineKey[];
  surplus: { target: number; actual: number; pctOfSales: number; targetPctOfSales: number };
  /** "Materials ran ₱70,000 over … so the surplus ended ₱33,800 below target." */
  explanation: string;
}

const peso = (n: number) => "₱" + Math.round(n).toLocaleString("en-PH");

export function buildBudgetMonth(ym: string, sales: number, targets: BudgetTargets, actuals: Partial<Record<BudgetLineKey, number>>): BudgetMonth {
  const rows: BudgetRow[] = BUDGET_LINES.map((l) => {
    const t = targets[l.key];
    const target = targetAmount(t, sales);
    const actual = round2(actuals[l.key] ?? 0);
    return {
      key: l.key,
      label: l.label,
      group: l.group,
      source: l.source,
      basisNote: t.basis === "pct" ? `${t.value}%` : peso(t.value),
      target,
      actual,
      pct: target > 0 ? Math.round((actual / target) * 1000) / 10 : null,
      band: l.group === "setaside" ? "none" : spendBand(actual, target),
    };
  });
  const spending = rows.filter((r) => r.group !== "setaside");
  const spendTarget = round2(spending.reduce((s, r) => s + r.target, 0));
  const spendActual = round2(spending.reduce((s, r) => s + r.actual, 0));
  const allTarget = round2(rows.reduce((s, r) => s + r.target, 0));
  const allActual = round2(rows.reduce((s, r) => s + r.actual, 0));
  const surplusTarget = round2(sales - allTarget);
  const surplusActual = round2(sales - allActual);
  rows.push({
    key: "surplus",
    label: "Retained surplus",
    group: "surplus",
    source: "what's left",
    basisNote: sales > 0 ? `${Math.round((surplusTarget / sales) * 10000) / 100}%` : "—",
    target: surplusTarget,
    actual: surplusActual,
    pct: surplusTarget > 0 ? Math.round((surplusActual / surplusTarget) * 1000) / 10 : null,
    band: surplusBand(surplusActual, surplusTarget),
  });
  const overs = spending.filter((r) => r.actual > r.target + 0.005);
  const overSum = round2(overs.reduce((s, r) => s + (r.actual - r.target), 0));
  const underSum = round2(spending.filter((r) => r.actual < r.target).reduce((s, r) => s + (r.target - r.actual), 0));
  const gap = round2(surplusActual - surplusTarget);
  const parts: string[] = [];
  if (overs.length) parts.push(`${overs.map((r) => `${r.label} ${peso(r.actual - r.target)}`).join(", ")} over — ${peso(overSum)} together.`);
  if (underSum > 0) parts.push(`Other lines came in ${peso(underSum)} under.`);
  parts.push(Math.abs(gap) < 1 ? "The surplus is on target." : gap < 0 ? `The surplus is ${peso(-gap)} below target.` : `The surplus is ${peso(gap)} above target.`);
  return {
    ym,
    sales: round2(sales),
    rows,
    spendTarget,
    spendActual,
    overLines: overs.map((r) => r.key as BudgetLineKey),
    surplus: {
      target: surplusTarget,
      actual: surplusActual,
      pctOfSales: sales > 0 ? Math.round((surplusActual / sales) * 10000) / 100 : 0,
      targetPctOfSales: sales > 0 ? Math.round((surplusTarget / sales) * 10000) / 100 : 0,
    },
    explanation: parts.join(" "),
  };
}

// --- Months ------------------------------------------------------------------------------

export const isYm = (s: string) => /^\d{4}-(0[1-9]|1[0-2])$/.test(s);
export function addMonthsYm(ym: string, k: number): string {
  const [y, m] = ym.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + k, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}
export function ymLabel(ym: string, short = false): string {
  const [y, m] = ym.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString("en-PH", { timeZone: "UTC", month: short ? "short" : "long", year: "numeric" });
}

// --- Installments against their ceiling --------------------------------------------------

export interface PlanCommitment {
  id: string;
  label: string;
  budgetLine: "loans" | "materials";
  cancelled: boolean;
  months: { dueYMD: string; amount: number }[]; // amount incl. extras
}

export interface CommitmentMonth { ym: string; total: number; byPlan: { id: string; label: string; amount: number }[]; proposed: number }

/**
 * What the plans counted on the loans line are due to pay, month by month, for
 * `count` months from `fromYm` — optionally with a proposed plan on top.
 */
export function commitmentsByMonth(plans: PlanCommitment[], fromYm: string, count: number, proposed?: { dueYMD: string; amount: number }[]): CommitmentMonth[] {
  const yms = Array.from({ length: count }, (_, i) => addMonthsYm(fromYm, i));
  return yms.map((ym) => {
    const byPlan = plans
      .filter((p) => !p.cancelled && p.budgetLine === "loans")
      .map((p) => ({ id: p.id, label: p.label, amount: round2(p.months.filter((m) => m.dueYMD.startsWith(ym)).reduce((s, m) => s + m.amount, 0)) }))
      .filter((x) => x.amount > 0);
    const prop = round2((proposed ?? []).filter((m) => m.dueYMD.startsWith(ym)).reduce((s, m) => s + m.amount, 0));
    return { ym, byPlan, proposed: prop, total: round2(byPlan.reduce((s, x) => s + x.amount, 0) + prop) };
  });
}

/**
 * What an installment plan paid in a month, counted on its own line: cleared
 * cheques, cash months marked paid by hand, and the down payment. A cash month
 * sent through a Cash Request is counted through that Cash Request instead.
 */
export function installmentPaidIn(p: InstallmentPlan, ym: string): { dateYMD: string; amount: number; what: string }[] {
  const out: { dateYMD: string; amount: number; what: string }[] = [];
  if (p.downPayment > 0 && p.downPaymentYMD?.startsWith(ym)) out.push({ dateYMD: p.downPaymentYMD, amount: p.downPayment, what: "Down payment" });
  for (const m of p.months) {
    if (m.mode === "pdc" && m.cleared?.on.startsWith(ym)) out.push({ dateYMD: m.cleared.on, amount: monthDue(m), what: `Month ${m.n} · cheque ${m.checkNo || "—"} cleared` });
    else if (m.mode === "cash" && !m.cashRequestId && m.paidManually?.on.startsWith(ym)) out.push({ dateYMD: m.paidManually.on, amount: monthDue(m), what: `Month ${m.n} · paid in cash` });
  }
  return out;
}

export const planBudgetLine = (p: { budgetLine?: string }): "loans" | "materials" => (p.budgetLine === "materials" ? "materials" : "loans");

export function planCommitment(p: InstallmentPlan): PlanCommitment {
  return {
    id: p.id,
    label: p.supplier || p.description || "Plan",
    budgetLine: planBudgetLine(p),
    cancelled: !!p.cancelled,
    months: p.months.map((m) => ({ dueYMD: m.dueYMD, amount: monthDue(m) })),
  };
}

/** The months a commitment schedule goes over the ceiling. */
export const monthsOverCeiling = (months: CommitmentMonth[], ceiling: number) => months.filter((m) => m.total > ceiling + 0.005);

/** Who keeps the budget (targets, amounts set aside): the admin and the Payment Approver. Accounting can look. */
export const canEditBudget = (o: { admin: boolean; paymentApprover: boolean }) => o.admin || o.paymentApprover;
export const canSeeBudget = (o: { admin: boolean; paymentApprover: boolean; accounting: boolean }) => o.admin || o.paymentApprover || o.accounting;
