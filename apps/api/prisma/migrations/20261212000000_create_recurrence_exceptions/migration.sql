-- CreateTable
CREATE TABLE "recurrence_exceptions" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "recurring_rule_id" UUID NOT NULL,
    "original_date" DATE NOT NULL,
    "skipped" BOOLEAN NOT NULL DEFAULT false,
    "amount_cents" INTEGER,
    "date" DATE,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "recurrence_exceptions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "recurrence_exceptions_user_id_idx" ON "recurrence_exceptions"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "recurrence_exceptions_recurring_rule_id_original_date_key" ON "recurrence_exceptions"("recurring_rule_id", "original_date");

-- AddForeignKey
ALTER TABLE "recurrence_exceptions" ADD CONSTRAINT "recurrence_exceptions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recurrence_exceptions" ADD CONSTRAINT "recurrence_exceptions_recurring_rule_id_fkey" FOREIGN KEY ("recurring_rule_id") REFERENCES "recurring_rules"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Constraints Prisma cannot express (docs/erd.md)
ALTER TABLE "recurrence_exceptions" ADD CONSTRAINT "recurrence_exceptions_amount_check" CHECK ("amount_cents" IS NULL OR "amount_cents" > 0);
