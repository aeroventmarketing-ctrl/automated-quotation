import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { formatPoNumber } from "@/lib/purchase-order";

/**
 * Next running Purchase Order number: PO-AFBM<year><7-digit seq>, from the
 * `po_counter` AppSetting. Shared by the purchase-order actions and the
 * replacement PO (lib/po-replacement), so both draw from the one sequence.
 * A plain module (not a "use server" file), so it can't be called from a browser.
 */
export async function nextPoNo(): Promise<string> {
  const KEY = "po_counter";
  const year = new Date().getFullYear();
  return prisma.$transaction(async (tx) => {
    const row = await tx.appSetting.findUnique({ where: { key: KEY } });
    const last = Number((row?.value as { last?: unknown } | null)?.last ?? 0) || 0;
    const next = last + 1;
    await tx.appSetting.upsert({
      where: { key: KEY },
      create: { key: KEY, value: { last: next } as Prisma.InputJsonValue },
      update: { value: { last: next } as Prisma.InputJsonValue },
    });
    return formatPoNumber(next, year);
  });
}
