/**
 * Editing a cash request's details, with a history of every edit.
 *
 * The owner, 2026-12-15: *"Add an option to edit all details in pending and
 * approved cash requests, put history of edit, available for admin, payment
 * approver and accounting role. Once in budgeted only admin and payment approver
 * can edit all details."* Clarified:
 *  - the details are purpose, category, department, amount, breakdown lines and note;
 *  - an edit after Accounting prepared the voucher keeps the status but flags the
 *    printed voucher for a reprint until it is printed again;
 *  - the history is open to everyone who sees the request;
 *  - Rejected / Cancelled / Completed stay the admin's only, as before.
 *
 * Stored per request in AppSetting `cash-request-edits:<id>` (no new column):
 * `{ history: CashEditEntry[], printedAt }`.
 */
import { cashBucket, type CashRequestStatus } from "@/lib/cash-request";

export const CASH_EDIT_KEY_PREFIX = "cash-request-edits:";
export const cashEditKey = (id: string) => `${CASH_EDIT_KEY_PREFIX}${id}`;

export type CashEditField = "purpose" | "category" | "budget" | "dept" | "amount" | "lines" | "note";

export const CASH_EDIT_FIELD_LABEL: Record<CashEditField, string> = {
  purpose: "Purpose",
  category: "Type",
  budget: "Budget category",
  dept: "Department",
  amount: "Amount",
  lines: "Breakdown",
  note: "Note",
};

/** The fields the printed voucher carries (its lines, or the purpose as its one line, and the amount). */
const VOUCHER_FIELDS: ReadonlySet<CashEditField> = new Set(["purpose", "amount", "lines"]);

export interface CashEditChange { field: CashEditField; from: string; to: string }
export interface CashEditEntry { at: string; byName: string; byRole: string; changes: CashEditChange[] }
export interface CashEditRecord { history: CashEditEntry[]; printedAt: string | null }

const str = (v: unknown): string => (typeof v === "string" ? v : "");
const FIELDS = new Set<string>(Object.keys(CASH_EDIT_FIELD_LABEL));

export function coerceCashEditRecord(v: unknown): CashEditRecord {
  const o = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  const history: CashEditEntry[] = Array.isArray(o.history)
    ? (o.history as unknown[])
        .filter((e): e is Record<string, unknown> => !!e && typeof e === "object")
        .map((e) => ({
          at: str(e.at),
          byName: str(e.byName),
          byRole: str(e.byRole),
          changes: Array.isArray(e.changes)
            ? (e.changes as unknown[])
                .filter((c): c is Record<string, unknown> => !!c && typeof c === "object" && FIELDS.has(str((c as Record<string, unknown>).field)))
                .map((c) => ({ field: str(c.field) as CashEditField, from: str(c.from), to: str(c.to) }))
            : [],
        }))
        .filter((e) => e.at && e.changes.length > 0)
    : [];
  return { history, printedAt: str(o.printedAt) || null };
}

/**
 * Who may edit the details at this status. Pending / Approved: admin, Payment
 * Approver, Accounting. Budgeted: admin, Payment Approver. Rejected / Cancelled /
 * Completed: admin only.
 */
export function canEditCashDetails(who: { admin: boolean; paymentApprover: boolean; accounting: boolean }, status: CashRequestStatus): boolean {
  if (who.admin) return true;
  const bucket = cashBucket(status);
  if (bucket === "pending" || bucket === "approved") return who.paymentApprover || who.accounting;
  if (bucket === "budgeted") return who.paymentApprover;
  return false;
}

/** The details as the history shows them. */
export interface CashDetails {
  purpose: string;
  categoryLabel: string;
  /** The Budget category (lib/budget) — kept beside the request, not on it. */
  budgetLabel?: string;
  deptLabel: string;
  amount: number;
  lines: { description: string; amount: number }[];
  note: string;
}

const peso = (n: number) => "₱" + new Intl.NumberFormat("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);
const linesText = (ls: CashDetails["lines"]) => (ls.length ? ls.map((l) => `${l.description || "—"} ${peso(l.amount)}`).join("; ") : "—");

/** What changed between two versions of the details, in display form. */
export function diffCashDetails(before: CashDetails, after: CashDetails): CashEditChange[] {
  const out: CashEditChange[] = [];
  const push = (field: CashEditField, a: string, b: string) => { if (a !== b) out.push({ field, from: a || "—", to: b || "—" }); };
  push("purpose", before.purpose, after.purpose);
  push("category", before.categoryLabel, after.categoryLabel);
  push("budget", before.budgetLabel ?? "", after.budgetLabel ?? "");
  push("dept", before.deptLabel, after.deptLabel);
  push("amount", peso(before.amount), peso(after.amount));
  push("lines", linesText(before.lines), linesText(after.lines));
  push("note", before.note, after.note);
  return out;
}

/**
 * The printed voucher is out of date: a voucher exists, and an edit to what it
 * prints came after the voucher was prepared and after it was last printed.
 * Not for a rejected or cancelled request (it won't be paid).
 */
export function voucherNeedsReprint(rec: CashEditRecord, voucherAt: Date | string | null, status: CashRequestStatus): boolean {
  if (!voucherAt || status === "REJECTED" || status === "CANCELLED") return false;
  const since = Math.max(new Date(voucherAt).getTime(), rec.printedAt ? new Date(rec.printedAt).getTime() : 0);
  return rec.history.some((e) => new Date(e.at).getTime() > since && e.changes.some((c) => VOUCHER_FIELDS.has(c.field)));
}
