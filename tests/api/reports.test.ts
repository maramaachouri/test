
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({
  getCurrentUser: vi.fn(),
  findMany: vi.fn(),
  transaction: vi.fn(),
  create: vi.fn(),
  historyCreate: vi.fn(),
}));

vi.mock("@/lib/auth/dal", () => ({
  getCurrentUser: mocks.getCurrentUser,
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    report: {
      findMany: mocks.findMany,
    },
    $transaction: mocks.transaction,
  },
}));

import { GET, POST } from "@/app/api/reports/route";

const user = {
  id: "user-123",
  role: "USER",
  name: "Test User",
  email: "test@example.com",
};

const validReport = {
  title: "Route endommagée",
  description: "Une route est fortement endommagée.",
  category: "routes",
  location: "Tunis",
  coordinates: {
    lat: 36.8065,
    lng: 10.1815,
  },
};

const createdReport = {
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
};

function createRequest(body: unknown): NextRequest {
  return new NextRequest("http://localhost:3000/api/reports", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("Reports API - GET", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns 401 when the user is not authenticated", async () => {
    mocks.getCurrentUser.mockResolvedValue(null);

    const response = await GET();

    expect(response.status).toBe(401);
    expect(mocks.findMany).not.toHaveBeenCalled();
  });

  it("returns 200 and the reports for an authenticated user", async () => {
    mocks.getCurrentUser.mockResolvedValue(user);

    mocks.findMany.mockResolvedValue([
      {
        ...createdReport,
        _count: {
          supports: 2,
          comments: 0,
          history: 0,
        },
        assignedTo: null,
      },
    ]);

    const response = await GET();
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data).toHaveLength(1);
    expect(data[0].id).toBe("report-123");
    expect(data[0].category).toBe("routes");
    expect(data[0].supportCount).toBe(2);
    expect(data[0].canDelete).toBe(false);
  });

  it("returns 500 when Prisma fails", async () => {
    mocks.getCurrentUser.mockResolvedValue(user);
    mocks.findMany.mockRejectedValue(new Error("Database error"));

    const response = await GET();

    expect(response.status).toBe(500);
  });
});

describe("Reports API - POST", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns 401 when the user is not authenticated", async () => {
    mocks.getCurrentUser.mockResolvedValue(null);

    const response = await POST(createRequest(validReport));

    expect(response.status).toBe(401);
  });

  it("returns 400 when the JSON body is invalid", async () => {
    const request = new NextRequest(
      "http://localhost:3000/api/reports",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{invalid-json",
      }
    );

    const response = await POST(request);

    expect(response.status).toBe(400);
  });

  it("returns 400 when required fields are missing", async () => {
    mocks.getCurrentUser.mockResolvedValue(user);

    const response = await POST(
      createRequest({
        title: "Test",
      })
    );

    expect(response.status).toBe(400);
  });

  it("returns 400 when report data is invalid", async () => {
    mocks.getCurrentUser.mockResolvedValue(user);

    const response = await POST(
      createRequest({
        ...validReport,
        coordinates: {
          lat: 150,
          lng: 10,
        },
      })
    );

    expect(response.status).toBe(400);
  });

  it("creates a report and its history successfully", async () => {
    mocks.getCurrentUser.mockResolvedValue(user);

    mocks.create.mockResolvedValue(createdReport);
    mocks.historyCreate.mockResolvedValue({ id: "history-123" });

    mocks.transaction.mockImplementation(async (callback) => {
      return callback({
        report: {
          create: mocks.create,
        },
        reportHistory: {
          create: mocks.historyCreate,
        },
      });
    });

    const response = await POST(createRequest(validReport));
    const data = await response.json();

    expect(response.status).toBe(201);
    expect(data.id).toBe("report-123");
    expect(data.statusCode).toBe("PENDING");
    expect(data.canDelete).toBe(false);

    expect(mocks.create).toHaveBeenCalledOnce();
    expect(mocks.historyCreate).toHaveBeenCalledOnce();

    expect(mocks.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          creatorId: "user-123",
          category: "ROADS",
        }),
      })
    );
  });

  it("returns 500 when report creation fails", async () => {
    mocks.getCurrentUser.mockResolvedValue(user);

    mocks.transaction.mockRejectedValue(
      new Error("Database error")
    );

    const response = await POST(createRequest(validReport));

    expect(response.status).toBe(500);
  });
});
