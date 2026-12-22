"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Camera, Paperclip, Pencil, Plus, Trash2, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { UploadLink } from "@/components/upload-link";
import { uploadDocument } from "@/lib/client-upload";
import { formatCurrency, formatDate } from "@/lib/utils";
import { photosByLine } from "@/lib/cash-request-extras";
import { supplierPaymentTotals, type SupplierPayment, type SupplierPaymentProof } from "@/lib/supplier-payments";
import type { CashRequestRow } from "@/lib/cash-request-row";
import {
  addCashSupplierPayment, attachCashLinePhotos, removeCashLinePhoto, removeCashSupplierPayment, updateCashSupplierPayment,
} from "./extras-actions";

const peso = (n: number) => "₱" + new Intl.NumberFormat("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);
const todayYMD = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila" }).format(new Date());
const BASE = "/api/cash-uploads";

type Photo = CashRequestRow["photos"][number];

function PhotoLinks({ id, photos, onErr }: { id: string; photos: Photo[]; onErr: (e: string | null) => void }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  if (photos.length === 0) return null;
  return (
    <span className="inline-flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
      {photos.map((p) => (
        <span key={p.id} title={`Attached by ${p.byName}`}>
          <UploadLink
            doc={p}
            base={BASE}
            size="xs"
            busy={busy === p.id}
            onRemove={p.canRemove ? async () => {
              if (!window.confirm(`Remove photo "${p.name}"?`)) return;
              setBusy(p.id); onErr(null);
              const r = await removeCashLinePhoto(id, p.id).catch(() => ({ ok: false as const, error: "Couldn't remove it." }));
              setBusy(null);
              if (!r.ok) onErr(r.error); else router.refresh();
            } : undefined}
          />
        </span>
      ))}
    </span>
  );
}

function AttachButton({ id, line, onErr }: { id: string; line: number; onErr: (e: string | null) => void }) {
  const router = useRouter();
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  async function pick(files: FileList | null) {
    const list = [...(files ?? [])];
    if (ref.current) ref.current.value = "";
    if (list.length === 0) return;
    setBusy(true); onErr(null);
    try {
      const docs = [];
      for (const f of list) docs.push(await uploadDocument(BASE, f, { cashRequestId: id }));
      const r = await attachCashLinePhotos(id, line, docs);
      if (!r.ok) onErr(r.error); else router.refresh();
    } catch (e) {
      onErr(e instanceof Error ? e.message : "Upload failed.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <label className={`inline-flex cursor-pointer items-center gap-1 text-[11px] font-medium text-primary hover:underline ${busy ? "pointer-events-none opacity-60" : ""}`} title="Attach a photo to this row">
      <Camera className="h-3.5 w-3.5" /> {busy ? "Uploading…" : "Photo"}
      <input ref={ref} type="file" accept="image/*,application/pdf" multiple className="hidden" disabled={busy} onChange={(e) => pick(e.target.files)} aria-label="Attach a photo to this row" />
    </label>
  );
}

/**
 * The request's rows — each breakdown line (or the purpose, when there is none)
 * with its photos (name · 👁 view · download) and, for those who may, a Photo
 * button to attach more.
 */
export function CashRowsWithPhotos({ r }: { r: CashRequestRow }) {
  const [err, setErr] = useState<string | null>(null);
  const { rows, other } = photosByLine(r.photos, r.lines.length);
  const showPurposeRow = r.lines.length === 0 && (r.canAddExtras || rows[0].length > 0);
  if (r.lines.length === 0 && !showPurposeRow && other.length === 0) return null;
  return (
    <div className="mt-2 space-y-1 text-xs text-muted-foreground" data-testid="cash-rows">
      {r.lines.length > 0 ? (
        <ul className="space-y-1">
          {r.lines.map((l, i) => (
            <li key={i}>
              <div className="flex justify-between gap-2">
                <span className="flex flex-wrap items-center gap-x-2">
                  <span>{l.description || `Line ${i + 1}`}</span>
                  {r.canAddExtras && <AttachButton id={r.id} line={i} onErr={setErr} />}
                </span>
                <span className="tabular-nums">{peso(l.amount)}</span>
              </div>
              {rows[i].length > 0 && <div className="pl-3"><PhotoLinks id={r.id} photos={rows[i]} onErr={setErr} /></div>}
            </li>
          ))}
        </ul>
      ) : showPurposeRow && (
        <div className="flex flex-wrap items-center gap-x-2">
          <span>Photos for this request:</span>
          <PhotoLinks id={r.id} photos={rows[0]} onErr={setErr} />
          {r.canAddExtras && <AttachButton id={r.id} line={0} onErr={setErr} />}
        </div>
      )}
      {other.length > 0 && (
        <div className="flex flex-wrap items-center gap-x-2">
          <span title={other.map((p) => p.lineText).join(", ")}>Photos of rows since removed:</span>
          <PhotoLinks id={r.id} photos={other} onErr={setErr} />
        </div>
      )}
      {err && <p className="text-destructive">{err}</p>}
    </div>
  );
}

/**
 * "Payments to supplier" on a Cash Request — the same box as on a PO: date,
 * amount, note and proof per payment, Paid / Balance against the request's
 * amount. The requestor and finance roles add and correct; an admin deletes.
 */
export function CashSupplierPayments({ r }: { r: CashRequestRow }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(todayYMD());
  const [note, setNote] = useState("");
  const [proof, setProof] = useState<SupplierPaymentProof | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const payments = r.payments;
  const canEdit = r.canAddExtras;
  const canDelete = r.admin && r.canAddExtras;
  const t = supplierPaymentTotals(payments, r.amount);

  if (!canEdit && payments.length === 0) return null;

  async function pickFile(f: File | undefined) {
    if (!f) return;
    setBusy("upload"); setErr(null);
    try {
      const doc = await uploadDocument(BASE, f, { cashRequestId: r.id });
      setProof({ path: doc.path, name: doc.name, uploadedAt: doc.uploadedAt });
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Upload failed.");
    } finally {
      setBusy(null);
      if (fileRef.current) fileRef.current.value = "";
    }
  }
  function startAdd() {
    setEditingId(null); setAmount(""); setNote(""); setProof(null); setDate(todayYMD()); setErr(null); setOpen(true);
  }
  function startEdit(p: SupplierPayment) {
    setEditingId(p.id); setAmount(String(p.amount)); setDate(p.date); setNote(p.note ?? ""); setProof(p.proof ?? null); setErr(null); setOpen(true);
  }
  async function save() {
    setBusy("save"); setErr(null);
    const body = { amount: Number(amount), date, note, proof };
    const res = await (editingId ? updateCashSupplierPayment(r.id, editingId, body) : addCashSupplierPayment(r.id, body))
      .catch(() => ({ ok: false as const, error: "Couldn't save the payment." }));
    setBusy(null);
    if (!res.ok) { setErr(res.error); return; }
    setOpen(false); setEditingId(null);
    router.refresh();
  }
  async function remove(p: SupplierPayment) {
    if (!window.confirm(`Delete the ${formatCurrency(p.amount, "PHP")} payment of ${formatDate(p.date)}? This can't be undone.`)) return;
    setBusy(p.id); setErr(null);
    const res = await removeCashSupplierPayment(r.id, p.id).catch(() => ({ ok: false as const, error: "Couldn't delete it." }));
    setBusy(null);
    if (!res.ok) setErr(res.error); else router.refresh();
  }

  return (
    <div className="mt-2 rounded-md border bg-muted/20 p-2 text-xs" data-testid="cash-supplier-payments">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 font-medium">
          <Wallet className="h-3.5 w-3.5 text-muted-foreground" /> Payments to supplier
          {payments.length > 0 && <span className="font-normal text-muted-foreground">({payments.length})</span>}
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 tabular-nums">
          <span>Paid <b>{formatCurrency(t.paid, "PHP")}</b>{t.pct != null && t.paid > 0 ? ` · ${t.pct}%` : ""}</span>
          {t.over > 0
            ? <span className="font-medium text-red-700 dark:text-red-400">Overpaid {formatCurrency(t.over, "PHP")}</span>
            : <span className={t.balance === 0 ? "font-medium text-emerald-700 dark:text-emerald-400" : ""}>{t.balance === 0 ? "Fully paid" : <>Balance <b>{formatCurrency(t.balance, "PHP")}</b></>}</span>}
          {canEdit && !open && (
            <button type="button" onClick={startAdd} className="inline-flex items-center gap-1 font-medium text-primary hover:underline">
              <Plus className="h-3.5 w-3.5" /> Add payment
            </button>
          )}
        </div>
      </div>

      {payments.length > 0 && (
        <table className="mt-1.5 w-full border-collapse">
          <tbody>
            {payments.map((p) => (
              <tr key={p.id} className="border-t align-top">
                <td className="whitespace-nowrap py-1 pr-2 tabular-nums">{formatDate(p.date)}</td>
                <td className="whitespace-nowrap py-1 pr-2 text-right font-medium tabular-nums">{formatCurrency(p.amount, "PHP")}</td>
                <td className="py-1 pr-2">
                  {p.note && <span>{p.note} </span>}
                  <span className="text-[10px] text-muted-foreground">· {p.byName}</span>
                  {p.editedByName && <span className="text-[10px] text-muted-foreground"> · edited by {p.editedByName}{p.editedAt ? `, ${formatDate(p.editedAt)}` : ""}</span>}
                </td>
                <td className="py-1 pr-1 text-right">
                  {p.proof ? <UploadLink doc={p.proof} base={BASE} size="xs" /> : <span className="text-[10px] text-amber-700 dark:text-amber-400">no proof</span>}
                </td>
                {(canEdit || canDelete) && (
                  <td className="whitespace-nowrap py-1 text-right">
                    {canEdit && (
                      <button type="button" onClick={() => startEdit(p)} disabled={busy != null} className="mr-1.5 text-muted-foreground hover:text-primary disabled:opacity-50" title="Edit this payment" aria-label="Edit this payment">
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                    )}
                    {canDelete && (
                      <button type="button" onClick={() => remove(p)} disabled={busy != null} className="text-muted-foreground hover:text-destructive disabled:opacity-50" title="Delete this payment (admin)" aria-label="Delete this payment">
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {canEdit && payments.length === 0 && !open && (
        <p className="mt-1 text-muted-foreground">No payment recorded yet — add each payment made to the supplier from this cash.</p>
      )}

      {canEdit && open && (
        <div className="mt-2 flex flex-wrap items-end gap-2 border-t pt-2">
          <div className="w-full text-[10px] font-medium uppercase tracking-wide text-muted-foreground">{editingId ? "Edit payment" : "New payment"}</div>
          <label className="space-y-0.5">
            <span className="block text-[10px] text-muted-foreground">Date paid</span>
            <Input type="date" className="h-8 w-36" value={date} onChange={(e) => setDate(e.target.value)} />
          </label>
          <label className="space-y-0.5">
            <span className="block text-[10px] text-muted-foreground">Amount (₱)</span>
            <Input type="number" step="any" min={0} className="h-8 w-32 text-right" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder={t.balance > 0 ? String(t.balance) : ""} aria-label="Amount paid" />
          </label>
          <label className="min-w-[10rem] flex-1 space-y-0.5">
            <span className="block text-[10px] text-muted-foreground">Note</span>
            <Input className="h-8" value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Lalamove, paid by GCash" aria-label="Payment note" />
          </label>
          <div className="space-y-0.5">
            <span className="block text-[10px] text-muted-foreground">Proof of payment</span>
            {proof ? (
              <span className="inline-flex h-8 items-center gap-1.5">
                <UploadLink doc={proof} base={BASE} size="xs" onRemove={() => setProof(null)} />
              </span>
            ) : (
              <>
                <input ref={fileRef} type="file" accept="image/*,application/pdf" className="hidden" onChange={(e) => pickFile(e.target.files?.[0])} aria-label="Proof of payment" />
                <Button type="button" size="sm" variant="outline" className="h-8 text-xs" disabled={busy != null} onClick={() => fileRef.current?.click()}>
                  <Paperclip className="mr-1 h-3.5 w-3.5" /> {busy === "upload" ? "Uploading…" : "Upload proof"}
                </Button>
              </>
            )}
          </div>
          <Button type="button" size="sm" className="h-8 text-xs" disabled={busy != null || !(Number(amount) > 0) || !date} onClick={save}>
            {busy === "save" ? "Saving…" : editingId ? "Save changes" : "Save payment"}
          </Button>
          <Button type="button" size="sm" variant="ghost" className="h-8 text-xs" disabled={busy != null} onClick={() => { setOpen(false); setEditingId(null); }}>
            Cancel
          </Button>
        </div>
      )}
      {err && <p className="mt-1 text-destructive">{err}</p>}
    </div>
  );
}
