"use client";

import { useActionState, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import type { FormState } from "@/app/actions";

/** A delete button that asks for the admin password before the delete action runs. */
export function DeleteButton({
  action,
  label,
  message,
  className = "btn-danger",
}: {
  action: (fd: FormData) => Promise<FormState>;
  label: string;
  message: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [state, formAction, pending] = useActionState(async (_prev: FormState, fd: FormData) => action(fd), undefined);

  useEffect(() => {
    if (state?.ok) setOpen(false);
  }, [state]);

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={`${className} w-full`}>
        {label}
      </button>
      {open &&
        createPortal(
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
            onClick={(e) => e.target === e.currentTarget && !pending && setOpen(false)}
          >
            <form action={formAction} className="w-full max-w-sm space-y-4 rounded-2xl bg-white p-5 shadow-2xl">
              <div>
                <h2 className="text-lg font-bold text-choc-900">Confirm delete</h2>
                <p className="mt-1 text-sm text-choc-600">{message}</p>
              </div>
              <label className="block">
                <span className="field-label">Admin password</span>
                <input name="password" type="password" required autoFocus autoComplete="current-password" className="input mt-1" />
              </label>
              {state?.error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>}
              <div className="flex justify-end gap-2">
                <button type="button" disabled={pending} onClick={() => setOpen(false)} className="btn-secondary">Cancel</button>
                <button disabled={pending} className="btn-danger">{pending ? "Deleting..." : "Delete"}</button>
              </div>
            </form>
          </div>,
          document.body,
        )}
    </>
  );
}
