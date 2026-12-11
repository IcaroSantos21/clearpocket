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

/** Returns the live session of a cookie token. An expired one is deleted on sight. */
export const findSession = async (db: Database, token: string) => {
  const session = await db.session.findUnique({
    where: { id: hashToken(token) },
    select: { id: true, userId: true, csrfToken: true, expiresAt: true },
  });

  if (session && session.expiresAt <= new Date()) {
    await db.session.deleteMany({ where: { id: session.id, userId: session.userId } });
    return null;
  }

  return session;
};

/** Ends the session of a cookie token, if there is one. */
export const revokeSession = async (db: Database, token: string) => {
  const session = await findSession(db, token);
  if (session) {
    await db.session.deleteMany({ where: { id: session.id, userId: session.userId } });
  }
};

export const deleteExpiredSessions = async (db: Database, userId: string) => {
  await db.session.deleteMany({ where: { userId, expiresAt: { lte: new Date() } } });
};
