-- CreateTable
CREATE TABLE "AvocadoShop" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "price" INTEGER NOT NULL,

    CONSTRAINT "AvocadoShop_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AvocadoAccess" (
    "shopId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,

    CONSTRAINT "AvocadoAccess_pkey" PRIMARY KEY ("shopId","userId")
);

-- CreateTable
CREATE TABLE "AvocadoSale" (
    "number" TEXT NOT NULL,
    "shopId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "price" INTEGER NOT NULL,
    "mode" TEXT NOT NULL,
    "input" INTEGER NOT NULL,
    "targetGrams" INTEGER,
    "actualGrams" INTEGER,
    "recalculate" BOOLEAN NOT NULL,
    "total" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AvocadoSale_pkey" PRIMARY KEY ("number")
);

-- CreateIndex
CREATE INDEX "AvocadoSale_shopId_createdAt_idx" ON "AvocadoSale"("shopId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "AvocadoSale_shopId_userId_requestId_key" ON "AvocadoSale"("shopId", "userId", "requestId");

-- AddForeignKey
ALTER TABLE "AvocadoAccess" ADD CONSTRAINT "AvocadoAccess_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "AvocadoShop"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AvocadoAccess" ADD CONSTRAINT "AvocadoAccess_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AvocadoSale" ADD CONSTRAINT "AvocadoSale_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "AvocadoShop"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AvocadoSale" ADD CONSTRAINT "AvocadoSale_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


INSERT INTO "AvocadoShop" (id,name,price) VALUES ('alpukat','Usaha Alpukat',20000);
INSERT INTO "AvocadoAccess" ("shopId","userId")
SELECT 'alpukat',id FROM users WHERE username='admin' AND role='ADMIN' AND "isActive";
