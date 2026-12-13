-- Ledger categories: cash in from investor / sales, cash out to investor / cost
ALTER TYPE "CashPurpose" ADD VALUE IF NOT EXISTS 'SALES';
ALTER TYPE "CashPurpose" ADD VALUE IF NOT EXISTS 'COST';
