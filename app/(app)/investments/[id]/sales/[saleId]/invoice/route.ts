import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAuth } from "@/lib/auth";
import { buildInvoicePdf } from "@/lib/invoice";
import { dateStr } from "@/lib/format";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(req: Request, ctx: { params: Promise<{ id: string; saleId: string }> }) {
  await requireAuth();
  try {
    return await buildResponse(ctx);
  } catch (e) {
    // Log the real cause (visible in Vercel runtime logs) instead of an empty 500 page.
    console.error("Invoice generation failed", e);
    const msg = e instanceof Error ? `${e.name}: ${e.message}` : String(e);
    return NextResponse.json({ error: "Could not generate the invoice", detail: msg }, { status: 500 });
  }
}

async function buildResponse({ params }: { params: Promise<{ id: string; saleId: string }> }) {
  const { id, saleId } = await params;
  const sale = await db.sale.findFirst({
    where: { id: saleId, investmentId: id },
    include: { investment: true, lines: { include: { item: true } }, payments: true },
  });
  if (!sale) return new NextResponse("Not found", { status: 404 });

  // The invoice number carries the brand, not the internal investment code.
  const brand = sale.investment.kind === "TEXTILE" ? "STREETFIT" : "CHOCOFY";
  const invoiceNo = `${brand}-${sale.id.slice(-6).toUpperCase()}`;
  const pdf = await buildInvoicePdf({
    brand,
    invoiceNo,
    buyerName: sale.buyerName,
    date: dateStr(sale.date),
    saleType: sale.type,
    paid: sale.payments.reduce((t, p) => t + p.amount, 0),
    lines: sale.lines.map((l) => ({ name: l.item.code ? `${l.item.code} ${l.item.name}` : l.item.name, quantity: l.quantity, unitPrice: l.unitPrice })),
  });

  const safeBuyer = sale.buyerName.replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-|-$/g, "") || "buyer";
  return new NextResponse(Buffer.from(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="Invoice-${invoiceNo}-${safeBuyer}.pdf"`,
      "Cache-Control": "no-store",
    },
  });
}
