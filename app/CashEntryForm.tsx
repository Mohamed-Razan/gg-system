"use client";

import { useState } from "react";
import { ActionForm } from "./ActionForm";
import type { FormState } from "./actions";

type Props = {
  action: (prev: FormState, fd: FormData) => Promise<FormState>;
  today: string;
};

const CATEGORIES = {
  IN: [
    { value: "INVESTOR", label: "From investor" },
    { value: "SALES", label: "Sales" },
  ],
  OUT: [
    { value: "INVESTOR", label: "To investor" },
    { value: "COST", label: "Cost" },
  ],
} as const;

export function CashEntryForm({ action, today }: Props) {
  const [direction, setDirection] = useState<"IN" | "OUT">("IN");
  return (
    <ActionForm action={action} submitLabel="Add entry" resetOnSuccess className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <label className="block">
        <span className="field-label">Type</span>
        <select name="direction" value={direction} onChange={(e) => setDirection(e.target.value as "IN" | "OUT")} className="input mt-1">
          <option value="IN">Cash in</option>
          <option value="OUT">Cash out</option>
        </select>
      </label>
      <label className="block">
        <span className="field-label">{direction === "IN" ? "From" : "To"}</span>
        <select key={direction} name="category" defaultValue={CATEGORIES[direction][0].value} className="input mt-1">
          {CATEGORIES[direction].map((c) => (
            <option key={c.value} value={c.value}>{c.label}</option>
          ))}
        </select>
      </label>
      <label className="block">
        <span className="field-label">Amount (LKR)</span>
        <input name="amount" type="number" inputMode="decimal" step="any" required className="input mt-1" />
      </label>
      <label className="block">
        <span className="field-label">Date</span>
        <input name="date" type="date" defaultValue={today} required className="input mt-1" />
      </label>
      <label className="block sm:col-span-2">
        <span className="field-label">Description (optional)</span>
        <input name="description" className="input mt-1" />
      </label>
    </ActionForm>
  );
}
