/**
 * The budget's stored settings and the month's actual figures (lib/budget).
 *
 * Stored in AppSetting rows — no migration:
 *  - `budget-targets`            the targets (Version B until someone edits them)
 *  - `budget-entries:<YYYY-MM>`  amounts entered by hand for a month (things the
 *                                system doesn't see: payroll paid outside it, the
 *                                income tax and the reserve set aside, …)
 *  - `cash-budget:<cashRequestId>` a Cash Request's budget category
 *
 * Actuals follow Expenses Records (Management) so the two can't disagree: a PO is
 * booked net of VAT on the day its cash is released, a Cash Request on its release
 * day at what was actually spent once liquidated, payroll per department-month.
 */
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import {
  BUDGET_LINES,
  buildBudgetMonth,
  coerceSchedule,
  isBudgetLineKey,
  monthEnd,
  monthStart,
  monthsInRange,
  rangeTargets,
  targetsForMonth,
  type TargetSchedule,
  round2,
  type BudgetLineKey,
  type BudgetMonth,
  installmentPaidIn,
  planBudgetLine,
} from "@/lib/budget";
import { CONFIRMED_SALE, slimClassificationByOrder, withSlimClassification } from "@/lib/slim-classification";
import { quoteSaleEvent } from "@/lib/monthly-sales";
import { netOfVat } from "@/lib/sales-commission";
import { manilaYMD } from "@/lib/department-pnl";
import { coerceChainLog } from "@/lib/purchase-chain-row";
import { coercePurchaseOrder, poTotals } from "@/lib/purchase-order";
import { groupByPurchaseOrder } from "@/lib/expense-check-recon";
import { getSuppliers } from "@/lib/suppliers";
import { cashExpenseBooked } from "@/lib/cash-request";
import { readContracting } from "@/lib/order-contracting";
import { getTestMode, testModeCreatedAtFilter } from "@/lib/test-mode";
import { loadInstallmentPlans } from "@/lib/installments-data";
import { config } from "@/lib/config";

export const TARGETS_KEY = "budget-targets";
export const entriesKey = (ym: string) => `budget-entries:${ym}`;
export const CASH_BUDGET_PREFIX = "cash-budget:";
export const cashBudgetKey = (id: string) => `${CASH_BUDGET_PREFIX}${id}`;

const str = (v: unknown) => (typeof v === "string" ? v : "");

// --- Targets -----------------------------------------------------------------------------

export interface StoredTargets {
  /** The base targets, and any set that takes over from a month onward (lib/budget). */
  schedule: TargetSchedule;
  updatedByName: string | null;
  at: string | null;
  history: { at: string; byName: string; text: string }[];
}

export async function loadTargets(): Promise<StoredTargets> {
  const row = await prisma.appSetting.findUnique({ where: { key: TARGETS_KEY } }).catch(() => null);
  const v = (row?.value ?? null) as Record<string, unknown> | null;
  return {
    schedule: coerceSchedule(v),
    updatedByName: str(v?.updatedByName) || null,
    at: str(v?.at) || null,
    history: Array.isArray(v?.history)
      ? (v!.history as Record<string, unknown>[]).filter((h) => h && typeof h === "object").map((h) => ({ at: str(h.at), byName: str(h.byName), text: str(h.text) }))
      : [],
  };
}

export async function saveTargets(next: StoredTargets): Promise<void> {
  const value = {
    lines: next.schedule.base,
    changes: next.schedule.changes.map((c) => ({ from: c.from, lines: c.targets })),
    updatedByName: next.updatedByName, at: next.at, history: next.history.slice(-200) } as unknown as Prisma.InputJsonValue;
  await prisma.appSetting.upsert({ where: { key: TARGETS_KEY }, create: { key: TARGETS_KEY, value }, update: { value } });
}

// --- Amounts entered by hand -------------------------------------------------------------

export interface BudgetEntry {
  id: string;
  line: BudgetLineKey;
  amount: number;
  note: string;
  dateYMD: string;
  byName: string;
  at: string;
}

export function coerceEntries(v: unknown): BudgetEntry[] {
  const list = (v as { entries?: unknown } | null)?.entries;
  if (!Array.isArray(list)) return [];
  return list
    .filter((e): e is Record<string, unknown> => !!e && typeof e === "object")
    .map((e) => ({
      id: str(e.id),
      line: e.line as BudgetLineKey,
      amount: typeof e.amount === "number" && Number.isFinite(e.amount) ? e.amount : Number(e.amount) || 0,
      note: str(e.note),
      dateYMD: str(e.dateYMD),
      byName: str(e.byName),
      at: str(e.at),
    }))
    .filter((e) => e.id && isBudgetLineKey(e.line));
}

export async function loadEntries(ym: string): Promise<{ entries: BudgetEntry[]; updatedAt: Date | null }> {
  const row = await prisma.appSetting.findUnique({ where: { key: entriesKey(ym) } }).catch(() => null);
  return { entries: coerceEntries(row?.value), updatedAt: row?.updatedAt ?? null };
}

/** Write a month's entries back, guarded on the version read (false = someone else saved first). */
export async function saveEntriesIfUnchanged(ym: string, updatedAt: Date | null, entries: BudgetEntry[]): Promise<boolean> {
  const value = { entries } as unknown as Prisma.InputJsonValue;
  if (!updatedAt) {
    try {
      await prisma.appSetting.create({ data: { key: entriesKey(ym), value } });
      return true;
    } catch {
      return false;
    }
  }
  const n = await prisma.appSetting.updateMany({ where: { key: entriesKey(ym), updatedAt }, data: { value } });
  return n.count > 0;
}

// --- A Cash Request's budget category -----------------------------------------------------

export async function loadCashBudgetLines(ids?: string[]): Promise<Map<string, BudgetLineKey>> {
  const where = ids ? { key: { in: ids.map(cashBudgetKey) } } : { key: { startsWith: CASH_BUDGET_PREFIX } };
  if (ids && ids.length === 0) return new Map();
  const rows = await prisma.appSetting.findMany({ where, select: { key: true, value: true } }).catch(() => []);
  const out = new Map<string, BudgetLineKey>();
  for (const r of rows) {
    const line = (r.value as { line?: unknown } | null)?.line;
    if (isBudgetLineKey(line)) out.set(r.key.slice(CASH_BUDGET_PREFIX.length), line);
  }
  return out;
}

export async function setCashBudgetLine(id: string, line: BudgetLineKey, byName: string, db: Pick<typeof prisma, "appSetting"> = prisma): Promise<void> {
  const value = { line, byName, at: new Date().toISOString() } as unknown as Prisma.InputJsonValue;
  await db.appSetting.upsert({ where: { key: cashBudgetKey(id) }, create: { key: cashBudgetKey(id), value }, update: { value } });
}

// --- The month's figures ------------------------------------------------------------------

/** One amount behind a line's actual — what the page lists under the line. */
export interface BudgetItem {
  line: BudgetLineKey;
  source: string; // "Purchase order", "Cash request", …
  ref: string;
  detail: string;
  dateYMD: string;
  amount: number;
  href: string | null;
  untagged?: boolean;
}

export interface BudgetMonthData {
  month: BudgetMonth;
  items: BudgetItem[];
  entries: BudgetEntry[];
  entriesUpdatedAt: string | null;
  /** Cash Requests released this month with no budget category — counted under Other. */
  untagged: { count: number; amount: number };
  stored: StoredTargets;
}

const RELEASED = new Set(["CASH_RELEASED", "DISBURSED", "RECEIVED", "LIQUIDATED", "SETTLED"]);
const PROD_DEPTS = new Set(["fans", "duct", "accessories", "motor"]);

/** Sales net of VAT booked between two days (inclusive), by month: confirmed quotations + completed counter sales. */
async function salesByMonth(fromYMD: string, toYMD: string, cutoff: { gt: Date } | undefined): Promise<Map<string, number>> {
  const [slim, quotes, counters] = await Promise.all([
    slimClassificationByOrder(),
    prisma.quotation.findMany({
      where: { ...CONFIRMED_SALE, ...(cutoff ? { createdAt: cutoff } : {}) },
      select: { id: true, createdAt: true, total: true, discountPct: true, vatMode: true },
    }),
    prisma.counterSale
      .findMany({ where: { status: "COMPLETED", ...(cutoff ? { createdAt: cutoff } : {}) }, select: { subtotal: true, completedAt: true, createdAt: true } })
      .catch(() => []),
  ]);
  const out = new Map<string, number>();
  const add = (ymd: string, n: number) => {
    if (ymd < fromYMD || ymd > toYMD) return;
    out.set(ymd.slice(0, 7), (out.get(ymd.slice(0, 7)) ?? 0) + n);
  };
  for (const q0 of quotes) {
    const q = withSlimClassification(q0, slim);
    const ev = quoteSaleEvent({ ...q, total: Number(q.total), discountPct: Number(q.discountPct) });
    if (!ev) continue;
    add(manilaYMD(ev.at.toISOString()), netOfVat({ total: Number(q.total), vatMode: q.vatMode, classification: q.classification }, ev.amount));
  }
  for (const cs of counters) add(manilaYMD((cs.completedAt ?? cs.createdAt).toISOString()), Number(cs.subtotal) || 0);
  for (const [k, v] of out) out.set(k, round2(v));
  return out;
}

/** One month's figures — the whole month. */
export async function loadBudgetMonth(ym: string): Promise<BudgetMonthData> {
  return loadBudgetRange(monthStart(ym), monthEnd(ym));
}

/**
 * The figures between two days, inclusive (Manila dates). A whole month is the
 * month's page; any other range — the owner: *"add an option to … set date"* —
 * sums each month's own targets over the days inside it (lib/budget rangeTargets).
 */
export async function loadBudgetRange(fromYMD: string, toYMD: string): Promise<BudgetMonthData> {
  const cutoff = testModeCreatedAtFilter(await getTestMode());
  const months = monthsInRange(fromYMD, toYMD);
  const ym = fromYMD.slice(0, 7);
  const inRange = (ymd: string) => ymd >= fromYMD && ymd <= toYMD;
  const [stored, entryRows, salesMap, plans, suppliers] = await Promise.all([
    loadTargets(),
    Promise.all(months.map((m) => loadEntries(m.ym))),
    salesByMonth(fromYMD, toYMD, cutoff),
    loadInstallmentPlans(),
    getSuppliers().catch(() => []),
  ]);
  const sales = round2([...salesMap.values()].reduce((a, b) => a + b, 0));
  const entries = entryRows.flatMap((r) => r.entries).filter((e) => inRange(e.dateYMD));
  const updatedAt = months.length === 1 ? entryRows[0].updatedAt : null;
  const items: BudgetItem[] = [];

  // POs on an installment plan are counted as the plan pays them, not when released.
  const planPrIds = new Set(plans.filter((p) => p.po?.prId && !p.cancelled).map((p) => p.po!.prId));

  // 1. Purchase orders — net of VAT, on the day their cash is released.
  const vatIncl = new Map(suppliers.map((s) => [s.company.trim().toLowerCase(), s.ewt] as const));
  const prs = await prisma.purchaseRequest.findMany({
    where: { status: { notIn: ["CANCELLED", "REJECTED"] }, ...(cutoff ? { createdAt: cutoff } : {}) },
    select: { id: true, dept: true, po: true, chainLog: true, quotationId: true },
  });
  for (const members of groupByPurchaseOrder(prs)) {
    if (members.some((m) => planPrIds.has(m.id))) continue;
    const pr = members.find((m) => PROD_DEPTS.has(m.dept ?? "")) ?? members[0];
    const releasedAt = coerceChainLog(pr.chainLog).release_cash?.at;
    if (!releasedAt || !inRange(manilaYMD(releasedAt))) continue;
    const po = coercePurchaseOrder(pr.po);
    if (!po) continue;
    const gross = poTotals(po).total;
    const incl = vatIncl.get((po.supplier.company || "").trim().toLowerCase()) ?? true;
    const net = incl ? round2(gross / (1 + (config.vatRate || 0.12))) : round2(gross);
    const production = members.some((m) => PROD_DEPTS.has(m.dept ?? ""));
    items.push({
      line: production ? "materials" : "other",
      source: "Purchase order",
      ref: po.poNumber || "—",
      detail: po.supplier.company || "",
      dateYMD: manilaYMD(releasedAt),
      amount: net,
      href: pr.quotationId ? `/orders/${pr.quotationId}` : "/purchasing",
    });
  }

  // 2. Cash requests — released this month, at what was spent once liquidated.
  const crs = await prisma.cashRequest.findMany({
    where: { releasedAt: { not: null }, ...(cutoff ? { createdAt: cutoff } : {}) },
    select: { id: true, number: true, amount: true, releasedAt: true, status: true, purpose: true, liquidation: true },
  });
  const releasedCrs = crs.filter((c) => RELEASED.has(c.status) && c.releasedAt && inRange(manilaYMD(c.releasedAt.toISOString())));
  const tags = await loadCashBudgetLines(releasedCrs.map((c) => c.id));
  // A Cash Request an installment month went through, from before categories: the plan's line.
  const planLineOfCr = new Map<string, BudgetLineKey>();
  for (const p of plans) for (const m of p.months) if (m.cashRequestId) planLineOfCr.set(m.cashRequestId, planBudgetLine(p));
  const untagged = { count: 0, amount: 0 };
  for (const c of releasedCrs) {
    const tagged = tags.get(c.id) ?? planLineOfCr.get(c.id);
    const amount = cashExpenseBooked(Number(c.amount) || 0, c.liquidation);
    if (!tagged) {
      untagged.count += 1;
      untagged.amount = round2(untagged.amount + amount);
    }
    items.push({
      line: tagged ?? "other",
      source: "Cash request",
      ref: c.number,
      detail: c.purpose,
      dateYMD: manilaYMD(c.releasedAt!.toISOString()),
      amount,
      href: "/cash-requests",
      untagged: !tagged,
    });
  }

  // 3. Installments — cheques cleared, cash months marked paid, down payments.
  for (const p of plans) {
    for (const x of months.flatMap((m) => installmentPaidIn(p, m.ym)).filter((x) => inRange(x.dateYMD))) {
      items.push({ line: planBudgetLine(p), source: "Installment", ref: p.supplier || "—", detail: x.what, dateYMD: x.dateYMD, amount: x.amount, href: "/installments" });
    }
  }

  // 4. Payroll — the departments' payroll for the month, and contracting payroll dated in it.
  try {
    // A month's payroll has no day: a range with part of the month takes that share of it.
    const rows = await prisma.payroll.findMany({ where: { month: { in: months.map((m) => m.ym) } } });
    for (const r of rows) {
      const m = months.find((x) => x.ym === r.month);
      const amt = (Number(r.amount) || 0) * (m?.share ?? 0);
      const part = m && m.share < 1 ? ` (${Math.round(m.share * 100)}% of the month)` : "";
      if (amt > 0) items.push({ line: "payroll", source: "Payroll", ref: r.dept, detail: (r.note || "Department payroll") + part, dateYMD: m!.fromYMD, amount: round2(amt), href: null });
    }
  } catch {
    // payroll table not migrated — nothing to count
  }
  const slim = await slimClassificationByOrder();
  const numbers = new Map<string, string>();
  const contractingIds: string[] = [];
  for (const [id, cls] of slim) {
    const c = readContracting(cls);
    if (c.enabled && c.payroll.some((e) => inRange(e.date.slice(0, 10)))) contractingIds.push(id);
  }
  if (contractingIds.length) {
    const qs = await prisma.quotation.findMany({ where: { id: { in: contractingIds } }, select: { id: true, quoteNumber: true } }).catch(() => []);
    for (const q of qs) numbers.set(q.id, q.quoteNumber);
  }
  for (const id of contractingIds) {
    for (const e of readContracting(slim.get(id)).payroll) {
      if (!inRange(e.date.slice(0, 10)) || !(e.amount > 0)) continue;
      items.push({ line: "payroll", source: "Contracting payroll", ref: numbers.get(id) ?? "Order", detail: e.description, dateYMD: e.date, amount: round2(e.amount), href: `/orders/${id}` });
    }
  }

  // 5. Commissions paid this month.
  const comms = await prisma.commission
    .findMany({ where: { paid: true, paidAt: { not: null } }, select: { amount: true, paidAt: true, salespersonName: true, salesMonth: true } })
    .catch(() => []);
  for (const c of comms) {
    if (!c.paidAt || !inRange(manilaYMD(c.paidAt.toISOString()))) continue;
    items.push({ line: "commissions", source: "Commission", ref: c.salespersonName, detail: `Sales of ${c.salesMonth}`, dateYMD: manilaYMD(c.paidAt.toISOString()), amount: round2(Number(c.amount) || 0), href: "/commissions" });
  }

  // 6. Amounts entered by hand.
  for (const e of entries) {
    items.push({ line: e.line, source: "Entered", ref: e.byName, detail: e.note, dateYMD: e.dateYMD, amount: e.amount, href: null });
  }

  const actuals: Partial<Record<BudgetLineKey, number>> = {};
  for (const it of items) actuals[it.line] = round2((actuals[it.line] ?? 0) + it.amount);
  items.sort((a, b) => BUDGET_LINES.findIndex((l) => l.key === a.line) - BUDGET_LINES.findIndex((l) => l.key === b.line) || a.dateYMD.localeCompare(b.dateYMD));

  return {
    month: buildBudgetMonth(
      ym,
      sales,
      targetsForMonth(stored.schedule, months[months.length - 1].ym),
      actuals,
      // A whole single month uses its targets as they are; any other range sums them.
      months.length === 1 && months[0].share === 1 ? undefined : rangeTargets(stored.schedule, fromYMD, toYMD, salesMap),
    ),
    items,
    entries,
    entriesUpdatedAt: updatedAt?.toISOString() ?? null,
    untagged,
    stored,
  };
}
