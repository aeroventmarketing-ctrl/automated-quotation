/**
 * Recurring bills — fixed monthly payments with no end: rent, internet and phone
 * plans, subscriptions (and a fixed loan with no end date set yet).
 *
 * The owner, with their monthly-obligations sheet: *"where should I put this
 * details, in Budget or Installments?"* — loans with an end go in Installments,
 * the ongoing ones in Budget targets, and the gap was a reminder when each falls
 * due. Then: *"add the recurring bills list with due-date reminders"*.
 *
 * A bill is a name, a category (the Budget line it belongs to), a monthly amount
 * and a due day. Each month is marked paid (with a note — OR / check no. / cash
 * request). My Dashboard reminds REMIND_DAYS ahead and flags anything past due.
 * It doesn't count on the Budget itself — the Budget counts the Cash Requests
 * that pay these — so nothing is counted twice; it shows the monthly total per
 * category to set the Budget's targets from.
 *
 * One AppSetting row per bill (`recurring-bill:<id>`) — no migration. Pure here.
 */
import type { BudgetLineKey } from "@/lib/budget";

export const BILL_PREFIX = "recurring-bill:";
export const BILL_REMIND_DAYS = 7;

export const BILL_CATEGORIES: BudgetLineKey[] = ["loans", "rent", "subscriptions", "utilities", "logistics", "other"];

export interface BillStamp {
  byName: string;
  at: string;
}

export interface BillPayment extends BillStamp {
  note: string;
  amount: number;
}

export interface RecurringBill {
  id: string;
  name: string;
  category: BudgetLineKey;
  amount: number;
  /** 1–31; a short month uses its last day. 0 = not set yet — no reminders until it is. */
  dueDay: number;
  /** "YYYY-MM": the first month it's owed — reminders start here. */
  fromYM: string;
  /** "YYYY-MM": the last month, when it ends (blank = ongoing). */
  untilYM: string;
  remarks: string;
  /** Paid months: "YYYY-MM" → who, when, how much, note. */
  paid: Record<string, BillPayment>;
  stopped: (BillStamp & { reason: string }) | null;
  createdBy: BillStamp;
}

// --- Dates ----------------------------------------------------------------------------

const pad = (n: number) => String(n).padStart(2, "0");
export const ymOf = (ymd: string) => ymd.slice(0, 7);
export const isYm = (s: string) => /^\d{4}-(0[1-9]|1[0-2])$/.test(s);

export function addMonthsYm(ym: string, k: number): string {
  const [y, m] = ym.split("-").map(Number);
  const t = y * 12 + (m - 1) + k;
  return `${Math.floor(t / 12)}-${pad((t % 12) + 1)}`;
}

/** The bill's due date in a month — the due day, or the month's last day if shorter. */
export function dueDateIn(ym: string, dueDay: number): string {
  const [y, m] = ym.split("-").map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return `${ym}-${pad(Math.min(Math.max(1, dueDay), last))}`;
}

const daysBetween = (a: string, b: string) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);

export type BillMonthState = "paid" | "overdue" | "due_soon" | "upcoming";

export interface BillMonth {
  ym: string;
  dueYMD: string;
  state: BillMonthState;
  days: number; // days until due (negative = past)
  payment?: BillPayment;
}

/** Every month owed from `fromYM` to this month (or the end), plus next month. */
export function billMonths(b: RecurringBill, todayYMD: string): BillMonth[] {
  const thisYM = ymOf(todayYMD);
  const lastYM = b.untilYM && b.untilYM < addMonthsYm(thisYM, 1) ? b.untilYM : addMonthsYm(thisYM, 1);
  const out: BillMonth[] = [];
  for (let ym = b.fromYM; ym <= lastYM && out.length < 120; ym = addMonthsYm(ym, 1)) {
    const dueYMD = dueDateIn(ym, b.dueDay || 31);
    const days = daysBetween(todayYMD, dueYMD);
    const payment = b.paid[ym];
    const state: BillMonthState = payment ? "paid" : !b.dueDay ? "upcoming" : days < 0 ? "overdue" : days <= BILL_REMIND_DAYS ? "due_soon" : "upcoming";
    out.push({ ym, dueYMD, state, days, ...(payment ? { payment } : {}) });
  }
  return out;
}

/** The bill's next unpaid month — overdue first, else the coming one. */
export function nextUnpaid(b: RecurringBill, todayYMD: string): BillMonth | null {
  if (b.stopped) return null;
  return billMonths(b, todayYMD).find((m) => m.state !== "paid") ?? null;
}

export interface BillTask {
  key: string;
  billId: string;
  title: string;
  action: string;
  amount: number;
  dueYMD: string;
  overdue: boolean;
  createdAt: string;
}

/** My Dashboard: each unpaid month due within BILL_REMIND_DAYS, and every month past due. */
export function billTasks(bills: RecurringBill[], todayYMD: string): BillTask[] {
  const out: BillTask[] = [];
  for (const b of bills) {
    if (b.stopped || !b.dueDay) continue;
    for (const m of billMonths(b, todayYMD)) {
      if (m.state !== "overdue" && m.state !== "due_soon") continue;
      out.push({
        key: `bill:${b.id}:${m.ym}`,
        billId: b.id,
        title: `${b.name} · ${monthName(m.ym)}`,
        action: m.state === "overdue" ? `Overdue — was due ${m.dueYMD}` : m.days === 0 ? "Due today — pay it" : `Due ${m.dueYMD} — pay it`,
        amount: b.amount,
        dueYMD: m.dueYMD,
        overdue: m.state === "overdue",
        createdAt: b.createdBy.at,
      });
    }
  }
  return out.sort((a, b) => a.dueYMD.localeCompare(b.dueYMD));
}

export const monthName = (ym: string) => {
  const [y, m] = ym.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString("en-PH", { month: "short", year: "numeric", timeZone: "UTC" });
};

/** The monthly total of the live bills, per category — for the Budget's targets. */
export function monthlyByCategory(bills: RecurringBill[]): Partial<Record<BudgetLineKey, number>> {
  const out: Partial<Record<BudgetLineKey, number>> = {};
  for (const b of bills) if (!b.stopped) out[b.category] = Math.round(((out[b.category] ?? 0) + b.amount) * 100) / 100;
  return out;
}

// --- Pasting from Excel ------------------------------------------------------------------

export interface ParsedBill {
  name: string;
  amount: number;
  /** 0 = the Due column was blank — set it later. */
  dueDay: number;
  /** From the section title above the row ("Rent", "Truck Loan"…), when there is one. */
  category?: BudgetLineKey;
  /** "YYYY-MM" — the end read from the remarks ("until 03/27/2027", "… to August 28, 2028"). */
  untilYM?: string;
  remarks?: string;
}

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

/** The day in "6th day", "15", "December 28, 2026" or "2026-12-28". */
function dayIn(s: string): number | null {
  const t = s.trim();
  const iso = /^\d{4}-\d{2}-(\d{2})$/.exec(t);
  if (iso) return Number(iso[1]);
  const named = /^([A-Za-z]+)\.?\s+(\d{1,2}),?\s+\d{4}$/.exec(t);
  if (named && MONTHS.includes(named[1].slice(0, 3).toLowerCase())) return Number(named[2]);
  const ord = /^(\d{1,2})(?:st|nd|rd|th)?(?:\s*day)?$/i.exec(t);
  if (ord) return Number(ord[1]);
  return null;
}

/** Every day in a Due cell: "12th & 27th day" → [12, 27]; "6th day" → [6]. */
function daysIn(s: string): number[] {
  const t = s.trim();
  if (!t) return [];
  const one = dayIn(t);
  if (one) return [one];
  const parts = t.split(/\s*(?:&|and|,|\/)\s*/i).map((p) => dayIn(p.replace(/\s*day$/i, "")) ?? dayIn(p));
  return parts.every((d): d is number => d != null && d >= 1 && d <= 31) ? parts : [];
}

/** The END month in remarks: "until 03/27/2027", "August 28, 2023 to August 28, 2028", "until 2027-03". */
export function untilIn(remarks: string): string | undefined {
  const t = remarks.replace(/\s+/g, " ");
  const tail = /\b(?:until|to|up to|hanggang)\s+(.+)$/i.exec(t)?.[1] ?? "";
  if (!tail) return undefined;
  const mdy = /(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(tail);
  if (mdy) return `${mdy[3]}-${mdy[1].padStart(2, "0")}`;
  const named = /([A-Za-z]{3,})\.?\s+\d{1,2},?\s+(\d{4})/.exec(tail);
  if (named) {
    const m = MONTHS.indexOf(named[1].slice(0, 3).toLowerCase());
    if (m >= 0) return `${named[2]}-${String(m + 1).padStart(2, "0")}`;
  }
  const iso = /(\d{4})-(\d{2})/.exec(tail);
  return iso ? `${iso[1]}-${iso[2]}` : undefined;
}

/** A section title → the Budget line it belongs to. */
export function categoryOfTitle(title: string): BudgetLineKey | undefined {
  const t = title.toLowerCase();
  if (/loan|amorti/.test(t)) return "loans";
  if (/rent|lease/.test(t)) return "rent";
  if (/subscri|communication|internet|phone|telecom/.test(t)) return "subscriptions";
  if (/utilit|electric|water|meralco/.test(t)) return "utilities";
  if (/logistic|fuel|parking|transport/.test(t)) return "logistics";
  return undefined;
}

/**
 * Rows copied from a sheet like the owner's — Date | Name | Amount | Due | Remarks
 * (tab-separated), one section or the whole sheet at once — or just
 * Name | Amount | Due day.
 *  - A section title row ("Rent", "Truck Loan", "Subscription") sets the
 *    category of the rows under it.
 *  - The due day comes from the Due column; blank → not set yet (0). Two days
 *    ("12th & 27th day") make two bills, the amount split between them.
 *  - The remarks are kept, and an end ("until 03/27/2027", "… to May 7, 2030")
 *    becomes the last month.
 *  - Header rows and "Total" rows are skipped.
 */
export function parseBillRows(text: string): { bills: ParsedBill[]; skipped: string[] } {
  const bills: ParsedBill[] = [];
  const skipped: string[] = [];
  let section: BudgetLineKey | undefined;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const cells = raw.split("\t").map((c) => c.trim());
    const filled = cells.filter(Boolean);
    // A section title: one cell of words, no figures.
    if (filled.length === 1 && !/\d/.test(line)) {
      section = categoryOfTitle(filled[0]) ?? section;
      continue;
    }
    // Header rows and the "Total Cash In" row: skipped quietly.
    if (/total/i.test(line) || /^(date|company name|vehicle)\b/i.test(cells[0]) || filled.length < 2 || !/\d/.test(line)) continue;
    const amountIdx = cells.findIndex((c, i) => i > 0 && /^₱?\s*[\d,]+(\.\d+)?$/.test(c) && Number(c.replace(/[₱,\s]/g, "")) > 0);
    if (amountIdx < 1) {
      skipped.push(line);
      continue;
    }
    const amount = Number(cells[amountIdx].replace(/[₱,\s]/g, ""));
    const name = cells[amountIdx - 1];
    if (!name) {
      skipped.push(line);
      continue;
    }
    const dueCell = cells[amountIdx + 1] ?? "";
    const days = daysIn(dueCell);
    if (dueCell && !days.length) {
      skipped.push(line);
      continue;
    }
    const remarks = cells.slice(amountIdx + 2).filter(Boolean).join(" ");
    const untilYM = remarks ? untilIn(remarks) : undefined;
    const base = { ...(section ? { category: section } : {}), ...(untilYM ? { untilYM } : {}), ...(remarks ? { remarks } : {}) };
    if (days.length > 1) {
      const each = Math.round((amount / days.length) * 100) / 100;
      for (const d of days) bills.push({ name: `${name} (${d}${d % 10 === 1 && d !== 11 ? "st" : d % 10 === 2 && d !== 12 ? "nd" : d % 10 === 3 && d !== 13 ? "rd" : "th"})`, amount: each, dueDay: d, ...base });
    } else {
      bills.push({ name, amount: Math.round(amount * 100) / 100, dueDay: days[0] ?? 0, ...base });
    }
  }
  return { bills, skipped };
}

// --- Reading it back -------------------------------------------------------------------

const str = (v: unknown) => (typeof v === "string" ? v : "");

function stamp(v: unknown): BillStamp | null {
  const o = v as Record<string, unknown> | null;
  return o && str(o.byName) && str(o.at) ? { byName: str(o.byName), at: str(o.at) } : null;
}

export function coerceBill(v: unknown): RecurringBill | null {
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  const createdBy = stamp(o.createdBy);
  const amount = Number(o.amount);
  const dueDay = Number(o.dueDay);
  if (!str(o.id) || !str(o.name).trim() || !createdBy || !(amount > 0) || !(dueDay >= 0 && dueDay <= 31)) return null;
  const category = (BILL_CATEGORIES as string[]).includes(str(o.category)) ? (str(o.category) as BudgetLineKey) : "other";
  const paid: Record<string, BillPayment> = {};
  if (o.paid && typeof o.paid === "object") {
    for (const [ym, p] of Object.entries(o.paid as Record<string, unknown>)) {
      const s = stamp(p);
      if (isYm(ym) && s) paid[ym] = { ...s, note: str((p as Record<string, unknown>).note), amount: Number((p as Record<string, unknown>).amount) || amount };
    }
  }
  const st = stamp(o.stopped);
  return {
    id: str(o.id),
    name: str(o.name).trim(),
    category,
    amount: Math.round(amount * 100) / 100,
    dueDay: Math.round(dueDay),
    fromYM: isYm(str(o.fromYM)) ? str(o.fromYM) : ymOf(createdBy.at),
    untilYM: isYm(str(o.untilYM)) ? str(o.untilYM) : "",
    remarks: str(o.remarks),
    paid,
    stopped: st ? { ...st, reason: str((o.stopped as Record<string, unknown>).reason) } : null,
    createdBy,
  };
}

/** Who keeps the list and marks bills paid: as Installments — the Payment Approver, an admin; Accounting too (they pay them). */
export const canKeepBills = (o: { admin: boolean; paymentApprover: boolean; accounting: boolean }) => o.admin || o.paymentApprover || o.accounting;
