"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Printer, Pencil, Eye } from "lucide-react";
import { buildSkuIndex, skuFor } from "@/lib/item-sku";
import { ItemSku } from "@/components/item-sku";
import { StockOnHand } from "@/components/stock-on-hand";
import { buildOnHandIndex, onHandFor } from "@/lib/stock-on-hand";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ApproverHighlight } from "@/components/approver-highlight";
import { Input } from "@/components/ui/input";
import { formatCurrency } from "@/lib/utils";
import { poLineAmount, poTotals, poHasEwt, poLinesFromPRItems, displayPRItems, type POLine, type EwtMode } from "@/lib/purchase-order";
import type { Supplier } from "@/lib/suppliers";
import type { PaymentTerm } from "@/lib/payment-terms";
import { statusBucket, isBudgetCommitted, type PRStatus } from "@/lib/purchasing";
import { effectiveLineSku } from "@/lib/item-sku-align";
import { coverForItems, coveredLabel, isCoveredByStock, withoutCovered, type LineCover } from "@/lib/stock-covered";
import { createCombinedPO, advanceCombinedPO, receiveCombinedPO, receiveCombinedPOEarly, updateCombinedPO, cancelPurchaseRequest, deletePurchaseRequest } from "../orders/actions";
import { PurchaseReturnsPanel } from "./purchase-returns-panel";
import { PurchaseReconcilePanel } from "./purchase-reconcile-panel";
import type { PurchaseReturnView, PurchaseReconcileView } from "@/lib/purchase-chain-row";
import { canReconcileAt } from "@/lib/purchase-reconcile";
import type { CheckDoc } from "@/lib/voucher-check";
import { VoucherCheckControl } from "./voucher-check-control";
import { WriteCheckButton } from "../checks/cheque-writer";
import { ReplacementPanel } from "./po-replacement";
import { PurchaseDueControl } from "./purchase-due-control";
import { SupplierPaymentsPanel } from "./supplier-payments-panel";
import type { SupplierPayment } from "@/lib/supplier-payments";
import type { CashPayment } from "@/lib/cash-payment";
import { catalogPriceFor, withCatalogPrices, carriersForLines, eligibleSuppliers, unregisteredCarriers, type CatalogPrices, type CatalogSuppliers, type CatalogSkuKeys } from "@/lib/po-catalog";
import { RushBadge } from "@/components/rush-badge";
import { canEditCombinedPo, type PoAmount } from "@/lib/po-edit-access";
import { SendBackNotice } from "./send-back-notice";
import { StockMatchPanel, type StockOpt } from "../orders/[id]/stock-match-panel";
import { ProductScanBox, ADD_JUMP_MODES } from "@/components/product-scan-box";
import type { ScanProduct } from "@/lib/product-scan";
import { PoDateControl } from "./po-date-control";
import { poDateYmd } from "@/lib/po-date";

export interface CombinableItem {
  id: string;
  orderId: string;
  orderLabel: string;
  deptLabel: string;
  mrfNo: string | null;
  items: string[];
  /** SKU per line of `items`, as recorded (aligned by index). */
  itemSkus?: string[];
  supplierCompanies: string[];
  canDelete: boolean;
}
export interface SupplierSuggestion {
  company: string;
  prIds: string[];
}
export interface BatchMember {
  orderLabel: string;
  deptLabel: string;
  mrfNo: string | null;
  items: string[];
}
export interface BatchAction {
  key: string;
  label: string;
  canAct: boolean;
  roleLabel: string;
}
export interface BatchCard {
  anchorId: string;
  /** A request on this PO is for a RUSH order (lib/rush-order): days to its client due date. */
  rush?: { daysLeft: number | null } | null;
  /** Payments made to the supplier against this PO (on the anchor; migration 0061). */
  supplierPayments?: SupplierPayment[];
  orderIdForPrint: string;
  poNumber: string;
  /** The date on the PO (YYYY-MM-DD or ISO). */
  poDate?: string;
  supplierCompany: string;
  supplierAttention: string;
  supplierAddress: string;
  ewtPct: number;
  ewtMode: EwtMode;
  ewtAmount: number;
  remarks: string;
  status: PRStatus;
  statusLabel: string;
  variant: "secondary" | "warning" | "success" | "destructive";
  poApproved: boolean; // the Approver approved the PO
  lines: POLine[];
  members: BatchMember[];
  trail: string[];
  /** Goods arrived early and the Warehouseman received them (lib/early-receive). */
  earlyReceived?: { byName: string; at: string } | null;
  /** The viewer may press "Goods arrived — Receive now" on this combined PO. */
  canReceiveEarly?: boolean;
  actions: BatchAction[];
  canManagePO: boolean;
  canCancel: boolean;
  canDelete: boolean;
  returns: PurchaseReturnView[];
  canRaiseReturn: boolean;
  returnAdvanceRoles: string[];
  returnAdmin: boolean;
  reconcile: PurchaseReconcileView;
  canRecordReconcile: boolean;
  canSettleReconcile: boolean;
  canEscalateReconcile: boolean;
  canApproveReconcile: boolean;
  /** Photos of the check issued for this PO's voucher (on the anchor request). */
  checkDocs: CheckDoc[];
  /** Settled in cash, from Check Monitoring's tickbox — also the anchor's. */
  cashPaid?: CashPayment | null;
  /** The PO's supplier gives us terms — so this PO is paid by check. */
  supplierGivesTerms: boolean;
  /** Accounting / Payment Approver / admin may attach or remove the check photo. */
  canAttachCheck: boolean;
  canReadCheck: boolean;
  /** …and their reads don't count against the per-photo AI allowance. */
  unlimitedCheckReads: boolean;
  /** …and they may accept a discrepancy, or correct a misread figure. */
  canApproveCheckIssue: boolean;
  canRemoveCheck: boolean;
  /** Every request on this PO — a purchase due date is set on all of them. */
  memberIds: string[];
  /** The PO's purchase due date (YYYY-MM-DD) — the earliest, if they differ. */
  purchaseDueAt: string | null;
  /** The requests carry different dates (or some none). */
  purchaseDueMixed: boolean;
  canSetPurchaseDue: boolean;
  /** Bought — the due date has done its job. */
  purchased: boolean;
}

function todayInput(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

/** Combine builder + existing combined-PO cards, both acting on the whole batch. */
export function CombinedPurchasing({
  combinable,
  batches,
  suggestions = [],
  suppliers,
  paymentTerms,
  stockItems,
  canManagePO,
  poDefaultRemarks,
  catalogPrices = {},
  catalogSuppliers = {},
  catalogSkuKeys = {},
  scanProducts = [],
  admin = false,
  showAmounts = true,
  showSupplier = true,
  showOnHand = false,
  supplierPaymentsEditable = false,
  coverByStock = false,
  highlightId,
}: {
  combinable: CombinableItem[];
  batches: BatchCard[];
  suggestions?: SupplierSuggestion[];
  suppliers: Supplier[];
  paymentTerms: PaymentTerm[];
  stockItems: StockOpt[];
  canManagePO: boolean;
  poDefaultRemarks: string;
  catalogPrices?: CatalogPrices;
  catalogSuppliers?: CatalogSuppliers;
  catalogSkuKeys?: CatalogSkuKeys;
  scanProducts?: ScanProduct[];
  admin?: boolean;
  showAmounts?: boolean;
  showSupplier?: boolean;
  /**
   * "N in stock" beside each line of a combined PO, as on a single request's
   * card. The owner: *"word 0 pc in stock not showing when PO is combined …
   * Stock availability must show in Purchasing pending, approved and budgeted
   * tab."* The single-request card had it since 2026-10-07; the combined card
   * never did.
   */
  showOnHand?: boolean;
  /** Purchasing's Budgeted tab, for the roles that record them: add / remove supplier payments. */
  supplierPaymentsEditable?: boolean;
  /**
   * Leave lines free stock already covers off the combined PO (lib/stock-covered):
   * struck through in the builder and not drafted; flagged on an Approved
   * combined PO. Needs `showOnHand`.
   */
  coverByStock?: boolean;
  /** A combined-PO anchor id to scroll to / highlight (deep-link from a notification). */
  highlightId?: string;
}) {
  const router = useRouter();
  const coverOn = coverByStock && showOnHand;
  const skuIndex = useMemo(() => buildSkuIndex({ stock: coverOn ? stockItems : [], products: coverOn ? scanProducts ?? [] : [] }), [coverOn, stockItems, scanProducts]);
  const onHandIndex = useMemo(() => buildOnHandIndex(coverOn ? stockItems : []), [coverOn, stockItems]);
  // Per combinable request: which lines free stock covers (all false when off).
  const coverOf = (c: CombinableItem): LineCover =>
    coverOn
      ? coverForItems(c.items, c.items.map((it, i) => effectiveLineSku(it, (c.itemSkus?.[i] ?? "").trim(), skuIndex).code), onHandIndex)
      : { covered: c.items.map(() => false), stock: c.items.map(() => null), purchasable: c.items.length };
  const purchasableItems = (c: CombinableItem): string[] => withoutCovered(c.items, c.itemSkus, coverOf(c).covered).items;
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [building, setBuilding] = useState(false);
  // Snapshot of the requests being combined, captured when the build starts. The
  // draft form reads from this — NOT the live `combinable` list — so an auto-
  // refresh that drops those requests out of `combinable` (e.g. once another user
  // acts on them, which is exactly what fires a notification) can't empty the
  // list, unmount the form, and wipe the Purchaser's half-typed PO.
  const [buildItems, setBuildItems] = useState<CombinableItem[]>([]);
  const [presetCompany, setPresetCompany] = useState("");
  const [delBusy, setDelBusy] = useState<string | null>(null);

  function startBuilding(items: CombinableItem[], company: string) {
    setBuildItems(items);
    setPresetCompany(company);
    setBuilding(true);
  }
  function stopBuilding() {
    setBuilding(false);
    setBuildItems([]);
    setPresetCompany("");
  }

  function toggle(id: string) {
    setSel((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  }
  async function deleteRequest(id: string) {
    if (!window.confirm("Delete this material request? This permanently removes it.")) return;
    setDelBusy(id);
    try {
      await deletePurchaseRequest(id);
      setSel((s) => { const n = new Set(s); n.delete(id); return n; });
      router.refresh();
    } catch (e) {
      window.alert(e instanceof Error ? e.message : "Delete failed");
    } finally {
      setDelBusy(null);
    }
  }
  function acceptSuggestion(s: SupplierSuggestion) {
    setSel(new Set(s.prIds));
    const items = combinable.filter((c) => s.prIds.includes(c.id) && purchasableItems(c).length > 0);
    // Free stock may cover all but one of the suggested requests — no combine left.
    if (items.length < 2) {
      window.alert("Free stock now covers the other requests in this suggestion — there is nothing left to combine.");
      return;
    }
    startBuilding(items, s.company);
  }

  // Ticked requests that still have something to buy.
  const pickable = combinable.filter((c) => sel.has(c.id) && purchasableItems(c).length > 0);

  return (
    <div className="space-y-3">
      {/* Existing combined POs */}
      {batches.map((b) => (
        <div key={b.anchorId} id={`req-${b.anchorId}`} className={`scroll-mt-24 rounded-lg ${highlightId === b.anchorId ? "ring-2 ring-primary ring-offset-2" : ""}`}>
          <BatchCardView batch={b} showOnHand={showOnHand} coverByStock={coverOn} supplierPaymentsEditable={supplierPaymentsEditable} stockItems={stockItems} suppliers={suppliers} paymentTerms={paymentTerms} poDefaultRemarks={poDefaultRemarks} catalogPrices={catalogPrices} catalogSuppliers={catalogSuppliers} catalogSkuKeys={catalogSkuKeys} scanProducts={scanProducts} admin={admin} showAmounts={showAmounts} showSupplier={showSupplier} />
        </div>
      ))}

      {/* Combine builder. Stays mounted while `building` even if `combinable`
          empties on a refresh, so the in-progress draft PO isn't wiped. */}
      {canManagePO && (building || combinable.length > 0) && (
        <div className="rounded-md border p-3">
          {!building ? (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-sm font-medium">Combine requests into one PO</div>
                <Button size="sm" disabled={pickable.length < 2} onClick={() => startBuilding(pickable, "")}>
                  Combine {pickable.length > 0 ? `${pickable.length} ` : ""}into one PO
                </Button>
              </div>

              {/* Auto-suggested combines: suppliers that can serve 2+ requests. */}
              {suggestions.length > 0 && (
                <div className="rounded-md border border-primary/30 bg-primary/5 p-2">
                  <div className="mb-1 text-xs font-medium text-primary">Suggested combines (same supplier)</div>
                  <div className="flex flex-wrap gap-2">
                    {suggestions.map((s) => (
                      <button key={s.company} type="button" onClick={() => acceptSuggestion(s)}
                        className="inline-flex items-center gap-1 rounded-full border border-primary/40 bg-background px-2.5 py-1 text-xs font-medium text-primary hover:bg-primary/10">
                        {s.company} · {s.prIds.length} requests →
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <p className="text-xs text-muted-foreground">Tick the open requests going to the same supplier — across any orders — then issue a single PO for all of them.</p>
              <div className="divide-y rounded-md border">
                {combinable.map((c) => {
                  const cover = coverOf(c);
                  const anyCovered = cover.covered.some(Boolean);
                  // Every line covered by free stock — nothing of it to put on a PO.
                  const nothingToBuy = anyCovered && cover.purchasable === 0;
                  return (
                  <div key={c.id} className="flex items-start gap-2 p-2 text-sm hover:bg-accent/40">
                    <label className={`flex flex-1 items-start gap-2 ${nothingToBuy ? "cursor-not-allowed opacity-70" : "cursor-pointer"}`}>
                      <input type="checkbox" className="mt-1 accent-[#ED1C24]" checked={sel.has(c.id) && !nothingToBuy} disabled={nothingToBuy} onChange={() => toggle(c.id)} />
                      <span className="flex-1">
                        <span className="font-medium">{c.deptLabel}</span>
                        {c.mrfNo && <span className="ml-1 text-muted-foreground">MRF #{c.mrfNo}</span>}
                        <span className="ml-1 text-xs text-muted-foreground">· {c.orderLabel}</span>
                        {anyCovered ? (
                          <span className="block text-xs text-muted-foreground">
                            {c.items.map((it, i) => {
                              // Issued-from-stock records aren't listed here, as before.
                              const text = displayPRItems([it])[0];
                              if (text == null) return null;
                              const sep = c.items.slice(i + 1).some((x) => displayPRItems([x]).length > 0) ? ", " : "";
                              return cover.covered[i] && cover.stock[i] ? (
                                <span key={i}>
                                  <span className="line-through opacity-70">{text}</span>
                                  <span className="ml-1 rounded bg-emerald-600/15 px-1 py-0.5 text-[10px] text-emerald-700">{coveredLabel(cover.stock[i]!)}</span>
                                  {sep}
                                </span>
                              ) : (
                                <span key={i}>{text}{sep}</span>
                              );
                            })}
                            {nothingToBuy && <span className="block text-emerald-700">Every line is covered by free stock — nothing to purchase.</span>}
                          </span>
                        ) : (
                          <span className="block text-xs text-muted-foreground">{displayPRItems(c.items).join(", ")}</span>
                        )}
                        {c.supplierCompanies.length > 0 && (
                          <span className="mt-0.5 flex flex-wrap gap-1">
                            {c.supplierCompanies.map((co) => <Badge key={co} variant="secondary" className="font-normal">{co}</Badge>)}
                          </span>
                        )}
                      </span>
                    </label>
                    {c.canDelete && (
                      <button
                        type="button"
                        onClick={() => deleteRequest(c.id)}
                        disabled={delBusy === c.id}
                        className="mt-0.5 shrink-0 rounded-md border border-destructive/40 px-2 py-1 text-xs font-medium text-destructive transition-colors hover:bg-destructive/10"
                      >
                        {delBusy === c.id ? "…" : "Delete"}
                      </button>
                    )}
                  </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <CombineForm
              title={`New combined PO · ${buildItems.length} requests`}
              submitLabel="Create combined PO"
              initialLines={buildItems.flatMap((it) => poLinesFromPRItems(purchasableItems(it)))}
              presetCompany={presetCompany}
              suppliers={suppliers}
              paymentTerms={paymentTerms}
              poDefaultRemarks={poDefaultRemarks}
              catalogPrices={catalogPrices}
              catalogSuppliers={catalogSuppliers}
              catalogSkuKeys={catalogSkuKeys}
              scanProducts={scanProducts}
              onSubmit={(input) => createCombinedPO(buildItems.map((it) => it.id), input)}
              onCancel={stopBuilding}
              onDone={() => { stopBuilding(); setSel(new Set()); router.refresh(); }}
            />
          )}
        </div>
      )}
    </div>
  );
}

function BatchCardView({ batch, stockItems, suppliers, paymentTerms, poDefaultRemarks, catalogPrices, catalogSuppliers, catalogSkuKeys = {}, scanProducts, admin = false, showAmounts = true, showSupplier = true, showOnHand = false, coverByStock = false, supplierPaymentsEditable = false }: { batch: BatchCard; showOnHand?: boolean; coverByStock?: boolean; supplierPaymentsEditable?: boolean; stockItems: StockOpt[]; suppliers: Supplier[]; paymentTerms: PaymentTerm[]; poDefaultRemarks: string; catalogPrices: CatalogPrices; catalogSuppliers: CatalogSuppliers; catalogSkuKeys?: CatalogSkuKeys; scanProducts: ScanProduct[]; admin?: boolean; showAmounts?: boolean; showSupplier?: boolean }) {
  /** Name → item code, for the SKU beside each PO line ON SCREEN. The supplier's
   *  copy is built from `line.description` alone and never sees it. */
  const skuIndex = useMemo(() => buildSkuIndex({ stock: stockItems, products: scanProducts }), [stockItems, scanProducts]);
  /** Code / name → available quantity — the same index the single-request card uses. */
  const onHandIndex = useMemo(() => buildOnHandIndex(showOnHand ? stockItems : []), [showOnHand, stockItems]);
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [receiving, setReceiving] = useState(false);
  // "Goods arrived — Receive now" (lib/early-receive): the same panel, the early action.
  const [early, setEarly] = useState(false);
  const [editing, setEditing] = useState(false);
  const totals = poTotals({ lines: batch.lines, ewtPct: batch.ewtPct, ewtMode: batch.ewtMode, ewtAmount: batch.ewtAmount });
  const actionable = batch.actions.filter((a) => a.canAct);
  const awaiting = batch.actions.find((a) => !a.canAct);
  // The Purchaser and an admin, while in the Pending or Approved tab — lib/po-edit-access.
  const editable = batch.canManagePO && canEditCombinedPo({ admin, purchaser: true, status: batch.status });
  // A combined PO in the Approved tab (not yet budgeted) — lib/stock-covered.
  const batchCoverRule = coverByStock && showOnHand && statusBucket(batch.status) === "approved" && !isBudgetCommitted(batch.status);

  async function run(stepKey: string) {
    setBusy(stepKey); setErr(null);
    try { await advanceCombinedPO(batch.anchorId, stepKey); router.refresh(); }
    catch (e) { setErr(e instanceof Error ? e.message : "Failed"); }
    finally { setBusy(null); }
  }
  const cancellable = batch.canCancel;
  async function cancel() {
    // Name what goes with it. This PO covers other departments' requests, and
    // since the Purchaser may now cancel one themselves, the count and the
    // departments belong in the question rather than in the aftermath.
    const depts = [...new Set(batch.members.map((m) => m.deptLabel).filter(Boolean))];
    if (
      !window.confirm(
        `Cancel combined ${batch.poNumber}? This withdraws all ${batch.members.length} requests on it` +
          (depts.length ? ` (${depts.join(", ")}).` : ".") +
          "\n\nThey go to Cancelled and have to be raised again.",
      )
    )
      return;
    setBusy("cancel"); setErr(null);
    try { await cancelPurchaseRequest(batch.anchorId); router.refresh(); }
    catch (e) { setErr(e instanceof Error ? e.message : "Failed"); }
    finally { setBusy(null); }
  }
  async function del() {
    if (!window.confirm(`Delete combined ${batch.poNumber}? This permanently removes all ${batch.members.length} requests.`)) return;
    setBusy("delete"); setErr(null);
    try { await deletePurchaseRequest(batch.anchorId); router.refresh(); }
    catch (e) { setErr(e instanceof Error ? e.message : "Failed"); }
    finally { setBusy(null); }
  }

  if (editing) {
    return (
      <div className="rounded-md border p-3">
        <CombineForm
          title={`Edit combined ${batch.poNumber} · ${batch.members.length} requests`}
          submitLabel="Save changes"
          initialLines={batch.lines}
          presetCompany={batch.supplierCompany}
          initialAttention={batch.supplierAttention}
          initialAddress={batch.supplierAddress}
          initialEwtPct={batch.ewtPct}
          initialEwtMode={batch.ewtMode}
          initialEwtAmount={batch.ewtAmount}
          initialRemarks={batch.remarks}
          initialDate={poDateYmd(batch.poDate)}
          sendBackFrom={batch.status === "VOUCHER_READY" ? totals : null}
          suppliers={suppliers}
          paymentTerms={paymentTerms}
          poDefaultRemarks={poDefaultRemarks}
          catalogPrices={catalogPrices}
          catalogSuppliers={catalogSuppliers}
          catalogSkuKeys={catalogSkuKeys}
          scanProducts={scanProducts}
          onSubmit={(input) => updateCombinedPO(batch.anchorId, input)}
          onCancel={() => setEditing(false)}
          onDone={() => { setEditing(false); router.refresh(); }}
        />
      </div>
    );
  }

  return (
    <div className="rounded-md border p-3">
      <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 text-sm">
          {batch.rush && <RushBadge daysLeft={batch.rush.daysLeft} />}
          <Badge variant="success">Combined {batch.poNumber}</Badge>
          {showSupplier && batch.supplierCompany && <span className="text-muted-foreground">{batch.supplierCompany}</span>}
          <span className="text-muted-foreground">· {batch.members.length} requests</span>
        </div>
        <Badge variant={batch.variant}>{batch.statusLabel}</Badge>
      </div>

      <ul className="ml-4 list-disc text-xs text-muted-foreground">
        {batch.members.map((m, i) => (
          <li key={i}>
            <span className="font-medium text-foreground/80">{m.deptLabel}</span>
            {m.mrfNo && ` · MRF #${m.mrfNo}`} · {m.orderLabel} — {displayPRItems(m.items).join(", ")}
          </li>
        ))}
      </ul>

      {/* PO lines with prices for the purchaser's reference. */}
      <div className="mt-2 overflow-x-auto">
        <table className="w-full min-w-[420px] border-collapse text-xs">
          <thead>
            <tr className="border-b text-left text-muted-foreground">
              <th className="py-1 pr-2 font-medium">Description</th>
              <th className="w-16 py-1 px-1 text-right font-medium">Qty</th>
              {showAmounts && <th className="w-24 py-1 px-1 text-right font-medium">Unit price</th>}
              {showAmounts && <th className="w-24 py-1 px-1 text-right font-medium">Amount</th>}
            </tr>
          </thead>
          <tbody>
            {batch.lines.map((l, i) => (
              <tr key={i} className="border-b last:border-0">
                <td className="py-1 pr-2">
                  {l.description}
                  <ItemSku code={skuFor(l.description, skuIndex)} />
                  {showOnHand && <StockOnHand on={onHandFor(l.description, skuFor(l.description, skuIndex), onHandIndex)} />}
                  {/* Already on a saved PO, so it is flagged rather than taken off: changing
                      a PO's lines is the Purchaser's edit (and an amount change can send it
                      back for approval) — never done behind their back. */}
                  {batchCoverRule && (() => {
                    const on = onHandFor(l.description, l.sku || skuFor(l.description, skuIndex), onHandIndex);
                    return on && isCoveredByStock(Number(l.qty), l.unit, on) ? (
                      <span className="ml-1 rounded bg-emerald-600/15 px-1 py-0.5 text-[10px] text-emerald-700" title="Free stock covers this line — remove it from the PO with Edit if it should not be bought">
                        Covered by stock — {on.available}{on.unit ? ` ${on.unit}` : ""} free · consider removing
                      </span>
                    ) : null;
                  })()}
                </td>
                <td className="py-1 px-1 text-right tabular-nums">{[l.qty, l.unit].filter(Boolean).join(" ")}</td>
                {showAmounts && <td className="py-1 px-1 text-right tabular-nums">{l.unitPrice ? formatCurrency(Number(l.unitPrice), "PHP") : "—"}</td>}
                {showAmounts && <td className="py-1 px-1 text-right tabular-nums">{poLineAmount(l) ? formatCurrency(poLineAmount(l), "PHP") : "—"}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {batch.trail.length > 0 && (
        <div className="mt-1 space-y-0.5 text-xs text-muted-foreground">
          {batch.trail.map((s, i) => <div key={i}>{s}</div>)}
        </div>
      )}

      {receiving || early ? (
        <div className="mt-2">
          <StockMatchPanel
            lines={batch.lines.map((l) => ({ label: `${l.description}${l.qty ? ` (${l.qty} ${l.unit})` : ""}`, qtyDefault: l.qty }))}
            stockItems={stockItems}
            submitLabel={early ? "Goods arrived — receive into stock" : "Receive & add to stock"}
            onCancel={() => { setReceiving(false); setEarly(false); }}
            onSubmit={async (matches) => {
              if (early) await receiveCombinedPOEarly(batch.anchorId, matches);
              else await receiveCombinedPO(batch.anchorId, matches);
              setReceiving(false);
              setEarly(false);
              router.refresh();
            }}
          />
        </div>
      ) : actionable.length > 0 ? (
        <div className="mt-2 flex flex-wrap items-center gap-2">
          {/* Always name who must act (designation + name), alongside the button. */}
          {batch.actions[0] && <ApproverHighlight role={batch.actions[0].roleLabel} />}
          {actionable.map((a) => (
            <Button key={a.key} size="sm" variant={a.key === "reject" ? "outline" : "default"} className="h-7 text-xs"
              disabled={busy === a.key}
              onClick={() => (a.key === "receive" ? setReceiving(true) : run(a.key))}>
              {busy === a.key ? "Saving…" : a.label}
            </Button>
          ))}
        </div>
      ) : awaiting ? (
        <div className="mt-2"><ApproverHighlight role={awaiting.roleLabel} /></div>
      ) : null}

      {/* Goods already here before the paperwork (lib/early-receive). */}
      {batch.canReceiveEarly && !early && !receiving && (
        <div className="mt-2 flex flex-wrap items-center gap-2 rounded-md border border-emerald-600/30 bg-emerald-600/5 px-2 py-1.5 text-xs">
          <Button size="sm" variant="outline" className="h-7 border-emerald-600/50 text-xs text-emerald-700 hover:bg-emerald-600/10" onClick={() => setEarly(true)}>
            Goods arrived — Receive now
          </Button>
          <span className="text-muted-foreground">The items become usable now; the remaining steps carry on for the payment side, and the Plant Manager&apos;s approval completes the PO.</span>
        </div>
      )}
      {batch.earlyReceived && batch.status !== "COMPLETED" && (
        <div className="mt-2 rounded-md border border-emerald-600/30 bg-emerald-600/5 px-2 py-1 text-xs text-emerald-800 dark:text-emerald-300">
          Goods received into stock early by {batch.earlyReceived.byName} — the remaining steps carry on; this PO completes at the Plant Manager&apos;s final approval.
        </div>
      )}

      {/* Supplier returns — disapproved items in this PO sent back for replacement. */}
      <PurchaseReturnsPanel
        prId={batch.anchorId}
        returns={batch.returns}
        canRaiseReturn={batch.canRaiseReturn}
        advanceRoles={batch.returnAdvanceRoles}
        readOnly={!(batch.canRaiseReturn || batch.returnAdvanceRoles.length > 0)}
        admin={admin}
        lineItems={batch.members.flatMap((m) => m.items)}
      />

      {/* Voucher reconciliation — actual spend vs the issued voucher for this PO.
          Only once the item is purchased (or already recorded); hidden earlier. */}
      {showAmounts && (canReconcileAt(batch.status) || batch.reconcile.recorded != null) && (
        <PurchaseReconcilePanel
          skuIndex={skuIndex}
          prId={batch.anchorId}
          reconcile={batch.reconcile}
          canRecord={batch.canRecordReconcile}
          canSettle={batch.canSettleReconcile}
          canEscalate={batch.canEscalateReconcile}
          canApprove={batch.canApproveReconcile}
          admin={admin}
        />
      )}

      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t pt-2 text-xs">
        {showAmounts ? (
          <span className="text-muted-foreground">
            Total {formatCurrency(totals.total, "PHP")}
            {poHasEwt(batch) && <> · less EWT {formatCurrency(totals.ewt, "PHP")}</>}
            {" · "}<span className="font-semibold text-foreground">Net {formatCurrency(totals.net, "PHP")}</span>
          </span>
        ) : <span />}
        <div className="flex flex-wrap items-center justify-end gap-2">
          {batch.canDelete && (
            <button type="button" onClick={del} disabled={busy === "delete"}
              className="inline-flex items-center gap-1.5 rounded-md border border-destructive/40 px-3 py-1.5 text-xs font-semibold text-destructive transition-colors hover:bg-destructive/10">
              {busy === "delete" ? "…" : "Delete"}
            </button>
          )}
          {cancellable && (
            <button type="button" onClick={cancel} disabled={busy === "cancel"}
              className="inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-semibold text-muted-foreground transition-colors hover:bg-accent hover:text-destructive">
              {busy === "cancel" ? "…" : "Cancel"}
            </button>
          )}
          {editable && (
            <button type="button" onClick={() => setEditing(true)}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#ED1C24] px-3 py-1.5 text-xs font-semibold text-[#ED1C24] transition-colors hover:bg-[#ED1C24]/10">
              <Pencil className="h-3.5 w-3.5" /> Edit
            </button>
          )}
          {/* The PO document reveals supplier + amounts — gated to those roles. */}
          {showSupplier && (
            <a href={batch.orderIdForPrint ? `/orders/${batch.orderIdForPrint}/po/${batch.anchorId}/view` : `/purchasing/po/${batch.anchorId}/view`}
              target="_blank" rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-md border border-[#ED1C24] px-3 py-1.5 text-xs font-semibold text-[#ED1C24] transition-colors hover:bg-[#ED1C24]/10">
              <Eye className="h-3.5 w-3.5" /> View PO
            </a>
          )}
          {showSupplier && (
            <a href={batch.orderIdForPrint ? `/orders/${batch.orderIdForPrint}/po/${batch.anchorId}/xlsx` : `/purchasing/po/${batch.anchorId}/xlsx`}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#ED1C24] px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#c2141a]">
              <Printer className="h-3.5 w-3.5" /> Print PO &amp; 2307
            </a>
          )}
          {/* The PO date — it decides the 2307's quarter and month. */}
          <PoDateControl prId={batch.anchorId} date={batch.poDate} />
          {/* When the buying has to happen — one date for the whole combined PO. */}
          <PurchaseDueControl
            prId={batch.anchorId}
            prIds={batch.memberIds}
            mixed={batch.purchaseDueMixed}
            dueAt={batch.purchaseDueAt}
            canSet={batch.canSetPurchaseDue}
            purchased={batch.purchased}
            todayYMD={todayInput()}
          />
          {/* …and, to its right, the photo of the check that paid for it. */}
          <VoucherCheckControl
            prId={batch.anchorId}
            docs={batch.checkDocs}
            status={batch.status}
            supplierGivesTerms={batch.supplierGivesTerms}
            canAttach={batch.canAttachCheck}
            canRead={batch.canReadCheck}
            canRemove={batch.canRemoveCheck}
            unlimitedReads={batch.unlimitedCheckReads}
            canApproveIssue={batch.canApproveCheckIssue}
            canView={showSupplier}
            netAmount={totals.net}
            // Settled in cash — a green badge instead of the amber nag.
            cashPaid={batch.cashPaid ?? null}
          />
          {/* Write the check for this PO on the check template (Approved / Budgeted). */}
          {showSupplier && showAmounts && (
            <WriteCheckButton prId={batch.anchorId} poNumber={batch.poNumber} supplier={batch.supplierCompany} net={totals.net} termsText={batch.remarks} />
          )}
          {/* Item not available → Replacement PO / revision (lib/po-replacement). */}
          {showSupplier && showAmounts && (
            <ReplacementPanel prId={batch.anchorId} status={batch.status} hasCheck={batch.checkDocs.length > 0}
              po={{ poNumber: batch.poNumber, supplier: batch.supplierCompany, lines: batch.lines, ewtPct: batch.ewtPct, ewtMode: batch.ewtMode, ewtAmount: batch.ewtAmount }} />
          )}
        </div>
      </div>
      {/* Down payments and the rest, paid to the supplier — kept on the anchor. */}
      {showAmounts && (supplierPaymentsEditable || (batch.supplierPayments?.length ?? 0) > 0) && (
        <SupplierPaymentsPanel prId={batch.anchorId} due={totals.net} payments={batch.supplierPayments ?? []} canEdit={supplierPaymentsEditable} canDelete={supplierPaymentsEditable && admin} />
      )}
      {err && <p className="mt-1 text-xs text-destructive">{err}</p>}
    </div>
  );
}

function CombineForm({
  title,
  submitLabel,
  initialLines,
  presetCompany = "",
  initialAttention,
  initialAddress,
  initialEwtPct,
  initialEwtMode,
  initialEwtAmount,
  initialRemarks,
  initialDate,
  sendBackFrom,
  suppliers,
  paymentTerms,
  poDefaultRemarks,
  catalogPrices,
  catalogSuppliers,
  catalogSkuKeys = {},
  scanProducts = [],
  onSubmit,
  onCancel,
  onDone,
}: {
  title: string;
  submitLabel: string;
  initialLines: POLine[];
  presetCompany?: string;
  initialAttention?: string;
  initialAddress?: string;
  initialEwtPct?: number;
  initialEwtMode?: EwtMode;
  initialEwtAmount?: number;
  initialRemarks?: string;
  /** Editing: the PO's saved date (YYYY-MM-DD). */
  initialDate?: string;
  /** Editing at Voucher ready: the amount the voucher was drawn for — see SendBackNotice. */
  sendBackFrom?: PoAmount | null;
  suppliers: Supplier[];
  paymentTerms: PaymentTerm[];
  poDefaultRemarks: string;
  catalogPrices: CatalogPrices;
  catalogSuppliers: CatalogSuppliers;
  catalogSkuKeys?: CatalogSkuKeys;
  scanProducts?: ScanProduct[];
  onSubmit: (input: { supplier: { company: string; attention: string; address: string }; date: string; lines: POLine[]; ewtPct: number; ewtMode: EwtMode; ewtAmount: number; remarks: string }) => Promise<void>;
  onCancel: () => void;
  onDone: () => void;
}) {
  const preset = presetCompany ? suppliers.find((s) => s.company.toLowerCase() === presetCompany.toLowerCase()) : undefined;
  const [company, setCompany] = useState(presetCompany);
  const [attention, setAttention] = useState(initialAttention ?? (preset ? [preset.contactPerson, preset.contactNumber].filter(Boolean).join(" - ") : ""));
  const [address, setAddress] = useState(initialAddress ?? preset?.address ?? "");
  const [supplierOpen, setSupplierOpen] = useState(false);
  // An edit starts from the PO's own date — starting from today quietly moved
  // the PO (and its 2307 quarter / month) to the day of any edit.
  const [date, setDate] = useState(initialDate || todayInput());
  // Pre-fill line prices from the catalogue for the chosen supplier.
  const seededLines = withCatalogPrices(initialLines.length ? initialLines : [{ description: "", qty: "", unit: "", unitPrice: "" }], presetCompany, catalogPrices, false, catalogSkuKeys);
  const [lines, setLines] = useState<POLine[]>(seededLines);
  // EWT default: an existing PO uses its stored % ; a fresh PO follows the preset
  // supplier's EWT-capable flag (falling back to "with EWT").
  const [withEwt, setWithEwt] = useState(initialEwtPct != null || initialEwtAmount != null ? (initialEwtPct ?? 0) > 0 || (initialEwtAmount ?? 0) > 0 : preset?.ewt ?? true);
  const [ewtPct, setEwtPct] = useState(String(initialEwtPct && initialEwtPct > 0 ? initialEwtPct : 1));
  const [ewtMethod, setEwtMethod] = useState<EwtMode>(initialEwtMode === "amount" ? "amount" : "percent");
  const [ewtAmount, setEwtAmount] = useState(String(initialEwtAmount && initialEwtAmount > 0 ? initialEwtAmount : ""));
  const [remarks, setRemarks] = useState(initialRemarks ?? poDefaultRemarks);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  // Suppliers that carry at least one of the requested products (from the catalogue).
  // One definition of "eligible", shared with the order panel — matched by
  // supplier ID first, by company name second. These two used to compute it
  // separately and drifted; only one of them warned about a dropped carrier.
  const carriers = carriersForLines(lines, catalogSuppliers, catalogSkuKeys);
  const filtered = carriers.length > 0;
  const eligible = eligibleSuppliers(carriers, suppliers);
  /**
   * Carriers the catalogue names that the supplier list doesn't hold — dropped
   * from `eligible` above without a word. See `unregisteredCarriers`: a product
   * whose real supplier is unregistered leaves one survivor, and one survivor is
   * what auto-picks below — which force-overwrites every line's unit price.
   */
  const droppedCarriers = unregisteredCarriers(carriers, suppliers);

  const matches = company.trim()
    ? eligible.filter((s) => s.company.toLowerCase().includes(company.trim().toLowerCase()) && s.company.toLowerCase() !== company.trim().toLowerCase())
    : eligible;
  const canFillPrices = company.trim() !== "" && lines.some((l) => !l.unitPrice && catalogPriceFor(l.description, company.trim().toLowerCase(), catalogPrices, { sku: l.sku, skuKeys: catalogSkuKeys }));

  function pickSupplier(s: Supplier) {
    setCompany(s.company);
    setAttention([s.contactPerson, s.contactNumber].filter(Boolean).join(" - "));
    if (s.address) setAddress(s.address);
    // Auto-set the EWT toggle from the supplier's EWT-capable flag.
    setWithEwt(s.ewt);
    if (s.ewt && !(Number(ewtPct) > 0)) setEwtPct("1");
    // Auto-fill the payment terms from the supplier's saved remark (suppliers.xlsx Remarks).
    if (s.remarks?.trim()) setRemarks(s.remarks.trim());
    setSupplierOpen(false);
    setLines((ls) => withCatalogPrices(ls, s.company, catalogPrices, true, catalogSkuKeys));
  }

  // When exactly one supplier carries the products, auto-populate it on open.
  const autoPicked = useRef(false);
  useEffect(() => {
    if (autoPicked.current) return;
    // Only when nothing was dropped getting to that one — otherwise the survivor
    // is a guess, and picking writes its prices over every line.
    if (!company && filtered && eligible.length === 1 && droppedCarriers.length === 0) {
      autoPicked.current = true;
      pickSupplier(eligible[0]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  function setLine(i: number, key: keyof POLine, value: string) {
    setLines((ls) => ls.map((l, idx) => (idx === i ? { ...l, [key]: value } : l)));
  }
  const [scanHighlight, setScanHighlight] = useState<number | null>(null);
  function flashLine(idx: number) {
    setScanHighlight(idx);
    setTimeout(() => setScanHighlight((h) => (h === idx ? null : h)), 2000);
  }
  function handleScan({ mode, product, qty }: { mode: string; product: ScanProduct; qty: number }) {
    if (mode === "add") {
      const price = catalogPriceFor(product.name, company.trim().toLowerCase(), catalogPrices);
      setLines((ls) => [...ls, { description: product.name, qty: String(qty), unit: product.unit, unitPrice: price ? String(price) : "" }]);
      return { ok: true, message: `Added ${qty} · ${product.name}` };
    }
    const idx = lines.findIndex((l) => l.description.trim().toLowerCase() === product.name.trim().toLowerCase());
    if (idx >= 0) { flashLine(idx); return { ok: true, message: `In line ${idx + 1}: ${product.name}` }; }
    return { ok: false, message: `${product.name} isn't on the PO yet.` };
  }

  const effectiveEwt = withEwt && ewtMethod === "percent" ? Number(ewtPct) || 0 : 0;
  const effectiveEwtAmount = withEwt && ewtMethod === "amount" ? Number(ewtAmount) || 0 : 0;
  const totals = poTotals({ lines, ewtPct: effectiveEwt, ewtMode: ewtMethod, ewtAmount: effectiveEwtAmount });

  async function submit() {
    if (company.trim() === "") { setErr("Enter the supplier."); return; }
    setBusy(true); setErr(null);
    try {
      await onSubmit({ supplier: { company, attention, address }, date, lines, ewtPct: effectiveEwt, ewtMode: ewtMethod, ewtAmount: effectiveEwtAmount, remarks });
      onDone();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed");
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3">
      <div className="text-sm font-medium">{title}</div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <div className="space-y-1">
          <span className="text-xs text-muted-foreground">Supplier</span>
          <div className="relative">
            <Input className="h-8" value={company} placeholder={filtered ? "Suppliers that carry these items…" : suppliers.length ? "Search or type supplier…" : "Type supplier…"}
              onChange={(e) => { setCompany(e.target.value); setSupplierOpen(true); }}
              onFocus={() => setSupplierOpen(true)}
              onBlur={() => setTimeout(() => setSupplierOpen(false), 150)} />
            {supplierOpen && matches.length > 0 && (
              <ul className="absolute z-20 mt-1 max-h-56 w-full overflow-auto rounded-md border bg-background shadow-md">
                {matches.slice(0, 8).map((s) => (
                  <li key={s.id}>
                    <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => pickSupplier(s)}
                      className="block w-full px-2 py-1.5 text-left text-sm hover:bg-accent">
                      <div className="font-medium">{s.company}</div>
                      {(s.contactPerson || s.contactNumber) && <div className="truncate text-xs text-muted-foreground">{[s.contactPerson, s.contactNumber].filter(Boolean).join(" · ")}</div>}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
          {filtered && (
            <p className="text-[11px] text-muted-foreground">
              Showing {eligible.length} supplier{eligible.length === 1 ? "" : "s"} that carry these products. Type to use another.
            </p>
          )}
          {/* The count above is of survivors only. Name the carriers it left out. */}
          {filtered && droppedCarriers.length > 0 && (
            <p className="text-[11px] text-amber-700">
              {droppedCarriers.length === 1
                ? `${droppedCarriers[0]} also carries these products but isn't in the supplier list, so it isn't offered above — add it under Admin › Suppliers, or type it here.`
                : `These products are also carried by ${droppedCarriers.join(", ")}, which aren't in the supplier list — add them under Admin › Suppliers, or type one here.`}
            </p>
          )}
        </div>
        <label className="space-y-1"><span className="text-xs text-muted-foreground">Attention</span>
          <Input className="h-8" value={attention} onChange={(e) => setAttention(e.target.value)} /></label>
        <label className="space-y-1 sm:col-span-2"><span className="text-xs text-muted-foreground">Address</span>
          <Input className="h-8" value={address} onChange={(e) => setAddress(e.target.value)} /></label>
        <label className="space-y-1"><span className="text-xs text-muted-foreground">Date</span>
          <Input className="h-8" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[560px] border-collapse text-sm">
          <thead>
            <tr className="border-b text-left text-xs text-muted-foreground">
              <th className="py-1 pr-2 font-medium">Description</th>
              <th className="w-16 py-1 px-1 font-medium">Qty</th>
              <th className="w-16 py-1 px-1 font-medium">Unit</th>
              <th className="w-24 py-1 px-1 font-medium">Unit price</th>
              <th className="w-28 py-1 px-1 text-right font-medium">Amount</th>
              <th className="w-8" />
            </tr>
          </thead>
          <tbody>
            {lines.map((l, i) => (
              <tr key={i} className={`border-b last:border-0 transition-colors ${scanHighlight === i ? "bg-amber-200/60" : ""}`}>
                <td className="py-1 pr-2"><Input className="h-8" value={l.description} onChange={(e) => setLine(i, "description", e.target.value)} /></td>
                <td className="py-1 px-1"><Input className="h-8 text-right" value={l.qty} onChange={(e) => setLine(i, "qty", e.target.value)} /></td>
                <td className="py-1 px-1"><Input className="h-8" value={l.unit} onChange={(e) => setLine(i, "unit", e.target.value)} /></td>
                <td className="py-1 px-1"><Input className="h-8 text-right" value={l.unitPrice} onChange={(e) => setLine(i, "unitPrice", e.target.value)} /></td>
                <td className="py-1 px-1 text-right tabular-nums">{formatCurrency(poLineAmount(l), "PHP")}</td>
                <td className="py-1 text-center">
                  <button type="button" onClick={() => setLines((ls) => (ls.length > 1 ? ls.filter((_, idx) => idx !== i) : ls))} className="text-muted-foreground hover:text-destructive" aria-label="Remove line">×</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => setLines((ls) => [...ls, { description: "", qty: "", unit: "", unitPrice: "" }])}>+ Add line</Button>
        {canFillPrices && (
          <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => setLines((ls) => withCatalogPrices(ls, company, catalogPrices, false, catalogSkuKeys))}>
            Fill prices from {company}
          </Button>
        )}
        {scanProducts.length > 0 && <ProductScanBox products={scanProducts} modes={ADD_JUMP_MODES("add line")} onScan={handleScan} />}
      </div>

      <div className="ml-auto max-w-xs space-y-1 text-sm">
        <div className="flex items-center justify-between gap-2">
          <span className="text-muted-foreground">EWT</span>
          {withEwt ? (
            <select className="h-7 rounded-md border bg-background px-2 text-xs" value={ewtMethod}
              onChange={(e) => setEwtMethod(e.target.value as EwtMode)}>
              <option value="percent">By percent</option>
              <option value="amount">By amount</option>
            </select>
          ) : (
            <span className="text-xs text-muted-foreground">Not EWT-registered</span>
          )}
        </div>
        <div className="flex justify-between"><span className="text-muted-foreground">Total amount</span><span className="tabular-nums">{formatCurrency(totals.total, "PHP")}</span></div>
        {withEwt && (
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1 text-muted-foreground">Less EWT
              {ewtMethod === "percent" ? (
                <><Input className="h-6 w-14 text-right" value={ewtPct} onChange={(e) => setEwtPct(e.target.value)} />%</>
              ) : (
                <>&#8369;<Input className="h-6 w-20 text-right" value={ewtAmount} onChange={(e) => setEwtAmount(e.target.value)} /></>
              )}
            </span>
            <span className="tabular-nums">{formatCurrency(totals.ewt, "PHP")}</span>
          </div>
        )}
        <div className="flex justify-between border-t pt-1 font-semibold"><span>Net amount</span><span className="tabular-nums">{formatCurrency(totals.net, "PHP")}</span></div>
      </div>

      <div className="space-y-1">
        <span className="text-xs text-muted-foreground">Payment terms</span>
        {paymentTerms.length > 0 && (
          <select className="h-8 w-full rounded-md border bg-background px-2 text-sm" value="" onChange={(e) => { if (e.target.value) setRemarks(e.target.value); }}>
            <option value="">— pick a saved payment term —</option>
            {paymentTerms.map((t) => <option key={t.id} value={t.text}>{t.text}</option>)}
          </select>
        )}
        <Input className="h-8" value={remarks} onChange={(e) => setRemarks(e.target.value)} placeholder="Payment terms / remarks" />
      </div>

      <SendBackNotice saved={sendBackFrom} now={totals} />
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" className="h-8" disabled={busy} onClick={submit}>{busy ? "Saving…" : submitLabel}</Button>
        <Button size="sm" variant="outline" className="h-8" disabled={busy} onClick={onCancel}>Cancel</Button>
        {err && <span className="text-xs text-destructive">{err}</span>}
      </div>
    </div>
  );
}
