import { describe, expect, it } from "vitest";
import { commissionPayee } from "./commission-payee";

const maricar = { id: "maricar", name: "Maricar" };
const h = (userId: string, startedAt: string, endedAt: string | null) => ({ userId, name: userId.toUpperCase(), startedAt, endedAt });
// Maricar held it from Oct; transferred to Desiree on Dec 4 (Manila).
const transferred = [h("maricar", "2026-10-01T01:00:00Z", "2026-12-04T02:00:00Z"), h("desiree", "2026-12-04T02:00:00Z", null)];

describe("who earns the commission after an account transfer", () => {
  it("a client never transferred: the preparer, always", () => {
    expect(commissionPayee(maricar, [h("maricar", "2026-10-01T01:00:00Z", null)], "2026-12-10")).toEqual(maricar);
    expect(commissionPayee(maricar, undefined, null)).toEqual(maricar);
  });
  it("fully paid before the transfer: stays with the preparer", () => {
    expect(commissionPayee(maricar, transferred, "2026-12-03")).toEqual(maricar);
  });
  it("fully paid on or after the transfer day: the new salesperson — even an order Maricar confirmed", () => {
    expect(commissionPayee(maricar, transferred, "2026-12-04")).toEqual({ id: "desiree", name: "DESIREE" });
    expect(commissionPayee(maricar, transferred, "2026-12-20")).toEqual({ id: "desiree", name: "DESIREE" });
  });
  it("not fully paid yet: whoever holds the account now", () => {
    expect(commissionPayee(maricar, transferred, null)).toEqual({ id: "desiree", name: "DESIREE" });
  });
  it("transferred twice: whoever held it the day it was fully paid", () => {
    const twice = [...transferred.slice(0, 1), h("desiree", "2026-12-04T02:00:00Z", "2026-12-15T02:00:00Z"), h("sam", "2026-12-15T02:00:00Z", null)];
    expect(commissionPayee(maricar, twice, "2026-12-10")?.id).toBe("desiree");
    expect(commissionPayee(maricar, twice, "2026-12-20")?.id).toBe("sam");
  });
});
