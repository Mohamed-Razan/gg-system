-- Investment amounts are now recorded as "Cash in - from investor" in the cash ledger.
-- Copy existing investment amounts into the ledger, then drop the old table.
INSERT INTO "CashEntry" ("id", "investmentId", "direction", "purpose", "amount", "date", "description", "createdAt")
SELECT "id", "investmentId", 'IN', 'INVESTOR', "amount", "date", "note", "createdAt"
FROM "Contribution";

DROP TABLE "Contribution";
