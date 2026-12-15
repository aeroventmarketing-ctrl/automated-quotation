"use client";

import { actionError } from "@/lib/action-result";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Eye } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ApproverHighlight } from "@/components/approver-highlight";
import { mrfSeedRows, type MrfSuggestion } from "@/lib/mrf-suggest";
import { raiseMaterialRequest, processMaterialRequest, cancelMaterialRequest, advancePurchaseRequest, confirmMaterialReceipt, followUpMaterialRequest, informMaterialAvailable, releaseMaterialToRequestor, setMrfReleasedQuantities, resetMaterialReceipt } from "../actions";
import type { MRFItem } from "@/lib/order-workflow";
import type { StockOpt } from "./stock-match-panel";
import { MrfTriagePanel } from "./mrf-triage-panel";
import { StockMatchPanel } from "./stock-match-panel";
import { MrfStockCheck } from "./mrf-stock-check";
import { ProductScanBox, ADD_JUMP_MODES } from "@/components/product-scan-box";
import { ProductPicker } from "@/components/product-picker";
import type { ScanProduct } from "@/lib/product-scan";
import { buildSkuIndex, skuFor } from "@/lib/item-sku";
import { ItemSku } from "@/components/item-sku";
import { stockRowsForLine } from "@/lib/stock-line-match";
import { pickIssueRow } from "@/lib/stock-location";

interface ReqRow {
  id: string;
  formNo: string;
  orderId: string;
  /** Requesting production department key (fans/duct/accessories/motor) — routes stock issuing by location. */
  dept?: string;
  deptLabel: string;
  items: MRFItem[];
  note?: string | null;
  status: "requested" | "issued" | "purchasing" | "partial" | "completed" | "cancelled";
  poStatus?: string | null;
  poStatusLabel?: string | null;
  poStatusVariant?: "secondary" | "warning" | "success" | "destructive" | null;
  hasPo?: boolean;
  poApproved?: boolean;
  linkedPrId?: string | null;
  canApproveMaterials?: boolean;
  // Who must act next on the linked purchase request ("Role (Name)") — for the
  // flashing "awaiting" badge that mirrors the Phase 4 purchasing chain.
  awaitingLabel?: string | null;
  raisedByName: string;
  date: string;
  handledByName?: string;
  handledWhen?: string;
  canHandle: boolean;
  canCancel: boolean;
  // Fulfillment handshake.
  receivedByName?: string | null;
  isDeptHead?: boolean;
  canInform?: boolean;
  canRelease?: boolean;
  releasedByName?: string | null;
  confirmedByName?: string | null;
  confirmedWhen?: string | null;
  informedByName?: string | null;
  informedWhen?: string | null;
  followUpCount?: number;
  lastFollowUpWhen?: string | null;
}

const STATUS: Record<ReqRow["status"], { label: string; variant: "secondary" | "success" | "warning" | "destructive" }> = {
  requested: { label: "Requested", variant: "secondary" },
  issued: { label: "Issued from stock", variant: "success" },
  purchasing: { label: "For purchasing", variant: "warning" },
  partial: { label: "Partly issued · purchasing", variant: "warning" },
  completed: { label: "Completed", variant: "success" },
  cancelled: { label: "Cancelled", variant: "destructive" },
};

const emptyRow = (): MRFItem => ({ description: "", qty: "", unit: "", remark: "" });

/** Standard units offered in the MRF unit dropdown. */
const UNIT_OPTIONS = ["pc", "pcs", "length", "set"];
/** Units are lower-case only: match a standard option, else lower-case the value. */
const normalizeUnit = (u: string | undefined): string => {
  const t = (u ?? "").trim();
  return UNIT_OPTIONS.find((o) => o.toLowerCase() === t.toLowerCase()) ?? t.toLowerCase();
};

/**
 * The stock item an MRF line issues from — by the SKU printed beside the line
 * and nothing else (`stockRowsForLine`). The owner: *"Match by SKU only, do not
 * use anything else."* A bracket-blind name used to make NIHONBOND #16 (1.2mm)
 * and (1.3mm) one item. The department's location policy picks the row.
 */
function matchMrfStock(code: string | null, stockItems: StockOpt[], dept?: string): StockOpt | undefined {
  return pickIssueRow(stockRowsForLine(code, stockItems), dept);
}

export function MaterialRequests({
  orderId,
  requesterName,
  raisableDepts,
  requests,
  stockItems,
  products = [],
  suggestions = [],
  suggestionDept = "",
  showMrfDoc = true,
  admin = false,
  canCheckStock = false,
}: {
  orderId: string;
  requesterName: string;
  raisableDepts: { key: string; label: string }[];
  requests: ReqRow[];
  stockItems: StockOpt[];
  products?: ScanProduct[];
  /**
   * Rows prefilled from the order's own bought-in lines, so an Office request
   * doesn't retype what the order already says. Resolved against the product
   * catalogue server-side; an unresolved one keeps the order's wording and is
   * flagged, because the description field is selection-only.
   */
  suggestions?: MrfSuggestion[];
  /** The department those suggestions belong to (Office). */
  suggestionDept?: string;
  /** Whether to show the MRF View / Print document links. */
  showMrfDoc?: boolean;
  /** Admin — may correct the recorded released quantities. */
  admin?: boolean;
  /** Warehouse / Purchaser / Payment Approver / admin — may check stock availability. */
  canCheckStock?: boolean;
}) {
  const router = useRouter();
  const [issuingId, setIssuingId] = useState<string | null>(null);
  const [releasingId, setReleasingId] = useState<string | null>(null);
  const [correctingId, setCorrectingId] = useState<string | null>(null);
  const [correctQty, setCorrectQty] = useState<Record<string, string>>({});
  const [dept, setDept] = useState(raisableDepts[0]?.key ?? "");
  // Rows the order can prefill, as MRFItems. Padded to three so the form still
  // has room to add to the list.
  const seededRows = useMemo<MRFItem[]>(() => {
    // Description / qty / unit come from the order; the remark starts blank on
    // purpose — see `mrfSeedRows`.
    const seed: MRFItem[] = mrfSeedRows(suggestions);
    while (seed.length < 3) seed.push(emptyRow());
    return seed;
  }, [suggestions]);
  const canSeed = suggestions.length > 0 && dept === suggestionDept;
  const [rows, setRows] = useState<MRFItem[]>(
    suggestions.length > 0 && (raisableDepts[0]?.key ?? "") === suggestionDept
      ? seededRows
      : [emptyRow(), emptyRow(), emptyRow()],
  );
  const [note, setNote] = useState("");
  // Switching to the department the order can prefill seeds the rows — but only
  // while the form is untouched, so it can never overwrite something typed.
  useEffect(() => {
    if (!canSeed) return;
    setRows((rs) => (rs.every((r) => r.description.trim() === "" && r.qty.trim() === "") ? seededRows : rs));
  }, [canSeed, seededRows]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const productByName = useMemo(() => new Map(products.map((p) => [p.name.trim().toLowerCase(), p])), [products]);
  /** Name → item code, for the SKU beside each MRF line. Built from what this panel already holds. */
  const skuIndex = useMemo(() => buildSkuIndex({ stock: stockItems, products }), [stockItems, products]);

  function setCell(i: number, key: keyof MRFItem, value: string) {
    setRows((rs) =>
      rs.map((r, idx) => {
        if (idx !== i) return r;
        // Picking/typing a catalogued product auto-fills its unit when blank.
        if (key === "description") {
          const match = productByName.get(value.trim().toLowerCase());
          return { ...r, description: value, unit: normalizeUnit(r.unit || match?.unit || "") };
        }
        return { ...r, [key]: value };
      }),
    );
  }

  async function run(fn: () => Promise<void>, after?: () => void) {
    setBusy(true);
    setErr(null);
    try {
      await fn();
      after?.();
      router.refresh();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  // One-click fulfilment: match each line to a stock item by its SKU and issue the
  // requested quantity from stock. The server caps each line at what's actually
  // available (deducting stock, reflected in availability) and routes any
  // shortfall / out-of-stock / unmatched line to purchasing.
  async function autoIssue(r: ReqRow) {
    const dispositions = r.items.map((it) => {
      const m = matchMrfStock(skuFor(it.description, skuIndex), stockItems, r.dept);
      return m
        ? { action: "issue" as const, stockItemId: m.id, qty: Number(it.qty) || 0 }
        : { action: "purchase" as const };
    });
    await processMaterialRequest(orderId, r.id, dispositions);
  }

  const hasItems = rows.some((r) => r.description.trim() !== "");
  // Every filled row must be a product that exists in the system — free-typed
  // items that don't match a catalogue product block submission (only enforced
  // when a product catalogue exists).
  const unknownItems = products.length > 0
    ? rows.filter((r) => r.description.trim() !== "" && !productByName.has(r.description.trim().toLowerCase())).map((r) => r.description.trim())
    : [];
  const allItemsKnown = unknownItems.length === 0;
  // Every filled row must also have a quantity (> 0) and a unit.
  const allRowsComplete = rows.every((r) => r.description.trim() === "" || (Number(r.qty) > 0 && normalizeUnit(r.unit).trim() !== ""));
  const [highlight, setHighlight] = useState<number | null>(null);
  function flash(idx: number) {
    setHighlight(idx);
    setTimeout(() => setHighlight((h) => (h === idx ? null : h)), 2000);
  }
  function handleScan({ mode, product, qty }: { mode: string; product: ScanProduct; qty: number }) {
    if (mode === "add") {
      setRows((rs) => [...rs, { description: product.name, qty: String(qty), unit: normalizeUnit(product.unit), remark: "" }]);
      return { ok: true, message: `Added ${qty} · ${product.name}` };
    }
    const idx = rows.findIndex((r) => r.description.trim().toLowerCase() === product.name.trim().toLowerCase());
    if (idx >= 0) { flash(idx); return { ok: true, message: `In row ${idx + 1}: ${product.name}` }; }
    return { ok: false, message: `${product.name} isn't in the list yet.` };
  }

  return (
    <div className="space-y-4">
      {raisableDepts.length > 0 && (
        <div className="space-y-3 rounded-md border p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-sm font-medium">Material Request Form</div>
            <div className="text-xs text-muted-foreground">Requested by <b>{requesterName}</b> · {new Date().toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" })}</div>
          </div>

          {raisableDepts.length > 1 ? (
            <select value={dept} onChange={(e) => setDept(e.target.value)} className="h-9 rounded-md border bg-background px-2 text-sm">
              {raisableDepts.map((d) => <option key={d.key} value={d.key}>{d.label}</option>)}
            </select>
          ) : (
            <div className="text-sm text-muted-foreground">{raisableDepts[0].label}</div>
          )}

          {canSeed && (
            <p className="text-xs text-muted-foreground">
              Prefilled from this order&rsquo;s items — check the quantities and units, then submit.
              {suggestions.some((sg) => !sg.matched) && (
                <>
                  {" "}
                  <span className="text-destructive">
                    {suggestions.filter((sg) => !sg.matched).length} line
                    {suggestions.filter((sg) => !sg.matched).length === 1 ? "" : "s"} matched more than one product (or
                    none) — pick the exact item for those.
                  </span>
                </>
              )}
            </p>
          )}

          {products.length > 0 && <ProductScanBox products={products} modes={ADD_JUMP_MODES("add item")} onScan={handleScan} className="rounded-md border bg-muted/20 p-2" />}

          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] border-collapse text-sm">
              <thead>
                <tr className="border-b text-left text-xs text-muted-foreground">
                  <th className="py-1 pr-2 font-medium">Articles / Description</th>
                  <th className="w-16 py-1 px-1 font-medium">Qty</th>
                  <th className="w-20 py-1 px-1 font-medium">Unit</th>
                  <th className="w-32 py-1 pl-1 font-medium">Remark</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => (
                  <tr key={i} className={`border-b last:border-0 transition-colors ${highlight === i ? "bg-amber-200/60" : ""}`}>
                    <td className="py-1 pr-2"><ProductPicker value={r.description} onPick={(p) => setCell(i, "description", p?.name ?? "")} products={products} /></td>
                    <td className="py-1 px-1"><input value={r.qty} onChange={(e) => setCell(i, "qty", e.target.value)} className="w-full rounded border bg-background px-1 py-1 text-right" /></td>
                    <td className="py-1 px-1">
                      <select value={normalizeUnit(r.unit)} onChange={(e) => setCell(i, "unit", e.target.value)} className="w-full rounded border bg-background px-1 py-1">
                        <option value="">—</option>
                        {/* Keep any non-standard unit (already lower-cased) so it isn't lost. */}
                        {[...UNIT_OPTIONS, ...(normalizeUnit(r.unit) && !UNIT_OPTIONS.includes(normalizeUnit(r.unit)) ? [normalizeUnit(r.unit)] : [])].map((u) => (
                          <option key={u} value={u}>{u}</option>
                        ))}
                      </select>
                    </td>
                    <td className="py-1 pl-1"><input value={r.remark ?? ""} onChange={(e) => setCell(i, "remark", e.target.value)} className="w-full rounded border bg-background px-1 py-1" /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => setRows((rs) => [...rs, emptyRow()])}>+ Add row</Button>
            {canSeed && (
              <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => setRows(seededRows)}>
                Fill from order
              </Button>
            )}
            <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Note (optional)" className="h-8 flex-1 min-w-[10rem] rounded-md border bg-background px-2 text-sm" />
          </div>
          {unknownItems.length > 0 && (
            <p className="text-xs text-destructive">Pick each item from the product list — these aren&apos;t in the system: {unknownItems.join(", ")}.</p>
          )}
          {hasItems && !allRowsComplete && (
            <p className="text-xs text-destructive">Every item needs a quantity and a unit.</p>
          )}
          <Button size="sm" disabled={busy || !dept || !hasItems || !allItemsKnown || !allRowsComplete}
            onClick={() => run(() => raiseMaterialRequest(orderId, dept, rows, note), () => { setRows([emptyRow(), emptyRow(), emptyRow()]); setNote(""); })}>
            {busy ? "Saving…" : "Submit request"}
          </Button>
        </div>
      )}

      {requests.length === 0 ? (
        <p className="text-sm text-muted-foreground">No material requests yet.</p>
      ) : (
        <div className="space-y-2">
          {requests.map((r) => (
            // An anchor per MRF, so the Purchase Plan's "MRF no." lands on THIS
            // card (/orders/{id}#mrf-{mrfId}) — scrolled clear of the top bar and
            // ringed while it is the page's target. Display only: no workflow,
            // gating or buttons change (frozen Phase 3).
            <div key={r.id} id={`mrf-${r.id}`} className="scroll-mt-24 rounded-md border p-3 target:border-primary target:bg-primary/5 target:ring-2 target:ring-primary/40">
              <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-medium">
                  MRF #{r.formNo} · {r.deptLabel}
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  {/* Awaiting the Plant Manager's approval — the amber "For
                      purchasing" only appears once they approve (step 16). */}
                  {/* Badge mirrors the purchasing chain so the order and Purchasing
                      stay in sync: pending → Plant Manager approval, then the live
                      purchase-chain status (approved → PO → voucher → … → completed). */}
                  {r.poStatus === "PENDING_APPROVAL" ? (
                    <Badge variant="secondary">Awaiting Plant Manager approval</Badge>
                  ) : r.poStatus === "REJECTED" ? (
                    <Badge variant="destructive">Materials request rejected</Badge>
                  ) : r.poStatus && r.poStatusLabel ? (
                    <Badge variant={r.poStatusVariant ?? "warning"}>
                      {r.poStatus === "APPROVED" && !r.poApproved
                        ? "Plant Manager approved — awaiting purchase approval"
                        : r.poStatus === "APPROVED" && !r.hasPo
                        ? "Approved — awaiting Purchase Order"
                        : r.poStatusLabel}
                    </Badge>
                  ) : (
                    <Badge variant={STATUS[r.status].variant}>{STATUS[r.status].label}</Badge>
                  )}
                  {showMrfDoc && (
                    <>
                      <Link href={`/orders/${r.orderId}/mrf/${r.id}`} target="_blank" className="inline-flex items-center gap-1 text-xs text-primary hover:underline">
                        <Eye className="h-3.5 w-3.5" /> View
                      </Link>
                      <Link href={`/orders/${r.orderId}/mrf/${r.id}`} target="_blank" className="text-xs text-primary hover:underline">Print</Link>
                    </>
                  )}
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[420px] border-collapse text-sm">
                  <thead>
                    <tr className="border-b text-left text-xs text-muted-foreground">
                      <th className="py-1 pr-2 font-medium">Articles / Description</th>
                      <th className="py-1 px-2 font-medium">Qty</th>
                      <th className="py-1 px-2 font-medium">Unit</th>
                      <th className="py-1 pl-2 font-medium">Remark</th>
                    </tr>
                  </thead>
                  <tbody>
                    {r.items.map((it, i) => (
                      <tr key={i} className="border-b last:border-0">
                        <td className="py-1 pr-2">
                          {it.description}
                          {/* The item's own code, for finding it on a shelf. */}
                          <ItemSku code={skuFor(it.description, skuIndex)} />
                          {it.disposition && (() => {
                            const req = Number(it.qty || 0);
                            const emerald = "bg-emerald-600/15 text-emerald-700";
                            const amber = "bg-amber-500/15 text-amber-700";
                            let cls: string;
                            let text: string;
                            if (it.disposition === "purchase") {
                              // Not released yet → "To purchase"; once released show how much.
                              if (it.issuedQty == null) { cls = amber; text = "To purchase"; }
                              else {
                                const rel = Number(it.issuedQty);
                                const short = rel < req;
                                cls = short ? amber : emerald;
                                text = short ? `Released ${it.issuedQty} of ${it.qty}` : `Released ${it.issuedQty}`;
                              }
                            } else {
                              // Older MRFs stored no issued qty — treat absent as fully issued.
                              const issued = it.issuedQty ?? it.qty;
                              const short = Number(issued || 0) < req;
                              cls = short ? amber : it.disposition === "reserve" ? "bg-indigo-600/15 text-indigo-700" : emerald;
                              text = `${it.disposition === "issue" ? "Issued" : "Reserved"} ${issued || 0}${short ? ` of ${it.qty}` : ""}`;
                            }
                            return <span className={`ml-2 rounded px-1.5 py-0.5 text-[10px] ${cls}`}>{text}</span>;
                          })()}
                        </td>
                        <td className="py-1 px-2 text-right tabular-nums">{it.qty}</td>
                        <td className="py-1 px-2">{it.unit}</td>
                        <td className="py-1 pl-2 text-muted-foreground">{it.remark}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {r.note && <p className="mt-1 text-xs text-muted-foreground">Note: {r.note}</p>}
              <p className="mt-1 text-xs text-muted-foreground">
                Requested by {r.raisedByName} · {r.date}
                {r.handledByName ? ` · handled by ${r.handledByName}${r.handledWhen ? ` · ${r.handledWhen}` : ""}` : ""}
              </p>
              {/* Availability checker — Warehouse / Purchaser / Payment Approver /
                  admin look up on-hand stock; the Warehouse/admin can also issue
                  each pending line from stock right here. */}
              {canCheckStock && (
                <MrfStockCheck
                  orderId={orderId}
                  requestId={r.id}
                  dept={r.dept}
                  lines={r.items.map((it, i) => ({ index: i, description: it.description, qty: it.qty, unit: it.unit, disposition: it.disposition }))}
                  stockItems={stockItems}
                  canIssue={r.canHandle && r.status !== "cancelled" && r.status !== "completed"}
                  // Greyed out once there is nothing left to check (the owner, display only):
                  // the materials request was rejected, or the requestor received & confirmed it.
                  disabledReason={r.poStatus === "REJECTED" ? "The materials request was rejected" : r.confirmedByName ? "Already received & confirmed by the requestor" : null}
                />
              )}
              {/* Fulfillment handshake: the Warehouse informs availability; the
                  requesting department confirms receipt of released materials;
                  the department can follow up while the MRF is outstanding. */}
              {r.status !== "cancelled" && (r.isDeptHead || r.canInform || r.canRelease || r.informedByName || r.releasedByName || r.confirmedByName) && (
                <div className="mt-2 flex flex-wrap items-center gap-2 border-t pt-2">
                  {r.informedByName && <Badge variant="secondary">Available — informed by {r.informedByName}</Badge>}
                  {r.releasedByName && <Badge variant="secondary">Released by {r.releasedByName}</Badge>}
                  {/* Warehouse / Purchaser / Payment Approver / admin release the
                      purchased (now in-stock) materials to the requesting department,
                      deducting the released quantity from inventory. */}
                  {r.canRelease && r.items.some((it) => it.disposition === "purchase" && Number(it.issuedQty ?? 0) < Number(it.qty || 0)) && releasingId !== r.id && (
                    <Button size="sm" className="h-7 text-xs" disabled={busy || r.poStatus === "REJECTED"} title={r.poStatus === "REJECTED" ? "The materials request was rejected" : undefined} onClick={() => setReleasingId(r.id)}>{r.releasedByName ? "Release remaining" : "Release to requestor"}</Button>
                  )}
                  {r.confirmedByName ? (
                    <>
                      <Badge variant="success">Received &amp; confirmed by {r.confirmedByName}{r.confirmedWhen ? ` · ${r.confirmedWhen}` : ""}</Badge>
                      {admin && (
                        <button type="button" disabled={busy}
                          className="text-xs font-medium text-muted-foreground hover:text-destructive"
                          onClick={() => { if (window.confirm(`Reset the receipt confirmation on MRF #${r.formNo}? The requesting department will need to confirm receipt itself.`)) run(() => resetMaterialReceipt(orderId, r.id)); }}>
                          Reset receipt (admin)
                        </button>
                      )}
                    </>
                  ) : (r.status === "issued" || r.status === "partial") && r.isDeptHead ? (
                    <Button size="sm" className="h-7 text-xs" disabled={busy} onClick={() => run(() => confirmMaterialReceipt(orderId, r.id))}>{r.deptLabel} Request Received</Button>
                  ) : null}
                  {r.canInform && !r.informedByName && !r.releasedByName && (r.status === "issued" || r.status === "partial") && (
                    <Button size="sm" variant="outline" className="h-7 text-xs" disabled={busy} onClick={() => run(() => informMaterialAvailable(orderId, r.id))}>Inform requestor — available</Button>
                  )}
                  {r.isDeptHead && !r.confirmedByName && (
                    <button type="button" disabled={busy || r.poStatus === "REJECTED"} title={r.poStatus === "REJECTED" ? "The materials request was rejected" : undefined}
                      className="text-xs font-medium text-primary hover:underline disabled:cursor-not-allowed disabled:text-muted-foreground disabled:no-underline disabled:opacity-60"
                      onClick={() => run(() => followUpMaterialRequest(orderId, r.id))}>Follow up</button>
                  )}
                  {r.followUpCount ? <span className="text-xs text-muted-foreground">Followed up {r.followUpCount}×{r.lastFollowUpWhen ? ` · ${r.lastFollowUpWhen}` : ""}</span> : null}
                </div>
              )}
              {/* Release picker: match each purchased line to the stock item to
                  deduct as it's handed to the requesting department. */}
              {r.canRelease && releasingId === r.id && (() => {
                // Only lines with an unreleased balance; default to the remaining qty.
                // Each releasable line with its position on the MRF, so the release
                // counts per line (one MRF can carry the same item twice).
                const releasableIdx = r.items.flatMap((it, i) => (it.disposition === "purchase" && Number(it.issuedQty ?? 0) < Number(it.qty || 0) ? [i] : []));
                const releasable = releasableIdx.map((i) => r.items[i]);
                return (
                  <StockMatchPanel
                    lines={releasable.map((it) => {
                      const remaining = Number(it.qty || 0) - Number(it.issuedQty ?? 0);
                      return { label: `${[String(remaining), it.unit].filter(Boolean).join(" ")} · ${it.description}`, qtyDefault: String(remaining) };
                    })}
                    stockItems={stockItems}
                    dept={r.dept}
                    selectable
                    submitLabel="Release & deduct from stock"
                    onCancel={() => setReleasingId(null)}
                    onSubmit={async (matches) => {
                      const released = matches
                        .map((m) => ({ description: releasable[m.lineIndex]?.description ?? "", qty: m.qty, itemIndex: releasableIdx[m.lineIndex] }))
                        .filter((x) => x.description);
                      // A refusal (e.g. bought stock not usable yet) comes back as a
                      // sentence; thrown here, the panel shows it under the button.
                      const refusal = actionError(await releaseMaterialToRequestor(orderId, r.id, matches, released));
                      if (refusal) throw new Error(refusal);
                      setReleasingId(null);
                      router.refresh();
                    }}
                  />
                );
              })()}
              {/* Admin correction of the recorded released quantities (fixes the
                  card/status without double-counting; does not change inventory). */}
              {admin && r.items.some((it) => it.disposition === "purchase") && (
                correctingId === r.id ? (
                  <div className="mt-2 space-y-2 rounded-md border bg-muted/30 p-3">
                    <div className="text-xs font-medium">Correct released quantities (admin)</div>
                    <p className="text-[11px] text-muted-foreground">Set the exact quantity released for each purchased item. This fixes the record &amp; status only — it does not change inventory (adjust stock in Inventory if needed).</p>
                    {r.items.filter((it) => it.disposition === "purchase").map((it, k) => {
                      const key = `${r.id}:${it.description}`;
                      return (
                        <div key={k} className="flex flex-wrap items-center gap-2 text-sm">
                          <span className="min-w-[10rem] flex-1">{it.description} <span className="text-muted-foreground">(of {it.qty} {it.unit})</span></span>
                          <input type="number" min={0} step="any" placeholder="Released"
                            className="h-8 w-24 rounded-md border bg-background px-2 text-right text-sm"
                            value={correctQty[key] ?? it.issuedQty ?? ""}
                            onChange={(e) => setCorrectQty((q) => ({ ...q, [key]: e.target.value }))} />
                        </div>
                      );
                    })}
                    <div className="flex items-center gap-2">
                      <Button size="sm" className="h-7 text-xs" disabled={busy}
                        onClick={() => run(
                          () => setMrfReleasedQuantities(orderId, r.id, r.items.filter((it) => it.disposition === "purchase").map((it) => ({ description: it.description, qty: Number(correctQty[`${r.id}:${it.description}`] ?? it.issuedQty ?? 0) || 0 }))),
                          () => setCorrectingId(null),
                        )}>
                        Save corrections
                      </Button>
                      <Button size="sm" variant="outline" className="h-7 text-xs" disabled={busy} onClick={() => setCorrectingId(null)}>Cancel</Button>
                    </div>
                  </div>
                ) : (
                  <button type="button" className="mt-2 text-xs font-medium text-muted-foreground hover:text-primary" onClick={() => setCorrectingId(r.id)}>Correct released qty (admin)</button>
                )
              )}
              {/* Flashing "awaiting approval" badge naming the designation + person
                  who must act next on the linked purchase request — same behaviour
                  as the Phase 4 purchasing chain, shown to every role. */}
              {r.awaitingLabel && (
                <div className="mt-2"><ApproverHighlight role={r.awaitingLabel} /></div>
              )}
              {/* Plant Manager approval (step 16): once the warehouse escalates a
                  request for purchasing, the Plant Manager approves it here before
                  it becomes "For purchasing" and the Purchaser prepares the PO. */}
              {r.canApproveMaterials && r.linkedPrId && (
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <Button size="sm" className="h-7 text-xs" disabled={busy}
                    onClick={() => run(() => advancePurchaseRequest(r.linkedPrId!, "approve"))}>
                    Approve Material Request
                  </Button>
                  <button type="button" disabled={busy}
                    className="text-xs font-medium text-muted-foreground hover:text-destructive"
                    onClick={() => { if (window.confirm(`Reject materials request MRF #${r.formNo}?`)) run(() => advancePurchaseRequest(r.linkedPrId!, "reject")); }}>
                    Reject
                  </button>
                </div>
              )}
              {r.status === "requested" && (r.canHandle || r.canCancel) && issuingId !== r.id && (
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  {/* Warehouse checks availability first, then either issues from
                      stock (available) or sends the shortfall to purchasing. */}
                  {r.canHandle && (
                    <Button size="sm" className="h-7 text-xs" disabled={busy}
                      onClick={() => { if (window.confirm(`Issue every available item on MRF #${r.formNo} from stock, and send whatever isn't in stock to purchasing?`)) run(() => autoIssue(r)); }}>
                      Issue available from stock
                    </Button>
                  )}
                  {r.canHandle && (
                    <Button size="sm" variant="outline" className="h-7 text-xs" disabled={busy} onClick={() => setIssuingId(r.id)}>Check availability &amp; process</Button>
                  )}
                  {r.canCancel && (
                    <button type="button" disabled={busy}
                      className="text-xs font-medium text-muted-foreground hover:text-destructive"
                      onClick={() => { if (window.confirm(`Cancel material request MRF #${r.formNo}?`)) run(() => cancelMaterialRequest(orderId, r.id)); }}>
                      Cancel request
                    </button>
                  )}
                </div>
              )}
              {/* Admin-only cancel for a request the warehouse has already handled
                  (partial / purchasing / issued) — closes a stuck MRF. */}
              {admin && r.status !== "requested" && r.status !== "cancelled" && r.status !== "completed" && (
                <div className="mt-2">
                  <button type="button" disabled={busy}
                    className="text-xs font-medium text-muted-foreground hover:text-destructive"
                    onClick={() => { if (window.confirm(`Cancel MRF #${r.formNo}? This closes the request. Issued stock is NOT returned; any held reservations are released. Cancel a linked purchase order separately in Purchasing.`)) run(() => cancelMaterialRequest(orderId, r.id)); }}>
                    Cancel MRF (admin)
                  </button>
                </div>
              )}
              {r.status === "requested" && r.canHandle && issuingId === r.id && (
                <MrfTriagePanel
                  lines={r.items.map((it) => ({ description: it.description, qty: it.qty, unit: it.unit, remark: it.remark }))}
                  stockItems={stockItems}
                  dept={r.dept}
                  onCancel={() => setIssuingId(null)}
                  onSubmit={async (dispositions) => {
                    await processMaterialRequest(orderId, r.id, dispositions);
                    setIssuingId(null);
                    router.refresh();
                  }}
                />
              )}
            </div>
          ))}
        </div>
      )}
      {err && <p className="text-xs text-destructive">{err}</p>}
    </div>
  );
}
