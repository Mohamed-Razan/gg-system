-- CreateEnum
CREATE TYPE "CashPurpose" AS ENUM ('GENERAL', 'INVESTOR_PAYMENT');

-- AlterTable
ALTER TABLE "CashEntry" ADD COLUMN     "purpose" "CashPurpose" NOT NULL DEFAULT 'GENERAL';
