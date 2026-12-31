import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { getCurrentUser, isAdmin } from "@/lib/auth";
import { getWorkflowRoles, userHasWorkflowRole } from "@/lib/workflow-roles";
import { AutoRefresh } from "@/components/auto-refresh";
import { PH_TIME_ZONE } from "@/lib/utils";
import { coercePurchaseOrder } from "@/lib/purchase-order";
import { getSuppliers } from "@/lib/suppliers";
import { canKeepInstallments, canSeeInstallments, cashLinkOf, monthDue, monthState, planSummary } from "@/lib/installments";
import { cashRequestStatuses, loadInstallmentPlans } from "@/lib/installments-data";
import { loadBudgetMonth, loadTargets } from "@/lib/budget-data";
import { targetsForMonth } from "@/lib/budget";
import { InstallmentsBoard, type PlanView } from "./installments-board";
import { RecurringBills } from "./recurring-bills";
import { loadBills } from "@/lib/recurring-bills-data";
import { BILL_CATEGORIES, canKeepBills } from "@/lib/recurring-bills";

export const dynamic = "force-dynamic";

/**
 * Supplier installment plans (lib/installments) — monthly amortization paid by
 * PDC or by cash through a Cash Request. The Payment Approver and the admin keep
 * them; Accounting can look.
 */
export default async function InstallmentsPage({ searchParams }: { searchParams?: Promise<{ id?: string; bill?: string }> }) {
  const sp = await searchParams;
  const viewer = await getCurrentUser();
  if (!viewer) return null;
  const roles = await getWorkflowRoles();
  const who = {
    admin: isAdmin(viewer),
    paymentApprover: userHasWorkflowRole(roles, viewer.id, "payment_approver"),
    accounting: userHasWorkflowRole(roles, viewer.id, "accounting"),
  };
  if (!canSeeInstallments(who)) {
    return (
      <div className="space-y-2">
        <h1 className="text-2xl font-bold">Installments</h1>
        <p className="text-sm text-muted-foreground">You don&apos;t have access to supplier installments.</p>
      </div>
    );
  }
  const canKeep = canKeepInstallments(who);
  const todayYMD = new Intl.DateTimeFormat("en-CA", { timeZone: PH_TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());

  const plans = await loadInstallmentPlans();
  const cash = await cashRequestStatuses(plans);
  const views: PlanView[] = plans.map((p) => {
    const s = planSummary(p, todayYMD, (id) => cash.get(id) ?? null);
    return {
      id: p.id,
      supplier: p.supplier,
      description: p.description,
      po: p.po,
      total: p.total,
      downPayment: p.downPayment,
      downPaymentYMD: p.downPaymentYMD,
      createdBy: p.createdBy,
      cancelled: p.cancelled,
      budgetLine: p.budgetLine,
      history: [...p.history].reverse(),
      summary: s,
      months: p.months.map((m) => {
        const status = m.cashRequestId ? cash.get(m.cashRequestId) ?? null : null;
        return { ...m, due: monthDue(m), state: monthState(m, todayYMD, m.cashRequestId ? cashLinkOf(status) : null), cashStatus: status };
      }),
    };
  });

  // The monthly ceiling for loans & installments: the budget's Loans target (lib/budget).
  const monthTargets = targetsForMonth((await loadTargets()).schedule, todayYMD.slice(0, 7));
  const loansTarget = monthTargets.loans;
  // Recurring bills (lib/recurring-bills), and each category's fixed Budget target to compare with.
  const bills = await loadBills().catch(() => []);
  const billTargets = Object.fromEntries(BILL_CATEGORIES.map((c) => [c, monthTargets[c]?.basis === "fixed" ? monthTargets[c].value : null]));
  const ceiling = loansTarget.basis === "fixed"
    ? loansTarget.value
    : await loadBudgetMonth(todayYMD.slice(0, 7)).then((d) => d.month.rows.find((r) => r.key === "loans")?.target ?? 0).catch(() => 0);

  // For the set-up form only: the saved suppliers and recent POs to link.
  const [suppliers, poRows] = canKeep
    ? await Promise.all([
        getSuppliers().catch(() => []),
        prisma.purchaseRequest
          .findMany({ where: { po: { not: Prisma.DbNull } }, select: { id: true, po: true }, orderBy: { createdAt: "desc" }, take: 400 })
          .catch(() => []),
      ])
    : [[], []];
  const pos = poRows
    .map((r) => ({ id: r.id, po: coercePurchaseOrder(r.po) }))
    .filter((r) => r.po?.poNumber)
    .map((r) => ({ id: r.id, poNumber: r.po!.poNumber, supplier: r.po!.supplier.company }));

  return (
    <div className="space-y-4">
      <AutoRefresh seconds={15} watch="installments" />
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Supplier installments</h1>
        <p className="text-sm text-muted-foreground">
          Purchases and bank loans paid by monthly amortization — by post-dated cheque, or in cash through a Cash
          Request. Each plan&apos;s cheques also show in Check Monitoring and count in its cash position, and its
          payments count on the <a href="/budget" className="text-primary hover:underline">Budget</a>.
        </p>
      </div>
      <InstallmentsBoard
        plans={views}
        canKeep={canKeep}
        admin={who.admin}
        todayYMD={todayYMD}
        suppliers={suppliers.map((s) => s.company).filter(Boolean)}
        pos={pos}
        focusId={sp?.id ?? null}
        ceiling={ceiling}
      />
      <RecurringBills bills={bills} canKeep={canKeepBills(who)} admin={who.admin} todayYMD={todayYMD} targets={billTargets} focusId={sp?.bill ?? null} />
    </div>
  );
}
