
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AuthUser } from "@/features/auth/domain/user";
import type { UserRepository } from "@/features/auth/application/ports/user-repository";
import { ChangeUserRole } from "@/features/auth/application/use-cases/change-user-role";

const userRepository: UserRepository = {
  findByEmail: vi.fn(),
  findById: vi.fn(),
  findAll: vi.fn(),
  countAdmins: vi.fn(),
  create: vi.fn(),
  updateRole: vi.fn(),
};

const changeUserRole = new ChangeUserRole(userRepository);

const user: AuthUser = {
  id: "user-1",
  name: "Test User",
  email: "test@example.com",
  role: "USER",
};

const admin: AuthUser = {
  id: "admin-1",
  name: "Test Admin",
  email: "admin@example.com",
  role: "ADMIN",
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe("ChangeUserRole", () => {
  it("rejects an empty user ID", async () => {
    await expect(
      changeUserRole.execute("   ", "MANAGER")
    ).rejects.toThrow("User ID is required.");

    expect(userRepository.findById).not.toHaveBeenCalled();
  });

  it("throws when the user does not exist", async () => {
    vi.mocked(userRepository.findById).mockResolvedValue(null);

    await expect(
      changeUserRole.execute("unknown-user", "MANAGER")
    ).rejects.toThrow("USER_NOT_FOUND");
  });

  it("prevents a user from reducing their own role", async () => {
    vi.mocked(userRepository.findById).mockResolvedValue(admin);

    await expect(
      changeUserRole.execute("admin-1", "MANAGER", "admin-1")
    ).rejects.toThrow("SELF_ROLE_CHANGE");

    expect(userRepository.updateRole).not.toHaveBeenCalled();
  });

  it("prevents demoting the last administrator", async () => {
    vi.mocked(userRepository.findById).mockResolvedValue(admin);
    vi.mocked(userRepository.countAdmins).mockResolvedValue(1);

    await expect(
      changeUserRole.execute("admin-1", "MANAGER", "other-user")
    ).rejects.toThrow("LAST_ADMIN");

    expect(userRepository.updateRole).not.toHaveBeenCalled();
  });

  it("allows demoting an administrator when another admin exists", async () => {
    vi.mocked(userRepository.findById).mockResolvedValue(admin);
    vi.mocked(userRepository.countAdmins).mockResolvedValue(2);
    vi.mocked(userRepository.updateRole).mockResolvedValue({
      ...admin,
      role: "MANAGER",
    });

    const result = await changeUserRole.execute(
      "admin-1",
      "MANAGER",
      "other-user"
    );

    expect(result.role).toBe("MANAGER");
    expect(userRepository.updateRole).toHaveBeenCalledWith(
      "admin-1",
      "MANAGER"
    );
  });

  it("allows promoting a user to administrator", async () => {
    vi.mocked(userRepository.findById).mockResolvedValue(user);
    vi.mocked(userRepository.updateRole).mockResolvedValue({
      ...user,
      role: "ADMIN",
    });

    const result = await changeUserRole.execute("user-1", "ADMIN");

    expect(result.role).toBe("ADMIN");
    expect(userRepository.countAdmins).not.toHaveBeenCalled();
  });

  it("allows changing a regular user's role", async () => {
    vi.mocked(userRepository.findById).mockResolvedValue(user);
    vi.mocked(userRepository.updateRole).mockResolvedValue({
      ...user,
      role: "MANAGER",
    });

    const result = await changeUserRole.execute("user-1", "MANAGER");

    expect(result.role).toBe("MANAGER");
    expect(userRepository.updateRole).toHaveBeenCalledWith(
      "user-1",
      "MANAGER"
    );
    expect(userRepository.countAdmins).not.toHaveBeenCalled();
  });
});
