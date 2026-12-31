import { describe, expect, it } from "vitest";
import { billMonths, billTasks, coerceBill, dueDateIn, monthlyByCategory, nextUnpaid, parseBillRows, untilIn, type RecurringBill } from "./recurring-bills";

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

  it("reads the owner's whole sheet in one paste", () => {
    const T = "\t";
    const text = [
      ["", "", "", "Business Loan", ""],
      ["Date", "Company Name", "Amount", "Due", "Remarks"],
      ["March 12, 2026", "Esquire", "162,500.00", "12th & 27th day", "81,250.00 / 2x per month until 03/27/2027"],
      ["Total Cash In", "", "162,500.00", "", ""],
      ["", "", "", "Truck Loan", ""],
      ["Date", "Vehicle", "Amount", "Due", "Remarks"],
      ["January 03, 2024", "Hino", "59,821.00", "28th day", "August 28, 2023 to August 28, 2028 / fix payment"],
      ["November 06, 2026", "L300 FB New", "18,809.00", "6th day", "November 6, 2026 to November 6, 2031 / fix payment"],
      ["", "", "", "Rent", ""],
      ["December 06, 2026", "Totoy House", "10,000.00", "6th day", "fix payment"],
      ["", "", "", "Subscription", ""],
      ["December 28, 2026", "PLDT Office", "2,405.09", "25th", "fix payment"],
      ["December 06, 2026", "Converge-Office", "2,511.00", "", "fix payment"],
      ["", "Total Cash In", "18,572.09", "", ""],
      ["Globe-8999", "352", "11"],
      ["Some note", "no amount 12"],
    ].map((r) => r.join(T)).join("\n");
    const r = parseBillRows(text);
    expect(r.bills).toEqual([
      { name: "Esquire (12th)", amount: 81250, dueDay: 12, category: "loans", untilYM: "2027-03", remarks: "81,250.00 / 2x per month until 03/27/2027" },
      { name: "Esquire (27th)", amount: 81250, dueDay: 27, category: "loans", untilYM: "2027-03", remarks: "81,250.00 / 2x per month until 03/27/2027" },
      { name: "Hino", amount: 59821, dueDay: 28, category: "loans", untilYM: "2028-08", remarks: "August 28, 2023 to August 28, 2028 / fix payment" },
      { name: "L300 FB New", amount: 18809, dueDay: 6, category: "loans", untilYM: "2031-11", remarks: "November 6, 2026 to November 6, 2031 / fix payment" },
      { name: "Totoy House", amount: 10000, dueDay: 6, category: "rent", remarks: "fix payment" },
      { name: "PLDT Office", amount: 2405.09, dueDay: 25, category: "subscriptions", remarks: "fix payment" },
      { name: "Converge-Office", amount: 2511, dueDay: 0, category: "subscriptions", remarks: "fix payment" },
      { name: "Globe-8999", amount: 352, dueDay: 11, category: "subscriptions" },
    ]);
    expect(r.skipped).toEqual(["Some note\tno amount 12"]);
  });

  it("a bill with no due day yet: no reminders, never overdue", () => {
    const b = bill({ dueDay: 0 });
    expect(billTasks([b], "2026-12-31")).toEqual([]);
    expect(billMonths(b, "2026-12-31").every((m) => m.state === "upcoming")).toBe(true);
    expect(untilIn("fix payment")).toBeUndefined();
    expect(untilIn("Totoy House fix payment")).toBeUndefined();
  });

  it("coerces stored rows, refusing junk", () => {
    expect(coerceBill({ id: "x" })).toBeNull();
    const b = coerceBill({ ...bill(), category: "weird", fromYM: "bad" });
    expect(b?.category).toBe("other");
    expect(b?.fromYM).toBe("2026-11");
  });
});
