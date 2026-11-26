
import { describe, it, expect, vi, beforeEach } from "vitest";
import { ListComments } from "../../features/reports/application/use-cases/list-comments";
import type { ReportRepository } from "../../features/reports/application/ports/report-repository";
import type { Report } from "../../features/reports/domain/report";
import type { ReportComment } from "../../features/reports/domain/report";

describe("ListComments - Unit Tests", () => {
  let repository: ReportRepository;
  let useCase: ListComments;

  const report: Report = {
    id: "report-1",
    status: "PENDING",
    creatorId: "user-1",
    assignedToId: null,
  };

  const comments: ReportComment[] = [
    {
      id: "comment-1",
      content: "Premier commentaire",
      createdAt: "2026-11-19T10:00:00.000Z",
      authorId: "user-1",
      authorName: "Test User",
    },
  ];

  beforeEach(() => {
    repository = {
      findById: vi.fn(),
      listComments: vi.fn(),
    } as unknown as ReportRepository;

    useCase = new ListComments(repository);
  });

  it("should reject when report does not exist", async () => {
    vi.mocked(repository.findById).mockResolvedValue(null);

    await expect(
      useCase.execute({ reportId: "unknown" })
    ).rejects.toMatchObject({
      code: "REPORT_NOT_FOUND",
    });

    expect(repository.listComments).not.toHaveBeenCalled();
  });

  it("should return comments of an existing report", async () => {
    vi.mocked(repository.findById).mockResolvedValue(report);
    vi.mocked(repository.listComments).mockResolvedValue(comments);

    const result = await useCase.execute({
      reportId: "report-1",
    });

    expect(result).toEqual(comments);
    expect(repository.findById).toHaveBeenCalledWith("report-1");
    expect(repository.listComments).toHaveBeenCalledWith("report-1");
  });

  it("should return an empty list when report has no comments", async () => {
    vi.mocked(repository.findById).mockResolvedValue(report);
    vi.mocked(repository.listComments).mockResolvedValue([]);

    const result = await useCase.execute({
      reportId: "report-1",
    });

    expect(result).toEqual([]);
  });
});
