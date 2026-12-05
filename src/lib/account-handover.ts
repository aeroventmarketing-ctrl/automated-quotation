/**
 * A salesperson's open work on one client — what moves with the account when it
 * is transferred (customers/actions `transferAccount`, `handOverOpenWork`), and
 * what the profile's "Hand over open work" offer counts. One definition, so the
 * offer never shows for work the hand-over wouldn't move.
 *
 *  - inquiries still being worked (New / Drafting / Quoted / Sent) with no
 *    confirmed order on them;
 *  - quotations not confirmed, and not a sibling of a confirmed one (an older
 *    revision of a won inquiry), on an inquiry that isn't Won / Lost.
 */
import { prisma } from "@/lib/db";
import { saleFromClassification, isSaleConfirmed } from "@/lib/sale";
import { OPEN_INQUIRY_STATUSES } from "@/lib/account-transfer";

const confirmed = (c: unknown) => {
  const sale = saleFromClassification(c);
  return !!sale && isSaleConfirmed(sale);
};

export async function openWorkOf(customerId: string, userId: string): Promise<{ inquiryIds: string[]; quotationIds: string[] }> {
  const [inquiries, quotes] = await Promise.all([
    prisma.inquiry.findMany({
      where: { customerId, createdById: userId, status: { in: [...OPEN_INQUIRY_STATUSES] } },
      select: { id: true, quotations: { select: { classification: true } } },
    }),
    prisma.quotation.findMany({
      where: { preparedById: userId, inquiry: { customerId, status: { notIn: ["WON", "LOST"] } } },
      select: { id: true, inquiryId: true, classification: true },
    }),
  ]);
  const wonInquiries = new Set(quotes.filter((q) => confirmed(q.classification)).map((q) => q.inquiryId));
  return {
    inquiryIds: inquiries.filter((i) => !i.quotations.some((q) => confirmed(q.classification))).map((i) => i.id),
    quotationIds: quotes.filter((q) => !confirmed(q.classification) && !wonInquiries.has(q.inquiryId)).map((q) => q.id),
  };
}
