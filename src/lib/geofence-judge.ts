/**
 * Inside or outside the allowed locations, for one location reading — shared by
 * the browser gate (components/geofence-gate). Pure and client-safe.
 *
 * A reading comes with its accuracy (the radius the device is sure of). A
 * desktop PC has no GPS: its network-based fix is often 50–150 m out, so a user
 * at their desk can read as just outside a 300 m circle. The reading counts as
 * inside when its accuracy circle reaches the allowed area — but the allowance
 * is capped at one more radius, so a vague city-wide fix (kilometres) never lets
 * someone in from far away.
 */
export interface GateLocation {
  label: string;
  latitude: number;
  longitude: number;
  radiusMeters: number;
}

/** Great-circle distance in metres (haversine). */
export function distanceMeters(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(bLat - aLat);
  const dLng = toRad(bLng - aLng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(aLat)) * Math.cos(toRad(bLat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function judgePosition(
  lat: number,
  lng: number,
  accuracy: number | null | undefined,
  locations: readonly GateLocation[],
): { inside: boolean; nearest: { distance: number; label: string; accuracy: number } | null } {
  const acc = typeof accuracy === "number" && Number.isFinite(accuracy) && accuracy > 0 ? accuracy : 0;
  let inside = false;
  let nearest: { distance: number; label: string; accuracy: number } | null = null;
  for (const l of locations) {
    const d = distanceMeters(lat, lng, l.latitude, l.longitude);
    if (d <= l.radiusMeters + Math.min(acc, l.radiusMeters)) inside = true;
    if (nearest == null || d < nearest.distance) nearest = { distance: d, label: l.label, accuracy: acc };
  }
  return { inside, nearest };
}
