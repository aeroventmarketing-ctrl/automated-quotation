import { getCurrentUser, isAdmin } from "@/lib/auth";
import { getWorkflowRoles, userHasWorkflowRole } from "@/lib/workflow-roles";
import { canDownloadInstallments } from "@/lib/installments";
import { PH_TIME_ZONE } from "@/lib/utils";

/** Who may take the ledger away: the Payment Approver and the admin (as the check register). */
export async function ledgerViewer(): Promise<{ ok: true; todayYMD: string } | { ok: false; status: number; message: string }> {
  const viewer = await getCurrentUser();
  if (!viewer) return { ok: false, status: 401, message: "Unauthorized" };
  const roles = await getWorkflowRoles();
  if (!canDownloadInstallments({ admin: isAdmin(viewer), paymentApprover: userHasWorkflowRole(roles, viewer.id, "payment_approver") })) {
    return { ok: false, status: 403, message: "Only the Payment Approver or an admin can download the installment ledger." };
  }
  const todayYMD = new Intl.DateTimeFormat("en-CA", { timeZone: PH_TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  return { ok: true, todayYMD };
}
