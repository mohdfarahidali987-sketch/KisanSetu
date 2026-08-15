-- CreateEnum
CREATE TYPE "SlipStatus" AS ENUM ('GENERATED', 'SCHEDULED', 'DELIVERED', 'COMPLETED', 'CANCELLED');

-- CreateTable
CREATE TABLE "SugarcaneSlip" (
    "id" TEXT NOT NULL,
    "farmerId" TEXT NOT NULL,
    "millId" TEXT NOT NULL,
    "slipNumber" TEXT NOT NULL,
    "slipDate" TIMESTAMP(3) NOT NULL,
    "quantity" DOUBLE PRECISION NOT NULL,
    "pricePerQuintal" DOUBLE PRECISION NOT NULL,
    "expectedAmount" DOUBLE PRECISION NOT NULL,
    "status" "SlipStatus" NOT NULL DEFAULT 'GENERATED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SugarcaneSlip_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "SugarcaneSlip_slipNumber_key" ON "SugarcaneSlip"("slipNumber");

-- AddForeignKey
ALTER TABLE "SugarcaneSlip" ADD CONSTRAINT "SugarcaneSlip_farmerId_fkey" FOREIGN KEY ("farmerId") REFERENCES "Farmer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SugarcaneSlip" ADD CONSTRAINT "SugarcaneSlip_millId_fkey" FOREIGN KEY ("millId") REFERENCES "Mill"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
