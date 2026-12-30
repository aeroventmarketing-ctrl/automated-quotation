"use client";

import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { formatCurrency } from "@/lib/utils";
import { poLineAmount, type EwtMode, type POLine } from "@/lib/purchase-order";
import { type PRStatus } from "@/lib/purchasing";
import {
  canRaiseAt,
  replaceFigures,
  suggestPaid,
  MODE_LABEL,
  MONEY_LABEL,
  PAID_LABEL,
  type PaidState,
  type PoReplacement,
  type ReplaceMode,
} from "@/lib/po-replacement";
import { raiseReplacement, decideReplacement, withdrawReplacement, settleReplacementMoney } from "./po-replacement-actions";

/**
 * "Item not available" on a budgeted PO (lib/po-replacement): report the lines
 * the supplier can't supply, propose the replacement (another supplier, or
 * another item from the same one), the Payment Approver / an admin approves it
 * with the money shown, and Accounting closes out the money.
 */

export interface ReplaceSupplierOpt {
  company: string;
  attention: string;
  address: string;
  ewt: boolean;
  remarks: string;
}

interface Ctx {
  cases: PoReplacement[];
  canRaise: boolean;
  canDecide: boolean;
  canSettle: boolean;
  viewerId: string;
  admin: boolean;
  suppliers: ReplaceSupplierOpt[];
}
const ReplacementContext = createContext<Ctx | null>(null);

export function ReplacementProvider({ children, ...value }: Ctx & { children: ReactNode }) {
  return <ReplacementContext.Provider value={value}>{children}</ReplacementContext.Provider>;
}

const peso = (n: number) => formatCurrency(n, "PHP");
const when = (iso: string) => new Date(iso).toLocaleString("en-PH", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });

interface PoView {
  poNumber: string;
  supplier: string;
  lines: POLine[];
  ewtPct: number;
  ewtMode: EwtMode;
  ewtAmount: number;
}

/** On a PO card: its replacements, the link back to the original, and the button to raise one. */
export function ReplacementPanel({ prId, status, po, hasCheck }: { prId: string; status: PRStatus; po: PoView; hasCheck: boolean }) {
  const ctx = useContext(ReplacementContext);
  const [open, setOpen] = useState(false);
  if (!ctx) return null;
  const mine = ctx.cases.filter((c) => c.prId === prId && c.status !== "withdrawn");
  const origin = ctx.cases.find((c) => c.newPrId === prId);
  const waiting = mine.some((c) => c.status === "proposed");
  const raisable = ctx.canRaise && canRaiseAt(status) && !waiting;
  if (!mine.length && !origin && !raisable) return null;

  return (
    <div className="basis-full space-y-2" data-testid="po-replacement">
      {origin && (
        <div className="rounded-md border border-sky-300 bg-sky-50 px-3 py-2 text-xs text-sky-900">
          <span className="font-semibold">Replacement PO</span> for{" "}
          <a className="font-semibold underline" href={`/purchasing?req=${origin.prId}`}>{origin.poNumber}</a> ({origin.originalSupplier}) —{" "}
          {origin.removed.map((r) => r.line.description).join(", ")} not available: {origin.reason}.
          {origin.paid === "cash_released" && " Bought with the cash already released for the original PO."}
        </div>
      )}
      {mine.map((c) => <CaseCard key={c.id} c={c} />)}
      {raisable && !open && (
        <div className="flex justify-end">
          <button type="button" onClick={() => setOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-md border border-amber-500 px-3 py-1.5 text-xs font-semibold text-amber-700 transition-colors hover:bg-amber-50">
            <AlertTriangle className="h-3.5 w-3.5" /> Item not available
          </button>
        </div>
      )}
      {raisable && open && <RaiseForm prId={prId} status={status} po={po} hasCheck={hasCheck} onClose={() => setOpen(false)} />}
    </div>
  );
}

type Row = { description: string; qty: string; unit: string; unitPrice: string };
const blank = (): Row => ({ description: "", qty: "", unit: "", unitPrice: "" });

function RaiseForm({ prId, status, po, hasCheck, onClose }: { prId: string; status: PRStatus; po: PoView; hasCheck: boolean; onClose: () => void }) {
  const ctx = useContext(ReplacementContext)!;
  const router = useRouter();
  const [picked, setPicked] = useState<number[]>([]);
  const [mode, setMode] = useState<ReplaceMode>("other_supplier");
  const [paid, setPaid] = useState<PaidState>(suggestPaid(status, hasCheck));
  const [reason, setReason] = useState("");
  const [rows, setRows] = useState<Row[]>([blank()]);
  const [company, setCompany] = useState("");
  const [attention, setAttention] = useState("");
  const [address, setAddress] = useState("");
  const [ewtPct, setEwtPct] = useState("1");
  const [remarks, setRemarks] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const listId = useMemo(() => `rep-sup-${prId}`, [prId]);

  const lines: POLine[] = rows.filter((r) => r.description.trim()).map((r) => ({ ...r, unitPrice: r.unitPrice.replace(/,/g, "") }));
  const ewt = mode === "same_supplier" ? { ewtPct: po.ewtPct, ewtMode: po.ewtMode, ewtAmount: po.ewtAmount } : { ewtPct: Number(ewtPct) || 0, ewtMode: "percent" as const, ewtAmount: 0 };
  const f = picked.length ? replaceFigures(po, picked, mode, { lines, ...ewt }) : null;

  function pickSupplier(name: string) {
    setCompany(name);
    const s = ctx.suppliers.find((x) => x.company.toLowerCase() === name.trim().toLowerCase());
    if (s) {
      setAttention(s.attention);
      setAddress(s.address);
      setEwtPct(s.ewt ? "1" : "0");
      if (s.remarks) setRemarks(s.remarks);
    }
  }

  // Prefill a substitute line from the unavailable one (same qty and unit).
  function toggle(i: number) {
    const next = picked.includes(i) ? picked.filter((x) => x !== i) : [...picked, i].sort((a, b) => a - b);
    setPicked(next);
    if (!picked.includes(i) && rows.length === 1 && !rows[0].description) {
      const l = po.lines[i];
      setRows([{ description: l.description, qty: l.qty, unit: l.unit, unitPrice: "" }]);
    }
  }

  async function submit() {
    setBusy(true);
    setErr(null);
    const r = await raiseReplacement({
      prId,
      removedIdx: picked,
      mode,
      paid,
      reason,
      lines,
      supplier: mode === "other_supplier" ? { company, attention, address } : undefined,
      ewtPct: Number(ewtPct) || 0,
      ewtMode: "percent",
      ewtAmount: 0,
      remarks,
    }).catch((e) => ({ ok: false as const, error: e instanceof Error ? e.message : "Failed" }));
    setBusy(false);
    if (!r.ok) return setErr(r.error);
    router.refresh();
    onClose();
  }

  return (
    <div className="space-y-3 rounded-md border border-amber-300 bg-amber-50/60 p-3 text-xs" data-testid="replacement-form">
      <div className="font-semibold">Item not available — {po.poNumber} ({po.supplier})</div>

      <div className="space-y-1">
        <div className="font-medium text-muted-foreground">1. Which item(s) can&apos;t the supplier give?</div>
        {po.lines.map((l, i) => (
          <label key={i} className="flex items-center gap-2">
            <input type="checkbox" checked={picked.includes(i)} onChange={() => toggle(i)} aria-label={`Not available: ${l.description}`} />
            <span>{l.description}</span>
            <span className="text-muted-foreground">· {l.qty} {l.unit} · {peso(poLineAmount(l))}</span>
          </label>
        ))}
        <Input className="h-8" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="What the supplier said (e.g. out of stock until March)" aria-label="Reason" maxLength={300} />
      </div>

      <div className="space-y-1">
        <div className="font-medium text-muted-foreground">2. What will we do instead?</div>
        {(["other_supplier", "same_supplier"] as const).map((m) => (
          <label key={m} className="flex items-center gap-2">
            <input type="radio" name={`mode-${prId}`} checked={mode === m} onChange={() => setMode(m)} />
            {MODE_LABEL[m]}
          </label>
        ))}
        {mode === "other_supplier" && (
          <div className="grid gap-2 sm:grid-cols-[2fr_1fr_2fr_110px]">
            <Input className="h-8" list={listId} value={company} onChange={(e) => pickSupplier(e.target.value)} placeholder="Other supplier" aria-label="Other supplier" />
            <datalist id={listId}>{ctx.suppliers.map((s) => <option key={s.company} value={s.company} />)}</datalist>
            <Input className="h-8" value={attention} onChange={(e) => setAttention(e.target.value)} placeholder="Attention" aria-label="Attention" />
            <Input className="h-8" value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Address" aria-label="Address" />
            <label className="flex items-center gap-1"><span className="whitespace-nowrap text-muted-foreground">EWT %</span>
              <Input className="h-8" value={ewtPct} onChange={(e) => setEwtPct(e.target.value)} aria-label="EWT %" inputMode="decimal" /></label>
          </div>
        )}
        <div className="space-y-1">
          {rows.map((r, i) => (
            <div key={i} className="grid gap-2 sm:grid-cols-[3fr_1fr_1fr_1fr_auto]">
              <Input className="h-8" value={r.description} onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, description: e.target.value } : x)))} placeholder={mode === "same_supplier" ? "Substitute item" : "Item to buy"} aria-label="Replacement item" />
              <Input className="h-8" value={r.qty} onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, qty: e.target.value } : x)))} placeholder="Qty" aria-label="Replacement qty" inputMode="decimal" />
              <Input className="h-8" value={r.unit} onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, unit: e.target.value } : x)))} placeholder="Unit" aria-label="Replacement unit" />
              <Input className="h-8 text-right" value={r.unitPrice} onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, unitPrice: e.target.value } : x)))} placeholder="Unit price" aria-label="Replacement unit price" inputMode="decimal" />
              <Button size="sm" variant="ghost" className="h-8 px-2" onClick={() => setRows(rows.length > 1 ? rows.filter((_, j) => j !== i) : [blank()])} title="Remove line"><Trash2 className="h-3.5 w-3.5" /></Button>
            </div>
          ))}
          <Button size="sm" variant="outline" className="h-7" onClick={() => setRows([...rows, blank()])}><Plus className="mr-1 h-3.5 w-3.5" /> Add line</Button>
          {mode === "same_supplier" && <p className="text-[11px] text-muted-foreground">Leave the lines empty to just take the item off the PO.</p>}
        </div>
        {mode === "other_supplier" && (
          <Input className="h-8" value={remarks} onChange={(e) => setRemarks(e.target.value)} placeholder="Payment terms / remarks for the Replacement PO" aria-label="Replacement remarks" />
        )}
      </div>

      <div className="space-y-1">
        <div className="font-medium text-muted-foreground">3. Where is the payment for {po.poNumber} now?</div>
        {(["not_released", "cash_released", "check_issued"] as const).map((p) => (
          <label key={p} className="flex items-center gap-2">
            <input type="radio" name={`paid-${prId}`} checked={paid === p} onChange={() => setPaid(p)} />
            {PAID_LABEL[p]}
          </label>
        ))}
      </div>

      {f && <Figures f={f} mode={mode} paid={paid} poNumber={po.poNumber} />}

      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" className="h-8" disabled={busy || !picked.length || !reason.trim()} onClick={submit}>{busy ? "Sending…" : "Send to the Payment Approver"}</Button>
        <Button size="sm" variant="ghost" className="h-8" disabled={busy} onClick={onClose}>Cancel</Button>
        {err && <span className="text-destructive">{err}</span>}
      </div>
    </div>
  );
}

function Figures({ f, mode, paid, poNumber }: { f: ReturnType<typeof replaceFigures>; mode: ReplaceMode; paid: PaidState; poNumber: string }) {
  const d = f.difference;
  return (
    <div className="grid gap-x-4 gap-y-0.5 rounded border bg-background p-2 sm:grid-cols-2" data-testid="replacement-figures">
      <span>Not available (freed): <b>{peso(f.freed)}</b></span>
      <span>Replacement: <b>{peso(f.newNet)}</b></span>
      <span>{poNumber} goes from {peso(f.oldNet)} to <b>{peso(f.originalAfter)}</b></span>
      <span className={d > 0.005 ? "font-semibold text-destructive" : d < -0.005 ? "font-semibold text-emerald-700" : ""}>
        {d > 0.005 ? `${peso(d)} more than budgeted` : d < -0.005 ? `${peso(-d)} less than budgeted` : "Same as budgeted"}
      </span>
      <span className="text-muted-foreground sm:col-span-2">
        {paid === "not_released"
          ? mode === "other_supplier" ? "The original voucher follows the smaller PO; the Replacement PO gets its own voucher." : "The voucher follows the revised PO."
          : paid === "cash_released"
            ? d > 0.005 ? "A top-up is released to the Purchaser before buying." : d < -0.005 ? "The excess cash is returned to Accounting." : "The cash already released covers it."
            : `The check to the original supplier is voided / replaced${f.originalAfter > 0 ? ` with one for ${peso(f.originalAfter)}` : ""}.${mode === "other_supplier" ? " The Replacement PO gets its own check." : ""}`}
      </span>
    </div>
  );
}

function CaseCard({ c }: { c: PoReplacement }) {
  const ctx = useContext(ReplacementContext)!;
  const router = useRouter();
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const f = { oldNet: c.oldNet, freed: c.freed, newNet: c.newNet, difference: Math.round((c.newNet - c.freed) * 100) / 100, originalAfter: c.mode === "same_supplier" ? c.oldNet - c.freed + c.newNet : c.oldNet - c.freed };

  async function run(p: Promise<{ ok: boolean; error?: string }>) {
    setBusy(true);
    setErr(null);
    const r = await p.catch((e) => ({ ok: false, error: e instanceof Error ? e.message : "Failed" }));
    setBusy(false);
    if (!r.ok) return setErr(r.error ?? "Failed");
    setNote("");
    router.refresh();
  }

  const badge =
    c.status === "proposed" ? <Badge variant="warning">Item not available — awaiting approval</Badge>
    : c.status === "approved" ? <Badge variant="success">{c.mode === "same_supplier" ? `Revision ${c.revision ?? 1} approved` : `Replaced by ${c.newPoNumber}`}</Badge>
    : <Badge variant="destructive">Replacement turned down</Badge>;

  return (
    <div className="space-y-1.5 rounded-md border border-amber-300 bg-amber-50/40 p-3 text-xs" data-testid="replacement-case">
      <div className="flex flex-wrap items-center gap-2">
        {badge}
        <span className="text-muted-foreground">{MODE_LABEL[c.mode]} · raised by {c.raised.byName} ({c.raised.role}), {when(c.raised.at)}</span>
      </div>
      <div>
        <span className="text-muted-foreground">Not available: </span>
        {c.removed.map((r, i) => (
          <span key={i} className="mr-2 line-through decoration-destructive">{r.line.description} x {r.line.qty}</span>
        ))}
        <span className="text-muted-foreground">— {c.reason}</span>
      </div>
      {c.lines.length > 0 && (
        <div>
          <span className="text-muted-foreground">{c.mode === "same_supplier" ? "Substitute: " : `From ${c.supplier?.company}: `}</span>
          {c.lines.map((l, i) => (
            <span key={i} className="mr-2 font-medium">{l.description} x {l.qty} {l.unit} @ {peso(Number(l.unitPrice) || 0)}</span>
          ))}
          {c.newPrId && <a className="font-semibold text-primary underline" href={`/purchasing?req=${c.newPrId}`}>Open {c.newPoNumber}</a>}
        </div>
      )}
      <div className="text-muted-foreground">Payment: {PAID_LABEL[c.paid]}</div>
      <Figures f={f} mode={c.mode} paid={c.paid} poNumber={c.poNumber} />
      {c.decision && c.status !== "proposed" && (
        <div className="text-muted-foreground">
          {c.status === "approved" ? "Approved" : "Turned down"} by {c.decision.byName} ({c.decision.role}), {when(c.decision.at)}{c.decision.note ? ` — ${c.decision.note}` : ""}
        </div>
      )}

      {c.status === "approved" && (c.money ?? []).map((m, i) => (
        <div key={i} className="flex flex-wrap items-center gap-2 rounded border bg-background px-2 py-1.5">
          {m.done ? (
            <span className="text-emerald-700">✓ {MONEY_LABEL[m.kind].done} — {peso(m.amount)} · {m.done.byName}, {when(m.done.at)}{m.done.note ? ` — ${m.done.note}` : ""}</span>
          ) : (
            <>
              <span className="font-semibold text-amber-800">
                {MONEY_LABEL[m.kind].todo}: {peso(m.amount)}
                {m.kind === "check_void" && (m.reissue ?? 0) > 0 ? ` — then a new check for ${peso(m.reissue ?? 0)}` : ""}
              </span>
              {ctx.canSettle && (
                <>
                  <Input className="h-7 w-64" value={note} onChange={(e) => setNote(e.target.value)} placeholder={m.kind === "check_void" ? "Voided / new check no. / credit memo (required)" : "Note (optional)"} aria-label="Money note" />
                  <Button size="sm" className="h-7" disabled={busy || (m.kind === "check_void" && !note.trim())} onClick={() => run(settleReplacementMoney(c.id, i, note))}>Mark {MONEY_LABEL[m.kind].done.toLowerCase()}</Button>
                </>
              )}
            </>
          )}
        </div>
      ))}

      {c.status === "proposed" && (
        <div className="flex flex-wrap items-center gap-2">
          {ctx.canDecide && (
            <>
              <Input className="h-8 w-64" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Note (required to turn down)" aria-label="Decision note" />
              <Button size="sm" className="h-8" disabled={busy} onClick={() => run(decideReplacement(c.id, true, note))}>Approve replacement</Button>
              <Button size="sm" variant="outline" className="h-8 text-destructive" disabled={busy || !note.trim()} onClick={() => run(decideReplacement(c.id, false, note))}>Turn down</Button>
            </>
          )}
          {!ctx.canDecide && <span className="text-muted-foreground">Waiting for the Payment Approver or an admin.</span>}
          {(ctx.admin || c.raised.byId === ctx.viewerId) && (
            <Button size="sm" variant="ghost" className="h-8" disabled={busy} onClick={() => run(withdrawReplacement(c.id))}>Withdraw</Button>
          )}
        </div>
      )}
      {err && <p className="text-destructive">{err}</p>}
    </div>
  );
}
