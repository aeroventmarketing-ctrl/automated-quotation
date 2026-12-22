import { describe, expect, it } from "vitest";
import { canAddCashExtras, canRemoveCashPhoto, coerceCashExtras, photosByLine, type CashLinePhoto } from "./cash-request-extras";

const photo = (id: string, line: number, byId = "u1"): CashLinePhoto => ({
  id, line, lineText: `row ${line}`, path: `cashrequests/cr1/${id}.jpg`, name: `${id}.jpg`, uploadedAt: "", byId, byName: "Michelle",
});

describe("who can add photos and payments", () => {
  const nobody = { admin: false, accounting: false, paymentApprover: false, isRequestor: false };
  it("the requestor and the three finance roles, on Pending, Approved and Budgeted", () => {
    for (const s of ["PENDING_APPROVAL", "SUBMITTED", "VOUCHER_READY", "CASH_RELEASED", "RECEIVED", "LIQUIDATED"] as const) {
      expect(canAddCashExtras({ ...nobody, isRequestor: true }, s)).toBe(true);
      expect(canAddCashExtras({ ...nobody, accounting: true }, s)).toBe(true);
      expect(canAddCashExtras({ ...nobody, paymentApprover: true }, s)).toBe(true);
      expect(canAddCashExtras(nobody, s)).toBe(false);
    }
  });
  it("not once rejected, cancelled or settled — even an admin", () => {
    for (const s of ["REJECTED", "CANCELLED", "SETTLED"] as const) expect(canAddCashExtras({ ...nobody, admin: true }, s)).toBe(false);
  });
  it("a photo is removed by whoever attached it, or an admin", () => {
    expect(canRemoveCashPhoto(photo("a", 0, "u1"), { id: "u1", admin: false })).toBe(true);
    expect(canRemoveCashPhoto(photo("a", 0, "u1"), { id: "u2", admin: false })).toBe(false);
    expect(canRemoveCashPhoto(photo("a", 0, "u1"), { id: "u2", admin: true })).toBe(true);
  });
});

describe("stored photos and payments", () => {
  it("keeps only this request's files", () => {
    const x = coerceCashExtras({
      photos: [photo("a", 1), { ...photo("b", 0), path: "purchases/pr/x.jpg" }],
      payments: [
        { id: "p1", amount: 300, date: "2026-12-22", byName: "M", at: "", proof: { path: "cashrequests/cr1/r.jpg", name: "r.jpg" } },
        { id: "p2", amount: 0, date: "2026-12-22", byName: "M", at: "" },
      ],
    }, "cr1");
    expect(x.photos.map((p) => p.id)).toEqual(["a"]);
    expect(x.payments.map((p) => [p.id, p.proof?.name])).toEqual([["p1", "r.jpg"]]);
  });
  it("groups photos by row; a row that no longer exists keeps its photos aside", () => {
    const g = photosByLine([photo("a", 0), photo("b", 2), photo("c", 5)], 4);
    expect(g.rows.map((r) => r.map((p) => p.id))).toEqual([["a"], [], ["b"], []]);
    expect(g.other.map((p) => p.id)).toEqual(["c"]);
    expect(photosByLine([photo("a", 0)], 0).rows).toHaveLength(1); // the purpose, when there's no breakdown
  });
});
