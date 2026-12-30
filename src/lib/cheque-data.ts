/**
 * Written checks (lib/cheque) — one AppSetting row each, `cheque:<id>`, and the
 * payees typed in that aren't suppliers, `cheque-payees` — so no migration.
 */
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { getCurrentUser, isAdmin } from "@/lib/auth";
import { getWorkflowRoles, userHasWorkflowRole } from "@/lib/workflow-roles";
import { canWriteCheques, coerceCheque, mergePayees, type WrittenCheque } from "@/lib/cheque";

export const CHEQUE_PREFIX = "cheque:";
export const CHEQUE_PAYEES_KEY = "cheque-payees";

export async function listCheques(): Promise<WrittenCheque[]> {
  const rows = await prisma.appSetting.findMany({ where: { key: { startsWith: CHEQUE_PREFIX } } });
  return rows
    .map((r) => coerceCheque(r.value))
    .filter((c): c is WrittenCheque => c != null)
    .sort((a, b) => (b.editedAt ?? b.at).localeCompare(a.editedAt ?? a.at));
}

export async function getCheque(id: string): Promise<WrittenCheque | null> {
  const row = await prisma.appSetting.findUnique({ where: { key: CHEQUE_PREFIX + id } });
  return row ? coerceCheque(row.value) : null;
}

export async function putCheque(c: WrittenCheque): Promise<void> {
  const value = c as unknown as Prisma.InputJsonValue;
  await prisma.appSetting.upsert({ where: { key: CHEQUE_PREFIX + c.id }, create: { key: CHEQUE_PREFIX + c.id, value }, update: { value } });
}

export async function getSavedPayees(): Promise<string[]> {
  const row = await prisma.appSetting.findUnique({ where: { key: CHEQUE_PAYEES_KEY } });
  const list = (row?.value as { list?: unknown } | null)?.list;
  return Array.isArray(list) ? mergePayees(list.filter((s): s is string => typeof s === "string")) : [];
}

export async function savePayees(list: string[]): Promise<void> {
  const value = { list: mergePayees(list) } as unknown as Prisma.InputJsonValue;
  await prisma.appSetting.upsert({ where: { key: CHEQUE_PAYEES_KEY }, create: { key: CHEQUE_PAYEES_KEY, value }, update: { value } });
}

/** The signed-in user, if they may write checks (Accounting, Payment Approver, admin). */
export async function chequeWriter() {
  const user = await getCurrentUser();
  if (!user) return null;
  const roles = await getWorkflowRoles();
  const ok = canWriteCheques({
    admin: isAdmin(user),
    accounting: userHasWorkflowRole(roles, user.id, "accounting"),
    paymentApprover: userHasWorkflowRole(roles, user.id, "payment_approver"),
  });
  return ok ? user : null;
}
