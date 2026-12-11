-- CreateTable
CREATE TABLE "categories" (
    "id" UUID NOT NULL,
    "user_id" UUID,
    "key" TEXT,
    "name" TEXT,
    "archived_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "categories_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "categories_key_key" ON "categories"("key");

-- CreateIndex
CREATE UNIQUE INDEX "categories_user_id_name_key" ON "categories"("user_id", "name");

-- AddForeignKey
ALTER TABLE "categories" ADD CONSTRAINT "categories_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Either a system category or a custom one, never both
ALTER TABLE "categories" ADD CONSTRAINT "categories_kind_check" CHECK (
  ("key" IS NOT NULL AND "name" IS NULL AND "user_id" IS NULL)
  OR ("key" IS NULL AND "name" IS NOT NULL AND "user_id" IS NOT NULL)
);

-- System categories. They ship with the schema, so every environment has them.
INSERT INTO "categories" ("id", "key") VALUES
  ('0199a1b2-0000-7000-8000-000000000001', 'FOOD'),
  ('0199a1b2-0000-7000-8000-000000000002', 'TRANSPORT'),
  ('0199a1b2-0000-7000-8000-000000000003', 'HOUSING'),
  ('0199a1b2-0000-7000-8000-000000000004', 'HEALTH'),
  ('0199a1b2-0000-7000-8000-000000000005', 'LEISURE'),
  ('0199a1b2-0000-7000-8000-000000000006', 'EDUCATION'),
  ('0199a1b2-0000-7000-8000-000000000007', 'INCOME'),
  ('0199a1b2-0000-7000-8000-000000000008', 'OTHER');
