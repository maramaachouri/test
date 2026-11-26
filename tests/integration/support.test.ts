
import {
  afterAll,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";

const mocks = vi.hoisted(() => ({
  getCurrentUser: vi.fn(),
}));

vi.mock("@/lib/auth/dal", () => ({
  getCurrentUser: mocks.getCurrentUser,
}));

import {
  GET,
  POST,
  DELETE,
} from "@/app/api/reports/[id]/support/route";

async function createFixture() {
  const suffix = `${Date.now()}-${Math.random()}`;

  const owner = await prisma.user.create({
    data: {
      name: "Report Owner",
      email: `support-owner-${suffix}@test.local`,
      password: "test-password",
      role: "USER",
    },
  });

  const actor = await prisma.user.create({
    data: {
      name: "Support User",
      email: `support-actor-${suffix}@test.local`,
      password: "test-password",
      role: "USER",
    },
  });

  const report = await prisma.report.create({
    data: {
      title: "Support integration test",
      description: "Testing report support API.",
      category: "ROADS",
      address: "Test Street, Tunis",
      latitude: 36.8065,
      longitude: 10.1815,
      creatorId: owner.id,
      status: "PENDING",
    },
  });

  mocks.getCurrentUser.mockResolvedValue({
    id: actor.id,
    role: "USER",
  });

  return { owner, actor, report };
}

async function cleanupFixture(
  fixture: Awaited<ReturnType<typeof createFixture>>
) {
  await prisma.reportHistory.deleteMany({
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
        in: [fixture.owner.id, fixture.actor.id],
      },
    },
  });
}

describe("Support API integration tests", () => {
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

  it("returns 401 when an unauthenticated user checks supports", async () => {
    mocks.getCurrentUser.mockResolvedValue(null);

    const request = new NextRequest(
      "http://localhost:3000/api/reports/test-report/support"
    );

    const response = await GET(request, {
      params: Promise.resolve({ id: "test-report" }),
    });

    expect(response.status).toBe(401);
  });

  it("returns support count and current user support status", async () => {
    const fixture = await createFixture();

    try {
      await prisma.support.create({
        data: {
          userId: fixture.actor.id,
          reportId: fixture.report.id,
        },
      });

      const request = new NextRequest(
        `http://localhost:3000/api/reports/${fixture.report.id}/support`
      );

      const response = await GET(request, {
        params: Promise.resolve({ id: fixture.report.id }),
      });

      const body = await response.json();

      expect(response.status).toBe(200);
      expect(body.supportCount).toBe(1);
      expect(body.supportedByCurrentUser).toBe(true);
    } finally {
      await cleanupFixture(fixture);
    }
  });

  it("returns 404 when checking supports of a nonexistent report", async () => {
    const fixture = await createFixture();

    try {
      const request = new NextRequest(
        "http://localhost:3000/api/reports/nonexistent-report/support"
      );

      const response = await GET(request, {
        params: Promise.resolve({ id: "nonexistent-report" }),
      });

      expect(response.status).toBe(404);
    } finally {
      await cleanupFixture(fixture);
    }
  });

  it("allows a user to support a report", async () => {
    const fixture = await createFixture();

    try {
      const request = new NextRequest(
        `http://localhost:3000/api/reports/${fixture.report.id}/support`,
        { method: "POST" }
      );

      const response = await POST(request, {
        params: Promise.resolve({ id: fixture.report.id }),
      });

      const body = await response.json();

      expect(response.status).toBe(201);
      expect(body.supportCount).toBe(1);

      const support = await prisma.support.findUnique({
        where: {
          userId_reportId: {
            userId: fixture.actor.id,
            reportId: fixture.report.id,
          },
        },
      });

      expect(support).not.toBeNull();

      const history = await prisma.reportHistory.findMany({
        where: { reportId: fixture.report.id },
      });

      expect(history).toHaveLength(1);
      expect(history[0].description).toContain("SUPPORT_CREATED");
    } finally {
      await cleanupFixture(fixture);
    }
  });

  it("returns 409 when a user supports the same report twice", async () => {
    const fixture = await createFixture();

    try {
      await prisma.support.create({
        data: {
          userId: fixture.actor.id,
          reportId: fixture.report.id,
        },
      });

      const request = new NextRequest(
        `http://localhost:3000/api/reports/${fixture.report.id}/support`,
        { method: "POST" }
      );

      const response = await POST(request, {
        params: Promise.resolve({ id: fixture.report.id }),
      });

      expect(response.status).toBe(409);

      const supportCount = await prisma.support.count({
        where: { reportId: fixture.report.id },
      });

      expect(supportCount).toBe(1);
    } finally {
      await cleanupFixture(fixture);
    }
  });

  it("returns 401 when an unauthenticated user tries to support a report", async () => {
    const fixture = await createFixture();

    try {
      mocks.getCurrentUser.mockResolvedValue(null);

      const request = new NextRequest(
        `http://localhost:3000/api/reports/${fixture.report.id}/support`,
        { method: "POST" }
      );

      const response = await POST(request, {
        params: Promise.resolve({ id: fixture.report.id }),
      });

      expect(response.status).toBe(401);
    } finally {
      await cleanupFixture(fixture);
    }
  });

  it("returns 404 when supporting a nonexistent report", async () => {
    const fixture = await createFixture();

    try {
      const request = new NextRequest(
        "http://localhost:3000/api/reports/nonexistent-report/support",
        { method: "POST" }
      );

      const response = await POST(request, {
        params: Promise.resolve({ id: "nonexistent-report" }),
      });

      expect(response.status).toBe(404);
    } finally {
      await cleanupFixture(fixture);
    }
  });

  it("allows a user to remove their support", async () => {
    const fixture = await createFixture();

    try {
      await prisma.support.create({
        data: {
          userId: fixture.actor.id,
          reportId: fixture.report.id,
        },
      });

      const request = new NextRequest(
        `http://localhost:3000/api/reports/${fixture.report.id}/support`,
        { method: "DELETE" }
      );

      const response = await DELETE(request, {
        params: Promise.resolve({ id: fixture.report.id }),
      });

      const body = await response.json();

      expect(response.status).toBe(200);
      expect(body.supportCount).toBe(0);

      const support = await prisma.support.findUnique({
        where: {
          userId_reportId: {
            userId: fixture.actor.id,
            reportId: fixture.report.id,
          },
        },
      });

      expect(support).toBeNull();

      const history = await prisma.reportHistory.findMany({
        where: { reportId: fixture.report.id },
      });

      expect(history).toHaveLength(1);
      expect(history[0].description).toContain("SUPPORT_DELETED");
    } finally {
      await cleanupFixture(fixture);
    }
  });

  it("returns 404 when removing a support that does not exist", async () => {
    const fixture = await createFixture();

    try {
      const request = new NextRequest(
        `http://localhost:3000/api/reports/${fixture.report.id}/support`,
        { method: "DELETE" }
      );

      const response = await DELETE(request, {
        params: Promise.resolve({ id: fixture.report.id }),
      });

      expect(response.status).toBe(404);
    } finally {
      await cleanupFixture(fixture);
    }
  });

  it("returns 404 when removing support from a nonexistent report", async () => {
    const fixture = await createFixture();

    try {
      const request = new NextRequest(
        "http://localhost:3000/api/reports/nonexistent-report/support",
        { method: "DELETE" }
      );

      const response = await DELETE(request, {
        params: Promise.resolve({ id: "nonexistent-report" }),
      });

      expect(response.status).toBe(404);
    } finally {
      await cleanupFixture(fixture);
    }
  });

  it("returns 401 when an unauthenticated user removes support", async () => {
    const fixture = await createFixture();

    try {
      mocks.getCurrentUser.mockResolvedValue(null);

      const request = new NextRequest(
        `http://localhost:3000/api/reports/${fixture.report.id}/support`,
        { method: "DELETE" }
      );

      const response = await DELETE(request, {
        params: Promise.resolve({ id: fixture.report.id }),
      });

      expect(response.status).toBe(401);
    } finally {
      await cleanupFixture(fixture);
    }
  });
});
