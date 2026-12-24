import { getCurrentUser, isAdmin } from "@/lib/auth";
import { getWorkflowRoles, userHasWorkflowRole } from "@/lib/workflow-roles";
import { canEditBudget, canSeeBudget, isYm, isYmdStr, monthEnd, monthStart, rangeLabel, ymLabel } from "@/lib/budget";

/** Who is looking at the budget: the admin and the Payment Approver keep it, Accounting can look. */
export async function budgetViewer(): Promise<{ ok: true; id: string; name: string; canEdit: boolean } | { ok: false; status: number; message: string }> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, status: 401, message: "Please sign in." };
  const roles = await getWorkflowRoles();
  const who = {
    admin: isAdmin(user),
    paymentApprover: userHasWorkflowRole(roles, user.id, "payment_approver"),
    accounting: userHasWorkflowRole(roles, user.id, "accounting"),
  };
  if (!canSeeBudget(who)) return { ok: false, status: 403, message: "Only the admin, the Payment Approver and Accounting can see the budget." };
  return { ok: true, id: user.id, name: user.name, canEdit: canEditBudget(who) };
}

export const manilaToday = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());

/**
 * The period the page shows: `?from=YYYY-MM-DD&to=YYYY-MM-DD` (any range, up to a
 * year), else `?m=YYYY-MM`, else this month. `ym` is set when it is one whole month.
 */
export function budgetPeriod(sp: { m?: string | null; from?: string | null; to?: string | null } | undefined): {
  fromYMD: string;
  toYMD: string;
  ym: string | null;
  label: string;
  query: string;
} {
  const today = manilaToday();
  let from = sp?.from && isYmdStr(sp.from) ? sp.from : "";
  let to = sp?.to && isYmdStr(sp.to) ? sp.to : "";
  if (from && to) {
    if (from > to) [from, to] = [to, from];
    // No more than a year (366 days) at a time.
    const max = new Date(Date.parse(`${from}T00:00:00Z`) + 365 * 86_400_000).toISOString().slice(0, 10);
    if (to > max) to = max;
    const whole = from === monthStart(from.slice(0, 7)) && to === monthEnd(from.slice(0, 7));
    return { fromYMD: from, toYMD: to, ym: whole ? from.slice(0, 7) : null, label: rangeLabel(from, to), query: whole ? `m=${from.slice(0, 7)}` : `from=${from}&to=${to}` };
  }
  const ym = sp?.m && isYm(sp.m) ? sp.m : today.slice(0, 7);
  return { fromYMD: monthStart(ym), toYMD: monthEnd(ym), ym, label: ymLabel(ym), query: `m=${ym}` };
}
