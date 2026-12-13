import Link from "next/link";
import { db } from "@/lib/db";
import { computeInvestment, investmentInclude } from "@/lib/calc";
import { lkr } from "@/lib/format";
import { BrandLogo } from "@/app/Brand";

export const dynamic = "force-dynamic";

export default async function Home() {
  const all = await db.investment.findMany({ include: investmentInclude });
  const rows = all.map((inv) => ({ inv, c: computeInvestment(inv) }));

  const sections = [
    {
      kind: "CHOCOLATE",
      brand: "CHOCOFY",
      title: "Chocolates",
      blurb: "Chocolate import & wholesale investments",
      href: "/chocolates",
      newHref: "/investments/new",
    },
    {
      kind: "TEXTILE",
      brand: "STREETFIT",
      title: "Textiles",
      blurb: "Clothing import & wholesale investments",
      href: "/textiles",
      newHref: "/textiles/new",
    },
  ] as const;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-choc-900 sm:text-3xl">Home</h1>
        <p className="text-sm text-choc-500">Choose a business to manage. Chocofy (chocolates) and Street Fit (textiles) are kept completely separate.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {sections.map((s) => {
          const mine = rows.filter((r) => r.inv.kind === s.kind);
          const open = mine.filter((r) => r.inv.status === "OPEN").length;
          const cost = mine.reduce((t, r) => t + r.c.totalCost, 0);
          const sales = mine.reduce((t, r) => t + r.c.revenue, 0);
          return (
            <div key={s.kind} className="card space-y-4">
              <Link href={s.href} className="group flex items-center gap-4">
                <BrandLogo brand={s.brand} className="h-14 w-auto shrink-0 rounded-xl" />
                <span className="min-w-0">
                  <span className="block text-xl font-extrabold text-choc-800 group-hover:text-choc-600">{s.title}</span>
                  <span className="block text-sm text-choc-500">{s.blurb}</span>
                </span>
              </Link>
              <dl className="grid grid-cols-3 gap-3 text-sm">
                <div><dt className="text-[11px] uppercase text-choc-400">Investments</dt><dd className="font-semibold tabular-nums">{mine.length} <span className="text-xs font-normal text-choc-400">({open} open)</span></dd></div>
                <div><dt className="text-[11px] uppercase text-choc-400">Cost</dt><dd className="font-semibold tabular-nums">{lkr(cost)}</dd></div>
                <div><dt className="text-[11px] uppercase text-choc-400">Sales</dt><dd className="font-semibold tabular-nums">{lkr(sales)}</dd></div>
              </dl>
              <div className="flex gap-2">
                <Link href={s.href} className="btn-secondary flex-1">Open dashboard</Link>
                <Link href={s.newHref} className="btn-primary flex-1">+ New Investment</Link>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
