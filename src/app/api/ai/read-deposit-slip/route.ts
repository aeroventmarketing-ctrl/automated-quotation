import { NextRequest, NextResponse } from "next/server";
import { isCurrentAccountOwner } from "@/lib/account";
import sharp from "sharp";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { getCurrentUser, isAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { downloadFromStorage } from "@/lib/storage";
import { callClaudeJson, type ContentBlock } from "@/lib/ai/client";
import { depositSlipReadSchema } from "@/lib/ai/schemas";
import { AI_DEPOSIT_SLIP_READ_LIMIT } from "@/lib/ai/limits";
import { coerceReadCounts, readsUsed, readsLeft, canReadAgain, bumpReadCount, readLimitMessage, type ReadCounts } from "@/lib/ai/read-allowance";
import { getWorkflowRoles, userHasWorkflowRole } from "@/lib/workflow-roles";
import { getCounterSaleViewer } from "@/lib/counter-sale-access";
import type { SlipValidation } from "@/lib/payment-slip";

export const runtime = "nodejs";
export const maxDuration = 60;

/**
 * The proof belongs either to an order (`quotationId`) or to a counter sale
 * (`counterSaleId`) — exactly one. Both keep a Payments Collected list of the
 * same shape, so they read their slips through the same prompt; only where the
 * file lives, who may read it, and where the read count is kept differ.
 */
const bodySchema = z.object({
  quotationId: z.string().optional(),
  counterSaleId: z.string().optional(),
  path: z.string(),
  uploadedAt: z.string().optional(), // the proof's upload timestamp (used as the payment date for a BIR 2307)
}).refine((b) => !!b.quotationId !== !!b.counterSaleId, "Provide either quotationId or counterSaleId.");

const IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/gif", "image/webp"]);

const SYSTEM = `You read a proof of payment for a Philippine company to auto-fill a collected payment's DATE and AMOUNT.
The proof is a bank deposit slip, a bank/e-wallet transfer confirmation (e.g. InstaPay, PESONet, GCash), or an official receipt.

CRITICAL RULES:
- Only trust the bank's MACHINE-VALIDATION imprint (the teller machine's printed stamp of date, amount and reference) or fully COMPUTER-GENERATED text (a bank-app / online-transfer / e-wallet confirmation, or a computer-printed receipt).
- IGNORE anything HANDWRITTEN, and IGNORE any text/label/annotation drawn or overlaid ON TOP of a screenshot by a person. Read ONLY the bank/app's own printed fields. If the amount and date are only handwritten, set handwrittenOnly=true and leave date/amount null.
- For a transfer confirmation, the DATE is the "Transaction Date" (or "Date"). The AMOUNT is the payment amount — read its exact digits, and do not confuse it with a reference number, account number, trace number or fee.
- CONVENIENCE / SERVICE / PROCESSING FEE: when the proof shows a base "Amount" PLUS a separate fee line (Convenience Fee / Service Fee / Processing Fee) that add up to a "Total" — common on GCash and other e-wallet bill-payment / buy-load receipts — read the base "Amount" (the payment itself) and IGNORE the fee. Do NOT return the Total. When there is no separate fee line, use the single Amount / Total Amount shown.
- BDO CASH TRANSACTION SLIP / CASH DEPOSIT SLIP (machine-validated): the AMOUNT is the "Cash Deposit" figure. DISREGARD "Cash In" (the cash fed into the machine) and "Cash Out"/"Total Cash Out" (the change returned) — "Cash In" minus "Cash Out" equals the "Cash Deposit". Always read the "Cash Deposit" amount, never "Cash In".
- UNIONBANK ONLINE PAYMENT (UBPP): a UnionBank online transfer is identifiable by a reference starting with "UBPP" followed by digits (e.g. "UBPP20261590") in the heading. The AMOUNT is the "Amount" field — DISREGARD the "Service Fee" (e.g. "+ PHP 25.00"): do not add it and do not use any fee-inclusive total. The DATE is the creation date in the "Created by <name> on <date>" line at the top (the date of creation IS the payment date) — do NOT use the "Transaction Date" field here, which only says "Immediately".
- BIR FORM 2307 (Certificate of Creditable Tax Withheld at Source): identify it by the form number "2307" printed at the UPPER-LEFT of the form. It is a computer-generated document — set computerGenerated=true and documentType to "BIR Form 2307". The AMOUNT is the figure in the "Total" row under the "Tax Withheld for the Quarter" column (the creditable tax withheld). Do NOT read a payment date from the form — leave date null; the system fills the payment date from the file's upload date.
- ACCURACY OVER COMPLETENESS. If the image is blurry, has glare/reflection, is cropped, low-resolution, or you are not highly sure of the EXACT digits, set a LOW confidence, leave the unreadable field null, and add a warning. NEVER guess, approximate, or invent an amount or date.
- Amounts are Philippine pesos; ignore the "₱"/"PHP" symbol and thousands separators. Return the date as YYYY-MM-DD.
Return STRICT JSON only.`;

const USER_PROMPT = `From the attached proof of payment, return JSON with this exact shape:
{
  "documentType": string|null,      // e.g. "InstaPay transfer", "bank deposit slip", "official receipt"
  "machineValidated": boolean,      // true if a bank teller MACHINE-VALIDATION imprint is present
  "computerGenerated": boolean,     // true if the proof is fully computer-generated (app / e-transfer / printed receipt)
  "handwrittenOnly": boolean,       // true if the date/amount are ONLY handwritten
  "date": string|null,              // YYYY-MM-DD from the Transaction Date / Date (null if unsure)
  "amount": number|null,            // peso payment Amount, EXCLUDING any convenience/service fee (null if unsure)
  "reference": string|null,         // reference / transaction / trace / OR number if shown
  "bank": string|null,              // bank / e-wallet name if shown
  "confidence": number,             // 0..1 — how sure you are of the EXACT amount + date digits (low if blurry/glare/cropped)
  "warnings": [ string ]            // e.g. "image blurry", "glare over amount", "amount handwritten"
}`;

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  let body: z.infer<typeof bodySchema>;
  try {
    body = bodySchema.parse(await req.json());
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }
  const admin = isAdmin(user);

  // Resolve which record this proof hangs off: an order or a counter sale. Each
  // answers the same three questions — is the file ours, may this person read it,
  // and how many reads has it spent — then takes the validation stamp at the end.
  let subject: "order" | "sale";
  /**
   * Reads spent PER PROOF, not per order — the owner's *"allow unlimited number
   * of rows but limit to 3 reads per row."* One shared number let an order with
   * four payments read three of them and refuse the fourth, which nobody had
   * read at all.
   */
  let counts: ReadCounts;
  let persist: (stamp: SlipValidation, nextCounts: ReadCounts) => Promise<void>;
  /**
   * True only in the window where this code is live and migration 0053 has not
   * been run yet — the count is then the SALE's old total, not this proof's, and
   * the message must not promise the other rows an allowance they don't have.
   */
  let legacyPerSale = false;

  if (body.counterSaleId) {
    subject = "sale";
    if (!body.path.startsWith(`counter-sales/${body.counterSaleId}/`)) {
      return NextResponse.json({ error: "That file doesn't belong to this sale." }, { status: 400 });
    }
    // Anyone who may use Counter Sales may read its slips — the same audience
    // that records the payment in the first place.
    const { allowed } = await getCounterSaleViewer();
    if (!allowed) return NextResponse.json({ error: "Not allowed" }, { status: 403 });
    /**
     * `slipReadCounts` (migration 0053) may not exist yet: this code deploys on
     * push and the migration is run by hand afterwards. In that window the query
     * throws, so fall back to the old per-sale Int and keep the OLD behaviour
     * rather than failing the read or silently handing out unlimited ones. The
     * fallback disappears the moment the column lands.
     */
    const sale = await prisma.counterSale
      .findUnique({ where: { id: body.counterSaleId }, select: { slipReadCounts: true } })
      .catch(() => null);
    if (sale) {
      counts = coerceReadCounts(sale.slipReadCounts);
    } else {
      const old = await prisma.counterSale.findUnique({ where: { id: body.counterSaleId }, select: { slipReads: true } }).catch(() => null);
      if (!old) return NextResponse.json({ error: "Sale not found" }, { status: 404 });
      legacyPerSale = true;
      // One number for the whole sale, presented under this proof's key so the
      // cap below reads it — the pre-0053 behaviour, unchanged.
      counts = old.slipReads > 0 ? { [body.path]: old.slipReads } : {};
    }
    // A counter sale keeps no classification blob, so only the counts are kept —
    // the figures are shown to the person reading and saved with the payment.
    //
    // The old per-sale `slipReads` Int is deliberately NOT carried across once
    // the column exists. It counted the wrong thing, and spending a whole sale's
    // total on whichever proof is read next would charge that row for reads it
    // never had.
    persist = async (_stamp, nextCounts) => {
      if (legacyPerSale) {
        await prisma.counterSale.update({
          where: { id: body.counterSaleId! },
          data: { slipReads: readsUsed(nextCounts, body.path) },
        });
        return;
      }
      await prisma.counterSale.update({
        where: { id: body.counterSaleId! },
        data: { slipReadCounts: nextCounts as unknown as Prisma.InputJsonValue },
      });
    };
  } else {
    subject = "order";
    // The proof must belong to this order's sale uploads.
    if (!body.path.startsWith(`sales/${body.quotationId}/`)) {
      return NextResponse.json({ error: "That file doesn't belong to this order." }, { status: 400 });
    }

    const quote = await prisma.quotation.findUnique({
      where: { id: body.quotationId },
      select: { id: true, preparedById: true, classification: true, inquiry: { select: { customerId: true } } },
    });
    if (!quote) return NextResponse.json({ error: "Order not found" }, { status: 404 });

    // Same audience that may record a payment.
    const roles = await getWorkflowRoles();
    const allowed = admin
      || quote.preparedById === user.id
      // The client's current sales in-charge — an account transferred to them
      // keeps the previous salesperson as the preparer (the owner's 3231S, Flor Gil).
      || (!!quote.inquiry?.customerId && (await isCurrentAccountOwner(quote.inquiry.customerId, user.id)))
      || user.role === "ENGINEER"
      || userHasWorkflowRole(roles, user.id, "accounting")
      || userHasWorkflowRole(roles, user.id, "payment_approver");
    if (!allowed) return NextResponse.json({ error: "Not allowed" }, { status: 403 });

    const cls = ((quote.classification as Record<string, unknown> | null) ?? {}) as Record<string, unknown>;
    // Keyed by proof path, beside the `slipValidations` stamps — which were
    // already per proof, so only the COUNT was ever the odd one out. The old
    // per-order `depositSlipReadCount` is left where it lies and ignored: it
    // counted the wrong thing, and spending it on whichever row is read next
    // would charge that row for reads it never had.
    counts = coerceReadCounts(cls.depositSlipReads);
    // Stamp the validation on the classification so the save action can enforce
    // it and follow the machine/computer figures.
    persist = async (stamp, nextCounts) => {
      const slipValidations = { ...((cls.slipValidations as Record<string, unknown>) ?? {}), [body.path]: stamp };
      await prisma.quotation.update({
        where: { id: body.quotationId },
        data: { classification: { ...cls, slipValidations, depositSlipReads: nextCounts } as unknown as Prisma.InputJsonValue },
      });
    };
  }

  // Cap the AI reads PER PROOF so figures are verified by hand instead of relying
  // on repeated reads. Admins are exempt (no limit, and their reads don't consume
  // anyone else's allowance). Every other row keeps its own three.
  if (!canReadAgain(counts, body.path, AI_DEPOSIT_SLIP_READ_LIMIT, { unlimited: admin })) {
    return NextResponse.json({
      error: legacyPerSale
        // Pre-0053 wording, for the deploy window only.
        ? `AI read limit reached (${AI_DEPOSIT_SLIP_READ_LIMIT} of ${AI_DEPOSIT_SLIP_READ_LIMIT} used for this sale). Check the slip and enter the figures manually — or ask an admin.`
        : readLimitMessage(AI_DEPOSIT_SLIP_READ_LIMIT, subject === "sale" ? "proof" : "payment proof", "an admin"),
      limitReached: true,
      reads: readsUsed(counts, body.path),
      limit: AI_DEPOSIT_SLIP_READ_LIMIT,
    }, { status: 429 });
  }

  // Build the image / document content block.
  const content: ContentBlock[] = [];
  try {
    const { base64, contentType } = await downloadFromStorage(body.path);
    if (IMAGE_TYPES.has(contentType)) {
      let mediaType = contentType;
      let data = base64;
      try {
        const out = await sharp(Buffer.from(base64, "base64"))
          .rotate()
          .resize({ width: 1568, height: 1568, fit: "inside", withoutEnlargement: true })
          .jpeg({ quality: 80 })
          .toBuffer();
        data = out.toString("base64");
        mediaType = "image/jpeg";
      } catch { /* fall back to the original bytes */ }
      content.push({ type: "image", image: { mediaType, base64: data } });
    } else if (contentType === "application/pdf" || body.path.toLowerCase().endsWith(".pdf")) {
      content.push({ type: "document", document: { base64 } });
    } else {
      return NextResponse.json({ error: "Auto-read supports photos/images (JPG, PNG) and PDFs only." }, { status: 422 });
    }
  } catch {
    return NextResponse.json({ error: "Couldn't open the uploaded file." }, { status: 502 });
  }
  content.push({ type: "text", text: USER_PROMPT });

  try {
    const r = await callClaudeJson({ system: SYSTEM, content, schema: depositSlipReadSchema, maxTokens: 1000 });
    let date = r.date ?? null;
    const amount = r.amount ?? null;
    // BIR Form 2307 carries no single payment date — use the proof's upload date
    // (falling back to now if the client didn't send it).
    const isBir2307 = /2307/.test(r.documentType ?? "");
    if (isBir2307 && !date) {
      const uploaded = body.uploadedAt ? new Date(body.uploadedAt) : new Date();
      const src = Number.isNaN(uploaded.getTime()) ? new Date() : uploaded;
      date = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila", year: "numeric", month: "2-digit", day: "2-digit" }).format(src);
    }
    // Require decent confidence so a blurry / glare photo is refused rather than
    // guessed. If the model didn't return a number, treat it as unsure.
    const CONFIDENCE_MIN = 0.7;
    const confidence = typeof r.confidence === "number" ? r.confidence : 0;
    const validated = Boolean(
      (r.machineValidated || r.computerGenerated) && !r.handwrittenOnly
      && date != null && amount != null && confidence >= CONFIDENCE_MIN,
    );

    const stamp: SlipValidation = {
      path: body.path,
      validated,
      date,
      amount,
      reference: r.reference ?? null,
      bank: r.bank ?? null,
      readByName: user.name,
      readAt: new Date().toISOString(),
    };
    // This proof's own tally. An admin's read costs nobody anything.
    const nextCounts = bumpReadCount(counts, body.path, { unlimited: admin });
    await persist(stamp, nextCounts);

    const warnings = [...(r.warnings ?? [])];
    if (!validated) {
      if ((r.machineValidated || r.computerGenerated) && !r.handwrittenOnly && date != null && amount != null && confidence < CONFIDENCE_MIN) {
        warnings.push("The image is unclear (blurry / glare), so the figures weren't auto-filled. Upload a clearer copy or enter them manually.");
      } else if (!warnings.length) {
        warnings.push("No machine validation / computer-generated text found — handwritten figures are not accepted.");
      }
    }
    return NextResponse.json({
      validated,
      confidence,
      date,
      amount,
      reference: r.reference ?? null,
      bank: r.bank ?? null,
      documentType: r.documentType ?? null,
      warnings,
      // All three are about THIS proof, not the order.
      reads: readsUsed(nextCounts, body.path),
      limit: admin ? null : AI_DEPOSIT_SLIP_READ_LIMIT,
      remaining: readsLeft(nextCounts, body.path, AI_DEPOSIT_SLIP_READ_LIMIT, { unlimited: admin }),
    });
  } catch (err) {
    console.error("read-deposit-slip error", err);
    const detail = err instanceof Error ? err.message : String(err);
    let error: string;
    if (/(ANTHROPIC_API_KEY|OPENROUTER_API_KEY) is not set/i.test(detail)) {
      error = "The AI key isn't set on the server. Add it to your hosting environment variables and redeploy — or enter the figures manually.";
    } else if (/model/i.test(detail) && /(not_found|404|does not exist|invalid)/i.test(detail)) {
      error = `The configured AI model isn't valid (${detail}). Set the model env var to a current model and redeploy.`;
    } else if (/credit|insufficient|balance|quota|payment/i.test(detail)) {
      error = `The AI account has no credit / billing isn't set up (${detail}). Top up the provider account, then retry.`;
    } else if (/401|403|authentication|invalid x-api-key|permission/i.test(detail)) {
      error = "The AI key was rejected (authentication error). Check the key is correct and active.";
    } else {
      error = `Could not read the slip: ${detail}. You can enter the figures manually.`;
    }
    return NextResponse.json({ error }, { status: 502 });
  }
}
