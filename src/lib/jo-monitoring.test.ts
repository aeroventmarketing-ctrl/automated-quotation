import { describe, it, expect } from "vitest";
import { readOrderWorkflow } from "./order-workflow";
import { EMPTY_FANS_JO } from "./job-order";
import { fanDetails, isJoOverdue, jobOrderRows, orderQcAndDelivery, coerceJoRemarks, arrangeJoRows, coerceJoView, DEFAULT_JO_VIEW, canViewJoMonitoring, joYear, joYears, inYearTab, type JoMonitorRow } from "./jo-monitoring";

const fan = { ...EMPTY_FANS_JO, quantity: "1", uom: "pc.", bladeDiameter: "27", project: "CEB", motorHp: "7.5 HP, 3PH, TECO", voltage: "400", motorBrand: "TECO", enclosure: "TEFC", targetDate: "2026-02-12" };

function wfOf(extra: Record<string, unknown>) {
  return readOrderWorkflow({ workflow: { stage: "in_production", fansJobOrders: [fan, { ...fan, bladeDiameter: "20", motorHp: "3 HP, 3PH, TECO" }], joBaseNo: 9, joBaseYear: 2026, ...extra } });
}

describe("jo-monitoring", () => {
  it("writes the sheet's Details for a fan", () => {
    expect(fanDetails(fan)).toBe('1 pc. 27" CEB, 7.5HP, 3PH, 400V, TECO TEFC');
  });

  it("one row per JO, numbers a/b, isolator on the first fan row, status from the dept JO", () => {
    const wf = wfOf({ jobOrders: { fans: { status: "in_production", issuedAt: "2026-02-01", issuedByName: "X" } } });
    const rows = jobOrderRows({
      quotationId: "q1", company: "EA BTJ Focus Inc.", orderNo: "2026-AFBM0000179W rev3", sortKey: "2026-02-01",
      items: [{ qty: 4, descriptionSnapshot: "Spring Vibration Isolator 25mm", specsSnapshot: { type: "Spring Vibration Isolator" } }],
      wf, remarks: { "AFBM-JO2600009b": { text: "rush", byName: "Admin", at: "x" } },
    });
    expect(rows.map((r) => r.joNumber)).toEqual(["AFBM-JO2600009a", "AFBM-JO2600009b"]);
    expect(rows[0].isolator).toBe("4 pcs. Spring Vibration Isolator 25mm");
    expect(rows[1].isolator).toBe("");
    expect(rows[0].status).toBe("in_production");
    expect(rows[0].deadline).toBe("2026-02-12");
    expect(rows[1].remark?.text).toBe("rush");
    expect(isJoOverdue(rows[0], "2026-02-13")).toBe(true);
    expect(isJoOverdue(rows[0], "2026-02-12")).toBe(false);
  });

  it("Date Checked = Plant QC, Delivery Date = delivered; status follows", () => {
    const wf = wfOf({
      stage: "delivered",
      approvals: { qa_plant_checked: { by: "a", byName: "PM", at: "2026-02-16T02:00:00.000Z" }, delivered: { by: "b", byName: "L", at: "2026-02-19T03:00:00.000Z" } },
    });
    const [r] = jobOrderRows({ quotationId: "q", company: "", orderNo: "", sortKey: "", items: [], wf, remarks: {} });
    expect([r.dateChecked, r.deliveryDate, r.status]).toEqual(["2026-02-16", "2026-02-19", "delivered"]);
    expect(isJoOverdue(r, "2027-01-01")).toBe(false);
  });

  it("multiple batches: latest dates, and 'n of m' until every batch is delivered", () => {
    const b = (id: string, steps: Record<string, { byName: string; at: string }>) => ({ id, createdAt: "", createdByName: "", drNumber: "", lines: [], steps });
    const p = orderQcAndDelivery({
      approvals: {}, deliveryMode: "multi",
      deliveryBatches: [b("1", { qa_plant_checked: { byName: "", at: "2026-03-01" }, delivered: { byName: "", at: "2026-03-02" } }), b("2", { qa_plant_checked: { byName: "", at: "2026-03-05" } })],
    } as never);
    expect(p).toEqual({ checked: "2026-03-05", delivered: "2026-03-02", note: "1 of 2 batches" });
  });

  it("coerces stored remarks", () => {
    expect(coerceJoRemarks({ a: { text: " x ", byName: "B", at: "t" }, b: { text: "" }, c: 3 })).toEqual({ a: { text: "x", byName: "B", at: "t" } });
  });

  describe("arrangement", () => {
    const row = (quotationId: string, orderNo: string, dept: JoMonitorRow["dept"], joNumber: string) =>
      ({ key: quotationId + joNumber, quotationId, orderNo, dept, joNumber } as JoMonitorRow);
    const rows = [
      row("A", "2026 - AFBM00004546M", "duct", "DUCT-JO2600092"),
      row("A", "2026 - AFBM00004546M", "fans", "AFBM-JO2600126"),
      row("B", "2026 - AFBM00004647J", "motor", "MC-JO2600094"),
      row("B", "2026 - AFBM00004647J", "fans", "AFBM-JO2600125b"),
      row("B", "2026 - AFBM00004647J", "fans", "AFBM-JO2600125a"),
      row("C", "2026 - AFBM00004566C", "duct", "DUCT-JO2600091"),
      row("D", "2026 - AFBM00004663C", "accessories", "ACCE-JO2600119"),
    ];
    const nums = (v: Parameters<typeof arrangeJoRows>[1]) => arrangeJoRows(rows, v).map((r) => r.joNumber);

    it("by Fans & Blowers JO: the whole order follows its fan JO (MC right after); no fan JO at the end", () => {
      expect(nums({ sortBy: "fans", dir: "asc" })).toEqual([
        "AFBM-JO2600125a", "AFBM-JO2600125b", "MC-JO2600094",
        "AFBM-JO2600126", "DUCT-JO2600092",
        "DUCT-JO2600091", "ACCE-JO2600119",
      ]);
      // Descending flips the orders that have one; the rest stay at the end.
      expect(nums({ sortBy: "fans", dir: "desc" }).slice(0, 5)).toEqual(["AFBM-JO2600126", "DUCT-JO2600092", "AFBM-JO2600125a", "AFBM-JO2600125b", "MC-JO2600094"]);
      expect(nums({ sortBy: "fans", dir: "desc" }).slice(5)).toEqual(["ACCE-JO2600119", "DUCT-JO2600091"]);
    });

    it("by Duct JO: that department leads its order", () => {
      expect(nums({ sortBy: "duct", dir: "asc" }).slice(0, 3)).toEqual(["DUCT-JO2600091", "DUCT-JO2600092", "AFBM-JO2600126"]);
    });

    it("by Order Number, and the first row of each order is marked", () => {
      const a = arrangeJoRows(rows, { sortBy: "order", dir: "asc" });
      expect([...new Set(a.map((r) => r.quotationId))]).toEqual(["A", "C", "B", "D"]);
      expect(a.filter((r) => r.blockStart).length).toBe(4);
    });

    it("a saved view is cleaned up; the default is by Fans & Blowers JO, ascending, grouped", () => {
      expect(coerceJoView(null)).toEqual(DEFAULT_JO_VIEW);
      expect(DEFAULT_JO_VIEW).toMatchObject({ sortBy: "fans", dir: "asc", group: true });
      expect(coerceJoView({ sortBy: "motor", dir: "desc", group: false, dept: "x", status: "overdue" })).toEqual({ sortBy: "motor", dir: "desc", group: false, dept: "", status: "overdue", year: "" });
    });
  });
});

describe("who sees Job Order Monitoring", () => {
  it("admins, the Plant Manager and Engineers — no one else", () => {
    const none = { admin: false, plantManager: false, engineer: false };
    expect(canViewJoMonitoring(none)).toBe(false);
    expect(canViewJoMonitoring({ ...none, admin: true })).toBe(true);
    expect(canViewJoMonitoring({ ...none, plantManager: true })).toBe(true);
    expect(canViewJoMonitoring({ ...none, engineer: true })).toBe(true);
  });
});

describe("year tabs", () => {
  it("the JO's date made, else the year in its number", () => {
    expect(joYear("2026-12-30", "AFBM-JO2700001")).toBe(2026);
    expect(joYear("", "AFBM-JO2600125a")).toBe(2026);
    expect(joYear(undefined, "MC-JO2700003")).toBe(2027);
    expect(joYear("", "")).toBeNull();
  });
  it("tabs: every year present plus the current one, newest first; '' means this year", () => {
    expect(joYears([{ year: 2026 }, { year: null }, { year: 2026 }], 2027)).toEqual([2027, 2026]);
    expect(inYearTab({ year: 2027 }, "", 2027)).toBe(true);
    expect(inYearTab({ year: 2026 }, "", 2027)).toBe(false);
    expect(inYearTab({ year: 2026 }, "2026", 2027)).toBe(true);
    expect(inYearTab({ year: null }, "all", 2027)).toBe(true);
    expect(coerceJoView({ year: "2026" }).year).toBe("2026");
    expect(coerceJoView({ year: "26" }).year).toBe("");
  });
});
