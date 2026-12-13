"use client";

import { useActionState } from "react";
import { BrandLogo } from "@/app/Brand";
import { login } from "./actions";

export default function LoginPage() {
  const [state, action, pending] = useActionState(login, undefined);
  return (
    <main className="flex min-h-screen items-center justify-center bg-linear-to-br from-choc-900 via-choc-800 to-choc-600 px-4 py-10">
      <form action={action} className="w-full max-w-sm space-y-5 rounded-3xl bg-white p-7 shadow-2xl sm:p-8">
        <div className="text-center">
          <BrandLogo brand="STREETFIT" priority className="mx-auto h-auto w-64 max-w-full rounded-xl shadow-lg" />
          <h1 className="mt-4 text-2xl font-extrabold tracking-tight text-choc-900">Welcome back</h1>
          <p className="text-sm text-choc-500">Sign in to manage Street Fit &amp; Chocofy</p>
        </div>
        <label className="block">
          <span className="field-label">Username</span>
          <input name="username" required autoComplete="username" autoCapitalize="none" className="input mt-1" />
        </label>
        <label className="block">
          <span className="field-label">Password</span>
          <input name="password" type="password" required autoComplete="current-password" className="input mt-1" />
        </label>
        {state?.error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>}
        <button disabled={pending} className="btn-primary w-full">
          {pending ? "Signing in..." : "Sign in"}
        </button>
      </form>
    </main>
  );
}
