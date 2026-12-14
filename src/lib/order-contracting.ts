/**
 * Contracting orders and their manpower payroll.
 *
 * The owner: *"put a word 'Contracting' and a tick box. Once ticked, another box
 * will appear above admin override where we can add the manpower payroll used in
 * the said order. Manpower Payroll amount will show below Total Material Purchase
 * and Total Expenses will show below Manpower Payroll (equal Total Material
 * Purchase + Manpower Payroll)."* Clarified: several payroll entries (date,
 * description, amount); the admin, the Payment Approver and Accounting tick the box
 * and keep the payroll, and see the figures.
 *
 * Stored on the order's classification under `contracting`. It gates nothing in
 * the workflow — it is a cost record. Unticking keeps the entries (re-ticking
 * shows them again); while unticked they count nowhere.
 */

export interface PayrollEntry {
  id: string;
  date: string; // YYYY-MM-DD — the payroll's date / period end
  description: string; // e.g. "Week 1 — 6 installers"
  amount: number; // PHP
  byName: string;
  at: string; // ISO, when entered / last edited
}

export interface OrderContracting {
  enabled: boolean;
  setByName: string; // who last ticked / unticked
  setAt: string;
  payroll: PayrollEntry[];
}

const str = (v: unknown): string => (typeof v === "string" ? v : "");
const YMD = /^\d{4}-\d{2}-\d{2}$/;

const validYmd = (d: string): boolean => {
  if (!YMD.test(d)) return false;
  const t = new Date(`${d}T00:00:00Z`);
  return !Number.isNaN(t.getTime()) && t.toISOString().slice(0, 10) === d;
};

/** The order's contracting record; never null (unticked, no payroll, when absent). */
export function readContracting(classification: unknown): OrderContracting {
  const v = (classification as Record<string, unknown> | null)?.contracting as Record<string, unknown> | undefined;
  if (!v || typeof v !== "object") return { enabled: false, setByName: "", setAt: "", payroll: [] };
  const payroll: PayrollEntry[] = Array.isArray(v.payroll)
    ? (v.payroll as unknown[])
        .filter((e): e is Record<string, unknown> => !!e && typeof e === "object")
        .map((e) => ({
          id: str(e.id),
          date: str(e.date),
          description: str(e.description),
          amount: typeof e.amount === "number" && Number.isFinite(e.amount) ? e.amount : Number(e.amount) || 0,
          byName: str(e.byName),
          at: str(e.at),
        }))
        .filter((e) => e.id)
    : [];
  return { enabled: v.enabled === true, setByName: str(v.setByName), setAt: str(v.setAt), payroll };
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/** Manpower Payroll — the sum of the entries, while the order is ticked Contracting. */
export const payrollTotal = (c: OrderContracting): number =>
  c.enabled ? round2(c.payroll.reduce((s, e) => s + e.amount, 0)) : 0;

/** Total Expenses = Total Material Purchase + Manpower Payroll. */
export const totalExpenses = (materialPurchase: number, payroll: number): number => round2(materialPurchase + payroll);

/** Tick Contracting and keep the payroll — and see the figures: admin, Payment Approver, Accounting. */
export const canKeepContracting = (o: { admin: boolean; paymentApprover: boolean; accounting: boolean }): boolean =>
  o.admin || o.paymentApprover || o.accounting;

export type ContractingStep =
  | { kind: "set"; enabled: boolean }
  | { kind: "add"; date: string; description: string; amount: number }
  | { kind: "edit"; id: string; date: string; description: string; amount: number }
  | { kind: "remove"; id: string };

export const MAX_PAYROLL_AMOUNT = 100_000_000;

function checkEntry(e: { date: string; description: string; amount: number }): string | null {
  if (!validYmd(e.date)) return "Pick the payroll date.";
  if (!e.description.trim()) return "Describe the payroll (e.g. Week 1 — 6 installers).";
  if (e.description.trim().length > 200) return "Keep the description under 200 characters.";
  if (!Number.isFinite(e.amount) || e.amount <= 0) return "Enter an amount greater than zero.";
  if (e.amount > MAX_PAYROLL_AMOUNT) return "That amount is too large — check it.";
  return null;
}

/** The record after a step, or a message saying why it can't be done. */
export function applyContractingStep(
  current: OrderContracting,
  step: ContractingStep,
  ctx: { byName: string; at: string; newId: string },
): OrderContracting | string {
  if (step.kind === "set") {
    if (step.enabled === current.enabled) return current;
    return { ...current, enabled: step.enabled, setByName: ctx.byName, setAt: ctx.at };
  }
  if (!current.enabled) return "Tick Contracting first.";
  if (step.kind === "remove") {
    if (!current.payroll.some((e) => e.id === step.id)) return "That payroll entry is gone — refresh and look again.";
    return { ...current, payroll: current.payroll.filter((e) => e.id !== step.id) };
  }
  const entry = { date: step.date, description: step.description.trim(), amount: round2(step.amount) };
  const bad = checkEntry(entry);
  if (bad) return bad;
  if (step.kind === "add") {
    return { ...current, payroll: [...current.payroll, { id: ctx.newId, ...entry, byName: ctx.byName, at: ctx.at }] };
  }
  if (!current.payroll.some((e) => e.id === step.id)) return "That payroll entry is gone — refresh and look again.";
  return {
    ...current,
    payroll: current.payroll.map((e) => (e.id === step.id ? { ...e, ...entry, byName: ctx.byName, at: ctx.at } : e)),
  };
}

// --- Utilization ---------------------------------------------------------------
// The owner, 2026-12-14: *"In Total Material Purchase and Manpower Payroll, add
// percent utilization. For Material Purchase, limit to 60% … 50% is amber, 55%–60%
// is red. For Manpower Payroll, limit to 25% … 20% is amber, 25% is red."*
// Clarified: a percent of the order amount NET OF VAT; past the limit stays red
// with an "Over …% limit" tag (display only — nothing is blocked); shown on
// Contracting orders; Total Expenses gets a percent with no band of its own.

export type UtilBand = "ok" | "amber" | "red";
export interface UtilBands { amber: number; red: number; limit: number }
export interface Utilization { pct: number; band: UtilBand; overLimit: boolean; limit: number | null }

export const MATERIAL_UTIL: UtilBands = { amber: 50, red: 55, limit: 60 };
export const MANPOWER_UTIL: UtilBands = { amber: 20, red: 25, limit: 25 };

/** `cost` as a percent of `base` (the order's sales net of VAT); null when there is no base. */
export function utilization(cost: number, base: number, bands?: UtilBands): Utilization | null {
  if (!Number.isFinite(base) || base <= 0 || !Number.isFinite(cost)) return null;
  const raw = (cost / base) * 100;
  const pct = Math.round(raw * 10) / 10;
  if (!bands) return { pct, band: "ok", overLimit: false, limit: null };
  const band: UtilBand = raw >= bands.red ? "red" : raw >= bands.amber ? "amber" : "ok";
  return { pct, band, overLimit: raw > bands.limit + 1e-9, limit: bands.limit };
}
