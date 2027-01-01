import { describe, it, expect } from "vitest";
import { readOrderWorkflow } from "./order-workflow";
import { EMPTY_FANS_JO } from "./job-order";
import { fanDetails, isJoOverdue, jobOrderRows, orderQcAndDelivery, coerceJoRemarks } from "./jo-monitoring";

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
});
