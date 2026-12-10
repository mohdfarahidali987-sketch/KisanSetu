-- CreateEnum
CREATE TYPE "BuyerType" AS ENUM ('MILL', 'KOLHU');

-- CreateEnum
CREATE TYPE "ListingStatus" AS ENUM ('OPEN', 'PARTIALLY_FILLED', 'FILLED', 'CLOSED', 'EXPIRED');

-- CreateEnum
CREATE TYPE "TransportResponsibility" AS ENUM ('FARMER', 'BUYER', 'SHARED');

-- CreateEnum
CREATE TYPE "OfferStatus" AS ENUM ('PENDING', 'ACCEPTED', 'REJECTED', 'WITHDRAWN', 'EXPIRED');

-- CreateEnum
CREATE TYPE "OrderDeliveryStatus" AS ENUM ('PENDING_CONFIRMATION', 'CONFIRMED', 'TRANSPORT_ASSIGNED', 'IN_TRANSIT', 'DELIVERED', 'WEIGHED', 'COMPLETED', 'CANCELLED', 'DISPUTED');

-- CreateEnum
CREATE TYPE "OrderPaymentStatus" AS ENUM ('PENDING', 'PARTIAL', 'PAID', 'FAILED');

-- CreateEnum
CREATE TYPE "MarketplaceEntityType" AS ENUM ('LISTING', 'OFFER', 'ORDER');

-- CreateEnum
CREATE TYPE "NotificationType" AS ENUM ('NEW_OFFER', 'OFFER_ACCEPTED', 'OFFER_REJECTED', 'OFFER_WITHDRAWN', 'ORDER_STATUS_CHANGED');

-- CreateTable
CREATE TABLE "MarketplaceListing" (
    "id" TEXT NOT NULL,
    "farmerId" TEXT NOT NULL,
    "farmId" TEXT NOT NULL,
    "cropId" TEXT,
    "cropType" "CropType" NOT NULL DEFAULT 'SUGARCANE',
    "quantity" DECIMAL(12,2) NOT NULL,
    "remainingQuantity" DECIMAL(12,2) NOT NULL,
    "expectedPricePerQuintal" DECIMAL(12,2) NOT NULL,
    "harvestReadyDate" TIMESTAMP(3) NOT NULL,
    "description" TEXT,
    "status" "ListingStatus" NOT NULL DEFAULT 'OPEN',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MarketplaceListing_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PurchaseOffer" (
    "id" TEXT NOT NULL,
    "listingId" TEXT NOT NULL,
    "buyerUserId" TEXT NOT NULL,
    "buyerType" "BuyerType" NOT NULL,
    "millId" TEXT,
    "kolhuId" TEXT,
    "offeredPricePerQuintal" DECIMAL(12,2) NOT NULL,
    "requestedQuantity" DECIMAL(12,2) NOT NULL,
    "transportCost" DECIMAL(12,2) NOT NULL,
    "farmerTransportCost" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "transportResponsibility" "TransportResponsibility" NOT NULL,
    "notes" TEXT,
    "expiresAt" TIMESTAMP(3),
    "status" "OfferStatus" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PurchaseOffer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MarketplaceOrder" (
    "id" TEXT NOT NULL,
    "orderNumber" TEXT NOT NULL,
    "listingId" TEXT NOT NULL,
    "offerId" TEXT NOT NULL,
    "farmerId" TEXT NOT NULL,
    "buyerUserId" TEXT NOT NULL,
    "buyerType" "BuyerType" NOT NULL,
    "millId" TEXT,
    "kolhuId" TEXT,
    "agreedQuantity" DECIMAL(12,2) NOT NULL,
    "agreedPricePerQuintal" DECIMAL(12,2) NOT NULL,
    "grossAmount" DECIMAL(12,2) NOT NULL,
    "transportCost" DECIMAL(12,2) NOT NULL,
    "farmerTransportCost" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "transportResponsibility" "TransportResponsibility" NOT NULL,
    "netAmount" DECIMAL(12,2) NOT NULL,
    "deliveryStatus" "OrderDeliveryStatus" NOT NULL DEFAULT 'CONFIRMED',
    "paymentStatus" "OrderPaymentStatus" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MarketplaceOrder_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MarketplaceAuditLog" (
    "id" TEXT NOT NULL,
    "entityType" "MarketplaceEntityType" NOT NULL,
    "entityId" TEXT NOT NULL,
    "actorUserId" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "previousState" JSONB,
    "newState" JSONB,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MarketplaceAuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Notification" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "type" "NotificationType" NOT NULL,
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "entityType" "MarketplaceEntityType",
    "entityId" TEXT,
    "isRead" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Notification_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "MarketplaceListing_status_harvestReadyDate_idx" ON "MarketplaceListing"("status", "harvestReadyDate");

-- CreateIndex
CREATE INDEX "MarketplaceListing_farmerId_status_idx" ON "MarketplaceListing"("farmerId", "status");

-- CreateIndex
CREATE INDEX "MarketplaceListing_farmId_idx" ON "MarketplaceListing"("farmId");

-- CreateIndex
CREATE INDEX "PurchaseOffer_listingId_status_idx" ON "PurchaseOffer"("listingId", "status");

-- CreateIndex
CREATE INDEX "PurchaseOffer_buyerUserId_status_idx" ON "PurchaseOffer"("buyerUserId", "status");

-- CreateIndex
CREATE INDEX "PurchaseOffer_millId_idx" ON "PurchaseOffer"("millId");

-- CreateIndex
CREATE INDEX "PurchaseOffer_kolhuId_idx" ON "PurchaseOffer"("kolhuId");

-- CreateIndex
CREATE INDEX "PurchaseOffer_expiresAt_idx" ON "PurchaseOffer"("expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "MarketplaceOrder_orderNumber_key" ON "MarketplaceOrder"("orderNumber");

-- CreateIndex
CREATE UNIQUE INDEX "MarketplaceOrder_offerId_key" ON "MarketplaceOrder"("offerId");

-- CreateIndex
CREATE INDEX "MarketplaceOrder_farmerId_deliveryStatus_idx" ON "MarketplaceOrder"("farmerId", "deliveryStatus");

-- CreateIndex
CREATE INDEX "MarketplaceOrder_buyerUserId_deliveryStatus_idx" ON "MarketplaceOrder"("buyerUserId", "deliveryStatus");

-- CreateIndex
CREATE INDEX "MarketplaceOrder_listingId_idx" ON "MarketplaceOrder"("listingId");

-- CreateIndex
CREATE INDEX "MarketplaceOrder_millId_idx" ON "MarketplaceOrder"("millId");

-- CreateIndex
CREATE INDEX "MarketplaceOrder_kolhuId_idx" ON "MarketplaceOrder"("kolhuId");

-- CreateIndex
CREATE INDEX "MarketplaceAuditLog_entityType_entityId_idx" ON "MarketplaceAuditLog"("entityType", "entityId");

-- CreateIndex
CREATE INDEX "MarketplaceAuditLog_actorUserId_createdAt_idx" ON "MarketplaceAuditLog"("actorUserId", "createdAt");

-- CreateIndex
CREATE INDEX "Notification_userId_isRead_createdAt_idx" ON "Notification"("userId", "isRead", "createdAt");

-- AddForeignKey
ALTER TABLE "MarketplaceListing" ADD CONSTRAINT "MarketplaceListing_farmerId_fkey" FOREIGN KEY ("farmerId") REFERENCES "Farmer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MarketplaceListing" ADD CONSTRAINT "MarketplaceListing_farmId_fkey" FOREIGN KEY ("farmId") REFERENCES "Farm"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MarketplaceListing" ADD CONSTRAINT "MarketplaceListing_cropId_fkey" FOREIGN KEY ("cropId") REFERENCES "Crop"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PurchaseOffer" ADD CONSTRAINT "PurchaseOffer_listingId_fkey" FOREIGN KEY ("listingId") REFERENCES "MarketplaceListing"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PurchaseOffer" ADD CONSTRAINT "PurchaseOffer_buyerUserId_fkey" FOREIGN KEY ("buyerUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PurchaseOffer" ADD CONSTRAINT "PurchaseOffer_millId_fkey" FOREIGN KEY ("millId") REFERENCES "Mill"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PurchaseOffer" ADD CONSTRAINT "PurchaseOffer_kolhuId_fkey" FOREIGN KEY ("kolhuId") REFERENCES "Kolhu"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MarketplaceOrder" ADD CONSTRAINT "MarketplaceOrder_listingId_fkey" FOREIGN KEY ("listingId") REFERENCES "MarketplaceListing"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MarketplaceOrder" ADD CONSTRAINT "MarketplaceOrder_offerId_fkey" FOREIGN KEY ("offerId") REFERENCES "PurchaseOffer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MarketplaceOrder" ADD CONSTRAINT "MarketplaceOrder_farmerId_fkey" FOREIGN KEY ("farmerId") REFERENCES "Farmer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MarketplaceOrder" ADD CONSTRAINT "MarketplaceOrder_buyerUserId_fkey" FOREIGN KEY ("buyerUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MarketplaceOrder" ADD CONSTRAINT "MarketplaceOrder_millId_fkey" FOREIGN KEY ("millId") REFERENCES "Mill"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MarketplaceOrder" ADD CONSTRAINT "MarketplaceOrder_kolhuId_fkey" FOREIGN KEY ("kolhuId") REFERENCES "Kolhu"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MarketplaceAuditLog" ADD CONSTRAINT "MarketplaceAuditLog_actorUserId_fkey" FOREIGN KEY ("actorUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

