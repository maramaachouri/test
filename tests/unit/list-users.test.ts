
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AuthUser } from "@/features/auth/domain/user";
import type { UserRepository } from "@/features/auth/application/ports/user-repository";
import { ListUsers } from "@/features/auth/application/use-cases/list-users";

const userRepository: UserRepository = {
  findByEmail: vi.fn(),
  findById: vi.fn(),
  findAll: vi.fn(),
  countAdmins: vi.fn(),
  create: vi.fn(),
  updateRole: vi.fn(),
};

const listUsers = new ListUsers(userRepository);

const users: AuthUser[] = [
  {
    id: "user-1",
    name: "Maram",
    email: "maram@example.com",
    role: "USER",
  },
  {
    id: "admin-1",
    name: "Admin",
    email: "admin@example.com",
    role: "ADMIN",
  },
];

beforeEach(() => {
  vi.clearAllMocks();
});

describe("ListUsers", () => {
  it("returns all users from the repository", async () => {
    vi.mocked(userRepository.findAll).mockResolvedValue(users);

    const result = await listUsers.execute();

    expect(result).toEqual(users);
    expect(userRepository.findAll).toHaveBeenCalledOnce();
  });

  it("returns an empty array when there are no users", async () => {
    vi.mocked(userRepository.findAll).mockResolvedValue([]);

    const result = await listUsers.execute();

    expect(result).toEqual([]);
    expect(userRepository.findAll).toHaveBeenCalledOnce();
  });
});
