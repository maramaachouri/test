
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuthError } from "@/features/auth/domain/auth-error";

const mocks = vi.hoisted(() => ({
  registerExecute: vi.fn(),
  redirect: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  redirect: mocks.redirect,
}));

vi.mock("@/features/auth/infrastructure/auth-container", () => ({
  authContainer: {
    registerUser: { execute: mocks.registerExecute },
  },
}));

import { registerAction } from "@/features/auth/presentation/actions/register-action";

function createFormData(
  name: string,
  email: string,
  password: string
) {
  const formData = new FormData();
  formData.set("name", name);
  formData.set("email", email);
  formData.set("password", password);
  return formData;
}

describe("registerAction", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns validation errors for invalid data", async () => {
    const result = await registerAction(
      { success: false },
      createFormData("A", "invalid-email", "123")
    );

    expect(result.success).toBe(false);
    expect(result.message).toBe(
      "Veuillez corriger les champs indiqués."
    );
    expect(result.errors).toBeDefined();
    expect(mocks.registerExecute).not.toHaveBeenCalled();
  });

  it("registers successfully and redirects to login", async () => {
    mocks.registerExecute.mockResolvedValue({
      id: "user-1",
      name: "Maram",
      email: "maram@example.com",
      role: "USER",
    });

    const result = await registerAction(
      { success: false },
      createFormData(
        "Maram",
        "MARAM@EXAMPLE.COM",
        "Password123"
      )
    );

    expect(result).toBeUndefined();
    expect(mocks.registerExecute).toHaveBeenCalledWith({
      name: "Maram",
      email: "maram@example.com",
      password: "Password123",
    });
    expect(mocks.redirect).toHaveBeenCalledWith(
      "/login?registered=1"
    );
  });

  it("returns the message when an AuthError occurs", async () => {
    mocks.registerExecute.mockRejectedValue(
      new AuthError(
        "EMAIL_ALREADY_EXISTS",
        "Cette adresse existe déjà."
      )
    );

    const result = await registerAction(
      { success: false },
      createFormData("Maram", "maram@example.com", "Password123")
    );

    expect(result.success).toBe(false);
    expect(result.message).toBe("Cette adresse existe déjà.");
  });

  it("returns a specific message for Prisma P2002", async () => {
    mocks.registerExecute.mockRejectedValue({
      code: "P2002",
    });

    const result = await registerAction(
      { success: false },
      createFormData("Maram", "maram@example.com", "Password123")
    );

    expect(result.success).toBe(false);
    expect(result.message).toBe(
      "Cette adresse e-mail est déjà utilisée."
    );
  });

  it("returns a generic message for unexpected errors", async () => {
    mocks.registerExecute.mockRejectedValue(
      new Error("Unexpected error")
    );

    const consoleSpy = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});

    try {
      const result = await registerAction(
        { success: false },
        createFormData("Maram", "maram@example.com", "Password123")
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
});
