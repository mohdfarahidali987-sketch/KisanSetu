/*
  Warnings:

  - A unique constraint covering the columns `[kolhuId,crop]` on the table `KolhuRate` will be added. If there are existing duplicate values, this will fail.

*/
-- CreateIndex
CREATE UNIQUE INDEX "KolhuRate_kolhuId_crop_key" ON "KolhuRate"("kolhuId", "crop");
