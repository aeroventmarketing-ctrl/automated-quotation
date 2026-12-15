/**
 * Loading and saving installment plans (lib/installments). One AppSetting row per
 * plan, `installment-plan:<id>` — no migration.
 */
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { coercePlan, INSTALLMENT_KEY_PREFIX, installmentKey, type InstallmentPlan } from "@/lib/installments";

export interface StoredPlan { plan: InstallmentPlan; updatedAt: Date }

/** Every plan, newest first. Empty (never a crash) if the table can't be read. */
export async function loadInstallmentPlans(): Promise<InstallmentPlan[]> {
  const rows = await prisma.appSetting
    .findMany({ where: { key: { startsWith: INSTALLMENT_KEY_PREFIX } }, select: { value: true } })
    .catch(() => []);
  return rows
    .map((r) => coercePlan(r.value))
    .filter((p): p is InstallmentPlan => !!p)
    .sort((a, b) => b.createdBy.at.localeCompare(a.createdBy.at));
}

export async function loadInstallmentPlan(id: string): Promise<StoredPlan | null> {
  const row = await prisma.appSetting.findUnique({ where: { key: installmentKey(id) } });
  const plan = row ? coercePlan(row.value) : null;
  return plan && row ? { plan, updatedAt: row.updatedAt } : null;
}

/**
 * Write a plan back, guarded on the version it was read at: if someone else saved
 * it in between, nothing is written and `false` comes back.
 */
export async function savePlanIfUnchanged(stored: StoredPlan, next: InstallmentPlan): Promise<boolean> {
  const n = await prisma.appSetting.updateMany({
    where: { key: installmentKey(next.id), updatedAt: stored.updatedAt },
    data: { value: next as unknown as Prisma.InputJsonValue },
  });
  return n.count > 0;
}

export async function createPlanRow(plan: InstallmentPlan): Promise<void> {
  await prisma.appSetting.create({ data: { key: installmentKey(plan.id), value: plan as unknown as Prisma.InputJsonValue } });
}

/** The live status of each Cash Request a cash month was sent through. */
export async function cashRequestStatuses(plans: InstallmentPlan[]): Promise<Map<string, string>> {
  const ids = [...new Set(plans.flatMap((p) => p.months.map((m) => m.cashRequestId).filter((x): x is string => !!x)))];
  if (ids.length === 0) return new Map();
  const rows = await prisma.cashRequest.findMany({ where: { id: { in: ids } }, select: { id: true, status: true } }).catch(() => []);
  return new Map(rows.map((r) => [r.id, r.status as string]));
}

/** Each Cash Request's status and the day its cash was released — for the ledger. */
export async function cashRequestLedgerInfo(plans: InstallmentPlan[]): Promise<Map<string, { status: string | null; releasedYMD: string | null }>> {
  const ids = [...new Set(plans.flatMap((p) => p.months.map((m) => m.cashRequestId).filter((x): x is string => !!x)))];
  if (ids.length === 0) return new Map();
  const rows = await prisma.cashRequest
    .findMany({ where: { id: { in: ids } }, select: { id: true, status: true, releasedAt: true } })
    .catch(() => []);
  const ymd = (d: Date | null) => (d ? new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila", year: "numeric", month: "2-digit", day: "2-digit" }).format(d) : null);
  return new Map(rows.map((r) => [r.id, { status: r.status as string, releasedYMD: ymd(r.releasedAt) }]));
}

/**
 * The plans a ledger download covers: one supplier's (matched case-insensitively,
 * cancelled plans included — they are part of the record), or every plan.
 */
export async function ledgerPlans(supplier: string | null): Promise<InstallmentPlan[]> {
  const all = await loadInstallmentPlans();
  const want = supplier?.trim().toLowerCase();
  return (want ? all.filter((p) => p.supplier.trim().toLowerCase() === want) : all)
    .sort((a, b) => a.supplier.localeCompare(b.supplier) || a.createdBy.at.localeCompare(b.createdBy.at));
}
