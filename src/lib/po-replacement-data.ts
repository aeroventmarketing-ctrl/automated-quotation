/** Replacement cases (lib/po-replacement) — one AppSetting row each, `po-replace:<id>`. */
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { coerceReplacement, PO_REPLACE_PREFIX, type PoReplacement } from "@/lib/po-replacement";

export async function listReplacements(): Promise<PoReplacement[]> {
  const rows = await prisma.appSetting.findMany({ where: { key: { startsWith: PO_REPLACE_PREFIX } } });
  return rows
    .map((r) => coerceReplacement(r.value))
    .filter((c): c is PoReplacement => c != null)
    .sort((a, b) => b.raised.at.localeCompare(a.raised.at));
}

export async function getReplacement(id: string, tx: Prisma.TransactionClient = prisma): Promise<PoReplacement | null> {
  const row = await tx.appSetting.findUnique({ where: { key: PO_REPLACE_PREFIX + id } });
  return row ? coerceReplacement(row.value) : null;
}

export async function putReplacement(c: PoReplacement, tx: Prisma.TransactionClient = prisma): Promise<void> {
  const value = c as unknown as Prisma.InputJsonValue;
  await tx.appSetting.upsert({ where: { key: PO_REPLACE_PREFIX + c.id }, create: { key: PO_REPLACE_PREFIX + c.id, value }, update: { value } });
}
