-- AlterTable
ALTER TABLE "transactions" ADD COLUMN "original_date" DATE;

-- DropIndex: the unique index below also serves lookups by rule
DROP INDEX "transactions_recurring_rule_id_idx";

-- CreateIndex
CREATE UNIQUE INDEX "transactions_recurring_rule_id_original_date_key" ON "transactions"("recurring_rule_id", "original_date");
