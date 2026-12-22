/**
 * A Cash Request's row photos and its payments to the supplier.
 *
 * The owner, on a request in Cash Requests: *"allow the requestor to attach
 * picture to every row of request with eye view"* and *"allow the requestor to
 * add payment to supplier"* — like the receipts and the "Payments to supplier"
 * box on a PO — *"available to accounting role, admin role and payment approver
 * role"*. Clarified: on the Pending, Approved and Budgeted tabs; the requestor
 * (on their own request), Accounting, the Payment Approver and the admin attach
 * and record; everyone who sees the request can view; a photo is deleted by
 * whoever attached it or an admin, a payment by an admin (as on a PO). Payments
 * count against the request's amount and are a record only — the liquidation and
 * the Budget are unchanged.
 *
 * Stored in one AppSetting row per request, `cash-extras:<id>` — no migration.
 */
import { cashBucket, type CashRequestStatus } from "@/lib/cash-request";
import { coerceSupplierPayments, type SupplierPayment } from "@/lib/supplier-payments";

export const CASH_EXTRAS_PREFIX = "cash-extras:";
export const cashExtrasKey = (id: string) => `${CASH_EXTRAS_PREFIX}${id}`;
/** Where a Cash Request's files are stored (the /api/cash-uploads route). */
export const cashUploadPrefix = (id: string) => `cashrequests/${id}/`;

export interface CashLinePhoto {
  id: string;
  /** The breakdown row it belongs to (0-based); 0 is the purpose when there is no breakdown. */
  line: number;
  /** The row's description when it was attached — kept so a photo still says what it was for if the rows are edited. */
  lineText: string;
  path: string;
  name: string;
  uploadedAt: string;
  byId: string;
  byName: string;
}

export interface CashExtras {
  photos: CashLinePhoto[];
  payments: SupplierPayment[];
}

const str = (v: unknown) => (typeof v === "string" ? v : "");

export function coerceCashExtras(v: unknown, id: string): CashExtras {
  const o = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  const prefix = cashUploadPrefix(id);
  const photos: CashLinePhoto[] = Array.isArray(o.photos)
    ? (o.photos as unknown[])
        .filter((p): p is Record<string, unknown> => !!p && typeof p === "object")
        .map((p) => ({
          id: str(p.id),
          line: Number.isInteger(p.line) && (p.line as number) >= 0 ? (p.line as number) : 0,
          lineText: str(p.lineText),
          path: str(p.path),
          name: str(p.name) || "photo",
          uploadedAt: str(p.uploadedAt),
          byId: str(p.byId),
          byName: str(p.byName),
        }))
        .filter((p) => p.id && p.path.startsWith(prefix))
    : [];
  return { photos, payments: coerceSupplierPayments(o.payments, prefix) };
}

/** The tabs the photos and payments can be added on: Pending, Approved, Budgeted. */
export const cashExtrasOpen = (status: CashRequestStatus): boolean => {
  const b = cashBucket(status);
  return b === "pending" || b === "approved" || b === "budgeted";
};

/** Attach photos and record payments: the requestor on their own request, Accounting, the Payment Approver, an admin — while it's open. */
export function canAddCashExtras(
  who: { admin: boolean; accounting: boolean; paymentApprover: boolean; isRequestor: boolean },
  status: CashRequestStatus,
): boolean {
  if (!cashExtrasOpen(status)) return false;
  return who.admin || who.accounting || who.paymentApprover || who.isRequestor;
}

/** A photo is removed by whoever attached it, or an admin. */
export const canRemoveCashPhoto = (p: CashLinePhoto, viewer: { id: string; admin: boolean }): boolean => viewer.admin || (!!p.byId && p.byId === viewer.id);

/**
 * The photos grouped by row: each row of the breakdown (or the purpose, when
 * there is none) gets its own; a photo whose row has since been removed is kept
 * under `other`, still labelled with what it was for.
 */
export function photosByLine<P extends CashLinePhoto>(photos: P[], rowCount: number): { rows: P[][]; other: P[] } {
  const n = Math.max(1, rowCount);
  const rows: P[][] = Array.from({ length: n }, () => []);
  const other: P[] = [];
  for (const p of photos) (p.line < n ? rows[p.line] : other).push(p);
  return { rows, other };
}
