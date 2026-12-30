"use server";

import { randomUUID } from "crypto";
import { revalidatePath } from "next/cache";
import { logActivity } from "@/lib/activity-log";
import { getSuppliers } from "@/lib/suppliers";
import { chequeWords, isYmd, type WrittenCheque } from "@/lib/cheque";
import { chequeWriter, getCheque, getSavedPayees, putCheque, savePayees, CHEQUE_PREFIX } from "@/lib/cheque-data";
import { prisma } from "@/lib/db";

export type ChequeResult = { ok: true; id: string } | { ok: false; error: string };

export interface ChequeInput {
  id?: string;
  payee: string;
  checkNo: string;
  dateYMD: string;
  amount: number;
  /** Written from a PO: its anchor request and number. */
  prId?: string;
  poNumber?: string;
}

/**
 * Save a check written with the check writer (new, or an edit of a saved one).
 * Only records it: attaching the check photo on the PO, and with it the
 * purchasing chain, is unchanged. A payee who isn't a supplier is remembered
 * for the next check.
 */
export async function saveCheque(input: ChequeInput): Promise<ChequeResult> {
  try {
    const user = await chequeWriter();
    if (!user) return { ok: false, error: "Only Accounting, the Payment Approver or an admin can write checks." };
    const payee = (input.payee ?? "").trim().replace(/\s+/g, " ");
    if (!payee) return { ok: false, error: "Enter the payee's name." };
    if (payee.length > 120) return { ok: false, error: "Keep the payee under 120 characters." };
    if (!isYmd(input.dateYMD ?? "")) return { ok: false, error: "Pick the check date." };
    const amount = Math.round(Number(input.amount) * 100) / 100;
    if (!(amount > 0) || amount >= 1e12) return { ok: false, error: "Enter the amount." };
    const checkNo = (input.checkNo ?? "").trim().slice(0, 40);

    const now = new Date().toISOString();
    const prev = input.id ? await getCheque(input.id) : null;
    if (input.id && !prev) return { ok: false, error: "That check is no longer saved." };
    const c: WrittenCheque = {
      id: prev?.id ?? randomUUID(),
      payee,
      checkNo,
      dateYMD: input.dateYMD,
      amount,
      words: chequeWords(amount),
      ...((prev?.prId ?? input.prId) ? { prId: prev?.prId ?? input.prId } : {}),
      ...((prev?.poNumber ?? input.poNumber) ? { poNumber: prev?.poNumber ?? input.poNumber } : {}),
      byName: prev?.byName ?? user.name ?? "",
      at: prev?.at ?? now,
      ...(prev ? { editedByName: user.name ?? "", editedAt: now } : {}),
    };
    await putCheque(c);

    const suppliers = await getSuppliers().catch(() => []);
    const known = new Set(suppliers.map((s) => s.company.trim().toLowerCase()));
    if (!known.has(payee.toLowerCase())) {
      const saved = await getSavedPayees();
      if (!saved.some((s) => s.toLowerCase() === payee.toLowerCase())) await savePayees([...saved, payee]);
    }

    await logActivity(user, {
      action: prev ? "cheque.edited" : "cheque.written",
      category: "purchase",
      summary: `${prev ? "Edited" : "Wrote"} check${checkNo ? ` #${checkNo}` : ""} to ${payee} — ₱${amount.toLocaleString("en-PH", { minimumFractionDigits: 2 })}${c.poNumber ? ` (${c.poNumber})` : ""}`,
      entity: "cheque",
      entityId: c.id,
      href: "/checks",
    });
    revalidatePath("/checks");
    revalidatePath("/purchasing");
    return { ok: true, id: c.id };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Could not save the check." };
  }
}

export async function deleteCheque(id: string): Promise<ChequeResult> {
  try {
    const user = await chequeWriter();
    if (!user) return { ok: false, error: "Only Accounting, the Payment Approver or an admin can remove a check." };
    const c = await getCheque(id);
    if (!c) return { ok: false, error: "That check is no longer saved." };
    await prisma.appSetting.delete({ where: { key: CHEQUE_PREFIX + id } });
    await logActivity(user, {
      action: "cheque.removed",
      category: "purchase",
      summary: `Removed written check${c.checkNo ? ` #${c.checkNo}` : ""} to ${c.payee}`,
      entity: "cheque",
      entityId: id,
      href: "/checks",
    });
    revalidatePath("/checks");
    revalidatePath("/purchasing");
    return { ok: true, id };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Could not remove the check." };
  }
}

/** Forget a remembered payee (not a supplier — those come from the supplier list). */
export async function forgetPayee(name: string): Promise<ChequeResult> {
  const user = await chequeWriter();
  if (!user) return { ok: false, error: "Only Accounting, the Payment Approver or an admin can do that." };
  const saved = await getSavedPayees();
  await savePayees(saved.filter((s) => s.toLowerCase() !== name.trim().toLowerCase()));
  revalidatePath("/checks");
  return { ok: true, id: name };
}
