import { getCurrentUser, isAdmin } from "@/lib/auth";
import { getWorkflowRoles, userHasWorkflowRole, type WorkflowRoleKey } from "@/lib/workflow-roles";
import { AutoRefresh } from "@/components/auto-refresh";
import { Card, CardContent } from "@/components/ui/card";
import { canAttachCheck, canDownloadCheckRegister } from "@/lib/voucher-check";
import { checkWatchSummary, CHECK_NOTICE_DAYS } from "@/lib/check-monitor";
import { loadCheckRegister } from "@/lib/check-register";
import { PH_TIME_ZONE } from "@/lib/utils";
import { getCashPosition, computeCashPosition, canSeeCashPosition, canEditCashPosition, EMPTY_CASH_POSITION } from "@/lib/cash-position";
import { getReceivablesOutstanding } from "@/lib/receivables";
import { CheckMonitor } from "./check-monitor-table";
import { CashPositionPanel } from "./cash-position-panel";
import { InstallmentCheques } from "./installment-cheques";
import { installmentChequeRows, installmentChequeTotals } from "@/lib/installments";
import { loadInstallmentPlans } from "@/lib/installments-data";
import { ChequeWriterPanel } from "./cheque-writer";
import { getSavedPayees, listCheques } from "@/lib/cheque-data";
import { canWriteCheques, mergePayees } from "@/lib/cheque";
import { getSuppliers } from "@/lib/suppliers";

export const dynamic = "force-dynamic";

/**
 * Check monitoring — every check we have issued, watched towards the day it
 * clears, with the cleared ones on their own tab.
 *
 * Who sees it and who may act are deliberately different. Accounting and the
 * Payment Approver attach and read the checks, so they can SEE the schedule.
 * Clearing one and moving its date are **admin only** — the owner's answer when
 * asked directly.
 */
export default async function ChecksPage() {
  const viewer = await getCurrentUser();
  if (!viewer) return null;
  const assignments = await getWorkflowRoles();
  const admin = isAdmin(viewer);
  const canView = canAttachCheck({
    admin,
    workflowRoles: (["accounting", "payment_approver"] as WorkflowRoleKey[]).filter((r) => userHasWorkflowRole(assignments, viewer.id, r)),
  });
  // The panel under the register is narrower than the register — *"show this
  // part to admin and payment approver only."* The ROLE itself, not `canAct`,
  // which reads true for an admin and would make every admin look like the
  // Payment Approver to a rule that has to tell them apart.
  const cashActor = {
    admin,
    paymentApprover: userHasWorkflowRole(assignments, viewer.id, "payment_approver"),
    accounting: userHasWorkflowRole(assignments, viewer.id, "accounting"),
  };
  const showCash = canSeeCashPosition(cashActor);
  // …and so is taking the register away: *"admin/payment approver can download.
  // accounting role has mo capability to download."*
  const canDownload = canDownloadCheckRegister(cashActor);

  if (!canView) {
    return (
      <div className="space-y-2">
        <h1 className="text-2xl font-bold">Check monitoring</h1>
        <p className="text-sm text-muted-foreground">You don&apos;t have access to check monitoring.</p>
      </div>
    );
  }

  const todayYMD = new Intl.DateTimeFormat("en-CA", { timeZone: PH_TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());

  const canWrite = canWriteCheques(cashActor);
  const [rows, plans, cheques, savedPayees, suppliers] = await Promise.all([
    loadCheckRegister(todayYMD),
    loadInstallmentPlans(),
    canWrite ? listCheques() : Promise.resolve([]),
    canWrite ? getSavedPayees() : Promise.resolve([]),
    canWrite ? getSuppliers().catch(() => []) : Promise.resolve([]),
  ]);
  // The check writer — any payee: the suppliers, plus the names typed in before.
  const writer = canWrite ? (
    <ChequeWriterPanel cheques={cheques} payees={mergePayees([...suppliers.map((s) => s.company), ...savedPayees])} savedPayees={savedPayees} />
  ) : null;
  // Supplier installment PDCs (lib/installments) — listed under the register and
  // counted in the cash position, issued cheques only.
  const instRows = installmentChequeRows(plans, todayYMD);
  const instTotals = installmentChequeTotals(instRows);

  const summary = checkWatchSummary(rows);
  // The cash position sits under the register and is driven by it: First
  // Priority and Total Payables are the register's own totals, never re-derived.
  //
  // Not fetched at all for someone who may not see it. Rendering it and hiding
  // it would still ship the bank balance to their browser in the page payload,
  // where "hidden" means nothing.
  const cash = showCash
    ? await (async () => {
        const [saved, receivables] = await Promise.all([
          getCashPosition().catch(() => EMPTY_CASH_POSITION),
          // The same figure as the Management Dashboard's Receivables tile.
          getReceivablesOutstanding().catch(() => 0),
        ]);
        return computeCashPosition(saved, {
          firstPriority: summary.firstPriorityAmount + instTotals.firstPriority,
          totalPayables: summary.openAmount + instTotals.issued,
          receivables,
        });
      })()
    : null;

  return (
    <div className="space-y-4">
      <AutoRefresh seconds={8} watch="checks" />
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Check monitoring</h1>
        <p className="text-sm text-muted-foreground">
          Every check issued to a supplier, by the day it clears — plus the POs still <em>for payment</em>, whose
          check has not been written yet. Checks needing attention are those clearing within {CHECK_NOTICE_DAYS}{" "}
          days, today, or already past without being cleared.
        </p>
      </div>

      {writer}

      {rows.length === 0 && instRows.length > 0 ? (
        <>
          <InstallmentCheques rows={instRows} totals={instTotals} />
          {cash && <CashPositionPanel pos={cash} admin={canEditCashPosition(cashActor)} />}
        </>
      ) : rows.length === 0 ? (
        <Card>
          <CardContent className="py-8 text-center text-sm text-muted-foreground">
            Nothing to monitor yet. A purchase order appears here once it is due to be paid by check, and fills in
            with its number, amount and clearing date once the photo of that check is attached and read.
          </CardContent>
        </Card>
      ) : (
        <>
          <CheckMonitor rows={rows} summary={summary} admin={admin} canDownload={canDownload} todayYMD={todayYMD} />
          {instRows.length > 0 && <InstallmentCheques rows={instRows} totals={instTotals} />}
          {cash && <CashPositionPanel pos={cash} admin={canEditCashPosition(cashActor)} />}
        </>
      )}
    </div>
  );
}
