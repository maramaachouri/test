
import { describe, it, expect, vi, beforeEach } from "vitest";
import { ListReportHistory } from "../../features/reports/application/use-cases/list-report-history";
import type { ReportRepository } from "../../features/reports/application/ports/report-repository";
import type { Report } from "../../features/reports/domain/report";
import type { ReportHistoryEntry } from "../../features/reports/domain/report";

describe("ListReportHistory - Unit Tests", () => {
  let repository: ReportRepository;
  let useCase: ListReportHistory;

  const report: Report = {
    id: "report-1",
    status: "PENDING",
    creatorId: "user-1",
    assignedToId: null,
  };

  const history: ReportHistoryEntry[] = [
    {
      id: "history-1",
      oldStatus: null,
      newStatus: "PENDING",
      description: "Report created",
      createdAt: "2026-11-19T10:00:00.000Z",
      authorName: "Test User",
    },
  ];

  beforeEach(() => {
    repository = {
      findById: vi.fn(),
      listHistory: vi.fn(),
    } as unknown as ReportRepository;

    useCase = new ListReportHistory(repository);
  });

  it("should reject when report does not exist", async () => {
    vi.mocked(repository.findById).mockResolvedValue(null);

    await expect(
      useCase.execute({ reportId: "unknown" })
    ).rejects.toMatchObject({
      code: "REPORT_NOT_FOUND",
    });

    expect(repository.listHistory).not.toHaveBeenCalled();
  });

  it("should return history of an existing report", async () => {
    vi.mocked(repository.findById).mockResolvedValue(report);
    vi.mocked(repository.listHistory).mockResolvedValue(history);

    const result = await useCase.execute({
      reportId: "report-1",
    });

    expect(result).toEqual(history);
    expect(repository.findById).toHaveBeenCalledWith("report-1");
    expect(repository.listHistory).toHaveBeenCalledWith("report-1");
  });

  it("should return an empty history when report has no history", async () => {
    vi.mocked(repository.findById).mockResolvedValue(report);
    vi.mocked(repository.listHistory).mockResolvedValue([]);

    const result = await useCase.execute({
      reportId: "report-1",
    });

    expect(result).toEqual([]);
  });
});
