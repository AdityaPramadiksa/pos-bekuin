-- AlterTable
ALTER TABLE "AvocadoSale" ADD COLUMN     "address" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "allocations" JSONB,
ADD COLUMN     "cost" INTEGER,
ADD COLUMN     "footer" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "payment" TEXT,
ADD COLUMN     "phone" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "tendered" INTEGER;

-- AlterTable
ALTER TABLE "AvocadoShop" ADD COLUMN     "address" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "footer" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "phone" TEXT NOT NULL DEFAULT '';

-- CreateTable
CREATE TABLE "AvocadoEntry" (
    "grams" INTEGER,
    "remaining" INTEGER,
    "batchId" TEXT,
    "id" TEXT NOT NULL,
    "shopId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "payment" TEXT NOT NULL,
    "note" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AvocadoEntry_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AvocadoEntry_shopId_createdAt_idx" ON "AvocadoEntry"("shopId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "AvocadoEntry_shopId_userId_requestId_key" ON "AvocadoEntry"("shopId", "userId", "requestId");

-- AddForeignKey
ALTER TABLE "AvocadoEntry" ADD CONSTRAINT "AvocadoEntry_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "AvocadoShop"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AvocadoEntry" ADD CONSTRAINT "AvocadoEntry_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
