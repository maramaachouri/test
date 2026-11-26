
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
import { PATCH, DELETE } from "@/app/api/reports/[id]/route";

let ownerId: string | undefined;
let attackerId: string | undefined;
let reportId: string | undefined;

describe("Report permissions integration tests", () => {
  beforeAll(async () => {
    if (!process.env.DATABASE_URL?.includes("localimpact_test_db")) {
      throw new Error(
        "Les tests doivent utiliser exclusivement localimpact_test_db"
      );
    }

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

    if (ownerId) {
      await prisma.user.deleteMany({
        where: { id: ownerId },
      });
    }

    if (attackerId) {
      await prisma.user.deleteMany({
        where: { id: attackerId },
      });
    }

    await prisma.$disconnect();
  });


  async function verifyRestrictedRole(
    role: "ADMIN" | "MANAGER",
    method: "PATCH" | "DELETE"
  ) {
    const suffix = `${role.toLowerCase()}-${method.toLowerCase()}-${Date.now()}`;

    const owner = await prisma.user.create({
      data: {
        name: "Protected Report Owner",
        email: `owner-${suffix}@test.local`,
        password: "test-password",
        role: "USER",
      },
    });

    const actor = await prisma.user.create({
      data: {
        name: `Test ${role}`,
        email: `actor-${suffix}@test.local`,
        password: "test-password",
        role,
      },
    });

    const report = await prisma.report.create({
      data: {
        title: "Protected report",
        description: "This report must remain unchanged.",
        category: "ROADS",
        address: "Test Street, Tunis",
        latitude: 36.8065,
        longitude: 10.1815,
        creatorId: owner.id,
        status: "PENDING",
      },
    });

    try {
      const history = await prisma.reportHistory.create({
        data: {
          oldStatus: null,
          newStatus: "PENDING",
          description: "Initial report creation.",
          userId: owner.id,
          reportId: report.id,
        },
      });

      mocks.getCurrentUser.mockResolvedValue({
        id: actor.id,
        role,
      });

      const request = new NextRequest(
        `http://localhost:3000/api/reports/${report.id}`,
        {
          method,
          ...(method === "PATCH"
            ? {
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  title: "Unauthorized modification",
                }),
              }
            : {}),
        }
      );

      const response =
        method === "PATCH"
          ? await PATCH(request, {
              params: Promise.resolve({ id: report.id }),
            })
          : await DELETE(request, {
              params: Promise.resolve({ id: report.id }),
            });

      expect(response.status).toBe(403);

      // Le signalement doit rester inchangé.
      const savedReport = await prisma.report.findUnique({
        where: { id: report.id },
      });

      expect(savedReport).not.toBeNull();
      expect(savedReport?.title).toBe("Protected report");
      expect(savedReport?.creatorId).toBe(owner.id);
      expect(savedReport?.status).toBe("PENDING");

      // L'historique doit également être conservé.
      const savedHistory = await prisma.reportHistory.findUnique({
        where: { id: history.id },
      });

      expect(savedHistory).not.toBeNull();
      expect(savedHistory?.reportId).toBe(report.id);
    } finally {
      await prisma.reportHistory.deleteMany({
        where: { reportId: report.id },
      });

      await prisma.report.deleteMany({
        where: { id: report.id },
      });

      await prisma.user.deleteMany({
        where: {
          id: { in: [owner.id, actor.id] },
        },
      });
    }
  }


  it("prevents a user from modifying another user's report", async () => {
    // Create the report owner
    const owner = await prisma.user.create({
      data: {
        name: "Report Owner",
        email: `owner-${Date.now()}@test.local`,
        password: "test-password",
        role: "USER",
      },
    });

    ownerId = owner.id;

    // Create another user
    const attacker = await prisma.user.create({
      data: {
        name: "Another User",
        email: `attacker-${Date.now()}@test.local`,
        password: "test-password",
        role: "USER",
      },
    });

    attackerId = attacker.id;

    // Create a report belonging to the owner
    const report = await prisma.report.create({
      data: {
        title: "Original report title",
        description: "This report belongs to another user.",
        category: "ROADS",
        address: "Test Street, Tunis",
        latitude: 36.8065,
        longitude: 10.1815,
        creatorId: owner.id,
        status: "PENDING",
      },
    });

    reportId = report.id;

    // Simulate the attacker as the authenticated user
    mocks.getCurrentUser.mockResolvedValue({
      id: attacker.id,
      role: "USER",
    });

    const request = new NextRequest(
      `http://localhost:3000/api/reports/${report.id}`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          title: "Unauthorized modification",
        }),
      }
    );

    const response = await PATCH(request, {
      params: Promise.resolve({ id: report.id }),
    });

    // Verify that the API rejects the modification
    expect(response.status).toBe(403);

    // Verify the real database remains unchanged
    const savedReport = await prisma.report.findUnique({
      where: { id: report.id },
    });

    expect(savedReport).not.toBeNull();
    expect(savedReport?.title).toBe("Original report title");
    expect(savedReport?.creatorId).toBe(owner.id);
    expect(savedReport?.status).toBe("PENDING");

    // Verify that no history was created
    const historyCount = await prisma.reportHistory.count({
      where: { reportId: report.id },
    });

    expect(historyCount).toBe(0);
  });

  
it("prevents a user from deleting another user's report", async () => {
  const owner = await prisma.user.create({
    data: {
      name: "Delete Report Owner",
      email: `delete-owner-${Date.now()}@test.local`,
      password: "test-password",
      role: "USER",
    },
  });

  const attacker = await prisma.user.create({
    data: {
      name: "Delete Attacker",
      email: `delete-attacker-${Date.now()}@test.local`,
      password: "test-password",
      role: "USER",
    },
  });

  const report = await prisma.report.create({
    data: {
      title: "Protected report",
      description: "This report cannot be deleted by another user.",
      category: "ROADS",
      address: "Protected Street, Tunis",
      latitude: 36.8065,
      longitude: 10.1815,
      creatorId: owner.id,
      status: "PENDING",
    },
  });

  try {
    const history = await prisma.reportHistory.create({
      data: {
        oldStatus: null,
        newStatus: "PENDING",
        description: "Initial report creation.",
        userId: owner.id,
        reportId: report.id,
      },
    });

    mocks.getCurrentUser.mockResolvedValue({
      id: attacker.id,
      role: "USER",
    });

    const request = new NextRequest(
      `http://localhost:3000/api/reports/${report.id}`,
      { method: "DELETE" }
    );

    const response = await DELETE(request, {
      params: Promise.resolve({ id: report.id }),
    });

    expect(response.status).toBe(403);

    const savedReport = await prisma.report.findUnique({
      where: { id: report.id },
    });

    const savedHistory = await prisma.reportHistory.findUnique({
      where: { id: history.id },
    });

    expect(savedReport).not.toBeNull();
    expect(savedReport?.creatorId).toBe(owner.id);
    expect(savedHistory).not.toBeNull();
    expect(savedHistory?.reportId).toBe(report.id);
  } finally {
    await prisma.reportHistory.deleteMany({
      where: { reportId: report.id },
    });

    await prisma.report.deleteMany({
      where: { id: report.id },
    });

    await prisma.user.deleteMany({
      where: {
        id: { in: [owner.id, attacker.id] },
      },
    });
  }
});


  it("prevents ADMIN from modifying a report", async () => {
    await verifyRestrictedRole("ADMIN", "PATCH");
  });

  it("prevents ADMIN from deleting a report", async () => {
    await verifyRestrictedRole("ADMIN", "DELETE");
  });

  it("prevents MANAGER from modifying a report", async () => {
    await verifyRestrictedRole("MANAGER", "PATCH");
  });

  it("prevents MANAGER from deleting a report", async () => {
    await verifyRestrictedRole("MANAGER", "DELETE");
  });


});
