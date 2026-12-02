"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { MapPin, LoaderCircle } from "lucide-react";
import { judgePosition, type GateLocation } from "@/lib/geofence-judge";

export type { GateLocation } from "@/lib/geofence-judge";

type Status = "checking" | "ok" | "denied" | "outside" | "unavailable" | "timeout";

/** Give up waiting for the browser after this long, and say what to do. */
const WATCHDOG_MS = 20_000;

/**
 * Blocks the app for users confined to allowed locations (lib/geofence) when
 * they are outside them, or their location can't be read.
 *
 * The owner hit a page stuck on "Checking your location…" for good: on a
 * desktop browser the "Allow location?" prompt can sit unanswered (in Edge it is
 * just the pin icon in the address bar), and while it waits the browser never
 * times out — and the screen offered no Retry or Sign out. So:
 *  - a watchdog ends the wait after 20 s with what to do;
 *  - if the precise (GPS) reading doesn't come, the quicker network-based one is
 *    tried — what a desktop PC has;
 *  - a browser still asking for permission is said so;
 *  - Retry and Sign out are always on the screen;
 *  - a refresh of the page doesn't restart the check (the locations are keyed by
 *    value, not by the array the server re-sends).
 */
export function GeofenceGate({
  locations,
  children,
}: {
  locations: GateLocation[];
  children: React.ReactNode;
}) {
  const key = JSON.stringify(locations);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const locs = useMemo(() => locations, [key]);
  const [status, setStatus] = useState<Status>("checking");
  const [nearest, setNearest] = useState<{ distance: number; label: string; accuracy: number } | null>(null);
  const [asking, setAsking] = useState(false);
  const run = useRef(0);

  const check = useCallback(() => {
    const id = ++run.current;
    const live = () => run.current === id;
    setStatus("checking");
    setAsking(false);
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setStatus("unavailable");
      return;
    }
    const watchdog = setTimeout(() => live() && setStatus((s) => (s === "checking" ? "timeout" : s)), WATCHDOG_MS);
    const done = (s: Status) => {
      if (!live()) return;
      clearTimeout(watchdog);
      setStatus(s);
    };
    // Permission first, when the browser can tell: denied → say so at once;
    // still to be asked → tell them to answer the prompt.
    navigator.permissions
      ?.query({ name: "geolocation" as PermissionName })
      .then((p) => {
        if (!live()) return;
        if (p.state === "denied") done("denied");
        else if (p.state === "prompt") setAsking(true);
      })
      .catch(() => {});
    const onPos = (pos: GeolocationPosition) => {
      const j = judgePosition(pos.coords.latitude, pos.coords.longitude, pos.coords.accuracy, locs);
      if (!live()) return;
      setAsking(false);
      setNearest(j.nearest);
      done(j.inside ? "ok" : "outside");
    };
    const onErr = (err: GeolocationPositionError, fallback: boolean) => {
      if (err.code === err.PERMISSION_DENIED) return done("denied");
      if (fallback) {
        // No precise fix in time — the network-based location (Wi-Fi / IP) is
        // what a desktop PC has, and it answers quickly.
        navigator.geolocation.getCurrentPosition(onPos, (e) => onErr(e, false), { enableHighAccuracy: false, timeout: 15_000, maximumAge: 10 * 60_000 });
      } else done("unavailable");
    };
    navigator.geolocation.getCurrentPosition(onPos, (e) => onErr(e, true), { enableHighAccuracy: true, timeout: 8_000, maximumAge: 60_000 });
  }, [locs]);

  useEffect(() => {
    check();
  }, [check]);

  // Moving away while the app is open: look again every few minutes, quietly.
  // Only a reading that is clearly OUTSIDE blocks — a momentary loss of signal
  // indoors must not throw someone out mid-work.
  useEffect(() => {
    if (status !== "ok" || typeof navigator === "undefined" || !navigator.geolocation) return;
    const t = setInterval(() => {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const j = judgePosition(pos.coords.latitude, pos.coords.longitude, pos.coords.accuracy, locs);
          if (!j.inside) {
            setNearest(j.nearest);
            setStatus("outside");
          }
        },
        () => {},
        { enableHighAccuracy: false, timeout: 15_000, maximumAge: 60_000 },
      );
    }, 5 * 60 * 1000);
    return () => clearInterval(t);
  }, [status, locs]);

  if (status === "ok") return <>{children}</>;

  const where = nearest?.label ? ` (nearest: ${nearest.label})` : "";
  const acc = nearest && Number.isFinite(nearest.accuracy) ? ` Your device reports its location to within about ${Math.round(nearest.accuracy)} m.` : "";
  const turnOn =
    "Allow location for this site (the location icon in the address bar), and make sure the device's location is on — on Windows: Settings → Privacy & security → Location.";
  const message =
    status === "checking"
      ? asking
        ? "Your browser is asking to share your location — choose Allow (look for the prompt or the location icon in the address bar)."
        : "Checking your location…"
      : status === "denied"
        ? `Location access is required to use this app. ${turnOn} Then press Retry.`
        : status === "unavailable"
          ? `Your location couldn't be determined. ${turnOn} Then press Retry.`
          : status === "timeout"
            ? `Your browser didn't give a location. ${turnOn} Then press Retry.`
            : `This app can only be used at an authorized location${where}. You appear to be ${
                nearest != null ? `about ${Math.round(nearest.distance)} m` : "too far"
              } away.${acc}`;

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 p-6 text-center">
      <div className="rounded-full bg-muted p-4">
        {status === "checking" ? (
          <LoaderCircle className="h-8 w-8 animate-spin text-muted-foreground" />
        ) : (
          <MapPin className="h-8 w-8 text-destructive" />
        )}
      </div>
      <h1 className="text-xl font-bold">
        {status === "checking" ? "Verifying location" : "Location restricted"}
      </h1>
      <p className="max-w-md text-sm text-muted-foreground">{message}</p>
      <div className="flex items-center gap-3">
        <button
          onClick={check}
          className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
        >
          Retry
        </button>
        <form action="/auth/signout" method="post">
          <button className="rounded-md border px-4 py-2 text-sm font-medium hover:bg-accent">
            Sign out
          </button>
        </form>
      </div>
    </div>
  );
}
