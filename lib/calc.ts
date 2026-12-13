import type { Prisma } from "@prisma/client";

export const OWNER_PCT = 0.8;
export const INVESTOR_PCT = 0.2;

export const investmentInclude = {
  items: true,
  costs: true,
  sales: { include: { lines: true, payments: true } },
  cashEntries: true,
} satisfies Prisma.InvestmentInclude;

export type InvestmentFull = Prisma.InvestmentGetPayload<{ include: typeof investmentInclude }>;

const EPS = 0.005;

export type SalePaymentStatus = "PAID" | "PARTIAL" | "UNPAID";

export function saleSummary(sale: InvestmentFull["sales"][number]) {
  const total = sale.lines.reduce((t, l) => t + l.quantity * l.unitPrice, 0);
  const paid = sale.payments.reduce((t, p) => t + p.amount, 0);
  const balance = Math.max(0, total - paid);
  const status: SalePaymentStatus = balance <= EPS ? "PAID" : paid <= EPS ? "UNPAID" : "PARTIAL";
  return { total, paid, balance, status };
}

export function computeInvestment(inv: InvestmentFull) {
  const isTextile = inv.kind === "TEXTILE";
  const otherCostsTotal = inv.costs.reduce((s, c) => s + c.amount, 0);
  // Textiles: clearance cost is calculated from the items (qty × clearance cost per piece).
  const clearanceCost = isTextile
    ? inv.items.reduce((s, i) => s + i.quantity * i.clearancePerPiece, 0)
    : inv.clearanceCost;
  const extraCosts = clearanceCost + otherCostsTotal;
  const totalCost = inv.purchaseCost + extraCosts;

  const totalWeightG = inv.items.reduce((s, i) => s + i.quantity * i.unitWeight, 0);
  const totalPieces = inv.items.reduce((s, i) => s + i.quantity, 0);

  const soldByItem = new Map<string, number>();
  const revenueByItem = new Map<string, number>();
  let revenue = 0;
  for (const sale of inv.sales) {
    for (const l of sale.lines) {
      soldByItem.set(l.itemId, (soldByItem.get(l.itemId) ?? 0) + l.quantity);
      revenueByItem.set(l.itemId, (revenueByItem.get(l.itemId) ?? 0) + l.quantity * l.unitPrice);
      revenue += l.quantity * l.unitPrice;
    }
  }

  const items = inv.items.map((i) => {
    const weightG = i.quantity * i.unitWeight;
    // Extra costs (clearance, transport, promotion, other) are spread BY WEIGHT.
    const weightShare = totalWeightG > 0 ? weightG / totalWeightG : totalPieces > 0 ? i.quantity / totalPieces : 0;
    // Textiles: each item carries its own clearance cost; the other costs are spread by pieces.
    const pieceShare = totalPieces > 0 ? i.quantity / totalPieces : 0;
    const allocatedExtra = isTextile
      ? i.quantity * i.clearancePerPiece + otherCostsTotal * pieceShare
      : extraCosts * weightShare;
    // Cost per piece = item's own purchase price per piece + its weight-based share
    // of the other costs. The manually entered total purchase cost is NOT used here.
    const purchasePerPiece = i.unitPrice;
    const extraPerPiece = i.quantity > 0 ? allocatedExtra / i.quantity : 0;
    const allocatedPurchase = i.quantity * i.unitPrice;
    const landedCost = allocatedPurchase + allocatedExtra;
    const sold = soldByItem.get(i.id) ?? 0;
    return {
      ...i,
      weightG,
      weightShare,
      allocatedExtra,
      allocatedPurchase,
      landedCost,
      purchasePerPiece,
      extraPerPiece,
      costPerPiece: purchasePerPiece + extraPerPiece,
      sold,
      remaining: i.quantity - sold,
      revenue: revenueByItem.get(i.id) ?? 0,
    };
  });

  // ---- Cash position ----
  const cashInTotal = inv.cashEntries.filter((e) => e.direction === "IN").reduce((t, e) => t + e.amount, 0);
  const cashOutTotal = inv.cashEntries.filter((e) => e.direction === "OUT").reduce((t, e) => t + e.amount, 0);
  const investorPaidTotal = inv.cashEntries
    .filter((e) => e.direction === "OUT" && e.purpose === "INVESTOR")
    .reduce((t, e) => t + e.amount, 0);
  const investorCashInTotal = inv.cashEntries
    .filter((e) => e.direction === "IN" && e.purpose === "INVESTOR")
    .reduce((t, e) => t + e.amount, 0);
  // Investment amount = cash received from the investor - cash paid to the investor.
  // The cash ledger is for tracking only: it never affects costs or profit.
  const investmentReceived = investorCashInTotal;
  const investmentBalance = investmentReceived - investorPaidTotal;
  const salesCollected = inv.sales.reduce((t, sale) => t + sale.payments.reduce((a, p) => a + p.amount, 0), 0);
  const receivable = Math.max(0, revenue - salesCollected);
  const sumCash = (dir: "IN" | "OUT", purpose: string) =>
    inv.cashEntries.filter((e) => e.direction === dir && e.purpose === purpose).reduce((t, e) => t + e.amount, 0);
  const cashInSales = sumCash("IN", "SALES");
  const cashInOther = cashInTotal - investorCashInTotal - cashInSales;
  const cashOutCost = sumCash("OUT", "COST");
  const cashOutOther = cashOutTotal - investorPaidTotal - cashOutCost;
  // The ledger is for your own tracking and is separate from the main costs / sales:
  // balance = all cash in - all cash out.
  const cashBalance = cashInTotal - cashOutTotal;

  const remainingPieces = items.reduce((s, i) => s + i.remaining, 0);
  const costOfSold = items.reduce((s, i) => s + i.costPerPiece * i.sold, 0);
  const profit = revenue - totalCost;
  return {
    otherCostsTotal,
    clearanceCost,
    extraCosts,
    totalCost,
    totalPieces,
    totalWeightG,
    items,
    remainingPieces,
    revenue,
    investorCashInTotal,
    investmentReceived,
    investorPaidTotal,
    investmentBalance,
    cashInTotal,
    cashInSales,
    cashInOther,
    cashOutTotal,
    cashOutCost,
    cashOutOther,
    salesCollected,
    receivable,
    cashBalance,
    costOfSold,
    profitOnSold: revenue - costOfSold,
    profit,
    ownerShare: profit * OWNER_PCT,
    investorShare: profit * INVESTOR_PCT,
    soldOut: items.length > 0 && remainingPieces <= 0,
  };
}

export type Computed = ReturnType<typeof computeInvestment>;
