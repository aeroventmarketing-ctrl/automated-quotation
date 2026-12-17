"use server";

import { randomUUID } from "crypto";
import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { getCurrentUser, isAdmin } from "@/lib/auth";
import { getWorkflowRoles, userHasWorkflowRole, type WorkflowRoleKey } from "@/lib/workflow-roles";
import { logActivity } from "@/lib/activity-log";
import { refuse, done, type ActionResult } from "@/lib/action-result";
import { coercePurchaseOrder } from "@/lib/purchase-order";
import { nextCashNumber } from "@/lib/cash-number";
import {
  buildSchedule, canKeepInstallments, cashLinkOf, isYmd, markableCashMonths, monthDue, nextCheckNo, round2,
  type InstallmentMonth, type InstallmentPlan, type PayMode,
} from "@/lib/installments";
import { createPlanRow, loadInstallmentPlan, savePlanIfUnchanged } from "@/lib/installments-data";
import { setCashBudgetLine } from "@/lib/budget-data";
import { BUDGET_LINE_LABEL } from "@/lib/budget";

type Keeper = { id: string; name: string; admin: boolean };

/** The Payment Approver or an admin — they set plans up and record payments. */
async function keeper(): Promise<Keeper | string> {
  const user = await getCurrentUser();
  if (!user) return "Please sign in again.";
  const roles = await getWorkflowRoles();
  const pa = userHasWorkflowRole(roles, user.id, "payment_approver" as WorkflowRoleKey);
  if (!canKeepInstallments({ admin: isAdmin(user), paymentApprover: pa })) return "Only the Payment Approver or an admin can do this.";
  return { id: user.id, name: user.name, admin: isAdmin(user) };
}

const peso = (n: number) => "₱" + n.toLocaleString("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const num = (v: unknown) => { const n = Number(String(v ?? "").replace(/,/g, "").trim()); return Number.isFinite(n) ? n : NaN; };
const label = (p: InstallmentPlan) => `${p.supplier}${p.description ? ` — ${p.description}` : ""}`;

function revalidate() {
  for (const path of ["/installments", "/checks", "/cash-requests", "/management", "/budget"]) revalidatePath(path);
}

/** Load a plan, apply `change`, save guarded; history + Activity log. */
async function mutate(
  planId: string,
  change: (p: InstallmentPlan, who: Keeper) => Promise<string | { plan: InstallmentPlan; text: string }> | string | { plan: InstallmentPlan; text: string },
): Promise<ActionResult> {
  const who = await keeper();
  if (typeof who === "string") return refuse(who);
  const stored = await loadInstallmentPlan(planId);
  if (!stored) return refuse("That installment plan is gone — refresh the page.");
  if (stored.plan.cancelled) return refuse("This plan was cancelled.");
  const r = await change(structuredClone(stored.plan), who);
  if (typeof r === "string") return refuse(r);
  const at = new Date().toISOString();
  const next = { ...r.plan, history: [...r.plan.history, { at, byName: who.name, text: r.text }] };
  if (!(await savePlanIfUnchanged(stored, next))) return refuse("Someone changed this plan just now — refresh and try again.");
  await logActivity({ id: who.id, name: who.name }, {
    action: "installment.update",
    category: "cash",
    summary: `Installment plan ${label(next)}: ${r.text}`,
    entity: "installment",
    entityId: planId,
    href: `/installments?id=${planId}`,
  });
  revalidate();
  return done;
}

const findMonth = (p: InstallmentPlan, n: number) => p.months.find((m) => m.n === n);

// --- Create ----------------------------------------------------------------------------

export async function createInstallmentPlan(input: {
  supplier: string;
  description: string;
  prId?: string | null;
  total: string;
  downPayment?: string;
  downPaymentYMD?: string;
  months: number;
  firstDueYMD: string;
  mode: PayMode;
  bank?: string;
  firstCheckNo?: string;
  /** "loans" (default — counts against the loans & installments ceiling) or "materials". */
  budgetLine?: string;
}): Promise<ActionResult & { id?: string }> {
  const who = await keeper();
  if (typeof who === "string") return refuse(who);
  const supplier = (input.supplier ?? "").trim();
  if (!supplier) return refuse("Enter the supplier or lender.");
  const total = round2(num(input.total));
  const downPayment = input.downPayment?.trim() ? round2(num(input.downPayment)) : 0;
  if (!Number.isFinite(total) || !Number.isFinite(downPayment)) return refuse("Check the amounts.");
  if (downPayment > 0 && !isYmd(input.downPaymentYMD ?? "")) return refuse("Pick the date the down payment was paid.");
  const mode: PayMode = input.mode === "cash" ? "cash" : "pdc";
  const months = buildSchedule({ total, downPayment, months: Number(input.months), firstDueYMD: input.firstDueYMD, mode, bank: input.bank, firstCheckNo: input.firstCheckNo });
  if (typeof months === "string") return refuse(months);

  let po: InstallmentPlan["po"] = null;
  if (input.prId) {
    const pr = await prisma.purchaseRequest.findUnique({ where: { id: input.prId }, select: { id: true, po: true } });
    const doc = pr ? coercePurchaseOrder(pr.po) : null;
    if (!pr || !doc?.poNumber) return refuse("That purchase order wasn't found.");
    po = { prId: pr.id, poNumber: doc.poNumber };
  }
  const at = new Date().toISOString();
  const plan: InstallmentPlan = {
    id: randomUUID(),
    supplier,
    description: (input.description ?? "").trim(),
    po,
    total,
    downPayment,
    downPaymentYMD: downPayment > 0 ? input.downPaymentYMD! : null,
    months,
    createdBy: { byName: who.name, at },
    cancelled: null,
    budgetLine: input.budgetLine === "materials" ? "materials" : "loans",
    history: [{ at, byName: who.name, text: `Plan set up: ${peso(total)}${downPayment ? `, ${peso(downPayment)} down` : ""}, ${months.length} months of ${peso(months[0].amount)} by ${mode === "pdc" ? "PDC" : "cash"} from ${months[0].dueYMD}` }],
  };
  await createPlanRow(plan);
  await logActivity({ id: who.id, name: who.name }, {
    action: "installment.create",
    category: "cash",
    summary: `Installment plan set up — ${label(plan)} · ${peso(total)} over ${months.length} months`,
    entity: "installment",
    entityId: plan.id,
    href: `/installments?id=${plan.id}`,
  });
  revalidate();
  return { ...done, id: plan.id };
}

// --- One month ---------------------------------------------------------------------------

/** Change a month's date, amount, extra charge, payment type, bank or cheque number. */
export async function updateInstallmentMonth(planId: string, n: number, input: {
  dueYMD: string;
  amount: string;
  extra: string;
  extraNote: string;
  mode: PayMode;
  bank: string;
  checkNo: string;
}): Promise<ActionResult> {
  return mutate(planId, async (p) => {
    const m = findMonth(p, n);
    if (!m) return "That month isn't on the plan.";
    if (m.cleared) return "This cheque is already cleared — undo the clearing first.";
    if (m.paidManually) return "This month is recorded paid — undo that first.";
    if (m.cashRequestId) {
      const cr = await prisma.cashRequest.findUnique({ where: { id: m.cashRequestId }, select: { status: true } });
      const link = cashLinkOf(cr?.status);
      if (link === "paid") return "This month was paid in cash and can't be changed.";
      if (link === "requested") return `Cash Request ${m.cashRequestNumber ?? ""} is on its way for this month — cancel or reject it first.`;
    }
    if (!isYmd(input.dueYMD)) return "Pick the due date.";
    const amount = round2(num(input.amount));
    const extra = input.extra.trim() ? round2(num(input.extra)) : 0;
    if (!(amount > 0)) return "Enter the month's amount (greater than zero).";
    if (!Number.isFinite(extra) || extra < 0) return "The extra charge can't be negative.";
    if (extra > 0 && !input.extraNote.trim()) return "Say what the extra charge is for (e.g. interest, late fee).";
    const before = { ...m };
    const next: InstallmentMonth = {
      ...m,
      dueYMD: input.dueYMD,
      amount,
      extra,
      extraNote: extra > 0 ? input.extraNote.trim() : "",
      mode: input.mode === "cash" ? "cash" : "pdc",
      bank: input.mode === "cash" ? "" : input.bank.trim(),
      checkNo: input.mode === "cash" ? "" : input.checkNo.trim(),
      cashRequestId: input.mode === "cash" ? m.cashRequestId : null,
      cashRequestNumber: input.mode === "cash" ? m.cashRequestNumber : null,
    };
    const diffs: string[] = [];
    if (before.dueYMD !== next.dueYMD) diffs.push(`date ${before.dueYMD} → ${next.dueYMD}`);
    if (before.amount !== next.amount) diffs.push(`amount ${peso(before.amount)} → ${peso(next.amount)}`);
    if (before.extra !== next.extra || before.extraNote !== next.extraNote) diffs.push(next.extra ? `extra ${peso(next.extra)} (${next.extraNote})` : "extra charge removed");
    if (before.mode !== next.mode) diffs.push(`paid by ${next.mode === "pdc" ? "PDC" : "cash"}`);
    if (before.bank !== next.bank) diffs.push(`bank ${before.bank || "—"} → ${next.bank || "—"}`);
    if (before.checkNo !== next.checkNo) diffs.push(`cheque no. ${before.checkNo || "—"} → ${next.checkNo || "—"}`);
    if (diffs.length === 0) return "Nothing changed.";
    p.months = p.months.map((x) => (x.n === n ? next : x));
    return { plan: p, text: `Month ${n}: ${diffs.join(", ")}` };
  });
}

/** Number a run of PDCs at once — from month `fromN`, every PDC month not yet cleared. */
export async function setChequeRun(planId: string, fromN: number, bank: string, firstCheckNo: string): Promise<ActionResult> {
  return mutate(planId, (p) => {
    const first = firstCheckNo.trim();
    if (!first || !/\d$/.test(first)) return "Enter the first cheque number (it must end in digits).";
    const run = p.months.filter((m) => m.n >= fromN && m.mode === "pdc" && !m.cleared);
    if (run.length === 0) return "No PDC months from there to number.";
    let k = 0;
    p.months = p.months.map((m) => (run.includes(m) ? { ...m, bank: bank.trim() || m.bank, checkNo: nextCheckNo(first, k++) } : m));
    return { plan: p, text: `Cheques numbered ${first} – ${nextCheckNo(first, run.length - 1)}${bank.trim() ? ` (${bank.trim()})` : ""}, months ${run[0].n}–${run[run.length - 1].n}` };
  });
}

/** The bank cleared this month's cheque (only a person knows that). */
export async function clearInstallmentCheque(planId: string, n: number, onYMD: string): Promise<ActionResult> {
  return mutate(planId, (p, who) => {
    const m = findMonth(p, n);
    if (!m || m.mode !== "pdc") return "That month isn't paid by cheque.";
    if (!m.checkNo.trim()) return "Enter the cheque number first.";
    if (m.cleared) return "Already cleared.";
    if (!isYmd(onYMD)) return "Pick the date it cleared.";
    m.cleared = { on: onYMD, byName: who.name, at: new Date().toISOString() };
    return { plan: p, text: `Month ${n}: cheque ${m.checkNo} cleared ${onYMD}` };
  });
}

/** Undo a clearing recorded by mistake. */
export async function unclearInstallmentCheque(planId: string, n: number): Promise<ActionResult> {
  return mutate(planId, (p) => {
    const m = findMonth(p, n);
    if (!m?.cleared) return "That cheque isn't marked cleared.";
    m.cleared = null;
    return { plan: p, text: `Month ${n}: clearing of cheque ${m.checkNo} undone` };
  });
}

/** Move a cheque's date — it bounced, or the supplier agreed to hold it. */
export async function moveInstallmentCheque(planId: string, n: number, toYMD: string, reason: string): Promise<ActionResult> {
  return mutate(planId, (p, who) => {
    const m = findMonth(p, n);
    if (!m || m.mode !== "pdc") return "That month isn't paid by cheque.";
    if (m.cleared) return "That cheque already cleared.";
    if (!isYmd(toYMD)) return "Pick the new date.";
    if (toYMD === m.dueYMD) return "That's the same date.";
    if (!reason.trim()) return "Say why it's moving (e.g. insufficient funds, supplier agreed).";
    m.moves = [...m.moves, { from: m.dueYMD, to: toYMD, reason: reason.trim(), byName: who.name, at: new Date().toISOString() }];
    const from = m.dueYMD;
    m.dueYMD = toYMD;
    return { plan: p, text: `Month ${n}: cheque ${m.checkNo || ""} moved ${from} → ${toYMD} (${reason.trim()})` };
  });
}

/**
 * Pay a cash month through a Cash Request — the owner: *"They should go through a
 * cash request."* It enters the usual chain (Accounting approves, prepares the
 * voucher, the approver releases the cash); the month reads paid once the cash
 * is released.
 */
export async function requestInstallmentCash(planId: string, n: number): Promise<ActionResult> {
  let created: { id: string; number: string } | null = null;
  const res = await mutate(planId, async (p, who) => {
    const m = findMonth(p, n);
    if (!m || m.mode !== "cash") return "That month isn't paid in cash.";
    if (m.paidManually) return "This month is already recorded paid.";
    if (m.cashRequestId) {
      const cr = await prisma.cashRequest.findUnique({ where: { id: m.cashRequestId }, select: { status: true } });
      const link = cashLinkOf(cr?.status);
      if (link === "paid") return "This month is already paid.";
      if (link === "requested") return `Cash Request ${m.cashRequestNumber ?? ""} is already on its way for this month.`;
    }
    const amount = monthDue(m);
    const purpose = `Installment ${n} of ${p.months.length} — ${label(p)}`;
    const lines = [
      { description: `Installment ${n} of ${p.months.length} (due ${m.dueYMD})`, amount: m.amount },
      ...(m.extra > 0 ? [{ description: m.extraNote || "Extra charge", amount: m.extra }] : []),
    ];
    created = await prisma.$transaction(async (tx) => {
      const number = await nextCashNumber(tx);
      const cr = await tx.cashRequest.create({
        data: {
          number,
          purpose,
          category: "expense",
          dept: "office",
          amount: new Prisma.Decimal(amount.toFixed(2)),
          lines: lines as unknown as Prisma.InputJsonValue,
          status: "PENDING_APPROVAL",
          requestedById: who.id,
          requestedByName: who.name,
          note: `Supplier installment${p.po ? ` · ${p.po.poNumber}` : ""}`,
        },
      });
      // Its budget category: the plan's line (lib/budget).
      await setCashBudgetLine(cr.id, p.budgetLine, who.name, tx);
      return { id: cr.id, number };
    });
    m.cashRequestId = created!.id;
    m.cashRequestNumber = created!.number;
    return { plan: p, text: `Month ${n}: Cash Request ${created!.number} raised for ${peso(amount)}` };
  });
  if (!res.ok && created) {
    // The plan couldn't be saved (someone else changed it) — don't leave an orphan request behind.
    await prisma.cashRequest.delete({ where: { id: (created as { id: string }).id } }).catch(() => {});
  }
  return res;
}

// --- The whole plan --------------------------------------------------------------------

/** Which budget line the plan's payments count on: the loans ceiling, or materials. */
export async function setInstallmentBudgetLine(planId: string, line: string): Promise<ActionResult> {
  const next: "loans" | "materials" = line === "materials" ? "materials" : "loans";
  return mutate(planId, async (p, who) => {
    if (p.budgetLine === next) return "Nothing changed.";
    p.budgetLine = next;
    // Its Cash Requests follow, so the budget reads them on the same line.
    const ids = p.months.map((m) => m.cashRequestId).filter((x): x is string => !!x);
    for (const id of ids) await setCashBudgetLine(id, next, who.name);
    return { plan: p, text: `Budget line: ${BUDGET_LINE_LABEL[next]}` };
  });
}

export async function cancelInstallmentPlan(planId: string, reason: string): Promise<ActionResult> {
  return mutate(planId, (p, who) => {
    if (!reason.trim()) return "Say why the plan is being cancelled.";
    p.cancelled = { byName: who.name, at: new Date().toISOString(), reason: reason.trim() };
    return { plan: p, text: `Plan cancelled: ${reason.trim()}` };
  });
}

/** Admin: delete a plan entered by mistake. */
export async function deleteInstallmentPlan(planId: string): Promise<ActionResult> {
  const who = await keeper();
  if (typeof who === "string") return refuse(who);
  if (!who.admin) return refuse("Only an admin can delete a plan.");
  const stored = await loadInstallmentPlan(planId);
  if (!stored) return done;
  await prisma.appSetting.delete({ where: { key: `installment-plan:${planId}` } }).catch(() => {});
  await logActivity({ id: who.id, name: who.name }, {
    action: "installment.delete",
    category: "cash",
    summary: `Installment plan deleted — ${label(stored.plan)}`,
    entity: "installment",
    entityId: planId,
    href: "/installments",
  });
  revalidate();
  return done;
}

// --- Cheque photos ---------------------------------------------------------------------

/**
 * Record uploaded cheque photos on their months — one, or a whole stack handed
 * over at once (the board assigns them to the months in order). Replaces a
 * month's earlier photo.
 */
export async function attachInstallmentPhotos(planId: string, items: { n: number; path: string; name: string; uploadedAt: string }[]): Promise<ActionResult> {
  return mutate(planId, (p, who) => {
    if (items.length === 0) return "Choose the photos to attach.";
    const seen = new Set<number>();
    for (const it of items) {
      const m = findMonth(p, it.n);
      if (!m || m.mode !== "pdc") return `Month ${it.n} isn't paid by cheque.`;
      if (seen.has(it.n)) return `Two photos for month ${it.n}.`;
      seen.add(it.n);
      if (!it.path.startsWith(`installments/${planId}/`) || it.path.includes("..")) return "That upload doesn't belong to this plan.";
      m.photo = { path: it.path, name: String(it.name ?? "").slice(0, 200), uploadedAt: it.uploadedAt || new Date().toISOString(), byName: who.name };
    }
    const ns = items.map((i) => i.n).sort((a, b) => a - b);
    return { plan: p, text: ns.length === 1 ? `Month ${ns[0]}: cheque photo attached` : `Cheque photos attached for months ${ns.join(", ")}` };
  });
}

export async function removeInstallmentPhoto(planId: string, n: number): Promise<ActionResult> {
  return mutate(planId, (p) => {
    const m = findMonth(p, n);
    if (!m?.photo) return "There's no photo on that month.";
    m.photo = null;
    return { plan: p, text: `Month ${n}: cheque photo removed` };
  });
}

// --- Cash months paid before the plan was entered ---------------------------------------

const manilaToday = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());

/**
 * Record cash months as paid without a Cash Request — the owner's *"add the
 * option to mark past cash months paid"*, for payments made before the plan was
 * entered. One month (`onYMD` chosen), or every past-due unpaid cash month at once,
 * each on its own due date. Refused for a month whose Cash Request is on its way
 * or already paid.
 */
export async function markCashMonthsPaid(planId: string, items: { n: number; onYMD: string }[], note: string): Promise<ActionResult> {
  return mutate(planId, async (p, who) => {
    if (items.length === 0) return "No months to mark.";
    const today = manilaToday();
    const statuses = new Map<string, string>();
    const ids = p.months.map((m) => m.cashRequestId).filter((x): x is string => !!x);
    if (ids.length) {
      for (const r of await prisma.cashRequest.findMany({ where: { id: { in: ids } }, select: { id: true, status: true } })) statuses.set(r.id, r.status as string);
    }
    const markable = new Set(markableCashMonths(p, today, (id) => statuses.get(id) ?? null, false).map((m) => m.n));
    const at = new Date().toISOString();
    for (const it of items) {
      const m = findMonth(p, it.n);
      if (!m || m.mode !== "cash") return `Month ${it.n} isn't paid in cash.`;
      if (!markable.has(it.n)) return `Month ${it.n} is already paid, or its Cash Request is on its way.`;
      if (!isYmd(it.onYMD)) return `Pick the date month ${it.n} was paid.`;
      if (it.onYMD > today) return "The paid date can't be in the future.";
      m.paidManually = { on: it.onYMD, byName: who.name, at, note: note.trim().slice(0, 200) };
    }
    const ns = items.map((i) => i.n).sort((a, b) => a - b);
    return { plan: p, text: `${ns.length === 1 ? `Month ${ns[0]}` : `Months ${ns.join(", ")}`} recorded paid in cash${note.trim() ? ` (${note.trim()})` : ""}` };
  });
}

/** Undo a cash month recorded paid by hand. */
export async function unmarkCashMonthPaid(planId: string, n: number): Promise<ActionResult> {
  return mutate(planId, (p) => {
    const m = findMonth(p, n);
    if (!m?.paidManually) return "That month isn't recorded paid.";
    m.paidManually = null;
    return { plan: p, text: `Month ${n}: cash payment record undone` };
  });
}
