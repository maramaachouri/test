
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuthError } from "@/features/auth/domain/auth-error";

const mocks = vi.hoisted(() => ({
  loginExecute: vi.fn(),
  createSessionCookie: vi.fn(),
  redirect: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  redirect: mocks.redirect,
}));

vi.mock("@/features/auth/infrastructure/auth-container", () => ({
  authContainer: {
    loginUser: { execute: mocks.loginExecute },
  },
}));

vi.mock("@/lib/auth/session", () => ({
  createSessionCookie: mocks.createSessionCookie,
}));

import { loginAction } from "@/features/auth/presentation/actions/login-action";

function createFormData(email: string, password: string) {
  const formData = new FormData();
  formData.set("email", email);
  formData.set("password", password);
  return formData;
}

describe("loginAction", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns validation errors for invalid data", async () => {
    const result = await loginAction(
      { success: false },
      createFormData("invalid-email", "")
    );

    expect(result.success).toBe(false);
    expect(result.message).toBe(
      "Veuillez vérifier les informations saisies."
    );
    expect(result.errors).toBeDefined();
    expect(mocks.loginExecute).not.toHaveBeenCalled();
  });

  it("logs in successfully and creates a session cookie", async () => {
    const expiresAt = new Date("2027-01-01");

    mocks.loginExecute.mockResolvedValue({
      sessionToken: "test-token",
      expiresAt,
    });

    const result = await loginAction(
      { success: false },
      createFormData("USER@EXAMPLE.COM", "Password123")
    );

    expect(result).toBeUndefined();
    expect(mocks.loginExecute).toHaveBeenCalledWith({
      email: "user@example.com",
      password: "Password123",
    });
    expect(mocks.createSessionCookie).toHaveBeenCalledWith(
      "test-token",
      expiresAt
    );
    expect(mocks.redirect).toHaveBeenCalledWith("/");
  });

  it("returns the message when an AuthError occurs", async () => {
    mocks.loginExecute.mockRejectedValue(
      new AuthError("INVALID_CREDENTIALS", "Identifiants incorrects.")
    );

    const result = await loginAction(
      { success: false },
      createFormData("user@example.com", "WrongPassword")
    );

    expect(result.success).toBe(false);
    expect(result.message).toBe("Identifiants incorrects.");
    expect(mocks.createSessionCookie).not.toHaveBeenCalled();
    expect(mocks.redirect).not.toHaveBeenCalled();
  });

  it("returns a generic message for unexpected errors", async () => {
    mocks.loginExecute.mockRejectedValue(new Error("Unexpected error"));

    const consoleSpy = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});

    try {
      const result = await loginAction(
        { success: false },
        createFormData("user@example.com", "Password123")
      );

      expect(result.success).toBe(false);
      expect(result.message).toBe(
        "Une erreur est survenue. Veuillez réessayer."
      );
      expect(consoleSpy).toHaveBeenCalled();
    } finally {
      consoleSpy.mockRestore();
    }
  });

  it("returns a generic message when cookie creation fails", async () => {
    mocks.loginExecute.mockResolvedValue({
      sessionToken: "test-token",
      expiresAt: new Date("2027-01-01"),
    });
    mocks.createSessionCookie.mockRejectedValue(
      new Error("Cookie error")
    );

    const consoleSpy = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});

    try {
      const result = await loginAction(
        { success: false },
        createFormData("user@example.com", "Password123")
      );

      expect(result.success).toBe(false);
      expect(result.message).toBe(
        "Une erreur est survenue. Veuillez réessayer."
      );
      expect(mocks.redirect).not.toHaveBeenCalled();
    } finally {
      consoleSpy.mockRestore();
    }
  });
});