"use server";

import { randomUUID } from "crypto";
import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { getCurrentUser, isAdmin } from "@/lib/auth";
import { getWorkflowRoles, userHasWorkflowRole } from "@/lib/workflow-roles";
import { logActivity } from "@/lib/activity-log";
import { coercePurchaseOrder, type POLine } from "@/lib/purchase-order";
import { poMemberIds } from "@/lib/purchase-batch";
import { coerceReconciliation, isReconciled } from "@/lib/purchase-reconcile";
import { type PRStatus } from "@/lib/purchasing";
import { nextPoNo } from "@/lib/po-number";
import {
  canDecideReplacement,
  canRaiseAt,
  canRaiseReplacement,
  canSettleReplacementMoney,
  moneyTasks,
  remarkFor,
  replaceFigures,
  revisedLines,
  MONEY_LABEL,
  type PaidState,
  type PoReplacement,
  type ReplaceActor,
  type ReplaceMode,
} from "@/lib/po-replacement";
import { getReplacement, listReplacements, putReplacement } from "@/lib/po-replacement-data";

export type ReplaceResult = { ok: true } | { ok: false; error: string };
const fail = (error: string): ReplaceResult => ({ ok: false, error });
const peso = (n: number) => `₱${n.toLocaleString("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const todayYmd = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());

async function actor() {
  const user = await getCurrentUser();
  if (!user) return null;
  const roles = await getWorkflowRoles();
  const a: ReplaceActor = {
    admin: isAdmin(user),
    purchaser: userHasWorkflowRole(roles, user.id, "purchaser"),
    paymentApprover: userHasWorkflowRole(roles, user.id, "payment_approver"),
    accounting: userHasWorkflowRole(roles, user.id, "accounting"),
  };
  const role = a.admin ? "Admin" : a.paymentApprover ? "Payment Approver" : a.purchaser ? "Purchaser" : a.accounting ? "Accounting" : "";
  return { user, a, role };
}

function revalidate(quotationIds: (string | null)[]) {
  revalidatePath("/purchasing");
  for (const q of new Set(quotationIds.filter((x): x is string => !!x))) revalidatePath(`/orders/${q}`);
}

export interface RaiseInput {
  prId: string;
  removedIdx: number[];
  mode: ReplaceMode;
  paid: PaidState;
  reason: string;
  lines: { description: string; qty: string; unit: string; unitPrice: string }[];
  supplier?: { company: string; attention: string; address: string };
  ewtPct: number;
  ewtMode: "percent" | "amount";
  ewtAmount: number;
  remarks: string;
}

const cleanLines = (lines: RaiseInput["lines"]): POLine[] =>
  (lines ?? [])
    .map((l) => ({ description: String(l.description ?? "").trim(), qty: String(l.qty ?? "").trim(), unit: String(l.unit ?? "").trim(), unitPrice: String(l.unitPrice ?? "").replace(/,/g, "").trim() }))
    .filter((l) => l.description);

/** The Purchaser (or the Payment Approver / an admin): these lines can't be supplied — here is the replacement. */
export async function raiseReplacement(input: RaiseInput): Promise<ReplaceResult> {
  try {
    const me = await actor();
    if (!me || !canRaiseReplacement(me.a)) return fail("Only the Purchaser, the Payment Approver or an admin can report an item not available.");
    const pr = await prisma.purchaseRequest.findUnique({ where: { id: input.prId } });
    if (!pr) return fail("Purchase request not found.");
    const po = coercePurchaseOrder(pr.po);
    if (!po) return fail("There's no purchase order on this request.");
    if (!canRaiseAt(pr.status as PRStatus)) return fail("Only a budgeted PO that hasn't been bought yet can have a replacement.");
    if (isReconciled(coerceReconciliation(pr.reconciliation))) return fail("This PO is already reconciled.");
    const open = (await listReplacements()).find((c) => c.prId === pr.id && c.status === "proposed");
    if (open) return fail("This PO already has a replacement waiting for approval.");

    const removedIdx = [...new Set(input.removedIdx ?? [])].filter((i) => Number.isInteger(i) && i >= 0 && i < po.lines.length).sort((a, b) => a - b);
    if (removedIdx.length === 0) return fail("Tick the item(s) that are not available.");
    const reason = (input.reason ?? "").trim();
    if (!reason) return fail("Say what the supplier said (e.g. out of stock).");
    if (reason.length > 300) return fail("Keep the reason under 300 characters.");
    const lines = cleanLines(input.lines);
    const mode: ReplaceMode = input.mode === "same_supplier" ? "same_supplier" : "other_supplier";
    for (const l of lines) if (!(Number(l.qty) > 0) || !(Number(l.unitPrice) >= 0) || l.unitPrice === "") return fail(`Give "${l.description}" a quantity and a unit price.`);
    let supplier: PoReplacement["supplier"];
    if (mode === "other_supplier") {
      if (lines.length === 0) return fail("Add what will be bought from the other supplier.");
      const company = (input.supplier?.company ?? "").trim();
      if (!company) return fail("Name the other supplier.");
      if (company.toLowerCase() === po.supplier.company.trim().toLowerCase()) return fail("That's the same supplier — choose “Same supplier — another item”.");
      supplier = { company, attention: (input.supplier?.attention ?? "").trim(), address: (input.supplier?.address ?? "").trim() };
    }
    const paid: PaidState = input.paid === "cash_released" || input.paid === "check_issued" ? input.paid : "not_released";
    const ewt = mode === "same_supplier"
      ? { ewtPct: po.ewtPct, ewtMode: po.ewtMode, ewtAmount: po.ewtAmount }
      : { ewtPct: Math.min(100, Math.max(0, Number(input.ewtPct) || 0)), ewtMode: input.ewtMode === "amount" ? ("amount" as const) : ("percent" as const), ewtAmount: Math.max(0, Number(input.ewtAmount) || 0) };
    const f = replaceFigures(po, removedIdx, mode, { lines, ...ewt });

    const c: PoReplacement = {
      id: randomUUID(),
      prId: pr.id,
      memberIds: poMemberIds(pr.po).length ? poMemberIds(pr.po) : [pr.id],
      poNumber: po.poNumber,
      originalSupplier: po.supplier.company,
      mode,
      paid,
      reason,
      removed: removedIdx.map((index) => ({ index, line: po.lines[index] })),
      lines,
      ...(supplier ? { supplier } : {}),
      ...ewt,
      remarks: (input.remarks ?? "").trim().slice(0, 500),
      oldNet: f.oldNet,
      freed: f.freed,
      newNet: f.newNet,
      status: "proposed",
      raised: { byName: me.user.name, byId: me.user.id, role: me.role, at: new Date().toISOString() },
    };
    await putReplacement(c);
    await logActivity(me.user, {
      action: "purchase.replacement_raised",
      category: "purchase",
      summary: `${po.poNumber}: ${c.removed.map((r) => r.line.description).join(", ")} not available — ${mode === "same_supplier" ? "another item from the same supplier" : `buy from ${supplier?.company}`} (${peso(f.newNet)} vs ${peso(f.freed)}). Awaiting the Payment Approver.`,
      entity: "purchase",
      entityId: pr.id,
      href: `/purchasing?req=${pr.id}`,
    });
    revalidate([pr.quotationId]);
    return { ok: true };
  } catch (e) {
    return fail(e instanceof Error ? e.message : "Could not save.");
  }
}

/**
 * The Payment Approver / an admin approves (or turns down) a replacement.
 * Approving: the unavailable lines come off the original PO (every request on a
 * combined PO) and its remarks say so; same supplier → the substitutes go on as
 * Revision n; another supplier → a new linked request with its own PO number.
 */
export async function decideReplacement(id: string, approve: boolean, note: string): Promise<ReplaceResult> {
  try {
    const me = await actor();
    if (!me || !canDecideReplacement(me.a)) return fail("Only the Payment Approver or an admin can approve a replacement.");
    const c = await getReplacement(id);
    if (!c) return fail("That replacement is no longer saved.");
    if (c.status !== "proposed") return fail("That replacement has already been decided.");
    const why = (note ?? "").trim().slice(0, 300);
    const stamp = { byName: me.user.name, byId: me.user.id, role: me.role, at: new Date().toISOString(), ...(why ? { note: why } : {}) };

    const pr = await prisma.purchaseRequest.findUnique({ where: { id: c.prId } });
    if (!pr) return fail("The original purchase request is gone.");

    if (!approve) {
      if (!why) return fail("Say why it's turned down.");
      await putReplacement({ ...c, status: "rejected", decision: stamp });
      await logActivity(me.user, { action: "purchase.replacement_rejected", category: "purchase", summary: `${c.poNumber}: replacement turned down — ${why}`, entity: "purchase", entityId: c.prId, href: `/purchasing?req=${c.prId}` });
      revalidate([pr.quotationId]);
      return { ok: true };
    }

    const po = coercePurchaseOrder(pr.po);
    if (!po) return fail("The original PO is gone.");
    if (!canRaiseAt(pr.status as PRStatus)) return fail("The original PO has moved on (bought, or no longer budgeted) — turn this down and raise it again if still needed.");
    for (const r of c.removed) {
      const now = po.lines[r.index];
      if (!now || now.description !== r.line.description || now.qty !== r.line.qty || now.unitPrice !== r.line.unitPrice) {
        return fail("The original PO's lines changed since this was raised — turn this down and raise it again.");
      }
    }
    const removedIdx = c.removed.map((r) => r.index);
    const f = replaceFigures(po, removedIdx, c.mode, { lines: c.lines, ewtPct: c.ewtPct, ewtMode: c.ewtMode, ewtAmount: c.ewtAmount });
    const all = await listReplacements();
    const revision = c.mode === "same_supplier" ? all.filter((x) => x.prId === c.prId && x.mode === "same_supplier" && x.status === "approved").length + 1 : undefined;
    const newPoNumber = c.mode === "other_supplier" ? await nextPoNo() : undefined;
    const decided: PoReplacement = {
      ...c,
      status: "approved",
      decision: stamp,
      oldNet: f.oldNet,
      freed: f.freed,
      newNet: f.newNet,
      ...(revision ? { revision } : {}),
      ...(newPoNumber ? { newPoNumber } : {}),
      money: moneyTasks(c.paid, f),
    };
    const remark = remarkFor(decided, me.user.name, todayYmd());
    const raw = pr.po as Record<string, unknown>;
    const originalPo = {
      ...raw,
      lines: revisedLines(po.lines, removedIdx, c.mode, c.lines),
      remarks: [po.remarks, remark].filter(Boolean).join("\n"),
    };
    const memberIds = poMemberIds(pr.po).length ? poMemberIds(pr.po) : [pr.id];
    const now = new Date();

    await prisma.$transaction(async (tx) => {
      for (const mid of memberIds) {
        await tx.purchaseRequest.update({ where: { id: mid }, data: { po: originalPo as unknown as Prisma.InputJsonObject } });
      }
      if (c.mode === "other_supplier" && c.supplier && newPoNumber) {
        const log = (pr.chainLog && typeof pr.chainLog === "object" ? pr.chainLog : {}) as Record<string, unknown>;
        const approvePo = { byName: me.user.name, at: now.toISOString(), role: me.role };
        // Cash already with the Purchaser: the replacement is bought with it, so it
        // starts where the original is (its voucher / cash steps are the original's).
        // Otherwise it goes through its own voucher and check, from approved.
        const fundedByOriginal = c.paid === "cash_released";
        const created = await tx.purchaseRequest.create({
          data: {
            quotationId: pr.quotationId,
            kind: pr.kind,
            stockItemId: pr.stockItemId,
            mrfId: pr.mrfId,
            dept: pr.dept,
            items: c.lines.map((l) => `${l.description} x ${l.qty}${l.unit ? ` ${l.unit}` : ""}`) as Prisma.InputJsonValue,
            note: `Replacement for ${c.poNumber} (${c.originalSupplier}) — ${c.reason}`,
            purchaseDueAt: pr.purchaseDueAt,
            createdById: c.raised.byId ?? me.user.id,
            createdByName: c.raised.byName,
            ...(fundedByOriginal
              ? {
                  status: pr.status,
                  chainLog: { ...log, approve_po: log.approve_po ?? approvePo } as Prisma.InputJsonValue,
                  decidedById: pr.decidedById,
                  decidedByName: pr.decidedByName,
                  decidedAt: pr.decidedAt,
                  voucherByName: pr.voucherByName,
                  voucherAt: pr.voucherAt,
                  voucherRef: pr.voucherRef,
                }
              : {
                  status: "APPROVED" as const,
                  chainLog: { approve_po: approvePo } as Prisma.InputJsonValue,
                  decidedById: me.user.id,
                  decidedByName: me.user.name,
                  decidedAt: now,
                }),
            po: {
              poNumber: newPoNumber,
              date: now.toISOString(),
              supplier: c.supplier,
              lines: c.lines,
              ewtPct: c.ewtPct,
              ewtMode: c.ewtMode,
              ewtAmount: c.ewtAmount,
              remarks: [c.remarks, `Replacement for ${c.poNumber}.`].filter(Boolean).join("\n"),
              createdByName: c.raised.byName,
              createdAt: now.toISOString(),
            } as unknown as Prisma.InputJsonObject,
          },
        });
        decided.newPrId = created.id;
      }
      await putReplacement(decided, tx);
    });

    await logActivity(me.user, {
      action: "purchase.replacement_approved",
      category: "purchase",
      summary:
        c.mode === "same_supplier"
          ? `${c.poNumber} Revision ${revision}: ${c.removed.map((r) => r.line.description).join(", ")} replaced — PO now ${peso(f.originalAfter)}`
          : `${c.poNumber}: ${c.removed.map((r) => r.line.description).join(", ")} not supplied — Replacement ${newPoNumber} to ${c.supplier?.company} (${peso(f.newNet)})`,
      entity: "purchase",
      entityId: decided.newPrId ?? c.prId,
      href: `/purchasing?req=${decided.newPrId ?? c.prId}`,
    });
    revalidate([pr.quotationId]);
    return { ok: true };
  } catch (e) {
    return fail(e instanceof Error ? e.message : "Could not approve.");
  }
}

/** Take back a replacement that's still waiting (whoever raised it, or an admin). */
export async function withdrawReplacement(id: string): Promise<ReplaceResult> {
  const me = await actor();
  if (!me) return fail("Unauthorized");
  const c = await getReplacement(id);
  if (!c || c.status !== "proposed") return fail("Only a replacement still waiting can be withdrawn.");
  if (!(me.a.admin || c.raised.byId === me.user.id)) return fail("Only whoever raised it, or an admin, can withdraw it.");
  await putReplacement({ ...c, status: "withdrawn", decision: { byName: me.user.name, byId: me.user.id, role: me.role, at: new Date().toISOString() } });
  revalidatePath("/purchasing");
  return { ok: true };
}

/** Accounting / the Payment Approver / an admin: top-up released, excess returned, original check voided. */
export async function settleReplacementMoney(id: string, index: number, note: string): Promise<ReplaceResult> {
  const me = await actor();
  if (!me || !canSettleReplacementMoney(me.a)) return fail("Only Accounting, the Payment Approver or an admin can do that.");
  const c = await getReplacement(id);
  if (!c || c.status !== "approved") return fail("That replacement isn't approved.");
  const task = c.money?.[index];
  if (!task) return fail("Nothing to settle there.");
  if (task.done) return fail("Already done.");
  const why = (note ?? "").trim().slice(0, 300);
  if (task.kind === "check_void" && !why) return fail("Say what was done with the check (voided, replaced with check no. …, credit memo …).");
  const money = c.money!.map((m, i) => (i === index ? { ...m, done: { byName: me.user.name, byId: me.user.id, role: me.role, at: new Date().toISOString(), ...(why ? { note: why } : {}) } } : m));
  await putReplacement({ ...c, money });
  await logActivity(me.user, {
    action: "purchase.replacement_money",
    category: "purchase",
    summary: `${c.poNumber}: ${MONEY_LABEL[task.kind].done} — ${peso(task.amount)}${why ? ` (${why})` : ""}`,
    entity: "purchase",
    entityId: c.prId,
    href: `/purchasing?req=${c.prId}`,
  });
  revalidatePath("/purchasing");
  return { ok: true };
}
