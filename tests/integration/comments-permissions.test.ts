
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
  POST,
  PATCH,
  DELETE,
} from "@/app/api/reports/[id]/comments/route";

async function createFixture(
  role: "USER" | "MANAGER" | "ADMIN",
  ownsComment: boolean
) {
  const suffix = `${Date.now()}-${Math.random()}`;

  const owner = await prisma.user.create({
    data: {
      name: "Report Owner",
      email: `report-owner-${suffix}@test.local`,
      password: "test-password",
      role: "USER",
    },
  });

  const author = await prisma.user.create({
    data: {
      name: "Comment Author",
      email: `comment-author-${suffix}@test.local`,
      password: "test-password",
      role: "USER",
    },
  });

  const actor = await prisma.user.create({
    data: {
      name: "Test Actor",
      email: `actor-${suffix}@test.local`,
      password: "test-password",
      role,
    },
  });

  const report = await prisma.report.create({
    data: {
      title: "Test report",
      description: "Report for comment permission tests.",
      category: "ROADS",
      address: "Test Street, Tunis",
      latitude: 36.8065,
      longitude: 10.1815,
      creatorId: owner.id,
      status: "PENDING",
    },
  });

  const comment = await prisma.comment.create({
    data: {
      content: "Original test comment",
      reportId: report.id,
      userId: author.id,
    },
  });

  const currentUserId = ownsComment ? author.id : actor.id;

  mocks.getCurrentUser.mockResolvedValue({
    id: currentUserId,
    role,
  });

  return {
    owner,
    author,
    actor,
    report,
    comment,
    currentUserId,
  };
}

async function cleanupFixture(fixture: Awaited<ReturnType<typeof createFixture>>) {
  await prisma.reportHistory.deleteMany({
    where: { reportId: fixture.report.id },
  });

  await prisma.comment.deleteMany({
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
          fixture.author.id,
          fixture.actor.id,
        ],
      },
    },
  });
}

describe("Comment permissions integration tests", () => {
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

  it("allows a user to modify their own comment", async () => {
    const fixture = await createFixture("USER", true);

    try {
      const request = new NextRequest(
        `http://localhost:3000/api/reports/${fixture.report.id}/comments`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            commentId: fixture.comment.id,
            content: "Updated own comment",
          }),
        }
      );

      const response = await PATCH(request, {
        params: Promise.resolve({ id: fixture.report.id }),
      });

      expect(response.status).toBe(200);

      const savedComment = await prisma.comment.findUnique({
        where: { id: fixture.comment.id },
      });

      expect(savedComment?.content).toBe("Updated own comment");

      const historyCount = await prisma.reportHistory.count({
        where: { reportId: fixture.report.id },
      });

      expect(historyCount).toBe(1);
    } finally {
      await cleanupFixture(fixture);
    }
  });

  it("prevents a user from modifying another user's comment", async () => {
    const fixture = await createFixture("USER", false);

    try {
      const request = new NextRequest(
        `http://localhost:3000/api/reports/${fixture.report.id}/comments`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            commentId: fixture.comment.id,
            content: "Unauthorized modification",
          }),
        }
      );

      const response = await PATCH(request, {
        params: Promise.resolve({ id: fixture.report.id }),
      });

      expect(response.status).toBe(403);

      const savedComment = await prisma.comment.findUnique({
        where: { id: fixture.comment.id },
      });

      expect(savedComment?.content).toBe("Original test comment");

      const historyCount = await prisma.reportHistory.count({
        where: { reportId: fixture.report.id },
      });

      expect(historyCount).toBe(0);
    } finally {
      await cleanupFixture(fixture);
    }
  });

  it("allows a user to delete their own comment", async () => {
    const fixture = await createFixture("USER", true);

    try {
      const request = new NextRequest(
        `http://localhost:3000/api/reports/${fixture.report.id}/comments`,
        {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            commentId: fixture.comment.id,
          }),
        }
      );

      const response = await DELETE(request, {
        params: Promise.resolve({ id: fixture.report.id }),
      });

      expect(response.status).toBe(200);

      const savedComment = await prisma.comment.findUnique({
        where: { id: fixture.comment.id },
      });

      expect(savedComment).toBeNull();

      const historyCount = await prisma.reportHistory.count({
        where: { reportId: fixture.report.id },
      });

      expect(historyCount).toBe(1);
    } finally {
      await cleanupFixture(fixture);
    }
  });

  it("prevents a user from deleting another user's comment", async () => {
    const fixture = await createFixture("USER", false);

    try {
      const request = new NextRequest(
        `http://localhost:3000/api/reports/${fixture.report.id}/comments`,
        {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            commentId: fixture.comment.id,
          }),
        }
      );

      const response = await DELETE(request, {
        params: Promise.resolve({ id: fixture.report.id }),
      });

      expect(response.status).toBe(403);

      const savedComment = await prisma.comment.findUnique({
        where: { id: fixture.comment.id },
      });

      expect(savedComment).not.toBeNull();
      expect(savedComment?.content).toBe("Original test comment");

      const historyCount = await prisma.reportHistory.count({
        where: { reportId: fixture.report.id },
      });

      expect(historyCount).toBe(0);
    } finally {
      await cleanupFixture(fixture);
    }
  });

  it("allows ADMIN to modify another user's comment", async () => {
    const fixture = await createFixture("ADMIN", false);

    try {
      const request = new NextRequest(
        `http://localhost:3000/api/reports/${fixture.report.id}/comments`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            commentId: fixture.comment.id,
            content: "Modified by ADMIN",
          }),
        }
      );

      const response = await PATCH(request, {
        params: Promise.resolve({ id: fixture.report.id }),
      });

      expect(response.status).toBe(200);

      const savedComment = await prisma.comment.findUnique({
        where: { id: fixture.comment.id },
      });

      expect(savedComment?.content).toBe("Modified by ADMIN");
    } finally {
      await cleanupFixture(fixture);
    }
  });

  it("allows ADMIN to delete another user's comment", async () => {
    const fixture = await createFixture("ADMIN", false);

    try {
      const request = new NextRequest(
        `http://localhost:3000/api/reports/${fixture.report.id}/comments`,
        {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            commentId: fixture.comment.id,
          }),
        }
      );

      const response = await DELETE(request, {
        params: Promise.resolve({ id: fixture.report.id }),
      });

      expect(response.status).toBe(200);

      const savedComment = await prisma.comment.findUnique({
        where: { id: fixture.comment.id },
      });

      expect(savedComment).toBeNull();
    } finally {
      await cleanupFixture(fixture);
    }
  });

  it("prevents MANAGER from modifying another user's comment", async () => {
    const fixture = await createFixture("MANAGER", false);

    try {
      const request = new NextRequest(
        `http://localhost:3000/api/reports/${fixture.report.id}/comments`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            commentId: fixture.comment.id,
            content: "Unauthorized manager modification",
          }),
        }
      );

      const response = await PATCH(request, {
        params: Promise.resolve({ id: fixture.report.id }),
      });

      expect(response.status).toBe(403);

      const savedComment = await prisma.comment.findUnique({
        where: { id: fixture.comment.id },
      });

      expect(savedComment?.content).toBe("Original test comment");
    } finally {
      await cleanupFixture(fixture);
    }
  });

  it("prevents MANAGER from deleting another user's comment", async () => {
    const fixture = await createFixture("MANAGER", false);

    try {
      const request = new NextRequest(
        `http://localhost:3000/api/reports/${fixture.report.id}/comments`,
        {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            commentId: fixture.comment.id,
          }),
        }
      );

      const response = await DELETE(request, {
        params: Promise.resolve({ id: fixture.report.id }),
      });

      expect(response.status).toBe(403);

      const savedComment = await prisma.comment.findUnique({
        where: { id: fixture.comment.id },
      });

      expect(savedComment).not.toBeNull();
    } finally {
      await cleanupFixture(fixture);
    }
  });


  it("returns 401 when an unauthenticated user tries to add a comment", async () => {
    mocks.getCurrentUser.mockResolvedValue(null);

    const request = new NextRequest(
      "http://localhost:3000/api/reports/test-report/comments",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: "Test comment" }),
      }
    );

    const response = await POST(request, {
      params: Promise.resolve({ id: "test-report" }),
    });

    expect(response.status).toBe(401);
  });

  it("rejects an empty comment", async () => {
    const fixture = await createFixture("USER", true);

    try {
      const request = new NextRequest(
        `http://localhost:3000/api/reports/${fixture.report.id}/comments`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ content: "   " }),
        }
      );

      const response = await POST(request, {
        params: Promise.resolve({ id: fixture.report.id }),
      });

      expect(response.status).toBe(400);
    } finally {
      await cleanupFixture(fixture);
    }
  });

  it("rejects a comment exceeding 500 characters", async () => {
    const fixture = await createFixture("USER", true);

    try {
      const request = new NextRequest(
        `http://localhost:3000/api/reports/${fixture.report.id}/comments`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ content: "A".repeat(501) }),
        }
      );

      const response = await POST(request, {
        params: Promise.resolve({ id: fixture.report.id }),
      });

      expect(response.status).toBe(400);
    } finally {
      await cleanupFixture(fixture);
    }
  });

  it("returns 404 when modifying a nonexistent comment", async () => {
    const fixture = await createFixture("USER", true);

    try {
      const request = new NextRequest(
        `http://localhost:3000/api/reports/${fixture.report.id}/comments`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            commentId: "nonexistent-comment-id",
            content: "Updated comment",
          }),
        }
      );

      const response = await PATCH(request, {
        params: Promise.resolve({ id: fixture.report.id }),
      });

      expect(response.status).toBe(404);
    } finally {
      await cleanupFixture(fixture);
    }
  });

  it("returns 404 when deleting a nonexistent comment", async () => {
    const fixture = await createFixture("USER", true);

    try {
      const request = new NextRequest(
        `http://localhost:3000/api/reports/${fixture.report.id}/comments`,
        {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            commentId: "nonexistent-comment-id",
          }),
        }
      );

      const response = await DELETE(request, {
        params: Promise.resolve({ id: fixture.report.id }),
      });

      expect(response.status).toBe(404);
    } finally {
      await cleanupFixture(fixture);
    }
  });

  it("returns an error when adding a comment to a nonexistent report", async () => {
    const fixture = await createFixture("USER", true);

    try {
      const request = new NextRequest(
        "http://localhost:3000/api/reports/nonexistent-report/comments",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ content: "Test comment" }),
        }
      );

      const response = await POST(request, {
        params: Promise.resolve({ id: "nonexistent-report" }),
      });

      expect([400, 404]).toContain(response.status);
    } finally {
      await cleanupFixture(fixture);
    }
  });

});
