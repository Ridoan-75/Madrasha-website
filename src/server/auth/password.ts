import "server-only";
import { hashPasswordCore, verifyPasswordCore } from "./password-core";

export const hashPassword = hashPasswordCore;
export const verifyPassword = verifyPasswordCore;

/** A valid hash of a random value, used to equalise timing when the user does not exist. */
let dummyHash: Promise<string> | null = null;
export function getDummyHash(): Promise<string> {
  dummyHash ??= hashPasswordCore(`timing-equaliser-${crypto.randomUUID()}`);
  return dummyHash;
}
