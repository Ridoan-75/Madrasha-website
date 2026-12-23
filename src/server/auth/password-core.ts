import { hash, verify } from "@node-rs/argon2";

// OWASP recommended Argon2id parameters (m=19 MiB, t=2, p=1).
// @node-rs/argon2 uses the Argon2id variant by default.
export const ARGON2_OPTIONS = { memoryCost: 19_456, timeCost: 2, parallelism: 1, outputLen: 32 } as const;

export function hashPasswordCore(password: string): Promise<string> {
  return hash(password, ARGON2_OPTIONS);
}

export async function verifyPasswordCore(passwordHash: string, password: string): Promise<boolean> {
  try {
    return await verify(passwordHash, password);
  } catch {
    return false;
  }
}
