import { createHash, randomBytes } from "node:crypto";
import type { Database } from "../../lib/prisma";

export const SESSION_DURATION_MS = 30 * 24 * 60 * 60 * 1000;

const randomToken = () => randomBytes(32).toString("base64url");

/** Only the hash is stored, so a leaked table cannot be replayed as cookies. */
const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

export const createSession = async (db: Database, userId: string) => {
  const token = randomToken();
  const csrfToken = randomToken();
  const expiresAt = new Date(Date.now() + SESSION_DURATION_MS);

  await db.session.create({ data: { id: hashToken(token), userId, csrfToken, expiresAt } });

  return { token, csrfToken, expiresAt };
};
