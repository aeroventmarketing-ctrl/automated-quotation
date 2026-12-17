import Link from "next/link";
import { readClientDue } from "@/lib/order-client-due";
import { isRushActive, rushDaysLeft } from "@/lib/rush-order";
import { RushBadge } from "@/components/rush-badge";
import { ClipboardList, Wallet, PackageX, Percent, TrendingUp, Factory, AlertTriangle, ShoppingCart, CalendarClock, CalendarRange, Coins, CalendarDays, Scale, Banknote, RotateCcw, Store, Zap, PiggyBank } from "lucide-react";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatCurrency, formatDateTime } from "@/lib/utils";
import { coerceLiquidation, isLiquidated, liquidationVariance } from "@/lib/cash-request";
import { AI_RECEIPT_READ_LIMIT } from "@/lib/ai/limits";
import { payableTotal, round2 } from "@/lib/quote";
import { getPrintedVouchers } from "@/lib/purchase-voucher";
import { checkWatchSummary } from "@/lib/check-monitor";
import { loadCheckRegister } from "@/lib/check-register";
import { installmentsDueThisMonth } from "@/lib/installments";
import { cashRequestStatuses, loadInstallmentPlans } from "@/lib/installments-data";
import { coerceCheckDocs } from "@/lib/voucher-check";
import { coercePurchaseOrder, poTotals } from "@/lib/purchase-order";
import { loadBudgetMonth } from "@/lib/budget-data";
import { coerceReconciliation, isReconciled } from "@/lib/purchase-reconcile";
import { saleFromClassification, isSaleConfirmed, collectedTotal } from "@/lib/sale";
import { buildCommissions, allDeals, isPayable, commissionToday, type CommissionDeal } from "@/lib/sales-commission";
import { readOrderWorkflow, stageIndex, ORDER_STAGES, PRODUCTION_DEPTS, requisitionDeptLabel, type OrderStage } from "@/lib/order-workflow";
import { getCurrentUser, canApprove, isAdmin } from "@/lib/auth";
import { getWorkflowRoles, userHasWorkflowRole, workflowRoleLabel, type WorkflowRoleKey } from "@/lib/workflow-roles";
import { coercePurchaseReturns, nextReturnStage, returnStageDef, isReturnComplete } from "@/lib/purchase-returns";
import { ScheduleCalendar } from "./schedule-calendar";
import { scheduleApproverNames } from "@/lib/approver-directory";
import { buildScheduleView, expandOccurrences, type ScheduleView } from "@/lib/schedule";
import { getCalendars } from "@/lib/calendars";
import { DepartmentPnl } from "./department-pnl";
import { getDepartmentPnl, getExpensesReport, getExpenseCheckRecon, type PnlReport, type ExpensesReport as ExpensesReportData, type ExpenseCheckRecon } from "./pnl-actions";
import { ExpenseCheckReconCard } from "../my-dashboard/expense-check-recon";
import { ExpensesReport } from "../my-dashboard/expenses-report";
import { PayrollEditor } from "./payroll-editor";
import { canManagePayroll, getPayrollMonth } from "./payroll-actions";
import type { DeptSplit } from "@/lib/department-pnl";
import { saleRecognitionDate, manilaYMD } from "@/lib/department-pnl";
import { countsAsReceivable, receivableOf, RECEIVABLE_EPSILON } from "@/lib/receivables";
import { slimClassificationByOrder, withSlimClassification } from "@/lib/slim-classification";
import { FanCogsEditor } from "./fan-cogs-editor";
import { CashVouchersCard, type CashVoucherView } from "./cash-vouchers-card";
import { listFanCogs, type FanCogsRowView } from "./fan-cogs-actions";
import { getTestMode } from "@/lib/test-mode";
import { getAlertGoLive, alertsSuppressedNow, alertGoLiveCreatedAtFilter } from "@/lib/alert-golive";
import { TestModeBanner } from "@/components/test-mode-banner";
import { ActivityBell } from "@/components/activity-bell";
import { AutoRefresh } from "@/components/auto-refresh";

export const dynamic = "force-dynamic";

const CURRENCY = "PHP";

// Ordinal blue ramp (light→dark) for the order pipeline phases — a progression,
// validated against the reference palette. Departments use categorical hues.
const PHASE_COLOR: Record<string, string> = {
  "Phase 1": "#9ec5f4",
  "Phase 2": "#6da7ec",
  "Phase 3": "#5598e7",
  "Phase 4": "#3987e5",
  "Phase 5": "#2a78d6",
  "Closed": "#1c5cab",
};
// The donut shows each order's linear phase (these sum to the order total).
const PHASE_ORDER = ["Phase 1", "Phase 2", "Phase 5", "Closed"];

/** Whole-day difference (target − reference), both YYYY-MM-DD. Negative = past. */
function daysBetween(fromYMD: string, toYMD: string): number {
  const p = (s: string) => { const [y, m, d] = s.split("-").map(Number); return Date.UTC(y, m - 1, d); };
  return Math.round((p(toYMD) - p(fromYMD)) / 86_400_000);
}
function fmtDue(due: string): string {
  const [y, m, d] = due.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-PH", { month: "short", day: "numeric" });
}
// The legend lists every phase; 3 (materials) & 4 (purchasing) run concurrently
// within production, so they're shown as separate counts, not donut arcs.
const LEGEND_PHASES = ["Phase 1", "Phase 2", "Phase 3", "Phase 4", "Phase 5", "Closed"];
const DEPT_COLOR: Record<string, string> = {
  fans: "#2a78d6",
  duct: "#1baf7a",
  accessories: "#eda100",
  motor: "#e87ba4",
};

/** A donut with an inner label. Segments carry a 2px surface gap between fills. */
function Donut({ data, total, size = 148, thickness = 20 }: { data: { label: string; value: number; color: string }[]; total: number; size?: number; thickness?: number }) {
  const r = (size - thickness) / 2;
  const c = 2 * Math.PI * r;
  const gap = total > 0 ? 2 : 0; // px surface gap between segments
  let offset = 0;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="shrink-0" role="img" aria-label="Orders by phase">
      <g transform={`rotate(-90 ${size / 2} ${size / 2})`}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={thickness} className="stroke-muted" />
        {total > 0 && data.filter((d) => d.value > 0).map((d, i) => {
          const dash = (d.value / total) * c;
          const seg = Math.max(dash - gap, 0.5);
          const el = (
            <circle key={i} cx={size / 2} cy={size / 2} r={r} fill="none" stroke={d.color} strokeWidth={thickness}
              strokeDasharray={`${seg} ${c - seg}`} strokeDashoffset={-offset} />
          );
          offset += dash;
          return el;
        })}
      </g>
    </svg>
  );
}

/** A thin horizontal bar with a rounded data-end, direct-labelled. Rows with a
 *  value and an href become a clickable drill-down link. */
function Bar({ label, value, max, color, tag, href }: { label: string; value: number; max: number; color: string; tag?: string; href?: string }) {
  const pct = max > 0 ? (value > 0 ? Math.max((value / max) * 100, 5) : 0) : 0;
  const inner = (
    <div className="flex items-center gap-3 text-sm" title={`${label}: ${value}`}>
      <span className={`w-36 shrink-0 truncate sm:w-44 ${value > 0 ? "" : "text-muted-foreground"}`}>{label}</span>
      <div className="relative h-2.5 flex-1 overflow-hidden rounded-full bg-muted">
        <div className="absolute inset-y-0 left-0 rounded-full transition-all" style={{ width: `${pct}%`, backgroundColor: value > 0 ? color : "transparent" }} />
      </div>
      <span className={`w-7 text-right tabular-nums ${value > 0 ? "font-semibold" : "text-muted-foreground"}`}>{value}</span>
      {tag !== undefined && <span className="hidden w-14 text-[10px] font-medium uppercase tracking-wide text-muted-foreground sm:inline">{tag}</span>}
    </div>
  );
  if (href && value > 0) {
    return <Link href={href} className="-mx-1.5 block rounded-md px-1.5 py-0.5 transition-colors hover:bg-accent">{inner}</Link>;
  }
  return inner;
}

export default async function ManagementPage() {
  // Alerts go-live gate: while it's on, the whole dashboard is scoped to activity
  // from the go-live moment onward — before launch it's blank, after launch only
  // records created after go-live count, so the pre-launch backlog never shows.
  const alertGate = await getAlertGoLive();
  const goLiveCutoff = alertGoLiveCreatedAtFilter(alertGate); // { gt: Date } | undefined
  const createdFilter = goLiveCutoff ? { createdAt: goLiveCutoff } : {};
  // Orders are recognised on their sale's payment / PO date (not creation), so a
  // pre-launch order paid after go-live still counts. Everything else (stock,
  // vouchers, purchasing, …) keys off its own activity/creation date above.
  const goLiveFloorYMD = alertGate.on ? manilaYMD(alertGate.at) : null;

  const [wonQuotes, slim, stockItems, commissions, prPending] = await Promise.all([
    // Source from confirmed sales — NOT inquiry.status === "WON". A quotation
    // revision reopens the inquiry (status leaves WON), so a WON filter drops
    // confirmed, already-paid orders. isSaleConfirmed below is the real gate,
    // exactly as the departmental P&L does it.
    //
    // Same pair of narrowings as `lib/finance-monitor`, which this page is a
    // twin of — the `where` is the necessary condition behind `isSaleConfirmed`
    // below (false unless the sale carries a PO), so it cannot drop a quotation
    // the loop would have kept, and the gate still runs on everything returned.
    //
    // `classification` comes from `slimClassificationByOrder` alongside this
    // query, with the revision history this page never opens subtracted in
    // Postgres — the same shape the approver alarm uses.
    prisma.quotation.findMany({
      where: { classification: { path: ["sale", "po"], not: Prisma.DbNull } },
      select: { id: true, total: true, discountPct: true, vatMode: true, quoteNumber: true, inquiry: { select: { customer: { select: { id: true, company: true } } } } },
    }),
    slimClassificationByOrder(),
    // Only the five fields the low-stock filter and its rows read.
    prisma.stockItem.findMany({
      where: { active: true, ...createdFilter },
      orderBy: { name: "asc" },
      select: { id: true, name: true, unit: true, quantity: true, reorderLevel: true },
    }).catch(() => []),
    // Entitlement is computed from the confirmed sales themselves (rules 1–6 in
    // `lib/sales-commission`), not read off the Commission table — that table
    // only records what was PAID. No go-live filter: a commission is money
    // someone earned, not an alert to be silenced before launch.
    buildCommissions().then(allDeals).catch(() => [] as CommissionDeal[]),
    prisma.purchaseRequest.findMany({ where: { status: { notIn: ["COMPLETED", "REJECTED"] }, ...createdFilter }, select: { id: true, quotationId: true } }).catch(() => []),
  ]);

  // Orders (by quotation id) that currently have an open purchase request → Phase 4.
  const openPrQuoteIds = new Set(prPending.map((p) => p.quotationId).filter((x): x is string => !!x));

  // Team calendar — anyone may add; an Engineer / Admin / Approver approves.
  const [viewer, assignments] = await Promise.all([getCurrentUser(), getWorkflowRoles()]);
  const canApproveSchedule =
    viewer != null && (canApprove(viewer) || userHasWorkflowRole(assignments, viewer.id, "payment_approver" as WorkflowRoleKey));
  let scheduleRows: ScheduleView[] = [];
  let scheduleUsers: { id: string; name: string }[] = [];
  let scheduleCalendars: string[] = ["General"];
  let scheduleMissing = false;
  try {
    const since = new Date(Date.now() - 180 * 86_400_000); // keep ~6 months of history
    const [rows, allUsers, cals] = await Promise.all([
      prisma.schedule.findMany({ where: { OR: [{ startAt: { gte: since } }, { NOT: { recurrence: null } }] }, orderBy: { startAt: "asc" } }),
      prisma.user.findMany({ select: { id: true, name: true }, orderBy: { name: "asc" } }),
      getCalendars().catch(() => ["General"]),
    ]);
    scheduleUsers = allUsers;
    scheduleCalendars = cals;
    const base = rows.map((s) => buildScheduleView(s, { viewerId: viewer?.id, canDecide: canApproveSchedule }));
    scheduleRows = expandOccurrences(base, since.getTime(), Date.now() + 365 * 86_400_000);
  } catch {
    scheduleMissing = true;
  }
  const scheduleApprovers = await scheduleApproverNames().catch(() => []);

  // Before launch, hold the Management Dashboard's live figures back — every card
  // is shown as an empty box ("Available at go-live"), and only the team calendar
  // stays active. Once the moment passes, the dashboard returns, scoped to
  // post-go-live activity (via `createdFilter` above) while the gate stays on.
  if (alertsSuppressedNow(alertGate)) {
    const gatedTiles = [
      { label: "Open Orders", icon: ClipboardList },
      { label: "Counter Sales (Mo.)", icon: Store },
      { label: "Receivables", icon: Wallet },
      { label: "Low / Out of Stock", icon: PackageX },
      { label: "Unpaid Commissions", icon: Percent },
    ];
    const gatedTop = [
      { label: "Order pipeline", icon: TrendingUp, wide: true },
      { label: "Production load", icon: Factory, wide: false },
    ];
    const gatedSections = [
      { label: "Departmental P&L", icon: Scale },
      { label: "Departmental payroll", icon: Banknote },
      { label: "Fan-body COGS", icon: Factory },
      { label: "Unreconciled payments", icon: Coins },
      { label: "Cash liquidations", icon: Scale },
      { label: "Returns to supplier", icon: RotateCcw },
      { label: "Receivables", icon: Wallet },
      { label: "Stock alerts", icon: AlertTriangle },
      { label: "Purchasing & commissions", icon: ShoppingCart },
      { label: "Cash vouchers", icon: Banknote },
    ];
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Management Dashboard</h1>
            <p className="text-sm text-muted-foreground">
              Live figures open at go-live ({formatDateTime(new Date(alertGate.at))}). Until then the boxes stay empty and only the team calendar is active.
            </p>
          </div>
        </div>

        {/* KPI tile shells — labels only, figures fill in at go-live. */}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {gatedTiles.map((t) => {
            const Icon = t.icon;
            return (
              <Card key={t.label} className="relative overflow-hidden shadow-sm">
                <span className="absolute inset-x-0 top-0 h-1 bg-muted" />
                <CardContent className="flex items-start justify-between gap-2 pt-5">
                  <div className="min-w-0">
                    <div className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">{t.label}</div>
                    <div className="mt-1 text-2xl font-bold text-muted-foreground">—</div>
                    <div className="mt-0.5 text-xs text-muted-foreground">at go-live</div>
                  </div>
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                    <Icon className="h-4 w-4" />
                  </span>
                </CardContent>
              </Card>
            );
          })}
        </div>

        {/* Order pipeline + production load shells. */}
        <div className="grid gap-4 lg:grid-cols-3">
          {gatedTop.map((s) => {
            const Icon = s.icon;
            return (
              <Card key={s.label} className={`shadow-sm ${s.wide ? "lg:col-span-2" : ""}`}>
                <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-sm"><Icon className="h-4 w-4 text-muted-foreground" /> {s.label}</CardTitle></CardHeader>
                <CardContent><p className="py-8 text-center text-sm text-muted-foreground">Available at go-live.</p></CardContent>
              </Card>
            );
          })}
        </div>

        {/* Team calendar — the one live section before go-live. */}
        <Card className="shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm"><CalendarDays className="h-4 w-4 text-muted-foreground" /> Team calendar</CardTitle>
          </CardHeader>
          <CardContent>
            {scheduleMissing ? (
              <p className="py-6 text-center text-sm text-muted-foreground">The calendar isn&rsquo;t set up yet.</p>
            ) : (
              <ScheduleCalendar schedules={scheduleRows} canApprove={canApproveSchedule} viewerId={viewer?.id ?? ""} users={scheduleUsers} calendars={scheduleCalendars} canManageCalendars={canApproveSchedule} scheduleApprovers={scheduleApprovers} />
            )}
          </CardContent>
        </Card>

        {/* Remaining section shells. */}
        {gatedSections.map((s) => {
          const Icon = s.icon;
          return (
            <Card key={s.label} className="shadow-sm">
              <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-sm"><Icon className="h-4 w-4 text-muted-foreground" /> {s.label}</CardTitle></CardHeader>
              <CardContent><p className="py-8 text-center text-sm text-muted-foreground">Available at go-live.</p></CardContent>
            </Card>
          );
        })}
      </div>
    );
  }

  // Today in Manila (PH) for consistent deadline maths regardless of server TZ.
  const phToday = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  const testMode = await getTestMode();

  // Departmental P&L — default to the current Manila month.
  const pnlYm = phToday.slice(0, 7);
  const [pnlYear, pnlMonth] = pnlYm.split("-").map(Number);
  const pnlTo = `${pnlYm}-${String(new Date(Date.UTC(pnlYear, pnlMonth, 0)).getUTCDate()).padStart(2, "0")}`;
  let initialPnl: PnlReport | null = null;
  try {
    initialPnl = await getDepartmentPnl(`${pnlYm}-01`, pnlTo);
  } catch {
    initialPnl = null;
  }
  // Expenses records report — moved here from the admin Production Dashboard.
  // Auth-gated inside getExpensesReport (Accounting / admin); null for others.
  let initialExpenses: ExpensesReportData | null = null;
  try {
    initialExpenses = await getExpensesReport(`${pnlYm}-01`, phToday);
  } catch {
    initialExpenses = null;
  }
  // Expenses ↔ Checks reconciliation — same range, same gate (Accounting / admin).
  let initialRecon: ExpenseCheckRecon | null = null;
  try {
    initialRecon = await getExpenseCheckRecon(`${pnlYm}-01`, phToday);
  } catch {
    initialRecon = null;
  }
  // Payroll editor — Admin / Approver only. Null payroll = table not migrated.
  let canEditPayroll = false;
  let initialPayroll: DeptSplit | null = null;
  let initialFanCogs: FanCogsRowView[] | null = null;
  if (viewer) {
    try {
      canEditPayroll = await canManagePayroll(viewer);
      if (canEditPayroll) initialPayroll = await getPayrollMonth(pnlYm);
    } catch {
      initialPayroll = null;
    }
    if (canEditPayroll) {
      try {
        initialFanCogs = await listFanCogs();
      } catch {
        initialFanCogs = null;
      }
    }
  }

  const stageCount = new Map<OrderStage, number>();
  const prodActive = new Map<string, number>();
  // Unfinished job orders with a deadline within 3 days or already past.
  const atRisk: { orderId: string; company: string; quoteNumber: string; dept: string; dueAt: string; days: number }[] = [];
  // Orders whose collected amount (cash + EWT) doesn't yet settle the deal value.
  const unbalanced: { orderId: string; customerId: string; company: string; quoteNumber: string; value: number; collected: number; balance: number; delivered: boolean; closed: boolean }[] = [];
  // Open RUSH orders — the Rush orders tile and list.
  const rushRows: { orderId: string; quoteNumber: string; company: string; daysLeft: number | null; stage: string; since: string | null }[] = [];
  let orderCount = 0;
  let outstanding = 0;
  let openOrders = 0;
  let billed = 0;
  let collected = 0;
  let materialsCount = 0; // Phase 3: orders with an open material request
  let purchasingCount = 0; // Phase 4: orders with an open purchase request

  for (const row of wonQuotes) {
    const q = withSlimClassification(row, slim);
    const sale = saleFromClassification(q.classification);
    if (!sale || !isSaleConfirmed(sale)) continue;
    // RUSH orders still open (lib/rush-order) — counted whatever the go-live
    // gate below says: a rush is about today, not about receivables.
    {
      const rwf = readOrderWorkflow(q.classification);
      if (rwf.stage !== "closed" && isRushActive(q.classification)) {
        const stamps = Object.values(rwf.approvals ?? {}).map((x) => (x as { at?: string } | null)?.at).filter((t): t is string => !!t).sort();
        rushRows.push({
          orderId: q.id,
          quoteNumber: q.quoteNumber,
          company: q.inquiry?.customer?.company ?? "—",
          daysLeft: rushDaysLeft(readClientDue(q.classification)?.date, phToday),
          stage: ORDER_STAGES.find((x) => x.key === rwf.stage)?.label ?? rwf.stage,
          since: stamps.at(-1) ?? null,
        });
      }
    }
    // Go-live gate on → skip orders recognised (paid / PO-dated) before launch
    // day. Shared with the Check Monitoring cash position, so the Receivables
    // figure is identical on both screens.
    if (!countsAsReceivable(sale, goLiveFloorYMD)) continue;
    orderCount++;
    const wf = readOrderWorkflow(q.classification);
    stageCount.set(wf.stage, (stageCount.get(wf.stage) ?? 0) + 1);
    if (wf.stage !== "closed") openOrders++;

    // Phase 3 & 4 run within production — count orders still awaiting materials
    // (an open MRF) or with a purchase request in progress.
    if (wf.materialRequests.some((m) => m.status === "requested" || m.status === "purchasing" || m.status === "partial")) materialsCount++;
    if (openPrQuoteIds.has(q.id)) purchasingCount++;

    // The same rule the cash position uses — one definition, two screens.
    const { value, paid, balance } = receivableOf(q, sale);
    billed = round2(billed + value);
    collected = round2(collected + paid);
    if (balance > RECEIVABLE_EPSILON) {
      outstanding = round2(outstanding + balance);
      unbalanced.push({
        orderId: q.id,
        customerId: q.inquiry?.customer?.id ?? "",
        company: q.inquiry?.customer?.company ?? "—",
        quoteNumber: q.quoteNumber,
        value,
        collected: paid,
        balance,
        // Delivered (or later) with a balance = collection is overdue; closed =
        // the order finished yet the payment was never fully settled/reconciled.
        delivered: stageIndex(wf.stage) >= stageIndex("delivered"),
        closed: wf.stage === "closed",
      });
    }

    if (wf.stage === "in_production" || wf.stage === "jo_received" || wf.stage === "producing") {
      for (const d of PRODUCTION_DEPTS) {
        const jo = wf.jobOrders[d.key];
        if (jo && jo.status !== "finished") prodActive.set(d.key, (prodActive.get(d.key) ?? 0) + 1);
      }
    }

    // Job-order deadlines at risk: unfinished, due within 3 days or overdue.
    for (const d of PRODUCTION_DEPTS) {
      const jo = wf.jobOrders[d.key];
      if (!jo || jo.status === "finished" || !jo.dueAt) continue;
      const days = daysBetween(phToday, jo.dueAt);
      if (days > 3) continue;
      atRisk.push({ orderId: q.id, company: q.inquiry?.customer?.company ?? "—", quoteNumber: q.quoteNumber, dept: d.label, dueAt: jo.dueAt, days });
    }
  }
  atRisk.sort((a, b) => a.days - b.days);
  const overdueCount = atRisk.filter((a) => a.days < 0).length;
  const dueSoonCount = atRisk.filter((a) => a.days >= 0).length;

  // Delivered-but-unpaid orders are the urgent ones — surface them first, then by
  // the largest balance.
  unbalanced.sort((a, b) => Number(b.delivered) - Number(a.delivered) || b.balance - a.balance);
  const deliveredUnpaid = unbalanced.filter((u) => u.delivered).length;

  const lowStock = stockItems.filter((i) => {
    const q = Number(i.quantity);
    const r = Number(i.reorderLevel);
    return q <= 0 || (r > 0 && q <= r);
  });
  // Commissions come from the same engine as the Commissions page the tile links
  // to, so the two can never disagree: a deal is payable only once its month
  // cleared ₱1M, the client has fully paid, and no payout has been recorded.
  const payableCommissions = commissions.filter((d) => isPayable(d, commissionToday()));
  const unpaidCommission = round2(payableCommissions.reduce((a, c) => a + c.amount, 0));
  const nextCommissionPayout = payableCommissions.map((c) => c.payoutYMD).filter((d): d is string => !!d).sort()[0] ?? null;

  // Printed cash vouchers — number, details, and whether they tally with the
  // approved requests they cover (voucher total vs Σ current net PO amounts).
  const printedVouchers = (await getPrintedVouchers().catch(() => []))
    .filter((v) => !goLiveCutoff || (v.printedAt && new Date(v.printedAt) > goLiveCutoff.gt));
  const voucherPrIds = [...new Set(printedVouchers.flatMap((v) => v.ids))];
  const voucherPrs = voucherPrIds.length
    ? await prisma.purchaseRequest.findMany({ where: { id: { in: voucherPrIds } }, select: { id: true, po: true, reconciliation: true } }).catch(() => [])
    : [];
  const voucherPrNet = new Map(voucherPrs.map((pr) => { const po = coercePurchaseOrder(pr.po); return [pr.id, po ? poTotals(po).net : 0]; }));
  const voucherReconciled = new Map(voucherPrs.map((pr) => [pr.id, isReconciled(coerceReconciliation(pr.reconciliation))]));
  const poVoucherViews: CashVoucherView[] = printedVouchers.map((v) => {
    const approvedTotal = round2(v.ids.reduce((s, id) => s + (voucherPrNet.get(id) ?? 0), 0));
    const amountMatches = Math.abs(approvedTotal - round2(v.total)) < 0.01;
    // Every covered request's voucher reconciliation has been recorded.
    const reconciled = v.ids.length > 0 && v.ids.every((id) => voucherReconciled.get(id));
    const state: "mismatch" | "awaiting" | "tallied" = !amountMatches ? "mismatch" : reconciled ? "tallied" : "awaiting";
    return {
      no: v.no, kind: "po" as const, paidTo: v.paidTo,
      detail: v.lines.map((l) => l.description).filter(Boolean).join("; "),
      total: v.total, approvedTotal, state, cashStatus: null, statusLabel: null,
      printedByName: v.printedByName, printedAt: v.printedAt,
      href: v.ids.length ? `/purchasing/po/${v.ids[0]}/view` : "/purchasing",
    };
  });
  // Released cash-request vouchers (operating-expense cash vouchers — not PO-tied).
  // Released after go-live (mirrors the PO vouchers' printedAt > cutoff filter).
  const RELEASED_CASH = new Set(["CASH_RELEASED", "DISBURSED", "RECEIVED", "LIQUIDATED", "SETTLED"]);
  const CASH_SHORT_STATUS: Record<string, string> = {
    CASH_RELEASED: "Released", DISBURSED: "Handed over", RECEIVED: "Received", LIQUIDATED: "Liquidated", SETTLED: "Settled",
  };
  const cashCrs = await prisma.cashRequest
    .findMany({
      where: { releasedAt: goLiveCutoff ? { not: null, gt: goLiveCutoff.gt } : { not: null } },
      select: { id: true, number: true, purpose: true, amount: true, requestedByName: true, voucherByName: true, releasedByName: true, voucherAt: true, releasedAt: true, status: true },
    })
    .catch(() => []);
  const cashVoucherViews: CashVoucherView[] = cashCrs
    .filter((cr) => RELEASED_CASH.has(cr.status) && cr.releasedAt)
    .map((cr) => {
      const total = round2(Number(cr.amount) || 0);
      return {
        no: cr.number, kind: "cash" as const, paidTo: cr.requestedByName || "—",
        detail: cr.purpose || "", total, approvedTotal: total, state: "tallied" as const,
        cashStatus: cr.status, statusLabel: CASH_SHORT_STATUS[cr.status] ?? cr.status,
        printedByName: cr.voucherByName || cr.releasedByName || cr.requestedByName || "",
        printedAt: (cr.voucherAt ?? cr.releasedAt)!.toISOString(),
        href: `/cash-requests/${cr.id}/voucher`,
      };
    });
  const voucherViews: CashVoucherView[] = [...poVoucherViews, ...cashVoucherViews].sort((a, b) => b.printedAt.localeCompare(a.printedAt));

  // Phase distribution for the donut.
  const phaseCount = new Map<string, number>();
  for (const s of ORDER_STAGES) {
    const n = stageCount.get(s.key) ?? 0;
    if (n > 0) phaseCount.set(s.phase, (phaseCount.get(s.phase) ?? 0) + n);
  }
  const phaseData = PHASE_ORDER.filter((p) => (phaseCount.get(p) ?? 0) > 0).map((p) => ({ label: p, value: phaseCount.get(p) ?? 0, color: PHASE_COLOR[p] }));
  const maxStage = Math.max(1, ...ORDER_STAGES.map((s) => stageCount.get(s.key) ?? 0));

  const totalProd = [...prodActive.values()].reduce((a, b) => a + b, 0);
  const maxDept = Math.max(1, ...PRODUCTION_DEPTS.map((d) => prodActive.get(d.key) ?? 0));

  const collectedPct = billed > 0 ? Math.round((collected / billed) * 100) : 0;

  // Cash liquidations — discrepancies (change / over), AI-read-limit notices and
  // settled ones, for a manager to review at a glance. Each row opens the cash
  // request.
  type LiqState = "pending" | "ai_limit" | "escalated" | "approved" | "settled";
  const cashLiq: {
    id: string; number: string; purpose: string; requestor: string;
    released: number; spent: number | null; variance: number; liquidated: boolean;
    kind: "balanced" | "change" | "over"; state: LiqState; aiLimit: boolean; when: string;
  }[] = [];
  try {
    const crs = await prisma.cashRequest.findMany({
      where: { status: { in: ["RECEIVED", "LIQUIDATED", "SETTLED"] }, ...createdFilter },
      orderBy: { createdAt: "desc" },
      take: 200,
      select: { id: true, number: true, purpose: true, amount: true, requestedByName: true, liquidation: true },
    });
    for (const cr of crs) {
      const l = coerceLiquidation(cr.liquidation);
      const liquidated = isLiquidated(l);
      const v = liquidated ? liquidationVariance(Number(cr.amount), l) : null;
      const settled = !!l.settled?.at;
      const approved = !!l.approval?.at;
      const escalated = !!l.escalation?.at;
      const discrepancy = !!v && v.status !== "balanced";
      // The AI receipt-read limit was hit and it isn't resolved yet — Accounting
      // needs a manual entry or the admin/approver to allow more reads.
      const resolved = settled || approved || (liquidated && !discrepancy);
      const aiLimit = (l.aiReadCount ?? 0) >= AI_RECEIPT_READ_LIMIT && !resolved;
      // Show discrepancies (need authorising / settling), AI-limit notices, and
      // anything settled.
      if (!discrepancy && !settled && !aiLimit) continue;
      const state: LiqState = settled ? "settled" : approved ? "approved" : escalated ? "escalated" : discrepancy ? "pending" : "ai_limit";
      const stampAt = l.settled?.at ?? l.approval?.at ?? l.escalation?.at ?? l.aiReadEscalation?.at ?? l.recordedAt;
      cashLiq.push({
        id: cr.id, number: cr.number, purpose: cr.purpose, requestor: cr.requestedByName,
        released: v ? v.released : Number(cr.amount), spent: v ? v.spent : null, variance: v ? v.variance : 0,
        liquidated, kind: v ? v.status : "balanced", state, aiLimit, when: stampAt ? formatDateTime(new Date(stampAt)) : "",
      });
    }
  } catch {
    // Cash requests table not migrated yet — leave the list empty.
  }
  // Items needing action first (most urgent), then by state, settled last.
  const stateRank: Record<LiqState, number> = { pending: 0, ai_limit: 0, escalated: 1, approved: 2, settled: 3 };
  cashLiq.sort((a, b) => stateRank[a.state] - stateRank[b.state]);
  const openDiscrepancies = cashLiq.filter((c) => c.state !== "settled").length;

  // Supplier returns — the return-to-supplier lifecycle, surfaced for admin /
  // payment-approver monitoring (notification + live status).
  const seesReturns = viewer != null && (isAdmin(viewer) || userHasWorkflowRole(assignments, viewer.id, "payment_approver" as WorkflowRoleKey));
  type ReturnRow = { key: string; items: string; orderRef: string; stageLabel: string; awaiting: string | null; done: boolean; when: string; href: string };
  const returnRows: ReturnRow[] = [];
  if (seesReturns) {
    const retPrs = await prisma.purchaseRequest
      .findMany({ where: createdFilter, select: { id: true, quotationId: true, dept: true, returns: true, quotation: { select: { quoteNumber: true } } } })
      .catch(() => [] as { id: string; quotationId: string | null; dept: string | null; returns: unknown; quotation: { quoteNumber: string | null } | null }[]);
    for (const pr of retPrs) {
      const rets = coercePurchaseReturns(pr.returns);
      if (rets.length === 0) continue;
      const orderRef = pr.quotationId ? (pr.quotation?.quoteNumber ?? "Order") : `Requisition · ${requisitionDeptLabel(pr.dept)}`;
      const href = pr.quotationId ? `/orders/${pr.quotationId}` : "/purchasing";
      for (const r of rets) {
        const done = isReturnComplete(r.stage);
        const next = nextReturnStage(r.stage);
        const stamps = Object.values(r.stamps).filter(Boolean) as { at: string }[];
        const when = stamps.map((s) => s.at).sort().at(-1) ?? r.raisedAt ?? "";
        returnRows.push({
          key: `${pr.id}:${r.id}`,
          items: r.items,
          orderRef,
          stageLabel: returnStageDef(r.stage).label,
          awaiting: done || !next || !next.role ? null : `${next.advanceLabel} (${workflowRoleLabel(next.role)})`,
          done,
          when,
          href,
        });
      }
    }
    // Open returns first, newest within each group.
    returnRows.sort((a, b) => Number(a.done) - Number(b.done) || b.when.localeCompare(a.when));
  }
  const openReturns = returnRows.filter((r) => !r.done).length;

  // Counter sales (walk-in) completed this calendar month — but not before go-live.
  const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  const csStart = goLiveCutoff && goLiveCutoff.gt > monthStart ? goLiveCutoff.gt : monthStart;
  const counterMonth = await prisma.counterSale
    .aggregate({ _sum: { total: true }, _count: true, where: { status: "COMPLETED", completedAt: { gte: csStart } } })
    .catch(() => null);
  const csMonthTotal = Number(counterMonth?._sum.total ?? 0);
  const csMonthCount = counterMonth?._count ?? 0;

  // Check monitoring — every issued check by the day it clears. Kept beside the
  // commission tile because both are money leaving on a date, not on an event.
  // The SAME loader the register uses, so the tile and the page can never
  // disagree about how many checks are outstanding or for how much.
  const checkRows = await loadCheckRegister(phToday);
  const checks = checkWatchSummary(checkRows);
  // Supplier installments (lib/installments) — the owner's "Due this month" tile.
  const instPlans = await loadInstallmentPlans();
  const instCash = await cashRequestStatuses(instPlans).catch(() => new Map<string, string>());
  const inst = installmentsDueThisMonth(instPlans, phToday, (id) => instCash.get(id) ?? null);
  // The month's budget (lib/budget) — spending against target, for the tile.
  const budget = await loadBudgetMonth(phToday.slice(0, 7)).then((d) => d.month).catch(() => null);

  // Late = past its client due date and not closed; most urgent first.
  rushRows.sort((a, b) => (a.daysLeft ?? 9999) - (b.daysLeft ?? 9999));
  const rushLate = rushRows.filter((r) => r.daysLeft != null && r.daysLeft < 0).length;
  const tiles = [
    {
      label: "Rush orders",
      value: String(rushRows.length),
      caption: rushRows.length === 0 ? "none open" : `${rushRows.length - rushLate} on time · ${rushLate} late`,
      href: "/orders",
      icon: Zap,
      color: rushRows.length > 0 ? "#dc2626" : "#94a3b8",
    },
    { label: "Open orders", value: String(openOrders), caption: `${orderCount} confirmed`, href: "/orders", icon: ClipboardList, color: "#2a78d6" },
    { label: "Counter sales (mo.)", value: formatCurrency(csMonthTotal, CURRENCY), caption: `${csMonthCount} this month`, href: "/counter-sales", icon: Store, color: "#7c3aed" },
    { label: "Receivables", value: formatCurrency(outstanding, CURRENCY), caption: `${collectedPct}% collected`, href: "/orders", icon: Wallet, color: "#1baf7a" },
    { label: "Low / out of stock", value: String(lowStock.length), caption: lowStock.length === 0 ? "all healthy" : "needs reorder", href: "/inventory/reorder", icon: PackageX, color: lowStock.length > 0 ? "#d03b3b" : "#0ca30c" },
    // A release date that has already passed reads as a future promise unless it
    // is called overdue — and the earliest pending release usually IS past.
    { label: "Unpaid commissions", value: formatCurrency(unpaidCommission, CURRENCY), caption: nextCommissionPayout ? `${payableCommissions.length} approved · ${nextCommissionPayout < phToday ? "due since" : "release"} ${fmtDue(nextCommissionPayout)}` : `${payableCommissions.length} pending`, href: "/commissions", icon: Percent, color: "#4a3aa7" },
    // The caption leads with whatever needs doing: something overdue outranks
    // something merely due soon, and "3 to clear" is the quiet state.
    {
      label: "Check monitoring",
      value: String(checks.open),
      caption:
        // A check number on two POs outranks everything else the caption could
        // say: an overdue check is money waiting, a duplicated one is a figure
        // on this very dashboard that is wrong.
        checks.duplicateNumbers > 0
          ? `${checks.duplicateNumbers} check no.${checks.duplicateNumbers === 1 ? " is" : "s are"} on two POs — one of each pair is wrong`
          : checks.overdue > 0
          ? `${checks.overdue} overdue · ${formatCurrency(checks.openAmount, CURRENCY)}`
          : checks.attention > 0
            ? `${checks.attention} clearing soon${checks.nextYMD ? ` · ${fmtDue(checks.nextYMD)}` : ""}`
            : checks.nextYMD
              ? `next ${fmtDue(checks.nextYMD)} · ${formatCurrency(checks.openAmount, CURRENCY)}`
              : `${checks.cleared} cleared`,
      href: "/checks",
      icon: CalendarClock,
      color: checks.duplicateNumbers > 0 || checks.overdue > 0 ? "#d03b3b" : checks.attention > 0 ? "#c2711a" : "#0f766e",
    },
    // Supplier installments still unpaid this calendar month, overdue included.
    ...(instPlans.length > 0 ? [{
      label: "Installments due (mo.)",
      value: formatCurrency(inst.amount, CURRENCY),
      caption: inst.overdue > 0
        ? `${inst.overdue} overdue · ${formatCurrency(inst.overdueAmount, CURRENCY)}`
        : inst.count > 0
          ? `${inst.count} payment${inst.count === 1 ? "" : "s"} this month`
          : inst.nextYMD ? `next ${fmtDue(inst.nextYMD)}` : "all paid",
      href: "/installments",
      icon: CalendarRange,
      color: inst.overdue > 0 ? "#d03b3b" : inst.count > 0 ? "#c2711a" : "#0f766e",
    }] : []),
    // The month's spending against its budget, and the lines over target.
    ...(budget ? [{
      label: "Budget this month",
      value: budget.spendTarget > 0 ? `${Math.round((budget.spendActual / budget.spendTarget) * 100)}% used` : formatCurrency(budget.spendActual, CURRENCY),
      caption: `${formatCurrency(budget.spendActual, CURRENCY)} of ${formatCurrency(budget.spendTarget, CURRENCY)}${budget.overLines.length ? ` · ${budget.overLines.length} line${budget.overLines.length === 1 ? "" : "s"} over` : ""}`,
      href: "/budget",
      icon: PiggyBank,
      color: budget.spendActual > budget.spendTarget || budget.overLines.length > 0 ? "#d03b3b" : budget.spendActual >= budget.spendTarget * 0.9 ? "#c2711a" : "#0f766e",
    }] : []),
  ];

  return (
    <div className="space-y-6">
      {/* The heaviest read in the app, so it asks before it fetches. The 60s
          interval stays — with `watch` that tick is a ~100-byte question, and
          the expensive rebuild happens only when a row has actually moved. */}
      <AutoRefresh seconds={60} watch="management" />
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Management Dashboard</h1>
          <p className="text-sm text-muted-foreground">Live snapshot across orders, production, inventory, receivables, purchasing, and commissions.</p>
        </div>
        <div className="flex items-center gap-2">
          <ActivityBell />
          <span className="inline-flex items-center gap-1.5 rounded-full border bg-card px-2.5 py-1 text-xs font-medium text-muted-foreground">
            <span className="relative flex h-2 w-2"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500 opacity-75" /><span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" /></span>
            Live
          </span>
        </div>
      </div>

      <TestModeBanner on={testMode.on} since={testMode.since} />

      {/* KPI tiles */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {tiles.map((t) => {
          const Icon = t.icon;
          return (
            <Link key={t.label} href={t.href} className="group">
              <Card className="relative overflow-hidden shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md">
                <span className="absolute inset-x-0 top-0 h-1" style={{ backgroundColor: t.color }} />
                <CardContent className="flex items-start justify-between gap-2 pt-5">
                  <div className="min-w-0">
                    <div className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">{t.label}</div>
                    <div className="mt-1 truncate text-2xl font-bold tabular-nums">{t.value}</div>
                    <div className="mt-0.5 text-xs text-muted-foreground">{t.caption}</div>
                  </div>
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg" style={{ backgroundColor: `${t.color}1a`, color: t.color }}>
                    <Icon className="h-5 w-5" />
                  </span>
                </CardContent>
              </Card>
            </Link>
          );
        })}
      </div>

      {/* Rush orders — every open one, where it is stuck, and how long. */}
      {rushRows.length > 0 && (
        <Card className="border-red-300 shadow-sm dark:border-red-900">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm"><Zap className="h-4 w-4 text-red-600" /> Rush orders · {rushRows.length - rushLate} on time · {rushLate} late</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="divide-y">
              {rushRows.map((r) => (
                <li key={r.orderId}>
                  <Link href={`/orders/${r.orderId}`} className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-md px-1 py-2 hover:bg-accent">
                    <RushBadge daysLeft={r.daysLeft} />
                    <span className="font-medium">{r.quoteNumber}</span>
                    <span className="truncate text-sm text-muted-foreground">{r.company}</span>
                    <span className="ml-auto inline-flex items-center rounded-full border border-amber-400 bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
                      At: {r.stage}{r.since ? ` · since ${new Date(r.since).toLocaleString("en-PH", { timeZone: "Asia/Manila", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}` : ""}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Order pipeline — donut by phase + stage bars */}
        <Card className="shadow-sm lg:col-span-2">
          <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-sm"><TrendingUp className="h-4 w-4 text-muted-foreground" /> Order pipeline</CardTitle></CardHeader>
          <CardContent>
            {orderCount === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">No confirmed orders yet.</p>
            ) : (
              <div className="flex flex-col gap-6 md:flex-row md:items-start">
                {/* Donut + phase legend */}
                <div className="flex items-center gap-4 md:flex-col md:items-center">
                  <div className="relative">
                    <Donut data={phaseData} total={orderCount} />
                    <div className="absolute inset-0 flex flex-col items-center justify-center">
                      <span className="text-3xl font-bold tabular-nums">{orderCount}</span>
                      <span className="text-[11px] uppercase tracking-wide text-muted-foreground">orders</span>
                    </div>
                  </div>
                  <div className="space-y-1">
                    {LEGEND_PHASES.map((p) => {
                      const concurrent = p === "Phase 3" || p === "Phase 4";
                      const n = p === "Phase 3" ? materialsCount : p === "Phase 4" ? purchasingCount : (phaseCount.get(p) ?? 0);
                      return (
                        <div key={p} className="flex items-center gap-2 text-xs">
                          <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: PHASE_COLOR[p] }} />
                          <span className={n > 0 ? "font-medium" : "text-muted-foreground"}>
                            {p}{concurrent && <span className="ml-1 font-normal text-muted-foreground">· {p === "Phase 3" ? "materials" : "purchasing"}</span>}
                          </span>
                          <span className="ml-auto tabular-nums text-muted-foreground">{n}</span>
                        </div>
                      );
                    })}
                    <p className="pt-1 text-[10px] leading-tight text-muted-foreground">Phases 3 &amp; 4 run within production, so they overlap Phase 2.</p>
                  </div>
                </div>
                {/* Stage bars */}
                <div className="flex-1 space-y-1.5 md:border-l md:pl-6">
                  {ORDER_STAGES.map((s) => (
                    <Bar key={s.key} label={s.label} value={stageCount.get(s.key) ?? 0} max={maxStage} color={PHASE_COLOR[s.phase] ?? "#2a78d6"} tag={s.phase} href={`/orders?stage=${s.key}`} />
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Production load */}
        <Card className="shadow-sm">
          <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-sm"><Factory className="h-4 w-4 text-muted-foreground" /> Production load</CardTitle></CardHeader>
          <CardContent>
            <div className="mb-3 flex items-baseline gap-2">
              <span className="text-3xl font-bold tabular-nums">{totalProd}</span>
              <span className="text-xs text-muted-foreground">active job order{totalProd === 1 ? "" : "s"}</span>
            </div>
            {totalProd === 0 ? (
              <p className="py-4 text-center text-sm text-muted-foreground">Nothing in production right now.</p>
            ) : (
              <div className="space-y-2.5">
                {PRODUCTION_DEPTS.map((d) => (
                  <Bar key={d.key} label={d.label} value={prodActive.get(d.key) ?? 0} max={maxDept} color={DEPT_COLOR[d.key]} href={`/orders?dept=${d.key}`} />
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Team calendar — everyone can add a schedule; an Engineer / Admin /
          Approver approves. */}
      <Card className="shadow-sm">
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-sm"><CalendarDays className="h-4 w-4 text-muted-foreground" /> Team calendar</CardTitle>
        </CardHeader>
        <CardContent>
          {scheduleMissing ? (
            <p className="py-6 text-center text-sm text-muted-foreground">The calendar isn&rsquo;t set up yet — apply the schedule migrations (<code className="rounded bg-muted px-1">0025_schedules</code> … <code className="rounded bg-muted px-1">0030_calendar_features</code>) in Supabase to enable it.</p>
          ) : (
            <ScheduleCalendar schedules={scheduleRows} canApprove={canApproveSchedule} viewerId={viewer?.id ?? ""} users={scheduleUsers} calendars={scheduleCalendars} canManageCalendars={canApproveSchedule} scheduleApprovers={scheduleApprovers} />
          )}
        </CardContent>
      </Card>

      {/* Departmental P&L — sales, expenses and income per profit centre
          (the four production departments + Office). Monthly by default with a
          custom date range. */}
      <Card className="shadow-sm">
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-sm"><Scale className="h-4 w-4 text-muted-foreground" /> Departmental P&amp;L</CardTitle>
        </CardHeader>
        <CardContent>
          {initialPnl ? (
            <DepartmentPnl initial={initialPnl} admin={isAdmin(viewer)} />
          ) : (
            <p className="py-6 text-center text-sm text-muted-foreground">The departmental P&amp;L couldn&rsquo;t be loaded.</p>
          )}
        </CardContent>
      </Card>

      {/* Expenses records — searchable / groupable list of every recognised
          expense (POs, cash vouchers, payroll, stock transfers), with Excel /
          PDF / eye-view. Moved here from the admin Production Dashboard. */}
      {initialExpenses && <ExpensesReport initial={initialExpenses} />}
      {initialRecon && <ExpenseCheckReconCard initial={initialRecon} />}

      {/* Departmental payroll — manual monthly entry (Admin / Approver), feeds
          the P&L expenses above. */}
      {canEditPayroll && (
        <Card className="shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm"><Banknote className="h-4 w-4 text-muted-foreground" /> Departmental payroll</CardTitle>
          </CardHeader>
          <CardContent>
            {initialPayroll ? (
              <PayrollEditor initialMonth={pnlYm} initial={initialPayroll} />
            ) : (
              <p className="py-6 text-center text-sm text-muted-foreground">Payroll isn&rsquo;t set up yet — apply the <code className="rounded bg-muted px-1">0026_payroll</code> migration to enable it.</p>
            )}
          </CardContent>
        </Card>
      )}

      {/* Fan-body COGS — manual cost table (Admin / Approver). Fills in the Fans
          department's share of every fan sale in the P&L above. */}
      {canEditPayroll && (
        <Card className="shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm"><Factory className="h-4 w-4 text-muted-foreground" /> Fan-body COGS</CardTitle>
          </CardHeader>
          <CardContent>
            {initialFanCogs ? (
              <FanCogsEditor initial={initialFanCogs} />
            ) : (
              <p className="py-6 text-center text-sm text-muted-foreground">The COGS table isn&rsquo;t set up yet — apply the <code className="rounded bg-muted px-1">0027_fan_body_cogs</code> migration to enable it.</p>
            )}
          </CardContent>
        </Card>
      )}

      {/* Unreconciled payments — orders whose collected amount (cash + EWT)
          doesn't settle the deal value. Each row opens the client. */}
      <Card className={`shadow-sm ${unbalanced.length > 0 ? "border-amber-300 dark:border-amber-900" : ""}`}>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-sm">
            <Coins className="h-4 w-4 text-muted-foreground" /> Unreconciled payments
            {unbalanced.length > 0 && (
              <span className="ml-1 inline-flex items-center rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                {unbalanced.length}
              </span>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {unbalanced.length === 0 ? (
            <div className="flex items-center gap-2 py-1 text-sm text-emerald-700">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-600/10">✓</span>
              Every confirmed order is fully paid &amp; reconciled.
            </div>
          ) : (
            <>
              <div className="mb-3 flex flex-wrap gap-6">
                <div>
                  <div className="text-3xl font-bold tabular-nums">{formatCurrency(outstanding, CURRENCY)}</div>
                  <div className="text-xs text-muted-foreground">Total unreconciled</div>
                </div>
                {deliveredUnpaid > 0 && (
                  <div>
                    <div className="text-3xl font-bold tabular-nums text-destructive">{deliveredUnpaid}</div>
                    <div className="text-xs text-muted-foreground">Delivered but unpaid</div>
                  </div>
                )}
              </div>
              <p className="mb-2 text-[11px] text-muted-foreground">A balance may just be un-recorded EWT (record it as &ldquo;EWT withheld&rdquo; on the sale) or an uncollected amount. Click a row to open the client and check the details.</p>
              <ul className="divide-y">
                {unbalanced.slice(0, 10).map((u) => {
                  const tag = u.closed ? "Closed · unpaid" : u.delivered ? "Delivered · unpaid" : "In progress";
                  const cls = u.delivered ? "border-destructive/40 bg-destructive/10 text-destructive" : "border-amber-400 bg-amber-50 text-amber-700";
                  const href = u.customerId ? `/customers/${u.customerId}` : `/orders/${u.orderId}`;
                  return (
                    <li key={u.orderId}>
                      <Link href={href} className="-mx-1 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-md px-1 py-1.5 text-sm hover:bg-accent">
                        <span className={`inline-flex shrink-0 items-center rounded-full border px-2 py-0.5 text-[11px] font-medium ${cls}`}>{tag}</span>
                        <span className="min-w-0 truncate font-medium">{u.company}</span>
                        <span className="shrink-0 text-xs text-muted-foreground">{u.quoteNumber}</span>
                        <span className="ml-auto shrink-0 text-xs text-muted-foreground">
                          {formatCurrency(u.collected, CURRENCY)} / {formatCurrency(u.value, CURRENCY)}
                        </span>
                        <span className="shrink-0 font-semibold tabular-nums text-destructive">{formatCurrency(u.balance, CURRENCY)} due</span>
                      </Link>
                    </li>
                  );
                })}
                {unbalanced.length > 10 && <li className="pt-1 text-xs text-muted-foreground">+ {unbalanced.length - 10} more</li>}
              </ul>
            </>
          )}
        </CardContent>
      </Card>

      {/* Cash liquidations — discrepancies (change / overspend) needing the
          Approver's authorisation, plus settled ones. Each row opens the cash
          request for checking. */}
      <Card className={`shadow-sm ${openDiscrepancies > 0 ? "border-amber-300 dark:border-amber-900" : ""}`}>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-sm">
            <Scale className="h-4 w-4 text-muted-foreground" /> Cash liquidations
            {openDiscrepancies > 0 && (
              <span className="ml-1 inline-flex items-center rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                {openDiscrepancies} open
              </span>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {cashLiq.length === 0 ? (
            <div className="flex items-center gap-2 py-1 text-sm text-emerald-700">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-600/10">✓</span>
              No liquidation discrepancies, AI-limit notices or settlements to review.
            </div>
          ) : (
            <>
              <p className="mb-2 text-[11px] text-muted-foreground">Discrepancies need the Approver&rsquo;s authorisation, then Accounting settles them; an AI-limit notice means the receipt couldn&rsquo;t be auto-read and needs a manual entry or more reads. Click a row to open the cash request and check the receipts &amp; breakdown.</p>
              <ul className="divide-y">
                {cashLiq.slice(0, 12).map((c) => {
                  const stateTag =
                    c.state === "settled" ? { text: "Settled", cls: "border-emerald-500/40 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300" }
                    : c.state === "approved" ? { text: "Approved · awaiting settle", cls: "border-amber-400 bg-amber-50 text-amber-700" }
                    : c.state === "escalated" ? { text: "Escalated to approver", cls: "border-amber-400 bg-amber-50 text-amber-700" }
                    : c.state === "ai_limit" ? { text: "AI limit — needs review", cls: "border-destructive/40 bg-destructive/10 text-destructive" }
                    : { text: "Needs authorisation", cls: "border-destructive/40 bg-destructive/10 text-destructive" };
                  const varText =
                    c.kind === "change" ? `Change ${formatCurrency(Math.abs(c.variance), CURRENCY)}`
                    : c.kind === "over" ? `Over ${formatCurrency(Math.abs(c.variance), CURRENCY)}`
                    : "Balanced";
                  const varCls = c.kind === "over" ? "text-destructive" : c.kind === "change" ? "text-amber-700" : "text-emerald-700";
                  return (
                    <li key={c.id}>
                      <Link href={`/cash-requests#cr-${c.id}`} className="-mx-1 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-md px-1 py-1.5 text-sm hover:bg-accent">
                        <span className={`inline-flex shrink-0 items-center rounded-full border px-2 py-0.5 text-[11px] font-medium ${stateTag.cls}`}>{stateTag.text}</span>
                        {/* An AI-limit flag that rides alongside a discrepancy. */}
                        {c.aiLimit && c.state !== "ai_limit" && (
                          <span className="inline-flex shrink-0 items-center rounded-full border border-destructive/40 bg-destructive/10 px-2 py-0.5 text-[11px] font-medium text-destructive">AI limit</span>
                        )}
                        <span className="min-w-0 truncate font-medium">{c.purpose}</span>
                        <span className="shrink-0 font-mono text-xs text-muted-foreground">{c.number}</span>
                        <span className="hidden shrink-0 text-xs text-muted-foreground sm:inline">{c.requestor}</span>
                        {c.liquidated ? (
                          <>
                            <span className="ml-auto shrink-0 text-xs text-muted-foreground">{formatCurrency(c.spent ?? 0, CURRENCY)} / {formatCurrency(c.released, CURRENCY)}</span>
                            <span className={`shrink-0 font-semibold tabular-nums ${varCls}`}>{varText}</span>
                          </>
                        ) : (
                          <span className="ml-auto shrink-0 text-xs text-muted-foreground">{formatCurrency(c.released, CURRENCY)} · not yet recorded</span>
                        )}
                      </Link>
                    </li>
                  );
                })}
                {cashLiq.length > 12 && <li className="pt-1 text-xs text-muted-foreground">+ {cashLiq.length - 12} more · <Link href="/cash-requests" className="text-primary hover:underline">open Cash Requests →</Link></li>}
              </ul>
            </>
          )}
        </CardContent>
      </Card>

      {/* Supplier returns — return-to-supplier lifecycle (admin / payment approver). */}
      {seesReturns && (
        <Card className={`shadow-sm ${openReturns > 0 ? "border-amber-300 dark:border-amber-900" : ""}`}>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm">
              <RotateCcw className="h-4 w-4 text-muted-foreground" /> Returns to supplier
              {openReturns > 0 && (
                <span className="ml-1 inline-flex items-center rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                  {openReturns} in progress
                </span>
              )}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {returnRows.length === 0 ? (
              <div className="flex items-center gap-2 py-1 text-sm text-emerald-700">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-600/10">✓</span>
                No items returned to suppliers.
              </div>
            ) : (
              <>
                <p className="mb-2 text-[11px] text-muted-foreground">Each returned item walks: sent to supplier → replaced → checked by purchaser → in transit → warehouse received → plant-manager approved. Click a row to open the order and monitor the handshake.</p>
                <ul className="divide-y">
                  {returnRows.slice(0, 12).map((r) => (
                    <li key={r.key}>
                      <Link href={r.href} className="-mx-1 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-md px-1 py-1.5 text-sm hover:bg-accent">
                        <span className={`inline-flex shrink-0 items-center rounded-full border px-2 py-0.5 text-[11px] font-medium ${r.done ? "border-emerald-500/40 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300" : "border-amber-400 bg-amber-50 text-amber-700"}`}>{r.stageLabel}</span>
                        <span className="min-w-0 truncate font-medium">{r.items}</span>
                        <span className="shrink-0 text-xs text-muted-foreground">{r.orderRef}</span>
                        <span className="ml-auto shrink-0 text-xs text-muted-foreground">{r.awaiting ? `Awaiting: ${r.awaiting}` : "Complete"}</span>
                      </Link>
                    </li>
                  ))}
                  {returnRows.length > 12 && <li className="pt-1 text-xs text-muted-foreground">+ {returnRows.length - 12} more</li>}
                </ul>
              </>
            )}
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Receivables */}
        <Card className="shadow-sm">
          <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-sm"><Wallet className="h-4 w-4 text-muted-foreground" /> Receivables</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <div>
              <div className="flex items-end justify-between">
                <span className="text-xs text-muted-foreground">Outstanding balance</span>
                <span className="text-xl font-bold tabular-nums">{formatCurrency(outstanding, CURRENCY)}</span>
              </div>
            </div>
            <div>
              <div className="mb-1 flex items-center justify-between text-xs">
                <span className="text-muted-foreground">Collected</span>
                <span className="font-medium tabular-nums">{collectedPct}%</span>
              </div>
              <div className="relative h-2.5 overflow-hidden rounded-full bg-muted">
                <div className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${collectedPct}%`, backgroundColor: "#1baf7a" }} />
              </div>
              <div className="mt-1 flex justify-between text-[11px] text-muted-foreground">
                <span>{formatCurrency(collected, CURRENCY)} in</span>
                <span>{formatCurrency(billed, CURRENCY)} billed</span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Stock alerts */}
        <Card className="shadow-sm">
          <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-sm"><AlertTriangle className="h-4 w-4 text-muted-foreground" /> Stock alerts</CardTitle></CardHeader>
          <CardContent>
            {lowStock.length === 0 ? (
              <div className="flex items-center gap-2 py-2 text-sm text-emerald-700">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-600/10">✓</span>
                All stock above reorder levels.
              </div>
            ) : (
              <div className="space-y-1.5">
                {lowStock.slice(0, 7).map((i) => {
                  const q = Number(i.quantity);
                  const out = q <= 0;
                  return (
                    <div key={i.id} className="flex items-center justify-between gap-2 text-sm">
                      <span className="truncate">{i.name}</span>
                      <span className="flex shrink-0 items-center gap-2">
                        <span className="tabular-nums text-muted-foreground">{q} {i.unit}</span>
                        <Badge variant={out ? "destructive" : "warning"}>{out ? "Out" : "Low"}</Badge>
                      </span>
                    </div>
                  );
                })}
                {lowStock.length > 7 && <Link href="/inventory/reorder" className="mt-1 inline-block text-xs text-primary hover:underline">+ {lowStock.length - 7} more →</Link>}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Purchasing & commissions */}
        <Card className="shadow-sm">
          <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-sm"><ShoppingCart className="h-4 w-4 text-muted-foreground" /> Purchasing &amp; commissions</CardTitle></CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex items-center justify-between rounded-md border bg-muted/30 px-3 py-2">
              <Link href="/purchasing" className="text-muted-foreground hover:underline">Purchase requests in progress</Link>
              <span className="text-lg font-bold tabular-nums">{prPending.length}</span>
            </div>
            <div className="flex items-center justify-between rounded-md border bg-muted/30 px-3 py-2">
              <Link href="/commissions" className="text-muted-foreground hover:underline">Commissions unpaid</Link>
              <span className="text-lg font-bold tabular-nums">{payableCommissions.length}</span>
            </div>
            <div className="flex items-center justify-between px-1">
              <span className="text-muted-foreground">Amount due</span>
              <span className="font-semibold tabular-nums">{formatCurrency(unpaidCommission, CURRENCY)}</span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Cash vouchers — collapsible, clickable rows (open the voucher), with the
          real cash status. PO-based printed vouchers + released cash vouchers. */}
      <CashVouchersCard vouchers={voucherViews} />
    </div>
  );
}
