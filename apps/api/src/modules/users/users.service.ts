import {
  emailSchema,
  loginRequestSchema,
  registerRequestSchema,
  updateProfileRequestSchema,
} from "@clearpocket/shared";
import { Prisma } from "../../generated/prisma/client";
import { AppError } from "../../lib/errors";
import { hashPassword, verifyPassword } from "../../lib/password";
import type { Database } from "../../lib/prisma";

/** What may leave this module. A new column stays private until it is listed here. */
const publicUser = {
  id: true,
  email: true,
  locale: true,
  currency: true,
  openingBalanceCents: true,
} satisfies Prisma.UserSelect;

const isUniqueViolation = (error: unknown) =>
  error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";

export const createUser = async (db: Database, input: unknown) => {
  const { email, password } = registerRequestSchema.parse(input);
  const passwordHash = await hashPassword(password);

  try {
    return await db.user.create({ data: { email, passwordHash }, select: publicUser });
  } catch (error) {
    // The unique index decides, so concurrent registrations cannot both succeed.
    if (isUniqueViolation(error)) {
      throw new AppError(409, "EMAIL_ALREADY_USED", "Email already used");
    }
    throw error;
  }
};

export const findUserByEmail = async (db: Database, email: string) =>
  db.user.findUnique({ where: { email: emailSchema.parse(email) }, select: publicUser });

let unknownEmailHash: Promise<string> | undefined;

export const verifyCredentials = async (db: Database, input: unknown) => {
  const { email, password } = loginRequestSchema.parse(input);
  const found = await db.user.findUnique({
    where: { email },
    select: { id: true, passwordHash: true },
  });

  // An unknown email costs one verification too, so response time does not reveal accounts.
  unknownEmailHash ??= hashPassword("no account has this password");
  const passwordMatches = await verifyPassword(
    found?.passwordHash ?? (await unknownEmailHash),
    password,
  );

  if (!found || !passwordMatches) {
    throw new AppError(401, "INVALID_CREDENTIALS", "Invalid credentials");
  }

  return db.user.findUniqueOrThrow({ where: { id: found.id }, select: publicUser });
};

export const findUserById = async (db: Database, id: string) =>
  db.user.findUnique({ where: { id }, select: publicUser });

export const updateProfile = async (db: Database, userId: string, input: unknown) => {
  const changes = updateProfileRequestSchema.parse(input);
  return db.user.update({ where: { id: userId }, data: changes, select: publicUser });
};
