"use client";

import type { DuplicateHit } from "@/lib/duplicate-requests";
import { RushBadge } from "@/components/rush-badge";
import { rushFirst } from "@/lib/rush-order";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Search, Eye, Printer, Trash2, CalendarClock } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { statusBucket, isBudgetCommitted, type PRBucket, type PRStatus } from "@/lib/purchasing";
import { poTotals } from "@/lib/purchase-order";
import { checkNumbers } from "@/lib/voucher-check";
import { formatCurrency, formatDate } from "@/lib/utils";
import { isOverdueDue, type JobOrderDue } from "@/lib/job-order-due";
import type { Supplier } from "@/lib/suppliers";
import type { PaymentTerm } from "@/lib/payment-terms";
import type { PurchaseChainRow } from "@/lib/purchase-chain-row";
import { advancePurchaseRequest, deletePurchaseRequests } from "../orders/actions";
import type { CatalogPrices, CatalogSuppliers, CatalogSkuKeys } from "@/lib/po-catalog";
import type { ScanProduct } from "@/lib/product-scan";
import { PurchasingChain } from "../orders/[id]/purchasing-chain";
import { ShowAllCompleted } from "@/components/show-all-completed";
import { PoDateProvider } from "./po-date-control";
import { ChequeProvider } from "../checks/cheque-writer";
import { ReplacementProvider, type ReplaceSupplierOpt } from "./po-replacement";
import type { PoReplacement } from "@/lib/po-replacement";
import type { WrittenCheque } from "@/lib/cheque";
import type { PoDateChange } from "@/lib/po-date";
import { CombinedPurchasing, type BatchCard, type CombinableItem, type SupplierSuggestion } from "./combined-purchasing";
import { ReplenishmentScanBar, type ReplenScanRow } from "./replenishment-list";
import { AdminAddDeptRequest, AdminAddReplenishment } from "./admin-pr-manage";
import type { StockOpt } from "../orders/[id]/stock-match-panel";

export interface OrderGroup {
  id: string;
  title: string;
  subtitle: string;
  /**
   * Every department's job-order deadline on this order, earliest first — the
   * owner's *"Show job order deadline at the right side of order number."*
   * Empty when nothing has been dated.
   */
  joDues: JobOrderDue[];
  rows: PurchaseChainRow[];
  /** The order is a RUSH (lib/rush-order): days to its client due date. */
  rush?: { daysLeft: number | null } | null;
}

// "budgeted" is a workspace-only split of the shared "approved" bucket: once the
// voucher & check are SIGNED (VOUCHER_SIGNED onward) the budget is committed, so
// the request moves out of Approved into its own Budgeted tab.
type DisplayBucket = PRBucket | "budgeted";
type Tab = DisplayBucket | "all";
const TABS: { key: Tab; label: string }[] = [
  { key: "pending", label: "Pending" },
  { key: "approved", label: "Approved" },
  { key: "budgeted", label: "Budgeted" },
  { key: "rejected", label: "Rejected" },
  { key: "cancelled", label: "Cancelled" },
  { key: "all", label: "All" },
];

/** Bucket for a request/PO, splitting "approved" into approved vs budgeted. */
function displayBucket(status: PRStatus, ctx?: { isDept?: boolean; poApproved?: boolean }): DisplayBucket {
  const b = statusBucket(status, ctx);
  // `isBudgetCommitted` is also where the Purchaser's cancel window closes — the
  // owner drew both at the same place ("Purchaser cannot cancel the PO once it is
  // in the Budgeted tab"), so they share one predicate rather than two copies of
  // the same comparison that could later be moved apart.
  if (b === "approved" && isBudgetCommitted(status)) return "budgeted";
  return b;
}

type SortKey = "default" | "customer" | "amount_desc" | "amount_asc";
const SORTS: { key: SortKey; label: string }[] = [
  { key: "default", label: "Default order" },
  { key: "customer", label: "Customer (A–Z)" },
  { key: "amount_desc", label: "Amount (high→low)" },
  { key: "amount_asc", label: "Amount (low→high)" },
];

type GroupKey = "none" | "customer" | "status";
const GROUPS: { key: GroupKey; label: string }[] = [
  { key: "none", label: "No grouping" },
  { key: "customer", label: "Group by customer" },
  { key: "status", label: "Group by status" },
];
const BUCKET_ORDER: Record<DisplayBucket, number> = { pending: 0, approved: 1, budgeted: 2, rejected: 3, cancelled: 4 };
const BUCKET_LABEL: Record<DisplayBucket, string> = { pending: "Pending", approved: "Approved", budgeted: "Budgeted", rejected: "Rejected", cancelled: "Cancelled" };

/** Loose text match: substring, plus a separators-ignored match so "AFBM 0002"
 *  finds "AFBM00002-…". */
function textMatch(haystack: string, query: string): boolean {
  const q = query.trim();
  if (!q) return true;
  const h = haystack.toLowerCase();
  if (h.includes(q.toLowerCase())) return true;
  const cq = q.toLowerCase().replace(/[^a-z0-9]/g, "");
  return cq.length > 0 && h.replace(/[^a-z0-9]/g, "").includes(cq);
}

export function PurchasingWorkspace({
  batches,
  combinable,
  suggestions,
  orderGroups,
  todayYMD,
  suppliers,
  paymentTerms,
  stockItems,
  canManagePO,
  poDefaultRemarks,
  catalogPrices,
  catalogSuppliers,
  catalogSkuKeys = {},
  scanProducts,
  admin = false,
  deptRows = [],
  completedDeptRows = [],
  completedDeptTotal,
  finishedOrdersShown = 0,
  finishedOrdersTotal = 0,
  replenRows = [],
  replenScan = [],
  showAmounts = true,
  showSupplier = true,
  canVoucher = false,
  canRecordSupplierPayments = false,
  canCheckStock = false,
  canIssueStock = false,
  depts = [],
  highlightReq,
  canChangePoDate = false,
  poDateChanges = {},
  canWriteCheques = false,
  cheques = [],
  chequePayees = [],
  replacement,
  duplicates,
}: {
  batches: BatchCard[];
  combinable: CombinableItem[];
  suggestions: SupplierSuggestion[];
  orderGroups: OrderGroup[];
  /** Today in Philippine time, from the server — so a deadline reads the same for everyone. */
  todayYMD: string;
  suppliers: Supplier[];
  paymentTerms: PaymentTerm[];
  stockItems: StockOpt[];
  canManagePO: boolean;
  poDefaultRemarks: string;
  catalogPrices: CatalogPrices;
  catalogSuppliers: CatalogSuppliers;
  catalogSkuKeys?: CatalogSkuKeys;
  scanProducts: ScanProduct[];
  admin?: boolean;
  /** Standalone department requisitions — filtered by the same tab. */
  deptRows?: PurchaseChainRow[];
  /** Completed standalone department POs (no open return) — the collapsed "Completed" section. */
  completedDeptRows?: PurchaseChainRow[];
  /** How many there are in total; the page carries only the newest page of them. */
  completedDeptTotal?: number;
  /** Orders whose purchasing is entirely finished: how many are loaded, and how
   *  many there are. Orders with anything still moving are always loaded. */
  finishedOrdersShown?: number;
  finishedOrdersTotal?: number;
  /** Replenishment (stock top-up) requests — render through the full chain, same tab filter. */
  replenRows?: PurchaseChainRow[];
  /** Replenishments ready to receive — feed the scan-to-receive quick box. */
  replenScan?: ReplenScanRow[];
  /** Whether the viewer may see PO money amounts. */
  showAmounts?: boolean;
  /** Whether the viewer may see the supplier's name. */
  showSupplier?: boolean;
  /** Whether the viewer may generate a payment voucher from selected requests. */
  canVoucher?: boolean;
  /** Purchaser / Accounting / Payment Approver / admin — may record payments made to suppliers. */
  canRecordSupplierPayments?: boolean;
  /** Warehouse / Purchaser / Payment Approver / admin — show the stock lookup on requisitions. */
  canCheckStock?: boolean;
  /** Warehouse / admin — may issue a requisition line from stock (removes it from the PO). */
  canIssueStock?: boolean;
  /** Department options for the admin "Add material request" form. */
  depts?: { key: string; label: string }[];
  /** A purchase-request id to open/scroll to/highlight (deep-link from a notification, `?req=`). */
  highlightReq?: string;
  /** Admin / Payment Approver / Purchaser — may change a PO's date (lib/po-date). */
  canChangePoDate?: boolean;
  /** Each request's last PO-date change, for the line under the date. */
  poDateChanges?: Record<string, PoDateChange>;
  /** Possible duplicate requests by id (lib/duplicate-requests) — Purchaser / Payment Approver / admin only. */
  duplicates?: Record<string, DuplicateHit[]>;
  /** Accounting / Payment Approver / admin — "Write check" on POs in Approved and Budgeted (lib/cheque). */
  canWriteCheques?: boolean;
  cheques?: WrittenCheque[];
  chequePayees?: string[];
  /** "Item not available" replacements (lib/po-replacement) and who may do what with them. */
  replacement?: { cases: PoReplacement[]; canRaise: boolean; canDecide: boolean; canSettle: boolean; viewerId: string; admin: boolean; suppliers: ReplaceSupplierOpt[] };
}) {
  const router = useRouter();
  // A material/MRF requisition stays "pending" until its Purchase Order exists.
  const rowBucket = (r: PurchaseChainRow) => displayBucket(r.status, { isDept: r.isDept, poApproved: r.poApproved });

  // Deep-link (?req=<id>): find which bucket / section holds the request, so the
  // right tab opens and the card can be scrolled to + highlighted. A combined PO is
  // keyed by its anchor id; an order/department request by its own id.
  const targetBucket = useMemo<Tab | "completed" | null>(() => {
    if (!highlightReq) return null;
    const batch = batches.find((b) => b.anchorId === highlightReq);
    if (batch) return displayBucket(batch.status);
    const inOrders = orderGroups.flatMap((g) => g.rows).find((r) => r.id === highlightReq);
    if (inOrders) return rowBucket(inOrders);
    const inDept = deptRows.find((r) => r.id === highlightReq);
    if (inDept) return rowBucket(inDept);
    if (completedDeptRows.some((r) => r.id === highlightReq)) return "completed";
    return "all"; // present in the URL but not found in a known section — show everything
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [highlightReq]);

  const [tab, setTab] = useState<Tab>(targetBucket && targetBucket !== "completed" ? targetBucket : "pending");
  const [highlightId, setHighlightId] = useState<string | undefined>(highlightReq);
  const [completedOpen, setCompletedOpen] = useState(targetBucket === "completed");
  // What the page loaded vs how many exist. Equal on a young install, in which
  // case the "Show all" control renders nothing.
  const completedTotal = completedDeptTotal ?? completedDeptRows.length;
  const inTab = (bucket: DisplayBucket) => tab === "all" || tab === bucket;

  // On a deep-link, scroll the targeted card into view and pulse its highlight ring.
  useEffect(() => {
    if (!highlightReq) return;
    const el = document.getElementById(`req-${highlightReq}`);
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    const t = window.setTimeout(() => setHighlightId(undefined), 4000);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [highlightReq, tab, completedOpen]);

  // Cross-order selection: tick material requests across every order to total
  // their PO amounts and approve them together.
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [approving, setApproving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [bulkMsg, setBulkMsg] = useState<string | null>(null);
  const toggleSelect = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });

  const allRows = orderGroups.flatMap((g) => g.rows);
  const selectedRows = allRows.filter((r) => selected.has(r.id));
  const selTotals = selectedRows
    .filter((r) => r.po)
    .reduce(
      (acc, r) => {
        const t = poTotals(r.po!);
        return { total: acc.total + t.total, ewt: acc.ewt + t.ewt, net: acc.net + t.net };
      },
      { total: 0, ewt: 0, net: 0 },
    );
  // The next forward step this user can run on a request — approve when it's
  // pending, otherwise whatever the current stage's action is (voucher, sign,
  // buy, …). Never bulk-reject, and never "receive" (that needs the per-item
  // stock-matching panel). Approve/voucher need the PO to exist first.
  const forwardStep = (r: PurchaseChainRow) => {
    const a = r.actions.find((x) => x.canAct && x.key !== "reject" && x.key !== "reject_po" && x.key !== "receive");
    if (!a) return null;
    // Approval no longer needs a PO — only the voucher does (it's prepared after
    // the Purchaser has raised the PO).
    if (a.key === "voucher" && !r.po) return null;
    return a;
  };
  const actionableRows = selectedRows
    .map((r) => ({ r, step: forwardStep(r) }))
    .filter((x): x is { r: PurchaseChainRow; step: NonNullable<ReturnType<typeof forwardStep>> } => x.step !== null);
  // Label the button after the shared step (e.g. "Approve purchase"); fall back
  // to a generic label when the selection spans different stages.
  const stepKeys = [...new Set(actionableRows.map((x) => x.step.key))];
  const bulkLabel = actionableRows.length === 0 ? "Approve selected" : stepKeys.length === 1 ? actionableRows[0].step.label : "Advance selected";

  async function bulkApprove() {
    if (actionableRows.length === 0) return;
    if (!window.confirm(`${bulkLabel} — ${actionableRows.length} request(s)?`)) return;
    setApproving(true);
    setBulkMsg(null);
    let ok = 0;
    let failed = 0;
    for (const { r, step } of actionableRows) {
      try {
        await advancePurchaseRequest(r.id, step.key);
        ok++;
      } catch {
        failed++;
      }
    }
    setApproving(false);
    setSelected(new Set());
    setBulkMsg(`${ok} done${failed ? ` · ${failed} could not be processed` : ""}.`);
    router.refresh();
  }

  // Counts per tab — every row the workspace renders under the tabs, so the badge
  // matches what actually shows when the tab is opened: combined-PO cards,
  // per-order request rows, department requisitions and replenishments.
  const counts: Record<Tab, number> = { pending: 0, approved: 0, budgeted: 0, rejected: 0, cancelled: 0, all: 0 };
  for (const b of batches) counts[displayBucket(b.status)]++;
  for (const g of orderGroups) for (const r of g.rows) counts[rowBucket(r)]++;
  for (const r of deptRows) counts[rowBucket(r)]++;
  for (const r of replenRows) counts[rowBucket(r)]++;
  counts.all = counts.pending + counts.approved + counts.budgeted + counts.rejected + counts.cancelled;

  // The combine builder lists approved, PO-less requests (the PO is prepared after
  // approval), so it belongs on the Approved tab (and All).
  const showBuilder = tab === "approved" || tab === "all";

  // Search / sort / group over the batches and per-order requisition cards.
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<SortKey>("default");
  const [group, setGroup] = useState<GroupKey>("none");

  // The check number is searchable alongside the PO number: the owner's ask —
  // a supplier or the bank queries a CHECK, and the PO has to be findable from
  // it. `textMatch` ignores separators, so "486722" finds "0000486722".
  const batchText = (b: BatchCard) =>
    [b.poNumber, b.supplierCompany, ...checkNumbers(b.checkDocs), ...b.members.flatMap((m) => [m.orderLabel, m.deptLabel, m.mrfNo ?? "", ...m.items])].join("  ");
  const batchAmount = (b: BatchCard) => poTotals({ lines: b.lines, ewtPct: b.ewtPct, ewtMode: b.ewtMode, ewtAmount: b.ewtAmount }).total;
  const groupText = (g: OrderGroup) =>
    [g.title, g.subtitle, ...g.rows.flatMap((r) => [r.deptLabel, r.mrfNo ?? "", ...r.items, r.po?.poNumber ?? "", r.po?.supplier.company ?? "", ...checkNumbers(r.checkDocs)])].join("  ");
  const groupAmount = (g: OrderGroup) => g.rows.reduce((s, r) => s + (r.po ? poTotals(r.po).total : 0), 0);
  const groupBucket = (g: OrderGroup): DisplayBucket =>
    (["pending", "approved", "budgeted", "rejected", "cancelled"] as DisplayBucket[])[
      g.rows.reduce((min, r) => Math.min(min, BUCKET_ORDER[rowBucket(r)]), 4)
    ];

  // RUSH orders' POs first, whatever the sort (lib/rush-order).
  const filteredBatches = rushFirst(
    batches.filter((b) => inTab(displayBucket(b.status))).filter((b) => textMatch(batchText(b), query)),
    (b) => !!b.rush,
  );

  let filteredGroups = orderGroups
    .map((g) => ({ ...g, rows: g.rows.filter((r) => inTab(rowBucket(r))) }))
    .filter((g) => g.rows.length > 0)
    .filter((g) => textMatch(groupText(g), query));

  if (sort !== "default") {
    filteredGroups = [...filteredGroups].sort((a, b) => {
      if (sort === "customer") return a.title.localeCompare(b.title) || a.subtitle.localeCompare(b.subtitle);
      if (sort === "amount_desc") return groupAmount(b) - groupAmount(a);
      return groupAmount(a) - groupAmount(b); // amount_asc
    });
  }
  filteredGroups = rushFirst(filteredGroups, (g) => !!g.rush);

  // Cluster the order cards into sections when grouping is on (a single unnamed
  // section otherwise). Section order follows the sorted group order.
  const sections: { key: string; groups: typeof filteredGroups }[] =
    group === "none"
      ? [{ key: "", groups: filteredGroups }]
      : (() => {
          const map = new Map<string, typeof filteredGroups>();
          for (const g of filteredGroups) {
            const key = group === "customer" ? g.title : BUCKET_LABEL[groupBucket(g)];
            const arr = map.get(key) ?? [];
            arr.push(g);
            map.set(key, arr);
          }
          return [...map.entries()].map(([key, groups]) => ({ key, groups }));
        })();

  const nothing = filteredBatches.length === 0 && filteredGroups.length === 0 && !(showBuilder && combinable.length > 0 && !query.trim());

  // Rows shown in the two standalone sections (hoisted so the bulk-delete bar
  // below can count exactly what's on screen).
  const shownDeptRows = deptRows
    .filter((r) => inTab(rowBucket(r)))
    .filter((r) => textMatch([r.deptLabel, r.mrfNo ?? "", ...r.items, r.po?.poNumber ?? "", r.po?.supplier.company ?? "", ...checkNumbers(r.checkDocs)].join("  "), query));
  const shownReplenRows = replenRows
    .filter((r) => inTab(rowBucket(r)))
    .filter((r) => textMatch([...r.items, r.note ?? "", r.po?.poNumber ?? "", r.po?.supplier.company ?? "", ...checkNumbers(r.checkDocs)].join("  "), query));

  // Bulk clean-up: on the Rejected / Cancelled tabs an admin can tick closed
  // requests and delete them together. Only those two tabs offer it, and the
  // server re-checks each status before deleting anything.
  const bulkDeleteTab = admin && (tab === "rejected" || tab === "cancelled");
  /**
   * "N in stock" beside every item line — the owner's *"In purchasing pending
   * and approved tab, show the available quantity in each row."* — and, since
   * *"Stock availability must show in Purchasing pending, approved and budgeted
   * tab"*, Budgeted too. Single requests AND combined POs. Rejected and
   * Cancelled are records of a decision already taken.
   */
  const showOnHand = tab === "pending" || tab === "approved" || tab === "budgeted";
  const deletableIds = bulkDeleteTab
    ? [...filteredGroups.flatMap((g) => g.rows), ...shownDeptRows, ...shownReplenRows]
        .filter((r) => r.status === "REJECTED" || r.status === "CANCELLED")
        .map((r) => r.id)
    : [];
  const selectedDeletable = deletableIds.filter((id) => selected.has(id));
  const allDeletableSelected = deletableIds.length > 0 && selectedDeletable.length === deletableIds.length;

  async function bulkDelete() {
    if (selectedDeletable.length === 0) return;
    if (!window.confirm(`Delete ${selectedDeletable.length} ${tab} request(s)? This cannot be undone.`)) return;
    setDeleting(true);
    setBulkMsg(null);
    try {
      const res = await deletePurchaseRequests(selectedDeletable);
      setSelected(new Set());
      setBulkMsg(`${res.deleted} deleted${res.skipped ? ` · ${res.skipped} skipped (no longer ${tab})` : ""}.`);
      router.refresh();
    } catch (e) {
      setBulkMsg(e instanceof Error ? e.message : "Delete failed.");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <PoDateProvider canChange={canChangePoDate} changes={poDateChanges}>
    <ChequeProvider active={canWriteCheques && (tab === "approved" || tab === "budgeted")} cheques={cheques} payees={chequePayees}>
    <ReplacementProvider {...(replacement ?? { cases: [], canRaise: false, canDecide: false, canSettle: false, viewerId: "", admin: false, suppliers: [] })}>
    <div className="space-y-3">
      <div className="flex flex-wrap gap-1.5">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={`rounded-full border px-3 py-1.5 text-sm font-medium transition-colors ${
              tab === t.key ? "border-primary bg-primary text-primary-foreground" : "border-border hover:bg-accent"
            }`}
          >
            {t.label}
            <span className={`ml-1.5 text-xs ${tab === t.key ? "text-primary-foreground/80" : "text-muted-foreground"}`}>{counts[t.key]}</span>
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[14rem] flex-1">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search order #, PO #, supplier, department, item…"
            className="h-9 w-full rounded-md border bg-background pl-8 pr-3 text-sm"
          />
        </div>
        <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
          Sort
          <select value={sort} onChange={(e) => setSort(e.target.value as SortKey)} className="h-9 rounded-md border bg-background px-2 text-sm text-foreground">
            {SORTS.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
          </select>
        </label>
        <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
          Group
          <select value={group} onChange={(e) => setGroup(e.target.value as GroupKey)} className="h-9 rounded-md border bg-background px-2 text-sm text-foreground">
            {GROUPS.map((g) => <option key={g.key} value={g.key}>{g.label}</option>)}
          </select>
        </label>
      </div>

      {/* Bulk clean-up bar — Rejected / Cancelled tabs, admin only. Tick the
          closed requests above (or Select all) and remove them together. */}
      {bulkDeleteTab && deletableIds.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm">
          <button
            type="button"
            onClick={() => setSelected(allDeletableSelected ? new Set() : new Set(deletableIds))}
            className="font-medium text-primary hover:underline"
          >
            {allDeletableSelected ? "Clear all" : "Select all"}
          </button>
          <span className="text-muted-foreground">
            {selectedDeletable.length} of {deletableIds.length} {tab} request{deletableIds.length === 1 ? "" : "s"} selected
          </span>
          <Button
            size="sm"
            variant="destructive"
            className="ml-auto h-8"
            disabled={deleting || selectedDeletable.length === 0}
            onClick={bulkDelete}
          >
            <Trash2 className="h-4 w-4" /> {deleting ? "Deleting…" : `Delete selected${selectedDeletable.length ? ` (${selectedDeletable.length})` : ""}`}
          </Button>
        </div>
      )}

      {/* Keep the combine workspace mounted while the builder tab is active (no
          search), even when `combinable` is momentarily empty — otherwise an
          auto-refresh that empties the list would unmount an in-progress draft PO
          and discard it. */}
      {(filteredBatches.length > 0 || (showBuilder && !query.trim())) && (
        <CombinedPurchasing
          combinable={showBuilder && !query.trim() ? combinable : []}
          batches={filteredBatches}
          suggestions={showBuilder && !query.trim() ? suggestions : []}
          suppliers={suppliers}
          paymentTerms={paymentTerms}
          stockItems={stockItems}
          canManagePO={canManagePO}
          poDefaultRemarks={poDefaultRemarks}
          catalogPrices={catalogPrices}
          catalogSuppliers={catalogSuppliers} catalogSkuKeys={catalogSkuKeys}
          scanProducts={scanProducts}
          admin={admin}
          showAmounts={showAmounts}
          showSupplier={showSupplier}
          showOnHand={showOnHand}
          coverByStock
          supplierPaymentsEditable={tab === "budgeted" && canRecordSupplierPayments}
          highlightId={highlightId}
        />
      )}

      {(() => {
        let idx = 0; // running index for alternating card colours across sections
        return sections.map((section) => (
          <div key={section.key || "all"} className="space-y-3">
            {section.key && (
              <div className="flex items-center gap-2 px-1 pt-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {section.key}
                <span className="text-muted-foreground/70">({section.groups.length})</span>
              </div>
            )}
            {section.groups.map((g) => {
              const even = idx++ % 2 === 0;
              return (
                <Card
                  key={g.id}
                  className={
                    even
                      ? "border-sky-200 bg-sky-50 dark:border-sky-900 dark:bg-sky-950/20"
                      : "border-violet-200 bg-violet-50 dark:border-violet-900 dark:bg-violet-950/20"
                  }
                >
                  <CardContent className="space-y-3 pt-6">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="min-w-0">
                        {g.rush && <RushBadge daysLeft={g.rush.daysLeft} className="mr-2 align-middle" />}
                        <Link href={`/orders/${g.id}`} className="font-semibold hover:underline">{g.title}</Link>
                        <span className="ml-2 text-xs text-muted-foreground">{g.subtitle}</span>
                        {/* What production is working to. A purchaser choosing
                            what to buy first could not see these without opening
                            the order; a date already past is the one that
                            decides the order of the day, so it reads in red. */}
                        {g.joDues.length > 0 && (
                          <span className="ml-2 inline-flex flex-wrap items-center gap-x-2 gap-y-0.5 align-middle text-xs">
                            <CalendarClock className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                            {g.joDues.map((d) => (
                              <span
                                key={d.dept}
                                className={isOverdueDue(d.dueAt, todayYMD) ? "font-medium text-destructive" : "text-muted-foreground"}
                                title={isOverdueDue(d.dueAt, todayYMD) ? `${d.label} job order was due ${formatDate(d.dueAt)}` : `${d.label} job order due ${formatDate(d.dueAt)}`}
                              >
                                {d.label} {formatDate(d.dueAt)}
                              </span>
                            ))}
                          </span>
                        )}
                      </div>
                      <Link href={`/orders/${g.id}`} className="text-xs font-medium text-primary hover:underline">Open order →</Link>
                    </div>
                    <PurchasingChain
                      todayYMD={todayYMD}
                      requests={g.rows}
                      stockItems={stockItems}
                      orderId={g.id}
                      poDefaultRemarks={poDefaultRemarks}
                      suppliers={suppliers}
                      paymentTerms={paymentTerms}
                      canManagePO={canManagePO}
                      admin={admin}
                      catalogSuppliers={catalogSuppliers} catalogSkuKeys={catalogSkuKeys}
                      catalogPrices={catalogPrices}
                      scanProducts={scanProducts}
                      hideRequisitionApproval
                      selectedIds={selected}
                      onToggleSelect={toggleSelect}
                      allowClosedSelection={bulkDeleteTab}
                      showAmounts={showAmounts}
                      showSupplier={showSupplier}
                      showOnHand={showOnHand}
          coverByStock
          supplierPaymentsEditable={tab === "budgeted" && canRecordSupplierPayments}
                      adminManage={admin}
                      highlightId={highlightId}
                      duplicates={duplicates}
                    />
                  </CardContent>
                </Card>
              );
            })}
          </div>
        ));
      })()}

      {nothing && (
        <Card><CardContent className="py-8 text-center text-sm text-muted-foreground">No {tab === "all" ? "" : tab + " "}purchase orders.</CardContent></Card>
      )}

      {/* Orders whose purchasing is entirely finished are paged: the page carries
          the newest of them, and the rest are one click away. Anything still
          moving is always here, at any age — so this control can only ever be
          hiding chains where every request is completed, rejected or cancelled.
          (Each order's own page keeps its full chain regardless.) */}
      <ShowAllCompleted shown={finishedOrdersShown} total={finishedOrdersTotal} noun="finished orders" className="ml-1" />

      {/* Department requisitions — share the same tab filter as the order material
          requests, so switching to Rejected/Cancelled hides the open ones too. */}
      {(deptRows.length > 0 || admin) && (() => {
        const shown = shownDeptRows;
        return (
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Department requisitions</h2>
              {admin && <AdminAddDeptRequest depts={depts} />}
            </div>
            {shown.length === 0 ? (
              <Card><CardContent className="py-8 text-center text-sm text-muted-foreground">No {tab === "all" ? "" : tab + " "}department requisitions.</CardContent></Card>
            ) : (
              <Card><CardContent className="pt-6">
                <PurchasingChain
                      todayYMD={todayYMD}
                  requests={shown} stockItems={stockItems} orderId="" poDefaultRemarks={poDefaultRemarks}
                  suppliers={suppliers} paymentTerms={paymentTerms} canManagePO={canManagePO} admin={admin}
                  catalogSuppliers={catalogSuppliers} catalogSkuKeys={catalogSkuKeys} catalogPrices={catalogPrices} scanProducts={scanProducts} poRoute="purchasing"
                  showAmounts={showAmounts}
                  showSupplier={showSupplier}
                  showStockCheck={canCheckStock}
                  canIssueStock={canIssueStock}
                  showOnHand={showOnHand}
          coverByStock
          supplierPaymentsEditable={tab === "budgeted" && canRecordSupplierPayments}
                  adminManage={admin}
                  highlightId={highlightId}
                  {...(bulkDeleteTab ? { selectedIds: selected, onToggleSelect: toggleSelect, allowClosedSelection: true } : {})}
                />
              </CardContent></Card>
            )}
          </section>
        );
      })()}

      {/* Replenishment (stock top-ups) — same tab filter, so a top-up only shows
          under the bucket matching its status (pending / approved / rejected /
          cancelled), never across all tabs. */}
      {(replenRows.length > 0 || admin) && (() => {
        const shown = shownReplenRows;
        return (
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Replenishment (stock top-ups)</h2>
              {admin && <AdminAddReplenishment stockItems={stockItems} />}
            </div>
            <ReplenishmentScanBar rows={replenScan} />
            {shown.length === 0 ? (
              <Card><CardContent className="py-8 text-center text-sm text-muted-foreground">No {tab === "all" ? "" : tab + " "}replenishment requests.</CardContent></Card>
            ) : (
              <Card><CardContent className="pt-6">
                <PurchasingChain
                      todayYMD={todayYMD}
                  requests={shown} stockItems={stockItems} orderId="" poDefaultRemarks={poDefaultRemarks}
                  suppliers={suppliers} paymentTerms={paymentTerms} canManagePO={canManagePO} admin={admin}
                  catalogSuppliers={catalogSuppliers} catalogSkuKeys={catalogSkuKeys} catalogPrices={catalogPrices} scanProducts={scanProducts} poRoute="purchasing"
                  showAmounts={showAmounts}
                  showSupplier={showSupplier}
                  showStockCheck={canCheckStock}
                  canIssueStock={canIssueStock}
                  showOnHand={showOnHand}
          coverByStock
          supplierPaymentsEditable={tab === "budgeted" && canRecordSupplierPayments}
                  adminManage={admin}
                  highlightId={highlightId}
                  {...(bulkDeleteTab ? { selectedIds: selected, onToggleSelect: toggleSelect, allowClosedSelection: true } : {})}
                />
              </CardContent></Card>
            )}
          </section>
        );
      })()}

      {/* Completed department POs — finished requisitions (fully received, no open
          return) kept viewable/printable in a collapsed section, independent of the
          tab filter above, so a completed PO never just disappears from the tab. */}
      {completedDeptRows.length > 0 && (() => {
        const shown = completedDeptRows.filter((r) =>
          textMatch([r.deptLabel, r.mrfNo ?? "", ...r.items, r.po?.poNumber ?? "", r.po?.supplier.company ?? "", ...checkNumbers(r.checkDocs)].join("  "), query),
        );
        return (
          <section className="space-y-3">
            {/* INDIGO. Its twin on the Requisitions page — "Completed
                requisitions" — is GREEN. Collapsed, the two are a single bar of
                near-identical text with a near-identical count, on two pages that
                look alike; the colour is what tells you at a glance which box
                (and which page) you are on. Keep them different if either is ever
                restyled. */}
            <details className="rounded-lg border border-indigo-300 bg-indigo-50 dark:border-indigo-900 dark:bg-indigo-950/40" open={completedOpen} onToggle={(e) => setCompletedOpen((e.target as HTMLDetailsElement).open)}>
              <summary className="cursor-pointer px-4 py-3 text-sm font-semibold uppercase tracking-wide text-indigo-800 dark:text-indigo-200">
                Completed department POs ({completedTotal > completedDeptRows.length ? `${completedDeptRows.length} of ${completedTotal}` : completedTotal})
              </summary>
              <div className="space-y-3 border-t border-indigo-300 bg-card p-4 dark:border-indigo-900">
                {shown.length === 0 ? (
                  <p className="py-4 text-center text-sm text-muted-foreground">
                    No completed POs match your search{completedTotal > completedDeptRows.length ? " among the ones loaded" : ""}.
                  </p>
                ) : (
                  <PurchasingChain
                      todayYMD={todayYMD}
                    requests={shown} stockItems={stockItems} orderId="" poDefaultRemarks={poDefaultRemarks}
                    suppliers={suppliers} paymentTerms={paymentTerms} canManagePO={canManagePO} admin={admin}
                    catalogSuppliers={catalogSuppliers} catalogSkuKeys={catalogSkuKeys} catalogPrices={catalogPrices} scanProducts={scanProducts} poRoute="purchasing"
                    showAmounts={showAmounts}
                    showSupplier={showSupplier}
                    showStockCheck={canCheckStock}
                    canIssueStock={canIssueStock}
                    adminManage={admin}
                  />
                )}
                {/* The search box filters what the page loaded — the newest page
                    of a finished archive. Offer the rest rather than let "no
                    matches" stand for "not fetched yet". */}
                <ShowAllCompleted shown={completedDeptRows.length} total={completedTotal} />
              </div>
            </details>
          </section>
        );
      })()}

      {/* Cross-order selection bar — totals the ticked material requests across
          every order and lets an approver approve them together. */}
      {selected.size > 0 && (
        <div className="sticky bottom-2 z-10 flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-background/95 px-4 py-3 shadow-lg backdrop-blur">
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <span className="font-medium">{selected.size} selected</span>
            <button type="button" onClick={() => setSelected(new Set())} className="text-xs font-medium text-primary hover:underline">
              Clear
            </button>
            {showAmounts && selectedRows.some((r) => r.po) && (
              <span className="tabular-nums text-muted-foreground">
                Total <span className="font-semibold text-foreground">{formatCurrency(selTotals.total, "PHP")}</span>
                {selTotals.ewt > 0 && <> · less EWT {formatCurrency(selTotals.ewt, "PHP")}</>}
                {" · "}Net <span className="font-semibold text-foreground">{formatCurrency(selTotals.net, "PHP")}</span>
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {bulkMsg && <span className="text-xs text-muted-foreground">{bulkMsg}</span>}
            {/* Generate a payment voucher for the selected requests — view or
                print. Accounting / Payment Approver / admin only. */}
            {canVoucher && (
              <>
                <a
                  href={`/purchasing/voucher?ids=${[...selected].join(",")}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-8 items-center gap-1.5 rounded-md border px-3 text-xs font-medium hover:bg-accent"
                >
                  <Eye className="h-3.5 w-3.5" /> View voucher
                </a>
                <a
                  href={`/purchasing/voucher?ids=${[...selected].join(",")}&print=1`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-8 items-center gap-1.5 rounded-md bg-[#ED1C24] px-3 text-xs font-medium text-white hover:bg-[#c9151c]"
                >
                  <Printer className="h-3.5 w-3.5" /> Print voucher
                </a>
              </>
            )}
            <Button
              size="sm"
              className="h-8"
              disabled={approving || actionableRows.length === 0}
              onClick={bulkApprove}
              title={actionableRows.length === 0 ? "None of the selected requests have a step you can act on" : undefined}
            >
              {approving ? "Processing…" : `${bulkLabel}${actionableRows.length ? ` (${actionableRows.length})` : ""}`}
            </Button>
          </div>
        </div>
      )}
    </div>
    </ReplacementProvider>
    </ChequeProvider>
    </PoDateProvider>
  );
}
