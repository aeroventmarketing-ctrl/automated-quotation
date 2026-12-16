import { describe, expect, it } from "vitest";
import { reservationRequesters } from "./reservation-requester";

const t = (min: number) => new Date(Date.UTC(2026, 11, 16, 4, min));

describe("who asked for a reservation", () => {
  it("names the proposer of the Reserve request that created it, and its approver", () => {
    const m = reservationRequesters(
      [{ id: "r1", stockItemId: "pulley", qty: 1, forRef: "AFBM00004647J", byName: "Reyjellan Gil", createdAt: t(10) }],
      [{ stockItemId: "pulley", qty: 1, forRef: "AFBM00004647J", proposedByName: "Joemel Jamero", approvedByName: "Reyjellan Gil", appliedAt: t(10) }],
    );
    expect(m.get("r1")).toEqual({ requestedBy: "Joemel Jamero", approvedBy: "Reyjellan Gil" });
  });

  it("pairs each request with one reservation, nearest in time, and ignores far-off or different ones", () => {
    const rows = [
      { id: "a", stockItemId: "s", qty: 2, forRef: "JO 1", byName: "Rey Gil", createdAt: t(0) },
      { id: "b", stockItemId: "s", qty: 2, forRef: "jo 1 ", byName: "Rey Gil", createdAt: t(30) },
      { id: "c", stockItemId: "s", qty: 3, forRef: "JO 1", byName: "Rey Gil", createdAt: t(0) }, // other qty
    ];
    const m = reservationRequesters(rows, [
      { stockItemId: "s", qty: 2, forRef: "JO 1", proposedByName: "Joemel", approvedByName: "Rey Gil", appliedAt: t(31) },
      { stockItemId: "s", qty: 2, forRef: "JO 1", proposedByName: "Allan", approvedByName: "Rey Gil", appliedAt: t(1) },
    ]);
    expect(m.get("a")?.requestedBy).toBe("Allan");
    expect(m.get("b")?.requestedBy).toBe("Joemel");
    expect(m.has("c")).toBe(false);
  });

  it("a request the proposer applied themselves has no separate approver; nothing matches outside 5 minutes", () => {
    const m = reservationRequesters(
      [{ id: "r", stockItemId: "s", qty: 1, forRef: "X", byName: "Rey Gil", createdAt: t(0) }],
      [{ stockItemId: "s", qty: 1, forRef: "X", proposedByName: "Rey Gil", approvedByName: "Rey Gil", appliedAt: t(0) }],
    );
    expect(m.get("r")).toEqual({ requestedBy: "Rey Gil", approvedBy: null });
    expect(reservationRequesters(
      [{ id: "r", stockItemId: "s", qty: 1, forRef: "X", byName: "Rey Gil", createdAt: t(0) }],
      [{ stockItemId: "s", qty: 1, forRef: "X", proposedByName: "Joemel", approvedByName: "Rey Gil", appliedAt: t(9) }],
    ).size).toBe(0);
  });
});
