import { describe, expect, it } from "vitest";
import { billMonths, billTasks, coerceBill, dueDateIn, monthlyByCategory, nextUnpaid, parseBillRows, type RecurringBill } from "./recurring-bills";

const bill = (o: Partial<RecurringBill> = {}): RecurringBill => ({
  id: "b1", name: "Binangonan Plant", category: "rent", amount: 60000, dueDay: 6, fromYM: "2026-11", untilYM: "", remarks: "",
  paid: {}, stopped: null, createdBy: { byName: "Rey", at: "2026-11-01T00:00:00Z" }, ...o,
});

describe("recurring bills", () => {
  it("due day clamps to a short month", () => {
    expect(dueDateIn("2027-02", 30)).toBe("2027-02-28");
    expect(dueDateIn("2026-12", 6)).toBe("2026-12-06");
  });

  it("months from the start to next month; overdue, due soon, paid", () => {
    const b = bill({ paid: { "2026-11": { byName: "A", at: "x", note: "OR 1", amount: 60000 } } });
    const ms = billMonths(b, "2026-12-31");
    expect(ms.map((m) => [m.ym, m.state])).toEqual([["2026-11", "paid"], ["2026-12", "overdue"], ["2027-01", "due_soon"]]);
    expect(nextUnpaid(b, "2026-12-31")?.ym).toBe("2026-12");
    expect(billMonths(bill({ untilYM: "2026-11" }), "2026-12-31").map((m) => m.ym)).toEqual(["2026-11"]);
  });

  it("dashboard reminders: within 7 days, and past due; not for stopped bills", () => {
    const t = billTasks([bill(), bill({ id: "b2", name: "PLDT Office", dueDay: 28, amount: 2405.09, fromYM: "2027-01" })], "2026-12-31");
    expect(t.map((x) => [x.key, x.overdue])).toEqual([["bill:b1:2026-11", true], ["bill:b1:2026-12", true], ["bill:b1:2027-01", false]]);
    expect(billTasks([bill({ stopped: { byName: "A", at: "x", reason: "moved out" } })], "2026-12-31")).toEqual([]);
  });

  it("monthly totals per category", () => {
    expect(monthlyByCategory([bill(), bill({ id: "2", amount: 21000 }), bill({ id: "3", category: "subscriptions", amount: 352 })])).toEqual({ rent: 81000, subscriptions: 352 });
  });

  it("reads rows pasted from the owner's sheet", () => {
    const text = [
      "\t\tRent\t\t",
      "Date\tCompany Name\tAmount\tDue\tRemarks",
      "December 06, 2026\tBinangonan Plant\t60,000.00\t6th day\tfix payment",
      "December 01, 2026\t3rd Floor Rent\t13,500.00\t1st day\tfix payment",
      "December 28, 2026\tPLDT Office\t2,405.09\t\tfix payment",
      "\tTotal Cash In\t245,050.00\t\t",
      "Globe-8999\t352\t11",
      "garbage line 12",
      "Some note\tno amount 12",
    ].join("\n");
    const r = parseBillRows(text);
    expect(r.bills).toEqual([
      { name: "Binangonan Plant", amount: 60000, dueDay: 6 },
      { name: "3rd Floor Rent", amount: 13500, dueDay: 1 },
      { name: "PLDT Office", amount: 2405.09, dueDay: 28 },
      { name: "Globe-8999", amount: 352, dueDay: 11 },
    ]);
    expect(r.skipped).toEqual(["Some note\tno amount 12"]);
  });

  it("coerces stored rows, refusing junk", () => {
    expect(coerceBill({ id: "x" })).toBeNull();
    const b = coerceBill({ ...bill(), category: "weird", fromYM: "bad" });
    expect(b?.category).toBe("other");
    expect(b?.fromYM).toBe("2026-11");
  });
});
