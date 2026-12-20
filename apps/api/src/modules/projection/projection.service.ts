import { projectionQuerySchema } from "@clearpocket/shared";
import { projectBalance } from "../../domain/projection";
import type { Database } from "../../lib/prisma";
import { loadFinances } from "../dashboard/finances";

export const getProjection = async (db: Database, userId: string, query: unknown) => {
  const { days, today = new Date().toISOString().slice(0, 10) } =
    projectionQuerySchema.parse(query);
  const { balanceCents, planned } = await loadFinances(db, userId, today);
  return projectBalance({ today, days, balanceCents, planned });
};
