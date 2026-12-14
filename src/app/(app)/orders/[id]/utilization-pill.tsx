import type { Utilization } from "@/lib/order-contracting";

const TONE = {
  ok: "border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300",
  amber: "border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300",
  red: "border-red-300 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300",
  plain: "border-border bg-muted text-muted-foreground",
} as const;

/**
 * A cost's utilization of the order's sales net of VAT (lib/order-contracting):
 * green / amber / red by its bands, with an "Over N% limit" tag past the limit.
 * With no bands (Total Expenses) it is a plain grey percent.
 */
export function UtilizationPill({ u }: { u: Utilization | null }) {
  if (!u) return null;
  const tone = u.limit == null ? TONE.plain : TONE[u.band];
  return (
    <span className="ml-2 inline-flex items-center gap-1 align-middle">
      <span className={`rounded-full border px-2 py-0.5 text-xs font-semibold tabular-nums ${tone}`} title={u.limit != null ? `Limit ${u.limit}% of the order amount net of VAT` : "Of the order amount net of VAT"}>
        {u.pct.toFixed(1)}%
      </span>
      {u.overLimit && (
        <span className="rounded-full bg-red-600 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-white">Over {u.limit}% limit</span>
      )}
    </span>
  );
}
