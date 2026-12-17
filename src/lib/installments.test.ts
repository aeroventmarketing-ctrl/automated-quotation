import { describe, expect, it } from "vitest";
import {
  addMonthsYMD, buildSchedule, installmentChequeRows, installmentChequeTotals, installmentTasks, installmentsDueThisMonth, ledgerRows, markableCashMonths, canKeepInstallments, canSeeInstallments, cashLinkOf, coercePlan, monthState, nextCheckNo, planSummary,
  type InstallmentMonth, type InstallmentPlan,
} from "./installments";

const sched = (o: Partial<Parameters<typeof buildSchedule>[0]> = {}) => {
  const r = buildSchedule({ total: 120000, downPayment: 0, months: 12, firstDueYMD: "2027-01-15", mode: "pdc", ...o });
  if (typeof r === "string") throw new Error(r);
  return r;
};

describe("the schedule", () => {
  it("splits the balance monthly; the last month takes the centavos", () => {
    const s = sched({ total: 100000, downPayment: 10000, months: 7 });
    expect(s).toHaveLength(7);
    expect(s.slice(0, 6).every((m) => m.amount === 12857.14)).toBe(true);
    expect(s[6].amount).toBe(12857.16);
    expect(s.reduce((a, m) => a + m.amount, 0)).toBeCloseTo(90000, 2);
  });

  it("dates each month on the same day, clamped to short months", () => {
    expect(addMonthsYMD("2027-01-31", 1)).toBe("2027-02-28");
    expect(addMonthsYMD("2028-01-31", 1)).toBe("2028-02-29");
    expect(addMonthsYMD("2027-11-15", 3)).toBe("2028-02-15");
    expect(sched({ firstDueYMD: "2027-01-31", months: 3 }).map((m) => m.dueYMD)).toEqual(["2027-01-31", "2027-02-28", "2027-03-31"]);
  });

  it("numbers a run of PDCs, keeping leading zeros", () => {
    expect(nextCheckNo("0000486718")).toBe("0000486719");
    expect(nextCheckNo("0000486799", 3)).toBe("0000486802");
    expect(nextCheckNo("CHK-099", 1)).toBe("CHK-100");
    expect(sched({ months: 3, bank: "BDO", firstCheckNo: "0012345" }).map((m) => [m.bank, m.checkNo])).toEqual([
      ["BDO", "0012345"], ["BDO", "0012346"], ["BDO", "0012347"],
    ]);
    expect(sched({ months: 2, mode: "cash", bank: "BDO", firstCheckNo: "1" }).map((m) => m.checkNo)).toEqual(["", ""]);
  });

  it("refuses a bad plan", () => {
    expect(buildSchedule({ total: 0, downPayment: 0, months: 12, firstDueYMD: "2027-01-15", mode: "pdc" })).toMatch(/total/);
    expect(buildSchedule({ total: 100, downPayment: 100, months: 12, firstDueYMD: "2027-01-15", mode: "pdc" })).toMatch(/down payment/);
    expect(buildSchedule({ total: 100, downPayment: 0, months: 61, firstDueYMD: "2027-01-15", mode: "pdc" })).toMatch(/60/);
    expect(buildSchedule({ total: 100, downPayment: 0, months: 3, firstDueYMD: "2027-02-30", mode: "pdc" })).toMatch(/date/);
  });
});

const month = (o: Partial<InstallmentMonth> = {}): InstallmentMonth => ({
  n: 1, dueYMD: "2027-01-15", amount: 10000, extra: 0, extraNote: "", mode: "pdc", bank: "BDO", checkNo: "001",
  cleared: null, moves: [], cashRequestId: null, cashRequestNumber: null, photo: null, paidManually: null, ...o,
});

describe("a month's state", () => {
  it("a cheque is paid only when recorded cleared", () => {
    expect(monthState(month(), "2027-01-20", null)).toBe("overdue");
    expect(monthState(month({ cleared: { on: "2027-01-16", byName: "Rey Gil", at: "" } }), "2027-01-20", null)).toBe("paid");
  });

  it("a PDC without a number is 'to issue' until its date passes", () => {
    expect(monthState(month({ checkNo: "" }), "2027-01-01", null)).toBe("to_issue");
    expect(monthState(month({ checkNo: "" }), "2027-01-16", null)).toBe("overdue");
  });

  it("dates: today, soon, scheduled", () => {
    expect(monthState(month(), "2027-01-15", null)).toBe("due");
    expect(monthState(month(), "2027-01-12", null)).toBe("soon");
    expect(monthState(month(), "2027-01-01", null)).toBe("scheduled");
  });

  it("a cash month follows its Cash Request", () => {
    const m = month({ mode: "cash", checkNo: "", cashRequestId: "cr1" });
    expect(cashLinkOf("PENDING_APPROVAL")).toBe("requested");
    expect(cashLinkOf("VOUCHER_READY")).toBe("requested");
    expect(cashLinkOf("CASH_RELEASED")).toBe("paid");
    expect(cashLinkOf("SETTLED")).toBe("paid");
    expect(cashLinkOf("REJECTED")).toBe("dropped");
    expect(monthState(m, "2027-01-20", "requested")).toBe("cash_requested");
    expect(monthState(m, "2027-01-20", "paid")).toBe("paid");
    expect(monthState(m, "2027-01-20", "dropped")).toBe("overdue");
  });
});

describe("the plan's totals", () => {
  const plan: InstallmentPlan = {
    id: "p1", supplier: "ACME Machinery", description: "CNC plasma cutter", po: null,
    total: 130000, downPayment: 10000, downPaymentYMD: "2026-12-15",
    months: sched({ total: 130000, downPayment: 10000, months: 12 }),
    createdBy: { byName: "Rey Gil", at: "" }, cancelled: null, history: [], budgetLine: "loans",
  };
  it("counts the down payment and cleared months as paid; extras add to the balance", () => {
    plan.months[0].cleared = { on: "2027-01-15", byName: "Rey Gil", at: "" };
    plan.months[1].extra = 500; plan.months[1].extraNote = "Late fee";
    const s = planSummary(plan, "2027-02-20", () => null);
    expect(s.scheduled).toBe(130500);
    expect(s.paid).toBe(20000);
    expect(s.balance).toBe(110500);
    expect(s.monthsPaid).toBe(1);
    expect(s.overdue).toBe(1);
    expect(s.overdueAmount).toBe(10500);
    expect(s.next).toEqual({ n: 2, dueYMD: "2027-02-15", amount: 10500, mode: "pdc" });
  });

  it("reads back what it stored", () => {
    expect(coercePlan(JSON.parse(JSON.stringify(plan)))).toEqual(plan);
    expect(coercePlan({ nope: 1 })).toBeNull();
  });
});

describe("who", () => {
  it("keeps: Payment Approver and admin; sees: those and Accounting", () => {
    expect(canKeepInstallments({ admin: false, paymentApprover: true })).toBe(true);
    expect(canKeepInstallments({ admin: true, paymentApprover: false })).toBe(true);
    expect(canKeepInstallments({ admin: false, paymentApprover: false })).toBe(false);
    expect(canSeeInstallments({ admin: false, paymentApprover: false, accounting: true })).toBe(true);
    expect(canSeeInstallments({ admin: false, paymentApprover: false, accounting: false })).toBe(false);
  });
});

describe("on the check register", () => {
  const months = sched({ total: 30000, months: 3, firstDueYMD: "2027-01-15", bank: "BDO", firstCheckNo: "100" });
  months[2].checkNo = ""; // month 3's cheque not written yet
  const plan: InstallmentPlan = {
    id: "p2", supplier: "ACME", description: "Truck", po: null, total: 30000, downPayment: 0, downPaymentYMD: null,
    months, createdBy: { byName: "Rey Gil", at: "" }, cancelled: null, history: [], budgetLine: "loans",
  };
  it("lists uncleared PDCs; counts only issued ones, due/overdue as first priority", () => {
    months[0].cleared = { on: "2027-01-15", byName: "Rey Gil", at: "" };
    const rows = installmentChequeRows([plan], "2027-02-15");
    expect(rows.map((r) => [r.n, r.checkNo, r.state])).toEqual([[2, "101", "due"], [3, "", "to_issue"]]);
    expect(installmentChequeTotals(rows)).toEqual({ issued: 10000, firstPriority: 10000, issuedCount: 1 });
  });
  it("leaves out cancelled plans and cash months", () => {
    expect(installmentChequeRows([{ ...plan, cancelled: { byName: "x", at: "", reason: "y" } }], "2027-02-15")).toEqual([]);
    expect(installmentChequeRows([{ ...plan, months: plan.months.map((m) => ({ ...m, mode: "cash" as const })) }], "2027-02-15")).toEqual([]);
  });
});

describe("reminders", () => {
  const mk = (mode: "pdc" | "cash", firstCheckNo?: string): InstallmentPlan => {
    const r = buildSchedule({ total: 40000, downPayment: 0, months: 4, firstDueYMD: "2027-01-10", mode, bank: "BDO", firstCheckNo });
    if (typeof r === "string") throw new Error(r);
    return { id: mode, supplier: "ACME", description: "", po: null, total: 40000, downPayment: 0, downPaymentYMD: null, months: r, createdBy: { byName: "", at: "" }, cancelled: null, history: [], budgetLine: "loans" };
  };

  it("asks for unwritten cheques within 30 days, and flags a written one clearing within 7", () => {
    const noNumbers = installmentTasks([mk("pdc")], "2027-01-01", () => null);
    expect(noNumbers.map((t) => [t.key, t.kind])).toEqual([["inst-write:pdc:1", "write_cheque"]]); // Feb 10 is 40 days off
    const numbered = installmentTasks([mk("pdc", "100")], "2027-01-05", () => null);
    expect(numbered.map((t) => [t.kind, t.action])).toEqual([["cheque_due", "Cheque #100 clears 2027-01-10 — fund the account"]]);
  });

  it("cash: request it within 7 days; nothing while its Cash Request is on its way; overdue after", () => {
    const p = mk("cash");
    expect(installmentTasks([p], "2027-01-05", () => null).map((t) => t.kind)).toEqual(["request_cash"]);
    p.months[0].cashRequestId = "cr1";
    expect(installmentTasks([p], "2027-01-05", () => "PENDING_APPROVAL")).toEqual([]);
    expect(installmentTasks([p], "2027-01-12", () => "REJECTED").map((t) => [t.kind, t.action])).toEqual([["overdue", "Overdue — request the cash"]]);
    expect(installmentTasks([p], "2027-01-12", () => "CASH_RELEASED")).toEqual([]);
  });

  it("due this month counts what's unpaid up to month end, overdue included", () => {
    const p = mk("pdc", "100");
    p.months[0].cleared = { on: "2027-01-10", byName: "x", at: "" };
    expect(installmentsDueThisMonth([p], "2027-02-03", () => null)).toEqual({ amount: 10000, count: 1, overdue: 0, overdueAmount: 0, nextYMD: "2027-02-10" });
    expect(installmentsDueThisMonth([p], "2027-02-20", () => null)).toEqual({ amount: 10000, count: 1, overdue: 1, overdueAmount: 10000, nextYMD: "2027-03-10" });
  });
});

describe("the ledger", () => {
  it("lists the down payment then each month, with how and when it was paid", () => {
    const r = buildSchedule({ total: 30000, downPayment: 10000, months: 2, firstDueYMD: "2027-01-15", mode: "pdc", bank: "BDO", firstCheckNo: "7" });
    if (typeof r === "string") throw new Error(r);
    r[0].cleared = { on: "2027-01-16", byName: "Rey Gil", at: "" };
    r[1].moves = [{ from: "2027-02-15", to: "2027-02-25", reason: "Insufficient funds", byName: "Rey Gil", at: "" }];
    r[1].dueYMD = "2027-02-25";
    const p: InstallmentPlan = { id: "x", supplier: "ACME", description: "Cutter", po: { prId: "pr", poNumber: "PO-1" }, total: 30000, downPayment: 10000, downPaymentYMD: "2026-12-01", months: r, createdBy: { byName: "", at: "" }, cancelled: null, history: [], budgetLine: "loans" };
    const rows = ledgerRows(p, "2027-02-01", () => ({ status: null, releasedYMD: null }));
    expect(rows.map((x) => [x.line, x.paidBy, x.status, x.paidOn, x.paid, x.remarks])).toEqual([
      ["Down payment", "", "Paid", "2026-12-01", 10000, ""],
      ["1 of 2", "PDC · BDO #7", "Paid", "2027-01-16", 10000, ""],
      ["2 of 2", "PDC · BDO #8", "Scheduled", "", 0, "Moved 2027-02-15 to 2027-02-25: Insufficient funds"],
    ]);
  });
});

describe("cash months recorded paid by hand", () => {
  const mk = (): InstallmentPlan => {
    const r = buildSchedule({ total: 30000, downPayment: 0, months: 3, firstDueYMD: "2026-10-10", mode: "cash" });
    if (typeof r === "string") throw new Error(r);
    return { id: "c", supplier: "Metro", description: "", po: null, total: 30000, downPayment: 0, downPaymentYMD: null, months: r, createdBy: { byName: "", at: "" }, cancelled: null, history: [], budgetLine: "loans" };
  };
  it("count as paid, show in the ledger, and leave the balance", () => {
    const p = mk();
    p.months[0].paidManually = { on: "2026-10-10", byName: "Rey Gil", at: "", note: "Paid before the plan was entered" };
    expect(monthState(p.months[0], "2026-12-15", null)).toBe("paid");
    expect(planSummary(p, "2026-12-15", () => null)).toMatchObject({ paid: 10000, balance: 20000, monthsPaid: 1 });
    const row = ledgerRows(p, "2026-12-15", () => ({ status: null, releasedYMD: null }))[0];
    expect([row.paidBy, row.paidOn, row.paid, row.remarks]).toEqual(["Cash · recorded paid", "2026-10-10", 10000, "Recorded paid by Rey Gil: Paid before the plan was entered"]);
  });
  it("only unpaid cash months with no Cash Request on its way can be marked; past ones for the bulk", () => {
    const p = mk();
    p.months[1].cashRequestId = "cr";
    const st = (id: string) => (id === "cr" ? "VOUCHER_READY" : null);
    expect(markableCashMonths(p, "2026-11-15", st, true).map((m) => m.n)).toEqual([1]);
    expect(markableCashMonths(p, "2026-11-15", st, false).map((m) => m.n)).toEqual([1, 3]);
  });
});
