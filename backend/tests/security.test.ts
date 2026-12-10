import { afterEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { Duplex, PassThrough } from "node:stream";
import type { Express, Request, Response } from "express";
import { z } from "zod";

import { createApp } from "../src/app.js";
import { prisma } from "../src/config/prisma.js";
import { createRateLimiter } from "../src/middleware/rateLimit.middleware.js";
import { generateToken, verifyToken } from "../src/utils/jwt.js";
import {
  optionalCoordinatesShape,
  validDateStringSchema,
  withPairedCoordinates,
} from "../src/utils/validation.js";
import { UserRole } from "../src/generated/prisma/client.js";

class MockSocket extends Duplex {
  public remoteAddress = "127.0.0.1";
  _read() {}
  _write(_chunk: unknown, _encoding: BufferEncoding, callback: () => void) {
    callback();
  }
}

const dispatchRequest = (
  app: Express,
  path: string,
  options: {
    method?: string;
    token?: string;
    body?: unknown;
    headers?: Record<string, string>;
  } = {}
): Promise<{
  status: number;
  headers: http.OutgoingHttpHeaders;
  data: { success: boolean; message?: string; data?: unknown };
}> => {
  return new Promise((resolve, reject) => {
    const socket = new MockSocket();
    const bodyText =
      options.body !== undefined ? JSON.stringify(options.body) : undefined;

    const req = new http.IncomingMessage(socket as unknown as import("node:net").Socket);
    req.method = options.method ?? "GET";
    req.url = path;
    req.headers = {
      host: "localhost",
      ...(bodyText !== undefined
        ? {
            "content-type": "application/json",
            "content-length": String(Buffer.byteLength(bodyText)),
          }
        : {}),
      ...(options.token ? { authorization: `Bearer ${options.token}` } : {}),
      ...Object.fromEntries(
        Object.entries(options.headers ?? {}).map(([k, v]) => [
          k.toLowerCase(),
          v,
        ])
      ),
    };

    const res = new http.ServerResponse(req);
    res.assignSocket(socket as unknown as import("node:net").Socket);
    const chunks: Buffer[] = [];
    const origWrite = res.write.bind(res);
    const origEnd = res.end.bind(res);

    res.write = ((chunk: unknown, ...args: unknown[]) => {
      if (chunk) {
        chunks.push(
          Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk))
        );
      }
      return (origWrite as (...a: unknown[]) => boolean)(chunk, ...args);
    }) as typeof res.write;

    let settled = false;
    const finishResponse = () => {
      if (settled) return;
      settled = true;
      const raw = Buffer.concat(chunks).toString("utf8");
      const bodyStart = raw.indexOf("\r\n\r\n");
      const bodyPart = bodyStart >= 0 ? raw.slice(bodyStart + 4) : raw;
      try {
        const parsed = bodyPart
          ? (JSON.parse(bodyPart) as {
              success: boolean;
              message?: string;
              data?: unknown;
            })
          : { success: false };
        resolve({
          status: res.statusCode,
          headers: res.getHeaders(),
          data: parsed,
        });
      } catch (err) {
        reject(err);
      }
    };

    res.end = ((chunk?: unknown, ...args: unknown[]) => {
      if (chunk && typeof chunk !== "function") {
        chunks.push(
          Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk))
        );
      }
      const result = (origEnd as (...a: unknown[]) => typeof res)(
        chunk,
        ...args
      );
      queueMicrotask(finishResponse);
      return result;
    }) as typeof res.end;

    res.on("finish", finishResponse);

    app(req, res);

    if (bodyText !== undefined) {
      req.push(bodyText);
    }
    req.push(null);
  });
};

const stubbedModels: string[] = [];

const stubPrismaModel = (
  modelName: string,
  methods: Record<string, unknown>
) => {
  stubbedModels.push(modelName);
  Object.defineProperty(prisma, modelName, {
    value: methods,
    configurable: true,
    writable: true,
  });
};

const restorePrismaModels = () => {
  while (stubbedModels.length > 0) {
    const modelName = stubbedModels.pop()!;
    delete (prisma as unknown as Record<string, unknown>)[modelName];
  }
};

describe("Milestone 1: Security, Auth, RBAC & Validation", () => {
  const app = createApp();

  afterEach(() => {
    restorePrismaModels();
  });

  describe("JWT & Validation Utilities", () => {
    it("generates and verifies valid JWT tokens", () => {
      const token = generateToken("user-1", UserRole.FARMER);
      const payload = verifyToken(token);
      assert.equal(payload.userId, "user-1");
      assert.equal(payload.role, UserRole.FARMER);
    });

    it("rejects tampered JWT tokens", () => {
      const token = generateToken("user-1", UserRole.FARMER);
      assert.throws(() => verifyToken(`${token}tampered`));
    });

    it("enforces paired and bounded coordinates", () => {
      const schema = withPairedCoordinates(
        z.object({ ...optionalCoordinatesShape })
      );

      assert.equal(schema.safeParse({}).success, true);
      assert.equal(
        schema.safeParse({ latitude: 28.5, longitude: 77.2 }).success,
        true
      );
      assert.equal(schema.safeParse({ latitude: 28.5 }).success, false);
      assert.equal(
        schema.safeParse({ latitude: 95, longitude: 77.2 }).success,
        false
      );
      assert.equal(
        schema.safeParse({ latitude: 28.5, longitude: 185 }).success,
        false
      );
    });

    it("rejects invalid date strings", () => {
      assert.equal(validDateStringSchema.safeParse("2026-12-03").success, true);
      assert.equal(validDateStringSchema.safeParse("not-a-date").success, false);
    });
  });

  describe("Rate Limiting, Security Headers & CORS", () => {
    it("blocks requests exceeding the rate limit with 429", () => {
      const limiter = createRateLimiter({ windowMs: 60_000, max: 2 });
      const makeReq = () =>
        ({
          ip: "10.0.0.1",
          socket: new PassThrough(),
        }) as unknown as Request;

      const makeRes = () => {
        const headers: Record<string, string> = {};
        let statusCode = 200;
        let jsonBody: unknown = null;
        return {
          setHeader: (k: string, v: string) => {
            headers[k] = v;
          },
          status: (code: number) => {
            statusCode = code;
            return {
              json: (body: unknown) => {
                jsonBody = body;
              },
            };
          },
          getResult: () => ({ statusCode, headers, jsonBody }),
        };
      };

      let nextCalls = 0;
      limiter(makeReq(), makeRes() as unknown as Response, () => {
        nextCalls += 1;
      });
      limiter(makeReq(), makeRes() as unknown as Response, () => {
        nextCalls += 1;
      });
      const thirdRes = makeRes();
      limiter(makeReq(), thirdRes as unknown as Response, () => {
        nextCalls += 1;
      });

      assert.equal(nextCalls, 2);
      assert.equal(thirdRes.getResult().statusCode, 429);
    });

    it("sets security headers and rejects disallowed browser origins", async () => {
      const okRes = await dispatchRequest(app, "/api/not-found-route");
      assert.equal(okRes.status, 404);
      assert.equal(okRes.headers["x-content-type-options"], "nosniff");
      assert.equal(okRes.headers["x-frame-options"], "DENY");
      assert.equal(okRes.headers["x-powered-by"], undefined);

      const badOriginRes = await dispatchRequest(app, "/api/not-found-route", {
        headers: { Origin: "https://evil.example.com" },
      });
      assert.equal(badOriginRes.status, 403);
    });
  });

  describe("Auth Registration Restrictions", () => {
    it("rejects privileged roles like ADMIN or TRANSPORTER during self-registration", async () => {
      const adminRes = await dispatchRequest(app, "/api/auth/register", {
        method: "POST",
        body: {
          name: "Fake Admin",
          phone: "9999999999",
          password: "password123",
          role: "ADMIN",
        },
      });
      assert.equal(adminRes.status, 400);
    });
  });

  describe("Analytics and Price Insight Access", () => {
    it("mounts analytics and price insight behind authentication", async () => {
      const analytics = await dispatchRequest(app, "/api/analytics/summary");
      const insight = await dispatchRequest(app, "/api/insights/price?quantity=100");

      assert.equal(analytics.status, 401);
      assert.equal(insight.status, 401);
    });

    it("rejects a zero quantity for the price insight", async () => {
      stubPrismaModel("user", {
        findUnique: async () => ({ id: "farmer-user-1", role: UserRole.FARMER }),
      });
      const token = generateToken("farmer-user-1", UserRole.FARMER);
      const response = await dispatchRequest(app, "/api/insights/price?quantity=0", { token });

      assert.equal(response.status, 400);
    });
  });

  describe("RBAC & Ownership Enforcement (IDOR Prevention)", () => {
    it("rejects unauthenticated requests to protected routes", async () => {
      const res = await dispatchRequest(app, "/api/farmer/profile");
      assert.equal(res.status, 401);
    });

    it("blocks MILL users from FARMER-only routes", async () => {
      stubPrismaModel("user", {
        findUnique: async () => ({
          id: "mill-user-1",
          role: UserRole.MILL,
        }),
      });

      const millToken = generateToken("mill-user-1", UserRole.MILL);

      const profileRes = await dispatchRequest(app, "/api/farmer/profile", {
        token: millToken,
      });
      assert.equal(profileRes.status, 403);

      const compareRes = await dispatchRequest(app, "/api/comparison", {
        method: "POST",
        token: millToken,
        body: { quantity: 100 },
      });
      assert.equal(compareRes.status, 403);
    });

    it("prevents a MILL from creating a slip for another mill (IDOR)", async () => {
      stubPrismaModel("user", {
        findUnique: async () => ({
          id: "mill-user-1",
          role: UserRole.MILL,
        }),
      });
      stubPrismaModel("mill", {
        findUnique: async () => ({
          id: "mill-1",
          userId: "mill-user-1",
          rates: [{ pricePerQuintal: 370 }],
        }),
      });

      const millToken = generateToken("mill-user-1", UserRole.MILL);
      const res = await dispatchRequest(app, "/api/slips", {
        method: "POST",
        token: millToken,
        body: {
          farmerId: "farmer-1",
          millId: "mill-OTHER",
          quantity: 50,
          pricePerQuintal: 370,
          slipDate: "2026-12-03",
        },
      });

      assert.equal(res.status, 403);
      assert.match(res.data.message ?? "", /own mill/i);
    });

    it("prevents price spoofing on slip creation", async () => {
      stubPrismaModel("user", {
        findUnique: async () => ({
          id: "mill-user-1",
          role: UserRole.MILL,
        }),
      });
      stubPrismaModel("mill", {
        findUnique: async () => ({
          id: "mill-1",
          userId: "mill-user-1",
          rates: [{ pricePerQuintal: 370 }],
        }),
      });

      const millToken = generateToken("mill-user-1", UserRole.MILL);
      const res = await dispatchRequest(app, "/api/slips", {
        method: "POST",
        token: millToken,
        body: {
          farmerId: "farmer-1",
          millId: "mill-1",
          quantity: 50,
          pricePerQuintal: 1,
          slipDate: "2026-12-03",
        },
      });

      assert.equal(res.status, 400);
      assert.match(res.data.message ?? "", /active sugarcane rate/i);
    });

    it("allows a MILL to create a slip for its own mill with matching active rate", async () => {
      stubPrismaModel("user", {
        findUnique: async () => ({
          id: "mill-user-1",
          role: UserRole.MILL,
        }),
      });
      stubPrismaModel("mill", {
        findUnique: async () => ({
          id: "mill-1",
          userId: "mill-user-1",
          rates: [{ pricePerQuintal: 370 }],
        }),
      });
      stubPrismaModel("farmer", {
        findUnique: async () => ({ id: "farmer-1" }),
      });
      stubPrismaModel("sugarcaneSlip", {
        create: async (args: { data: Record<string, unknown> }) => ({
          id: "slip-1",
          ...args.data,
          mill: {
            id: "mill-1",
            name: "Mawana Sugar Mill",
            village: "Mawana",
            district: "Meerut",
          },
        }),
      });

      const millToken = generateToken("mill-user-1", UserRole.MILL);
      const res = await dispatchRequest(app, "/api/slips", {
        method: "POST",
        token: millToken,
        body: {
          farmerId: "farmer-1",
          millId: "mill-1",
          quantity: 10,
          pricePerQuintal: 370,
          slipDate: "2026-12-03",
        },
      });

      assert.equal(res.status, 201);
      assert.equal(res.data.success, true);
    });

    it("prevents a MILL from creating a payment for another mill's slip (IDOR)", async () => {
      stubPrismaModel("user", {
        findUnique: async () => ({
          id: "mill-user-1",
          role: UserRole.MILL,
        }),
      });
      stubPrismaModel("sugarcaneSlip", {
        findUnique: async () => ({
          id: "slip-1",
          expectedAmount: 3700,
          status: "GENERATED",
          mill: { id: "mill-OTHER", userId: "mill-user-OTHER" },
        }),
      });

      const millToken = generateToken("mill-user-1", UserRole.MILL);
      const res = await dispatchRequest(app, "/api/payments", {
        method: "POST",
        token: millToken,
        body: {
          slipId: "slip-1",
          amount: 3700,
          dueDate: "2026-12-15",
        },
      });

      assert.equal(res.status, 403);
      assert.match(res.data.message ?? "", /own mill/i);
    });

    it("rejects payment creation for cancelled slips", async () => {
      stubPrismaModel("user", {
        findUnique: async () => ({
          id: "mill-user-1",
          role: UserRole.MILL,
        }),
      });
      stubPrismaModel("sugarcaneSlip", {
        findUnique: async () => ({
          id: "slip-1",
          expectedAmount: 3700,
          status: "CANCELLED",
          mill: { id: "mill-1", userId: "mill-user-1" },
        }),
      });

      const millToken = generateToken("mill-user-1", UserRole.MILL);
      const res = await dispatchRequest(app, "/api/payments", {
        method: "POST",
        token: millToken,
        body: {
          slipId: "slip-1",
          amount: 3700,
          dueDate: "2026-12-15",
        },
      });

      assert.equal(res.status, 400);
      assert.match(res.data.message ?? "", /cancelled slip/i);
    });

    it("rejects invalid coordinates on farm creation", async () => {
      stubPrismaModel("user", {
        findUnique: async () => ({
          id: "farmer-user-1",
          role: UserRole.FARMER,
        }),
      });

      const farmerToken = generateToken("farmer-user-1", UserRole.FARMER);
      const res = await dispatchRequest(app, "/api/farmer/farms", {
        method: "POST",
        token: farmerToken,
        body: {
          name: "North Plot",
          village: "Hapur",
          district: "Hapur",
          state: "Uttar Pradesh",
          latitude: 120,
          longitude: 77.7,
        },
      });

      assert.equal(res.status, 400);
    });

    it("allows a farmer to save a farm address without GPS coordinates", async () => {
      stubPrismaModel("user", {
        findUnique: async () => ({ id: "farmer-user-1", role: UserRole.FARMER }),
      });
      stubPrismaModel("farmer", {
        findUnique: async () => ({ id: "farmer-1" }),
      });
      stubPrismaModel("farm", {
        create: async (args: { data: Record<string, unknown> }) => ({
          id: "farm-1",
          ...args.data,
          latitude: null,
          longitude: null,
        }),
      });

      const token = generateToken("farmer-user-1", UserRole.FARMER);
      const res = await dispatchRequest(app, "/api/farmer/farms", {
        method: "POST",
        token,
        body: {
          name: "North Farm",
          village: "Hapur",
          district: "Hapur",
          state: "Uttar Pradesh",
        },
      });

      assert.equal(res.status, 201);
    });

    it("prevents a farmer from editing another farmer's farm location", async () => {
      stubPrismaModel("user", {
        findUnique: async () => ({ id: "farmer-user-1", role: UserRole.FARMER }),
      });
      stubPrismaModel("farm", {
        findUnique: async () => ({
          id: "farm-other",
          farmer: { userId: "farmer-user-other" },
        }),
      });

      const token = generateToken("farmer-user-1", UserRole.FARMER);
      const res = await dispatchRequest(app, "/api/farmer/farms/farm-other", {
        method: "PATCH",
        token,
        body: {
          name: "North Farm",
          village: "Hapur",
          district: "Hapur",
          state: "Uttar Pradesh",
          latitude: 28.73,
          longitude: 77.78,
        },
      });

      assert.equal(res.status, 403);
    });

    it("updates the farmer's existing farm instead of creating a duplicate", async () => {
      stubPrismaModel("user", {
        findUnique: async () => ({ id: "farmer-user-1", role: UserRole.FARMER }),
      });
      stubPrismaModel("farm", {
        findUnique: async () => ({
          id: "farm-1",
          farmer: { userId: "farmer-user-1" },
        }),
        update: async (args: { where: { id: string }; data: Record<string, unknown> }) => ({
          id: args.where.id,
          ...args.data,
        }),
      });

      const token = generateToken("farmer-user-1", UserRole.FARMER);
      const res = await dispatchRequest(app, "/api/farmer/farms/farm-1", {
        method: "PATCH",
        token,
        body: {
          name: "North Farm",
          village: "Hapur",
          district: "Hapur",
          state: "Uttar Pradesh",
          latitude: 28.73,
          longitude: 77.78,
        },
      });

      assert.equal(res.status, 200);
    });
  });
});
