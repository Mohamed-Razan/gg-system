import Link from "next/link";
import { ActionForm } from "@/app/ActionForm";
import { createTextileInvestment } from "@/app/actions";

export default function NewInvestment() {
  return (
    <div className="mx-auto max-w-xl space-y-4">
      <div>
        <Link href="/textiles" className="text-sm text-choc-500 hover:underline">← Textiles</Link>
        <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-choc-900">New Textile Investment</h1>
      </div>
      <div className="card">
        <ActionForm action={createTextileInvestment} submitLabel="Create investment" className="grid gap-4">
          <label className="block">
            <span className="field-label">Agreement code</span>
            <input name="code" required placeholder="GGP001" autoCapitalize="characters" className="input mt-1 uppercase" />
          </label>
          <label className="block">
            <span className="field-label">Investor name</span>
            <input name="investorName" required className="input mt-1" />
          </label>
          <label className="block">
            <span className="field-label">Investor code</span>
            <input name="investorCode" required placeholder="RZ1" autoCapitalize="characters" className="input mt-1 uppercase" />
          </label>
          <label className="block">
            <span className="field-label">Description</span>
            <textarea name="description" rows={3} className="input mt-1" />
          </label>
          <p className="hint">After creating, add the items (code, quantity, price and clearance cost per piece), the total purchase cost and other costs.</p>
        </ActionForm>
      </div>
    </div>
  );
}
