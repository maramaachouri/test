
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({
  getCurrentUser: vi.fn(),
  findUnique: vi.fn(),
  update: vi.fn(),
  historyCreate: vi.fn(),
  historyDeleteMany: vi.fn(),
  reportDelete: vi.fn(),
  transaction: vi.fn(),
}));

vi.mock("@/lib/auth/dal", () => ({
  getCurrentUser: mocks.getCurrentUser,
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    report: {
      findUnique: mocks.findUnique,
    },
    $transaction: mocks.transaction,
  },
}));

import {
  GET,
  PATCH,
  DELETE,
} from "@/app/api/reports/[id]/route";

const context = {
  params: Promise.resolve({ id: "report-123" }),
};

const user = {
  id: "user-123",
  role: "USER",
};

const otherUser = {
  id: "user-456",
  role: "USER",
};

const admin = {
  id: "admin-123",
  role: "ADMIN",
};

const report = {
  id: "report-123",
  title: "Route endommagée",
  description: "Une route est fortement endommagée.",
  category: "ROADS",
  status: "PENDING",
  address: "Tunis",
  latitude: 36.8065,
  longitude: 10.1815,
  photoUrl: null,
  createdAt: new Date("2026-11-20T10:00:00Z"),
  creatorId: "user-123",
  assignedToId: null,
  assignedTo: null,
  _count: {
    supports: 0,
    comments: 0,
    history: 1,
  },
};

function createRequest(body: unknown): NextRequest {
  return new NextRequest(
    "http://localhost:3000/api/reports/report-123",
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }
  );
}

function createInvalidJsonRequest(): NextRequest {
  return new NextRequest(
    "http://localhost:3000/api/reports/report-123",
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: "{invalid-json",
    }
  );
}

function setupTransaction() {
  mocks.transaction.mockImplementation(async (callback) =>
    callback({
      report: {
        findUnique: mocks.findUnique,
        update: mocks.update,
        delete: mocks.reportDelete,
      },
      reportHistory: {
        create: mocks.historyCreate,
        deleteMany: mocks.historyDeleteMany,
      },
    })
  );
}

describe("Report details API - GET", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns 401 when user is not authenticated", async () => {
    mocks.getCurrentUser.mockResolvedValue(null);

    const response = await GET(
      new NextRequest("http://localhost:3000/api/reports/report-123"),
      context
    );

    expect(response.status).toBe(401);
    expect(mocks.findUnique).not.toHaveBeenCalled();
  });

  it("returns 200 when report exists", async () => {
    mocks.getCurrentUser.mockResolvedValue(user);
    mocks.findUnique.mockResolvedValue(report);

    const response = await GET(
      new NextRequest("http://localhost:3000/api/reports/report-123"),
      context
    );

    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.id).toBe("report-123");
    expect(data.canDelete).toBe(true);
  });

  it("returns 404 when report does not exist", async () => {
    mocks.getCurrentUser.mockResolvedValue(user);
    mocks.findUnique.mockResolvedValue(null);

    const response = await GET(
      new NextRequest("http://localhost:3000/api/reports/report-123"),
      context
    );

    expect(response.status).toBe(404);
  });

  it("returns 500 when Prisma fails", async () => {
    mocks.getCurrentUser.mockResolvedValue(user);
    mocks.findUnique.mockRejectedValue(new Error("Database error"));

    const response = await GET(
      new NextRequest("http://localhost:3000/api/reports/report-123"),
      context
    );

    expect(response.status).toBe(500);
  });
});

describe("Report details API - PATCH", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    setupTransaction();
  });

  it("returns 401 when user is not authenticated", async () => {
    mocks.getCurrentUser.mockResolvedValue(null);

    const response = await PATCH(
      createRequest({ title: "Nouvelle route" }),
      context
    );

    expect(response.status).toBe(401);
  });

  it("returns 400 when JSON is invalid", async () => {
    mocks.getCurrentUser.mockResolvedValue(user);

    const response = await PATCH(
      createInvalidJsonRequest(),
      context
    );

    expect(response.status).toBe(400);
  });

  it("returns 400 when report data is invalid", async () => {
    mocks.getCurrentUser.mockResolvedValue(user);

    const response = await PATCH(
      createRequest({ title: "abc" }),
      context
    );

    expect(response.status).toBe(400);
  });

  it("returns 404 when report does not exist", async () => {
    mocks.getCurrentUser.mockResolvedValue(user);
    mocks.findUnique.mockResolvedValue(null);

    const response = await PATCH(
      createRequest({ title: "Nouvelle route endommagée" }),
      context
    );

    expect(response.status).toBe(404);
  });

  it("returns 403 when user is not the owner", async () => {
    mocks.getCurrentUser.mockResolvedValue(otherUser);
    mocks.findUnique.mockResolvedValue(report);

    const response = await PATCH(
      createRequest({ title: "Nouvelle route endommagée" }),
      context
    );

    expect(response.status).toBe(403);
  });

  it("returns 403 when ADMIN tries to edit a report", async () => {
    mocks.getCurrentUser.mockResolvedValue(admin);
    mocks.findUnique.mockResolvedValue(report);

    const response = await PATCH(
      createRequest({ title: "Nouvelle route endommagée" }),
      context
    );

    expect(response.status).toBe(403);
  });

  it("updates a pending report owned by USER", async () => {
    mocks.getCurrentUser.mockResolvedValue(user);
    mocks.findUnique.mockResolvedValue(report);

    mocks.update.mockResolvedValue({
      ...report,
      title: "Nouvelle route endommagée",
    });

    mocks.historyCreate.mockResolvedValue({ id: "history-123" });

    const response = await PATCH(
      createRequest({ title: "Nouvelle route endommagée" }),
      context
    );

    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.title).toBe("Nouvelle route endommagée");
    expect(mocks.update).toHaveBeenCalledOnce();
    expect(mocks.historyCreate).toHaveBeenCalledOnce();
  });
});

describe("Report details API - DELETE", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    setupTransaction();
  });

  it("returns 401 when user is not authenticated", async () => {
    mocks.getCurrentUser.mockResolvedValue(null);

    const response = await DELETE(
      new NextRequest("http://localhost:3000/api/reports/report-123"),
      context
    );

    expect(response.status).toBe(401);
  });

  it("returns 404 when report does not exist", async () => {
    mocks.getCurrentUser.mockResolvedValue(user);
    mocks.findUnique.mockResolvedValue(null);

    const response = await DELETE(
      new NextRequest("http://localhost:3000/api/reports/report-123"),
      context
    );

    expect(response.status).toBe(404);
  });

  it("returns 403 when user is not the owner", async () => {
    mocks.getCurrentUser.mockResolvedValue(otherUser);
    mocks.findUnique.mockResolvedValue(report);

    const response = await DELETE(
      new NextRequest("http://localhost:3000/api/reports/report-123"),
      context
    );

    expect(response.status).toBe(403);
  });

  it("returns 403 when ADMIN tries to delete a report", async () => {
    mocks.getCurrentUser.mockResolvedValue(admin);
    mocks.findUnique.mockResolvedValue(report);

    const response = await DELETE(
      new NextRequest("http://localhost:3000/api/reports/report-123"),
      context
    );

    expect(response.status).toBe(403);
  });

  it("returns 409 when report has comments", async () => {
    mocks.getCurrentUser.mockResolvedValue(user);
    mocks.findUnique.mockResolvedValue({
      ...report,
      _count: { supports: 0, comments: 1, history: 1 },
    });

    const response = await DELETE(
      new NextRequest("http://localhost:3000/api/reports/report-123"),
      context
    );

    expect(response.status).toBe(409);
    expect(mocks.reportDelete).not.toHaveBeenCalled();
  });

  it("returns 409 when report has supports", async () => {
    mocks.getCurrentUser.mockResolvedValue(user);
    mocks.findUnique.mockResolvedValue({
      ...report,
      _count: { supports: 1, comments: 0, history: 1 },
    });

    const response = await DELETE(
      new NextRequest("http://localhost:3000/api/reports/report-123"),
      context
    );

    expect(response.status).toBe(409);
    expect(mocks.reportDelete).not.toHaveBeenCalled();
  });

  it("deletes an eligible pending report and its history", async () => {
    mocks.getCurrentUser.mockResolvedValue(user);
    mocks.findUnique.mockResolvedValue(report);
    mocks.historyDeleteMany.mockResolvedValue({ count: 1 });
    mocks.reportDelete.mockResolvedValue(report);

    const response = await DELETE(
      new NextRequest("http://localhost:3000/api/reports/report-123"),
      context
    );

    expect(response.status).toBe(200);
    expect(mocks.historyDeleteMany).toHaveBeenCalledWith({
      where: { reportId: "report-123" },
    });
    expect(mocks.reportDelete).toHaveBeenCalledWith({
      where: { id: "report-123" },
    });
  });
});
