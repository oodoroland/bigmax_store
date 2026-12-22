import argon2 from "argon2";
import { randomInt } from "node:crypto";
import { z } from "zod";

/**
 * argon2id with OWASP baseline parameters (19 MiB, t=2, p=1): strong enough while keeping
 * memory bounded under concurrent logins. Parameters live in each hash, so raising them later
 * upgrades hashes transparently on next successful login (needsRehash).
 */
const HASH_OPTIONS = { type: argon2.argon2id, memoryCost: 19_456, timeCost: 2, parallelism: 1 } as const;

/** NIST 800-63B style: length over composition rules. Max bound prevents hashing-cost DoS. */
export const passwordSchema = z
  .string()
  .min(12, "Password must be at least 12 characters.")
  .max(128, "Password must be at most 128 characters.");

export function hashPassword(plain: string): Promise<string> {
  return argon2.hash(plain, HASH_OPTIONS);
}

/** Returns false (never throws) for malformed hashes so callers keep a uniform code path. */
export async function verifyPassword(hash: string, plain: string): Promise<boolean> {
  try {
    return await argon2.verify(hash, plain);
  } catch {
    return false;
  }
}

export function passwordNeedsRehash(hash: string): boolean {
  return argon2.needsRehash(hash, HASH_OPTIONS);
}

let dummyHash: Promise<string> | undefined;

/**
 * Burns the same CPU as a real verification when the account does not exist, so response
 * time does not reveal which emails are registered.
 */
export async function verifyAgainstDummy(plain: string): Promise<void> {
  dummyHash ??= hashPassword("dummy-password-for-timing-equalization");
  await verifyPassword(await dummyHash, plain);
}

// No 0/O/1/l/I to avoid transcription mistakes when an owner reads it to staff.
const TEMP_ALPHABET = "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";

/** ~91 bits of entropy. Shown once; the user must replace it at first login. */
export function generateTemporaryPassword(length = 16): string {
  let result = "";
  for (let index = 0; index < length; index += 1) result += TEMP_ALPHABET[randomInt(TEMP_ALPHABET.length)];
  return result;
}
