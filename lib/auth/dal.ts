
import "server-only";

import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { authContainer } from "@/features/auth/infrastructure/auth-container";
import { AuthError } from "@/features/auth/domain/auth-error";
import type { AuthUser, UserRole } from "@/features/auth/domain/user";
import { SESSION_COOKIE_NAME } from "./session";

// Cache uniquement la vérification du token.
// Le token est fourni depuis le contexte de la requête.
const verifyUserSession = cache(
  async (token: string): Promise<AuthUser | null> => {
    try {
      return await authContainer.verifySession.execute(token);
    } catch (error) {
      if (error instanceof AuthError) {
        return null;
      }

      throw error;
    }
  }
);

// Lecture des cookies hors de React cache.
export async function getCurrentUser(): Promise<AuthUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;

  if (!token) {
    return null;
  }

  return verifyUserSession(token);
}

export async function requireUser(): Promise<AuthUser> {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login");
  }

  return user;
}

export async function requireRole(
  allowedRoles: UserRole[]
): Promise<AuthUser> {
  const user = await requireUser();

  if (!allowedRoles.includes(user.role)) {
    redirect("/unauthorized");
  }

  return user;
}
