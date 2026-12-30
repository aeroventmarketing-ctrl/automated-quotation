"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Printer, Pencil, Eye } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { advancePurchaseRequest, receivePurchaseRequest, receivePurchaseRequestEarly, cancelPurchaseRequest, deletePurchaseRequest } from "../actions";
import { ApproverHighlight } from "@/components/approver-highlight";
import { PurchaseReturnsPanel } from "../../purchasing/purchase-returns-panel";
import { PurchaseReconcilePanel } from "../../purchasing/purchase-reconcile-panel";
import { AdminPurchaseOverride } from "../../purchasing/admin-purchase-override";
import { VoucherCheckControl } from "../../purchasing/voucher-check-control";
import { WriteCheckButton } from "../../checks/cheque-writer";
import { ReplacementPanel } from "../../purchasing/po-replacement";
import type { CashPayment } from "@/lib/cash-payment";
import { PurchaseDueControl } from "../../purchasing/purchase-due-control";
import { SupplierPaymentsPanel } from "../../purchasing/supplier-payments-panel";
import type { SupplierPayment } from "@/lib/supplier-payments";
import { StockAvailabilityLookup } from "@/components/stock-availability-lookup";
import { RequisitionStockCheck } from "../../requisitions/requisition-stock-check";
import { AdminDeptChange, AdminPrEditDelete, SplitRequisition } from "../../purchasing/admin-pr-manage";
import type { PurchaseReturnView, PurchaseReconcileView } from "@/lib/purchase-chain-row";
import type { CheckDoc } from "@/lib/voucher-check";
import { canReconcileAt } from "@/lib/purchase-reconcile";
import { prMainIndex, statusBucket, isBudgetCommitted, type PRStatus } from "@/lib/purchasing";
import { StockMatchPanel, type StockOpt } from "./stock-match-panel";
import { PurchaseOrderPanel } from "./purchase-order-panel";
import { canEditSinglePo } from "@/lib/po-edit-access";
import { poTotals, poHasEwt, parseIssuedFromStockLine, isToPurchaseLine, stripToPurchasePrefix, poLineFromPRItem, poLinesFromPRItems, type POLine, type PurchaseOrder } from "@/lib/purchase-order";
import { formatCurrency } from "@/lib/utils";
import type { Supplier } from "@/lib/suppliers";
import type { PaymentTerm } from "@/lib/payment-terms";
import type { CatalogSuppliers, CatalogPrices, CatalogSkuKeys } from "@/lib/po-catalog";
import type { ScanProduct } from "@/lib/product-scan";
import { buildSkuIndex, skuFor } from "@/lib/item-sku";
import { ItemSku, SkuMismatch } from "@/components/item-sku";
import { effectiveLineSku } from "@/lib/item-sku-align";
import { buildOnHandIndex, onHandFor } from "@/lib/stock-on-hand";
import { coverForItems, coveredLabel, withoutCovered } from "@/lib/stock-covered";
import { StockOnHand } from "@/components/stock-on-hand";
import { PoDateControl } from "../../purchasing/po-date-control";
import { DuplicateNotice } from "./duplicate-notice";
import type { DuplicateHit } from "@/lib/duplicate-requests";

interface ActionOpt {
  key: string;
  label: string;
  canAct: boolean;
  roleLabel: string;
}
interface PRRow {
  id: string;
  kind?: string | null;
  /** Requisition department key — routes stock issuing (Plant vs Office). */
  dept?: string | null;
  deptLabel: string;
  mrfNo?: string | null;
  items: string[];
  /** Catalogue code per line, aligned by index — see PurchaseRequest.itemSkus. */
  itemSkus?: string[];
  note?: string | null;
  status: string;
  statusLabel: string;
  variant: "secondary" | "warning" | "success" | "destructive";
  trail: string[];
  actions: ActionOpt[];
  po: PurchaseOrder | null;
  poDefaultLines: POLine[];
  canManagePO: boolean;
  canCancel?: boolean;
  canDelete?: boolean;
  returns?: PurchaseReturnView[];
  canRaiseReturn?: boolean;
  returnAdvanceRoles?: string[];
  returnAdmin?: boolean;
  reconcile?: PurchaseReconcileView;
  canRecordReconcile?: boolean;
  canSettleReconcile?: boolean;
  canEscalateReconcile?: boolean;
  canApproveReconcile?: boolean;
  /** Photos of the check issued for this PO's voucher. */
  checkDocs?: CheckDoc[];
  /** Settled in cash, from Check Monitoring's tickbox. */
  cashPaid?: CashPayment | null;
  /** The PO's supplier gives us terms — so this PO is paid by check. */
  supplierGivesTerms?: boolean;
  /** Accounting / Payment Approver / admin may attach or remove the check photo. */
  canAttachCheck?: boolean;
  canReadCheck?: boolean;
  /** …and their reads don't count against the per-photo AI allowance. */
  unlimitedCheckReads?: boolean;
  /** …and they may accept a discrepancy, or correct a misread figure. */
  canApproveCheckIssue?: boolean;
  canRemoveCheck?: boolean;
  purchaseDueAt?: string | null;
  canSetPurchaseDue?: boolean;
  canOverride?: boolean;
  priorStatuses?: { key: string; label: string }[];
  isDept?: boolean;
  /** Raised by the system when a bought-in order's payment was cleared. */
  autoRaised?: boolean;
  boughtInRequest?: boolean;
  /** Payments made to the supplier against this PO (migration 0061). */
  supplierPayments?: SupplierPayment[];
  poApproved?: boolean;
  /** Received early by the Warehouseman (lib/early-receive). */
  earlyReceived?: { byName: string; at: string } | null;
  /** The viewer may press "Goods arrived — Receive now". */
  canReceiveEarly?: boolean;
  canPurchaserReject?: boolean;
  canPreparePO?: boolean;
}

/** Normalise a description for loose matching (lower-case, single-spaced). */
const normDesc = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();

/** Parse a request line "20 pc · CRS ROD…" → { qty, desc }. */
function parseReqLine(it: string): { qty: number; desc: string } {
  const dot = it.indexOf("·");
  if (dot >= 0) {
    const head = it.slice(0, dot).trim();
    return { qty: Number((head.match(/^[\d.]+/) ?? ["0"])[0]) || 0, desc: normDesc(it.slice(dot + 1)) };
  }
  return { qty: 0, desc: normDesc(it) };
}

/**
 * Total quantity of a line still out on an unresolved supplier return — so the
 * "Receive & add to stock" default is the good quantity (ordered − returned).
 * Return text looks like "5 pc CRS ROD…; 3 pc G.I BOLT…".
 */
function returnedQtyForLine(desc: string, returns: PurchaseReturnView[]): number {
  const target = desc;
  let sum = 0;
  for (const rt of returns) {
    if (rt.resolved) continue; // replacement received → back in the count
    for (const entry of (rt.items ?? "").split(";")) {
      const m = entry.trim().match(/^([\d.]+)\s+\S+\s+(.*)$/);
      if (!m) continue;
      const q = Number(m[1]) || 0;
      const rdesc = normDesc(m[2]);
      if (q > 0 && (rdesc.includes(target) || target.includes(rdesc))) sum += q;
    }
  }
  return sum;
}

export function PurchasingChain({
  requests,
  stockItems,
  orderId,
  poDefaultRemarks,
  suppliers,
  paymentTerms,
  canManagePO,
  catalogSuppliers = {},
  catalogSkuKeys = {},
  catalogPrices = {},
  scanProducts = [],
  readOnly = false,
  poRoute = "order",
  hideRequisitionApproval = false,
  selectedIds,
  onToggleSelect,
  allowClosedSelection = false,
  deptApprovalHere = false,
  admin = false,
  showAmounts = true,
  showSupplier = true,
  showStockCheck = false,
  canIssueStock = false,
  showOnHand = false,
  coverByStock = false,
  supplierPaymentsEditable = false,
  adminManage = false,
  highlightId,
  todayYMD,
  duplicates,
}: {
  requests: PRRow[];
  stockItems: StockOpt[];
  /**
   * Today in Philippine time, from the server, so "overdue" reads the same for
   * everyone. Optional: a caller that doesn't supply it gets no due-date
   * highlighting rather than the browser's own idea of today.
   */
  todayYMD?: string;
  orderId: string;
  poDefaultRemarks: string;
  suppliers: Supplier[];
  paymentTerms: PaymentTerm[];
  canManagePO: boolean;
  admin?: boolean;
  catalogSuppliers?: CatalogSuppliers;
  catalogSkuKeys?: CatalogSkuKeys;
  catalogPrices?: CatalogPrices;
  /** Catalogue for the PO editor's "Scan product barcode" quick-add. */
  scanProducts?: ScanProduct[];
  /** Monitoring only — hide every action/PO editor (used on the order page). */
  readOnly?: boolean;
  /**
   * Which PO print route to build. "order" uses the order-scoped route (needs
   * orderId); "purchasing" uses the generic route (department requisitions /
   * combined POs not tied to an order). A plain string, not a function — a
   * Server Component can't pass a function prop to this Client Component.
   */
  poRoute?: "order" | "purchasing";
  /**
   * Hide the initial approve/reject buttons for material/department requisitions.
   * Order material requests are approved by the Plant Manager on the order's
   * Phase 3 Materials tab (workflow step 16), so the Purchasing workspace doesn't
   * duplicate that action for them.
   */
  hideRequisitionApproval?: boolean;
  /**
   * Controlled selection (the cross-order Purchasing workspace owns the set so it
   * can sum & bulk-approve across every order). When omitted, the chain manages
   * its own selection and shows its own per-chain total bar.
   */
  selectedIds?: Set<string>;
  onToggleSelect?: (id: string) => void;
  /** Let rejected / cancelled rows be ticked (the workspace's bulk-delete tabs). */
  allowClosedSelection?: boolean;
  /**
   * These are standalone department requisitions (raised from Requisitions, not
   * an order) — so the Plant Manager approves/rejects them right here rather than
   * on a non-existent order Materials tab. Renders the approve/reject buttons in
   * the otherwise read-only list.
   */
  deptApprovalHere?: boolean;
  /** Whether the viewer may see PO money amounts (totals, net, line prices). */
  showAmounts?: boolean;
  /** Whether the viewer may see the supplier's name. */
  showSupplier?: boolean;
  /** Show the read-only stock-availability lookup on each row (requisitions). */
  showStockCheck?: boolean;
  /** Warehouse/admin may also issue requisition lines from stock (requisitions tab). */
  canIssueStock?: boolean;
  /**
   * Show "N in stock" beside every item line, from `stockItems`.
   *
   * Off by default and switched on by the Purchasing workspace's Pending,
   * Approved and Budgeted tabs, which is where the owner asked for it.
   */
  showOnHand?: boolean;
  /**
   * Leave lines that free stock already covers off the PO (lib/stock-covered):
   * on an Approved request, a line whose requested quantity is below the free
   * stock is greyed "Covered by stock" and not drafted onto the PO. The
   * Purchasing workspace only; needs `showOnHand` (it reads the same index).
   */
  coverByStock?: boolean;
  /** Purchasing's Budgeted tab, for the roles that record them: add / remove supplier payments. */
  supplierPaymentsEditable?: boolean;
  /** Admin manage: show per-row "Edit item lines" (Purchasing workspace only). */
  adminManage?: boolean;
  /** A request id to scroll to / highlight (deep-link from a notification). */
  highlightId?: string;
  /**
   * Possible duplicate requests (lib/duplicate-requests), by request id — passed
   * only to the Purchaser, Payment Approver and admin, who may press "Not a
   * duplicate". Shown even on the read-only order page.
   */
  duplicates?: Record<string, DuplicateHit[]>;
}) {
  const printHref = (prId: string) =>
    poRoute === "purchasing" ? `/purchasing/po/${prId}/xlsx` : `/orders/${orderId}/po/${prId}/xlsx`;
  const viewHref = (prId: string) =>
    poRoute === "purchasing" ? `/purchasing/po/${prId}/view` : `/orders/${orderId}/po/${prId}/view`;
  const router = useRouter();
  /**
   * Name → item code, for the SKU beside each line — the owner's *"Show the sku
   * number at the right side of the item."*
   *
   * Built from what this screen already loads: the warehouse's stock items and
   * the PO editor's product catalogue. Nothing new is fetched, and a caller that
   * passes neither simply gets no codes rather than an error.
   */
  const skuIndex = useMemo(() => buildSkuIndex({ stock: stockItems, products: scanProducts }), [stockItems, scanProducts]);
  /**
   * Code / name → quantity on hand, from the very same inventory list. Built
   * only where it is shown, since every row consults it for every line.
   */
  const onHandIndex = useMemo(() => buildOnHandIndex(showOnHand ? stockItems : []), [showOnHand, stockItems]);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [receivingId, setReceivingId] = useState<string | null>(null);
  // "Goods arrived — Receive now" (lib/early-receive): the same panel, the early action.
  const [earlyId, setEarlyId] = useState<string | null>(null);
  const [poEditId, setPoEditId] = useState<string | null>(null);
  // Selection for summing PO amounts (tick the MRFs to total). Controlled by the
  // parent when `selectedIds` is passed (the Purchasing workspace sums/approves
  // across orders); otherwise this chain keeps its own selection + summary bar.
  const [internalSel, setInternalSel] = useState<Set<string>>(new Set());
  const controlled = !!selectedIds;
  const sel = selectedIds ?? internalSel;
  const toggleSel =
    onToggleSelect ??
    ((id: string) =>
      setInternalSel((prev) => {
        const next = new Set(prev);
        if (next.has(id)) next.delete(id); else next.add(id);
        return next;
      }));

  // Rows that carry a Purchase Order can be selected and summed.
  const poRows = requests.filter((r) => r.po);
  const selectedPoRows = poRows.filter((r) => sel.has(r.id));
  const selTotals = selectedPoRows.reduce(
    (acc, r) => {
      const t = poTotals(r.po!);
      return { total: acc.total + t.total, ewt: acc.ewt + t.ewt, net: acc.net + t.net };
    },
    { total: 0, ewt: 0, net: 0 },
  );
  const allSelected = poRows.length > 0 && selectedPoRows.length === poRows.length;
  const toggleAll = () =>
    setInternalSel(allSelected ? new Set() : new Set(poRows.map((r) => r.id)));

  async function cancel(prId: string) {
    // Name the PO when there is one. The Purchaser may now call off a request
    // that already HAS a purchase order, so "this" is no longer unambiguous:
    // the number is what they would quote to the supplier afterwards.
    const row = requests.find((r) => r.id === prId);
    const poNo = row?.po?.poNumber?.trim();
    if (
      !window.confirm(
        poNo
          ? `Cancel ${poNo}? The purchase order is withdrawn and the request goes to Cancelled.`
          : "Cancel this request? It goes to Cancelled and has to be raised again.",
      )
    )
      return;
    setBusy(prId + "cancel");
    setErr(null);
    try { await cancelPurchaseRequest(prId); router.refresh(); }
    catch (e) { setErr(e instanceof Error ? e.message : "Failed"); }
    finally { setBusy(null); }
  }

  async function del(prId: string) {
    if (!window.confirm("Permanently delete this purchase request / PO?")) return;
    setBusy(prId + "delete");
    setErr(null);
    try { await deletePurchaseRequest(prId); router.refresh(); }
    catch (e) { setErr(e instanceof Error ? e.message : "Failed"); }
    finally { setBusy(null); }
  }

  async function run(prId: string, stepKey: string) {
    setBusy(prId + stepKey);
    setErr(null);
    try {
      await advancePurchaseRequest(prId, stepKey);
      router.refresh();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(null);
    }
  }

  // The Purchaser rejecting a still-pending request (PENDING → reject; a
  // Plant-Manager-approved MRF → reject_po). Confirmed, since it ends the request.
  async function purchaserReject(prId: string, stepKey: string) {
    if (!window.confirm("Reject this purchase request? It will be moved to Rejected.")) return;
    await run(prId, stepKey);
  }

  if (requests.length === 0) {
    return <p className="text-sm text-muted-foreground">No purchase requests. They appear here when the warehouse marks a material request &ldquo;For purchasing.&rdquo;</p>;
  }

  return (
    <div className="space-y-3">
      {requests.map((r) => {
        // Order material requests are approved on the order's Phase 3 Materials
        // tab — drop their approve/reject here so it isn't done in two places.
        const hideApproval = hideRequisitionApproval && !!r.isDept;
        const shownActions = hideApproval ? r.actions.filter((a) => a.key !== "approve" && a.key !== "reject") : r.actions;
        const actionable = shownActions.filter((a) => a.canAct);
        const awaiting = shownActions.find((a) => !a.canAct);
        const awaitingPlantApproval = hideApproval && r.status === "PENDING_APPROVAL";
        // A material/department requisition can't get a PO while it's still
        // pending the Plant Manager's approval.
        const requisitionNeedsApproval = !!r.isDept && r.status === "PENDING_APPROVAL";
        // Dept/MRF approved by the Plant Manager but not yet approved by the
        // Approver (approve_po). Approval now comes before the PO, so this no
        // longer waits for a PO to exist.
        const requisitionAwaitingApproval = !!r.isDept && r.status === "APPROVED" && !r.poApproved;
        // Fully approved but no PO yet — now awaits the Purchaser preparing the
        // Purchase Order (for a dept MRF, that's after the Approver's approve_po).
        const requisitionAwaitingPO =
          r.status === "APPROVED" && !r.po && (!r.isDept || r.poApproved);
        const statusLabel = requisitionAwaitingApproval
          ? r.autoRaised || r.boughtInRequest
            ? "Bought-in items — awaiting purchase approval"
            : "Plant Manager approved — awaiting purchase approval"
          : requisitionAwaitingPO
          ? "Approved — awaiting Purchase Order"
          : r.statusLabel;
        // Standalone department requisitions (Requisitions page): the Plant Manager
        // approves/rejects here, since there's no order Materials tab to do it on.
        const deptApproveActions =
          deptApprovalHere && r.status === "PENDING_APPROVAL"
            ? r.actions.filter((a) => (a.key === "approve" || a.key === "reject") && a.canAct)
            : [];
        // Who the requisition is actually waiting on, named — "Plant Manager
        // (Pedro Mancia)". Every other rung of the chain names the person; the
        // pending-approval notes used to say only "Awaiting Plant Manager
        // approval", leaving the requestor with nobody to chase (and no way to
        // tell that the role is unassigned, which would strand the request).
        const approverRoleLabel = r.actions.find((a) => a.key === "approve")?.roleLabel;
        // Stock-covered lines (lib/stock-covered) — Approved requests only, where
        // the PO is drafted. Budgeted and later are already bought or paid for.
        const coverRule =
          coverByStock && showOnHand &&
          statusBucket(r.status as PRStatus, { isDept: !!r.isDept, poApproved: !!r.poApproved }) === "approved" &&
          !isBudgetCommitted(r.status as PRStatus);
        const cover = coverRule
          ? coverForItems(r.items, r.items.map((it, i) => effectiveLineSku(it, (r.itemSkus?.[i] ?? "").trim(), skuIndex).code), onHandIndex)
          : null;
        const covered = cover?.covered ?? [];
        const lineStock = cover?.stock ?? [];
        const anyCovered = covered.some(Boolean);
        const purchasable = cover?.purchasable ?? 0;
        const kept = anyCovered ? withoutCovered(r.items, r.itemSkus, covered) : null;
        const poDefaultLines = kept ? poLinesFromPRItems(kept.items, kept.skus) : r.poDefaultLines;
        return (
          <div
            key={r.id}
            id={`req-${r.id}`}
            className={`scroll-mt-24 rounded-md border bg-card p-3 ${highlightId === r.id ? "ring-2 ring-primary ring-offset-2" : ""}`}
          >
            <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
              <span className="flex items-center gap-2 text-sm font-medium">
                {(() => {
                  // A completed / rejected / cancelled request is done — its tick
                  // box is disabled so it can't be selected (for any role). The
                  // exception is `allowClosedSelection`: the Purchasing
                  // workspace's Rejected / Cancelled tabs re-enable the closed
                  // ones so an admin can tick them for bulk deletion.
                  const closed = r.status === "REJECTED" || r.status === "CANCELLED";
                  const locked = r.status === "COMPLETED" || (closed && !allowClosedSelection);
                  return (
                    <input
                      type="checkbox"
                      className="h-3.5 w-3.5 accent-[#ED1C24] disabled:cursor-not-allowed disabled:opacity-40"
                      checked={sel.has(r.id)}
                      disabled={locked}
                      onChange={() => !locked && toggleSel(r.id)}
                      title={locked ? "This request is already completed" : closed ? "Select this request to delete it" : "Select this material request"}
                      aria-label={`Select ${r.deptLabel}${r.mrfNo ? ` MRF #${r.mrfNo}` : ""}`}
                    />
                  );
                })()}
                {/* Admin: change the department (Pending / Approved / Budgeted) — not a top-up, not a closed or completed request. */}
                {adminManage && admin && !readOnly && r.dept && r.kind !== "replenishment" && r.status !== "REJECTED" && r.status !== "CANCELLED" && r.status !== "COMPLETED"
                  ? <AdminDeptChange prId={r.id} dept={r.dept} />
                  : r.deptLabel}
                {r.mrfNo && <span className="font-normal text-muted-foreground">MRF #{r.mrfNo}</span>}
              </span>
              <Badge variant={r.variant}>{statusLabel}</Badge>
            </div>
            {duplicates?.[r.id] && <DuplicateNotice prId={r.id} hits={duplicates[r.id]} canConfirm />}
            <ul className="ml-4 list-disc text-sm text-muted-foreground">
              {r.items.map((it, i) => {
                // The item's code, beside the item. The line is free text, so it
                // is looked up by name — and it stays a separate element rather
                // than joining the description, which is what the supplier's
                // copy prints.
                /**
                 * The code recorded when this line was composed, where the clean
                 * description still existed. `skuFor` stays as the fallback for
                 * requests raised before that was carried (and for the issued-
                 * from-stock lines, whose text the warehouse writes here).
                 */
                const carried = (r.itemSkus?.[i] ?? "").trim();
                // A stored code that contradicts the line's own name is not used
                // (lib/item-sku-align) — the card says so instead.
                const eff = effectiveLineSku(it, carried, skuIndex);
                const warn = eff.mismatch ? <SkuMismatch stored={eff.mismatch.stored} expected={eff.mismatch.expected} /> : null;
                const issued = parseIssuedFromStockLine(it);
                /**
                 * How many the warehouse has of this line, from the inventory
                 * this screen already loaded — the owner's *"show the available
                 * quantity in each row. Get the details in inventory tab."*
                 * `showOnHand` keeps it to the screens that asked for it.
                 */
                const onHand = (desc: string, code: string | null) =>
                  showOnHand ? <StockOnHand on={onHandFor(desc, code, onHandIndex)} /> : null;
                // Covered by free stock: kept on the request, greyed, off the PO.
                if (covered[i] && lineStock[i]) {
                  return (
                    <li key={i} className="text-muted-foreground/70 marker:text-emerald-600">
                      <span className="line-through">{stripToPurchasePrefix(it)}</span>
                      <span className="ml-2 rounded bg-emerald-600/15 px-1.5 py-0.5 text-[10px] text-emerald-700">{coveredLabel(lineStock[i]!)}</span>
                      <ItemSku code={eff.code} />{warn}
                    </li>
                  );
                }
                if (issued) {
                  const code = eff.code;
                  return (
                    <li key={i} className="marker:text-emerald-600">
                      {issued.desc}
                      <span className="ml-2 rounded bg-emerald-600/15 px-1.5 py-0.5 text-[10px] text-emerald-700">
                        Issued {issued.qty}{issued.unit ? ` ${issued.unit}` : ""} from stock
                      </span>
                      <ItemSku code={code} />{warn}
                      {onHand(issued.desc, code)}
                    </li>
                  );
                }
                if (isToPurchaseLine(it)) {
                  const line = stripToPurchasePrefix(it);
                  const desc = poLineFromPRItem(line).description;
                  const code = eff.code;
                  return (
                    <li key={i} className="marker:text-amber-600">
                      {line}
                      <span className="ml-2 rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] text-amber-700">To purchase</span>
                      <ItemSku code={code} />{warn}
                      {onHand(desc, code)}
                    </li>
                  );
                }
                const desc = poLineFromPRItem(it).description;
                const code = eff.code;
                return <li key={i}>{it}<ItemSku code={code} />{warn}{onHand(desc, code)}</li>;
              })}
            </ul>
            {anyCovered && !r.po && (
              <p className="mt-1 text-xs text-emerald-700">
                {purchasable === 0
                  ? "Every line is covered by free stock — nothing to purchase; issue it from the warehouse."
                  : "Lines covered by free stock are left off the Purchase Order — issue them from the warehouse. They come back here if stock runs short."}
              </p>
            )}
            {/* Admin: edit the item lines in place (delete lives in the actions row). */}
            {adminManage && admin && !readOnly && <AdminPrEditDelete prId={r.id} items={r.items} showDelete={false} />}
            {/* Split a multi-supplier requisition into a sibling with its own PO —
                only once approved (the PO-preparation stage), never while pending. */}
            {!readOnly && (canManagePO || admin) && r.items.length > 1 && r.canPreparePO && (
              <SplitRequisition prId={r.id} items={r.items} poLineDescs={r.po?.lines?.map((l) => l.description) ?? []} />
            )}
            {/* Stock availability lookup — plus per-line issue-from-stock for the
                warehouse/admin on a requisition that hasn't been PO'd yet (issuing
                removes the line so the Purchaser only buys what's left). */}
            {showStockCheck && (
              // The warehouse can release from stock only once the Plant Manager has
              // approved the requisition; before that it's a read-only stock lookup.
              canIssueStock && !r.po && r.status === "APPROVED"
                ? <RequisitionStockCheck prId={r.id} dept={r.dept ?? undefined} items={r.items} skus={r.items.map((it, i) => effectiveLineSku(it, r.itemSkus?.[i], skuIndex).code ?? "")} stockItems={stockItems} canIssue />
                : <StockAvailabilityLookup terms={r.items} />
            )}
            {r.note && <p className="mt-1 text-xs text-muted-foreground">Note: {r.note}</p>}
            {r.trail.length > 0 && (
              <div className="mt-1 space-y-0.5 text-xs text-muted-foreground">
                {r.trail.map((s, i) => <div key={i}>{s}</div>)}
              </div>
            )}
            {readOnly ? (
              deptApprovalHere && requisitionNeedsApproval ? (
                deptApproveActions.length > 0 ? (
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    {deptApproveActions[0] && <ApproverHighlight role={deptApproveActions[0].roleLabel} />}
                    {deptApproveActions.map((a) => (
                      <Button
                        key={a.key}
                        size="sm"
                        variant={a.key === "reject" ? "outline" : "default"}
                        className="h-7 text-xs"
                        disabled={busy === r.id + a.key}
                        onClick={() => run(r.id, a.key)}
                      >
                        {busy === r.id + a.key ? "Saving…" : a.key === "approve" ? "Approve Material Request" : a.label}
                      </Button>
                    ))}
                  </div>
                ) : (
                  <div className="mt-2"><ApproverHighlight role={approverRoleLabel} /></div>
                )
              ) : requisitionNeedsApproval ? (
                <div className="mt-2"><ApproverHighlight role={approverRoleLabel} detail={"— on the order’s Materials tab"} /></div>
              ) : requisitionAwaitingPO ? (
                <div className="mt-2 text-xs text-muted-foreground">Waiting on the Purchaser to prepare the Purchase Order — process in Purchasing</div>
              ) : r.status !== "REJECTED" && r.status !== "COMPLETED" && r.actions[0] ? (
                <div className="mt-2"><ApproverHighlight role={r.actions[0].roleLabel} detail="— process in Purchasing" /></div>
              ) : null
            ) : receivingId === r.id || earlyId === r.id ? (
              <StockMatchPanel
                lines={r.items.map((it, i) => {
                  // Default the received qty to the good quantity: ordered minus any
                  // quantity still out on an unresolved supplier return. Editable.
                  const { qty, desc } = parseReqLine(it);
                  const returned = returnedQtyForLine(desc, r.returns ?? []);
                  // Receiving pre-selects by this code — never one that contradicts the line's name.
                  return { label: it, qtyDefault: returned > 0 && qty > 0 ? String(Math.max(0, qty - returned)) : "", sku: effectiveLineSku(it, r.itemSkus?.[i], skuIndex).code };
                })}
                stockItems={stockItems}
                // The requesting department routes the row (Motor / Office → the Office stock).
                dept={r.dept ?? undefined}
                submitLabel={earlyId === r.id ? "Goods arrived — receive into stock" : "Receive & add to stock"}
                onCancel={() => { setReceivingId(null); setEarlyId(null); }}
                onSubmit={async (matches) => {
                  if (earlyId === r.id) await receivePurchaseRequestEarly(r.id, matches);
                  else await receivePurchaseRequest(r.id, matches);
                  setReceivingId(null);
                  setEarlyId(null);
                  router.refresh();
                }}
              />
            ) : actionable.length > 0 ? (
              <div className="mt-2 flex flex-wrap items-center gap-2">
                {/* Always name who must act (designation + name), alongside the buttons. */}
                {shownActions[0] && <ApproverHighlight role={shownActions[0].roleLabel} />}
                {/* Approval comes before the PO now — only the voucher waits for
                    the Purchase Order. Hide the voucher button (rather than show it
                    disabled) until the Purchaser has raised the PO, and show a hint
                    instead so nothing dead is clickable. */}
                {actionable
                  .filter((a) => !(a.key === "voucher" && !r.po))
                  .map((a) => (
                    <Button
                      key={a.key}
                      size="sm"
                      variant={a.key === "reject" || a.key === "reject_po" ? "outline" : "default"}
                      className="h-7 text-xs"
                      disabled={busy === r.id + a.key}
                      onClick={() => (a.key === "receive" ? setReceivingId(r.id) : run(r.id, a.key))}
                    >
                      {busy === r.id + a.key ? "Saving…" : a.label}
                    </Button>
                  ))}
                {actionable.some((a) => a.key === "voucher") && !r.po && (
                  <span className="text-xs text-muted-foreground">Create the Purchase Order first.</span>
                )}
              </div>
            ) : awaiting ? (
              <div className="mt-2"><ApproverHighlight role={awaiting.roleLabel} /></div>
            ) : awaitingPlantApproval ? (
              <div className="mt-2"><ApproverHighlight role={approverRoleLabel} detail={"— on the order’s Materials tab"} /></div>
            ) : null}

            {/* Goods already here before the paperwork: the Warehouseman receives now
                (lib/early-receive). The PO's other steps carry on; the Plant
                Manager's approval completes it. */}
            {!readOnly && r.canReceiveEarly && earlyId !== r.id && receivingId !== r.id && (
              <div className="mt-2 flex flex-wrap items-center gap-2 rounded-md border border-emerald-600/30 bg-emerald-600/5 px-2 py-1.5 text-xs">
                <Button size="sm" variant="outline" className="h-7 border-emerald-600/50 text-xs text-emerald-700 hover:bg-emerald-600/10" onClick={() => setEarlyId(r.id)}>
                  Goods arrived — Receive now
                </Button>
                <span className="text-muted-foreground">The items become usable now; the remaining steps carry on for the payment side, and the Plant Manager&apos;s approval completes the PO.</span>
              </div>
            )}
            {r.earlyReceived && r.status !== "COMPLETED" && (
              <div className="mt-2 rounded-md border border-emerald-600/30 bg-emerald-600/5 px-2 py-1 text-xs text-emerald-800 dark:text-emerald-300">
                Goods received into stock early by {r.earlyReceived.byName} — the remaining steps carry on; this PO completes at the Plant Manager&apos;s final approval.
              </div>
            )}

            {/* The Purchaser can reject a still-pending request they can't source —
                separate from the approving role's own Approve/Reject above (shown
                only when that reject isn't already available to this viewer). */}
            {!readOnly && r.canPurchaserReject && (() => {
              const key = r.status === "PENDING_APPROVAL" ? "reject" : "reject_po";
              if (actionable.some((a) => a.key === key)) return null;
              return (
                <div className="mt-2">
                  <Button type="button" variant="outline" size="sm" className="h-7 text-xs" disabled={busy === r.id + key} onClick={() => purchaserReject(r.id, key)}>
                    {busy === r.id + key ? "Saving…" : "Reject"}
                  </Button>
                </div>
              );
            })()}

            {/* Supplier returns — disapproved items sent back for replacement.
                Like reconciliation, interactivity follows the row's own return
                permissions so it works on monitoring surfaces (e.g. Requisitions)
                for whoever may raise/resolve a return. */}
            <PurchaseReturnsPanel
              prId={r.id}
              returns={r.returns ?? []}
              canRaiseReturn={r.canRaiseReturn ?? false}
              advanceRoles={r.returnAdvanceRoles ?? []}
              readOnly={!(r.canRaiseReturn || (r.returnAdvanceRoles?.length ?? 0) > 0)}
              admin={admin}
              lineItems={r.items}
            />

            {/* Voucher reconciliation — actual spend vs the issued voucher.
                Only meaningful once the item is purchased (or already recorded),
                so it stays hidden through approval / PO / voucher preparation.
                Interactivity is driven by the row's own reconcile permissions,
                not the chain's read-only flag, so it works on monitoring
                surfaces (e.g. Requisitions) for whoever may reconcile. */}
            {showAmounts && r.reconcile && (canReconcileAt(r.status as PRStatus) || r.reconcile.recorded != null) && (
              <PurchaseReconcilePanel
                skuIndex={skuIndex}
                prId={r.id}
                reconcile={r.reconcile}
                canRecord={r.canRecordReconcile ?? false}
                canSettle={r.canSettleReconcile ?? false}
                canEscalate={r.canEscalateReconcile ?? false}
                canApprove={r.canApproveReconcile ?? false}
                readOnly={!(r.canRecordReconcile || r.canSettleReconcile || r.canEscalateReconcile || r.canApproveReconcile)}
                admin={admin}
              />
            )}

            {/* Supplier Purchase Order — a rejected request can't get a new PO, and
                a material/department requisition can't get one until the Plant
                Manager has approved the request (step 16 before step 17). */}
            {(r.status !== "REJECTED" || r.po) && !requisitionNeedsApproval && (
            <div className="mt-2 border-t pt-2">
              {!readOnly && poEditId === r.id ? (
                <PurchaseOrderPanel
                  prId={r.id}
                  orderId={orderId}
                  po={r.po}
                  defaultLines={poDefaultLines}
                  defaultRemarks={poDefaultRemarks}
                  suppliers={suppliers}
                  paymentTerms={paymentTerms}
                  canManageTerms={canManagePO}
                  catalogSuppliers={catalogSuppliers}
                  catalogSkuKeys={catalogSkuKeys}
                  catalogPrices={catalogPrices}
                  scanProducts={scanProducts}
                  sendBackFrom={r.status === "VOUCHER_READY" && r.po ? poTotals(r.po) : null}
                  onDone={() => setPoEditId(null)}
                />
              ) : r.po ? (
                <div className="flex flex-wrap items-end justify-between gap-2 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="success">{r.po.poNumber}</Badge>
                    {showSupplier && r.po.supplier.company && <span className="text-muted-foreground">{r.po.supplier.company}</span>}
                    {showAmounts && <span className="font-semibold tabular-nums">{formatCurrency(poTotals(r.po).total, "PHP")}</span>}
                    {showAmounts && poHasEwt(r.po) && (
                      <span className="text-muted-foreground tabular-nums">· Net {formatCurrency(poTotals(r.po).net, "PHP")}</span>
                    )}
                    {/* The PO document reveals supplier + amounts — only the roles
                        allowed to see those may open / print it. */}
                    {showSupplier && (
                    <a
                      href={viewHref(r.id)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-md border border-[#ED1C24] px-3 py-1.5 text-xs font-semibold text-[#ED1C24] transition-colors hover:bg-[#ED1C24]/10"
                    >
                      <Eye className="h-3.5 w-3.5" /> View PO
                    </a>
                    )}
                    {showSupplier && (
                    <a
                      href={printHref(r.id)}
                      className="inline-flex items-center gap-1.5 rounded-md bg-[#ED1C24] px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#c2141a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ED1C24]/40"
                    >
                      <Printer className="h-3.5 w-3.5" /> Print PO &amp; 2307
                    </a>
                    )}
                    {/* The PO date — it decides the 2307's quarter and month. Changeable
                        on the Purchasing page (PoDateProvider); read-only elsewhere. */}
                    <PoDateControl prId={r.id} date={r.po.date} />
                    {/* When the buying has to happen — set here, where it is done. */}
                    <PurchaseDueControl
                      prId={r.id}
                      dueAt={r.purchaseDueAt ?? null}
                      canSet={!readOnly && !!r.canSetPurchaseDue}
                      purchased={prMainIndex(r.status as PRStatus) >= prMainIndex("PURCHASED")}
                      todayYMD={todayYMD ?? ""}
                    />
                    {/* …and, to its right, the photo of the check that paid for it. */}
                    <VoucherCheckControl
                      prId={r.id}
                      docs={r.checkDocs ?? []}
                      status={r.status as PRStatus}
                      supplierGivesTerms={!!r.supplierGivesTerms}
                      canAttach={!readOnly && !!r.canAttachCheck}
                      canRead={!readOnly && !!r.canReadCheck}
                      canRemove={!readOnly && !!r.canRemoveCheck}
                      unlimitedReads={!!r.unlimitedCheckReads}
                      // Not `!readOnly`: this card is read-only for most viewers,
                      // and a discrepancy still needs the two who may answer it.
                      canApproveIssue={!!r.canApproveCheckIssue}
                      canView={showSupplier}
                      netAmount={r.po ? poTotals(r.po).net : undefined}
                      // Settled in cash — a green badge instead of the amber nag.
                      cashPaid={r.cashPaid ?? null}
                    />
                    {/* Write the check (Purchasing page, Approved / Budgeted only — ChequeProvider). */}
                    {showSupplier && showAmounts && (
                      <WriteCheckButton prId={r.id} poNumber={r.po.poNumber} supplier={r.po.supplier.company} net={poTotals(r.po).net} termsText={r.po.remarks} />
                    )}
                    {/* Item not available → Replacement PO / revision (Purchasing page only — ReplacementProvider). */}
                    {showSupplier && showAmounts && (
                      <ReplacementPanel prId={r.id} status={r.status as PRStatus} hasCheck={(r.checkDocs ?? []).length > 0}
                        po={{ poNumber: r.po.poNumber, supplier: r.po.supplier.company, lines: r.po.lines, ewtPct: r.po.ewtPct, ewtMode: r.po.ewtMode, ewtAmount: r.po.ewtAmount }} />
                    )}
                  </div>
                  {/* The Purchaser through the Pending and Approved tabs, an admin
                      always — lib/po-edit-access. */}
                  {!readOnly && r.canManagePO && canEditSinglePo({ admin, purchaser: true, status: r.status, poApproved: !!r.poApproved }) && (
                    <button
                      type="button"
                      onClick={() => setPoEditId(r.id)}
                      className="ml-auto inline-flex items-center gap-1.5 rounded-md border border-[#ED1C24] px-3 py-1.5 text-xs font-semibold text-[#ED1C24] transition-colors hover:bg-[#ED1C24]/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ED1C24]/40"
                    >
                      <Pencil className="h-3.5 w-3.5" /> Edit
                    </button>
                  )}
                  {/* Down payments and the rest, paid to the supplier against this PO. */}
                  {showAmounts && (supplierPaymentsEditable || (r.supplierPayments?.length ?? 0) > 0) && (
                    <div className="w-full">
                      <SupplierPaymentsPanel prId={r.id} due={poTotals(r.po).net} payments={r.supplierPayments ?? []} canEdit={!readOnly && supplierPaymentsEditable} canDelete={!readOnly && supplierPaymentsEditable && admin} />
                    </div>
                  )}
                </div>
              ) : !readOnly && r.canManagePO && r.canPreparePO && !(anyCovered && purchasable === 0) ? (
                // …and not when free stock covers every line: there is nothing to buy.
                // Only once approved (out of the pending bucket) — never while pending.
                <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => setPoEditId(r.id)}>Create Purchase Order</Button>
              ) : (
                <span className="text-xs text-muted-foreground">No purchase order yet.</span>
              )}
            </div>
            )}

            {!readOnly && (r.canCancel || r.canDelete) && (
              <div className="mt-2 flex flex-wrap items-center gap-3">
                {r.canCancel && (
                  <button type="button" onClick={() => cancel(r.id)} disabled={busy === r.id + "cancel"}
                    className="text-xs font-medium text-muted-foreground hover:text-destructive">
                    {busy === r.id + "cancel" ? "…" : "Cancel this PO"}
                  </button>
                )}
                {r.canDelete && (
                  <button type="button" onClick={() => del(r.id)} disabled={busy === r.id + "delete"}
                    className="text-xs font-medium text-destructive hover:underline">
                    {busy === r.id + "delete" ? "…" : "Delete"}
                  </button>
                )}
              </div>
            )}

            {r.canOverride && <AdminPurchaseOverride prId={r.id} priorStatuses={r.priorStatuses ?? []} />}
          </div>
        );
      })}

      {/* Tick the POs above to add up their amounts (e.g. the total to release
          for several material requests at once). Hidden when a parent controls
          selection (the workspace shows one combined cross-order bar instead). */}
      {!controlled && poRows.length > 0 && (
        <div className="sticky bottom-0 flex flex-wrap items-center justify-between gap-2 rounded-md border bg-muted/40 px-3 py-2 text-xs backdrop-blur">
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={toggleAll} className="font-medium text-primary hover:underline">
              {allSelected ? "Clear all" : "Select all"}
            </button>
            <span className="text-muted-foreground">
              {selectedPoRows.length} of {poRows.length} PO{poRows.length > 1 ? "s" : ""} selected
            </span>
          </div>
          {showAmounts && (
            <div className="tabular-nums">
              <span className="font-semibold">Total {formatCurrency(selTotals.total, "PHP")}</span>
              {selTotals.ewt > 0 && <span className="text-muted-foreground"> · less EWT {formatCurrency(selTotals.ewt, "PHP")}</span>}
              <span className="ml-1 font-semibold text-foreground"> · Net {formatCurrency(selTotals.net, "PHP")}</span>
            </div>
          )}
        </div>
      )}
      {err && <p className="text-xs text-destructive">{err}</p>}
    </div>
  );
}
