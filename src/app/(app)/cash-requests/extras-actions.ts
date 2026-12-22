"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { getCurrentUser, isAdmin } from "@/lib/auth";
import { getWorkflowRoles, userHasWorkflowRole, type WorkflowRoleKey } from "@/lib/workflow-roles";
import { logActivity } from "@/lib/activity-log";
import { refuse, done, type ActionResult } from "@/lib/action-result";
import { coerceCashLines, type CashRequestStatus } from "@/lib/cash-request";
import {
  canAddCashExtras, canRemoveCashPhoto, cashExtrasKey, cashUploadPrefix, coerceCashExtras, type CashExtras, type CashLinePhoto,
} from "@/lib/cash-request-extras";
import type { SupplierPayment, SupplierPaymentProof } from "@/lib/supplier-payments";

/**
 * Row photos and supplier payments on a Cash Request (lib/cash-request-extras).
 * A record only — no status, step or amount moves.
 */
type Who = { id: string; name: string; admin: boolean };
type Loaded = { who: Who; cr: { id: string; number: string; lines: unknown; purpose: string }; extras: CashExtras; updatedAt: Date | null };

async function load(id: string): Promise<Loaded | string> {
  const user = await getCurrentUser();
  if (!user) return "Please sign in again.";
  const cr = await prisma.cashRequest.findUnique({ where: { id }, select: { id: true, number: true, status: true, requestedById: true, lines: true, purpose: true } });
  if (!cr) return "Cash request not found.";
  const roles = await getWorkflowRoles();
  const has = (r: string) => userHasWorkflowRole(roles, user.id, r as WorkflowRoleKey);
  const who = { admin: isAdmin(user), accounting: has("accounting"), paymentApprover: has("payment_approver"), isRequestor: cr.requestedById === user.id };
  if (!canAddCashExtras(who, cr.status as CashRequestStatus)) {
    return who.admin || who.accounting || who.paymentApprover || who.isRequestor
      ? "Photos and payments can only be added while the request is Pending, Approved or Budgeted."
      : "Only the requestor, Accounting, the Payment Approver or an admin can do this.";
  }
  const row = await prisma.appSetting.findUnique({ where: { key: cashExtrasKey(id) } });
  return { who: { id: user.id, name: user.name, admin: who.admin }, cr, extras: coerceCashExtras(row?.value, id), updatedAt: row?.updatedAt ?? null };
}

/** Save guarded on the version read, so two people adding at once can't overwrite each other. */
async function save(l: Loaded, next: CashExtras, summary: string): Promise<ActionResult> {
  const value = next as unknown as Prisma.InputJsonValue;
  const key = cashExtrasKey(l.cr.id);
  if (l.updatedAt) {
    const n = await prisma.appSetting.updateMany({ where: { key, updatedAt: l.updatedAt }, data: { value } });
    if (n.count === 0) return refuse("Someone changed this request just now — refresh and try again.");
  } else {
    try {
      await prisma.appSetting.create({ data: { key, value } });
    } catch {
      return refuse("Someone changed this request just now — refresh and try again.");
    }
  }
  await logActivity({ id: l.who.id, name: l.who.name }, {
    action: "cash.request.extras",
    category: "cash",
    summary: `Cash request ${l.cr.number}: ${summary}`,
    entity: "cash",
    entityId: l.cr.id,
    href: `/cash-requests?id=${l.cr.id}`,
  });
  revalidatePath("/cash-requests");
  return done;
}

const peso = (n: number) => "₱" + n.toLocaleString("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const rowText = (cr: Loaded["cr"], line: number) => {
  const lines = coerceCashLines(cr.lines);
  return lines.length ? lines[line]?.description || `Line ${line + 1}` : cr.purpose;
};

// --- Row photos ------------------------------------------------------------------------

export async function attachCashLinePhotos(id: string, line: number, docs: { path: string; name: string; uploadedAt: string }[]): Promise<ActionResult> {
  const l = await load(id);
  if (typeof l === "string") return refuse(l);
  const rows = Math.max(1, coerceCashLines(l.cr.lines).length);
  if (!Number.isInteger(line) || line < 0 || line >= rows) return refuse("That row isn't on the request any more — refresh the page.");
  const prefix = cashUploadPrefix(id);
  const good = docs.filter((d) => typeof d.path === "string" && d.path.startsWith(prefix));
  if (good.length === 0) return refuse("Choose a photo to attach.");
  const lineText = rowText(l.cr, line);
  const added: CashLinePhoto[] = good.map((d) => ({
    id: randomUUID(), line, lineText, path: d.path, name: (d.name || "photo").slice(0, 200), uploadedAt: d.uploadedAt || new Date().toISOString(), byId: l.who.id, byName: l.who.name,
  }));
  return save(l, { ...l.extras, photos: [...l.extras.photos, ...added] }, `${added.length} photo${added.length === 1 ? "" : "s"} attached to “${lineText}”`);
}

export async function removeCashLinePhoto(id: string, photoId: string): Promise<ActionResult> {
  const l = await load(id);
  if (typeof l === "string") return refuse(l);
  const p = l.extras.photos.find((x) => x.id === photoId);
  if (!p) return refuse("That photo is already gone — refresh the page.");
  if (!canRemoveCashPhoto(p, l.who)) return refuse("Only whoever attached the photo, or an admin, can remove it.");
  return save(l, { ...l.extras, photos: l.extras.photos.filter((x) => x.id !== photoId) }, `photo “${p.name}” removed from “${p.lineText}” (attached by ${p.byName})`);
}

// --- Payments to supplier ----------------------------------------------------------------

type PaymentInput = { amount: number; date: string; note?: string; proof?: SupplierPaymentProof | null };

function readPayment(id: string, input: PaymentInput): Omit<SupplierPayment, "id" | "byName" | "at"> | string {
  const amount = Math.round(Number(input.amount) * 100) / 100;
  if (!(amount > 0)) return "Enter the amount paid.";
  const date = String(input.date ?? "").slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return "Enter the date it was paid.";
  const proof = input.proof && typeof input.proof.path === "string" && input.proof.path.startsWith(cashUploadPrefix(id))
    ? { path: input.proof.path, name: input.proof.name || "proof", uploadedAt: input.proof.uploadedAt || new Date().toISOString() }
    : null;
  const note = input.note?.trim().slice(0, 500);
  return { amount, date, ...(note ? { note } : {}), proof };
}

export async function addCashSupplierPayment(id: string, input: PaymentInput): Promise<ActionResult> {
  const l = await load(id);
  if (typeof l === "string") return refuse(l);
  const p = readPayment(id, input);
  if (typeof p === "string") return refuse(p);
  const entry: SupplierPayment = { id: randomUUID(), ...p, byName: l.who.name, at: new Date().toISOString() };
  return save(l, { ...l.extras, payments: [...l.extras.payments, entry] }, `payment to supplier ${peso(entry.amount)} on ${entry.date}${entry.note ? ` — ${entry.note}` : ""}`);
}

export async function updateCashSupplierPayment(id: string, paymentId: string, input: PaymentInput): Promise<ActionResult> {
  const l = await load(id);
  if (typeof l === "string") return refuse(l);
  const was = l.extras.payments.find((x) => x.id === paymentId);
  if (!was) return refuse("That payment is gone — refresh the page.");
  const p = readPayment(id, input);
  if (typeof p === "string") return refuse(p);
  const next = { ...was, ...p, editedByName: l.who.name, editedAt: new Date().toISOString() };
  return save(
    l,
    { ...l.extras, payments: l.extras.payments.map((x) => (x.id === paymentId ? next : x)) },
    `payment to supplier corrected — ${peso(was.amount)} on ${was.date} → ${peso(next.amount)} on ${next.date}`,
  );
}

/** Deleting a payment is admin-only, as on a PO. */
export async function removeCashSupplierPayment(id: string, paymentId: string): Promise<ActionResult> {
  const l = await load(id);
  if (typeof l === "string") return refuse(l);
  if (!l.who.admin) return refuse("Only an admin can delete a payment.");
  const was = l.extras.payments.find((x) => x.id === paymentId);
  if (!was) return refuse("That payment is already gone — refresh the page.");
  return save(l, { ...l.extras, payments: l.extras.payments.filter((x) => x.id !== paymentId) }, `payment to supplier deleted — ${peso(was.amount)} on ${was.date} (recorded by ${was.byName})`);
}
