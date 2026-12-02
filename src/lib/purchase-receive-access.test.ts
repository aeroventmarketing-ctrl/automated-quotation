import { describe, expect, it } from "vitest";
import { canReceivePo, purchasingDeptOnly, receiveScope } from "./purchase-receive-access";

const WHO = {
  admin: { admin: true, warehouse: false, motorHead: false, chainRole: false },
  warehouse: { admin: false, warehouse: true, motorHead: false, chainRole: true },
  motorHead: { admin: false, warehouse: false, motorHead: true, chainRole: false },
  purchaser: { admin: false, warehouse: false, motorHead: false, chainRole: true },
  nobody: { admin: false, warehouse: false, motorHead: false, chainRole: false },
} as const;
const each = <T,>(f: (w: (typeof WHO)[keyof typeof WHO]) => T) => Object.fromEntries(Object.entries(WHO).map(([k, w]) => [k, f(w)]));

describe("receiving a purchase into stock", () => {
  it("who may receive which PO", () => {
    const motorPo = ["motor"], fansPo = ["fans"], mixed = ["motor", "fans"], unknown: string[] = [];
    expect(each((w) => [motorPo, fansPo, mixed, unknown].map((d) => canReceivePo(receiveScope(w), d)))).toEqual({
      admin: [true, true, true, true],
      warehouse: [true, true, true, true],
      motorHead: [true, false, false, false], // Motor Controller's own POs only
      purchaser: [false, false, false, false],
      nobody: [false, false, false, false],
    });
  });
  it("a request with no department is never a department head's", () => {
    expect(canReceivePo(["motor"], [null])).toBe(false);
  });
  it("only the Motor Controller head with no purchasing role sees a narrowed tab", () => {
    expect(each((w) => purchasingDeptOnly(w))).toEqual({ admin: null, warehouse: null, motorHead: "motor", purchaser: null, nobody: null });
    expect(purchasingDeptOnly({ admin: false, chainRole: true, motorHead: true })).toBeNull(); // also a purchaser: the full tab
  });
});
