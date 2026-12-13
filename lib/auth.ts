import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import bcrypt from "bcryptjs";
import { COOKIE_NAME, SESSION_MAX_AGE, createSessionToken, verifySessionToken } from "./session";

// Defaults (admin / @Admin123) are used only when env vars are not set.
const DEFAULT_USERNAME = "admin";
const DEFAULT_PASSWORD = "@Admin123";

export async function checkCredentials(username: string, password: string): Promise<boolean> {
  const expectedUser = process.env.AUTH_USERNAME || DEFAULT_USERNAME;
  if (username !== expectedUser) return false;
  const hash = process.env.AUTH_PASSWORD_HASH;
  if (hash) return bcrypt.compare(password, hash);
  const plain = process.env.AUTH_PASSWORD || DEFAULT_PASSWORD;
  return password === plain;
}

/** Checks a password against the admin password (used to confirm deletes). */
export async function verifyAdminPassword(password: string): Promise<boolean> {
  if (!password) return false;
  const hash = process.env.AUTH_PASSWORD_HASH;
  if (hash) return bcrypt.compare(password, hash);
  return password === (process.env.AUTH_PASSWORD || DEFAULT_PASSWORD);
}

export async function startSession(username: string) {
  const token = await createSessionToken(username);
  (await cookies()).set(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE,
  });
}

export async function endSession() {
  (await cookies()).delete(COOKIE_NAME);
}

export async function requireAuth() {
  const token = (await cookies()).get(COOKIE_NAME)?.value;
  if (!(await verifySessionToken(token))) redirect("/login");
}
