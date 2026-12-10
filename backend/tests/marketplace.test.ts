import { afterEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { Duplex } from "node:stream";
import type { Express } from "express";

import { createApp } from "../src/app.js";
import { prisma } from "../src/config/prisma.js";
import { generateToken } from "../src/utils/jwt.js";
import { computeOfferFinancials } from "../src/utils/decimal.js";
import {
  BuyerType,
  CropType,
  ListingStatus,
  OfferStatus,
  OrderDeliveryStatus,
  OrderPaymentStatus,
  Prisma,
  TransportResponsibility,
  UserRole,
} from "../src/generated/prisma/client.js";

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
  } = {}
): Promise<{
  status: number;
  data: {
    success: boolean;
    message?: string;
    data?: Record<string, unknown>;
  };
}> => {
  return new Promise((resolve, reject) => {
    const socket = new MockSocket();
    const bodyText =
      options.body !== undefined ? JSON.stringify(options.body) : undefined;

    const req = new http.IncomingMessage(
      socket as unknown as import("node:net").Socket
    );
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
              data?: Record<string, unknown>;
            })
          : { success: false };
        resolve({ status: res.statusCode, data: parsed });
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

const stubbedProps: string[] = [];

const stubPrisma = (prop: string, value: unknown) => {
  stubbedProps.push(prop);
  Object.defineProperty(prisma, prop, {
    value,
    configurable: true,
    writable: true,
  });
};

const restorePrisma = () => {
  while (stubbedProps.length > 0) {
    const prop = stubbedProps.pop()!;
    delete (prisma as unknown as Record<string, unknown>)[prop];
  }
};

const makeBaseListing = (overrides: Record<string, unknown> = {}) => ({
  id: "listing-1",
  farmerId: "farmer-1",
  farmId: "farm-1",
  cropId: null,
  cropType: CropType.SUGARCANE,
  quantity: new Prisma.Decimal("500.00"),
  remainingQuantity: new Prisma.Decimal("500.00"),
  expectedPricePerQuintal: new Prisma.Decimal("380.00"),
  harvestReadyDate: new Date("2026-12-20T00:00:00.000Z"),
  description: "Fresh Co-0238 sugarcane",
  status: ListingStatus.OPEN,
  createdAt: new Date("2026-12-10T00:00:00.000Z"),
  updatedAt: new Date("2026-12-10T00:00:00.000Z"),
  farmer: {
    id: "farmer-1",
    userId: "farmer-user-1",
    user: { id: "farmer-user-1", name: "Ramesh Kumar", phone: "9876543210" },
  },
  farm: {
    id: "farm-1",
    farmerId: "farmer-1",
    name: "East Plot",
    village: "Simbhaoli",
    district: "Hapur",
    state: "Uttar Pradesh",
    latitude: 28.53,
    longitude: 78.12,
  },
  crop: null,
  ...overrides,
});

const makeBaseOffer = (overrides: Record<string, unknown> = {}) => ({
  id: "offer-1",
  listingId: "listing-1",
  buyerUserId: "mill-user-1",
  buyerType: BuyerType.MILL,
  millId: "mill-1",
  kolhuId: null,
  offeredPricePerQuintal: new Prisma.Decimal("390.00"),
  requestedQuantity: new Prisma.Decimal("200.00"),
  transportCost: new Prisma.Decimal("1500.00"),
  farmerTransportCost: new Prisma.Decimal("0.00"),
  transportResponsibility: TransportResponsibility.BUYER,
  notes: "Mill transport included",
  expiresAt: new Date("2027-01-15T00:00:00.000Z"),
  status: OfferStatus.PENDING,
  createdAt: new Date("2026-12-10T01:00:00.000Z"),
  updatedAt: new Date("2026-12-10T01:00:00.000Z"),
  buyerUser: {
    id: "mill-user-1",
    name: "Simbhaoli Admin",
    phone: "9000000001",
    role: UserRole.MILL,
  },
  mill: {
    id: "mill-1",
    name: "Simbhaoli Sugar Mill",
    village: "Simbhaoli",
    district: "Hapur",
    state: "Uttar Pradesh",
    latitude: 28.55,
    longitude: 78.15,
  },
  kolhu: null,
  listing: makeBaseListing(),
  order: null,
  ...overrides,
});

describe("Agricultural Marketplace API", () => {
  const app = createApp();

  afterEach(() => {
    restorePrisma();
  });

  describe("Financial Decimal Calculations", () => {
    it("does not subtract buyer-paid transport from farmer net earnings", () => {
      const result = computeOfferFinancials({
        offeredPricePerQuintal: "390.50",
        requestedQuantity: "100.00",
        transportCost: "2500.00",
        transportResponsibility: TransportResponsibility.BUYER,
      });

      assert.equal(result.grossAmount.toFixed(2), "39050.00");
      assert.equal(result.farmerTransportCost.toFixed(2), "0.00");
      assert.equal(result.netAmount.toFixed(2), "39050.00");
    });

    it("subtracts farmer-paid transport accurately using Decimal", () => {
      const result = computeOfferFinancials({
        offeredPricePerQuintal: "390.55",
        requestedQuantity: "12.50",
        transportCost: "800.25",
        transportResponsibility: TransportResponsibility.FARMER,
      });

      assert.equal(result.grossAmount.toFixed(2), "4881.88");
      assert.equal(result.farmerTransportCost.toFixed(2), "800.25");
      assert.equal(result.netAmount.toFixed(2), "4081.63");
    });
  });

  describe("Listings", () => {
    it("allows a FARMER to create a marketplace listing", async () => {
      stubPrisma("user", {
        findUnique: async () => ({ id: "farmer-user-1", role: UserRole.FARMER }),
      });
      stubPrisma("farmer", {
        findUnique: async () => ({ id: "farmer-1", userId: "farmer-user-1" }),
      });
      stubPrisma("farm", {
        findUnique: async () => ({ id: "farm-1", farmerId: "farmer-1" }),
      });
      stubPrisma("$transaction", async (fn: (tx: unknown) => Promise<unknown>) => {
        const tx = {
          marketplaceListing: {
            create: async () => makeBaseListing(),
          },
          marketplaceAuditLog: {
            create: async () => ({ id: "audit-1" }),
          },
        };
        return fn(tx);
      });

      const token = generateToken("farmer-user-1", UserRole.FARMER);
      const res = await dispatchRequest(app, "/api/marketplace/listings", {
        method: "POST",
        token,
        body: {
          farmId: "farm-1",
          cropType: "SUGARCANE",
          quantity: 500,
          expectedPricePerQuintal: 380,
          harvestReadyDate: "2026-12-20",
          description: "Fresh Co-0238 sugarcane",
        },
      });

      assert.equal(res.status, 201);
      assert.equal(res.data.success, true);
      assert.equal(res.data.data?.remainingQuantity, 500);
      assert.equal(res.data.data?.status, "OPEN");
    });

    it("rejects invalid listing data and unauthorized roles", async () => {
      stubPrisma("user", {
        findUnique: async ({ where }: { where: { id: string } }) =>
          where.id === "mill-user-1"
            ? { id: "mill-user-1", role: UserRole.MILL }
            : { id: "farmer-user-1", role: UserRole.FARMER },
      });

      const farmerToken = generateToken("farmer-user-1", UserRole.FARMER);
      const invalidRes = await dispatchRequest(app, "/api/marketplace/listings", {
        method: "POST",
        token: farmerToken,
        body: {
          farmId: "farm-1",
          quantity: -10,
          expectedPricePerQuintal: 380,
          harvestReadyDate: "bad-date",
        },
      });
      assert.equal(invalidRes.status, 400);

      const millToken = generateToken("mill-user-1", UserRole.MILL);
      const unauthRes = await dispatchRequest(app, "/api/marketplace/listings", {
        method: "POST",
        token: millToken,
        body: {
          farmId: "farm-1",
          quantity: 100,
          expectedPricePerQuintal: 380,
          harvestReadyDate: "2026-12-20",
        },
      });
      assert.equal(unauthRes.status, 403);
    });

    it("allows buyers to browse listings with distance and transport estimate", async () => {
      stubPrisma("user", {
        findUnique: async () => ({ id: "mill-user-1", role: UserRole.MILL }),
      });
      stubPrisma("mill", {
        findUnique: async () => ({
          id: "mill-1",
          userId: "mill-user-1",
          name: "Simbhaoli Sugar Mill",
          village: "Simbhaoli",
          district: "Hapur",
          state: "Uttar Pradesh",
          latitude: 28.55,
          longitude: 78.15,
          rates: [{ transportRateKm: 50 }],
        }),
      });
      stubPrisma("marketplaceListing", {
        findMany: async () => [makeBaseListing({ _count: { offers: 2, orders: 0 } })],
        count: async () => 1,
      });

      const millToken = generateToken("mill-user-1", UserRole.MILL);
      const res = await dispatchRequest(
        app,
        "/api/marketplace/listings?location=Hapur&minQuantity=100",
        { token: millToken }
      );

      assert.equal(res.status, 200);
      const items = res.data.data?.items as Array<Record<string, unknown>>;
      assert.equal(items.length, 1);
      assert.equal(typeof items[0].distanceKm, "number");
      assert.equal(typeof items[0].estimatedTransportCost, "number");
    });

    it("closes listing, auto-rejects pending offers, and notifies buyers", async () => {
      const notifications: unknown[] = [];
      stubPrisma("user", {
        findUnique: async () => ({ id: "farmer-user-1", role: UserRole.FARMER }),
      });
      stubPrisma("marketplaceListing", {
        findUnique: async () => makeBaseListing(),
      });
      stubPrisma("$transaction", async (fn: (tx: unknown) => Promise<unknown>) => {
        const tx = {
          marketplaceListing: {
            update: async () =>
              makeBaseListing({ status: ListingStatus.CLOSED }),
          },
          purchaseOffer: {
            findMany: async () => [
              { id: "offer-1", buyerUserId: "mill-user-1" },
            ],
            updateMany: async () => ({ count: 1 }),
          },
          notification: {
            create: async (args: { data: unknown }) => {
              notifications.push(args.data);
              return { id: "notif-1" };
            },
          },
          marketplaceAuditLog: {
            create: async () => ({ id: "audit-1" }),
          },
        };
        return fn(tx);
      });

      const farmerToken = generateToken("farmer-user-1", UserRole.FARMER);
      const res = await dispatchRequest(
        app,
        "/api/marketplace/listings/listing-1/close",
        { method: "PATCH", token: farmerToken }
      );

      assert.equal(res.status, 200);
      assert.equal(res.data.data?.status, "CLOSED");
      assert.equal(notifications.length, 1);
    });
  });

  describe("Offers, Acceptance, Partial Fill & Concurrency", () => {
    it("allows a MILL or KOLHU to submit a valid purchase offer", async () => {
      stubPrisma("user", {
        findUnique: async () => ({ id: "kolhu-user-1", role: UserRole.KOLHU }),
      });
      stubPrisma("kolhu", {
        findUnique: async () => ({
          id: "kolhu-1",
          userId: "kolhu-user-1",
          name: "Sharma Kolhu",
          village: "Hapur",
          district: "Hapur",
          state: "Uttar Pradesh",
          latitude: 28.75,
          longitude: 77.78,
          rates: [{ transportRateKm: 40 }],
        }),
      });
      stubPrisma("marketplaceListing", {
        findUnique: async () => makeBaseListing(),
      });
      stubPrisma("$transaction", async (fn: (tx: unknown) => Promise<unknown>) => {
        const tx = {
          purchaseOffer: {
            create: async () =>
              makeBaseOffer({
                buyerUserId: "kolhu-user-1",
                buyerType: BuyerType.KOLHU,
                millId: null,
                mill: null,
                kolhuId: "kolhu-1",
                kolhu: {
                  id: "kolhu-1",
                  name: "Sharma Kolhu",
                  village: "Hapur",
                  district: "Hapur",
                  state: "Uttar Pradesh",
                  latitude: 28.75,
                  longitude: 77.78,
                },
              }),
          },
          notification: { create: async () => ({ id: "notif-1" }) },
          marketplaceAuditLog: { create: async () => ({ id: "audit-1" }) },
        };
        return fn(tx);
      });

      const kolhuToken = generateToken("kolhu-user-1", UserRole.KOLHU);
      const res = await dispatchRequest(
        app,
        "/api/marketplace/listings/listing-1/offers",
        {
          method: "POST",
          token: kolhuToken,
          body: {
            offeredPricePerQuintal: 390,
            requestedQuantity: 200,
            transportCost: 1500,
            transportResponsibility: "BUYER",
            expiresAt: "2027-01-15",
          },
        }
      );

      assert.equal(res.status, 201);
      assert.equal(res.data.data?.expectedNetEarnings, 78000);
    });

    it("prevents overselling on offer submission and unauthorized offer withdrawal", async () => {
      stubPrisma("user", {
        findUnique: async ({ where }: { where: { id: string } }) =>
          where.id === "mill-user-2"
            ? { id: "mill-user-2", role: UserRole.MILL }
            : { id: "mill-user-1", role: UserRole.MILL },
      });
      stubPrisma("mill", {
        findUnique: async () => ({
          id: "mill-1",
          userId: "mill-user-1",
          name: "Simbhaoli Sugar Mill",
          village: "Simbhaoli",
          district: "Hapur",
          state: "Uttar Pradesh",
          latitude: 28.55,
          longitude: 78.15,
          rates: [],
        }),
      });
      stubPrisma("marketplaceListing", {
        findUnique: async () =>
          makeBaseListing({ remainingQuantity: new Prisma.Decimal("100.00") }),
      });

      const mill1Token = generateToken("mill-user-1", UserRole.MILL);
      const oversellOffer = await dispatchRequest(
        app,
        "/api/marketplace/listings/listing-1/offers",
        {
          method: "POST",
          token: mill1Token,
          body: {
            offeredPricePerQuintal: 390,
            requestedQuantity: 150,
            transportCost: 1000,
            transportResponsibility: "BUYER",
          },
        }
      );
      assert.equal(oversellOffer.status, 400);
      assert.match(oversellOffer.data.message ?? "", /exceeds available/i);

      stubPrisma("purchaseOffer", {
        findUnique: async () => makeBaseOffer({ buyerUserId: "mill-user-1" }),
      });

      const mill2Token = generateToken("mill-user-2", UserRole.MILL);
      const unauthWithdraw = await dispatchRequest(
        app,
        "/api/marketplace/offers/offer-1/withdraw",
        { method: "PATCH", token: mill2Token }
      );
      assert.equal(unauthWithdraw.status, 403);
    });

    it("accepts partial offer, updates listing to PARTIALLY_FILLED, and creates order", async () => {
      let updatedListingStatus: string | undefined;
      stubPrisma("user", {
        findUnique: async () => ({ id: "farmer-user-1", role: UserRole.FARMER }),
      });
      stubPrisma("purchaseOffer", {
        findUnique: async () => makeBaseOffer(),
      });
      stubPrisma("$transaction", async (fn: (tx: unknown) => Promise<unknown>) => {
        const tx = {
          purchaseOffer: {
            updateMany: async () => ({ count: 1 }),
          },
          marketplaceListing: {
            updateMany: async () => ({ count: 1 }),
            findUnique: async () => ({
              id: "listing-1",
              remainingQuantity: new Prisma.Decimal("300.00"),
              status: ListingStatus.OPEN,
            }),
            update: async (args: { data: { status: string } }) => {
              updatedListingStatus = args.data.status;
              return makeBaseListing({
                remainingQuantity: new Prisma.Decimal("300.00"),
                status: args.data.status,
              });
            },
          },
          marketplaceOrder: {
            create: async (args: { data: Record<string, unknown> }) => ({
              id: "order-1",
              ...args.data,
              createdAt: new Date(),
              updatedAt: new Date(),
              listing: makeBaseListing(),
              offer: { id: "offer-1", notes: null, expiresAt: null },
              farmer: makeBaseListing().farmer,
              buyerUser: makeBaseOffer().buyerUser,
              mill: makeBaseOffer().mill,
              kolhu: null,
            }),
          },
          notification: { create: async () => ({ id: "notif-1" }) },
          marketplaceAuditLog: { create: async () => ({ id: "audit-1" }) },
        };
        return fn(tx);
      });

      const farmerToken = generateToken("farmer-user-1", UserRole.FARMER);
      const res = await dispatchRequest(
        app,
        "/api/marketplace/offers/offer-1/accept",
        { method: "PATCH", token: farmerToken }
      );

      assert.equal(res.status, 201);
      assert.equal(updatedListingStatus, "PARTIALLY_FILLED");
      assert.equal(res.data.data?.agreedQuantity, 200);
      assert.equal(res.data.data?.netAmount, 78000);
    });

    it("rejects duplicate acceptance and prevents concurrent overselling", async () => {
      stubPrisma("user", {
        findUnique: async () => ({ id: "farmer-user-1", role: UserRole.FARMER }),
      });

      // Duplicate acceptance on already-accepted offer
      stubPrisma("purchaseOffer", {
        findUnique: async () => makeBaseOffer({ status: OfferStatus.ACCEPTED }),
      });
      const farmerToken = generateToken("farmer-user-1", UserRole.FARMER);
      const dupRes = await dispatchRequest(
        app,
        "/api/marketplace/offers/offer-1/accept",
        { method: "PATCH", token: farmerToken }
      );
      assert.equal(dupRes.status, 409);

      // Concurrent acceptance simulation where atomic remainingQuantity guard fails on 2nd call
      let atomicRemaining = 300;
      stubPrisma("purchaseOffer", {
        findUnique: async ({ where }: { where: { id: string } }) =>
          makeBaseOffer({
            id: where.id,
            requestedQuantity: new Prisma.Decimal("200.00"),
            status: OfferStatus.PENDING,
          }),
      });
      stubPrisma("$transaction", async (fn: (tx: unknown) => Promise<unknown>) => {
        const tx = {
          purchaseOffer: {
            updateMany: async () => ({ count: 1 }),
          },
          marketplaceListing: {
            updateMany: async () => {
              if (atomicRemaining >= 200) {
                atomicRemaining -= 200;
                return { count: 1 };
              }
              return { count: 0 };
            },
            findUnique: async () => ({
              id: "listing-1",
              remainingQuantity: new Prisma.Decimal(String(atomicRemaining)),
              status: ListingStatus.OPEN,
            }),
            update: async () => makeBaseListing(),
          },
          marketplaceOrder: {
            create: async (args: { data: Record<string, unknown> }) => ({
              id: "order-concurrent",
              ...args.data,
              createdAt: new Date(),
              updatedAt: new Date(),
              listing: makeBaseListing(),
              offer: { id: "offer-1", notes: null, expiresAt: null },
              farmer: makeBaseListing().farmer,
              buyerUser: makeBaseOffer().buyerUser,
              mill: makeBaseOffer().mill,
              kolhu: null,
            }),
          },
          notification: { create: async () => ({ id: "notif-1" }) },
          marketplaceAuditLog: { create: async () => ({ id: "audit-1" }) },
        };
        return fn(tx);
      });

      const [first, second] = await Promise.all([
        dispatchRequest(app, "/api/marketplace/offers/offer-1/accept", {
          method: "PATCH",
          token: farmerToken,
        }),
        dispatchRequest(app, "/api/marketplace/offers/offer-2/accept", {
          method: "PATCH",
          token: farmerToken,
        }),
      ]);

      const statuses = [first.status, second.status].sort((a, b) => a - b);
      assert.deepEqual(statuses, [201, 409]);
      assert.equal(atomicRemaining, 100);
    });

    it("rejects offers cleanly", async () => {
      stubPrisma("user", {
        findUnique: async () => ({ id: "farmer-user-1", role: UserRole.FARMER }),
      });
      stubPrisma("purchaseOffer", {
        findUnique: async () => makeBaseOffer(),
      });
      stubPrisma("$transaction", async (fn: (tx: unknown) => Promise<unknown>) => {
        const tx = {
          purchaseOffer: {
            update: async () =>
              makeBaseOffer({ status: OfferStatus.REJECTED }),
          },
          notification: { create: async () => ({ id: "notif-1" }) },
          marketplaceAuditLog: { create: async () => ({ id: "audit-1" }) },
        };
        return fn(tx);
      });

      const farmerToken = generateToken("farmer-user-1", UserRole.FARMER);
      const res = await dispatchRequest(
        app,
        "/api/marketplace/offers/offer-1/reject",
        { method: "PATCH", token: farmerToken }
      );
      assert.equal(res.status, 200);
      assert.equal(res.data.data?.status, "REJECTED");
    });
  });

  describe("Orders & State Machine Transitions", () => {
    it("enforces valid delivery status transitions", async () => {
      stubPrisma("user", {
        findUnique: async () => ({ id: "mill-user-1", role: UserRole.MILL }),
      });
      stubPrisma("marketplaceOrder", {
        findUnique: async () => ({
          id: "order-1",
          orderNumber: "KSO-20261210-ABC123",
          listingId: "listing-1",
          offerId: "offer-1",
          farmerId: "farmer-1",
          buyerUserId: "mill-user-1",
          buyerType: BuyerType.MILL,
          millId: "mill-1",
          kolhuId: null,
          agreedQuantity: new Prisma.Decimal("200.00"),
          agreedPricePerQuintal: new Prisma.Decimal("390.00"),
          grossAmount: new Prisma.Decimal("78000.00"),
          transportCost: new Prisma.Decimal("1500.00"),
          farmerTransportCost: new Prisma.Decimal("0.00"),
          transportResponsibility: TransportResponsibility.BUYER,
          netAmount: new Prisma.Decimal("78000.00"),
          deliveryStatus: OrderDeliveryStatus.CONFIRMED,
          paymentStatus: OrderPaymentStatus.PENDING,
          createdAt: new Date(),
          updatedAt: new Date(),
          listing: makeBaseListing(),
          offer: { id: "offer-1", notes: null, expiresAt: null },
          farmer: makeBaseListing().farmer,
          buyerUser: makeBaseOffer().buyerUser,
          mill: makeBaseOffer().mill,
          kolhu: null,
        }),
      });

      const millToken = generateToken("mill-user-1", UserRole.MILL);
      const invalidTransition = await dispatchRequest(
        app,
        "/api/marketplace/orders/order-1/status",
        {
          method: "PATCH",
          token: millToken,
          body: { deliveryStatus: "COMPLETED" },
        }
      );

      assert.equal(invalidTransition.status, 400);
      assert.match(
        invalidTransition.data.message ?? "",
        /Invalid delivery status transition/i
      );
    });
  });

  describe("Listing Updates, Full Fill & Notifications", () => {
    it("prevents reducing listing quantity below already accepted amount", async () => {
      stubPrisma("user", {
        findUnique: async () => ({ id: "farmer-user-1", role: UserRole.FARMER }),
      });
      stubPrisma("marketplaceListing", {
        findUnique: async () =>
          makeBaseListing({
            quantity: new Prisma.Decimal("500.00"),
            remainingQuantity: new Prisma.Decimal("200.00"),
            status: ListingStatus.PARTIALLY_FILLED,
          }),
      });

      const farmerToken = generateToken("farmer-user-1", UserRole.FARMER);
      const res = await dispatchRequest(
        app,
        "/api/marketplace/listings/listing-1",
        {
          method: "PATCH",
          token: farmerToken,
          body: { quantity: 250 },
        }
      );

      assert.equal(res.status, 400);
      assert.match(res.data.message ?? "", /already accepted quantity/i);
    });

    it("marks listing FILLED when remainingQuantity reaches 0 and rejects remaining offers", async () => {
      let otherOfferRejected = false;
      stubPrisma("user", {
        findUnique: async () => ({ id: "farmer-user-1", role: UserRole.FARMER }),
      });
      stubPrisma("purchaseOffer", {
        findUnique: async () =>
          makeBaseOffer({ requestedQuantity: new Prisma.Decimal("500.00") }),
      });
      stubPrisma("$transaction", async (fn: (tx: unknown) => Promise<unknown>) => {
        const tx = {
          purchaseOffer: {
            updateMany: async (args: { where: { id?: unknown } }) => {
              if (typeof args.where.id === "object") {
                otherOfferRejected = true;
              }
              return { count: 1 };
            },
            findMany: async () => [
              { id: "offer-2", buyerUserId: "kolhu-user-1" },
            ],
          },
          marketplaceListing: {
            updateMany: async () => ({ count: 1 }),
            findUnique: async () => ({
              id: "listing-1",
              remainingQuantity: new Prisma.Decimal("0.00"),
              status: ListingStatus.OPEN,
            }),
            update: async () =>
              makeBaseListing({
                remainingQuantity: new Prisma.Decimal("0.00"),
                status: ListingStatus.FILLED,
              }),
          },
          marketplaceOrder: {
            create: async (args: { data: Record<string, unknown> }) => ({
              id: "order-full",
              ...args.data,
              createdAt: new Date(),
              updatedAt: new Date(),
              listing: makeBaseListing(),
              offer: { id: "offer-1", notes: null, expiresAt: null },
              farmer: makeBaseListing().farmer,
              buyerUser: makeBaseOffer().buyerUser,
              mill: makeBaseOffer().mill,
              kolhu: null,
            }),
          },
          notification: { create: async () => ({ id: "notif-1" }) },
          marketplaceAuditLog: { create: async () => ({ id: "audit-1" }) },
        };
        return fn(tx);
      });

      const farmerToken = generateToken("farmer-user-1", UserRole.FARMER);
      const res = await dispatchRequest(
        app,
        "/api/marketplace/offers/offer-1/accept",
        { method: "PATCH", token: farmerToken }
      );

      assert.equal(res.status, 201);
      assert.equal(otherOfferRejected, true);
    });

    it("lists and marks notifications as read for the owner", async () => {
      stubPrisma("user", {
        findUnique: async () => ({ id: "farmer-user-1", role: UserRole.FARMER }),
      });
      stubPrisma("notification", {
        findMany: async () => [
          {
            id: "notif-1",
            userId: "farmer-user-1",
            type: "NEW_OFFER",
            title: "New Purchase Offer Received",
            message: "Offer received",
            isRead: false,
            createdAt: new Date(),
          },
        ],
        count: async () => 1,
        findUnique: async () => ({
          id: "notif-1",
          userId: "farmer-user-1",
          isRead: false,
        }),
        update: async () => ({ id: "notif-1", isRead: true }),
      });

      const farmerToken = generateToken("farmer-user-1", UserRole.FARMER);
      const listRes = await dispatchRequest(app, "/api/notifications", {
        token: farmerToken,
      });
      assert.equal(listRes.status, 200);
      assert.equal(listRes.data.data?.unreadCount, 1);

      const readRes = await dispatchRequest(
        app,
        "/api/notifications/notif-1/read",
        { method: "PATCH", token: farmerToken }
      );
      assert.equal(readRes.status, 200);
    });
  });
});
