import argon2 from "argon2";

/** Argon2id with the library defaults (64 MiB, 3 passes), above the OWASP minimum. */
export const hashPassword = (password: string) => argon2.hash(password, { type: argon2.argon2id });

export const verifyPassword = (hash: string, password: string) => argon2.verify(hash, password);
