
import { describe, it, expect, vi, beforeEach } from "vitest";
import { ListManagers } from "../../features/reports/application/use-cases/list-managers";
import type { ReportRepository } from "../../features/reports/application/ports/report-repository";
import type { UserSummary } from "../../features/reports/domain/report";

describe("ListManagers - Unit Tests", () => {
  let repository: ReportRepository;
  let useCase: ListManagers;

  const managers: UserSummary[] = [
    {
      id: "manager-1",
      name: "Manager Test",
      role: "MANAGER",
    },
  ];

  beforeEach(() => {
    repository = {
      listManagers: vi.fn(),
    } as unknown as ReportRepository;

    useCase = new ListManagers(repository);
  });

  it("should allow ADMIN to list managers", async () => {
    vi.mocked(repository.listManagers).mockResolvedValue(managers);

    const result = await useCase.execute("ADMIN");

    expect(result).toEqual(managers);
    expect(repository.listManagers).toHaveBeenCalledOnce();
  });

  it("should reject USER access", async () => {
    await expect(
      useCase.execute("USER")
    ).rejects.toMatchObject({
      code: "FORBIDDEN",
    });

    expect(repository.listManagers).not.toHaveBeenCalled();
  });

  it("should reject MANAGER access", async () => {
    await expect(
      useCase.execute("MANAGER")
    ).rejects.toMatchObject({
      code: "FORBIDDEN",
    });

    expect(repository.listManagers).not.toHaveBeenCalled();
  });
});
