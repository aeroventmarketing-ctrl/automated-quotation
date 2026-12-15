"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { markCashVoucherPrinted } from "../../actions";

/**
 * Print the voucher. Printing (this button or the browser's own print) marks it
 * printed, which clears an "Edited after printing — reprint" flag
 * (lib/cash-request-edit).
 */
export function PrintButton({ id }: { id: string }) {
  useEffect(() => {
    const mark = () => { void markCashVoucherPrinted(id).catch(() => {}); };
    window.addEventListener("beforeprint", mark);
    return () => window.removeEventListener("beforeprint", mark);
  }, [id]);
  return (
    <Button size="sm" className="no-print" onClick={() => window.print()}>
      Print / Save PDF
    </Button>
  );
}
