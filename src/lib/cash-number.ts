import { Prisma } from "@prisma/client";

/** Claim the next cash-voucher number — a plain 7-digit sequence, e.g. "0000810"
 *  (matches AeroVent's physical cash-voucher pad). Shared by the Cash Requests
 *  page and the cash months of an installment plan. */
export async function nextCashNumber(tx: Prisma.TransactionClient): Promise<string> {
  const KEY = "cash_request_counter";
  const row = await tx.appSetting.findUnique({ where: { key: KEY } });
  const cur = typeof (row?.value as { n?: unknown } | null)?.n === "number" ? (row!.value as { n: number }).n : 0;
  const n = cur + 1;
  await tx.appSetting.upsert({
    where: { key: KEY },
    create: { key: KEY, value: { n } as Prisma.InputJsonValue },
    update: { value: { n } as Prisma.InputJsonValue },
  });
  return String(n).padStart(7, "0");
}
