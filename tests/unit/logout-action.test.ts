
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  logoutExecute: vi.fn(),
  redirect: vi.fn(),
  cookies: vi.fn(),
  cookieGet: vi.fn(),
  deleteSessionCookie: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  redirect: mocks.redirect,
}));

vi.mock("next/headers", () => ({
  cookies: mocks.cookies,
}));

vi.mock("@/features/auth/infrastructure/auth-container", () => ({
  authContainer: {
    logoutUser: { execute: mocks.logoutExecute },
  },
}));

vi.mock("@/lib/auth/session", () => ({
  SESSION_COOKIE_NAME: "localimpact_session",
  deleteSessionCookie: mocks.deleteSessionCookie,
}));

import { logoutAction } from "@/features/auth/presentation/actions/logout-action";

describe("logoutAction", () => {
  beforeEach(() => {
    vi.clearAllMocks();

    mocks.cookies.mockResolvedValue({
      get: mocks.cookieGet,
    });

    mocks.logoutExecute.mockResolvedValue(undefined);
    mocks.deleteSessionCookie.mockResolvedValue(undefined);
  });

  it("logs out using the session token", async () => {
    mocks.cookieGet.mockReturnValue({
      value: "test-session-token",
    });

    const result = await logoutAction();

    expect(result).toBeUndefined();
    expect(mocks.logoutExecute).toHaveBeenCalledWith(
      "test-session-token"
    );
    expect(mocks.deleteSessionCookie).toHaveBeenCalledOnce();
    expect(mocks.redirect).toHaveBeenCalledWith("/login");
  });

  it("logs out when no session cookie exists", async () => {
    mocks.cookieGet.mockReturnValue(undefined);

    await logoutAction();

    expect(mocks.logoutExecute).toHaveBeenCalledWith(null);
    expect(mocks.deleteSessionCookie).toHaveBeenCalledOnce();
    expect(mocks.redirect).toHaveBeenCalledWith("/login");
  });

  it("does not delete the cookie if logout fails", async () => {
    mocks.cookieGet.mockReturnValue({
      value: "test-session-token",
    });
    mocks.logoutExecute.mockRejectedValue(
      new Error("Logout failed")
    );

    await expect(logoutAction()).rejects.toThrow("Logout failed");

    expect(mocks.deleteSessionCookie).not.toHaveBeenCalled();
    expect(mocks.redirect).not.toHaveBeenCalled();
  });
});
