/**
 * The check writer — fills Accounting's check-printing workbook
 * (templates/cheque-template.xlsx, sheet "JAYR 2025") with a payee, a date and
 * an amount, the amount in words worked out here.
 *
 * The owner: *"Use this to make a check writer so we can use to write checks.
 * Do not change anything … When writing check, operator will input name and
 * number. Program will automatically populate words."* From a PO (Approved /
 * Budgeted): the supplier as payee, the check date = today + the supplier's
 * terms in days (editable), the PO's net after EWT. From Check Monitoring: any
 * payee, remembered for next time.
 *
 * Pure: the words, the date's digits, reading the terms days, the record shape.
 */

// --- The amount in words, in the workbook's own style -------------------------------------
//
// Every sheet writes it the same way: capitals, no hyphens, centavos as "AND 44/100"
// — "EIGHT THOUSAND FOUR HUNDRED NINETY EIGHT AND 44/100" — and a whole amount as
// "… PESOS ONLY" — "FOUR THOUSAND NINE HUNDRED NINETY FIVE PESOS ONLY".

const ONES = ["", "ONE", "TWO", "THREE", "FOUR", "FIVE", "SIX", "SEVEN", "EIGHT", "NINE", "TEN", "ELEVEN", "TWELVE", "THIRTEEN", "FOURTEEN", "FIFTEEN", "SIXTEEN", "SEVENTEEN", "EIGHTEEN", "NINETEEN"];
const TENS = ["", "", "TWENTY", "THIRTY", "FORTY", "FIFTY", "SIXTY", "SEVENTY", "EIGHTY", "NINETY"];
const SCALES = ["", "THOUSAND", "MILLION", "BILLION"];

function under1000(n: number): string {
  const parts: string[] = [];
  if (n >= 100) parts.push(`${ONES[Math.floor(n / 100)]} HUNDRED`);
  const rest = n % 100;
  if (rest >= 20) parts.push(rest % 10 ? `${TENS[Math.floor(rest / 10)]} ${ONES[rest % 10]}` : TENS[Math.floor(rest / 10)]);
  else if (rest > 0) parts.push(ONES[rest]);
  return parts.join(" ");
}

export function chequeWords(amount: number): string {
  const cents = Math.round(Math.abs(amount) * 100);
  let pesos = Math.floor(cents / 100);
  const frac = cents % 100;
  const groups: string[] = [];
  for (let i = 0; pesos > 0 && i < SCALES.length; i++) {
    const g = pesos % 1000;
    if (g) groups.unshift(`${under1000(g)}${SCALES[i] ? ` ${SCALES[i]}` : ""}`);
    pesos = Math.floor(pesos / 1000);
  }
  const words = groups.join(" ") || "ZERO";
  return frac === 0 ? `${words} PESOS ONLY` : `${words} AND ${String(frac).padStart(2, "0")}/100`;
}

// --- The date ----------------------------------------------------------------------------

/** The check's date boxes, one digit each: J1 K1 = month, M1 N1 = day, P1–S1 = year. */
export function dateDigits(ymd: string): Record<"J1" | "K1" | "M1" | "N1" | "P1" | "Q1" | "R1" | "S1", number> {
  const [y, m, d] = ymd.split("-");
  const n = (s: string, i: number) => Number(s[i]);
  return { J1: n(m, 0), K1: n(m, 1), M1: n(d, 0), N1: n(d, 1), P1: n(y, 0), Q1: n(y, 1), R1: n(y, 2), S1: n(y, 3) };
}

export const isYmd = (s: string) => /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(s);

export function addDaysYmd(ymd: string, days: number): string {
  return new Date(Date.parse(`${ymd}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
}

/**
 * The supplier's terms in days, read from the PO's payment-terms / remarks text
 * ("30 days upon delivery", "Net 45", "PDC 60 days") — 0 when there's none.
 */
export function termsDays(...texts: (string | null | undefined)[]): number {
  for (const t of texts) {
    if (!t) continue;
    const m = /(\d{1,3})\s*-?\s*days?\b/i.exec(t) ?? /\bnet\s*(\d{1,3})\b/i.exec(t) ?? /\bPDC\s*(\d{1,3})\b/i.exec(t);
    if (m) return Number(m[1]);
  }
  return 0;
}

// --- The record ----------------------------------------------------------------------------

export interface WrittenCheque {
  id: string;
  payee: string;
  checkNo: string;
  dateYMD: string;
  amount: number;
  /** The words as written — worked out from the amount unless the operator changed them. */
  words: string;
  /** The PO it pays (anchor request id), when written from a PO. */
  prId?: string;
  poNumber?: string;
  byName: string;
  at: string;
  editedByName?: string;
  editedAt?: string;
}

const str = (v: unknown) => (typeof v === "string" ? v : "");

export function coerceCheque(v: unknown): WrittenCheque | null {
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  const amount = Number(o.amount);
  if (!str(o.id) || !str(o.payee) || !isYmd(str(o.dateYMD)) || !(amount > 0)) return null;
  return {
    id: str(o.id),
    payee: str(o.payee),
    checkNo: str(o.checkNo),
    dateYMD: str(o.dateYMD),
    amount: Math.round(amount * 100) / 100,
    words: str(o.words) || chequeWords(amount),
    ...(str(o.prId) ? { prId: str(o.prId) } : {}),
    ...(str(o.poNumber) ? { poNumber: str(o.poNumber) } : {}),
    byName: str(o.byName),
    at: str(o.at),
    ...(str(o.editedByName) ? { editedByName: str(o.editedByName), editedAt: str(o.editedAt) } : {}),
  };
}

/** Who writes checks: Accounting, the Payment Approver, an admin. */
export const canWriteCheques = (o: { admin: boolean; accounting: boolean; paymentApprover: boolean }) => o.admin || o.accounting || o.paymentApprover;

/** Payee names, trimmed, one each (case ignored), A→Z. */
export function mergePayees(list: string[], add?: string): string[] {
  const all = [...list, ...(add ? [add] : [])].map((s) => s.trim().replace(/\s+/g, " ")).filter(Boolean);
  const seen = new Map<string, string>();
  for (const s of all) if (!seen.has(s.toLowerCase())) seen.set(s.toLowerCase(), s);
  return [...seen.values()].sort((a, b) => a.localeCompare(b));
}
