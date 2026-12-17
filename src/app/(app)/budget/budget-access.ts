import { getCurrentUser, isAdmin } from "@/lib/auth";
import { getWorkflowRoles, userHasWorkflowRole } from "@/lib/workflow-roles";
import { canEditBudget, canSeeBudget } from "@/lib/budget";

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
