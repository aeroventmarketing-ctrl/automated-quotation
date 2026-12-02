import { describe, expect, it } from "vitest";
import { judgePosition } from "./geofence-judge";

const office = { label: "Office", latitude: 14.577134, longitude: 121.006822, radiusMeters: 300 };
// ~0.0009° latitude ≈ 100 m
const north = (m: number) => office.latitude + (m / 100) * 0.0009;

describe("inside or outside an allowed location", () => {
  it("a precise reading: inside the radius, or not", () => {
    expect(judgePosition(north(250), office.longitude, 10, [office]).inside).toBe(true);
    expect(judgePosition(north(350), office.longitude, 10, [office]).inside).toBe(false);
  });
  it("a desktop's rougher fix counts when its accuracy circle reaches the area", () => {
    expect(judgePosition(north(380), office.longitude, 120, [office]).inside).toBe(true);
  });
  it("but never more than one more radius, however vague the fix", () => {
    expect(judgePosition(north(650), office.longitude, 5000, [office]).inside).toBe(false);
    expect(judgePosition(north(590), office.longitude, 5000, [office]).inside).toBe(true);
  });
  it("reports the nearest location, its distance and the accuracy", () => {
    const j = judgePosition(north(1000), office.longitude, 35, [office, { ...office, label: "Plant", latitude: office.latitude + 1 }]);
    expect(j.nearest?.label).toBe("Office");
    expect(Math.round(j.nearest!.distance / 10) * 10).toBe(1000);
    expect(j.nearest?.accuracy).toBe(35);
  });
});
