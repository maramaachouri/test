
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { PrismaReportRepository } from "@/features/reports/infrastructure/prisma-report-repository";

const repository = new PrismaReportRepository();

async function createFixture() {
  const suffix = `${Date.now()}-${Math.random()}`;

  const owner = await prisma.user.create({
    data: {
      name: "Test Owner",
      email: `repo-owner-${suffix}@test.local`,
      password: "test-password",
      role: "USER",
    },
  });

  const actor = await prisma.user.create({
    data: {
      name: "Test Actor",
      email: `repo-actor-${suffix}@test.local`,
      password: "test-password",
      role: "USER",
    },
  });

  const manager = await prisma.user.create({
    data: {
      name: "Test Manager",
      email: `repo-manager-${suffix}@test.local`,
      password: "test-password",
      role: "MANAGER",
    },
  });

  const admin = await prisma.user.create({
    data: {
      name: "Test Admin",
      email: `repo-admin-${suffix}@test.local`,
      password: "test-password",
      role: "ADMIN",
    },
  });

  const report = await prisma.report.create({
    data: {
      title: "Repository integration test",
      description: "Testing PrismaReportRepository.",
      category: "ROADS",
      address: "Test Street, Tunis",
      latitude: 36.8065,
      longitude: 10.1815,
      creatorId: owner.id,
      status: "PENDING",
    },
  });

  return { owner, actor, manager, admin, report };
}

async function cleanupFixture(
  fixture: Awaited<ReturnType<typeof createFixture>>
) {
  await prisma.reportHistory.deleteMany({
    where: { reportId: fixture.report.id },
  });

  await prisma.comment.deleteMany({
    where: { reportId: fixture.report.id },
  });

  await prisma.support.deleteMany({
    where: { reportId: fixture.report.id },
  });

  await prisma.report.delete({
    where: { id: fixture.report.id },
  });

  await prisma.user.deleteMany({
    where: {
      id: {
        in: [
          fixture.owner.id,
          fixture.actor.id,
          fixture.manager.id,
          fixture.admin.id,
        ],
      },
    },
  });
}

describe("PrismaReportRepository integration tests", () => {
  beforeAll(async () => {
    if (!process.env.DATABASE_URL?.includes("localimpact_test_db")) {
      throw new Error(
        "Les tests doivent utiliser exclusivement localimpact_test_db"
      );
    }

    await prisma.$connect();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("finds an existing report", async () => {
    const fixture = await createFixture();

    try {
      const result = await repository.findById(fixture.report.id);

      expect(result).toEqual({
        id: fixture.report.id,
        status: "PENDING",
        creatorId: fixture.owner.id,
        assignedToId: null,
      });
    } finally {
      await cleanupFixture(fixture);
    }
  });

  it("returns null for a nonexistent report", async () => {
    const result = await repository.findById("nonexistent-report");

    expect(result).toBeNull();
  });

  it("updates report status and creates history", async () => {
    const fixture = await createFixture();

    try {
      await repository.updateStatusAndCreateHistory({
        reportId: fixture.report.id,
        oldStatus: "PENDING",
        newStatus: "IN_PROGRESS",
        description: "Work started",
        userId: fixture.admin.id,
      });

      const report = await prisma.report.findUnique({
        where: { id: fixture.report.id },
      });

      const history = await prisma.reportHistory.findMany({
        where: { reportId: fixture.report.id },
      });

      expect(report?.status).toBe("IN_PROGRESS");
      expect(history).toHaveLength(1);
      expect(history[0].description).toContain("REPORT_STATUS_CHANGED");
    } finally {
      await cleanupFixture(fixture);
    }
  });

  it("stores resolution description when resolving a report", async () => {
    const fixture = await createFixture();

    try {
      await repository.updateStatusAndCreateHistory({
        reportId: fixture.report.id,
        oldStatus: "PENDING",
        newStatus: "RESOLVED",
        description: "Road repaired",
        userId: fixture.admin.id,
      });

      const report = await prisma.report.findUnique({
        where: { id: fixture.report.id },
      });

      expect(report?.status).toBe("RESOLVED");
      expect(report?.resolutionDescription).toBe("Road repaired");
    } finally {
      await cleanupFixture(fixture);
    }
  });

  it("checks whether a user has supported a report", async () => {
    const fixture = await createFixture();

    try {
      expect(
        await repository.hasUserSupported(
          fixture.report.id,
          fixture.actor.id
        )
      ).toBe(false);

      await prisma.support.create({
        data: {
          reportId: fixture.report.id,
          userId: fixture.actor.id,
        },
      });

      expect(
        await repository.hasUserSupported(
          fixture.report.id,
          fixture.actor.id
        )
      ).toBe(true);
    } finally {
      await cleanupFixture(fixture);
    }
  });

  it("adds support and creates history", async () => {
    const fixture = await createFixture();

    try {
      await repository.addSupport(fixture.report.id, fixture.actor.id);

      expect(
        await repository.countSupports(fixture.report.id)
      ).toBe(1);

      const history = await prisma.reportHistory.findMany({
        where: { reportId: fixture.report.id },
      });

      expect(history).toHaveLength(1);
      expect(history[0].description).toContain("SUPPORT_CREATED");
    } finally {
      await cleanupFixture(fixture);
    }
  });

  it("rejects duplicate support", async () => {
    const fixture = await createFixture();

    try {
      await repository.addSupport(fixture.report.id, fixture.actor.id);

      await expect(
        repository.addSupport(fixture.report.id, fixture.actor.id)
      ).rejects.toThrow();
    } finally {
      await cleanupFixture(fixture);
    }
  });

  it("rejects support for a nonexistent report", async () => {
    const fixture = await createFixture();

    try {
      await expect(
        repository.addSupport("nonexistent-report", fixture.actor.id)
      ).rejects.toThrow();
    } finally {
      await cleanupFixture(fixture);
    }
  });

  it("counts supports correctly", async () => {
    const fixture = await createFixture();

    try {
      expect(await repository.countSupports(fixture.report.id)).toBe(0);

      await prisma.support.create({
        data: {
          reportId: fixture.report.id,
          userId: fixture.actor.id,
        },
      });

      expect(await repository.countSupports(fixture.report.id)).toBe(1);
    } finally {
      await cleanupFixture(fixture);
    }
  });

  it("adds and lists comments", async () => {
    const fixture = await createFixture();

    try {
      const created = await repository.addComment(
        fixture.report.id,
        fixture.actor.id,
        "Test comment"
      );

      expect(created.content).toBe("Test comment");
      expect(created.authorId).toBe(fixture.actor.id);
      expect(created.authorName).toBe(fixture.actor.name);

      const comments = await repository.listComments(fixture.report.id);

      expect(comments).toHaveLength(1);
      expect(comments[0].content).toBe("Test comment");
    } finally {
      await cleanupFixture(fixture);
    }
  });

  it("rejects comments on a nonexistent report", async () => {
    const fixture = await createFixture();

    try {
      await expect(
        repository.addComment(
          "nonexistent-report",
          fixture.actor.id,
          "Test comment"
        )
      ).rejects.toThrow();
    } finally {
      await cleanupFixture(fixture);
    }
  });

  it("returns report history", async () => {
    const fixture = await createFixture();

    try {
      await repository.updateStatusAndCreateHistory({
        reportId: fixture.report.id,
        oldStatus: "PENDING",
        newStatus: "IN_PROGRESS",
        description: "Started",
        userId: fixture.actor.id,
      });

      const history = await repository.listHistory(fixture.report.id);

      expect(history).toHaveLength(1);
      expect(history[0].oldStatus).toBe("PENDING");
      expect(history[0].newStatus).toBe("IN_PROGRESS");
      expect(history[0].authorName).toBe(fixture.actor.name);
    } finally {
      await cleanupFixture(fixture);
    }
  });

  it("finds a user by ID", async () => {
    const fixture = await createFixture();

    try {
      const result = await repository.findUserById(fixture.actor.id);

      expect(result).toEqual({
        id: fixture.actor.id,
        name: fixture.actor.name,
        role: "USER",
      });
    } finally {
      await cleanupFixture(fixture);
    }
  });

  it("returns null for a nonexistent user", async () => {
    const result = await repository.findUserById("nonexistent-user");

    expect(result).toBeNull();
  });

  it("lists managers in alphabetical order", async () => {
    const fixture = await createFixture();

    try {
      const managers = await repository.listManagers();

      const testManager = managers.find(
        (manager) => manager.id === fixture.manager.id
      );

      expect(testManager).toBeDefined();
      expect(testManager?.role).toBe("MANAGER");

      const names = managers.map((manager) => manager.name);

      expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b)));
    } finally {
      await cleanupFixture(fixture);
    }
  });

  it("assigns a report and creates history", async () => {
    const fixture = await createFixture();

    try {
      await repository.assignReport({
        reportId: fixture.report.id,
        managerId: fixture.manager.id,
        managerName: fixture.manager.name,
        previousManagerId: null,
        currentStatus: "PENDING",
        adminId: fixture.admin.id,
      });

      const report = await prisma.report.findUnique({
        where: { id: fixture.report.id },
      });

      const history = await prisma.reportHistory.findMany({
        where: { reportId: fixture.report.id },
      });

      expect(report?.assignedToId).toBe(fixture.manager.id);
      expect(history).toHaveLength(1);
      expect(history[0].description).toContain("REPORT_ASSIGNED");
    } finally {
      await cleanupFixture(fixture);
    }
  });
});
