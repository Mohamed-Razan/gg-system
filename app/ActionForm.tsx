"use client";

import { useActionState, useEffect, useRef } from "react";
import type { FormState } from "./actions";

type Props = {
  action: (prev: FormState, fd: FormData) => Promise<FormState>;
  children: React.ReactNode;
  submitLabel: string;
  className?: string;
  resetOnSuccess?: boolean;
  buttonClass?: string;
};

export function ActionForm({ action, children, submitLabel, className, resetOnSuccess, buttonClass }: Props) {
  const [state, formAction, pending] = useActionState(action, undefined);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok && resetOnSuccess) ref.current?.reset();
  }, [state, resetOnSuccess]);
  return (
    <form ref={ref} action={formAction} className={className}>
      {children}
      <div className="col-span-full mt-1 flex flex-wrap items-center gap-3">
        <button disabled={pending} className={`${buttonClass ?? "btn-primary"} w-full sm:w-auto`}>
          {pending ? "Saving..." : submitLabel}
        </button>
        {state?.error && <span className="text-sm text-red-600">{state.error}</span>}
        {state?.ok && <span className="text-sm text-green-700">Saved</span>}
      </div>
    </form>
  );
}
