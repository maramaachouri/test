
import { describe, expect, it } from "vitest";
import { registerSchema } from "@/features/auth/presentation/schemas/register-schema";

describe("registerSchema", () => {
  it("accepts valid registration data", () => {
    const result = registerSchema.safeParse({
      name: "Maram",
      email: "maram@example.com",
      password: "Password123",
    });

    expect(result.success).toBe(true);
  });

  it("trims the name and email and transforms email to lowercase", () => {
    const result = registerSchema.safeParse({
      name: "  Maram  ",
      email: "  MARAM@EXAMPLE.COM  ",
      password: "Password123",
    });

    expect(result.success).toBe(true);

    if (result.success) {
      expect(result.data.name).toBe("Maram");
      expect(result.data.email).toBe("maram@example.com");
    }
  });

  it("rejects a name shorter than 2 characters", () => {
    const result = registerSchema.safeParse({
      name: "A",
      email: "user@example.com",
      password: "Password123",
    });

    expect(result.success).toBe(false);
  });

  it("rejects a name longer than 100 characters", () => {
    const result = registerSchema.safeParse({
      name: "A".repeat(101),
      email: "user@example.com",
      password: "Password123",
    });

    expect(result.success).toBe(false);
  });

  it("rejects an invalid email", () => {
    const result = registerSchema.safeParse({
      name: "Maram",
      email: "invalid-email",
      password: "Password123",
    });

    expect(result.success).toBe(false);
  });

  it("rejects a password shorter than 8 characters", () => {
    const result = registerSchema.safeParse({
      name: "Maram",
      email: "user@example.com",
      password: "Pass1",
    });

    expect(result.success).toBe(false);
  });

  it("rejects a password without an uppercase letter", () => {
    const result = registerSchema.safeParse({
      name: "Maram",
      email: "user@example.com",
      password: "password123",
    });

    expect(result.success).toBe(false);
  });

  it("rejects a password without a lowercase letter", () => {
    const result = registerSchema.safeParse({
      name: "Maram",
      email: "user@example.com",
      password: "PASSWORD123",
    });

    expect(result.success).toBe(false);
  });

  it("rejects a password without a digit", () => {
    const result = registerSchema.safeParse({
      name: "Maram",
      email: "user@example.com",
      password: "PasswordABC",
    });

    expect(result.success).toBe(false);
  });
});
