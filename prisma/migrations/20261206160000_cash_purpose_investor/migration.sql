-- Purpose now applies to both cash in (from investor) and cash out (to investor)
ALTER TYPE "CashPurpose" RENAME VALUE 'INVESTOR_PAYMENT' TO 'INVESTOR';
