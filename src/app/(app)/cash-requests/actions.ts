"use server";

import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { getCurrentUser, isAdmin } from "@/lib/auth";
import { getWorkflowRoles, userHasWorkflowRole, workflowRoleLabel, type WorkflowRoleKey } from "@/lib/workflow-roles";
import { logActivity } from "@/lib/activity-log";
import {
  cashStep,
  coerceLiquidation,
  isLiquidated,
  canLiquidateAt,
  isCashCancellable,
  canCancelCashRequest,
  canRejectCashRequest,
  CASH_CATEGORIES,
  CASH_TYPE_KEYS,
  CASH_MAIN_ORDER,
  cashMainIndex,
  priorCashStatuses,
  coerceCashLines,
  cashBucket,
  cashCategoryLabel,
  type CashRequestStatus,
  type CashCategoryKey,
} from "@/lib/cash-request";
import { canEditCashDetails, cashEditKey, coerceCashEditRecord, diffCashDetails, CASH_EDIT_FIELD_LABEL, type CashDetails } from "@/lib/cash-request-edit";
import { refuse, done, type ActionResult } from "@/lib/action-result";
import { requestorDeptKey, requisitionDeptLabel, PRODUCTION_DEPTS, REQUISITION_DEPT_KEYS } from "@/lib/order-workflow";
import { round2 } from "@/lib/quote";
import { nextCashNumber } from "@/lib/cash-number";
import { BUDGET_LINE_LABEL, CASH_BUDGET_LINES, isBudgetLineKey, type BudgetLineKey } from "@/lib/budget";
import { loadCashBudgetLines, setCashBudgetLine } from "@/lib/budget-data";

const num = (s: unknown): number => {
  const n = Number(String(s ?? "").replace(/,/g, "").trim());
  return Number.isFinite(n) ? n : 0;
};

/**
 * Raise a cash request. Any authenticated staff member can request money; it
 * enters the chain at SUBMITTED for accounting to prepare the voucher. `amount`
 * defaults to the sum of the line breakdown when left blank.
 */
export async function createCashRequest(input: {
  purpose: string;
  category: string;
  dept?: string | null;
  amount?: string;
  lines?: { description: string; amount: string }[];
  note?: string;
  /** The Budget category (lib/budget) — required on a new request. */
  budgetLine?: string;
}): Promise<void> {
  const user = await getCurrentUser();
  if (!user) throw new Error("Unauthorized");

  const purpose = (input.purpose ?? "").trim();
  if (!purpose) throw new Error("Describe what the cash is for.");
  const category: CashCategoryKey = CASH_TYPE_KEYS.includes(input.category as CashCategoryKey) ? (input.category as CashCategoryKey) : "advance";
  const budgetLine = CASH_BUDGET_LINES.find((l) => l === input.budgetLine);
  if (!budgetLine) throw new Error("Pick the Budget category — what the money is spent on.");
  // The department is fixed to the requestor's own department (production head →
  // their line, everyone else → Office). Derived server-side so it can't be
  // changed from the client, and never blank. EXCEPTION: the Plant Manager and
  // the Warehouseman may target any of the 4 production departments (never
  // Office) — the client sends the chosen line, validated here.
  const assignments = await getWorkflowRoles();
  // Logistics may pick any of the 5 departments (incl. Office); the Plant Manager
  // and Warehouseman pick the 4 production departments (never Office).
  // Accounting, Purchaser, Technical Head and Logistics (and admins) may pick any
  // of the 5 departments (incl. Office); the Plant Manager and Warehouseman pick
  // the 4 production departments (never Office).
  const canPickAnyDept =
    isAdmin(user) ||
    userHasWorkflowRole(assignments, user.id, "accounting" as WorkflowRoleKey) ||
    userHasWorkflowRole(assignments, user.id, "logistics" as WorkflowRoleKey) ||
    userHasWorkflowRole(assignments, user.id, "purchaser" as WorkflowRoleKey) ||
    userHasWorkflowRole(assignments, user.id, "technical_head" as WorkflowRoleKey);
  const canPickProdDept =
    userHasWorkflowRole(assignments, user.id, "plant_manager" as WorkflowRoleKey) ||
    userHasWorkflowRole(assignments, user.id, "warehouse" as WorkflowRoleKey);
  const chosen =
    canPickAnyDept && REQUISITION_DEPT_KEYS.has(String(input.dept)) ? String(input.dept)
    : canPickProdDept && PRODUCTION_DEPTS.some((d) => d.key === input.dept) ? String(input.dept)
    : null;
  const dept = chosen ?? requestorDeptKey((role) => userHasWorkflowRole(assignments, user.id, role as WorkflowRoleKey));

  const lines = (input.lines ?? [])
    .map((l) => ({ description: String(l.description ?? "").trim(), amount: num(l.amount) }))
    .filter((l) => l.description !== "" || l.amount !== 0);
  const linesTotal = lines.reduce((a, l) => a + l.amount, 0);
  const amount = input.amount && input.amount.trim() !== "" ? num(input.amount) : linesTotal;
  if (amount <= 0) throw new Error("Enter the amount being requested (greater than zero).");

  const createdId = await prisma.$transaction(async (tx) => {
    const number = await nextCashNumber(tx);
    const created = await tx.cashRequest.create({
      data: {
        number,
        purpose,
        category,
        dept,
        amount: new Prisma.Decimal(amount.toFixed(2)),
        lines: lines as unknown as Prisma.InputJsonValue,
        status: "PENDING_APPROVAL", // Accounting approves/rejects the request first
        requestedById: user.id,
        requestedByName: user.name,
        note: input.note?.trim() || null,
      },
    });
    await setCashBudgetLine(created.id, budgetLine, user.name, tx);
    return created.id;
  });
  await logActivity(user, {
    action: "cash.request.submit",
    category: "cash",
    summary: `Cash request submitted: ${purpose} (₱${amount.toLocaleString("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}) · ${BUDGET_LINE_LABEL[budgetLine]}`,
    entity: "cash",
    entityId: createdId,
    href: `/cash-requests?id=${createdId}`,
  });
  revalidatePath("/cash-requests");
  revalidatePath("/budget");
}

async function loadOr404(id: string) {
  const pr = await prisma.cashRequest.findUnique({ where: { id } });
  if (!pr) throw new Error("Cash request not found");
  return pr;
}

/**
 * Advance a cash request one step along the chain: voucher (accounting) →
 * approve & release / reject (approver) → hand to requestor (accounting) →
 * confirm (requestor). Each step is gated by who may perform it.
 */
export async function advanceCashRequest(id: string, stepKey: string, note?: string): Promise<void> {
  const user = await getCurrentUser();
  if (!user) throw new Error("Unauthorized");
  const step = cashStep(stepKey);
  if (!step) throw new Error("Unknown step");

  const pr = await loadOr404(id);
  if (pr.status !== step.from) throw new Error("That step isn't available at the current status.");

  const admin = isAdmin(user);
  // Gate by who performs the step.
  if (!admin) {
    if (step.by === "requestor") {
      if (pr.requestedById !== user.id) throw new Error("Only the requestor can confirm they received the cash.");
    } else {
      const ok = userHasWorkflowRole(await getWorkflowRoles(), user.id, step.by as WorkflowRoleKey);
      if (!ok) throw new Error(`Only ${workflowRoleLabel(step.by)} or an admin can do this.`);
    }
  }

  const now = new Date();
  const data: Prisma.CashRequestUpdateInput = { status: step.to };
  switch (stepKey) {
    case "approve":
    case "reject_request":
      data.decidedByName = user.name;
      data.decidedAt = now;
      if (note) data.decisionNote = note;
      break;
    case "voucher":
      data.voucherByName = user.name;
      data.voucherAt = now;
      if (note) data.voucherRef = note;
      break;
    case "release":
      data.decidedByName = user.name;
      data.decidedAt = now;
      data.releasedByName = user.name;
      data.releasedAt = now;
      if (note) data.decisionNote = note;
      break;
    case "reject":
      data.decidedByName = user.name;
      data.decidedAt = now;
      if (note) data.decisionNote = note;
      break;
    case "disburse":
      data.disbursedByName = user.name;
      data.disbursedAt = now;
      break;
    case "confirm":
      data.receivedByName = user.name;
      data.receivedAt = now;
      break;
  }
  await prisma.cashRequest.update({ where: { id }, data });
  await logActivity(user, {
    action: `cash.${stepKey}`,
    category: "cash",
    summary: `${step.label} — cash request ${pr.number}`,
    entity: "cash",
    entityId: id,
    href: `/cash-requests?id=${id}`,
  });
  revalidatePath("/cash-requests");
}

/** Cancel a cash request (requestor before the voucher, or an admin any time up to settlement). */
/** Who is asking, as the rules in `lib/cash-request` want it. */
async function cashActorFor(userId: string, requestedById: string) {
  const user = await getCurrentUser();
  const assignments = await getWorkflowRoles();
  return {
    admin: !!user && isAdmin(user),
    accounting: userHasWorkflowRole(assignments, userId, "accounting"),
    paymentApprover: userHasWorkflowRole(assignments, userId, "payment_approver"),
    requestor: requestedById === userId,
  };
}

export async function cancelCashRequest(id: string): Promise<void> {
  const user = await getCurrentUser();
  if (!user) throw new Error("Unauthorized");
  const pr = await loadOr404(id);
  const status = pr.status as CashRequestStatus;
  if (!isCashCancellable(status)) throw new Error("This cash request can no longer be cancelled.");
  // The same rule the button is drawn from — Accounting in the Approved tab and
  // the Payment Approver in Budgeted, on top of the admin and the requestor.
  const actor = await cashActorFor(user.id, pr.requestedById);
  if (!canCancelCashRequest(status, actor)) {
    throw new Error("You can't cancel this cash request at its current stage.");
  }
  await prisma.cashRequest.update({ where: { id }, data: { status: "CANCELLED" } });
  await logActivity(user, {
    action: "cash.cancel", category: "cash",
    summary: `Cancelled cash request ${pr.number} — ${pr.purpose}`,
    entity: "cashRequest", entityId: id, href: "/cash-requests",
  });
  revalidatePath("/cash-requests");
}

/**
 * Reject a cash request whose cash has already been released — *"In cash
 * requests Budgeted Tab, add an option to cancel and reject for admin/payment
 * approver role."*
 *
 * Separate from the `reject` chain step at VOUCHER_READY, which is the ordinary
 * "no, don't pay this". By the Budgeted tab the voucher was approved and the
 * money left, so this is an unwinding rather than a decision — which is why the
 * reason is REQUIRED rather than optional. A reversal with no stated cause is
 * the one thing an auditor cannot work with.
 */
export async function rejectCashRequest(id: string, reason: string): Promise<void> {
  const user = await getCurrentUser();
  if (!user) throw new Error("Unauthorized");
  const pr = await loadOr404(id);
  const status = pr.status as CashRequestStatus;
  const actor = await cashActorFor(user.id, pr.requestedById);
  if (!canRejectCashRequest(status, actor)) {
    throw new Error("Only an admin or the Payment Approver can reject a released cash request.");
  }
  const why = (reason ?? "").trim();
  if (!why) throw new Error("Say why it is being rejected — it goes on the record.");
  await prisma.cashRequest.update({
    where: { id },
    data: {
      status: "REJECTED",
      // Appended, never overwritten: whatever the request already said about
      // itself is part of the story of why it was pulled back.
      note: [pr.note, `Rejected after release by ${user.name ?? "—"}: ${why}`].filter(Boolean).join("\n"),
    },
  });
  await logActivity(user, {
    action: "cash.reject_released", category: "cash",
    summary: `Rejected released cash request ${pr.number} — ${why}`,
    entity: "cashRequest", entityId: id, href: "/cash-requests",
  });
  revalidatePath("/cash-requests");
}

/**
 * Edit a cash request's details — purpose, type, department, amount, breakdown
 * lines and note — and record what changed in its edit history
 * (lib/cash-request-edit). Pending / Approved: admin, Payment Approver,
 * Accounting. Budgeted: admin, Payment Approver. Anything else: admin only.
 * The status never moves; an edit to what the printed voucher carries flags it
 * for a reprint. The P&L reads these rows on the fly, so an edited amount /
 * department is reflected immediately.
 */
export async function editCashRequest(id: string, input: {
  purpose: string;
  category?: string;
  dept?: string | null;
  amount?: string;
  lines?: { description: string; amount: string }[];
  note?: string;
  budgetLine?: string;
}): Promise<ActionResult> {
  try {
    const user = await getCurrentUser();
    if (!user) return refuse("Please sign in again.");
    const roles = await getWorkflowRoles();
    const pa = userHasWorkflowRole(roles, user.id, "payment_approver" as WorkflowRoleKey);
    const acct = userHasWorkflowRole(roles, user.id, "accounting" as WorkflowRoleKey);
    const pr = await prisma.cashRequest.findUnique({ where: { id } });
    if (!pr) return refuse("Cash request not found.");
    const status = pr.status as CashRequestStatus;
    if (!canEditCashDetails({ admin: isAdmin(user), paymentApprover: pa, accounting: acct }, status)) {
      const bucket = cashBucket(status);
      return refuse(
        bucket === "budgeted"
          ? "Once budgeted, only the Payment Approver or an admin can edit this request."
          : bucket === "pending" || bucket === "approved"
            ? "Only Accounting, the Payment Approver or an admin can edit this request."
            : "Only an admin can edit a rejected, cancelled or completed request.",
      );
    }
    const purpose = (input.purpose ?? "").trim();
    if (!purpose) return refuse("Describe what the cash is for.");
    const category = input.category ? (CASH_CATEGORIES.find((c) => c.key === input.category)?.key ?? pr.category) : pr.category;
    const dept = input.dept != null && REQUISITION_DEPT_KEYS.has(String(input.dept)) ? String(input.dept) : pr.dept;
    const lines = input.lines != null
      ? input.lines
          .map((l) => ({ description: String(l.description ?? "").trim(), amount: round2(num(l.amount)) }))
          .filter((l) => l.description !== "" || l.amount !== 0)
      : coerceCashLines(pr.lines);
    if (lines.some((l) => l.amount < 0)) return refuse("A breakdown line can't be negative.");
    const linesTotal = round2(lines.reduce((a, l) => a + l.amount, 0));
    const amount = input.amount != null && input.amount.trim() !== "" ? round2(num(input.amount)) : (lines.length ? linesTotal : Number(pr.amount));
    if (!(amount > 0)) return refuse("Enter the amount (greater than zero).");
    const note = input.note != null ? (input.note.trim() || null) : pr.note;
    const budgetBefore = (await loadCashBudgetLines([id])).get(id) ?? null;
    const budgetLine = input.budgetLine && isBudgetLineKey(input.budgetLine) && CASH_BUDGET_LINES.includes(input.budgetLine) ? input.budgetLine : budgetBefore;

    const details = (d: { purpose: string; category: string; budget: BudgetLineKey | null; dept: string | null; amount: number; lines: { description: string; amount: number }[]; note: string | null }): CashDetails => ({
      purpose: d.purpose,
      categoryLabel: cashCategoryLabel(d.category),
      budgetLabel: d.budget ? BUDGET_LINE_LABEL[d.budget] : "",
      deptLabel: d.dept ? requisitionDeptLabel(d.dept) : "",
      amount: d.amount,
      lines: d.lines,
      note: d.note ?? "",
    });
    const changes = diffCashDetails(
      details({ purpose: pr.purpose, category: pr.category, budget: budgetBefore, dept: pr.dept, amount: Number(pr.amount), lines: coerceCashLines(pr.lines), note: pr.note }),
      details({ purpose, category, budget: budgetLine, dept, amount, lines, note }),
    );
    if (changes.length === 0) return done;

    const byRole = isAdmin(user) ? "Admin" : pa ? workflowRoleLabel("payment_approver" as WorkflowRoleKey) : workflowRoleLabel("accounting" as WorkflowRoleKey);
    const entry = { at: new Date().toISOString(), byName: user.name, byRole, changes };
    await prisma.$transaction(async (tx) => {
      // Guard on the row as read, so two people editing at once can't silently
      // overwrite each other.
      const n = await tx.cashRequest.updateMany({
        where: { id, updatedAt: pr.updatedAt },
        data: {
          purpose,
          category,
          dept,
          amount: new Prisma.Decimal(amount.toFixed(2)),
          lines: lines as unknown as Prisma.InputJsonValue,
          note,
        },
      });
      if (n.count === 0) throw new Error("STALE");
      if (budgetLine && budgetLine !== budgetBefore) await setCashBudgetLine(id, budgetLine, user.name, tx);
      const key = cashEditKey(id);
      const row = await tx.appSetting.findUnique({ where: { key } });
      const rec = coerceCashEditRecord(row?.value);
      const value = { ...rec, history: [...rec.history, entry] } as unknown as Prisma.InputJsonValue;
      await tx.appSetting.upsert({ where: { key }, create: { key, value }, update: { value } });
    });
    await logActivity(user, {
      action: "cash.request.edit",
      category: "cash",
      summary: `Cash request ${pr.number} edited: ${changes.map((c) => `${CASH_EDIT_FIELD_LABEL[c.field]} ${c.from} → ${c.to}`).join(" · ")}`,
      entity: "cash",
      entityId: id,
      href: `/cash-requests?id=${id}`,
    });
    revalidatePath("/cash-requests");
    revalidatePath("/management");
    revalidatePath("/budget");
    return done;
  } catch (e) {
    if (e instanceof Error && e.message === "STALE") return refuse("Someone changed this request just now — refresh and try again.");
    throw e;
  }
}

/**
 * The cash voucher was printed (its Print button, or the browser's print) — a
 * voucher flagged for a reprint after an edit is up to date again.
 */
export async function markCashVoucherPrinted(id: string): Promise<void> {
  const user = await getCurrentUser();
  if (!user) return;
  const pr = await prisma.cashRequest.findUnique({ where: { id }, select: { id: true } });
  if (!pr) return;
  const key = cashEditKey(id);
  const row = await prisma.appSetting.findUnique({ where: { key } });
  // Only requests that were ever edited carry a record; nothing to clear otherwise.
  if (!row) return;
  const rec = coerceCashEditRecord(row.value);
  await prisma.appSetting.update({ where: { key }, data: { value: { ...rec, printedAt: new Date().toISOString() } as unknown as Prisma.InputJsonValue } });
  revalidatePath("/cash-requests");
}

/**
 * Admin: rewrite the liquidation's per-line breakdown (planned + actual) so an
 * already-recorded tally can be corrected — e.g. figures were logged against the
 * wrong lines. Recomputes the total spent from the edited actuals but leaves the
 * request at its current stage (a Settled request stays Settled — this is an
 * in-place correction, not a re-liquidation). Because the numbers are now typed
 * by hand, the tally is no longer treated as receipt-verified.
 */
export async function adminEditCashLiquidationLines(
  id: string,
  lines: { description: string; budgetAmount: string; actualAmount: string }[],
): Promise<void> {
  const user = await getCurrentUser();
  if (!user) throw new Error("Unauthorized");
  if (!isAdmin(user)) throw new Error("Only an admin can edit the liquidation breakdown.");
  const pr = await loadOr404(id);
  const cur = coerceLiquidation(pr.liquidation);
  if (!isLiquidated(cur)) throw new Error("This cash hasn't been liquidated yet — record the spend first.");

  const clean = (lines ?? []).map((l) => ({
    description: String(l.description ?? ""),
    budgetAmount: num(l.budgetAmount),
    actualAmount: num(l.actualAmount),
  }));
  if (clean.length === 0) throw new Error("Keep at least one line.");
  const actualSpent = round2(clean.reduce((a, l) => a + l.actualAmount, 0));

  const next = {
    ...cur,
    lines: clean,
    actualSpent,
    // Hand-corrected by an admin — the figures no longer come straight from an
    // AI-read receipt, so drop the receipt-verified claim.
    aiVerified: false,
    // Stamp the admin tally. An admin is an authorised manual-tally role, so once
    // they've tallied it the voucher drops off the "Reconciled by hand" oversight
    // list (see manual-reconciliations.ts).
    adminTally: { byName: user.name, role: "Admin", at: new Date().toISOString() },
  };
  await prisma.cashRequest.update({
    where: { id },
    data: { liquidation: next as unknown as Prisma.InputJsonValue },
  });
  revalidatePath("/cash-requests");
  revalidatePath("/management");
}

/** Admin: permanently delete a cash request on any status. */
export async function adminDeleteCashRequest(id: string): Promise<void> {
  const user = await getCurrentUser();
  if (!user) throw new Error("Unauthorized");
  if (!isAdmin(user)) throw new Error("Only an admin can delete a cash request.");
  await loadOr404(id);
  await prisma.cashRequest.delete({ where: { id } });
  revalidatePath("/cash-requests");
  revalidatePath("/management");
}

// --- Liquidation ------------------------------------------------------------

/** Which finance role the actor is acting in (for the stamp), if any. */
async function financeRole(userId: string, roles: WorkflowRoleKey[]): Promise<WorkflowRoleKey | undefined> {
  const assignments = await getWorkflowRoles();
  return roles.find((r) => userHasWorkflowRole(assignments, userId, r));
}

/**
 * Record the liquidation of the released cash — the actual amount spent, an
 * optional per-line breakdown, and the receipts (uploaded to /api/cash-uploads).
 * The system tallies it against the released amount (change / overspend). Done
 * by the requestor (or an admin).
 */
export async function recordCashLiquidation(
  id: string,
  input: {
    lines: { description: string; budgetAmount: number; actualAmount: string }[];
    receipts?: { path: string; name: string; uploadedAt?: string }[];
    note?: string;
    aiVerified?: boolean;
  },
): Promise<void> {
  const user = await getCurrentUser();
  if (!user) throw new Error("Unauthorized");
  const admin = isAdmin(user);
  const pr = await loadOr404(id);
  if (!(admin || pr.requestedById === user.id)) throw new Error("Only the requestor or an admin can liquidate this cash.");
  if (!canLiquidateAt(pr.status as CashRequestStatus)) throw new Error("Liquidate once the cash has been received.");

  // Per-line actuals: each line carries the planned (budget) amount and the
  // actual amount spent; the total spent is the sum of the line actuals.
  const lines = (input.lines ?? []).map((l) => ({
    description: String(l.description ?? ""),
    budgetAmount: Number(l.budgetAmount) || 0,
    actualAmount: num(l.actualAmount),
  }));
  if (lines.length === 0) throw new Error("Nothing to liquidate — add at least one line.");
  const actualSpent = round2(lines.reduce((a, l) => a + l.actualAmount, 0));
  const receipts = (input.receipts ?? [])
    .filter((d) => d && typeof d.path === "string" && typeof d.name === "string")
    .map((d) => ({ path: d.path, name: d.name, uploadedAt: d.uploadedAt ?? new Date().toISOString() }));

  const cur = coerceLiquidation(pr.liquidation);
  const next = {
    ...cur,
    actualSpent,
    lines,
    receipts: receipts.length ? receipts : cur.receipts,
    recordedByName: user.name,
    recordedRole: pr.requestedById === user.id ? "Requestor" : "Admin",
    recordedAt: new Date().toISOString(),
    // Only the AI receipt-read path may claim the figures came from the receipt.
    aiVerified: input.aiVerified === true,
    note: input.note?.trim() || undefined,
  };
  await prisma.cashRequest.update({
    where: { id },
    data: { status: "LIQUIDATED", liquidation: next as unknown as Prisma.InputJsonValue },
  });
  revalidatePath("/cash-requests");
}

async function assertUploadAdmin() {
  const user = await getCurrentUser();
  if (!user || !isAdmin(user)) throw new Error("Only an admin can delete or modify uploaded documents.");
}

/** Remove one uploaded liquidation receipt by its storage path. Admin-only. */
export async function removeCashLiquidationReceipt(id: string, path: string): Promise<void> {
  await assertUploadAdmin();
  const pr = await loadOr404(id);
  const cur = coerceLiquidation(pr.liquidation);
  const next = { ...cur, receipts: (cur.receipts ?? []).filter((d) => d.path !== path) };
  await prisma.cashRequest.update({ where: { id }, data: { liquidation: next as unknown as Prisma.InputJsonValue } });
  revalidatePath("/cash-requests");
}

/** Append a receipt to a recorded liquidation. Admin-only. */
export async function addCashLiquidationReceipt(id: string, doc: { path: string; name: string; uploadedAt?: string }): Promise<void> {
  await assertUploadAdmin();
  if (!doc || typeof doc.path !== "string" || typeof doc.name !== "string") throw new Error("Invalid file.");
  const pr = await loadOr404(id);
  const cur = coerceLiquidation(pr.liquidation);
  const clean = { path: doc.path, name: doc.name, uploadedAt: doc.uploadedAt ?? new Date().toISOString() };
  const next = { ...cur, receipts: [...(cur.receipts ?? []), clean] };
  await prisma.cashRequest.update({ where: { id }, data: { liquidation: next as unknown as Prisma.InputJsonValue } });
  revalidatePath("/cash-requests");
}

/** Replace one liquidation receipt (by path) with a newly-uploaded one. Admin-only. */
export async function replaceCashLiquidationReceipt(id: string, oldPath: string, doc: { path: string; name: string; uploadedAt?: string }): Promise<void> {
  await assertUploadAdmin();
  if (!doc || typeof doc.path !== "string" || typeof doc.name !== "string") throw new Error("Invalid file.");
  const pr = await loadOr404(id);
  const cur = coerceLiquidation(pr.liquidation);
  const clean = { path: doc.path, name: doc.name, uploadedAt: doc.uploadedAt ?? new Date().toISOString() };
  const receipts = (cur.receipts ?? []).map((d) => (d.path === oldPath ? clean : d));
  const next = { ...cur, receipts };
  await prisma.cashRequest.update({ where: { id }, data: { liquidation: next as unknown as Prisma.InputJsonValue } });
  revalidatePath("/cash-requests");
}

/** Requestor/accounting escalate a liquidation discrepancy to the approver. */
export async function escalateCashLiquidation(id: string, note?: string): Promise<void> {
  const user = await getCurrentUser();
  if (!user) throw new Error("Unauthorized");
  const admin = isAdmin(user);
  const pr = await loadOr404(id);
  const acct = await financeRole(user.id, ["accounting"]);
  if (!(admin || pr.requestedById === user.id || acct)) throw new Error("Only the requestor, Accounting or an admin can escalate a discrepancy.");
  const cur = coerceLiquidation(pr.liquidation);
  if (!isLiquidated(cur)) throw new Error("Record the actual spend first.");
  const role = acct ? workflowRoleLabel("accounting") : pr.requestedById === user.id ? "Requestor" : "Admin";
  const next = { ...cur, escalation: { byName: user.name, role, at: new Date().toISOString(), note: note?.trim() || undefined } };
  await prisma.cashRequest.update({ where: { id }, data: { liquidation: next as unknown as Prisma.InputJsonValue } });
  revalidatePath("/cash-requests");
}

/** The approver authorises a liquidation discrepancy (approve or edit-then-approve). */
export async function approveCashLiquidation(id: string, note?: string): Promise<void> {
  const user = await getCurrentUser();
  if (!user) throw new Error("Unauthorized");
  const admin = isAdmin(user);
  const isApprover = userHasWorkflowRole(await getWorkflowRoles(), user.id, "payment_approver");
  if (!(admin || isApprover)) throw new Error("Only the Payment Approver or an admin can approve a discrepancy.");
  const pr = await loadOr404(id);
  const cur = coerceLiquidation(pr.liquidation);
  if (!isLiquidated(cur)) throw new Error("Record the actual spend first.");
  const role = isApprover ? workflowRoleLabel("payment_approver") : "Admin";
  const next = { ...cur, approval: { byName: user.name, role, at: new Date().toISOString(), note: note?.trim() || undefined } };
  await prisma.cashRequest.update({ where: { id }, data: { liquidation: next as unknown as Prisma.InputJsonValue } });
  revalidatePath("/cash-requests");
}

/**
 * When the AI receipt-read limit is reached, the requestor/accounting informs
 * the admin/approver so they can allow more reads (or the figures go in by hand).
 */
export async function escalateCashAiRead(id: string, note?: string): Promise<void> {
  const user = await getCurrentUser();
  if (!user) throw new Error("Unauthorized");
  const admin = isAdmin(user);
  const pr = await loadOr404(id);
  const acct = await financeRole(user.id, ["accounting"]);
  if (!(admin || pr.requestedById === user.id || acct)) throw new Error("Only the requestor, Accounting or an admin can do this.");
  const cur = coerceLiquidation(pr.liquidation);
  const role = acct ? workflowRoleLabel("accounting") : pr.requestedById === user.id ? "Requestor" : "Admin";
  const next = { ...cur, aiReadEscalation: { byName: user.name, role, at: new Date().toISOString(), note: note?.trim() || undefined } };
  await prisma.cashRequest.update({ where: { id }, data: { liquidation: next as unknown as Prisma.InputJsonValue } });
  revalidatePath("/cash-requests");
}

/**
 * The admin/approver bypasses the AI receipt-read limit — resets the count so
 * another set of AI reads is allowed (and clears the escalation notice).
 */
export async function resetCashAiRead(id: string): Promise<void> {
  const user = await getCurrentUser();
  if (!user) throw new Error("Unauthorized");
  const admin = isAdmin(user);
  const isApprover = userHasWorkflowRole(await getWorkflowRoles(), user.id, "payment_approver");
  if (!(admin || isApprover)) throw new Error("Only the Payment Approver or an admin can bypass the AI-read limit.");
  const pr = await loadOr404(id);
  const cur = coerceLiquidation(pr.liquidation);
  const next = { ...cur, aiReadCount: 0, aiReadEscalation: undefined };
  await prisma.cashRequest.update({ where: { id }, data: { liquidation: next as unknown as Prisma.InputJsonValue } });
  revalidatePath("/cash-requests");
}

/**
 * Admin-only override: roll a cash request back to an earlier stage. Sign-offs
 * recorded after the target stage are cleared (and the liquidation is reset when
 * rolling back before it), so the chain can be walked forward again.
 */
export async function adminRollbackCashRequest(id: string, toStatus: string): Promise<void> {
  const user = await getCurrentUser();
  if (!user || !isAdmin(user)) throw new Error("Only an admin can roll back the workflow.");
  const target = toStatus as CashRequestStatus;
  if (!CASH_MAIN_ORDER.includes(target)) throw new Error("Choose a valid earlier stage.");
  const pr = await loadOr404(id);
  if (!priorCashStatuses(pr.status as CashRequestStatus).includes(target)) {
    throw new Error("Choose an earlier stage to roll back to.");
  }
  const tgtIdx = cashMainIndex(target);

  const data: Prisma.CashRequestUpdateInput = { status: target };
  if (tgtIdx < cashMainIndex("VOUCHER_READY")) { data.voucherByName = null; data.voucherAt = null; data.voucherRef = null; }
  if (tgtIdx < cashMainIndex("CASH_RELEASED")) { data.decidedByName = null; data.decidedAt = null; data.decisionNote = null; data.releasedByName = null; data.releasedAt = null; }
  if (tgtIdx < cashMainIndex("DISBURSED")) { data.disbursedByName = null; data.disbursedAt = null; }
  if (tgtIdx < cashMainIndex("RECEIVED")) { data.receivedByName = null; data.receivedAt = null; }
  if (tgtIdx < cashMainIndex("LIQUIDATED")) {
    data.liquidation = {} as Prisma.InputJsonValue; // un-liquidate (also clears the settled stamp)
  } else if (tgtIdx < cashMainIndex("SETTLED")) {
    // Rolling back to LIQUIDATED: keep the liquidation record, drop the settled stamp.
    const cur = coerceLiquidation(pr.liquidation);
    data.liquidation = { ...cur, settled: undefined } as unknown as Prisma.InputJsonValue;
  }
  await prisma.cashRequest.update({ where: { id }, data });
  revalidatePath("/cash-requests");
}

/** Settle the liquidation — change returned / overspend reimbursed → SETTLED. */
export async function settleCashLiquidation(id: string, note?: string): Promise<void> {
  const user = await getCurrentUser();
  if (!user) throw new Error("Unauthorized");
  const admin = isAdmin(user);
  const acct = await financeRole(user.id, ["accounting"]);
  if (!(admin || acct)) throw new Error("Only Accounting or an admin can settle a cash request.");
  const pr = await loadOr404(id);
  const cur = coerceLiquidation(pr.liquidation);
  if (!isLiquidated(cur)) throw new Error("Record the actual spend first.");
  const role = acct ? workflowRoleLabel("accounting") : "Admin";
  const next = { ...cur, settled: { byName: user.name, role, at: new Date().toISOString(), note: note?.trim() || undefined } };
  await prisma.cashRequest.update({
    where: { id },
    data: { status: "SETTLED", liquidation: next as unknown as Prisma.InputJsonValue },
  });
  revalidatePath("/cash-requests");
}
