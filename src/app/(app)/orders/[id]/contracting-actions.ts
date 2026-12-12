"use server";

import { randomUUID } from "crypto";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { getCurrentUser, isAdmin } from "@/lib/auth";
import { getWorkflowRoles, userHasWorkflowRole, type WorkflowRoleKey } from "@/lib/workflow-roles";
import { logActivity } from "@/lib/activity-log";
import { formatCurrency } from "@/lib/utils";
import { applyContractingStep, canKeepContracting, readContracting, type ContractingStep } from "@/lib/order-contracting";

export type ContractingResult = { ok: true } | { ok: false; error: string };

/**
 * Tick / untick Contracting, or add / edit / remove a manpower payroll entry
 * (lib/order-contracting). Admin, Payment Approver or Accounting.
 *
 * Written with `jsonb_set` on the one `contracting` key, guarded by the record it
 * was read in, so it neither undoes a workflow step saved a moment earlier nor
 * loses another person's payroll entry: if the record moved meanwhile, nothing is
 * written and the person is told to look again.
 */
export async function contractingStep(quotationId: string, step: ContractingStep): Promise<ContractingResult> {
  try {
    const user = await getCurrentUser();
    if (!user) return { ok: false, error: "Please sign in again." };
    const roles = await getWorkflowRoles();
    const allowed = canKeepContracting({
      admin: isAdmin(user),
      paymentApprover: userHasWorkflowRole(roles, user.id, "payment_approver" as WorkflowRoleKey),
      accounting: userHasWorkflowRole(roles, user.id, "accounting" as WorkflowRoleKey),
    });
    if (!allowed) return { ok: false, error: "Only Accounting, the Payment Approver or an admin can do this." };

    const q = await prisma.quotation.findUnique({ where: { id: quotationId }, select: { id: true, quoteNumber: true, classification: true } });
    if (!q) return { ok: false, error: "Order not found." };

    const prevRaw = (q.classification as Record<string, unknown> | null)?.contracting ?? null;
    const current = readContracting(q.classification);
    const next = applyContractingStep(current, step, { byName: user.name, at: new Date().toISOString(), newId: randomUUID() });
    if (typeof next === "string") return { ok: false, error: next };
    if (next === current) return { ok: true };

    const n = await prisma.$executeRaw`
      update "Quotation"
      set "classification" = jsonb_set(coalesce("classification", '{}'::jsonb), '{contracting}', ${JSON.stringify(next)}::jsonb, true)
      where "id" = ${quotationId}
        and coalesce("classification" -> 'contracting', 'null'::jsonb) = ${JSON.stringify(prevRaw)}::jsonb`;
    if (n === 0) return { ok: false, error: "Someone changed this order's payroll just now — refresh and look again." };

    const summary =
      step.kind === "set"
        ? `${step.enabled ? "Ticked" : "Unticked"} Contracting`
        : step.kind === "remove"
          ? `Removed a manpower payroll entry (${current.payroll.find((e) => e.id === step.id)?.description ?? ""})`
          : `${step.kind === "add" ? "Added" : "Edited"} manpower payroll — ${step.description.trim()} · ${formatCurrency(step.amount, "PHP")}`;
    await logActivity(user, {
      action: `order.contracting.${step.kind}`,
      category: "order",
      summary: `${summary} — ${q.quoteNumber}`,
      entity: "order",
      entityId: quotationId,
      href: `/orders/${quotationId}#phase-1`,
    });
    revalidatePath(`/orders/${quotationId}`);
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Couldn't save the change." };
  }
}
