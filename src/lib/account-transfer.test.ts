import { describe, expect, it } from "vitest";
import { canTransferAccount, withFirstHolder } from "./account-transfer";

describe("who may transfer a client account", () => {
  it("admin, any Engineer, and the current sales in-charge — nobody else", () => {
    expect(canTransferAccount({ admin: true, engineer: false, isCurrentHolder: false })).toBe(true);
    expect(canTransferAccount({ admin: false, engineer: true, isCurrentHolder: false })).toBe(true);
    expect(canTransferAccount({ admin: false, engineer: false, isCurrentHolder: true })).toBe(true);
    expect(canTransferAccount({ admin: false, engineer: false, isCurrentHolder: false })).toBe(false);
  });
});

describe("the account's first holder", () => {
  const desiree = { userId: "desiree", name: "Desiree Enigo", createdAt: "2026-08-25T01:00:00Z" };
  const flor = { userId: "flor", name: "Flor Gil", startedAt: "2026-12-04T03:00:00Z", endedAt: null };
  it("PGA Green: a transfer that started the history at Flor gets Desiree back in front", () => {
    expect(withFirstHolder([flor], desiree)).toEqual([
      { userId: "desiree", name: "Desiree Enigo", startedAt: "2026-08-25T01:00:00Z", endedAt: "2026-12-04T03:00:00Z" },
      flor,
    ]);
  });
  it("an empty history is the first holder, current", () => {
    expect(withFirstHolder([], desiree)).toEqual([{ userId: "desiree", name: "Desiree Enigo", startedAt: "2026-08-25T01:00:00Z", endedAt: null }]);
  });
  it("a history that already starts with them, or before the first inquiry, is left alone", () => {
    const own = [{ userId: "desiree", name: "Desiree Enigo", startedAt: "2026-08-25T01:00:00Z", endedAt: null }];
    expect(withFirstHolder(own, desiree)).toEqual(own);
    const earlier = [{ ...flor, startedAt: "2026-08-01T00:00:00Z" }];
    expect(withFirstHolder(earlier, desiree)).toEqual(earlier);
    expect(withFirstHolder([flor], null)).toEqual([flor]);
  });
});
