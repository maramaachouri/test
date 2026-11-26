
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/app/generated/prisma/client";

let prisma: PrismaClient;
let userId: string | undefined;
let reportId: string | undefined;

describe("Reports integration tests - PostgreSQL", () => {
  beforeAll(async () => {
    if (!process.env.DATABASE_URL?.includes("localimpact_test_db")) {
      throw new Error(
        "Les tests doivent utiliser exclusivement localimpact_test_db"
      );
    }

    const adapter = new PrismaPg({
      connectionString: process.env.DATABASE_URL,
    });

    prisma = new PrismaClient({ adapter });
    await prisma.$connect();
  });

afterAll(async () => {
  if (reportId) {
    await prisma.reportHistory.deleteMany({
      where: { reportId },
    });

    await prisma.report.deleteMany({
      where: { id: reportId },
    });
  }

  if (userId) {
    await prisma.user.deleteMany({
      where: { id: userId },
    });
  }

  await prisma?.$disconnect();
});


  it("creates a user, a report and its history in PostgreSQL", async () => {
    const user = await prisma.user.create({
      data: {
        name: "Integration Test User",
        email: `integration-${Date.now()}@test.local`,
        password: "test-password",
        role: "USER",
      },
    });

    userId = user.id;

    const report = await prisma.report.create({
      data: {
        title: "Integration test report",
        description: "Testing real PostgreSQL persistence.",
        category: "ROADS",
        address: "Test Street, Tunis",
        latitude: 36.8065,
        longitude: 10.1815,
        creatorId: user.id,
      },
    });

    reportId = report.id;

    await prisma.reportHistory.create({
      data: {
        newStatus: "PENDING",
        description: "Report created during integration test",
        userId: user.id,
        reportId: report.id,
      },
    });

    const savedReport = await prisma.report.findUnique({
      where: { id: report.id },
      include: {
        creator: true,
        history: true,
      },
    });

    expect(savedReport).not.toBeNull();
    expect(savedReport?.title).toBe("Integration test report");
    expect(savedReport?.creator.id).toBe(user.id);
    expect(savedReport?.history).toHaveLength(1);
    expect(savedReport?.history[0].newStatus).toBe("PENDING");
  });


it("allows one user to create multiple reports", async () => {
  const user = await prisma.user.create({
    data: {
      name: "Multiple Reports User",
      email: `multiple-reports-${Date.now()}@test.local`,
      password: "test-password",
      role: "USER",
    },
  });

  const reports = await prisma.report.createMany({
    data: [
      {
        title: "First integration report",
        description: "First report created by the same user.",
        category: "ROADS",
        address: "First Test Street, Tunis",
        latitude: 36.8065,
        longitude: 10.1815,
        creatorId: user.id,
      },
      {
        title: "Second integration report",
        description: "Second report created by the same user.",
        category: "LIGHTING",
        address: "Second Test Street, Tunis",
        latitude: 36.8000,
        longitude: 10.1900,
        creatorId: user.id,
      },
    ],
  });

  const savedUser = await prisma.user.findUnique({
    where: { id: user.id },
    include: {
      reports: true,
    },
  });

  expect(reports.count).toBe(2);
  expect(savedUser?.reports).toHaveLength(2);
  expect(
    savedUser?.reports.every((report) => report.creatorId === user.id)
  ).toBe(true);

 await prisma.report.deleteMany({
  where: { creatorId: user.id },
});

await prisma.user.delete({
  where: { id: user.id },
});
});


it("allows a user to comment on a report", async () => {
  const user = await prisma.user.create({
    data: {
      name: "Comment Test User",
      email: `comment-${Date.now()}@test.local`,
      password: "test-password",
      role: "USER",
    },
  });

  const report = await prisma.report.create({
    data: {
      title: "Report for comment test",
      description: "Testing comment creation and relations.",
      category: "CLEANLINESS",
      address: "Comment Test Street, Tunis",
      latitude: 36.8065,
      longitude: 10.1815,
      creatorId: user.id,
    },
  });

  const comment = await prisma.comment.create({
    data: {
      content: "This issue needs to be fixed.",
      userId: user.id,
      reportId: report.id,
    },
  });

  const savedComment = await prisma.comment.findUnique({
    where: { id: comment.id },
    include: {
      user: true,
      report: true,
    },
  });

  expect(savedComment).not.toBeNull();
  expect(savedComment?.content).toBe(
    "This issue needs to be fixed."
  );
  expect(savedComment?.user.id).toBe(user.id);
  expect(savedComment?.report.id).toBe(report.id);

  await prisma.comment.deleteMany({
    where: { reportId: report.id },
  });

  await prisma.report.delete({
    where: { id: report.id },
  });

  await prisma.user.delete({
    where: { id: user.id },
  });
});


it("allows a user to support a report only once", async () => {
  const user = await prisma.user.create({
    data: {
      name: "Support Test User",
      email: `support-${Date.now()}@test.local`,
      password: "test-password",
      role: "USER",
    },
  });

  const report = await prisma.report.create({
    data: {
      title: "Report for support test",
      description: "Testing support creation and uniqueness.",
      category: "GREEN_SPACES",
      address: "Support Test Street, Tunis",
      latitude: 36.8065,
      longitude: 10.1815,
      creatorId: user.id,
    },
  });

  try {
    const support = await prisma.support.create({
      data: {
        userId: user.id,
        reportId: report.id,
      },
    });

    const savedSupport = await prisma.support.findUnique({
      where: {
        userId_reportId: {
          userId: user.id,
          reportId: report.id,
        },
      },
    });

    expect(savedSupport).not.toBeNull();
    expect(savedSupport?.id).toBe(support.id);
    expect(savedSupport?.userId).toBe(user.id);
    expect(savedSupport?.reportId).toBe(report.id);

    await expect(
      prisma.support.create({
        data: {
          userId: user.id,
          reportId: report.id,
        },
      })
    ).rejects.toMatchObject({
      code: "P2002",
    });
  } finally {
    await prisma.support.deleteMany({
      where: { reportId: report.id },
    });

    await prisma.report.delete({
      where: { id: report.id },
    });

    await prisma.user.delete({
      where: { id: user.id },
    });
  }
});


it("updates a report status and records its history", async () => {
  const creator = await prisma.user.create({
    data: {
      name: "Report Creator",
      email: `creator-${Date.now()}@test.local`,
      password: "test-password",
      role: "USER",
    },
  });

  const manager = await prisma.user.create({
    data: {
      name: "Test Manager",
      email: `manager-${Date.now()}@test.local`,
      password: "test-password",
      role: "MANAGER",
    },
  });

  const report = await prisma.report.create({
    data: {
      title: "Status change integration test",
      description: "Testing report status changes and history.",
      category: "ROADS",
      address: "Status Test Street, Tunis",
      latitude: 36.8065,
      longitude: 10.1815,
      creatorId: creator.id,
      status: "PENDING",
    },
  });

  try {
    const updatedReport = await prisma.report.update({
      where: { id: report.id },
      data: {
        status: "IN_PROGRESS",
        assignedToId: manager.id,
      },
    });

    await prisma.reportHistory.create({
      data: {
        oldStatus: "PENDING",
        newStatus: "IN_PROGRESS",
        description: "Report assigned to a manager.",
        userId: manager.id,
        reportId: report.id,
      },
    });

    const savedReport = await prisma.report.findUnique({
      where: { id: report.id },
      include: {
        assignedTo: true,
        history: true,
      },
    });

    expect(updatedReport.status).toBe("IN_PROGRESS");
    expect(savedReport?.status).toBe("IN_PROGRESS");
    expect(savedReport?.assignedTo?.id).toBe(manager.id);
    expect(savedReport?.history).toHaveLength(1);
    expect(savedReport?.history[0].oldStatus).toBe("PENDING");
    expect(savedReport?.history[0].newStatus).toBe("IN_PROGRESS");
    expect(savedReport?.history[0].userId).toBe(manager.id);
  } finally {
    await prisma.reportHistory.deleteMany({
      where: { reportId: report.id },
    });

    await prisma.report.delete({
      where: { id: report.id },
    });

    await prisma.user.deleteMany({
      where: {
        id: { in: [creator.id, manager.id] },
      },
    });
  }
});


it("deletes a report and its history correctly", async () => {
  const user = await prisma.user.create({
    data: {
      name: "Delete Test User",
      email: `delete-${Date.now()}@test.local`,
      password: "test-password",
      role: "USER",
    },
  });

  const report = await prisma.report.create({
    data: {
      title: "Report for deletion test",
      description: "Testing report deletion and history cleanup.",
      category: "ROADS",
      address: "Delete Test Street, Tunis",
      latitude: 36.8065,
      longitude: 10.1815,
      creatorId: user.id,
    },
  });

  try {
    await prisma.reportHistory.create({
      data: {
        oldStatus: null,
        newStatus: "PENDING",
        description: "Initial report creation.",
        userId: user.id,
        reportId: report.id,
      },
    });

    const historyBefore = await prisma.reportHistory.count({
      where: { reportId: report.id },
    });

    expect(historyBefore).toBe(1);

    // Delete the history first because of the foreign key constraint.
    await prisma.reportHistory.deleteMany({
      where: { reportId: report.id },
    });

    await prisma.report.delete({
      where: { id: report.id },
    });

    const deletedReport = await prisma.report.findUnique({
      where: { id: report.id },
    });

    const remainingHistory = await prisma.reportHistory.count({
      where: { reportId: report.id },
    });

    expect(deletedReport).toBeNull();
    expect(remainingHistory).toBe(0);
  } finally {
    // Safety cleanup if an assertion or operation fails.
    await prisma.reportHistory.deleteMany({
      where: { reportId: report.id },
    });

    await prisma.report.deleteMany({
      where: { id: report.id },
    });

    await prisma.user.deleteMany({
      where: { id: user.id },
    });
  }
});

});
