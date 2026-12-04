import { describe, expect, it } from "vitest";
import { canTransferAccount } from "./account-transfer";

describe("who may transfer a client account", () => {
  it("admin, any Engineer, and the current sales in-charge — nobody else", () => {
    expect(canTransferAccount({ admin: true, engineer: false, isCurrentHolder: false })).toBe(true);
    expect(canTransferAccount({ admin: false, engineer: true, isCurrentHolder: false })).toBe(true);
    expect(canTransferAccount({ admin: false, engineer: false, isCurrentHolder: true })).toBe(true);
    expect(canTransferAccount({ admin: false, engineer: false, isCurrentHolder: false })).toBe(false);
  });
});
