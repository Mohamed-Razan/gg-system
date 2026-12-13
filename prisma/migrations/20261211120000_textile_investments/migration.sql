-- CreateEnum
CREATE TYPE "InvestmentKind" AS ENUM ('CHOCOLATE', 'TEXTILE');

-- AlterTable
ALTER TABLE "Investment" ADD COLUMN "kind" "InvestmentKind" NOT NULL DEFAULT 'CHOCOLATE',
ADD COLUMN "investorCode" TEXT NOT NULL DEFAULT '';

-- AlterTable
ALTER TABLE "Item" ADD COLUMN "code" TEXT NOT NULL DEFAULT '',
ADD COLUMN "clearancePerPiece" DOUBLE PRECISION NOT NULL DEFAULT 0;

-- CreateIndex
CREATE INDEX "Investment_kind_idx" ON "Investment"("kind");
