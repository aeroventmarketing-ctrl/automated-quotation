"use client";

import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { awaitingMessage, isAwaitingRef, poRefOfAwaiting } from "@/lib/awaiting-delivery";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { ScanLine, Search, X, Eye, Upload, Tag, Bookmark, Pencil, SlidersHorizontal, ChevronRight, BellRing, History, Lock } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { stockAvailable, stockStatus, stockValue } from "@/lib/stock-figures";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";
import { code128Svg } from "@/lib/code128";
import { qrSvg } from "@/lib/qr";
import { BulkImport } from "./bulk-import";
import { createStockItem, adjustStock, updateStockItemPrices, releaseReservation, assignMissingSkus, mergeDuplicateStockItems, removeStockItems, clearAllStockItems } from "./actions";
import { proposeStockAction, type StockActionResult } from "./stock-action-actions";
import { PendingChip, PendingStockActions } from "./pending-stock-actions";
import type { StockActionView, StockDoc } from "@/lib/stock-action";

/** Re-throw a proposal's real reason so the caller's catch shows it (Server
 *  Actions strip thrown messages in production, so they're returned instead). */
async function unwrap(p: Promise<StockActionResult>): Promise<void> {
  const r = await p;
  if (!r.ok) throw new Error(r.error);
}

interface Reservation {
  id: string;
  qty: number;
  forRef: string;
  note: string | null;
  byName: string; // who asked for it (lib/reservation-requester)
  approvedByName?: string | null; // who signed it off, when someone else
  createdAt: string;
  validUntil: string | null;
}
interface Item {
  id: string;
  sku: string | null;
  barcode: string | null;
  name: string;
  unit: string;
  category: string | null;
  location: string | null;
  quantity: number;
  reorderLevel: number;
  unitCost: number;
  sellPrice: number;
  value: number;
  reserved: number;
  available: number;
  /** Bought, in on hand, not usable until the Warehouseman's Receive (lib/awaiting-delivery). */
  awaiting?: number;
  reservations: Reservation[];
  status: "ok" | "low" | "out";
}

const fmt = (n: number) => new Intl.NumberFormat("en-US", { maximumFractionDigits: 3 }).format(n);
const peso = (n: number) => "₱" + new Intl.NumberFormat("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);
const csvEscape = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
function triggerDownload(name: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = name; a.click();
  URL.revokeObjectURL(url);
}

type SortKey = "name" | "quantity" | "available" | "reorderLevel" | "unitCost" | "sellPrice" | "value" | "status" | "location" | "category";
type GroupKey = "none" | "location" | "category" | "status";
const SORT_OPTIONS: { key: SortKey; label: string }[] = [
  { key: "name", label: "Name" },
  { key: "quantity", label: "On hand" },
  { key: "available", label: "Available" },
  { key: "reorderLevel", label: "Reorder at" },
  { key: "unitCost", label: "Unit cost" },
  { key: "sellPrice", label: "Sell price" },
  { key: "value", label: "Value" },
  { key: "status", label: "Status" },
  { key: "location", label: "Location" },
  { key: "category", label: "Category" },
];
const GROUP_OPTIONS: { key: GroupKey; label: string }[] = [
  { key: "none", label: "No grouping" },
  { key: "location", label: "Location" },
  { key: "category", label: "Category" },
  { key: "status", label: "Status" },
];

/** Location picker: a dropdown of admin-managed locations, or a free-text box when none are configured. */
function LocationField({ value, onChange, locations, className }: { value: string; onChange: (v: string) => void; locations: string[]; className?: string }) {
  if (locations.length === 0) {
    return <Input className={className ?? "h-8 w-40"} placeholder="e.g. A-3-2" value={value} onChange={(e) => onChange(e.target.value)} />;
  }
  // Include the current value even if it isn't in the managed list (legacy data), so it isn't silently dropped.
  const extra = value && !locations.includes(value) ? [value] : [];
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)} className={`${className ?? "h-8 w-40"} rounded-md border bg-background px-2 text-sm`}>
      <option value="">—</option>
      {[...locations, ...extra].map((loc) => <option key={loc} value={loc}>{loc}</option>)}
    </select>
  );
}

/**
 * Available, Value and Status as they WILL read once this edit is saved —
 * computed from the boxes above as they are typed. The owner chose to have these
 * three recalculate rather than be typed, so this is where they can be seen
 * changing. Same functions as the list itself (lib/stock-figures), so the
 * preview is the row that appears after Save.
 */
function LivePreview({ onHand, reserved, unitCost, reorder, unit, showPrices }: { onHand: string; reserved: string; unitCost: string; reorder: string; unit: string; showPrices: boolean }) {
  const q = Number(onHand) || 0;
  const r = Number(reserved) || 0;
  const available = stockAvailable(q, r);
  const status = stockStatus(q, Number(reorder) || 0);
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pb-1 text-xs">
      <span className="text-muted-foreground">After saving:</span>
      <span>Available <b className={`tabular-nums ${available < 0 ? "text-destructive" : ""}`}>{fmt(available)}</b>{unit.trim() ? ` ${unit.trim()}` : ""}</span>
      {showPrices && <span>Value <b className="tabular-nums">{peso(stockValue(q, Number(unitCost) || 0))}</b></span>}
      <span className="inline-flex items-center gap-1">Status
        {status === "out" ? <Badge variant="destructive">Out</Badge> : status === "low" ? <Badge variant="warning">Low</Badge> : <Badge variant="success">OK</Badge>}
      </span>
      {available < 0 && <span className="text-destructive">More reserved than on hand.</span>}
    </div>
  );
}

function StockRow({ item, canManage, canProposeEdit, chainNote, showPrices, showSellPrice = true, canEditPrices, canEditStockRecord = false, locations, scanTarget, scanNonce, pending = [], selectable = false, selected = false, onToggle }: { item: Item; canManage: boolean; canProposeEdit: boolean; chainNote: string; showPrices: boolean; showSellPrice?: boolean; canEditPrices: boolean; canEditStockRecord?: boolean; locations: string[]; scanTarget: string | null; scanNonce: number; pending?: StockActionView[]; selectable?: boolean; selected?: boolean; onToggle?: () => void }) {
  const router = useRouter();
  // Two shapes of action cell:
  //   canManage — the Warehouse / admin: Label, Reserve, Edit, Adjust.
  //   otherwise — whichever of "Set price" and "Edit" the viewer holds. The
  //               Payment Approver holds both (their change applies at once, so
  //               Edit is the fuller of the two and Set price the quick one); the
  //               Purchaser holds Edit alone. The quantity moves stay with the
  //               people who hold the stock either way.
  const priceOnly = canEditPrices && !canManage;
  const canOpenEdit = canManage || canProposeEdit;
  const hasActions = canManage || canEditPrices || canProposeEdit;
  // The Sell-price column is hidden from some price viewers (e.g. Purchaser).
  const showSell = showPrices && showSellPrice;
  // Table has 8 always-on columns + price columns (unit cost, [sell price],
  // value) + 1 action column (+ a leading select column); the expandable panels
  // span all of them.
  const colSpan = 8 + (showPrices ? (showSellPrice ? 3 : 2) : 0) + (hasActions ? 1 : 0) + (selectable ? 1 : 0);
  const [panel, setPanel] = useState<"none" | "adjust" | "edit" | "price" | "reserve" | "transfer" | "label">("none");
  const rowRef = useRef<HTMLTableRowElement>(null);
  const [flash, setFlash] = useState(false);

  // A scan that matches this item opens its Adjust panel and scrolls to it.
  useEffect(() => {
    if (scanTarget && scanTarget === item.id) {
      setPanel("adjust");
      setFlash(true);
      rowRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      const t = setTimeout(() => setFlash(false), 1500);
      return () => clearTimeout(t);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scanNonce]);

  const [kind, setKind] = useState<"RECEIPT" | "ISSUE" | "ADJUSTMENT">("RECEIPT");
  const [qty, setQty] = useState("");
  const [reason, setReason] = useState("");
  // Edit fields
  const [category, setCategory] = useState(item.category ?? "");
  const [location, setLocation] = useState(item.location ?? "");
  const [reorder, setReorder] = useState(String(item.reorderLevel));
  const [unitCost, setUnitCost] = useState(String(item.unitCost));
  const [sellPrice, setSellPrice] = useState(String(item.sellPrice));
  // The full record — Admin / Payment Approver only (`canEditStockRecord`).
  const [name, setName] = useState(item.name);
  const [unit, setUnit] = useState(item.unit);
  const [onHand, setOnHand] = useState(String(item.quantity));
  const [reservedIn, setReservedIn] = useState(String(item.reserved));
  // Reserve fields
  const [resvQty, setResvQty] = useState("");
  const [resvRef, setResvRef] = useState("");
  const [resvNote, setResvNote] = useState("");
  const [resvValid, setResvValid] = useState("");
  // Transfer fields
  const [xferQty, setXferQty] = useState("");
  const [xferTo, setXferTo] = useState("");
  const [xferNote, setXferNote] = useState("");
  const [xferProof, setXferProof] = useState<StockDoc | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function run(fn: () => Promise<void>, keepOpen = false) {
    setBusy(true); setErr(null);
    try { await fn(); if (!keepOpen) setPanel("none"); router.refresh(); }
    catch (e) { setErr(e instanceof Error ? e.message : "Failed"); }
    finally { setBusy(false); }
  }
  // Edit / Adjust / Reserve / Transfer are PROPOSED, not saved — every one of
  // them, through the same chain: Warehouse raises it → Purchaser → Admin /
  // Payment Approver, with the Purchaser's own request skipping the first step
  // and a price owner's applying at once. That chain is why the edit panel still
  // offers the price boxes to someone who cannot set a price outright: here they
  // PROPOSE one, and the owner is the person who makes it real.
  //
  // The scan → receive / issue box is the exception and stays direct
  // (`adjustStock` / `requireStockMover`), so day-to-day goods receipt is not
  // waiting on two signatures. See lib/stock-action.
  function apply() {
    const n = Number(qty);
    if (!Number.isFinite(n) || n < 0) { setErr("Enter a quantity."); return; }
    run(() => unwrap(proposeStockAction("ADJUST", item.id, { kind, qty: n, reason })).then(() => { setQty(""); setReason(""); }));
  }
  function saveMeta() {
    const base = { category, location, reorderLevel: Number(reorder) || 0, unitCost: Number(unitCost) || 0, sellPrice: Number(sellPrice) || 0 };
    if (!canEditStockRecord) {
      run(() => unwrap(proposeStockAction("EDIT", item.id, base)));
      return;
    }
    if (!name.trim()) { setErr("The item needs a name."); return; }
    if (!unit.trim()) { setErr("The item needs a unit."); return; }
    const q = Number(onHand);
    const r = Number(reservedIn);
    if (!Number.isFinite(q) || q < 0) { setErr("On hand can't be negative."); return; }
    if (!Number.isFinite(r) || r < 0) { setErr("Reserved can't be negative."); return; }
    // On hand and Reserved are sent ONLY when they were changed here. The page
    // may be minutes old; re-sending the figure it loaded would quietly undo a
    // receipt or an issue the warehouse made in the meantime.
    run(() => unwrap(proposeStockAction("EDIT", item.id, {
      ...base,
      name: name.trim(),
      unit: unit.trim(),
      ...(q !== item.quantity ? { quantity: q } : {}),
      ...(r !== item.reserved ? { reserved: r } : {}),
    })));
  }
  function savePrices() {
    run(() => updateStockItemPrices({ stockItemId: item.id, unitCost: Number(unitCost) || 0, sellPrice: Number(sellPrice) || 0 }));
  }
  function reserve() {
    const n = Number(resvQty);
    if (!(n > 0)) { setErr("Enter a quantity."); return; }
    if (resvRef.trim() === "") { setErr("Enter what it's reserved for."); return; }
    run(() => unwrap(proposeStockAction("RESERVE", item.id, { qty: n, forRef: resvRef, note: resvNote || undefined, validUntil: resvValid || undefined })).then(() => { setResvQty(""); setResvRef(""); setResvNote(""); setResvValid(""); }));
  }
  async function uploadProof(file: File) {
    setBusy(true); setErr(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      // Group the upload under the item (no transfer record exists yet at propose time).
      fd.append("transferId", `propose-${item.id}`);
      const res = await fetch("/api/transfer-uploads", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Upload failed");
      setXferProof(data as StockDoc);
    } catch (e) { setErr(e instanceof Error ? e.message : "Upload failed"); }
    finally { setBusy(false); }
  }
  function transfer() {
    const n = Number(xferQty);
    if (!(n > 0)) { setErr("Enter a quantity."); return; }
    if (xferTo.trim() === "") { setErr("Choose a destination location."); return; }
    if (!xferProof) { setErr("Upload the stock transfer form first."); return; }
    run(() => unwrap(proposeStockAction("TRANSFER", item.id, { qty: n, toLocation: xferTo.trim(), note: xferNote || undefined, proof: xferProof })).then(() => { setXferQty(""); setXferTo(""); setXferNote(""); setXferProof(null); }));
  }

  return (
    <>
      <TableRow ref={rowRef} className={flash ? "bg-primary/10 transition-colors" : selected ? "bg-primary/5" : undefined}>
        {selectable && (
          <TableCell className="w-8 align-top">
            <input type="checkbox" className="mt-1 h-4 w-4 cursor-pointer" checked={selected} onChange={onToggle} aria-label={`Select ${item.name}`} />
          </TableCell>
        )}
        <TableCell>
          <div className="flex items-center gap-2">
            <span className="font-medium">{item.name}</span>
            <Link href={`/inventory/history?item=${item.id}`} title="History — stock movements and price changes" aria-label={`History of ${item.name}`} className="text-muted-foreground hover:text-primary">
              <History className="h-3.5 w-3.5" />
            </Link>
            {showSell && item.sellPrice <= 0 && (
              <Badge variant="warning" className="font-normal">No sell price</Badge>
            )}
            <PendingChip pending={pending} />
            {(item.awaiting ?? 0) > 0 && (
              <span
                className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-medium text-amber-800 dark:text-amber-300"
                title={awaitingMessage(item.awaiting!, item.unit, item.reservations.filter((r) => isAwaitingRef(r.forRef)).map((r) => poRefOfAwaiting(r.forRef)))}
              >
                {fmt(item.awaiting!)} {item.unit} not usable yet — awaiting Receive &amp; Add Stock
              </span>
            )}
          </div>
          <div className="text-xs text-muted-foreground">{[item.sku ? `SKU ${item.sku}` : null, item.category].filter(Boolean).join(" · ")}</div>
        </TableCell>
        <TableCell className="text-sm text-muted-foreground">{item.unit}</TableCell>
        <TableCell className="text-sm">{item.location || <span className="text-muted-foreground">—</span>}</TableCell>
        <TableCell className="text-right tabular-nums font-medium">{fmt(item.quantity)}</TableCell>
        <TableCell className="text-right tabular-nums text-muted-foreground">{item.reserved ? fmt(item.reserved) : "—"}</TableCell>
        <TableCell className={`text-right tabular-nums font-medium ${item.available < 0 ? "text-destructive" : ""}`}>{fmt(item.available)}</TableCell>
        <TableCell className="text-right tabular-nums text-muted-foreground">{fmt(item.reorderLevel)}</TableCell>
        {showPrices && <TableCell className="text-right tabular-nums text-muted-foreground">{item.unitCost ? peso(item.unitCost) : "—"}</TableCell>}
        {showSell && <TableCell className="text-right tabular-nums font-medium text-emerald-700">{item.sellPrice ? peso(item.sellPrice) : "—"}</TableCell>}
        {showPrices && <TableCell className="text-right tabular-nums">{item.value ? peso(item.value) : "—"}</TableCell>}
        <TableCell>
          {item.status === "out" ? <Badge variant="destructive">Out</Badge>
            : item.status === "low" ? <Badge variant="warning">Low</Badge>
            : <Badge variant="success">OK</Badge>}
        </TableCell>
        {hasActions && (
          <TableCell className="text-right">
            {/* Compact icon actions (tooltip + aria-label) so every data column
                fits on screen without horizontal scrolling. The active panel's
                button stays highlighted. */}
            <div className="flex justify-end gap-0.5">
              {!canManage ? (
                <>
                  {priceOnly && (
                    <Button size="sm" variant={panel === "price" ? "default" : "outline"} className="h-7 text-xs" onClick={() => setPanel((p) => (p === "price" ? "none" : "price"))}>
                      {!showSell ? "Set cost" : item.sellPrice <= 0 ? "Set price" : "Edit price"}
                    </Button>
                  )}
                  {canProposeEdit && (
                    <Button size="sm" variant={panel === "edit" ? "default" : "outline"} className="h-7 text-xs" title="Edit this item's details" onClick={() => setPanel((p) => (p === "edit" ? "none" : "edit"))}>
                      <Pencil className="mr-1 h-3.5 w-3.5" /> Edit
                    </Button>
                  )}
                </>
              ) : (
                <>
                  <Button size="sm" variant={panel === "label" ? "default" : "outline"} className="h-7 w-7 p-0" title="Label — barcode / QR" aria-label="Label" onClick={() => setPanel((p) => (p === "label" ? "none" : "label"))}><Tag className="h-3.5 w-3.5" /></Button>
                  <Button size="sm" variant={panel === "reserve" ? "default" : "outline"} className="relative h-7 w-7 p-0"
                    // Nothing on hand (or all of it already reserved) — nothing to reserve. The
                    // panel still opens when there are reservations to see or release.
                    disabled={item.available <= 0 && item.reservations.length === 0}
                    title={item.available <= 0 ? (item.quantity <= 0 ? "None on hand — can't be reserved" : "All on-hand stock is already reserved") + (item.reservations.length ? ` (${item.reservations.length} active)` : "") : `Reserve${item.reservations.length ? ` (${item.reservations.length} active)` : ""}`}
                    aria-label="Reserve" onClick={() => setPanel((p) => (p === "reserve" ? "none" : "reserve"))}>
                    <Bookmark className="h-3.5 w-3.5" />
                    {item.reservations.length > 0 && <span className="absolute -right-1 -top-1 flex h-3 min-w-3 items-center justify-center rounded-full bg-primary px-0.5 text-[8px] font-bold leading-none text-primary-foreground">{item.reservations.length}</span>}
                  </Button>
                  <Button size="sm" variant={panel === "edit" ? "default" : "outline"} className="h-7 w-7 p-0" title="Edit item details" aria-label="Edit" onClick={() => setPanel((p) => (p === "edit" ? "none" : "edit"))}><Pencil className="h-3.5 w-3.5" /></Button>
                  <Button size="sm" variant={panel === "adjust" ? "default" : "outline"} className="h-7 w-7 p-0" title="Adjust — receive / issue / set quantity" aria-label="Adjust" onClick={() => setPanel((p) => (p === "adjust" ? "none" : "adjust"))}><SlidersHorizontal className="h-3.5 w-3.5" /></Button>
                </>
              )}
            </div>
          </TableCell>
        )}
      </TableRow>
      {panel === "adjust" && canManage && (
        <TableRow>
          <TableCell colSpan={colSpan} className="bg-muted/30">
            <div className="flex flex-wrap items-end gap-2 py-1">
              <select value={kind} onChange={(e) => setKind(e.target.value as typeof kind)} className="h-8 rounded-md border bg-background px-2 text-sm">
                <option value="RECEIPT">Receive (+)</option>
                <option value="ISSUE">Issue (−)</option>
                <option value="ADJUSTMENT">Set to</option>
              </select>
              <Input className="h-8 w-28" type="number" step="any" min={0} placeholder="Qty" value={qty} onChange={(e) => setQty(e.target.value)} />
              <Input className="h-8 w-56" placeholder="Reason / reference (optional)" value={reason} onChange={(e) => setReason(e.target.value)} />
              <Button size="sm" className="h-8" disabled={busy} onClick={apply}>{busy ? "…" : "Propose"}</Button>
              {err && <span className="text-xs text-destructive">{err}</span>}
            </div>
            <p className="pb-1 text-[11px] text-muted-foreground">{chainNote}</p>
          </TableCell>
        </TableRow>
      )}
      {panel === "edit" && canOpenEdit && (
        <TableRow>
          <TableCell colSpan={colSpan} className="bg-muted/30">
            <div className="flex flex-wrap items-end gap-2 py-1">
              {canEditStockRecord && (
                <>
                  <label className="text-xs text-muted-foreground">Name<Input className="h-8 w-64" value={name} onChange={(e) => setName(e.target.value)} /></label>
                  <label className="text-xs text-muted-foreground">Unit<Input className="h-8 w-20" value={unit} onChange={(e) => setUnit(e.target.value)} /></label>
                  <label className="text-xs text-muted-foreground">On hand<Input className="h-8 w-24" type="number" step="any" min={0} value={onHand} onChange={(e) => setOnHand(e.target.value)} /></label>
                  <label className="text-xs text-muted-foreground">Reserved<Input className="h-8 w-24" type="number" step="any" min={0} value={reservedIn} onChange={(e) => setReservedIn(e.target.value)} /></label>
                </>
              )}
              <label className="text-xs text-muted-foreground">Location<div><LocationField value={location} onChange={setLocation} locations={locations} /></div></label>
              {showPrices && <label className="text-xs text-muted-foreground">Unit cost (₱)<Input className="h-8 w-28" type="number" step="any" min={0} value={unitCost} onChange={(e) => setUnitCost(e.target.value)} /></label>}
              {showSell && <label className="text-xs text-muted-foreground">Sell price (₱)<Input className="h-8 w-28" type="number" step="any" min={0} value={sellPrice} onChange={(e) => setSellPrice(e.target.value)} /></label>}
              <label className="text-xs text-muted-foreground">Reorder at<Input className="h-8 w-28" type="number" step="any" min={0} value={reorder} onChange={(e) => setReorder(e.target.value)} /></label>
              <label className="text-xs text-muted-foreground">Category<Input className="h-8 w-40" value={category} onChange={(e) => setCategory(e.target.value)} /></label>
              <Button size="sm" className="h-8" disabled={busy} onClick={saveMeta}>
                {busy ? "…" : canEditPrices ? "Save edit" : "Propose edit"}
              </Button>
              {err && <span className="text-xs text-destructive">{err}</span>}
            </div>
            {canEditStockRecord && <LivePreview onHand={onHand} reserved={reservedIn} unitCost={unitCost} reorder={reorder} unit={unit} showPrices={showPrices} />}
            {/* An edit carries the money columns, so it runs the owner's approval
                chain — and how long that chain is depends on who is standing here.
                Said in the panel rather than only in the pending card, so nobody
                walks away thinking the change is live when it is not. */}
            <p className="pb-1 text-[11px] text-muted-foreground">{chainNote}</p>
          </TableCell>
        </TableRow>
      )}
      {panel === "price" && priceOnly && (
        <TableRow>
          <TableCell colSpan={colSpan} className="bg-muted/30">
            <div className="flex flex-wrap items-end gap-2 py-1">
              <label className="text-xs text-muted-foreground">Unit cost (₱)<Input className="h-8 w-28" type="number" step="any" min={0} value={unitCost} onChange={(e) => setUnitCost(e.target.value)} /></label>
              {showSell && <label className="text-xs text-muted-foreground">Sell price (₱)<Input className="h-8 w-28" type="number" step="any" min={0} value={sellPrice} onChange={(e) => setSellPrice(e.target.value)} /></label>}
              <Button size="sm" className="h-8" disabled={busy} onClick={savePrices}>{busy ? "…" : showSell ? "Save price" : "Save cost"}</Button>
              {showSell && <span className="text-xs text-muted-foreground">Selling price is what Sales sees on Check availability.</span>}
              {err && <span className="text-xs text-destructive">{err}</span>}
            </div>
          </TableCell>
        </TableRow>
      )}
      {panel === "reserve" && canManage && (
        <TableRow>
          <TableCell colSpan={colSpan} className="bg-muted/30">
            <div className="space-y-2 py-1">
              <div className="flex flex-wrap items-end gap-2">
                <label className="text-xs text-muted-foreground">Reserve qty<Input className="h-8 w-24" type="number" step="any" min={0} placeholder="Qty" value={resvQty} onChange={(e) => setResvQty(e.target.value)} /></label>
                <label className="text-xs text-muted-foreground">For (order / job)<Input className="h-8 w-44" placeholder="e.g. AFBM-JO2600054" value={resvRef} onChange={(e) => setResvRef(e.target.value)} /></label>
                <label className="text-xs text-muted-foreground">Purpose / note<Input className="h-8 w-44" placeholder="reason for reserving" value={resvNote} onChange={(e) => setResvNote(e.target.value)} /></label>
                <label className="text-xs text-muted-foreground">Valid until<Input className="h-8 w-40" type="date" value={resvValid} onChange={(e) => setResvValid(e.target.value)} /></label>
                <Button size="sm" className="h-8" disabled={busy || item.available <= 0} title={item.available <= 0 ? "Nothing available to reserve" : undefined} onClick={reserve}>{busy ? "…" : "Propose reserve"}</Button>
                <span className="text-xs text-muted-foreground">{fmt(item.available)} {item.unit} available</span>
                {err && <span className="text-xs text-destructive">{err}</span>}
              </div>
              {item.reservations.length > 0 && (
                <ul className="space-y-1">
                  {item.reservations.map((r) => {
                    const expired = r.validUntil != null && new Date(r.validUntil).getTime() < Date.now();
                    return (
                    <li key={r.id} className={`flex flex-wrap items-center gap-x-2 gap-y-0.5 rounded-md border bg-background px-2 py-1 text-xs ${expired ? "border-destructive/40" : ""}`}>
                      <span className="font-medium tabular-nums">{fmt(r.qty)} {item.unit}</span>
                      <span>→ {r.forRef}</span>
                      {r.note && <span className="text-muted-foreground">· {r.note}</span>}
                      <span className="text-muted-foreground">· Requested by {r.byName}{r.approvedByName ? ` · approved by ${r.approvedByName}` : ""}</span>
                      <span className="text-muted-foreground">· {new Date(r.createdAt).toLocaleString("en-PH", { timeZone: "Asia/Manila", month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" })}</span>
                      {r.validUntil && (
                        <span className={expired ? "font-medium text-destructive" : "text-muted-foreground"}>
                          · Valid until {new Date(r.validUntil).toLocaleDateString("en-PH", { timeZone: "Asia/Manila", month: "short", day: "numeric", year: "numeric" })}{expired ? " (expired)" : ""}
                        </span>
                      )}
                      {isAwaitingRef(r.forRef) ? (
                        // Bought stock awaiting the Warehouseman's Receive — released by
                        // that Receive (or Delivered / Not delivered above), never here.
                        <span className="ml-auto text-amber-700">Not usable until Receive &amp; Add Stock</span>
                      ) : (
                        <button type="button" className="ml-auto rounded border px-2 py-0.5 text-muted-foreground hover:text-destructive" disabled={busy} onClick={() => run(() => releaseReservation(r.id), true)}>Release</button>
                      )}
                    </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </TableCell>
        </TableRow>
      )}
      {panel === "transfer" && canManage && (
        <TableRow>
          <TableCell colSpan={colSpan} className="bg-muted/30">
            <div className="flex flex-wrap items-end gap-2 py-1">
              <label className="text-xs text-muted-foreground">Transfer qty<Input className="h-8 w-24" type="number" step="any" min={0} placeholder="Qty" value={xferQty} onChange={(e) => setXferQty(e.target.value)} /></label>
              <label className="text-xs text-muted-foreground">To location<div><LocationField value={xferTo} onChange={setXferTo} locations={locations.filter((l) => l.toLowerCase() !== (item.location ?? "").toLowerCase())} /></div></label>
              <label className="text-xs text-muted-foreground">Note<Input className="h-8 w-44" placeholder="optional" value={xferNote} onChange={(e) => setXferNote(e.target.value)} /></label>
              {/* A stock-transfer form must be uploaded before the transfer can be proposed. */}
              {xferProof ? (
                <span className="inline-flex h-8 items-center gap-1 rounded-md border bg-background px-2 text-xs">
                  <a href={`/api/transfer-uploads/view?path=${encodeURIComponent(xferProof.path)}&name=${encodeURIComponent(xferProof.name)}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-primary hover:underline">
                    <Eye className="h-3.5 w-3.5" /> {xferProof.name}
                  </a>
                  <button type="button" className="text-muted-foreground hover:text-destructive" onClick={() => setXferProof(null)} aria-label="Remove"><X className="h-3.5 w-3.5" /></button>
                </span>
              ) : (
                <label className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-md border px-2.5 text-xs font-medium hover:bg-accent">
                  <Upload className="h-3.5 w-3.5" /> {busy ? "Uploading…" : "Upload transfer form"}
                  <input type="file" accept="image/*,application/pdf" className="hidden" disabled={busy} onChange={(e) => e.target.files?.[0] && uploadProof(e.target.files[0])} />
                </label>
              )}
              <Button size="sm" className="h-8" disabled={busy || !xferProof} onClick={transfer}>{busy ? "…" : "Propose transfer"}</Button>
              <span className="text-xs text-muted-foreground">from {item.location || "—"} · {fmt(item.available)} {item.unit} available · applies only after Warehouseman &amp; Purchaser both approve</span>
              {err && <span className="text-xs text-destructive">{err}</span>}
            </div>
          </TableCell>
        </TableRow>
      )}
      {panel === "label" && (
        <TableRow>
          <TableCell colSpan={colSpan} className="bg-muted/30">
            <div className="flex flex-col items-start gap-1 py-1">
              <div className="text-sm font-medium">{item.name}{item.sku ? ` · SKU ${item.sku}` : ""}{item.barcode ? ` · Barcode ${item.barcode}` : ""}{item.location ? ` · Loc ${item.location}` : ""}</div>
              <div className="flex items-center gap-4">
                {/* Item Code (SKU) */}
                {/* eslint-disable-next-line react/no-danger */}
                <div dangerouslySetInnerHTML={{ __html: code128Svg(item.sku ?? item.id, { moduleWidth: 2, height: 48 }) }} />
                {/* eslint-disable-next-line react/no-danger */}
                <div dangerouslySetInnerHTML={{ __html: qrSvg(item.sku ?? item.id, { scale: 3 }) }} />
                {item.barcode && (
                  <div className="flex flex-col items-center">
                    <span className="text-[9px] uppercase tracking-wide text-muted-foreground">Supplier barcode</span>
                    {/* eslint-disable-next-line react/no-danger */}
                    <div dangerouslySetInnerHTML={{ __html: code128Svg(item.barcode, { moduleWidth: 1.7, height: 40 }) }} />
                  </div>
                )}
              </div>
              <div className="flex items-center gap-3">
                <Link href={`/inventory/labels?ids=${item.id}`} className="text-xs font-medium text-primary hover:underline">Print this label →</Link>
                <span className="text-[10px] text-muted-foreground">Code 128 + QR · any barcode scanner.</span>
              </div>
            </div>
          </TableCell>
        </TableRow>
      )}
      {/* Pending double-handshake actions on this item — always shown so both
          parties can review, approve or reject them. */}
      {pending.length > 0 && (
        <TableRow>
          <TableCell colSpan={colSpan} className="bg-amber-50/40 dark:bg-amber-950/10">
            <PendingStockActions pending={pending} />
          </TableCell>
        </TableRow>
      )}
    </>
  );
}

export function InventoryManager({ items, canManage, canProposeEdit = canManage, chainNote = "", admin = false, canDelete = admin, canScan = canManage, canCreate = true, canTransferFiles = false, pendingFirst = false, locations, showPrices, showSellPrice = true, canEditPrices, canEditStockRecord = false, pendingByItem = {} }: { items: Item[]; canManage: boolean; canProposeEdit?: boolean; chainNote?: string; admin?: boolean; canDelete?: boolean; canScan?: boolean; canCreate?: boolean; canTransferFiles?: boolean; pendingFirst?: boolean; locations: string[]; showPrices: boolean; showSellPrice?: boolean; canEditPrices: boolean; canEditStockRecord?: boolean; pendingByItem?: Record<string, StockActionView[]> }) {
  const showSell = showPrices && showSellPrice;
  const router = useRouter();
  // Multi-select for bulk delete — admin only, matching the `removeStockItems`
  // server action. The Purchaser held this and no longer does; the tick-boxes
  // themselves disappear with it, so there is nothing to select and no dangling
  // "1 selected" bar.
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const toggleOne = (id: string) => setSelected((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const searchParams = useSearchParams();
  const [showAdd, setShowAdd] = useState(false);
  const [name, setName] = useState("");
  const [sku, setSku] = useState("");
  const [newBarcode, setNewBarcode] = useState("");
  const [unit, setUnit] = useState("pcs");
  const [category, setCategory] = useState("");
  const [location, setLocation] = useState("");
  const [qty, setQty] = useState("");
  const [reorder, setReorder] = useState("");
  const [unitCost, setUnitCost] = useState("");
  const [sellPrice, setSellPrice] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  // Scan box: a barcode scanner "types" the SKU + Enter here. Mode decides what a
  // scan does — jump to the item, or directly receive / issue the entered qty.
  const [scan, setScan] = useState("");
  const [scanMode, setScanMode] = useState<"find" | "receive" | "issue">("find");
  const [scanQty, setScanQty] = useState("1");
  const [scanMsg, setScanMsg] = useState<string | null>(null);
  const [scanErr, setScanErr] = useState(false);
  const [scanBusy, setScanBusy] = useState(false);
  const [scanTarget, setScanTarget] = useState<string | null>(null);
  const [scanNonce, setScanNonce] = useState(0);
  const scanRef = useRef<HTMLInputElement>(null);
  // Text search: filter by name, SKU, category or location.
  const [query, setQuery] = useState("");
  // Quick filter: only items with no selling price set (price viewers only).
  const [needsPrice, setNeedsPrice] = useState(false);
  const needPriceCount = items.filter((it) => it.sellPrice <= 0).length;
  const q = query.trim().toLowerCase();
  const searched = q === ""
    ? items
    : items.filter((it) =>
        it.name.toLowerCase().includes(q) ||
        (it.sku ?? "").toLowerCase().includes(q) ||
        (it.category ?? "").toLowerCase().includes(q) ||
        (it.location ?? "").toLowerCase().includes(q),
      );
  // Quick filter: items with stock reserved for an order / job — the owner's
  // "show an indicator of reserved item, once clicked it will show all items that
  // are reserved". Holds on bought stock awaiting Receive are left out: they carry
  // their own "Pending" tag and aren't reservations anyone made.
  const [onlyReserved, setOnlyReserved] = useState(false);
  const listToggleRef = useRef<HTMLInputElement>(null);
  const realReservations = (it: Item) => it.reservations.filter((r) => !isAwaitingRef(r.forRef));
  const reservedItems = items.filter((it) => realReservations(it).length > 0);
  const reservedRows = reservedItems
    .flatMap((it) => realReservations(it).map((r) => ({ item: it, r })))
    .sort((a, b) => a.item.name.localeCompare(b.item.name) || a.r.createdAt.localeCompare(b.r.createdAt));
  const reservedIds = new Set(reservedItems.map((it) => it.id));
  const reserveFiltered = onlyReserved ? searched.filter((it) => reservedIds.has(it.id)) : searched;
  const priceFiltered = needsPrice && showPrices ? reserveFiltered.filter((it) => it.sellPrice <= 0) : reserveFiltered;
  // Status drill-down from the Low / Out stock tiles (?status=low|out). Read from
  // the URL so clicking a tile updates the list live (the component stays mounted).
  const statusParam = searchParams.get("status");
  const statusFilter: "low" | "out" | null = statusParam === "low" || statusParam === "out" ? statusParam : null;
  const filtered = statusFilter ? priceFiltered.filter((it) => it.status === statusFilter) : priceFiltered;

  // Sort & group controls.
  const [sortKey, setSortKey] = useState<SortKey>("name");
  const [dir, setDir] = useState<"asc" | "desc">("asc");
  const [group, setGroup] = useState<GroupKey>("none");

  const statusRank = (s: Item["status"]) => (s === "ok" ? 0 : s === "low" ? 1 : 2);
  const awaitingCount = useMemo(
    () => items.filter((it) => (pendingByItem[it.id]?.length ?? 0) > 0).length,
    [items, pendingByItem],
  );
  const sorted = useMemo(() => {
    const mul = dir === "asc" ? 1 : -1;
    const cmp = (a: Item, b: Item): number => {
      // An item with a proposal on it floats to the top for the four roles who
      // act on one. Applied BEFORE the chosen sort and never multiplied by the
      // direction: a list of 1,020 items buried "test only · Pending" a thousand
      // rows down, and flipping to Descending must not bury it again.
      if (pendingFirst) {
        const ap = (pendingByItem[a.id]?.length ?? 0) > 0 ? 0 : 1;
        const bp = (pendingByItem[b.id]?.length ?? 0) > 0 ? 0 : 1;
        if (ap !== bp) return ap - bp;
      }
      switch (sortKey) {
        case "quantity": return (a.quantity - b.quantity) * mul;
        case "available": return (a.available - b.available) * mul;
        case "reorderLevel": return (a.reorderLevel - b.reorderLevel) * mul;
        case "unitCost": return (a.unitCost - b.unitCost) * mul;
        case "sellPrice": return (a.sellPrice - b.sellPrice) * mul;
        case "value": return (a.value - b.value) * mul;
        case "status": return (statusRank(a.status) - statusRank(b.status)) * mul || a.name.localeCompare(b.name);
        case "location": return ((a.location ?? "").localeCompare(b.location ?? "") || a.name.localeCompare(b.name)) * mul;
        case "category": return ((a.category ?? "").localeCompare(b.category ?? "") || a.name.localeCompare(b.name)) * mul;
        default: return a.name.localeCompare(b.name) * mul;
      }
    };
    return [...filtered].sort(cmp);
  }, [filtered, sortKey, dir, pendingFirst, pendingByItem]);

  const groupValue = (it: Item): string => {
    switch (group) {
      case "location": return it.location || "—";
      case "category": return it.category || "—";
      case "status": return it.status === "ok" ? "OK" : it.status === "low" ? "Low" : "Out";
      default: return "";
    }
  };
  const groups = useMemo(() => {
    if (group === "none") return [{ key: "", rows: sorted }];
    const map = new Map<string, Item[]>();
    for (const it of sorted) { const k = groupValue(it); (map.get(k) ?? map.set(k, []).get(k)!).push(it); }
    return [...map.entries()].map(([key, rows]) => ({ key, rows }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sorted, group]);
  const cols = 8 + (showPrices ? (showSellPrice ? 3 : 2) : 0) + (canManage || canEditPrices || canProposeEdit ? 1 : 0) + (canDelete ? 1 : 0);
  // Hide the price-based sort options from viewers who can't see prices.
  const sortOptions = SORT_OPTIONS.filter((o) =>
    (showPrices || (o.key !== "unitCost" && o.key !== "sellPrice" && o.key !== "value")) && (showSell || o.key !== "sellPrice"),
  );

  async function onScanKey(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key !== "Enter") return;
    e.preventDefault();
    const code = scan.trim();
    setScan("");
    if (!code) return;
    const found =
      items.find((i) => i.sku === code) ??
      items.find((i) => i.barcode === code) ??
      items.find((i) => i.id === code) ??
      items.find((i) => i.name.toLowerCase() === code.toLowerCase());
    if (!found) { setScanErr(true); setScanMsg(`No item matches “${code}”.`); return; }
    if (scanMode === "find") {
      setScanTarget(found.id); setScanNonce((n) => n + 1); setScanErr(false); setScanMsg(`Found: ${found.name}`);
      return;
    }
    const q = Number(scanQty);
    if (!(q > 0)) { setScanErr(true); setScanMsg("Enter a quantity first."); return; }
    setScanBusy(true);
    try {
      await adjustStock({
        stockItemId: found.id,
        kind: scanMode === "receive" ? "RECEIPT" : "ISSUE",
        qty: q,
        reason: scanMode === "receive" ? "Scan receive" : "Scan issue",
      });
      setScanErr(false);
      setScanMsg(`${scanMode === "receive" ? "Received" : "Issued"} ${q} ${found.unit} · ${found.name}`);
      router.refresh();
    } catch (e2) {
      setScanErr(true); setScanMsg(e2 instanceof Error ? e2.message : "Failed");
    } finally {
      setScanBusy(false);
      scanRef.current?.focus();
    }
  }

  // Count duplicate items (same name) so we can offer a one-click merge — the
  // number of extra copies beyond the first of each name.
  const dupCount = useMemo(() => {
    const seen = new Map<string, number>();
    for (const it of items) { const k = it.name.trim().toLowerCase(); seen.set(k, (seen.get(k) ?? 0) + 1); }
    let extra = 0;
    for (const c of seen.values()) if (c > 1) extra += c - 1;
    return extra;
  }, [items]);

  async function mergeDupes() {
    if (!window.confirm(`Merge ${dupCount} duplicate item${dupCount === 1 ? "" : "s"}? Items with the same name are combined into one (keeping the selling price / unit cost), and the extra copies are removed (recoverable by an admin).`)) return;
    setBusy(true); setErr(null);
    try {
      const { removed } = await mergeDuplicateStockItems();
      router.refresh();
      window.alert(`${removed} duplicate item${removed === 1 ? "" : "s"} merged.`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed");
    } finally { setBusy(false); }
  }

  const selectable = canDelete;
  const filteredIds = useMemo(() => filtered.map((it) => it.id), [filtered]);
  const selectedVisible = filteredIds.filter((id) => selected.has(id));
  const allVisibleSelected = filteredIds.length > 0 && selectedVisible.length === filteredIds.length;
  function toggleAllVisible() {
    setSelected((s) => {
      const n = new Set(s);
      if (allVisibleSelected) filteredIds.forEach((id) => n.delete(id));
      else filteredIds.forEach((id) => n.add(id));
      return n;
    });
  }
  async function deleteSelected() {
    const ids = [...selected];
    if (ids.length === 0) return;
    if (!window.confirm(`Delete ${ids.length} selected item${ids.length === 1 ? "" : "s"}? They'll be removed from the inventory (recoverable by an admin).`)) return;
    setBusy(true); setErr(null);
    try {
      const { removed } = await removeStockItems(ids);
      setSelected(new Set());
      router.refresh();
      window.alert(`${removed} item${removed === 1 ? "" : "s"} removed.`);
    } catch (e) { setErr(e instanceof Error ? e.message : "Failed"); }
    finally { setBusy(false); }
  }
  async function clearAll() {
    if (!window.confirm(`Clear ALL ${items.length} stock items so you can import a fresh file? They'll be removed from the inventory (recoverable by an admin).`)) return;
    if (!window.confirm("This removes every item in the inventory. Continue?")) return;
    setBusy(true); setErr(null);
    try {
      const { removed } = await clearAllStockItems();
      setSelected(new Set());
      router.refresh();
      window.alert(`${removed} item${removed === 1 ? "" : "s"} removed. You can now import a fresh file.`);
    } catch (e) { setErr(e instanceof Error ? e.message : "Failed"); }
    finally { setBusy(false); }
  }

  // Export the current (search-filtered, sorted) list to CSV / Excel.
  function exportRows() {
    const statusLabel = (s: Item["status"]) => (s === "out" ? "Out" : s === "low" ? "Low" : "OK");
    const headers = [
      "Name", "SKU", "Barcode", "Unit", "Category", "Location", "On hand", "Reserved", "Available", "Reorder at",
      ...(showPrices ? ["Unit cost"] : []), ...(showSell ? ["Sell price"] : []), ...(showPrices ? ["Value"] : []), "Status",
    ];
    const rows = sorted.map((it) => [
      it.name, it.sku ?? "", it.barcode ?? "", it.unit, it.category ?? "", it.location ?? "",
      it.quantity, it.reserved, it.available, it.reorderLevel,
      ...(showPrices ? [it.unitCost] : []), ...(showSell ? [it.sellPrice] : []), ...(showPrices ? [it.value] : []),
      statusLabel(it.status),
    ]);
    return { headers, rows };
  }
  function exportCsv() {
    const { headers, rows } = exportRows();
    const csv = [headers, ...rows].map((r) => r.map((c) => csvEscape(String(c ?? ""))).join(",")).join("\r\n");
    triggerDownload("inventory.csv", new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" }));
  }
  async function exportXlsx() {
    setBusy(true); setErr(null);
    try {
      const ExcelJS = (await import("exceljs")).default;
      const wb = new ExcelJS.Workbook();
      const ws = wb.addWorksheet("Inventory");
      const { headers, rows } = exportRows();
      ws.addRow(headers); ws.getRow(1).font = { bold: true };
      rows.forEach((r) => ws.addRow(r));
      ws.columns.forEach((c) => (c.width = 18));
      const buf = await wb.xlsx.writeBuffer();
      triggerDownload("inventory.xlsx", new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
    } catch (e) { setErr(e instanceof Error ? e.message : "Export failed"); }
    finally { setBusy(false); }
  }

  async function add() {
    if (name.trim() === "") { setErr("Enter an item name."); return; }
    setBusy(true); setErr(null);
    try {
      await createStockItem({
        name, sku: sku.trim() || undefined, barcode: newBarcode.trim() || undefined, unit, category: category || undefined, location: location || undefined,
        quantity: Number(qty) || 0, reorderLevel: Number(reorder) || 0, unitCost: Number(unitCost) || 0, sellPrice: Number(sellPrice) || 0,
      });
      setName(""); setSku(""); setNewBarcode(""); setCategory(""); setLocation(""); setQty(""); setReorder(""); setUnitCost(""); setSellPrice(""); setUnit("pcs"); setShowAdd(false);
      router.refresh();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3">
      {/* Scan box: a scanner types the SKU + Enter. Mode = jump / receive / issue. */}
      <div className="flex flex-wrap items-center gap-2 rounded-md border bg-muted/20 p-2">
        <div className="relative">
          <ScanLine className="pointer-events-none absolute left-2 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input ref={scanRef} className="h-9 w-56 pl-8" placeholder="Scan barcode…" value={scan} autoFocus disabled={scanBusy}
            onChange={(e) => setScan(e.target.value)} onKeyDown={onScanKey} />
        </div>
        {canScan && (
          <select value={scanMode} onChange={(e) => { setScanMode(e.target.value as typeof scanMode); scanRef.current?.focus(); }}
            className="h-9 rounded-md border bg-background px-2 text-sm">
            <option value="find">Scan → jump to item</option>
            <option value="receive">Scan → receive</option>
            <option value="issue">Scan → issue</option>
          </select>
        )}
        {canScan && scanMode !== "find" && (
          <label className="flex items-center gap-1 text-xs text-muted-foreground">
            Qty<Input className="h-9 w-20" type="number" step="any" min={0} value={scanQty} onChange={(e) => setScanQty(e.target.value)} />
          </label>
        )}
        {scanMsg && <span className={`text-xs ${scanErr ? "text-destructive" : "text-emerald-600"}`}>{scanMsg}</span>}
        {canManage && items.some((i) => !i.sku) && (
          <Button size="sm" variant="outline" className="ml-auto h-9 text-xs" disabled={busy}
            onClick={async () => { setBusy(true); try { await assignMissingSkus(); router.refresh(); } finally { setBusy(false); } }}>
            {busy ? "…" : `Generate SKUs (${items.filter((i) => !i.sku).length})`}
          </Button>
        )}
      </div>

      {canCreate && (
        <div>
          {showAdd ? (
            <div className="space-y-2 rounded-md border p-3">
              <div className="text-sm font-medium">New stock item</div>
              <div className="flex flex-wrap items-end gap-2">
                <Input className="h-8 w-56" placeholder="Name (e.g. GI sheet 24ga)" value={name} onChange={(e) => setName(e.target.value)} />
                <Input className="h-8 w-40" placeholder="Item Code / SKU (optional)" value={sku} onChange={(e) => setSku(e.target.value)} title="Leave blank to auto-generate. Set it to the catalogue Item Code so quotes match this stock." />
                <Input className="h-8 w-40" placeholder="Supplier barcode (optional)" value={newBarcode} onChange={(e) => setNewBarcode(e.target.value)} title="External GS1 / UPC / EAN barcode printed by the supplier — scan or type it. Separate from the Item Code." />
                <Input className="h-8 w-24" placeholder="Unit" value={unit} onChange={(e) => setUnit(e.target.value)} />
                <Input className="h-8 w-40" placeholder="Category (optional)" value={category} onChange={(e) => setCategory(e.target.value)} />
                <LocationField value={location} onChange={setLocation} locations={locations} className="h-8 w-40" />
                <Input className="h-8 w-28" type="number" step="any" min={0} placeholder="Opening qty" value={qty} onChange={(e) => setQty(e.target.value)} />
                <Input className="h-8 w-28" type="number" step="any" min={0} placeholder="Reorder at" value={reorder} onChange={(e) => setReorder(e.target.value)} />
                {showPrices && <Input className="h-8 w-28" type="number" step="any" min={0} placeholder="Unit cost ₱" value={unitCost} onChange={(e) => setUnitCost(e.target.value)} />}
                {showSell && <Input className="h-8 w-28" type="number" step="any" min={0} placeholder="Sell price ₱" value={sellPrice} onChange={(e) => setSellPrice(e.target.value)} />}
                <Button size="sm" className="h-8" disabled={busy} onClick={add}>{busy ? "Saving…" : "Add item"}</Button>
                <Button size="sm" variant="outline" className="h-8" onClick={() => setShowAdd(false)}>Cancel</Button>
              </div>
              {err && <p className="text-xs text-destructive">{err}</p>}
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <Button size="sm" onClick={() => setShowAdd(true)}>+ Add stock item</Button>
              {dupCount > 0 && (
                <Button size="sm" variant="outline" className="text-amber-700 hover:text-amber-700" disabled={busy} onClick={mergeDupes}>
                  {busy ? "…" : `Merge duplicates (${dupCount})`}
                </Button>
              )}
              {admin && items.length > 0 && (
                <Button size="sm" variant="outline" className="text-destructive hover:text-destructive" disabled={busy} onClick={clearAll}>
                  {busy ? "…" : `Clear all (${items.length})`}
                </Button>
              )}
            </div>
          )}
        </div>
      )}

      {/* Bulk selection bar — appears once one or more items are ticked. */}
      {selectable && selected.size > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm">
          <span className="font-medium">{selected.size} selected</span>
          <Button size="sm" variant="outline" className="h-7 text-xs text-destructive hover:text-destructive" disabled={busy} onClick={deleteSelected}>
            {busy ? "…" : "Delete selected"}
          </Button>
          <button type="button" className="text-xs text-muted-foreground hover:text-foreground" onClick={() => setSelected(new Set())}>Clear selection</button>
        </div>
      )}

      {/* Text search + sort / group controls. */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-[16rem] max-w-md flex-1">
          <Search className="pointer-events-none absolute left-2 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input className="h-9 pl-8" placeholder="Search items by name, SKU, category or location…" value={query} onChange={(e) => setQuery(e.target.value)} />
          {q !== "" && (
            <button type="button" onClick={() => setQuery("")} className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground" aria-label="Clear search">
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
        <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
          Group by
          <select value={group} onChange={(e) => setGroup(e.target.value as GroupKey)} className="h-8 rounded-md border bg-background px-2 text-sm text-foreground">
            {GROUP_OPTIONS.map((g) => <option key={g.key} value={g.key}>{g.label}</option>)}
          </select>
        </label>
        <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
          Sort by
          <select value={sortKey} onChange={(e) => setSortKey(e.target.value as SortKey)} className="h-8 rounded-md border bg-background px-2 text-sm text-foreground">
            {sortOptions.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
          </select>
        </label>
        <button type="button" onClick={() => setDir((d) => (d === "asc" ? "desc" : "asc"))}
          className="inline-flex h-8 items-center gap-1 rounded-md border bg-background px-2.5 text-sm hover:bg-accent" title={dir === "asc" ? "Ascending" : "Descending"}>
          {dir === "asc" ? "↑ Asc" : "↓ Desc"}
        </button>
        {reservedItems.length > 0 && (
          <button type="button"
            onClick={() => {
              setOnlyReserved((v) => !v);
              // Open the item list so the reserved items are in view.
              if (!onlyReserved && listToggleRef.current) listToggleRef.current.checked = true;
            }}
            className={`inline-flex h-8 items-center gap-1 rounded-md border px-2.5 text-sm ${onlyReserved ? "border-indigo-500 bg-indigo-50 text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-300" : "bg-background hover:bg-accent"}`}
            title="Show only items with stock reserved for an order or job">
            <Lock className="h-3.5 w-3.5" />
            {onlyReserved ? "✓ " : ""}Reserved ({reservedItems.length})
          </button>
        )}
        {showSell && needPriceCount > 0 && (
          <button type="button" onClick={() => setNeedsPrice((v) => !v)}
            className={`inline-flex h-8 items-center gap-1 rounded-md border px-2.5 text-sm ${needsPrice ? "border-amber-500 bg-amber-50 text-amber-700 dark:bg-amber-950/40" : "bg-background hover:bg-accent"}`}
            title="Show only items with no selling price set">
            {needsPrice ? "✓ " : ""}Needs selling price ({needPriceCount})
          </button>
        )}
        {/* Active status drill-down (from a Low / Out stock tile) — click to clear. */}
        {statusFilter && (
          <button type="button" onClick={() => router.push("/inventory#inv-items")}
            className={`inline-flex h-8 items-center gap-1 rounded-md border px-2.5 text-sm ${
              statusFilter === "out" ? "border-destructive/50 bg-destructive/10 text-destructive" : "border-amber-500 bg-amber-50 text-amber-700 dark:bg-amber-950/40"
            }`}
            title="Clear the status filter">
            {statusFilter === "out" ? "Out of stock" : "Low stock"} ({filtered.length}) <X className="h-3.5 w-3.5" />
          </button>
        )}
        {/* Import / download are the price owner's: the file carries every unit
            cost and selling price, in and out (lib/price-authority).
            ONE row, gated on ONE flag, deliberately. These used to live inside the
            `canCreate` block with a download-only copy out here; when Add-stock-item
            went admin-only the Payment Approver kept the copy and silently lost the
            import — allowed to upload by the server, with no button to do it. Two
            gates for one capability is what let that happen. */}
        {canTransferFiles && (
          <div className="flex items-center gap-1.5">
            <BulkImport />
            {items.length > 0 && (
              <>
                <Button size="sm" variant="outline" className="h-8 text-xs" disabled={busy} onClick={exportXlsx}>Download Excel</Button>
                <Button size="sm" variant="outline" className="h-8 text-xs" disabled={busy} onClick={exportCsv}>Download CSV</Button>
              </>
            )}
          </div>
        )}
      </div>

      {items.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted-foreground">No stock items yet.</p>
      ) : (
        <div>
          {/* A proposal waiting on this viewer is worth saying before the list
              itself, because the list starts collapsed: floating the row to the
              top achieves nothing if nobody opens the list to see it. */}
          {pendingFirst && awaitingCount > 0 && (
            <p className="mt-1 flex items-center gap-1.5 rounded-md border border-amber-300 bg-amber-50/60 px-2 py-1.5 text-xs font-medium text-amber-900 dark:border-amber-900 dark:bg-amber-950/20 dark:text-amber-200">
              <BellRing className="h-3.5 w-3.5 shrink-0 animate-approver-blink" />
              {awaitingCount} item{awaitingCount === 1 ? "" : "s"} awaiting approval — shown at the top of the list.
            </p>
          )}
          {/* Pure-CSS collapse: an uncontrolled checkbox toggled by the label, so
              React never manages open/closed state (a statically-open <details>
              re-expands on re-render; this can't). It opens by default only when
              something is waiting on this viewer — otherwise a thousand-row list
              greets everybody on arrival. */}
          {onlyReserved && reservedRows.length > 0 && (
            <div className="mb-2 rounded-md border border-indigo-200 bg-indigo-50/50 p-2 dark:border-indigo-900 dark:bg-indigo-950/20">
              <div className="mb-1 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-indigo-800 dark:text-indigo-300">
                  Reserved stock — {reservedRows.length} reservation{reservedRows.length === 1 ? "" : "s"} on {reservedItems.length} item{reservedItems.length === 1 ? "" : "s"}
                </span>
                <button type="button" onClick={() => setOnlyReserved(false)} className="text-muted-foreground hover:text-foreground">Show all items</button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-xs">
                  <thead>
                    <tr className="border-b text-left text-muted-foreground">
                      <th className="py-1 pr-2 font-medium">Item</th>
                      <th className="py-1 pr-2 text-right font-medium">Reserved</th>
                      <th className="py-1 pr-2 text-right font-medium">On hand</th>
                      <th className="py-1 pr-2 font-medium">For</th>
                      <th className="py-1 pr-2 font-medium">Purpose</th>
                      <th className="py-1 pr-2 font-medium">Requested by</th>
                      <th className="py-1 font-medium">Valid until</th>
                    </tr>
                  </thead>
                  <tbody>
                    {reservedRows.map(({ item: it, r }) => {
                      const expired = r.validUntil != null && new Date(r.validUntil).getTime() < Date.now();
                      return (
                        <tr key={r.id} className="border-b last:border-0">
                          <td className="py-1 pr-2">
                            <span className="font-medium">{it.name}</span>
                            <span className="text-muted-foreground">{it.sku ? ` · ${it.sku}` : ""}{it.location ? ` · ${it.location}` : ""}</span>
                          </td>
                          <td className="py-1 pr-2 text-right tabular-nums font-medium">{fmt(r.qty)} {it.unit}</td>
                          <td className="py-1 pr-2 text-right tabular-nums text-muted-foreground">{fmt(it.quantity)}</td>
                          <td className="py-1 pr-2">{r.forRef}</td>
                          <td className="py-1 pr-2 text-muted-foreground">{r.note || "—"}</td>
                          <td className="py-1 pr-2 text-muted-foreground">
                            {r.byName} · {new Date(r.createdAt).toLocaleDateString("en-PH", { timeZone: "Asia/Manila", month: "short", day: "numeric", year: "numeric" })}
                            {r.approvedByName && <div className="text-[11px]">approved by {r.approvedByName}</div>}
                          </td>
                          <td className={`py-1 ${expired ? "font-medium text-destructive" : "text-muted-foreground"}`}>
                            {r.validUntil ? `${new Date(r.validUntil).toLocaleDateString("en-PH", { timeZone: "Asia/Manila", month: "short", day: "numeric", year: "numeric" })}${expired ? " (expired)" : ""}` : "—"}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
          <input ref={listToggleRef} type="checkbox" id="inv-list-toggle" className="peer hidden" defaultChecked={pendingFirst && awaitingCount > 0} />
          <label htmlFor="inv-list-toggle" className="flex w-full cursor-pointer select-none items-center gap-1.5 border-t py-2 text-xs font-medium text-muted-foreground hover:text-foreground peer-checked:[&_svg]:rotate-90">
            <ChevronRight className="h-3.5 w-3.5 transition-transform" />
            Item list ({filtered.length}{filtered.length !== items.length ? ` of ${items.length}` : ""}) — click to show / hide
          </label>
          <div className="hidden peer-checked:block">
          {filtered.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              {statusFilter ? `No ${statusFilter === "out" ? "out-of-stock" : "low-stock"} items.` : needsPrice && q === "" ? "Every item has a selling price set. 🎉" : `No items match “${query}”.`}
            </p>
          ) : (
        <div className="overflow-x-auto">
          {q !== "" && <p className="mb-1 text-xs text-muted-foreground">{filtered.length} of {items.length} items</p>}
          {/* Compact density (tight cell padding + icon actions) so all columns
              fit on screen without horizontal scrolling. The overflow-x-auto
              wrapper stays only as a safety net for very narrow viewports. */}
          <Table className="[&_td]:px-1.5 [&_th]:px-1.5">
            <TableHeader>
              <TableRow>
                {selectable && (
                  <TableHead className="w-8">
                    <input type="checkbox" className="h-4 w-4 cursor-pointer" checked={allVisibleSelected} onChange={toggleAllVisible} aria-label="Select all" title="Select all shown" />
                  </TableHead>
                )}
                <TableHead>Item</TableHead>
                <TableHead>Unit</TableHead>
                <TableHead>Location</TableHead>
                <TableHead className="text-right">On hand</TableHead>
                <TableHead className="text-right">Reserved</TableHead>
                <TableHead className="text-right">Available</TableHead>
                <TableHead className="text-right">Reorder at</TableHead>
                {showPrices && <TableHead className="text-right">Unit cost</TableHead>}
                {showSell && <TableHead className="text-right">Sell price</TableHead>}
                {showPrices && <TableHead className="text-right">Value</TableHead>}
                <TableHead>Status</TableHead>
                {(canManage || canEditPrices || canProposeEdit) && <TableHead className="text-right">Action</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {groups.map((g) => (
                <Fragment key={g.key || "all"}>
                  {group !== "none" && (
                    <TableRow className="bg-muted/40">
                      <TableCell colSpan={cols} className="py-1.5">
                        <span className="text-sm font-semibold">{g.key || "—"}</span>
                        <span className="ml-2 text-xs text-muted-foreground">{g.rows.length} item{g.rows.length === 1 ? "" : "s"}{showPrices ? ` · ${peso(g.rows.reduce((a, r) => a + r.value, 0))}` : ""}</span>
                      </TableCell>
                    </TableRow>
                  )}
                  {g.rows.map((it) => <StockRow key={it.id} item={it} canManage={canManage} canProposeEdit={canProposeEdit} chainNote={chainNote} showPrices={showPrices} showSellPrice={showSellPrice} canEditPrices={canEditPrices} canEditStockRecord={canEditStockRecord} locations={locations} scanTarget={scanTarget} scanNonce={scanNonce} pending={pendingByItem[it.id] ?? []} selectable={selectable} selected={selected.has(it.id)} onToggle={() => toggleOne(it.id)} />)}
                </Fragment>
              ))}
            </TableBody>
          </Table>
        </div>
          )}
          </div>
        </div>
      )}
    </div>
  );
}
