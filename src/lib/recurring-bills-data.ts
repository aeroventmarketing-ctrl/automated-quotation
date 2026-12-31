/** Recurring bills (lib/recurring-bills) — one AppSetting row each, `recurring-bill:<id>`. */
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { BILL_PREFIX, coerceBill, type RecurringBill } from "@/lib/recurring-bills";

export async function loadBills(): Promise<RecurringBill[]> {
  const rows = await prisma.appSetting.findMany({ where: { key: { startsWith: BILL_PREFIX } } });
  return rows
    .map((r) => coerceBill(r.value))
    .filter((b): b is RecurringBill => b != null)
    .sort((a, b) => a.category.localeCompare(b.category) || a.dueDay - b.dueDay || a.name.localeCompare(b.name));
}

export async function getBill(id: string): Promise<RecurringBill | null> {
  const row = await prisma.appSetting.findUnique({ where: { key: BILL_PREFIX + id } });
  return row ? coerceBill(row.value) : null;
}

export async function putBill(b: RecurringBill): Promise<void> {
  const value = b as unknown as Prisma.InputJsonValue;
  await prisma.appSetting.upsert({ where: { key: BILL_PREFIX + b.id }, create: { key: BILL_PREFIX + b.id, value }, update: { value } });
}
