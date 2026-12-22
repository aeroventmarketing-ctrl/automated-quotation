import { CASH_EXTRAS_PREFIX, cashExtrasKey, coerceCashExtras } from "@/lib/cash-request-extras";
import { loadBudgetMonth, loadCashBudgetLines } from "@/lib/budget-data";
import type { BudgetUsage } from "./budget-usage";
import { prisma } from "@/lib/db";
import { AutoRefresh } from "@/components/auto-refresh";
import { getCurrentUser, isAdmin } from "@/lib/auth";
import { getWorkflowRoles, userHasWorkflowRole, usersWithWorkflowRole, type WorkflowRoleKey } from "@/lib/workflow-roles";
import { Card, CardContent } from "@/components/ui/card";
import { requestorDeptKey, requisitionDeptLabel, PRODUCTION_DEPTS, REQUISITION_DEPTS } from "@/lib/order-workflow";
import { buildCashRequestRow, type CashRequestLike } from "@/lib/cash-request-row";
import type { CashActor } from "@/lib/cash-request";
import { CASH_EDIT_KEY_PREFIX, coerceCashEditRecord, type CashEditRecord } from "@/lib/cash-request-edit";
import { CashRequestForm } from "./cash-request-form";
import { CashRequestList } from "./cash-request-list";
import { COMPLETED_PAGE, wantsAllCompleted } from "@/lib/completed-page";

export const dynamic = "force-dynamic";

const phMonth = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila", year: "numeric", month: "2-digit" }).format(new Date()).slice(0, 7);

export default async function CashRequestsPage({ searchParams }: { searchParams?: Promise<{ id?: string; completed?: string }> }) {
  const sp = await searchParams;
  const highlightId = sp?.id;
  const allCompleted = wantsAllCompleted(sp, highlightId);
  const [viewer, assignments] = await Promise.all([getCurrentUser(), getWorkflowRoles()]);
  if (!viewer) return null;
  const admin = isAdmin(viewer);
  const has = (r: WorkflowRoleKey) => userHasWorkflowRole(assignments, viewer.id, r);
  // Finance roles (and admins) monitor everyone's requests; everyone else sees
  // only the requests they raised themselves.
  const finance = admin || has("accounting") || has("payment_approver");
  // The requestor's own department — fixed on the cash-request form (not selectable).
  const cashDeptKey = requestorDeptKey((role) => has(role as WorkflowRoleKey));
  const cashDept = { key: cashDeptKey, label: requisitionDeptLabel(cashDeptKey) };
  // Accounting, Purchaser, Technical Head, Logistics (and admins) may pick any of
  // the 5 departments (incl. Office); the Plant Manager and Warehouseman pick the 4
  // production departments (never Office).
  const plantMgrDepts = admin || has("accounting") || has("purchaser") || has("technical_head") || has("logistics")
    ? REQUISITION_DEPTS.map((d) => ({ key: d.key, label: d.label }))
    : has("plant_manager") || has("warehouse")
    ? PRODUCTION_DEPTS.map((d) => ({ key: d.key, label: d.label }))
    : undefined;

  const userName = new Map<string, string>();
  const namesForActor = (actor: CashActor): string[] => {
    if (actor === "requestor") return [];
    return usersWithWorkflowRole(assignments, actor).map((uid) => userName.get(uid)).filter((n): n is string => !!n);
  };

  // Finance roles see how much of each budget line this month has used (lib/budget) — a hint, never a block.
  const usage: BudgetUsage | null = finance
    ? await loadBudgetMonth(phMonth())
        .then((d) => Object.fromEntries(d.month.rows.filter((r) => r.key !== "surplus").map((r) => [r.key, { actual: r.actual, target: r.target }])))
        .catch(() => null)
    : null;

  let rows: ReturnType<typeof buildCashRequestRow>[] = [];
  let completedTotal = 0;
  let tableMissing = false;
  try {
    // Live requests and settled ones are fetched separately so the settled
    // archive — the collapsed "Completed cash vouchers" box — can be paged
    // without ever squeezing a live request out of the list. `SETTLED` is the
    // whole of the completed bucket (`cashBucket`), so this split is exactly the
    // one the list makes below, made in SQL instead.
    const scope = finance ? {} : { requestedById: viewer.id };
    const [live, settled, settledTotal, allUsers, editRows] = await Promise.all([
      prisma.cashRequest.findMany({
        // Every open request — no cap. A cap of 100 hid older requests still
        // waiting to be liquidated (the owner searched #0001257 and got "No cash
        // requests match"): an open request is work, never an archive.
        where: { ...scope, status: { not: "SETTLED" } },
        orderBy: { createdAt: "desc" },
      }),
      prisma.cashRequest.findMany({
        where: { ...scope, status: "SETTLED" },
        orderBy: { createdAt: "desc" },
        ...(allCompleted ? {} : { take: COMPLETED_PAGE }),
      }),
      prisma.cashRequest.count({ where: { ...scope, status: "SETTLED" } }),
      prisma.user.findMany({ select: { id: true, name: true } }),
      // Edit histories (lib/cash-request-edit) — one row per request ever edited.
      prisma.appSetting.findMany({ where: { key: { startsWith: CASH_EDIT_KEY_PREFIX } }, select: { key: true, value: true } }),
    ]);
    const edits = new Map<string, CashEditRecord>(editRows.map((e) => [e.key.slice(CASH_EDIT_KEY_PREFIX.length), coerceCashEditRecord(e.value)]));
    completedTotal = settledTotal;
    const requests = [...live, ...settled];
    const budgetLines = await loadCashBudgetLines(requests.map((r) => r.id));
    // Row photos and supplier payments (lib/cash-request-extras).
    const extrasRows = await prisma.appSetting
      .findMany({ where: { key: { in: requests.map((r) => cashExtrasKey(r.id)) } }, select: { key: true, value: true } })
      .catch(() => []);
    const extras = new Map(extrasRows.map((e) => {
      const id = e.key.slice(CASH_EXTRAS_PREFIX.length);
      return [id, coerceCashExtras(e.value, id)] as const;
    }));
    allUsers.forEach((u) => userName.set(u.id, u.name));
    rows = requests.map((r) =>
      buildCashRequestRow(r as CashRequestLike, {
        admin,
        viewerId: viewer.id,
        hasRole: (role) => has(role),
        namesForActor,
        editRecord: edits.get(r.id) ?? null,
        budgetLine: budgetLines.get(r.id) ?? null,
        extras: extras.get(r.id) ?? null,
      }),
    );
  } catch {
    tableMissing = true;
  }

  return (
    <div className="space-y-6">
      <AutoRefresh seconds={8} watch="cash-requests" />
      <div>
        <h1 className="text-2xl font-bold">Cash requests</h1>
        <p className="text-sm text-muted-foreground">
          Request cash from Accounting. Accounting approves (or rejects) the request, prepares the voucher, the Approver approves &amp; releases the cash, Accounting hands it to you, then you liquidate it with receipts.
        </p>
      </div>

      <CashRequestForm fixedDept={cashDept} selectableDepts={plantMgrDepts} usage={usage} />

      <div className="space-y-2">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          {finance ? "All cash requests" : "My cash requests"}
        </h2>
        {tableMissing ? (
          <Card><CardContent className="py-8 text-center text-sm text-muted-foreground">Cash requests aren&apos;t set up yet — run the database migration.</CardContent></Card>
        ) : (
          <Card><CardContent className="pt-6"><CashRequestList rows={rows} highlightId={highlightId} completedTotal={completedTotal} usage={usage} /></CardContent></Card>
        )}
      </div>
    </div>
  );
}
