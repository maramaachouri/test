
import { describe, expect, it } from "vitest";
import { loginSchema } from "@/features/auth/presentation/schemas/login-schema";

describe("loginSchema", () => {
  it("accepts valid login data", () => {
    const result = loginSchema.safeParse({
      email: "user@example.com",
      password: "Password123",
    });

    expect(result.success).toBe(true);
  });

  it("trims and transforms email to lowercase", () => {
    const result = loginSchema.safeParse({
      email: "  USER@EXAMPLE.COM  ",
      password: "Password123",
    });

    expect(result.success).toBe(true);

    if (result.success) {
      expect(result.data.email).toBe("user@example.com");
    }
  });

  it("rejects an invalid email", () => {
    const result = loginSchema.safeParse({
      email: "invalid-email",
      password: "Password123",
    });

    expect(result.success).toBe(false);
  });

  it("rejects an email longer than 255 characters", () => {
    const result = loginSchema.safeParse({
      email: `${"a".repeat(244)}@example.com`,
      password: "Password123",
    });

    expect(result.success).toBe(false);
  });

  it("rejects an empty password", () => {
    const result = loginSchema.safeParse({
      email: "user@example.com",
      password: "",
    });

    expect(result.success).toBe(false);
  });

  it("rejects a missing email", () => {
    const result = loginSchema.safeParse({
      password: "Password123",
    });

    expect(result.success).toBe(false);
  });

  it("rejects a missing password", () => {
    const result = loginSchema.safeParse({
      email: "user@example.com",
    });

    expect(result.success).toBe(false);
  });
});
