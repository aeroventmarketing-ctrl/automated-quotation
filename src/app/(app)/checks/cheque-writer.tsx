"use client";

import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, ChevronRight, Download, Pencil, PenLine, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatCurrency } from "@/lib/utils";
import { addDaysYmd, chequeWords, termsDays, type WrittenCheque } from "@/lib/cheque";
import { saveCheque, deleteCheque, forgetPayee, type ChequeInput } from "./cheque-actions";

/**
 * The check writer (lib/cheque, lib/excel/cheque-xlsx). The operator types the
 * payee and the amount; the words fill themselves in; Save keeps the check and
 * downloads the owner's check workbook, filled in, to print on the check.
 */

const todayManila = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());

const fmtDate = (ymd: string) => {
  const [y, m, d] = ymd.split("-").map(Number);
  return y && m && d ? new Date(y, m - 1, d).toLocaleDateString("en-PH", { month: "short", day: "numeric", year: "numeric" }) : "—";
};

const download = (id: string) => {
  window.location.href = `/checks/cheque/${id}/xlsx`;
};

export function ChequeForm({
  initial,
  payees,
  hint,
  onDone,
  onCancel,
}: {
  initial: ChequeInput;
  payees: string[];
  /** A line under the date, e.g. "today + 30 days (the supplier's terms)". */
  hint?: string;
  onDone?: () => void;
  onCancel: () => void;
}) {
  const router = useRouter();
  const [payee, setPayee] = useState(initial.payee);
  const [checkNo, setCheckNo] = useState(initial.checkNo);
  const [date, setDate] = useState(initial.dateYMD);
  const [amount, setAmount] = useState(initial.amount > 0 ? initial.amount.toFixed(2) : "");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const n = Number(amount.replace(/,/g, ""));
  const words = n > 0 ? chequeWords(n) : "";
  const listId = useMemo(() => `payees-${Math.random().toString(36).slice(2)}`, []);

  async function save(andDownload: boolean) {
    setBusy(true);
    setErr(null);
    const r = await saveCheque({ ...initial, payee, checkNo, dateYMD: date, amount: n }).catch((e) => ({ ok: false as const, error: e instanceof Error ? e.message : "Failed" }));
    setBusy(false);
    if (!r.ok) return setErr(r.error);
    if (andDownload) download(r.id);
    router.refresh();
    onDone?.();
  }

  return (
    <div className="space-y-2 rounded-md border border-primary/30 bg-primary/5 p-3 text-xs" data-testid="cheque-form">
      <div className="grid gap-2 sm:grid-cols-[2fr_1fr_1fr_1fr]">
        <label className="space-y-0.5">
          <span className="font-medium text-muted-foreground">Pay to the order of</span>
          <Input className="h-8" list={listId} value={payee} onChange={(e) => setPayee(e.target.value)} placeholder="Payee name" aria-label="Payee" maxLength={120} />
          <datalist id={listId}>{payees.map((p) => <option key={p} value={p} />)}</datalist>
        </label>
        <label className="space-y-0.5">
          <span className="font-medium text-muted-foreground">Check no.</span>
          <Input className="h-8" value={checkNo} onChange={(e) => setCheckNo(e.target.value)} placeholder="e.g. 0012345" aria-label="Check number" maxLength={40} />
        </label>
        <label className="space-y-0.5">
          <span className="font-medium text-muted-foreground">Check date</span>
          <Input className="h-8" type="date" value={date} onChange={(e) => setDate(e.target.value)} aria-label="Check date" />
        </label>
        <label className="space-y-0.5">
          <span className="font-medium text-muted-foreground">Amount (₱)</span>
          <Input className="h-8 text-right tabular-nums" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0.00" aria-label="Amount" />
        </label>
      </div>
      {hint && <p className="text-[11px] text-muted-foreground">{hint}</p>}
      <div className="rounded border bg-background px-2 py-1.5">
        <span className="text-[11px] text-muted-foreground">Amount in words: </span>
        <span className="font-semibold" data-testid="cheque-words">{words || "—"}</span>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" className="h-8" disabled={busy || !payee.trim() || !(n > 0) || !date} onClick={() => save(true)}>
          <Download className="mr-1 h-3.5 w-3.5" /> {busy ? "Saving…" : "Save & download check"}
        </Button>
        <Button size="sm" variant="outline" className="h-8" disabled={busy || !payee.trim() || !(n > 0) || !date} onClick={() => save(false)}>Save</Button>
        <Button size="sm" variant="ghost" className="h-8" disabled={busy} onClick={onCancel}>Cancel</Button>
        {err && <span className="text-destructive">{err}</span>}
      </div>
    </div>
  );
}

/** Saved checks: edit, download again, remove. */
export function ChequeList({ cheques, payees, showPo = true }: { cheques: WrittenCheque[]; payees: string[]; showPo?: boolean }) {
  const router = useRouter();
  const [editing, setEditing] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  if (cheques.length === 0) return null;

  async function remove(c: WrittenCheque) {
    if (!window.confirm(`Remove the check to ${c.payee}${c.checkNo ? ` (#${c.checkNo})` : ""}?`)) return;
    const r = await deleteCheque(c.id);
    if (!r.ok) return setErr(r.error);
    router.refresh();
  }

  return (
    <div className="space-y-1.5" data-testid="cheque-list">
      {cheques.map((c) =>
        editing === c.id ? (
          <ChequeForm key={c.id} initial={{ id: c.id, payee: c.payee, checkNo: c.checkNo, dateYMD: c.dateYMD, amount: c.amount }} payees={payees} onDone={() => setEditing(null)} onCancel={() => setEditing(null)} />
        ) : (
          <div key={c.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-md border px-2.5 py-1.5 text-xs">
            <span className="tabular-nums text-muted-foreground">{fmtDate(c.dateYMD)}</span>
            {c.checkNo && <span className="font-mono">#{c.checkNo}</span>}
            <span className="font-semibold">{c.payee}</span>
            <span className="font-semibold tabular-nums">{formatCurrency(c.amount, "PHP")}</span>
            {showPo && c.poNumber && <span className="text-muted-foreground">{c.poNumber}</span>}
            <span className="basis-full text-[11px] text-muted-foreground">
              {c.words} · written by {c.byName || "—"}
              {c.editedByName ? ` · edited by ${c.editedByName}` : ""}
            </span>
            <span className="ml-auto flex items-center gap-1">
              <Button size="sm" variant="outline" className="h-7 px-2" onClick={() => download(c.id)} title="Download the check to print"><Download className="h-3.5 w-3.5" /></Button>
              <Button size="sm" variant="outline" className="h-7 px-2" onClick={() => setEditing(c.id)} title="Edit"><Pencil className="h-3.5 w-3.5" /></Button>
              <Button size="sm" variant="outline" className="h-7 px-2 text-destructive" onClick={() => remove(c)} title="Remove"><Trash2 className="h-3.5 w-3.5" /></Button>
            </span>
          </div>
        ),
      )}
      {err && <p className="text-xs text-destructive">{err}</p>}
    </div>
  );
}

// --- On the Purchasing page's PO cards (Approved / Budgeted) ---------------------------

const ChequeContext = createContext<{ active: boolean; byPr: Record<string, WrittenCheque[]>; payees: string[] }>({ active: false, byPr: {}, payees: [] });

/**
 * Who may write checks on this page, the checks already written per PO, and the
 * payees — provided once by the Purchasing workspace. No provider (the order
 * page, Requisitions) → no button.
 */
export function ChequeProvider({ active, cheques, payees, children }: { active: boolean; cheques: WrittenCheque[]; payees: string[]; children: ReactNode }) {
  const byPr = useMemo(() => {
    const m: Record<string, WrittenCheque[]> = {};
    for (const c of cheques) if (c.prId) (m[c.prId] ??= []).push(c);
    return m;
  }, [cheques]);
  return <ChequeContext.Provider value={{ active, byPr, payees }}>{children}</ChequeContext.Provider>;
}

/**
 * "Write check" on a PO: the supplier as payee, the check date today + the
 * supplier's terms (read from the PO's payment terms), the PO's net after EWT —
 * all editable. The checks written for the PO list underneath.
 */
export function WriteCheckButton({ prId, poNumber, supplier, net, termsText }: { prId: string; poNumber: string; supplier: string; net: number; termsText?: string }) {
  const { active, byPr, payees } = useContext(ChequeContext);
  const [open, setOpen] = useState(false);
  if (!active) return null;
  const written = byPr[prId] ?? [];
  const days = termsDays(termsText);
  const today = todayManila();
  return (
    <div className="basis-full space-y-1.5" data-testid="write-check">
      {!open && (
        <div className="flex justify-end">
          <button type="button" onClick={() => setOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#ED1C24] px-3 py-1.5 text-xs font-semibold text-[#ED1C24] transition-colors hover:bg-[#ED1C24]/10">
            <PenLine className="h-3.5 w-3.5" /> Write check
          </button>
        </div>
      )}
      {open && (
        <ChequeForm
          initial={{ payee: supplier, checkNo: "", dateYMD: addDaysYmd(today, days), amount: Math.round(net * 100) / 100, prId, poNumber }}
          payees={payees}
          hint={days > 0 ? `Check date = today + ${days} days (the supplier's terms: "${termsText}"). Change it if needed.` : "No terms in days on this PO — the check is dated today. Change it if needed."}
          onDone={() => setOpen(false)}
          onCancel={() => setOpen(false)}
        />
      )}
      {written.length > 0 && <ChequeList cheques={written} payees={payees} showPo={false} />}
    </div>
  );
}

// --- On Check Monitoring: any payee -------------------------------------------------

export function ChequeWriterPanel({ cheques, payees, savedPayees }: { cheques: WrittenCheque[]; payees: string[]; savedPayees: string[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  // Written checks start hidden — the owner: "standard view is hidden".
  const [showList, setShowList] = useState(false);
  const shown = q.trim() ? cheques.filter((c) => `${c.payee} ${c.checkNo} ${c.poNumber ?? ""}`.toLowerCase().includes(q.trim().toLowerCase())) : cheques;

  async function forget(name: string) {
    if (!window.confirm(`Forget the payee "${name}"?`)) return;
    await forgetPayee(name);
    router.refresh();
  }

  return (
    <section className="space-y-2 rounded-lg border p-4" data-testid="cheque-writer">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold">Check writer</h2>
          <p className="text-xs text-muted-foreground">
            Write a check to anyone — a supplier or a new payee. Type the name and the amount; the words fill in. Save to keep it here
            (edit or print it again any time) and download it on the check template.
          </p>
        </div>
        {!open && (
          <Button size="sm" onClick={() => setOpen(true)}><PenLine className="mr-1 h-4 w-4" /> Write a check</Button>
        )}
      </div>
      {open && (
        <ChequeForm initial={{ payee: "", checkNo: "", dateYMD: todayManila(), amount: 0 }} payees={payees} onDone={() => setOpen(false)} onCancel={() => setOpen(false)} />
      )}
      {savedPayees.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <span className="text-muted-foreground">Saved payees:</span>
          {savedPayees.map((p) => (
            <span key={p} className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5">
              {p}
              <button type="button" onClick={() => forget(p)} title="Forget this payee" className="text-muted-foreground hover:text-destructive"><X className="h-3 w-3" /></button>
            </span>
          ))}
        </div>
      )}
      {cheques.length > 0 && (
        <>
          <div className="flex items-center justify-between gap-2 pt-1">
            <button type="button" onClick={() => setShowList((v) => !v)} aria-expanded={showList}
              className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground">
              {showList ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
              Written checks ({cheques.length}) · {showList ? "Hide" : "Show"}
            </button>
            {showList && (
              <Input className="h-8 w-56" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search payee, check no., PO" aria-label="Search written checks" />
            )}
          </div>
          {showList && <ChequeList cheques={shown} payees={payees} />}
        </>
      )}
    </section>
  );
}
