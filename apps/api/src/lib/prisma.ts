import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client";

export const createPrismaClient = (connectionString: string) =>
  new PrismaClient({
    adapter: new PrismaPg({ connectionString }),
    // Reading the hash must be asked for explicitly, per query.
    omit: { user: { passwordHash: true } },
    // The default format echoes query arguments, which may hold personal data, into messages.
    errorFormat: "minimal",
  });

export type Database = ReturnType<typeof createPrismaClient>;
