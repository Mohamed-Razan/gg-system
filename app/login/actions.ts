"use server";

import { redirect } from "next/navigation";
import { checkCredentials, endSession, startSession } from "@/lib/auth";

export async function login(_prev: { error?: string } | undefined, formData: FormData) {
  const username = String(formData.get("username") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  if (!(await checkCredentials(username, password))) {
    return { error: "Invalid username or password" };
  }
  await startSession(username);
  redirect("/");
}

export async function logout() {
  await endSession();
  redirect("/login");
}
