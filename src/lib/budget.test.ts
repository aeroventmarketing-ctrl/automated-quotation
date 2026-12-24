import { describe, expect, it } from "vitest";
import {
  DEFAULT_TARGETS, addMonthsYm, buildBudgetMonth, canEditBudget, canSeeBudget, coerceTargets, commitmentsByMonth,
  installmentPaidIn, monthsOverCeiling, planBudgetLine, planCommitment, spendBand, surplusBand, targetAmount, type PlanCommitment,
  coerceSchedule, monthsInRange, rangeLabel, rangeTargets, round2, targetsForMonth,
} from "./budget";
import { buildSchedule, coercePlan, type InstallmentPlan } from "./installments";

describe("targets", () => {
  it("Version B at ₱7M: the targets add up to ₱6,249,800, leaving ₱750,200 surplus (10.72%)", () => {
    const m = buildBudgetMonth("2026-11", 7_000_000, DEFAULT_TARGETS, {});
    const surplus = m.rows.find((r) => r.key === "surplus")!;
    expect(surplus.target).toBe(750_200);
    expect(m.surplus.targetPctOfSales).toBe(10.72);
    expect(m.spendTarget).toBe(5_549_800);
    expect(targetAmount(DEFAULT_TARGETS.materials, 7_000_000)).toBe(2_590_000);
    expect(targetAmount(DEFAULT_TARGETS.loans, 7_000_000)).toBe(420_000);
  });

  it("reads stored targets over the defaults, ignoring bad ones", () => {
    const t = coerceTargets({ lines: { materials: { basis: "pct", value: 36.5 }, loans: { basis: "fixed", value: 450000 }, rent: { basis: "pct", value: 150 }, bogus: { basis: "pct", value: 1 } } });
    expect(t.materials).toEqual({ basis: "pct", value: 36.5 });
    expect(t.loans).toEqual({ basis: "fixed", value: 450000 });
    expect(t.rent).toEqual(DEFAULT_TARGETS.rent); // 150% refused
    expect(coerceTargets(null)).toEqual(DEFAULT_TARGETS);
  });
});

describe("the month", () => {
  it("the mockup's November: three lines over, surplus ₱33,800 below target", () => {
    const m = buildBudgetMonth("2026-11", 7_000_000, DEFAULT_TARGETS, {
      materials: 2_660_000, marketing: 151_200, logistics: 199_600, utilities: 188_400, commissions: 122_500, other: 132_000,
      payroll: 1_452_600, loans: 385_000, rent: 240_000, subscriptions: 52_300, income_tax: 350_000, reserve: 350_000,
    });
    expect(m.spendActual).toBe(5_583_600);
    expect(m.overLines).toEqual(["materials", "marketing", "payroll"]);
    expect(m.surplus.actual).toBe(716_400);
    expect(m.surplus.pctOfSales).toBe(10.23);
    expect(m.rows.find((r) => r.key === "materials")).toMatchObject({ pct: 102.7, band: "red" });
    expect(m.rows.find((r) => r.key === "logistics")).toMatchObject({ band: "amber" });
    expect(m.rows.find((r) => r.key === "reserve")).toMatchObject({ band: "none" });
    expect(m.rows.find((r) => r.key === "surplus")).toMatchObject({ band: "amber" });
    expect(m.explanation).toBe("Materials & direct production ₱70,000, Marketing & advertising ₱11,200, Manpower & payroll ₱52,800 over — ₱134,000 together. Other lines came in ₱100,200 under. The surplus is ₱33,800 below target.");
  });

  it("bands", () => {
    expect(spendBand(89.9, 100)).toBe("ok");
    expect(spendBand(90, 100)).toBe("amber");
    expect(spendBand(100, 100)).toBe("amber");
    expect(spendBand(100.01, 100)).toBe("red");
    expect(spendBand(5, 0)).toBe("red");
    expect(surplusBand(100, 100)).toBe("ok");
    expect(surplusBand(95, 100)).toBe("amber");
    expect(surplusBand(80, 100)).toBe("red");
  });
});

describe("installments against the ceiling", () => {
  const plan = (id: string, amount: number, months: number, from: string, line: "loans" | "materials" = "loans"): PlanCommitment => ({
    id, label: id, budgetLine: line, cancelled: false,
    months: Array.from({ length: months }, (_, i) => ({ dueYMD: `${addMonthsYm(from, i)}-15`, amount })),
  });

  it("totals the loans-line plans per month and flags the months a proposed plan pushes over", () => {
    const plans = [plan("bank", 85_000, 24, "2027-01"), plan("acme", 10_000, 3, "2027-01"), plan("others", 290_000, 3, "2027-01"), plan("later", 240_000, 9, "2027-04"), plan("stock", 99_000, 12, "2027-01", "materials")];
    const proposed = Array.from({ length: 24 }, (_, i) => ({ dueYMD: `${addMonthsYm("2027-01", i)}-15`, amount: 45_000 }));
    const months = commitmentsByMonth(plans, "2027-01", 12, proposed);
    expect(months.map((m) => m.total).slice(0, 4)).toEqual([430_000, 430_000, 430_000, 370_000]);
    expect(months[0].byPlan.map((p) => p.id)).toEqual(["bank", "acme", "others"]); // the materials plan isn't on this line
    expect(monthsOverCeiling(months, 420_000).map((m) => m.ym)).toEqual(["2027-01", "2027-02", "2027-03"]);
    expect(monthsOverCeiling(commitmentsByMonth(plans, "2027-01", 12), 420_000)).toEqual([]);
  });

  it("leaves cancelled plans out", () => {
    const p = { ...plan("x", 500_000, 2, "2027-01"), cancelled: true };
    expect(commitmentsByMonth([p], "2027-01", 2).map((m) => m.total)).toEqual([0, 0]);
  });
});

describe("who", () => {
  it("edit: admin and Payment Approver; see: those and Accounting", () => {
    expect(canEditBudget({ admin: false, paymentApprover: true })).toBe(true);
    expect(canEditBudget({ admin: false, paymentApprover: false })).toBe(false);
    expect(canSeeBudget({ admin: false, paymentApprover: false, accounting: true })).toBe(true);
    expect(canSeeBudget({ admin: false, paymentApprover: false, accounting: false })).toBe(false);
  });
});

describe("what an installment plan paid in a month", () => {
  const months = buildSchedule({ total: 40_000, downPayment: 10_000, months: 3, firstDueYMD: "2027-01-10", mode: "pdc", bank: "BDO", firstCheckNo: "0001" }) as InstallmentPlan["months"];
  const plan: InstallmentPlan = {
    id: "p", supplier: "ACME", description: "", po: null, total: 40_000, downPayment: 10_000, downPaymentYMD: "2026-12-05",
    months, createdBy: { byName: "", at: "" }, cancelled: null, history: [], budgetLine: "loans",
  };

  it("counts the down payment, cleared cheques and cash months marked paid — not a month sent through a Cash Request", () => {
    const p = structuredClone(plan);
    p.months[0].cleared = { on: "2027-01-12", byName: "Rey", at: "" };
    p.months[0].extra = 500;
    p.months[1] = { ...p.months[1], mode: "cash", paidManually: { on: "2027-01-20", byName: "Rey", at: "", note: "" } };
    p.months[2] = { ...p.months[2], mode: "cash", cashRequestId: "cr1", paidManually: { on: "2027-01-25", byName: "Rey", at: "", note: "" } };
    expect(installmentPaidIn(p, "2026-12")).toEqual([{ dateYMD: "2026-12-05", amount: 10_000, what: "Down payment" }]);
    expect(installmentPaidIn(p, "2027-01").map((x) => x.amount)).toEqual([10_500, 10_000]);
    expect(installmentPaidIn(p, "2027-02")).toEqual([]);
  });

  it("a stored plan without a budget line counts on Loans; its commitment carries the instalment plus extras", () => {
    const stored = coercePlan({ ...plan, budgetLine: undefined })!;
    expect(stored.budgetLine).toBe("loans");
    expect(planBudgetLine({ budgetLine: "materials" })).toBe("materials");
    expect(planBudgetLine({})).toBe("loans");
    const p = structuredClone(plan);
    p.months[0].extra = 250;
    expect(planCommitment(p).months.map((m) => m.amount)).toEqual([10_250, 10_000, 10_000]);
  });
});

describe("targets from a month onward, and date ranges", () => {
  const jan = { ...DEFAULT_TARGETS, payroll: { basis: "fixed" as const, value: 1_500_000 }, materials: { basis: "pct" as const, value: 35 } };
  const s = coerceSchedule({ lines: {}, changes: [{ from: "2027-01", lines: jan }, { from: "bad" }] });

  it("a change applies from its month; earlier months keep the old targets", () => {
    expect(s.changes.map((c) => c.from)).toEqual(["2027-01"]);
    expect(targetsForMonth(s, "2026-12").payroll.value).toBe(1_399_800);
    expect(targetsForMonth(s, "2027-01").payroll.value).toBe(1_500_000);
    expect(targetsForMonth(s, "2027-06").materials.value).toBe(35);
  });

  it("months in a range and their share of days", () => {
    expect(monthsInRange("2026-12-01", "2026-12-15")).toEqual([{ ym: "2026-12", fromYMD: "2026-12-01", toYMD: "2026-12-15", share: 15 / 31 }]);
    expect(monthsInRange("2026-11-16", "2027-01-31").map((m) => [m.ym, m.fromYMD, m.toYMD])).toEqual([
      ["2026-11", "2026-11-16", "2026-11-30"], ["2026-12", "2026-12-01", "2026-12-31"], ["2027-01", "2027-01-01", "2027-01-31"],
    ]);
    expect(rangeLabel("2026-12-01", "2026-12-31")).toBe("December 2026");
    expect(rangeLabel("2026-12-01", "2026-12-15")).toBe("Dec 1 – 15, 2026");
  });

  it("a range's target: % lines on each month's sales, fixed lines by the share of days, each month's own targets", () => {
    const t = rangeTargets(s, "2026-12-01", "2027-01-31", new Map([["2026-12", 1_000_000], ["2027-01", 2_000_000]]));
    expect(t.amounts.materials).toBe(370_000 + 700_000);
    expect(t.amounts.payroll).toBe(1_399_800 + 1_500_000);
    expect(t.notes.payroll).toBe("₱1,399,800 → ₱1,500,000 (changed in the range)");
    const half = rangeTargets(s, "2026-12-01", "2026-12-15", new Map([["2026-12", 500_000]]));
    expect(half.amounts.rent).toBe(round2((240_000 * 15) / 31));
    expect(half.amounts.materials).toBe(185_000);
    expect(half.notes.rent).toBe("₱240,000 a month × 0.48 months");
  });
});
