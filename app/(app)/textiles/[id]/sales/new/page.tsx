import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { db } from "@/lib/db";
import { computeInvestment, investmentInclude } from "@/lib/calc";
import { SaleForm } from "@/app/(app)/investments/[id]/sales/new/SaleForm";

export const dynamic = "force-dynamic";

export default async function NewSale({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const inv = await db.investment.findUnique({
    where: { id },
    include: investmentInclude,
  });
  if (!inv || inv.kind !== "TEXTILE") notFound();
  if (inv.status === "CLOSED") redirect(`/textiles/${id}`);
  const c = computeInvestment(inv);
  const options = c.items.map((i) => ({ id: i.id, name: i.code ? `${i.code} ${i.name}` : i.name, remaining: i.remaining }));
  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <div>
        <Link href={`/textiles/${id}`} className="text-sm text-choc-500 hover:underline">← Back to {inv.code}</Link>
        <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-choc-900">Add Sale · {inv.code}</h1>
      </div>
      <SaleForm investmentId={id} options={options} noun="item" />
    </div>
  );
}
