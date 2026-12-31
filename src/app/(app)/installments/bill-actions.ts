"use server";

import { randomUUID } from "crypto";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { getCurrentUser, isAdmin } from "@/lib/auth";
import { getWorkflowRoles, userHasWorkflowRole } from "@/lib/workflow-roles";
import { logActivity } from "@/lib/activity-log";
import { BILL_CATEGORIES, BILL_PREFIX, canKeepBills, isYm, type RecurringBill } from "@/lib/recurring-bills";
import { getBill, putBill } from "@/lib/recurring-bills-data";
import type { BudgetLineKey } from "@/lib/budget";

export type BillResult = { ok: true; count?: number } | { ok: false; error: string };
const fail = (error: string): BillResult => ({ ok: false, error });

async function keeper() {
  const user = await getCurrentUser();
  if (!user) return null;
  const roles = await getWorkflowRoles();
  const ok = canKeepBills({
    admin: isAdmin(user),
    paymentApprover: userHasWorkflowRole(roles, user.id, "payment_approver"),
    accounting: userHasWorkflowRole(roles, user.id, "accounting"),
  });
  return ok ? user : null;
}

export interface BillInput {
  name: string;
  category: string;
  amount: number;
  dueDay: number;
  fromYM: string;
  untilYM?: string;
  remarks?: string;
}

function validate(i: BillInput): { ok: true; v: Omit<RecurringBill, "id" | "paid" | "stopped" | "createdBy"> } | { ok: false; error: string } {
  const name = (i.name ?? "").trim().replace(/\s+/g, " ");
  if (!name) return { ok: false, error: "Name the bill." };
  if (name.length > 80) return { ok: false, error: "Keep the name under 80 characters." };
  const amount = Math.round(Number(i.amount) * 100) / 100;
  if (!(amount > 0) || amount >= 1e10) return { ok: false, error: `Enter the monthly amount for ${name}.` };
  // 0 / blank = not set yet (no reminders until it is).
  const dueDay = Math.round(Number(i.dueDay) || 0);
  if (!(dueDay >= 0 && dueDay <= 31)) return { ok: false, error: `The due day for ${name} must be 1–31 (or blank for later).` };
  if (!isYm(i.fromYM ?? "")) return { ok: false, error: "Pick the first month it's owed." };
  const untilYM = (i.untilYM ?? "").trim();
  if (untilYM && (!isYm(untilYM) || untilYM < i.fromYM)) return { ok: false, error: "The last month must be on or after the first." };
  const category = (BILL_CATEGORIES as string[]).includes(i.category) ? (i.category as BudgetLineKey) : "other";
  return { ok: true, v: { name, category, amount, dueDay, fromYM: i.fromYM, untilYM, remarks: (i.remarks ?? "").trim().slice(0, 200) } };
}

/** Add one bill, or several at once (pasted from a sheet). */
export async function addBills(inputs: BillInput[]): Promise<BillResult> {
  const user = await keeper();
  if (!user) return fail("Only Accounting, the Payment Approver or an admin can keep recurring bills.");
  if (!inputs?.length) return fail("Nothing to add.");
  if (inputs.length > 200) return fail("Add at most 200 at a time.");
  const checked = inputs.map(validate);
  const bad = checked.find((c) => !c.ok);
  if (bad && !bad.ok) return fail(bad.error);
  const at = new Date().toISOString();
  for (const c of checked) if (c.ok) await putBill({ id: randomUUID(), ...c.v, paid: {}, stopped: null, createdBy: { byName: user.name, at } });
  await logActivity(user, { action: "bills.added", category: "cash", summary: inputs.length === 1 ? `Recurring bill added: ${inputs[0].name}` : `${inputs.length} recurring bills added`, href: "/installments#bills" });
  revalidatePath("/installments");
  return { ok: true, count: inputs.length };
}

export async function updateBill(id: string, input: BillInput): Promise<BillResult> {
  const user = await keeper();
  if (!user) return fail("Only Accounting, the Payment Approver or an admin can keep recurring bills.");
  const b = await getBill(id);
  if (!b) return fail("That bill is no longer saved.");
  const c = validate(input);
  if (!c.ok) return fail(c.error);
  await putBill({ ...b, ...c.v });
  revalidatePath("/installments");
  return { ok: true };
}

/** Mark a month paid (or undo it). */
export async function markBillPaid(id: string, ym: string, paid: boolean, note: string, amount?: number): Promise<BillResult> {
  const user = await keeper();
  if (!user) return fail("Only Accounting, the Payment Approver or an admin can mark bills paid.");
  const b = await getBill(id);
  if (!b) return fail("That bill is no longer saved.");
  if (!isYm(ym)) return fail("Bad month.");
  const next = { ...b.paid };
  if (paid) {
    const amt = amount != null && Number(amount) > 0 ? Math.round(Number(amount) * 100) / 100 : b.amount;
    next[ym] = { byName: user.name, at: new Date().toISOString(), note: (note ?? "").trim().slice(0, 200), amount: amt };
  } else delete next[ym];
  await putBill({ ...b, paid: next });
  await logActivity(user, { action: paid ? "bills.paid" : "bills.unpaid", category: "cash", summary: `${b.name} ${ym}: ${paid ? "paid" : "marked unpaid"}${note ? ` — ${note}` : ""}`, href: "/installments#bills" });
  revalidatePath("/installments");
  revalidatePath("/my-dashboard");
  return { ok: true };
}

/** Stop a bill (no more reminders) or start it again. */
export async function stopBill(id: string, stop: boolean, reason: string): Promise<BillResult> {
  const user = await keeper();
  if (!user) return fail("Only Accounting, the Payment Approver or an admin can do that.");
  const b = await getBill(id);
  if (!b) return fail("That bill is no longer saved.");
  if (stop && !(reason ?? "").trim()) return fail("Say why it stops (e.g. moved out, plan cancelled).");
  await putBill({ ...b, stopped: stop ? { byName: user.name, at: new Date().toISOString(), reason: reason.trim().slice(0, 200) } : null });
  revalidatePath("/installments");
  revalidatePath("/my-dashboard");
  return { ok: true };
}

/** Delete a bill entered by mistake (admin). */
export async function deleteBill(id: string): Promise<BillResult> {
  const user = await getCurrentUser();
  if (!user || !isAdmin(user)) return fail("Only an admin can delete a bill — stop it instead.");
  await prisma.appSetting.deleteMany({ where: { key: BILL_PREFIX + id } });
  revalidatePath("/installments");
  return { ok: true };
}
