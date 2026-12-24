"use server";

import { randomUUID } from "crypto";
import { revalidatePath } from "next/cache";
import { getCurrentUser, isAdmin } from "@/lib/auth";
import { getWorkflowRoles, userHasWorkflowRole, type WorkflowRoleKey } from "@/lib/workflow-roles";
import { logActivity } from "@/lib/activity-log";
import { refuse, done, type ActionResult } from "@/lib/action-result";
import { BUDGET_LINES, BUDGET_LINE_LABEL, canEditBudget, isBudgetLineKey, isYm, round2, targetsForMonth, ymLabel, type BudgetTarget, type BudgetTargets } from "@/lib/budget";
import { loadEntries, loadTargets, saveEntriesIfUnchanged, saveTargets } from "@/lib/budget-data";
import { isYmd } from "@/lib/installments";

type Keeper = { id: string; name: string };

/** The admin or the Payment Approver keep the budget. */
async function keeper(): Promise<Keeper | string> {
  const user = await getCurrentUser();
  if (!user) return "Please sign in again.";
  const pa = userHasWorkflowRole(await getWorkflowRoles(), user.id, "payment_approver" as WorkflowRoleKey);
  if (!canEditBudget({ admin: isAdmin(user), paymentApprover: pa })) return "Only the Payment Approver or an admin can change the budget.";
  return { id: user.id, name: user.name };
}

const peso = (n: number) => "₱" + n.toLocaleString("en-PH", { maximumFractionDigits: 2 });
const show = (t: BudgetTarget) => (t.basis === "pct" ? `${t.value}% of sales` : `${peso(t.value)} a month`);
const num = (v: unknown) => { const n = Number(String(v ?? "").replace(/,/g, "").trim()); return Number.isFinite(n) ? n : NaN; };

function revalidate() {
  for (const p of ["/budget", "/management", "/cash-requests", "/installments"]) revalidatePath(p);
}

/**
 * Save every line's target at once. Each line is `{ basis, value }`. `from` is
 * the month they take effect — earlier months keep theirs, and a set already
 * scheduled for a later month still takes over from that month — or "start" to
 * change the targets every month before the first scheduled set uses.
 */
export async function saveBudgetTargets(input: Record<string, { basis: string; value: string | number }>, from: string = "start"): Promise<ActionResult> {
  const who = await keeper();
  if (typeof who === "string") return refuse(who);
  if (from !== "start" && !isYm(from)) return refuse("Pick the month the targets start from.");
  const stored = await loadTargets();
  const sched = stored.schedule;
  const current = from === "start" ? sched.base : targetsForMonth(sched, from);
  const next = { ...current } as BudgetTargets;
  const changes: string[] = [];
  for (const l of BUDGET_LINES) {
    const raw = input[l.key];
    if (!raw) continue;
    const basis = raw.basis === "fixed" ? "fixed" : "pct";
    const value = num(raw.value);
    if (!Number.isFinite(value) || value < 0) return refuse(`${l.label}: enter a number, 0 or more.`);
    if (basis === "pct" && value > 100) return refuse(`${l.label}: a percentage can't be over 100.`);
    const t: BudgetTarget = { basis, value: round2(value) };
    const was = current[l.key];
    if (was.basis !== t.basis || was.value !== t.value) {
      changes.push(`${l.label}: ${show(was)} → ${show(t)}`);
      next[l.key] = t;
    }
  }
  const pctTotal = BUDGET_LINES.reduce((s, l) => s + (next[l.key].basis === "pct" ? next[l.key].value : 0), 0);
  if (pctTotal > 100) return refuse(`The percentage lines add up to ${round2(pctTotal)}% of sales — more than all of it.`);
  const exists = from !== "start" && sched.changes.some((c) => c.from === from);
  if (changes.length === 0 && (from === "start" || exists)) return refuse("Nothing changed.");
  const schedule = from === "start"
    ? { ...sched, base: next }
    : { ...sched, changes: [...sched.changes.filter((c) => c.from !== from), { from, targets: next }].sort((a, b) => a.from.localeCompare(b.from)) };
  const when = from === "start" ? (sched.changes.length ? `Before ${ymLabel(sched.changes[0].from)}` : "Every month") : `From ${ymLabel(from)}`;
  const lines = changes.length ? changes : ["the same targets as the month before"];
  const at = new Date().toISOString();
  await saveTargets({ schedule, updatedByName: who.name, at, history: [...stored.history, ...lines.map((text) => ({ at, byName: who.name, text: `${when} — ${text}` }))] });
  await logActivity({ id: who.id, name: who.name }, {
    action: "budget.targets",
    category: "cash",
    summary: `Budget targets changed (${when.toLowerCase()}) — ${lines.join("; ")}`,
    entity: "budget",
    entityId: "targets",
    href: "/budget",
  });
  revalidate();
  return done;
}

/** Drop a set of targets scheduled from a month: that month on goes back to the set before it. */
export async function removeBudgetTargetChange(from: string): Promise<ActionResult> {
  const who = await keeper();
  if (typeof who === "string") return refuse(who);
  const stored = await loadTargets();
  if (!stored.schedule.changes.some((c) => c.from === from)) return refuse("That set of targets is already gone — refresh the page.");
  const at = new Date().toISOString();
  const text = `From ${ymLabel(from)} — targets removed; those months use the set before`;
  await saveTargets({
    schedule: { ...stored.schedule, changes: stored.schedule.changes.filter((c) => c.from !== from) },
    updatedByName: who.name,
    at,
    history: [...stored.history, { at, byName: who.name, text }],
  });
  await logActivity({ id: who.id, name: who.name }, { action: "budget.targets", category: "cash", summary: `Budget targets: ${text}`, entity: "budget", entityId: "targets", href: "/budget" });
  revalidate();
  return done;
}

/** An amount the system doesn't see, entered for a month (payroll paid outside it, tax / reserve set aside, …). */
export async function addBudgetEntry(input: { ym: string; line: string; amount: string | number; note: string; dateYMD: string }): Promise<ActionResult> {
  const who = await keeper();
  if (typeof who === "string") return refuse(who);
  if (!isYm(input.ym)) return refuse("Pick a month.");
  if (!isBudgetLineKey(input.line)) return refuse("Pick a budget line.");
  const amount = round2(num(input.amount));
  if (!Number.isFinite(amount) || amount === 0) return refuse("Enter the amount.");
  const dateYMD = (input.dateYMD || "").trim() || `${input.ym}-01`;
  if (!isYmd(dateYMD) || !dateYMD.startsWith(input.ym)) return refuse("The date must be in the month you're entering it for.");
  const note = (input.note || "").trim().slice(0, 200);
  if (!note) return refuse("Say what it is (e.g. “December payroll — office staff”).");
  const { entries, updatedAt } = await loadEntries(input.ym);
  const entry = { id: randomUUID(), line: input.line, amount, note, dateYMD, byName: who.name, at: new Date().toISOString() };
  if (!(await saveEntriesIfUnchanged(input.ym, updatedAt, [...entries, entry]))) return refuse("Someone changed this month just now — refresh and try again.");
  await logActivity({ id: who.id, name: who.name }, {
    action: "budget.entry",
    category: "cash",
    summary: `Budget ${input.ym}: entered ${peso(amount)} on ${BUDGET_LINE_LABEL[input.line]} — ${note}`,
    entity: "budget",
    entityId: input.ym,
    href: `/budget?m=${input.ym}`,
  });
  revalidate();
  return done;
}

export async function removeBudgetEntry(input: { ym: string; id: string }): Promise<ActionResult> {
  const who = await keeper();
  if (typeof who === "string") return refuse(who);
  if (!isYm(input.ym)) return refuse("Pick a month.");
  const { entries, updatedAt } = await loadEntries(input.ym);
  const gone = entries.find((e) => e.id === input.id);
  if (!gone) return refuse("That entry is already gone — refresh the page.");
  if (!(await saveEntriesIfUnchanged(input.ym, updatedAt, entries.filter((e) => e.id !== input.id)))) return refuse("Someone changed this month just now — refresh and try again.");
  await logActivity({ id: who.id, name: who.name }, {
    action: "budget.entry.remove",
    category: "cash",
    summary: `Budget ${input.ym}: removed ${peso(gone.amount)} on ${BUDGET_LINE_LABEL[gone.line]} — ${gone.note} (entered by ${gone.byName})`,
    entity: "budget",
    entityId: input.ym,
    href: `/budget?m=${input.ym}`,
  });
  revalidate();
  return done;
}
